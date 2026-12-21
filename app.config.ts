import { tokens } from '@kvnann/gastroflow-ui-tokens';
import type { ExpoConfig } from 'expo/config';
import { env } from 'node:process';
import { parseBuildEnv, type Variant } from './src/build-env.ts';

const nameSuffix: Record<Variant, string> = {
  development: ' (Dev)',
  preview: ' (Preview)',
  production: '',
};

const { variant, bundleId, apiUrl, webUrl, easProjectId, googleServicesFile } = parseBuildEnv(env);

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
    // Android push (FCM) needs it at build time; EAS provides it as a file variable, it is never committed.
    ...(googleServicesFile === undefined ? {} : { googleServicesFile }),
    // Merged in by dependencies but never used: the overlay permission in particular is flagged in store review.
    blockedPermissions: [
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.VIBRATE',
    ],
    adaptiveIcon: {
      backgroundColor: tokens.color.primary,
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
  },
  plugins: [
    'expo-router',
    // Declares the languages to the OS so system UI is localised and per-app language selection works.
    ['expo-localization', { supportedLocales: { ios: ['de', 'en'], android: ['de', 'en'] } }],
    'expo-secure-store',
    // The offline queue of the time clock; the plugin is what native builds need to link it.
    'expo-sqlite',
    // The Android small icon must be monochrome; the notification colour is the brand colour.
    [
      'expo-notifications',
      {
        icon: './assets/images/android-icon-monochrome.png',
        color: tokens.color.primary,
        defaultChannel: 'default',
      },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: tokens.color.primary,
        image: './assets/images/splash-icon.png',
        imageWidth: 76,
      },
    ],
  ],
  experiments: { typedRoutes: true },
  extra: {
    apiUrl,
    ...(webUrl === undefined ? {} : { webUrl }),
    variant,
    ...(easProjectId === undefined ? {} : { eas: { projectId: easProjectId } }),
  },
};

export default config;
