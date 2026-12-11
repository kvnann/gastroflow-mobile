import Constants from 'expo-constants';
import { z } from 'zod';

const configSchema = z.object({
  apiUrl: z.url(),
  variant: z.enum(['development', 'preview', 'production']),
});

export type AppConfig = z.infer<typeof configSchema>;

/** Validates the `extra` block that `app.config.ts` embeds in the app manifest. */
export function parseConfig(extra: unknown): AppConfig {
  return configSchema.parse(extra);
}

let cached: AppConfig | undefined;

/** Returns the validated runtime configuration, failing fast when the build is misconfigured. */
export function getConfig(): AppConfig {
  cached ??= parseConfig(Constants.expoConfig?.extra);
  return cached;
}
