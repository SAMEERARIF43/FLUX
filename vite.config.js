import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { aiApiPlugin } from "./server/viteApiPlugin.js";

export default defineConfig(({ mode }) => {
  const serverEnv = loadEnv(mode, process.cwd(), "GEMINI_");
  if (!process.env.GEMINI_API_KEY && serverEnv.GEMINI_API_KEY) {
    process.env.GEMINI_API_KEY = serverEnv.GEMINI_API_KEY;
  }

  return {
    plugins: [react(), tailwindcss(), aiApiPlugin()],
  };
});
