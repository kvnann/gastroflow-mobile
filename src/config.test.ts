import { getConfig, parseConfig } from './config';

// expo-constants pulls in react-native, which the node test environment cannot parse.
vi.mock('expo-constants', () => ({
  default: { expoConfig: { extra: { apiUrl: 'https://api.example.com', variant: 'preview' } } },
}));

describe('parseConfig', () => {
  it('rejects a missing api url', () => {
    expect(() => parseConfig({ variant: 'development' })).toThrow(/apiUrl/);
  });

  it('accepts a valid config', () => {
    expect(parseConfig({ apiUrl: 'http://10.0.2.2:3000', variant: 'development' }).variant).toBe(
      'development',
    );
  });

  it('rejects an unknown variant', () => {
    expect(() => parseConfig({ apiUrl: 'http://localhost:3000', variant: 'staging' })).toThrow(
      /variant/,
    );
  });

  it('accepts an optional web url and rejects a malformed one', () => {
    const base = { apiUrl: 'http://localhost:3000', variant: 'development' };
    expect(parseConfig({ ...base, webUrl: 'https://app.example.com' }).webUrl).toBe(
      'https://app.example.com',
    );
    expect(parseConfig(base).webUrl).toBeUndefined();
    expect(() => parseConfig({ ...base, webUrl: 'nope' })).toThrow(/webUrl/);
  });

  it('requires https for the web url outside development', () => {
    const base = { apiUrl: 'https://api.example.com', variant: 'preview' };
    expect(() => parseConfig({ ...base, webUrl: 'http://app.example.com' })).toThrow(/webUrl/);
    expect(parseConfig({ ...base, webUrl: 'https://app.example.com' }).webUrl).toBe(
      'https://app.example.com',
    );
  });

  it('rejects a path, credentials or non-http scheme', () => {
    for (const apiUrl of ['http://localhost:3000/api', 'ftp://localhost', 'http://a:b@localhost']) {
      expect(() => parseConfig({ apiUrl, variant: 'development' })).toThrow(/apiUrl/);
    }
  });

  it('requires https outside development', () => {
    expect(() => parseConfig({ apiUrl: 'http://api.example.com', variant: 'production' })).toThrow(
      /https/,
    );
    expect(parseConfig({ apiUrl: 'https://api.example.com', variant: 'production' }).apiUrl).toBe(
      'https://api.example.com',
    );
  });

  it('rejects a non-url api url', () => {
    expect(() => parseConfig({ apiUrl: 'not a url', variant: 'preview' })).toThrow(/apiUrl/);
  });

  it('rejects a missing extra object', () => {
    expect(() => parseConfig(undefined)).toThrow();
  });
});

describe('getConfig', () => {
  it('reads and validates the manifest extra', () => {
    expect(getConfig()).toEqual({ apiUrl: 'https://api.example.com', variant: 'preview' });
  });
});
