/** How the board writes numbers for a person, the same on every page. */

/** A number with a space between the thousands: 2 000 000. */
export const spaced = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/** A 0–1 fraction as a percentage: whole, with one decimal only under 10%, where it still says something. */
export function percent(v: number): string {
  const p = v * 100;
  return `${p > 0 && p < 10 ? p.toFixed(1) : Math.round(p)}%`;
}

/** A wait in minutes as a person says it: "under 1 min", "14 min", "2 h 5 min". */
export function minutesText(minutes: number): string {
  if (minutes < 1) return 'under 1 min';
  const m = Math.round(minutes);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 === 0 ? `${h} h` : `${h} h ${m % 60} min`;
}
