/** "just now", "12 min ago", "3 hours ago", "2 days ago" */
export function ago(date, now = Date.now()) {
  const min = Math.max(0, Math.round((now - new Date(date)) / 60_000));
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const hours = Math.round(min / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}
