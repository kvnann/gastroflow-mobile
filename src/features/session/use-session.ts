import type { Me, TokenResponse } from '@kvnann/gastroflow-contracts';
import { createContext, use } from 'react';
import type { SessionStatus } from './session-machine';

export interface SessionValue {
  state: SessionStatus;
  signIn: (tokens: TokenResponse) => Promise<void>;
  signOut: () => Promise<void>;
  applyMe: (me: Me) => boolean;
  retry: () => Promise<void>;
  dismissExpiredNotice: () => void;
}

export const SessionContext = createContext<SessionValue | null>(null);

export function useSession(): SessionValue {
  const value = use(SessionContext);
  if (value === null) throw new Error('useSession must be used inside SessionProvider');
  return value;
}
