import { Redirect, Stack, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import {
  afterSignInTarget,
  keepsInvitationAfterLeaving,
} from '@/features/invitations/invitation-rules';
import { pendingLink } from '@/lib/pending-link';
import { pendingInvitation } from '@/lib/pending-invitation';
import { useSession } from '@/features/session/use-session';

/** Lands a fresh sign-in on the invitation it was started for, or on home. */
function AfterSignIn({ userId }: { userId: string }) {
  const router = useRouter();
  // take() consumes the token, so a repeated effect run (strict mode) must not take it again.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void pendingInvitation.take().then((stored) => {
      const target = afterSignInTarget(stored);
      if (target.kind === 'invite') {
        router.replace({ pathname: '/invite', params: { token: target.token } });
        void pendingLink.clear();
        return;
      }
      router.replace('/');
      // The screen the user was opening before signing in opens on top of home.
      void pendingLink.take(userId).then((link) => {
        if (link !== null) router.push(link);
      });
    });
  }, [router, userId]);
  return null;
}

export default function AuthLayout() {
  const { state } = useSession();
  const signedIn = useRef(false);
  const authenticated = state.status === 'authenticated';
  useEffect(() => {
    signedIn.current = authenticated;
  }, [authenticated]);
  // The sign-out that suppressed saving links has finished once the login screen is up.
  useEffect(() => {
    pendingLink.suppress(false);
  }, []);
  useEffect(
    () => () => {
      if (!keepsInvitationAfterLeaving(signedIn.current)) {
        void pendingInvitation.clear();
        void pendingLink.clear();
      }
    },
    [],
  );
  if (state.status === 'authenticated') return <AfterSignIn userId={state.me.id} />;
  // A stored session that could not be verified is kept, so offline must not look like logged out.
  if (state.status === 'offline') return <Redirect href="/offline" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
