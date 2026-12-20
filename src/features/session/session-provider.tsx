import { endpoints } from '@kvnann/gastroflow-contracts';
import { useQueryClient } from '@tanstack/react-query';
import { getLocales } from 'expo-localization';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { LAST_CONTEXT_KEY } from '@/features/context/resolve-context';
import { secureStorage } from '@/lib/secure-storage';
import { resetToDeviceLocale, setLocale } from '@/lib/i18n';
import { pendingLink } from '@/lib/pending-link';
import { pushRegistration } from '@/lib/push';
import { pendingInvitation } from '@/lib/pending-invitation';
import { api, bindIdentityEpoch, bindSignedInUser, onSessionExpired, tokenStore } from '@/lib/api';
import { createSessionController, type SessionController } from './session-machine';
import { SessionContext, type SessionValue } from './use-session';

// Called at module scope so the splash cannot hide before the session is restored.
void SplashScreen.preventAutoHideAsync();

/** Restores the session on launch and exposes it through `useSession`; renders nothing while the splash is up. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [controller] = useState<SessionController>(() =>
    createSessionController({
      tokenStore,
      refresh: () => api.refreshSession(),
      loadMe: () => api.call(endpoints.me.get),
      logout: async (refreshToken) => {
        await api.call(endpoints.auth.logout, {
          body: refreshToken === null ? {} : { refreshToken },
        });
      },
      clearCache: () => {
        queryClient.clear();
      },
    }),
  );
  const state = useSyncExternalStore(controller.subscribe, controller.getState);

  useEffect(() => {
    // The expired session cannot unregister the token, so the next sign-in releases it.
    const expire = (): void => {
      void pushRegistration.markForRelease();
      const current = controller.getState();
      // The screen the user was on is resumed only if the same person signs in again.
      if (current.status === 'authenticated') pendingLink.setOwner(current.me.id);
      controller.handleExpired();
    };
    onSessionExpired(expire);
    bindIdentityEpoch(controller.getIdentityEpoch);
    bindSignedInUser(() => {
      const current = controller.getState();
      return current.status === 'authenticated' ? current.me.id : null;
    });
    controller.start().catch(expire);
    return () => {
      onSessionExpired(null);
    };
  }, [controller]);

  useEffect(() => {
    if (state.status !== 'loading') SplashScreen.hide();
  }, [state.status]);

  const profileLocale = state.status === 'authenticated' ? state.me.locale : null;
  useEffect(() => {
    if (profileLocale !== null) void setLocale(profileLocale);
  }, [profileLocale]);

  const anonymous = state.status === 'anonymous';
  useEffect(() => {
    // The previous user's language must not leak into the next sign-in or registration.
    if (anonymous) void resetToDeviceLocale(getLocales());
  }, [anonymous]);

  const value = useMemo<SessionValue>(
    () => ({
      state,
      signIn: async (tokens) => {
        pendingLink.suppress(false);
        await controller.signIn(tokens);
      },
      signOut: async () => {
        // A link meant for the previous account must not surface after the next sign-in.
        await pendingInvitation.clear();
        // Signing out on purpose must not carry the open screen over to the next user.
        pendingLink.suppress(true);
        await pendingLink.clear();
        // The next user of a shared device must not open the previous user's store.
        await secureStorage.deleteItemAsync(LAST_CONTEXT_KEY).catch(() => undefined);
        // The token must leave the account while the session can still authorise it, but never delay logout for long.
        await pushRegistration.unregister();
        await controller.signOut();
      },
      retry: () => controller.retry(),
      applyMe: (me) => controller.applyMe(me),
      dismissExpiredNotice: () => {
        controller.dismissExpiredNotice();
      },
    }),
    [state, controller],
  );

  if (state.status === 'loading') return null;
  return <SessionContext value={value}>{children}</SessionContext>;
}
