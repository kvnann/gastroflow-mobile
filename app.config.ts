import type { ExpoConfig } from 'expo/config';
import { env } from 'node:process';
import { parseBuildEnv, type Variant } from './src/build-env.ts';

const nameSuffix: Record<Variant, string> = {
  development: ' (Dev)',
  preview: ' (Preview)',
  production: '',
};

const { variant, bundleId, apiUrl } = parseBuildEnv(env);

const config: ExpoConfig = {
  name: `Gastroflow${nameSuffix[variant]}`,
  slug: 'gastroflow-mobile',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'gastroflow',
  userInterfaceStyle: 'light',
  ios: { bundleIdentifier: bundleId },
  android: {
    package: bundleId,
    adaptiveIcon: {
      backgroundColor: '#1F6F5C',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
  },
  plugins: [
    'expo-router',
    'expo-localization',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#1F6F5C',
        image: './assets/images/splash-icon.png',
        imageWidth: 76,
      },
    ],
  ],
  experiments: { typedRoutes: true },
  extra: {
    apiUrl,
    variant,
  },
};

export default config;
