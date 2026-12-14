export interface FinishJoinSteps {
  /** Refreshes the memberships so they include the new business. */
  refresh(): Promise<unknown>;
  /** Selects the joined business and store, when it has an active one. */
  select(): Promise<void>;
  goHome(): void;
}

/**
 * Runs the steps after a successful accept. The invitation is used up by then, so a failing step
 * (an offline blip) must not strand the user on the join screen: home reloads the memberships itself.
 */
export async function finishJoin(steps: FinishJoinSteps): Promise<void> {
  try {
    await steps.refresh();
    await steps.select();
  } catch {
    // Home refetches the memberships and falls back to the first valid context.
  }
  steps.goHome();
}
