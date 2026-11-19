// Small date helpers (no external dependency)
export const DAY_MS = 86400000;

export const startOfDay = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};
export const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
export const addMonths = (d, n) => {
  const x = new Date(d);
  x.setDate(1);
  x.setMonth(x.getMonth() + n);
  return x;
};
export const startOfWeek = (d, weekStartsOn = 0) => {
  const x = startOfDay(d);
  const diff = (x.getDay() - weekStartsOn + 7) % 7;
  return addDays(x, -diff);
};
export const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
export const sameDay = (a, b) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
export const minutesOfDay = (d) => d.getHours() * 60 + d.getMinutes();

export const fmtTime = (d) =>
  d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
export const fmtMonthYear = (d) => d.toLocaleDateString([], { month: 'long', year: 'numeric' });
export const fmtDayShort = (d) => d.toLocaleDateString([], { weekday: 'short' });
export const fmtFull = (d) =>
  d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

// yyyy-mm-dd in local time
export const toDateKey = (d) => {
  const x = new Date(d);
  const m = String(x.getMonth() + 1).padStart(2, '0');
  const day = String(x.getDate()).padStart(2, '0');
  return `${x.getFullYear()}-${m}-${day}`;
};
export const fromDateKey = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
// hh:mm in local time
export const toTimeKey = (d) =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
export const combine = (dateKey, timeKey) => {
  const d = fromDateKey(dateKey);
  const [h, m] = (timeKey || '00:00').split(':').map(Number);
  d.setHours(h, m, 0, 0);
  return d;
};

export const snap = (min, step = 15) => Math.round(min / step) * step;
