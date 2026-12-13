import { Redirect, Stack } from 'expo-router';
import { useSession } from '@/features/session/use-session';

export default function AuthLayout() {
  const { state } = useSession();
  if (state.status === 'authenticated') return <Redirect href="/" />;
  // A stored session that could not be verified is kept, so offline must not look like logged out.
  if (state.status === 'offline') return <Redirect href="/offline" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
