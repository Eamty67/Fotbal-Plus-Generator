import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.fotbalplus.generator',
  appName: 'Fotbal Plus Generator',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
