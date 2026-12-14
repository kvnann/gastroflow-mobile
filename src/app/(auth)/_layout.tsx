import { Redirect, Stack, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { parseInviteToken } from '@/features/invitations/pending-invitation';
import { pendingInvitation } from '@/lib/pending-invitation';
import { useSession } from '@/features/session/use-session';

/** Lands a fresh sign-in on the invitation it was started for, or on home. */
function AfterSignIn() {
  const router = useRouter();
  // take() consumes the token, so a repeated effect run (strict mode) must not take it again.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void pendingInvitation.take().then((stored) => {
      const token = parseInviteToken(stored);
      if (token === null) router.replace('/');
      else router.replace({ pathname: '/invite', params: { token } });
    });
  }, [router]);
  return null;
}

export default function AuthLayout() {
  const { state } = useSession();
  const signedIn = useRef(false);
  const authenticated = state.status === 'authenticated';
  useEffect(() => {
    signedIn.current = authenticated;
  }, [authenticated]);
  useEffect(
    () => () => {
      // Leaving the sign-in screens without signing in abandons the invitation; another account
      // signing in later must not be sent to it.
      if (!signedIn.current) void pendingInvitation.clear();
    },
    [],
  );
  if (state.status === 'authenticated') return <AfterSignIn />;
  // A stored session that could not be verified is kept, so offline must not look like logged out.
  if (state.status === 'offline') return <Redirect href="/offline" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
