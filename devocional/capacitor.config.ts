import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.pessoal.devocional',
  appName: 'Devocional',
  webDir: 'dist',
  android: {
    backgroundColor: '#F6F4EF',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: false,
      backgroundColor: '#F6F4EF',
      showSpinner: false,
    },
    SystemBars: {
      // Injeta --safe-area-inset-* (usadas no CSS junto com env()).
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
    },
  },
};

export default config;
