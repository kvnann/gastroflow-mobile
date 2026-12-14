import { describe, expect, it } from 'vitest';
import { apiUrlProblem, parseBuildEnv } from './build-env';

const base = { EXPO_PUBLIC_API_URL: 'http://localhost:3000' };

describe('parseBuildEnv', () => {
  it('treats empty values as unset', () => {
    expect(parseBuildEnv({ ...base, APP_VARIANT: '', APP_BUNDLE_ID: '' })).toEqual({
      variant: 'development',
      bundleId: 'dev.gastroflow.local',
      apiUrl: 'http://localhost:3000',
    });
  });

  it('keeps the web url optional and normalises it to an origin', () => {
    expect(parseBuildEnv(base)).not.toHaveProperty('webUrl');
    expect(parseBuildEnv({ ...base, EXPO_PUBLIC_WEB_URL: 'https://app.example.com/' }).webUrl).toBe(
      'https://app.example.com',
    );
    expect(() => parseBuildEnv({ ...base, EXPO_PUBLIC_WEB_URL: 'app.example.com' })).toThrow(
      /EXPO_PUBLIC_WEB_URL/,
    );
    expect(() =>
      parseBuildEnv({ ...base, EXPO_PUBLIC_WEB_URL: 'https://app.example.com/login' }),
    ).toThrow(/EXPO_PUBLIC_WEB_URL/);
  });

  it('requires https for the web url outside development', () => {
    const release = {
      EXPO_PUBLIC_API_URL: 'https://api.example.com',
      APP_VARIANT: 'production',
      APP_BUNDLE_ID: 'com.example.gastroflow',
      EAS_PROJECT_ID: 'project-1',
    };
    expect(() =>
      parseBuildEnv({ ...release, EXPO_PUBLIC_WEB_URL: 'http://app.example.com' }),
    ).toThrow(/EXPO_PUBLIC_WEB_URL/);
    expect(
      parseBuildEnv({ ...release, EXPO_PUBLIC_WEB_URL: 'https://app.example.com' }).webUrl,
    ).toBe('https://app.example.com');
  });

  it('requires the api url even when empty', () => {
    expect(() => parseBuildEnv({ EXPO_PUBLIC_API_URL: '' })).toThrow(/EXPO_PUBLIC_API_URL/);
    expect(() => parseBuildEnv({})).toThrow(/EXPO_PUBLIC_API_URL/);
  });

  it('requires a bundle id for release variants', () => {
    const env = {
      EXPO_PUBLIC_API_URL: 'https://api.example.com',
      APP_VARIANT: 'preview',
      EAS_PROJECT_ID: 'project-1',
    };
    expect(() => parseBuildEnv(env)).toThrow(/APP_BUNDLE_ID/);
    expect(parseBuildEnv({ ...env, APP_BUNDLE_ID: 'com.example.gastroflow' }).bundleId).toBe(
      'com.example.gastroflow',
    );
  });

  it('requires the EAS project id for preview and production only', () => {
    const release = {
      EXPO_PUBLIC_API_URL: 'https://api.example.com',
      APP_BUNDLE_ID: 'com.example.gastroflow',
    };
    for (const APP_VARIANT of ['preview', 'production']) {
      expect(() => parseBuildEnv({ ...release, APP_VARIANT })).toThrow(/EAS_PROJECT_ID/);
      expect(parseBuildEnv({ ...release, APP_VARIANT, EAS_PROJECT_ID: 'project-1' })).toMatchObject(
        {
          easProjectId: 'project-1',
        },
      );
    }
    expect(parseBuildEnv(base)).not.toHaveProperty('easProjectId');
    expect(parseBuildEnv({ ...base, EAS_PROJECT_ID: 'project-1' }).easProjectId).toBe('project-1');
  });

  it('passes the Google services file path through when set', () => {
    expect(parseBuildEnv(base)).not.toHaveProperty('googleServicesFile');
    expect(parseBuildEnv({ ...base, GOOGLE_SERVICES_FILE: '' })).not.toHaveProperty(
      'googleServicesFile',
    );
    expect(
      parseBuildEnv({ ...base, GOOGLE_SERVICES_FILE: '/tmp/eas/google-services.json' })
        .googleServicesFile,
    ).toBe('/tmp/eas/google-services.json');
  });

  it('rejects a malformed bundle id', () => {
    expect(() => parseBuildEnv({ ...base, APP_BUNDLE_ID: 'not a bundle id' })).toThrow(
      /APP_BUNDLE_ID/,
    );
  });

  it('requires https for preview and production', () => {
    for (const APP_VARIANT of ['preview', 'production']) {
      expect(() =>
        parseBuildEnv({
          ...base,
          APP_VARIANT,
          APP_BUNDLE_ID: 'com.example.app',
          EAS_PROJECT_ID: 'project-1',
        }),
      ).toThrow(/https/);
    }
  });

  it('normalises a trailing slash to the origin', () => {
    expect(parseBuildEnv({ EXPO_PUBLIC_API_URL: 'http://10.0.2.2:3000/' }).apiUrl).toBe(
      'http://10.0.2.2:3000',
    );
  });
});

describe('apiUrlProblem', () => {
  it.each([
    'not a url',
    'ftp://example.com',
    'https://user:secret@example.com',
    'https://example.com/api',
    'https://example.com/?a=1',
    'https://example.com/#x',
  ])('rejects %s', (value) => {
    expect(apiUrlProblem(value, 'development')).not.toBeNull();
  });

  it('accepts an origin', () => {
    expect(apiUrlProblem('https://api.example.com', 'production')).toBeNull();
  });
});
