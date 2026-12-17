package dobree.seeno;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Vlastné pluginy appky (platby cez Google Play) treba zaregistrovať pred štartom mosta.
        registerPlugin(BillingPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
