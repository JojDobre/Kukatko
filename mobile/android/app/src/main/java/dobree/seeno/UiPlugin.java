package dobree.seeno;

import android.graphics.Color;
import android.graphics.Outline;
import android.graphics.Rect;
import android.view.View;
import android.view.ViewOutlineProvider;
import android.webkit.WebView;
import android.widget.AbsoluteLayout;
import androidx.annotation.NonNull;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.ads.AdListener;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.LoadAdError;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Map;
import java.util.Set;
import org.json.JSONObject;

/**
 * Vzhľad appky na strane Androidu:
 *  - farba pozadia pod výrezom kamery a systémovou lištou (podľa svetlej/tmavej témy),
 *  - reklamy AdMob vložené priamo do obsahu medzi sekcie: AdView je dieťaťom WebView, takže sa
 *    posúva spolu so stránkou. Miesto a veľkosť mu určí stránka (dlaždica „Reklama“), appka ho
 *    oreže, aby nikdy neprekryl spodné menu, a skryje, keď je otvorené okno nad stránkou.
 */
@CapacitorPlugin(name = "SeenoUi")
@SuppressWarnings("deprecation")
public class UiPlugin extends Plugin {
    private static final class Slot {
        AdView view;
        int x, y, w, h; // v pixeloch obsahu WebView
        int maxH;
        float radius;
        boolean loaded;
        boolean placed; // stránka už poslala polohu po načítaní reklamy
    }

    private final Map<String, Slot> slots = new HashMap<>();
    private String adUnit = null;
    private boolean testing = false;
    private boolean hidden = false;
    private int clipTop = 0;
    private int clipBottom = Integer.MAX_VALUE; // od vrchu WebView (px)
    private boolean listening = false;

    /** Prepočet CSS px stránky na px obrazovky (zväčšenie WebView, inak hustota displeja). */
    private float density() {
        float sc = getBridge().getWebView().getScale();
        return sc > 0.1f ? sc : getContext().getResources().getDisplayMetrics().density;
    }

    @PluginMethod
    public void setTheme(PluginCall call) {
        String bg = call.getString("bg", "#EEEEF2");
        boolean dark = Boolean.TRUE.equals(call.getBoolean("dark", false));
        getActivity().runOnUiThread(() -> {
            try {
                int c = Color.parseColor(bg);
                WebView web = getBridge().getWebView();
                ((View) web.getParent()).setBackgroundColor(c);
                web.setBackgroundColor(c);
                getActivity().getWindow().getDecorView().setBackgroundColor(c);
                WindowInsetsControllerCompat ic = WindowCompat.getInsetsController(getActivity().getWindow(), getActivity().getWindow().getDecorView());
                ic.setAppearanceLightNavigationBars(!dark);
                ic.setAppearanceLightStatusBars(!dark);
            } catch (Exception ignored) {}
            call.resolve();
        });
    }

    /** Stav reklám: { unit, testing, hidden, top, bottom, slots: [{id, x, y, w, h}] } – v CSS px. */
    @PluginMethod
    public void syncAds(PluginCall call) {
        final String unit = call.getString("unit");
        final boolean test = Boolean.TRUE.equals(call.getBoolean("testing", false));
        final boolean hide = Boolean.TRUE.equals(call.getBoolean("hidden", false));
        final double top = call.getDouble("top", 0.0);
        final double bottom = call.getDouble("bottom", 100000.0);
        final JSArray arr = call.getArray("slots", new JSArray());
        getActivity().runOnUiThread(() -> {
            try {
                apply(unit, test, hide, top, bottom, arr);
            } catch (Exception ignored) {}
            call.resolve();
        });
    }

    private void apply(String unit, boolean test, boolean hide, double top, double bottom, JSArray arr) throws Exception {
        WebView web = getBridge().getWebView();
        float d = density();
        adUnit = unit;
        testing = test;
        hidden = hide;
        clipTop = Math.round((float) top * d);
        clipBottom = Math.round((float) bottom * d);
        if (!listening) {
            listening = true;
            web.setOnScrollChangeListener((v, sx, sy, ox, oy) -> clipAll());
        }

        Set<String> keep = new HashSet<>();
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.getJSONObject(i);
            String id = o.getString("id");
            keep.add(id);
            Slot s = slots.get(id);
            if (s == null) {
                s = create(web, id, (int) Math.floor(o.getDouble("w") * d / getContext().getResources().getDisplayMetrics().density), (int) Math.round(o.optDouble("max", 250)));
                if (s == null) continue;
                slots.put(id, s);
            }
            s.x = Math.round((float) o.getDouble("x") * d);
            s.y = Math.round((float) o.getDouble("y") * d);
            s.w = Math.round((float) o.getDouble("w") * d);
            s.h = Math.round((float) o.getDouble("h") * d);
            s.radius = (float) o.optDouble("r", 0);
            position(s);
            s.placed = s.loaded && o.optBoolean("on", false);
        }
        Iterator<Map.Entry<String, Slot>> it = slots.entrySet().iterator();
        while (it.hasNext()) {
            Map.Entry<String, Slot> e = it.next();
            if (keep.contains(e.getKey())) continue;
            web.removeView(e.getValue().view);
            e.getValue().view.destroy();
            it.remove();
        }
        clipAll();
    }

    private Slot create(WebView web, String id, int widthDp, int maxH) {
        if (adUnit == null || adUnit.isEmpty() || widthDp < 50) return null;
        Slot s = new Slot();
        s.maxH = maxH;
        AdView v = new AdView(getContext());
        v.setAdUnitId(adUnit);
        v.setAdSize(AdSize.getInlineAdaptiveBannerAdSize(widthDp, maxH));
        v.setVisibility(View.INVISIBLE);
        v.setAdListener(new AdListener() {
            @Override
            public void onAdLoaded() {
                s.loaded = true;
                AdSize real = v.getAdSize();
                JSObject ev = new JSObject();
                ev.put("id", id);
                ev.put("h", real != null ? real.getHeight() : maxH);
                notifyListeners("adLoaded", ev);
            }

            @Override
            public void onAdFailedToLoad(@NonNull LoadAdError err) {
                JSObject ev = new JSObject();
                ev.put("id", id);
                ev.put("code", err.getCode());
                notifyListeners("adFailed", ev);
            }
        });
        s.view = v;
        web.addView(v, new AbsoluteLayout.LayoutParams(1, 1, 0, 0));
        v.loadAd(new AdRequest.Builder().build());
        return s;
    }

    private void position(Slot s) {
        AdSize size = s.view.getAdSize();
        // Reklama nikdy nepresiahne vyhradené miesto (dlaždicu).
        int aw = Math.min(size != null ? size.getWidthInPixels(getContext()) : s.w, s.w);
        int ah = size != null ? size.getHeightInPixels(getContext()) : s.h;
        int x = s.x + Math.max(0, (s.w - aw) / 2);
        AbsoluteLayout.LayoutParams lp = new AbsoluteLayout.LayoutParams(aw, ah, x, s.y);
        s.view.setLayoutParams(lp);
        // Spodné rohy zaoblené ako dlaždica (horné nadväzujú na hlavičku „Reklama“).
        final float r = s.radius * density();
        s.view.setOutlineProvider(new ViewOutlineProvider() {
            @Override
            public void getOutline(View view, Outline outline) {
                outline.setRoundRect(0, -Math.round(r), view.getWidth(), view.getHeight(), r);
            }
        });
        s.view.setClipToOutline(true);
    }

    /** Oreže reklamy na viditeľnú časť stránky (nad spodným menu) – volá sa pri každom posune. */
    private void clipAll() {
        WebView web = getBridge().getWebView();
        int sy = web.getScrollY();
        int winTop = sy + clipTop;
        int winBot = sy + Math.min(clipBottom, web.getHeight());
        for (Slot s : slots.values()) {
            View v = s.view;
            if (hidden || !s.placed) {
                v.setVisibility(View.INVISIBLE);
                continue;
            }
            AbsoluteLayout.LayoutParams lp = (AbsoluteLayout.LayoutParams) v.getLayoutParams();
            int top = Math.max(0, winTop - lp.y);
            int bot = Math.min(lp.height, winBot - lp.y);
            if (bot <= top) {
                v.setVisibility(View.INVISIBLE);
                continue;
            }
            v.setClipBounds(new Rect(0, top, Math.min(lp.width, s.w), bot));
            v.setVisibility(View.VISIBLE);
        }
    }

    @Override
    protected void handleOnPause() {
        for (Slot s : slots.values()) s.view.pause();
    }

    @Override
    protected void handleOnResume() {
        for (Slot s : slots.values()) s.view.resume();
    }

    @Override
    protected void handleOnDestroy() {
        for (Slot s : slots.values()) s.view.destroy();
        slots.clear();
    }
}
