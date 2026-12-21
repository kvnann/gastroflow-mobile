import {
  createApiClient,
  createMemoryTokenStore,
  type ApiClient,
} from '@kvnann/gastroflow-contracts';

/**
 * Client for `/v1/kiosk/*`. Its user token store is empty on purpose: the tablet has no worker
 * session, and the device token is read from the device store for each call, never kept here.
 */
export function createKioskApi(options: {
  baseUrl: string;
  fetchFn: typeof fetch;
  deviceToken: () => string | null;
}): ApiClient {
  return createApiClient({
    baseUrl: options.baseUrl,
    clientKind: 'mobile',
    tokenStore: createMemoryTokenStore(),
    fetchFn: options.fetchFn,
    deviceToken: options.deviceToken,
  });
}
