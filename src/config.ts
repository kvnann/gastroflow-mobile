import Constants from 'expo-constants';
import { z } from 'zod';
import { apiUrlProblem, originProblem, variantSchema } from './build-env';

const configSchema = z
  .object({ apiUrl: z.string(), webUrl: z.string().optional(), variant: variantSchema })
  .superRefine((value, ctx) => {
    const problem = apiUrlProblem(value.apiUrl, value.variant);
    if (problem !== null) ctx.addIssue({ code: 'custom', path: ['apiUrl'], message: problem });
    if (value.webUrl !== undefined && originProblem(value.webUrl)) {
      ctx.addIssue({ code: 'custom', path: ['webUrl'], message: 'must be an http(s) origin' });
    }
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
