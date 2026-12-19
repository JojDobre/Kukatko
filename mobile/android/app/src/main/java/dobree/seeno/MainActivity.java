package dobree.seeno;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Vlastné pluginy appky treba zaregistrovať pred štartom mosta.
        registerPlugin(BillingPlugin.class);
        registerPlugin(UiPlugin.class);
        super.onCreate(savedInstanceState);
        setupSystemBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideStatusBar();
    }

    /** Horná lišta (čas, upozornenia) je skrytá; výrez kamery a spodná lišta systému dostanú farbu pozadia appky. */
    private void setupSystemBars() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        hideStatusBar();
        WebView web = getBridge().getWebView();
        View root = (View) web.getParent();
        root.setBackgroundColor(Color.parseColor("#EEEEF2"));
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets cut = insets.getInsets(WindowInsetsCompat.Type.displayCutout());
            Insets nav = insets.getInsets(WindowInsetsCompat.Type.navigationBars());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            ViewGroup.MarginLayoutParams lp = (ViewGroup.MarginLayoutParams) web.getLayoutParams();
            lp.topMargin = cut.top;
            lp.leftMargin = Math.max(cut.left, nav.left);
            lp.rightMargin = Math.max(cut.right, nav.right);
            lp.bottomMargin = Math.max(nav.bottom, ime.bottom);
            web.setLayoutParams(lp);
            return WindowInsetsCompat.CONSUMED;
        });
    }

    private void hideStatusBar() {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        c.hide(WindowInsetsCompat.Type.statusBars());
    }
}
