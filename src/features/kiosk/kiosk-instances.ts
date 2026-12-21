import { getConfig } from '@/config';
import { secureStorage } from '@/lib/secure-storage';
import { createDeviceStore } from './device-store';
import { createKioskApi } from './kiosk-api';

export const deviceStore = createDeviceStore(secureStorage);

export const kioskApi = createKioskApi({
  baseUrl: getConfig().apiUrl,
  // Resolved per call: the client would otherwise capture the global fetch at import time.
  fetchFn: (input, init) => fetch(input, init),
  deviceToken: () => deviceStore.token(),
});
