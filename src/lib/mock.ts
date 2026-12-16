// Sample-data backend used only when VITE_DEMO=true (offline preview).
// Generates deterministic, realistic visits per site per day and derives
// every metric from them, so the cards, charts and table agree.
import { DAY, startOfDay } from './time';
import type { Api, EntryRecord, Site } from './types';

const SITES: Site[] = [
  {
    siteId: 'SITE-AE-DXB-001',
    name: 'Dubai Mall',
    timezone: 'Asia/Dubai',
    country: 'UAE',
    city: 'Dubai',
    zones: [
      { zoneId: 'Z-AE-DXB-001-H', name: 'Luxury Retail Wing', securityLevel: 'high' },
      { zoneId: 'Z-AE-DXB-001-M', name: 'Food Court', securityLevel: 'medium' },
      { zoneId: 'Z-AE-DXB-001-L', name: 'Main Atrium', securityLevel: 'low' },
    ],
  },
  {
    siteId: 'SITE-IN-IDR-002',
    name: 'Phoenix Citadel',
    timezone: 'Asia/Kolkata',
    country: 'India',
    city: 'Indore',
    zones: [
      { zoneId: 'Z-IN-IDR-002-H', name: 'Electronics Floor', securityLevel: 'high' },
      { zoneId: 'Z-IN-IDR-002-M', name: 'Cinema Lobby', securityLevel: 'medium' },
      { zoneId: 'Z-IN-IDR-002-L', name: 'Ground Concourse', securityLevel: 'low' },
    ],
  },
];

const FIRST_M = ['Aarav', 'Omar', 'Rohan', 'Yusuf', 'Kabir', 'Arjun', 'Hamza', 'Vihaan', 'Zaid', 'Ishaan', 'Rahul', 'Faisal'];
const FIRST_F = ['Ananya', 'Fatima', 'Diya', 'Aisha', 'Meera', 'Sara', 'Priya', 'Layla', 'Kavya', 'Noor', 'Isha', 'Mariam'];
const LAST = ['Sharma', 'Khan', 'Patel', 'Al Mansoori', 'Verma', 'Haddad', 'Iyer', 'Rahman', 'Gupta', 'Nair', 'Joshi', 'Saleh'];

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (str: string) => [...str].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

// Relative arrivals per local hour: quiet mornings, lunch bump, evening peak.
const ARRIVAL_CURVE = [0, 0, 0, 0, 0, 0, 0, 0.2, 0.5, 1.2, 2.4, 3.6, 4.6, 4.2, 3.8, 3.9, 4.8, 6.0, 7.2, 7.6, 6.4, 4.4, 2.2, 0.6];
const CURVE_SUM = ARRIVAL_CURVE.reduce((a, b) => a + b, 0);

interface Visit extends EntryRecord {
  exitPlanned: number;
}

const cache = new Map<string, Visit[]>();

function visitsForDay(site: Site, dayStart: number): Visit[] {
  const key = `${site.siteId}:${dayStart}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const r = rng(hash(key));
  const total = 820 + Math.floor(r() * 260);
  const visits: Visit[] = [];
  let n = 0;
  for (let h = 0; h < 24; h++) {
    const count = Math.round((ARRIVAL_CURVE[h] / CURVE_SUM) * total);
    for (let i = 0; i < count; i++) {
      const female = r() < 0.47;
      const first = (female ? FIRST_F : FIRST_M)[Math.floor(r() * 12)];
      const zone = site.zones[Math.floor(r() * site.zones.length)];
      const entryUtc = dayStart + h * 3_600_000 + Math.floor(r() * 3_600_000);
      const dwell = Math.round(12 + Math.pow(r(), 1.6) * 170);
      visits.push({
        personId: `P-${site.siteId.slice(-3)}-${String(++n).padStart(4, '0')}`,
        personName: `${first} ${LAST[Math.floor(r() * LAST.length)]}`,
        gender: female ? 'Female' : 'Male',
        zoneId: zone.zoneId,
        zoneName: zone.name,
        severity: String(zone.securityLevel),
        entryUtc,
        entryLocal: '',
        exitUtc: null,
        exitLocal: null,
        dwellMinutes: dwell,
        exitPlanned: entryUtc + dwell * 60_000,
      });
    }
  }
  visits.sort((a, b) => b.entryUtc - a.entryUtc);
  cache.set(key, visits);
  return visits;
}

function visitsIn(site: Site, from: number, to: number, now = Date.now()): EntryRecord[] {
  const out: EntryRecord[] = [];
  for (let d = startOfDay(site.timezone, from); d <= to; d += DAY) {
    for (const v of visitsForDay(site, d)) {
      if (v.entryUtc < from || v.entryUtc > to || v.entryUtc > now) continue;
      const done = v.exitPlanned <= now;
      out.push({
        ...v,
        exitUtc: done ? v.exitPlanned : null,
        dwellMinutes: done ? v.dwellMinutes : null,
      });
    }
  }
  return out.sort((a, b) => b.entryUtc - a.entryUtc);
}

function activeAt(site: Site, t: number): Visit[] {
  const day = startOfDay(site.timezone, t);
  return [...visitsForDay(site, day - DAY), ...visitsForDay(site, day)].filter(
    (v) => v.entryUtc <= t && v.exitPlanned > t,
  );
}

const siteOf = (id: string) => SITES.find((s) => s.siteId === id) ?? SITES[0];
const wait = (ms = 250 + Math.random() * 350) => new Promise((r) => setTimeout(r, ms));

function hourBuckets(from: number, to: number) {
  const out: number[] = [];
  for (let t = from - (from % 3_600_000); t <= to; t += 3_600_000) out.push(t);
  return out;
}

export const mockApi: Api = {
  async login(email, password) {
    await wait(600);
    const ok = ['test@test.com', 'dummy@example.com'].includes(email.trim().toLowerCase()) && password === '1234567890';
    if (!ok) throw new Error('Invalid email or password.');
    return 'demo.token.value';
  },
  async sites() {
    await wait();
    return SITES;
  },
  async footfall(siteId, { fromUtc, toUtc }) {
    await wait();
    return visitsIn(siteOf(siteId), fromUtc, toUtc).length;
  },
  async dwell(siteId, { fromUtc, toUtc }) {
    await wait();
    const done = visitsIn(siteOf(siteId), fromUtc, toUtc).filter((v) => v.dwellMinutes != null);
    const avg = done.reduce((s, v) => s + (v.dwellMinutes ?? 0), 0) / Math.max(1, done.length);
    return { avgDwellMinutes: Math.round(avg * 100) / 100, dwellRecords: done.length };
  },
  async occupancy(siteId, { fromUtc, toUtc }) {
    await wait();
    const site = siteOf(siteId);
    return hourBuckets(fromUtc, toUtc).map((t) => ({
      t,
      value: activeAt(site, Math.min(t + 1_800_000, toUtc)).length,
    }));
  },
  async demographics(siteId, { fromUtc, toUtc }) {
    await wait();
    const visits = visitsIn(siteOf(siteId), fromUtc, toUtc);
    return hourBuckets(fromUtc, toUtc).map((t) => {
      const inHour = visits.filter((v) => v.entryUtc >= t && v.entryUtc < t + 3_600_000);
      const female = inHour.filter((v) => v.gender === 'Female').length;
      return { t, male: inHour.length - female, female };
    });
  },
  async entries(siteId, { fromUtc, toUtc }, pageNumber, pageSize) {
    await wait();
    const all = visitsIn(siteOf(siteId), fromUtc, toUtc);
    const totalPages = Math.max(1, Math.ceil(all.length / pageSize));
    const page = Math.min(pageNumber, totalPages);
    return {
      siteId,
      totalRecords: all.length,
      totalPages,
      pageNumber: page,
      pageSize,
      records: all.slice((page - 1) * pageSize, page * pageSize),
    };
  },
};

/** Fake Socket.IO feed: alert + live_occupancy events every few seconds. */
export function startMockRealtime(emit: (event: string, payload: unknown) => void): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout>;
  const tick = () => {
    if (stopped) return;
    for (const site of SITES) {
      const now = Date.now();
      const active = activeAt(site, now);
      emit('live_occupancy', { siteId: site.siteId, siteOccupancy: active.length, ts: now });
      for (const z of site.zones) {
        emit('live_occupancy', {
          siteId: site.siteId,
          zoneId: z.zoneId,
          zoneName: z.name,
          occupancy: active.filter((v) => v.zoneId === z.zoneId).length,
          ts: now,
        });
      }
    }
    if (Math.random() < 0.75) {
      const site = SITES[Math.random() < 0.7 ? 0 : 1];
      const zone = site.zones[Math.floor(Math.random() * site.zones.length)];
      const female = Math.random() < 0.47;
      emit('alert', {
        personName: (female ? FIRST_F : FIRST_M)[Math.floor(Math.random() * 12)],
        actionType: Math.random() < 0.55 ? 'entry' : 'exit',
        siteId: site.siteId,
        siteName: site.name,
        zoneId: zone.zoneId,
        zoneName: zone.name,
        severity: zone.securityLevel,
        ts: Date.now(),
      });
    }
    timer = setTimeout(tick, 3500 + Math.random() * 3000);
  };
  timer = setTimeout(tick, 1200);
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
