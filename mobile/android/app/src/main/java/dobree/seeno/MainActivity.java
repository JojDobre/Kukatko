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

    /**
     * Horná lišta (čas, upozornenia) aj spodná lišta systému zostávajú, ale obsah appky pod ne nezájde:
     * plocha pod nimi má farbu pozadia appky (svetlú alebo tmavú, nastaví UiPlugin.setTheme).
     */
    private void setupSystemBars() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        WebView web = getBridge().getWebView();
        View root = (View) web.getParent();
        root.setBackgroundColor(Color.parseColor("#EEEEF2"));
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets cut = insets.getInsets(WindowInsetsCompat.Type.displayCutout());
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.statusBars());
            Insets nav = insets.getInsets(WindowInsetsCompat.Type.navigationBars());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            ViewGroup.MarginLayoutParams lp = (ViewGroup.MarginLayoutParams) web.getLayoutParams();
            lp.topMargin = Math.max(cut.top, bars.top);
            lp.leftMargin = Math.max(cut.left, nav.left);
            lp.rightMargin = Math.max(cut.right, nav.right);
            lp.bottomMargin = Math.max(nav.bottom, ime.bottom);
            web.setLayoutParams(lp);
            return WindowInsetsCompat.CONSUMED;
        });
    }

}
