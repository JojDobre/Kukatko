import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // Navštívené a vopred stiahnuté stránky drží prehliadač chvíľu v pamäti, takže návrat
  // a prepínanie záložiek je okamžité. Akcie (Sledovať, Videné…) volajú router.refresh(),
  // ktorý túto pamäť vyčistí, takže sa nezobrazia staré údaje.
  experimental: { staleTimes: { dynamic: 180, static: 300 } },
  images: { unoptimized: true },
  // Písma pre obrázky na zdieľanie (čítajú sa zo súboru za behu).
  outputFileTracingIncludes: { "/**": ["./assets/fonts/**"] },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default config;
