import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { i18n } from '@/lib/i18n';
import { Alert, AppState } from 'react-native';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAppContext } from '@/features/context/context-provider';
import { useSession } from '@/features/session/use-session';
import { preferencesQuery } from '@/features/notifications/use-notifications';
import { pushRegistration } from '@/lib/push';
import { parsePushData, planTap, queriesToRefresh, showsBanner } from './notification-route';
import type { PermissionStatus } from './push-registration';

// Read by the notification handler, which lives outside React.
let signedInForBanners = false;

// A push that is not one of ours, or arrives while nobody is signed in, is not worth a banner.
Notifications.setNotificationHandler({
  handleNotification: (notification) =>
    Promise.resolve({
      shouldShowBanner: showsBanner(notification.request.content.data, signedInForBanners),
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
});

export interface PushValue {
  /** System permission; `unavailable` on simulators and builds without an EAS project. */
  status: PermissionStatus | 'unavailable' | 'loading';
  /** The one-time card asking the user to turn notifications on is due. */
  promptDue: boolean;
  /** Asks for the system permission and registers this device. */
  enable: () => Promise<void>;
  /** Hides the card without asking; it is not shown again. */
  dismissPrompt: () => void;
}

const PushContext = createContext<PushValue | null>(null);

export function usePush(): PushValue {
  const value = use(PushContext);
  if (value === null) throw new Error('usePush must be used inside PushProvider');
  return value;
}

/**
 * Registers the device's push token after sign-in (without prompting when permission is not yet
 * granted), refreshes cached data when a push arrives and routes taps, including the one that
 * launched the app, once the user is signed in and their businesses are known.
 */
export function PushProvider({ children }: { children: ReactNode }) {
  const { state } = useSession();
  const { status: contextStatus, memberships, membership, storeId, select } = useAppContext();
  const queryClient = useQueryClient();
  const router = useRouter();
  const userId = state.status === 'authenticated' ? state.me.id : null;
  useEffect(() => {
    signedInForBanners = userId !== null;
  }, [userId]);
  const [status, setStatus] = useState<PushValue['status']>('loading');
  const [promptDue, setPromptDue] = useState(false);

  const refreshStatus = useCallback(async (): Promise<PushValue['status']> => {
    const next = await pushRegistration.status();
    setStatus(next);
    return next;
  }, []);

  useEffect(() => {
    if (userId === null) return;
    const run = { cancelled: false };
    const stopped = (): boolean => run.cancelled;
    void (async () => {
      try {
        const current = await refreshStatus();
        if (stopped()) return;
        // A token the previous account could not release must not keep its pushes coming to this device.
        const prefs = await queryClient.query(preferencesQuery).catch(() => null);
        await pushRegistration.releasePending({
          keep: current === 'granted' && prefs?.push !== false,
        });
        if (stopped()) return;
        // With push switched off in the settings nothing is registered, even though the system allows it.
        if (current === 'granted' && prefs?.push !== false) {
          await pushRegistration.register({ ask: false });
        } else if (current === 'undetermined' && (await pushRegistration.shouldPrompt(userId))) {
          if (!stopped()) setPromptDue(true);
        }
      } catch (error) {
        // Push is a convenience: a failed registration is retried at the next sign-in or launch.
        // eslint-disable-next-line no-console -- the only trace of a failed registration; there is no logger.
        console.warn('Push registration failed', error);
      }
    })();
    return () => {
      run.cancelled = true;
    };
  }, [userId, refreshStatus, queryClient]);

  // The permission may have been granted in the system settings while the app was in the background.
  const statusRef = useRef(status);
  useEffect(() => {
    statusRef.current = status;
  }, [status]);
  useEffect(() => {
    if (userId === null) return;
    const subscription = AppState.addEventListener('change', (next) => {
      if (next !== 'active') return;
      const before = statusRef.current;
      void (async () => {
        try {
          const current = await refreshStatus();
          if (current !== 'granted' || before === 'granted') return;
          const prefs = await queryClient.query(preferencesQuery).catch(() => null);
          if (prefs?.push !== false) await pushRegistration.register({ ask: false });
        } catch (error) {
          // eslint-disable-next-line no-console -- the only trace of a failed registration; there is no logger.
          console.warn('Push registration failed', error);
        }
      })();
    });
    return () => {
      subscription.remove();
    };
  }, [userId, refreshStatus, queryClient]);

  const enable = useCallback(async (): Promise<void> => {
    setPromptDue(false);
    if (userId !== null) await pushRegistration.markPrompted(userId);
    try {
      await pushRegistration.register();
      setStatus(await pushRegistration.status());
    } catch (error) {
      // eslint-disable-next-line no-console -- the only trace of a failed registration; there is no logger.
      console.warn('Push registration failed', error);
      await refreshStatus().catch(() => undefined);
    }
  }, [userId, refreshStatus]);

  const dismissPrompt = useCallback((): void => {
    setPromptDue(false);
    if (userId !== null) void pushRegistration.markPrompted(userId);
  }, [userId]);

  useEffect(() => {
    const subscription = Notifications.addNotificationReceivedListener((notification) => {
      const push = parsePushData(notification.request.content.data);
      if (push === null) return;
      for (const queryKey of queriesToRefresh(push)) {
        void queryClient.invalidateQueries({ queryKey });
      }
    });
    return () => {
      subscription.remove();
    };
  }, [queryClient]);

  // `useLastNotificationResponse` also returns the tap that launched the app.
  const response = Notifications.useLastNotificationResponse();
  const pending = useRef<{ id: string; data: unknown } | null>(null);
  const handled = useRef<string | null>(null);
  const wasSignedIn = useRef(false);
  const currentBusinessId = membership?.business.id ?? null;
  useEffect(() => {
    // A tap meant for the previous account must not surface after the next sign-in.
    if (wasSignedIn.current && userId === null) pending.current = null;
    wasSignedIn.current = userId !== null;

    if (
      response?.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER &&
      handled.current !== response.notification.request.identifier
    ) {
      handled.current = response.notification.request.identifier;
      pending.current = { id: handled.current, data: response.notification.request.content.data };
    }
    const tap = pending.current;
    if (tap === null) return;
    const plan = planTap({
      data: tap.data,
      signedIn: userId !== null,
      ready: contextStatus === 'ready',
      memberships,
      currentBusinessId,
      currentStoreId: storeId,
    });
    if (plan.kind === 'wait') return;
    pending.current = null;
    Notifications.clearLastNotificationResponse();
    if (plan.kind === 'drop') return;
    void (async () => {
      if (plan.switchTo !== null) {
        try {
          await select(plan.switchTo.businessId, plan.switchTo.storeId);
        } catch {
          Alert.alert(i18n.t('app:context.switchFailed'));
          return;
        }
      }
      router.push(plan.route);
    })();
  }, [response, userId, contextStatus, memberships, currentBusinessId, storeId, select, router]);

  const value = useMemo<PushValue>(
    () => ({
      status: userId === null ? 'loading' : status,
      promptDue: userId !== null && promptDue,
      enable,
      dismissPrompt,
    }),
    [userId, status, promptDue, enable, dismissPrompt],
  );
  return <PushContext value={value}>{children}</PushContext>;
}
