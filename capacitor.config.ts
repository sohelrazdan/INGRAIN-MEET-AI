import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ingrain.meetai',
  appName: 'INGRAIN MEET AI',
  webDir: 'dist',
  server: {
    // For local LAN / central Windows server testing from Android phones,
    // uncomment and configure your Windows server IP:
    // url: 'http://192.168.1.100:3000',
    cleartext: true,
  },
  android: {
    allowMixedContent: true,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
