import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.pessoal.devocional.editor',
  appName: 'Devocional Editor',
  webDir: 'dist',
  android: {
    backgroundColor: '#F6F4EF',
  },
  plugins: {
    SystemBars: {
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
    },
  },
};

export default config;
