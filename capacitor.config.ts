import type { CapacitorConfig } from "@capacitor/cli";
const config: CapacitorConfig = { appId: "com.bimotor.fotbal", appName: "Analiză și Statistică Pariu Fotbal", webDir: "dist", bundledWebRuntime: false, plugins: { CapacitorHttp: { enabled: true } } };
export default config;