import { ApiError } from '@kvnann/gastroflow-contracts';

export type UnpairResult = { kind: 'done' } | { kind: 'discard'; count: number };

/**
 * Ends kiosk mode after the server accepted a manager's code and PIN. A lost response makes the
 * retry meet an already revoked tablet: that counts as accepted. Events still waiting cannot be
 * sent once the tablet is unpaired, so the caller must get an explicit confirmation to drop them.
 */
export async function unpairTablet(deps: {
  unpair: () => Promise<void>;
  pendingCount: () => Promise<number>;
}): Promise<UnpairResult> {
  try {
    await deps.unpair();
  } catch (error) {
    if (!(error instanceof ApiError && error.code === 'KIOSK_DEVICE_REVOKED')) throw error;
  }
  const count = await deps.pendingCount();
  return count > 0 ? { kind: 'discard', count } : { kind: 'done' };
}

interface StoreRef {
  storeId: string;
  businessId: string;
}

/** Waiting events belong to the old store; pairing elsewhere must not record them there. */
export function needsQueueDecision(
  previous: StoreRef | null,
  next: StoreRef,
  pendingCount: number,
): boolean {
  if (previous === null || pendingCount === 0) return false;
  return previous.storeId !== next.storeId || previous.businessId !== next.businessId;
}
