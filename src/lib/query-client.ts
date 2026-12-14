import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState } from 'react-native';

// There is no window focus on a phone: coming back to the foreground is the moment to refetch
// stale data, since the app keeps no socket open.
focusManager.setEventListener((handleFocus) => {
  const subscription = AppState.addEventListener('change', (status) => {
    handleFocus(status === 'active');
  });
  return () => {
    subscription.remove();
  };
});

export const queryClient = new QueryClient();
