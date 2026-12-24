import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const web = (p: string) => here(`../app/src/${p}`);

/**
 * Natívna appka Seeno. Obrazovky, komponenty, štýly a preklady sa berú priamo z webu (../app/src),
 * časti Next.js a serverové moduly nahrádzajú súbory v src/shims.
 */
export default defineConfig({
  plugins: [react()],
  // Absolútne cesty: appka sa môže načítať nanovo aj z adresy /en/profile (odhlásenie, prenos zariadenia…).
  // Relatívne by sa súbory hľadali v /en/assets/ a ostala by prázdna obrazovka.
  base: "/",
  resolve: {
    alias: [
      { find: /^(?:@\/components\/|\.\/)push-client$/, replacement: here("src/native/push-client.ts") },
      { find: /^next\/link$/, replacement: here("src/shims/link.tsx") },
      { find: /^next\/navigation$/, replacement: here("src/shims/navigation.ts") },
      { find: /^next\/dist\/client\/components\/router-reducer\/router-reducer-types$/, replacement: here("src/shims/prefetch-kind.ts") },
      { find: /^next\/script$/, replacement: here("src/shims/script.tsx") },
      { find: /^(next\/headers|next\/server|server-only|postgres|web-push|@\/lib\/db)$/, replacement: here("src/shims/server.ts") },
      { find: /^@\/components\/PrivacyLink$/, replacement: here("src/native/PrivacyLink.tsx") },
      { find: /^@\/components\/AdSlot$/, replacement: here("src/native/AdSlot.tsx") },
      { find: /^@\//, replacement: web("") },
    ],
    dedupe: ["react", "react-dom"],
  },
  define: {
    "process.env.LOCALES": "undefined",
    "process.env.EXTRA_REGIONS": "undefined",
    "process.env.TZ_DISPLAY": "undefined",
    "process.env.SITE_URL": JSON.stringify(process.env.VITE_API ?? "https://kukatko.renak.eu"),
    "process.env.SITE_NAME": JSON.stringify("Seeno"),
    "process.env.NODE_ENV": JSON.stringify(process.env.NODE_ENV ?? "production"),
  },
  server: { port: 5173, fs: { allow: [here(".."), here("../app")] } },
  // Minifikátor CSS z dvojice „backdrop-filter“ + „-webkit-backdrop-filter“ nechá len tú poslednú,
  // preto je v globals.css štandardná vždy druhá (Android WebView pozná len ju).
  build: { outDir: "dist", target: "es2022", cssTarget: ["chrome100"], sourcemap: false, chunkSizeWarningLimit: 2000 },
});
