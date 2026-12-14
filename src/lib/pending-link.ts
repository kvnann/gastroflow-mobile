import { createPendingLink } from '@/features/links/pending-link';
import { secureStorage } from './secure-storage';

export const pendingLink = createPendingLink(secureStorage);
