import { z } from 'zod';

export const variantSchema = z.enum(['development', 'preview', 'production']);
export type Variant = z.infer<typeof variantSchema>;

/**
 * Returns why `value` is not a usable API origin, or null when it is. Only a bare http(s) origin
 * is accepted, and release variants require https because release builds block cleartext traffic.
 */
export function apiUrlProblem(value: string, variant: Variant): string | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return 'must be an absolute URL';
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return 'must use http or https';
  if (url.username !== '' || url.password !== '') return 'must not contain credentials';
  if (url.pathname !== '/' || url.search !== '' || url.hash !== '') {
    return 'must be an origin without path, query or fragment';
  }
  if (variant !== 'development' && url.protocol !== 'https:') {
    return `must use https for the ${variant} variant`;
  }
  return null;
}

/** True when `value` is not a bare http(s) origin; a trailing slash is tolerated. */
export function originProblem(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol !== 'http:' && url.protocol !== 'https:') ||
      url.username !== '' ||
      url.password !== '' ||
      url.pathname !== '/' ||
      url.search !== '' ||
      url.hash !== ''
    );
  } catch {
    return true;
  }
}

// Android package names are the stricter of the two platforms' identifier rules.
const bundleIdPattern = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/;

const buildEnvSchema = z
  .object({
    APP_VARIANT: variantSchema.default('development'),
    APP_BUNDLE_ID: z.string().regex(bundleIdPattern).optional(),
    EXPO_PUBLIC_API_URL: z.string(),
    EXPO_PUBLIC_WEB_URL: z.string().optional(),
  })
  .superRefine((value, ctx) => {
    const problem = apiUrlProblem(value.EXPO_PUBLIC_API_URL, value.APP_VARIANT);
    if (problem !== null) {
      ctx.addIssue({ code: 'custom', path: ['EXPO_PUBLIC_API_URL'], message: problem });
    }
    if (value.EXPO_PUBLIC_WEB_URL !== undefined && originProblem(value.EXPO_PUBLIC_WEB_URL)) {
      ctx.addIssue({
        code: 'custom',
        path: ['EXPO_PUBLIC_WEB_URL'],
        message: 'must be an absolute http(s) origin',
      });
    }
    // Store builds must never fall back to the development identifier: the owner chooses the final one.
    if (value.APP_VARIANT !== 'development' && value.APP_BUNDLE_ID === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['APP_BUNDLE_ID'],
        message: `is required for the ${value.APP_VARIANT} variant`,
      });
    }
  });

export interface BuildEnv {
  variant: Variant;
  bundleId: string;
  apiUrl: string;
  /** Where the web dashboard lives; shown to users for tasks the app does not offer. */
  webUrl?: string;
}

/**
 * Validates the environment `app.config.ts` is evaluated with. Empty values count as unset, so a
 * `.env` copied from `.env.example` behaves like one that omits the optional lines.
 */
export function parseBuildEnv(env: Record<string, string | undefined>): BuildEnv {
  const present = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== ''));
  const parsed = buildEnvSchema.parse(present);
  return {
    variant: parsed.APP_VARIANT,
    bundleId: parsed.APP_BUNDLE_ID ?? 'dev.gastroflow.local',
    apiUrl: new URL(parsed.EXPO_PUBLIC_API_URL).origin,
    ...(parsed.EXPO_PUBLIC_WEB_URL === undefined
      ? {}
      : { webUrl: new URL(parsed.EXPO_PUBLIC_WEB_URL).origin }),
  };
}
