import "@fontsource-variable/onest";
import "@fontsource/geist-mono/500.css";
import "@fontsource/geist-mono/700.css";
import "@/app/globals.css";
import "./app.css";
import { createRoot } from "react-dom/client";
import App from "./App";
import { ensureDevice, hydrate, patchFetch } from "./data";
import { startNative } from "./native/start";

ensureDevice();
patchFetch();
hydrate();
startNative();
createRoot(document.getElementById("root")!).render(<App />);
