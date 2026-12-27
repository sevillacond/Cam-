// Configuração base para empacotamento mobile com Capacitor (Fase 3 do PRD).
// Requer instalação prévia de @capacitor/cli, @capacitor/core, @capacitor/android e @capacitor/ios.
const config = {
  appId: 'br.octocam.client',
  appName: 'OctoCam',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
    iosScheme: 'https',
  },
  ios: {
    contentInset: 'automatic',
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
