import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Use the React plugin factory to provide a valid Vite plugin instance.
export default defineConfig({
  plugins: [react()],
});
