/** "About 25 min", "About 1 hr 15 min", "Less than 5 min". Rounds up to 5 minutes. */
export function formatWait(minutes: number): string {
  if (minutes <= 0) return "You're next";
  if (minutes < 5) return "Less than 5 min";
  const rounded = Math.ceil(minutes / 5) * 5;
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  if (h === 0) return `About ${m} min`;
  return m === 0 ? `About ${h} hr` : `About ${h} hr ${m} min`;
}

export function formatClock(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function formatAgo(ms: number): string {
  const min = Math.floor(ms / 60000);
  if (min < 1) return "just now";
  return min === 1 ? "1 min ago" : `${min} min ago`;
}
