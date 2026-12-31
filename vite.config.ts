import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Keep the React plugin compatible with the Vite type instance installed by npm.
export default defineConfig({
  plugins: [react() as any],
});
