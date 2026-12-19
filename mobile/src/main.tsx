import "@fontsource-variable/onest";
import "@fontsource/geist-mono/500.css";
import "@fontsource/geist-mono/700.css";
import "@/app/globals.css";
import "./app.css";
import { createRoot } from "react-dom/client";
import App from "./App";
import { ensureDevice, hydrate, patchFetch } from "./data";
import { startNative } from "./native/start";
import { initPush } from "./native/push-client";
import { initLogin } from "./native/login";
import { initShare } from "./native/share";
import { initBilling } from "./native/billing";
import { initUi } from "./native/ui";

/** Jedna chyba natívneho doplnku nesmie zablokovať ostatné (napr. prihlásenie). */
const safe = (name: string, f: () => unknown) => {
  try { const r = f(); if (r instanceof Promise) r.catch((e) => console.error(name, e)); } catch (e) { console.error(name, e); }
};

ensureDevice();
patchFetch();
hydrate();
safe("login", initLogin);
safe("start", startNative);
safe("ui", initUi);
safe("share", initShare);
safe("billing", initBilling);
safe("push", initPush);
createRoot(document.getElementById("root")!).render(<App />);
