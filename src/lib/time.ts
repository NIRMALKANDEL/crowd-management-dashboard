const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

/** Offset (ms) of `tz` from UTC at the given instant. */
function tzOffset(tz: string, at: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(at));
  const m: Record<string, number> = {};
  for (const p of parts) if (p.type !== 'literal') m[p.type] = Number(p.value);
  const asUtc = Date.UTC(m.year, m.month - 1, m.day, m.hour, m.minute, m.second);
  return asUtc - Math.floor(at / 1000) * 1000;
}

/** UTC epoch ms of local midnight (in `tz`) for the day containing `at`. */
export function startOfDay(tz: string, at = Date.now()): number {
  const off = tzOffset(tz, at);
  const local = at + off;
  return local - (local % DAY) - off;
}

export type RangeKey = 'today' | 'yesterday' | 'last7';

export function rangeFor(key: RangeKey, tz: string, now = Date.now()) {
  const sod = startOfDay(tz, now);
  if (key === 'yesterday') return { fromUtc: sod - DAY, toUtc: sod - 1 };
  if (key === 'last7') return { fromUtc: sod - 6 * DAY, toUtc: now };
  return { fromUtc: sod, toUtc: now };
}

export function fmtTime(ms: number, tz: string): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(ms);
}

export function fmtHour(ms: number, tz: string): string {
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric' }).format(ms);
}

export function fmtDateTime(ms: number, tz: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(ms);
}

export function fmtDwell(minutes: number | null | undefined): string {
  if (minutes == null || Number.isNaN(minutes)) return '—';
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export function timeAgo(ms: number, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 5) return 'just now';
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  return `${Math.round(m / 60)}h ago`;
}

/** "YYYY-MM-DD" for the day containing `at`, in `tz`. */
export function dateKey(tz: string, at = Date.now()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
}

/** Range for a calendar day in the site's time zone; today runs midnight -> now. */
export function dayRange(date: string | null, tz: string, now = Date.now()) {
  const today = dateKey(tz, now);
  if (!date || date === today) {
    const from = startOfDay(tz, now);
    return { fromUtc: from, toUtc: now, isToday: true, dayStart: from };
  }
  const [y, m, d] = date.split('-').map(Number);
  const from = startOfDay(tz, Date.UTC(y, m - 1, d, 12));
  return { fromUtc: from, toUtc: from + DAY - 1, isToday: false, dayStart: from };
}

export function fmtDayLabel(date: string | null, tz: string): string {
  const today = dateKey(tz);
  if (!date || date === today) return 'Today';
  if (date === dateKey(tz, Date.now() - DAY)) return 'Yesterday';
  const [y, m, d] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(Date.UTC(y, m - 1, d));
}

/** 8.5 -> "08min 30sec", 75 -> "1h 15min" (Figma style). */
export function fmtDwellLong(minutes: number | null | undefined): string {
  if (minutes == null || Number.isNaN(minutes)) return '--';
  const totalSec = Math.round(minutes * 60);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}min`;
  return `${String(m).padStart(2, '0')}min ${String(s).padStart(2, '0')}sec`;
}

/** 20 -> "00:20", 95 -> "01:35" (hh:mm, as in the Figma table). */
export function fmtHHMM(minutes: number | null | undefined): string {
  if (minutes == null || Number.isNaN(minutes)) return '--';
  const t = Math.round(minutes);
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

export function fmtClock(ms: number, tz: string): string {
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: true }).format(ms);
}

export function fmtAlertDate(ms: number, tz?: string): string {
  const d = new Intl.DateTimeFormat('en-US', { timeZone: tz, month: 'long', day: '2-digit', year: 'numeric' }).format(ms).replace(',', '');
  const t = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(ms);
  return `${d}  ${t}`;
}
