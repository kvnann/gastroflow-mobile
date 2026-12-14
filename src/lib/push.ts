import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { endpoints } from '@kvnann/gastroflow-contracts';
import { Platform } from 'react-native';
import { getConfig } from '@/config';
import { createPushRegistration, type PermissionStatus } from '@/features/push/push-registration';
import { api } from './api';
import { secureStorage } from './secure-storage';

function toStatus(settings: Notifications.NotificationPermissionsStatus): PermissionStatus {
  if (
    settings.granted ||
    settings.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  ) {
    return 'granted';
  }
  return settings.canAskAgain ? 'undetermined' : 'denied';
}

/** Android 13+ shows the permission prompt only once a channel exists. */
async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('default', {
    name: 'default',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

export const pushRegistration = createPushRegistration({
  isDevice: Device.isDevice,
  platform: Platform.OS === 'ios' ? 'ios' : 'android',
  projectId: getConfig().eas?.projectId,
  storage: secureStorage,
  permissions: {
    get: async () => {
      await ensureChannel();
      return toStatus(await Notifications.getPermissionsAsync());
    },
    request: async () => {
      await ensureChannel();
      return toStatus(await Notifications.requestPermissionsAsync());
    },
  },
  getToken: async (projectId) => (await Notifications.getExpoPushTokenAsync({ projectId })).data,
  api: {
    register: (body) => api.call(endpoints.pushTokens.register, { body }),
    unregister: (body) => api.call(endpoints.pushTokens.unregister, { body }),
  },
});
