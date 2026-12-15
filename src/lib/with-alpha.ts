/**
 * `#RGB` or `#RRGGBB` as `rgba(…, alpha)`. Fading a colour to its own alpha 0, rather than to
 * `transparent`, keeps iOS gradients from passing through grey.
 */
export function withAlpha(hex: string, alpha: number): string {
  const digits = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex)?.[1];
  if (digits === undefined) throw new Error(`Invalid hex color: ${hex}`);
  const full = digits.length === 3 ? digits.replace(/./g, '$&$&') : digits;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  return `rgba(${String(r)}, ${String(g)}, ${String(b)}, ${String(alpha)})`;
}
