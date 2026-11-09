import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// GitHub Pages serves the site under /<repo>/, so every asset URL needs it.
export default defineConfig({
  base: "/dep-data-engineering-xeind/",
  plugins: [react(), tailwindcss()],
});
