import { createPendingInvitation } from '@/features/invitations/pending-invitation';
import { secureStorage } from './secure-storage';

export const pendingInvitation = createPendingInvitation(secureStorage);
