import type { ExpoConfig } from 'expo/config';
import { env } from 'node:process';
import { z } from 'zod';

const variantSchema = z.enum(['development', 'preview', 'production']);
type Variant = z.infer<typeof variantSchema>;

const envSchema = z.object({
  APP_VARIANT: variantSchema.default('development'),
  APP_BUNDLE_ID: z.string().min(1).optional(),
  EXPO_PUBLIC_API_URL: z.string().optional(),
});

const nameSuffix: Record<Variant, string> = {
  development: ' (Dev)',
  preview: ' (Preview)',
  production: '',
};

const parsed = envSchema.parse(env);
const variant = parsed.APP_VARIANT;

// Store builds must never fall back to the development identifier: the owner chooses the final one.
const bundleId =
  parsed.APP_BUNDLE_ID ?? (variant === 'development' ? 'dev.gastroflow.local' : undefined);
if (!bundleId) {
  throw new Error(`APP_BUNDLE_ID is required for the ${variant} variant`);
}

const config: ExpoConfig = {
  name: `Gastroflow${nameSuffix[variant]}`,
  slug: 'gastroflow-mobile',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'gastroflow',
  userInterfaceStyle: 'automatic',
  ios: { bundleIdentifier: bundleId },
  android: {
    package: bundleId,
    adaptiveIcon: {
      backgroundColor: '#E6F4FE',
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
        backgroundColor: '#208AEF',
        image: './assets/images/splash-icon.png',
        imageWidth: 76,
      },
    ],
  ],
  experiments: { typedRoutes: true },
  extra: {
    apiUrl: parsed.EXPO_PUBLIC_API_URL,
    variant,
  },
};

export default config;
