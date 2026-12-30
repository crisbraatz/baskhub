import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  base: "/baskhub/",
  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      workbox: {
        globPatterns: ["**/*.{html,js,css,png,svg,woff2}"],
        navigateFallback: "/baskhub/index.html",
      },
      manifest: {
        lang: "pt-BR",
        name: "BaskHub • Placar de basquete",
        short_name: "BaskHub",
        start_url: "/baskhub/",
        scope: "/baskhub/",
        theme_color: "#101114",
        background_color: "#101114",
        display: "standalone",
        icons: [192, 512].map((n) => ({
          src: n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
        })),
      },
    }),
  ],
});
