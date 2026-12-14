import { ApiError, errorCodes, passwordSchema } from '@kvnann/gastroflow-contracts';
import type { TFunction } from 'i18next';
import type { z } from 'zod';

/** Stable error code of an API failure; unknown failures count as `INTERNAL`. */
export function errorCode(error: unknown): string {
  const known = error instanceof ApiError && (errorCodes as readonly string[]).includes(error.code);
  return known ? error.code : 'INTERNAL';
}

/** Translated message for an API failure; unknown codes fall back to the generic error. */
export function errorMessage(t: TFunction, error: unknown): string {
  return t(`errors:${errorCode(error)}`);
}

/** Maps a zod issue to a translated `auth:validation.*` message, so raw zod text never reaches the UI. */
export function validationMessage(t: TFunction, issue: z.core.$ZodRawIssue): string {
  if (issue.input === undefined || issue.input === '') return t('auth:validation.required');
  if (issue.code === 'invalid_format') {
    return issue.format === 'email' ? t('auth:validation.email') : t('auth:validation.totpFormat');
  }
  if (issue.path?.[0] === 'password' && (issue.code === 'too_small' || issue.code === 'too_big')) {
    return t('auth:validation.passwordLength', {
      min: passwordSchema.minLength,
      max: passwordSchema.maxLength,
    });
  }
  return t('errors:VALIDATION_FAILED');
}

export type Validation<S extends z.ZodType> =
  | { ok: true; data: z.output<S> }
  | { ok: false; errors: Partial<Record<Extract<keyof z.output<S>, string>, string>> };

/** Validates form input and returns one translated message per failing field. */
export function validate<S extends z.ZodType>(
  t: TFunction,
  schema: S,
  input: unknown,
): Validation<S> {
  const result = schema.safeParse(input, { error: (issue) => validationMessage(t, issue) });
  if (result.success) return { ok: true, data: result.data };
  const errors: Partial<Record<string, string>> = {};
  for (const issue of result.error.issues) {
    const field = String(issue.path[0] ?? '');
    errors[field] ??= issue.message;
  }
  return { ok: false, errors };
}
