package dobree.seeno;

import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.ArrayList;
import java.util.List;

/**
 * Predplatné Seeno Prémium cez Google Play Billing. Overenie a potvrdenie nákupu robí server
 * (/api/premium/play), appka mu len pošle token nákupu.
 */
@CapacitorPlugin(name = "SeenoBilling")
public class BillingPlugin extends Plugin {
    private BillingClient client;
    private PluginCall pending;

    @Override
    public void load() {
        client = BillingClient.newBuilder(getContext())
            .setListener(this::onPurchases)
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .build();
    }

    /** Spojenie s Google Play (znovu, ak sa medzitým prerušilo). */
    private void connected(PluginCall call, Runnable then) {
        if (client.isReady()) { then.run(); return; }
        client.startConnection(new BillingClientStateListener() {
            @Override public void onBillingSetupFinished(BillingResult r) {
                if (r.getResponseCode() == BillingClient.BillingResponseCode.OK) then.run();
                else call.reject("Google Play nie je dostupný: " + r.getDebugMessage());
            }
            @Override public void onBillingServiceDisconnected() { }
        });
    }

    private void details(PluginCall call, List<String> ids, ProductsCallback cb) {
        List<QueryProductDetailsParams.Product> list = new ArrayList<>();
        for (String id : ids) {
            list.add(QueryProductDetailsParams.Product.newBuilder().setProductId(id).setProductType(BillingClient.ProductType.SUBS).build());
        }
        client.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(list).build(), (r, res) -> {
            if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) { call.reject(r.getDebugMessage()); return; }
            cb.done(res.getProductDetailsList());
        });
    }

    interface ProductsCallback { void done(List<ProductDetails> list); }

    @PluginMethod
    public void getDetails(PluginCall call) {
        JSArray arr = call.getArray("ids");
        List<String> ids = new ArrayList<>();
        try { for (Object o : arr.toList()) ids.add(String.valueOf(o)); } catch (Exception e) { call.reject("ids"); return; }
        connected(call, () -> details(call, ids, (list) -> {
            JSArray items = new JSArray();
            for (ProductDetails p : list) {
                List<ProductDetails.SubscriptionOfferDetails> offers = p.getSubscriptionOfferDetails();
                if (offers == null || offers.isEmpty()) continue;
                List<ProductDetails.PricingPhase> phases = offers.get(0).getPricingPhases().getPricingPhaseList();
                ProductDetails.PricingPhase ph = phases.get(phases.size() - 1);
                JSObject price = new JSObject();
                price.put("currency", ph.getPriceCurrencyCode());
                price.put("value", String.valueOf(ph.getPriceAmountMicros() / 1_000_000.0));
                JSObject it = new JSObject();
                it.put("itemId", p.getProductId());
                it.put("price", price);
                items.put(it);
            }
            JSObject out = new JSObject();
            out.put("items", items);
            call.resolve(out);
        }));
    }

    @PluginMethod
    public void listPurchases(PluginCall call) {
        connected(call, () -> client.queryPurchasesAsync(
            QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build(), (r, list) -> {
                JSArray items = new JSArray();
                for (Purchase p : list) {
                    if (p.getPurchaseState() != Purchase.PurchaseState.PURCHASED) continue;
                    for (String id : p.getProducts()) {
                        JSObject it = new JSObject();
                        it.put("itemId", id);
                        it.put("purchaseToken", p.getPurchaseToken());
                        items.put(it);
                    }
                }
                JSObject out = new JSObject();
                out.put("items", items);
                call.resolve(out);
            }));
    }

    @PluginMethod
    public void purchase(PluginCall call) {
        String sku = call.getString("sku");
        if (sku == null || sku.isEmpty()) { call.reject("sku"); return; }
        List<String> ids = new ArrayList<>();
        ids.add(sku);
        connected(call, () -> details(call, ids, (list) -> {
            if (list.isEmpty() || list.get(0).getSubscriptionOfferDetails() == null || list.get(0).getSubscriptionOfferDetails().isEmpty()) {
                call.reject("Produkt sa nenašiel");
                return;
            }
            ProductDetails p = list.get(0);
            List<BillingFlowParams.ProductDetailsParams> params = new ArrayList<>();
            params.add(BillingFlowParams.ProductDetailsParams.newBuilder()
                .setProductDetails(p)
                .setOfferToken(p.getSubscriptionOfferDetails().get(0).getOfferToken())
                .build());
            if (pending != null) pending.reject("canceled");
            pending = call;
            call.setKeepAlive(true);
            getActivity().runOnUiThread(() -> {
                BillingResult r = client.launchBillingFlow(getActivity(), BillingFlowParams.newBuilder().setProductDetailsParamsList(params).build());
                if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) finish(null, r.getResponseCode() == BillingClient.BillingResponseCode.USER_CANCELED ? "canceled" : r.getDebugMessage());
            });
        }));
    }

    private void onPurchases(BillingResult r, List<Purchase> list) {
        if (r.getResponseCode() == BillingClient.BillingResponseCode.OK && list != null) {
            for (Purchase p : list) {
                if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) { finish(p.getPurchaseToken(), null); return; }
            }
            finish(null, "Platba čaká na potvrdenie");
        } else if (r.getResponseCode() == BillingClient.BillingResponseCode.USER_CANCELED) {
            finish(null, "canceled");
        } else {
            finish(null, r.getDebugMessage());
        }
    }

    private void finish(String token, String error) {
        PluginCall call = pending;
        pending = null;
        if (call == null) return;
        call.setKeepAlive(false);
        if (token != null) {
            JSObject out = new JSObject();
            out.put("purchaseToken", token);
            call.resolve(out);
        } else {
            call.reject(error == null ? "error" : error);
        }
    }
}
