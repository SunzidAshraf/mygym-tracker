import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  base: "./",
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ["react", "react-dom"],
          storage: ["dexie", "zod"],
        },
      },
    },
  },
  plugins: [
    VitePWA({
      manifest: {
        name: "MyGym Tracker",
        short_name: "MyGym",
        start_url: "./",
        scope: "./",
        display: "standalone",
        background_color: "#111314",
        theme_color: "#111314",
        icons: [192, 512].map((n) => ({
          src: "icon-" + n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
        })),
      },
      workbox: {
        globPatterns: ["**/*.{html,js,css,svg,png}"],
        navigateFallback: "index.html",
      },
    }),
  ],
});
