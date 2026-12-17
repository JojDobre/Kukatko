import type { CapacitorConfig } from "@capacitor/cli";

/** Rovnaký balík ako doterajšia appka v Google Play, aby to bola jej aktualizácia. */
const config: CapacitorConfig = {
  appId: "dobree.seeno",
  appName: "Seeno",
  webDir: "dist",
  android: { allowMixedContent: false },
  server: { androidScheme: "https" },
  plugins: {
    SplashScreen: { launchAutoHide: false, backgroundColor: "#0C0C10", showSpinner: false },
    PushNotifications: { presentationOptions: ["badge", "sound", "alert"] },
  },
};

export default config;
