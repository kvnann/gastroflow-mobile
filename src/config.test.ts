import { getConfig, parseConfig } from './config';

// expo-constants pulls in react-native, which the node test environment cannot parse.
vi.mock('expo-constants', () => ({
  default: { expoConfig: { extra: { apiUrl: 'http://localhost:3000', variant: 'preview' } } },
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

  it('rejects a non-url api url', () => {
    expect(() => parseConfig({ apiUrl: 'not a url', variant: 'preview' })).toThrow(/apiUrl/);
  });

  it('rejects a missing extra object', () => {
    expect(() => parseConfig(undefined)).toThrow();
  });
});

describe('getConfig', () => {
  it('reads and validates the manifest extra', () => {
    expect(getConfig()).toEqual({ apiUrl: 'http://localhost:3000', variant: 'preview' });
  });
});
