/**
 * Groups items by their store-local `date`, days ascending and items by start. The date comes
 * from the server because a shift belongs to the day in its store's zone, not to the device's.
 */
export function groupByDay<T extends { date: string; startsAt: string }>(
  items: readonly T[],
): { date: string; items: T[] }[] {
  const byDate = new Map<string, T[]>();
  for (const item of items) {
    const day = byDate.get(item.date);
    if (day) day.push(item);
    else byDate.set(item.date, [item]);
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([date, day]) => ({
      date,
      items: day.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)),
    }));
}
