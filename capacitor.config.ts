import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = { appId: 'ro.fotbalplus.doi', appName: 'Fotbal Plus 2', webDir: 'dist', server: { androidScheme: 'https' }, plugins: { CapacitorHttp: { enabled: true } } };
export default config;
