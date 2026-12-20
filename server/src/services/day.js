// "Today" for streaks, daily words and daily plans follows the students' clock, not the server's:
// in UTC, anything done in India before 5:30 am would count for the day before.
const zone = () => process.env.APP_TIMEZONE || "Asia/Kolkata";

// YYYY-MM-DD in the app's time zone
export const dayOf = (date = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: zone(), year: "numeric", month: "2-digit", day: "2-digit" }).format(date);

// Calendar arithmetic on YYYY-MM-DD strings
export const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5);
export const weekdayOf = (day) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(`${day}T00:00:00Z`).getUTCDay()];
