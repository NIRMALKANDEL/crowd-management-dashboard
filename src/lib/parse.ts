/* eslint-disable @typescript-eslint/no-explicit-any */
// The Swagger spec documents footfall, dwell and entry-exit exactly, but only
// describes occupancy/demographics/login/socket payloads in prose. These
// helpers accept the common shapes so the UI doesn't break on field naming.
import type { AlertEvent, DemographicPoint, LiveUpdate, OccupancyPoint } from './types';

const firstNum = (...vals: any[]): number | undefined => {
  for (const v of vals) {
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  }
  return undefined;
};

const toMs = (v: any): number => {
  if (typeof v === 'number') return v < 1e12 ? v * 1000 : v;
  if (typeof v === 'string') {
    const n = Number(v);
    if (Number.isFinite(n)) return n < 1e12 ? n * 1000 : n;
    const d = Date.parse(v);
    if (!Number.isNaN(d)) return d;
  }
  return NaN;
};

export const listOf = (d: any): any[] => {
  if (Array.isArray(d)) return d;
  if (!d || typeof d !== 'object') return [];
  for (const k of ['buckets', 'data', 'series', 'timeseries', 'timeSeries', 'records', 'items', 'results']) {
    if (Array.isArray(d[k])) return d[k];
    if (d[k] && typeof d[k] === 'object') {
      const inner = listOf(d[k]);
      if (inner.length) return inner;
    }
  }
  return [];
};

const bucketTime = (b: any): number =>
  toMs(
    b.utc ?? b.bucketUtc ?? b.bucketStartUtc ?? b.hourUtc ?? b.startUtc ?? b.fromUtc ??
      b.timestamp ?? b.ts ?? b.time ?? b.hour ?? b.bucket ?? b.local,
  );

export function parseOccupancy(d: any): OccupancyPoint[] {
  return listOf(d)
    .map((b) => ({
      t: bucketTime(b),
      value:
        firstNum(b.avg, b.occupancy, b.avgOccupancy, b.count, b.value, b.max, b.maxOccupancy, b.total) ?? 0,
    }))
    .filter((p) => Number.isFinite(p.t))
    .sort((a, b) => a.t - b.t);
}

export function parseDemographics(d: any): DemographicPoint[] {
  return listOf(d)
    .map((b) => {
      const c = b.counts ?? b.gender ?? b;
      return {
        t: bucketTime(b),
        male: firstNum(c.male, c.maleCount, c.males, c.Male, c.M, c.m) ?? 0,
        female: firstNum(c.female, c.femaleCount, c.females, c.Female, c.F, c.f) ?? 0,
      };
    })
    .filter((p) => Number.isFinite(p.t))
    .sort((a, b) => a.t - b.t);
}

export function parseToken(d: any): string | undefined {
  if (typeof d === 'string' && d.split('.').length === 3) return d;
  const t = d?.token ?? d?.accessToken ?? d?.access_token ?? d?.jwt ?? d?.data?.token ?? d?.data?.accessToken;
  return typeof t === 'string' ? t : undefined;
}

let alertSeq = 0;

export function parseAlert(p: any): AlertEvent | null {
  if (!p || typeof p !== 'object') return null;
  const actionRaw = String(p.actionType ?? p.action ?? p.eventType ?? p.type ?? p.direction ?? '').toLowerCase();
  const action = actionRaw.includes('exit') ? 'exit' : actionRaw.includes('ent') ? 'entry' : actionRaw || 'movement';
  return {
    id: `${Date.now()}-${alertSeq++}`,
    t: Number.isFinite(toMs(p.ts ?? p.timestamp ?? p.time ?? p.utc ?? p.eventUtc))
      ? toMs(p.ts ?? p.timestamp ?? p.time ?? p.utc ?? p.eventUtc)
      : Date.now(),
    action,
    siteId: p.siteId ?? p.site?.siteId,
    siteName: p.siteName ?? p.site?.name ?? (typeof p.site === 'string' ? p.site : undefined),
    zoneId: p.zoneId ?? p.zone?.zoneId,
    zoneName: p.zoneName ?? p.zone?.name ?? (typeof p.zone === 'string' ? p.zone : undefined),
    severity: String(p.severity ?? p.level ?? p.securityLevel ?? 'low').toLowerCase(),
    personName: p.personName ?? p.name,
  };
}

export function parseLive(p: any): LiveUpdate | null {
  if (!p || typeof p !== 'object') return null;
  const siteTotal = firstNum(p.siteOccupancy, p.siteTotal, p.totalOccupancy, p.liveOccupancy);
  const zoneValue = firstNum(p.occupancy, p.count, p.current, p.value, p.total, p.zoneOccupancy);
  const zoneId = p.zoneId ?? p.zone?.zoneId ?? p.floorId;
  const value = siteTotal ?? zoneValue;
  if (value === undefined) return null;
  return {
    siteId: p.siteId ?? p.site?.siteId,
    zoneId,
    zoneName: p.zoneName ?? p.zone?.name ?? p.floor,
    value,
    siteLevel: siteTotal !== undefined || !zoneId,
    t: Number.isFinite(toMs(p.ts ?? p.timestamp ?? p.time)) ? toMs(p.ts ?? p.timestamp ?? p.time) : Date.now(),
  };
}

/** Decide what an unknown socket event is from its payload. */
export function classifyPayload(p: any): 'alert' | 'live' | null {
  if (!p || typeof p !== 'object') return null;
  if ('severity' in p || 'actionType' in p || 'action' in p) return 'alert';
  if (['occupancy', 'liveOccupancy', 'siteOccupancy', 'count', 'current'].some((k) => k in p)) return 'live';
  return null;
}
