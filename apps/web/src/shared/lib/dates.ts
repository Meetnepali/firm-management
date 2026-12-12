/**
 * Date helpers. Dates are ISO `yyyy-mm-dd` strings in state and in the API (they compare lexicographically);
 * `dd/mm/yyyy` is only what the user reads and types.
 */

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;
export const MONTHS_SHORT = MONTHS.map((m) => m.slice(0, 3));

const pad = (n: number): string => String(n).padStart(2, "0");

const partsOf = (iso: string): { y: number; m: number; d: number } | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return match ? { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) } : null;
};

export const isIsoDate = (v: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

/** "2026-11-16" → "16/11/2026"; "" for anything that is not a full date. */
export const formatDate = (iso: string): string => {
  const [y = "", m = "", d = ""] = iso.split("-");
  return y && m && d ? `${d}/${m}/${y}` : "";
};

/**
 * What a user may type for a date → ISO, or null when it is not a real date.
 * Accepts 16/11/2026, 16-11-26, 16.11.2026, 16112026, 161126, and "16/11" when `fallbackIso` supplies the year.
 */
export const parseDate = (text: string, fallbackIso?: string): string | null => {
  const t = text.trim();
  let d: number;
  let m: number;
  let y: number;
  const parts = t.split(/[/.\-\s]+/).filter(Boolean);
  if (parts.length >= 2 && parts.length <= 3 && parts.every((p) => /^\d+$/.test(p))) {
    d = Number(parts[0]);
    m = Number(parts[1]);
    // A day and month alone take the year of the fallback date; without one they are not a date.
    y = parts[2] ? Number(parts[2]) : /^\d{4}-/.test(fallbackIso ?? "") ? Number(fallbackIso?.slice(0, 4)) : NaN;
  } else if (/^\d{6}$|^\d{8}$/.test(t)) {
    d = Number(t.slice(0, 2));
    m = Number(t.slice(2, 4));
    y = Number(t.slice(4));
  } else {
    return null;
  }
  if (y < 100) y += 2000;
  if (!(y >= 1900 && y <= 2999 && m >= 1 && m <= 12 && d >= 1)) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
};

/** "2026-11-16" → "Monday" ("Mon" with `short`); "" for anything that is not a date. */
export const weekdayOf = (iso: string, style: "long" | "short" = "long"): string => {
  const p = partsOf(iso);
  if (!p) return "";
  const day = WEEKDAYS[new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()] ?? "";
  return style === "short" ? day.slice(0, 3) : day;
};

/** "2026-11-16" → "Monday, 16 Nov 2026" (the dashboard header format). */
export const formatLongDate = (iso: string): string => {
  const p = partsOf(iso);
  if (!p) return iso;
  return `${weekdayOf(iso)}, ${p.d} ${MONTHS_SHORT[p.m - 1] ?? ""} ${p.y}`;
};

/** ISO timestamp → "16/11/2026 14:05" in the device's time zone. */
export const formatDateTime = (isoTimestamp: string): string => {
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return isoTimestamp;
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** Today's date on this device, ISO. */
export const todayIso = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** Indian financial year (1 April – 31 March) containing the date; the label reads "FY 2026–27". */
export const fyOf = (iso: string): { from: string; to: string; label: string } => {
  const [y = "1970", m = "01"] = iso.split("-");
  const start = Number(m) >= 4 ? Number(y) : Number(y) - 1;
  return { from: `${start}-04-01`, to: `${start + 1}-03-31`, label: `FY ${start}–${pad((start + 1) % 100)}` };
};

/** The calendar month containing the date; the label reads "November 2026". */
export const monthOf = (iso: string): { from: string; to: string; label: string } => {
  const [ys = "1970", ms = "01"] = iso.split("-");
  const y = Number(ys);
  const m = Number(ms);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${y}-${pad(m)}-01`, to: `${y}-${pad(m)}-${pad(lastDay)}`, label: `${MONTHS[m - 1] ?? ""} ${y}` };
};

/** "9:30", "0930", "9.30" → "09:30" (24-hour); null when it is not a time. */
export const parseTime = (text: string): string | null => {
  const m = /^(\d{1,2})[:. ]?(\d{2})$/.exec(text.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? `${pad(h)}:${pad(min)}` : null;
};
