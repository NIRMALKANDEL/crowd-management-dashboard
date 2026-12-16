import { RefreshCw, TrendingDown, TrendingUp } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Label,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import DatePicker from '../components/DatePicker';
import { api } from '../lib/api';
import { errorMessage } from '../lib/http';
import { useRealtime } from '../lib/realtime';
import { useSite } from '../lib/site';
import { DAY, dayRange, fmtDwellLong, fmtTime } from '../lib/time';
import type { DemographicPoint, DwellResult, OccupancyPoint } from '../lib/types';

interface Data {
  footfall: number;
  footfallPrev: number;
  dwell: DwellResult;
  dwellPrev: DwellResult;
  occupancy: OccupancyPoint[];
  occupancyPrev: OccupancyPoint[];
  demographics: DemographicPoint[];
  loadedAt: number;
}

const TEAL = '#1f8a83';
const MALE = '#5c9e99';
const FEMALE = '#a9dcd7';
const LIVE_RED = '#c0262d';
const nf = new Intl.NumberFormat('en-IN');
const HALF_HOUR = 1_800_000;
const axisTick = { fontSize: 12, fill: '#6b7280' };

export default function Dashboard() {
  const { site, date, loading: sitesLoading, error: sitesError } = useSite();
  const { live, alerts } = useRealtime();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [now, setNow] = useState(Date.now());

  // Move the LIVE marker along once a minute.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const range = useMemo(() => (site ? dayRange(date, site.timezone) : null), [site, date, reload]); // eslint-disable-line react-hooks/exhaustive-deps

  const load = useCallback(async () => {
    if (!site || !range) return;
    setLoading(true);
    setError(null);
    const cur = { fromUtc: range.fromUtc, toUtc: range.toUtc };
    // Same window one day earlier, so "today so far" is compared fairly.
    const prev = { fromUtc: range.fromUtc - DAY, toUtc: range.toUtc - DAY };
    try {
      const [footfall, footfallPrev, dwell, dwellPrev, occupancy, occupancyPrev, demographics] = await Promise.all([
        api.footfall(site.siteId, cur),
        api.footfall(site.siteId, prev),
        api.dwell(site.siteId, cur),
        api.dwell(site.siteId, prev),
        api.occupancy(site.siteId, cur),
        api.occupancy(site.siteId, prev),
        api.demographics(site.siteId, cur),
      ]);
      setNow(Date.now());
      setData({ footfall, footfallPrev, dwell, dwellPrev, occupancy, occupancyPrev, demographics, loadedAt: Date.now() });
    } catch (e) {
      setError(errorMessage(e, 'Could not load dashboard data.'));
    } finally {
      setLoading(false);
    }
  }, [site, range]);

  useEffect(() => {
    load();
  }, [load]);

  const isToday = range?.isToday ?? true;

  // Entries that arrived over the socket since the last load keep footfall live.
  const liveEntries = useMemo(
    () =>
      isToday && data && site
        ? alerts.filter((a) => a.action === 'entry' && a.siteId === site.siteId && a.t > data.loadedAt).length
        : 0,
    [alerts, data, site, isToday],
  );

  // Live: socket value for the site, else sum of its zones, else latest bucket.
  const occupancyNow = useMemo(() => {
    if (!site) return null;
    if (isToday) {
      const s = live.site[site.siteId];
      if (s) return s.value;
      const zones = site.zones.map((z) => live.zones[z.zoneId]).filter(Boolean);
      if (zones.length) return zones.reduce((n, z) => n + z!.value, 0);
      return data?.occupancy.at(-1)?.value ?? null;
    }
    return data?.occupancy.length ? Math.max(...data.occupancy.map((p) => p.value)) : null;
  }, [site, live, data, isToday]);

  const occupancyPrev = isToday
    ? data?.occupancyPrev.at(-1)?.value
    : data?.occupancyPrev.length
      ? Math.max(...data.occupancyPrev.map((p) => p.value))
      : undefined;

  const occSeries = useMemo(() => {
    if (!data) return [];
    // Hourly buckets are drawn at their mid-point; today's line then runs on
    // to the LIVE marker with the latest real-time value.
    const pts = data.occupancy.map((p) => ({ t: Math.min(p.t + HALF_HOUR, now), v: p.value }));
    if (isToday && occupancyNow != null && pts.length && now > pts[pts.length - 1].t) pts.push({ t: now, v: occupancyNow });
    return pts;
  }, [data, isToday, occupancyNow, now]);

  const demoSeries = useMemo(
    () => (data?.demographics ?? []).map((p) => ({ ...p, t: isToday ? Math.min(p.t + HALF_HOUR, now) : p.t + HALF_HOUR })),
    [data, isToday, now],
  );

  const demo = useMemo(() => {
    const male = data?.demographics.reduce((s, p) => s + p.male, 0) ?? 0;
    const female = data?.demographics.reduce((s, p) => s + p.female, 0) ?? 0;
    const total = male + female;
    const malePct = total ? Math.round((male / total) * 100) : 0;
    return { male, female, total, malePct, femalePct: total ? 100 - malePct : 0 };
  }, [data]);

  if (sitesError) return <ErrorBox message={sitesError} onRetry={() => window.location.reload()} />;
  if (sitesLoading || !site || !range) return <div className="card skeleton" style={{ height: 320 }} />;

  const tz = site.timezone;
  const isLoading = loading && !data;
  const xDomain: [number, number] = [range.dayStart, range.dayStart + DAY];
  const xTicks = Array.from({ length: 13 }, (_, i) => range.dayStart + i * 2 * 3_600_000);
  const tickFmt = (t: number) => fmtTime(t, tz);
  const vsLabel = isToday ? 'yesterday' : 'the day before';

  return (
    <div className="page">
      <div className="page-head">
        <h1>Overview</h1>
        <div className="page-actions">
          <button className="icon-btn ghost" onClick={() => setReload((n) => n + 1)} disabled={loading} aria-label="Refresh" title="Refresh">
            <RefreshCw size={16} className={loading ? 'spin' : ''} />
          </button>
          <DatePicker />
        </div>
      </div>

      {error && <ErrorBox message={error} onRetry={() => setReload((n) => n + 1)} />}

      <h2 className="section-title">Occupancy</h2>
      <div className="kpi-row">
        <div className="card kpi-pair">
          <Kpi
            label={isToday ? 'Live Occupancy' : 'Peak Occupancy'}
            loading={isLoading}
            value={occupancyNow == null ? '--' : nf.format(Math.round(occupancyNow))}
            trend={<Trend cur={occupancyNow} prev={occupancyPrev} vs={vsLabel} />}
          />
          <span className="kpi-divider" />
          <Kpi
            label={isToday ? "Today's Footfall" : 'Footfall'}
            loading={isLoading}
            value={data ? nf.format(data.footfall + liveEntries) : '--'}
            trend={<Trend cur={data ? data.footfall + liveEntries : null} prev={data?.footfallPrev} vs={vsLabel} />}
          />
        </div>
        <div className="card">
          <Kpi
            label="Avg Dwell Time"
            loading={isLoading}
            value={data ? fmtDwellLong(data.dwell.avgDwellMinutes) : '--'}
            trend={<Trend cur={data?.dwell.avgDwellMinutes} prev={data?.dwellPrev.avgDwellMinutes} vs={vsLabel} />}
          />
        </div>
      </div>

      <section className="card chart-card">
        <header className="chart-head">
          <h3>Overall Occupancy</h3>
          <span className="legend-dot" style={{ ['--c' as string]: TEAL }}>
            Occupancy
          </span>
        </header>
        {isLoading ? (
          <div className="skeleton chart-skel" />
        ) : occSeries.length === 0 ? (
          <Empty text="No occupancy data for this day yet." />
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={occSeries} margin={{ top: 22, right: 16, left: 4, bottom: 18 }}>
              <defs>
                <linearGradient id="occFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={TEAL} stopOpacity={0.22} />
                  <stop offset="100%" stopColor={TEAL} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#eceff1" strokeDasharray="4 4" />
              <XAxis dataKey="t" type="number" scale="time" domain={xDomain} ticks={xTicks} tickFormatter={tickFmt} tick={axisTick} axisLine={{ stroke: '#d6dadf' }} tickLine={false}>
                <Label value="Time" position="bottom" offset={2} style={{ fontSize: 12, fill: '#374151', fontWeight: 500 }} />
              </XAxis>
              <YAxis tick={axisTick} axisLine={{ stroke: '#d6dadf' }} tickLine={false} allowDecimals={false} width={48}>
                <Label value="Count" angle={-90} position="insideLeft" offset={4} style={{ fontSize: 12, fill: '#374151', fontWeight: 500, textAnchor: 'middle' }} />
              </YAxis>
              <Tooltip
                labelFormatter={(t) => fmtTime(Number(t), tz)}
                formatter={(v) => [nf.format(Math.round(Number(v))), 'Occupancy']}
                contentStyle={{ borderRadius: 8, border: '1px solid #e5e7eb', fontSize: 13 }}
              />
              <Area type="monotone" dataKey="v" stroke={TEAL} strokeWidth={2} fill="url(#occFill)" dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
              {isToday && (
                <ReferenceLine x={Math.min(now, xDomain[1])} stroke={LIVE_RED} strokeDasharray="3 3" strokeWidth={1.5} label={<LiveTag />} />
              )}
            </AreaChart>
          </ResponsiveContainer>
        )}
      </section>

      <h2 className="section-title">Demographics</h2>
      <div className="demo-row">
        <section className="card">
          <h3 className="card-title">Chart of Demographics</h3>
          {isLoading ? (
            <div className="skeleton donut-skel" />
          ) : demo.total === 0 ? (
            <Empty text="No visitors recorded yet." />
          ) : (
            <>
              <div className="donut">
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie
                      data={[
                        { name: 'Males', value: demo.male },
                        { name: 'Females', value: demo.female },
                      ]}
                      dataKey="value"
                      innerRadius={66}
                      outerRadius={90}
                      paddingAngle={2}
                      stroke="none"
                      startAngle={90}
                      endAngle={-270}
                      isAnimationActive={false}
                    >
                      <Cell fill={MALE} />
                      <Cell fill={FEMALE} />
                    </Pie>
                    <Tooltip formatter={(v) => nf.format(Number(v))} contentStyle={{ borderRadius: 8, fontSize: 13 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="donut-center">
                  <span>Total Crowd</span>
                  <strong>100%</strong>
                </div>
              </div>
              <ul className="demo-legend">
                <li>
                  <Person color={MALE} />
                  <strong>{demo.malePct}%</strong> Males <span className="muted">({nf.format(demo.male)})</span>
                </li>
                <li>
                  <Person color={FEMALE} />
                  <strong>{demo.femalePct}%</strong> Females <span className="muted">({nf.format(demo.female)})</span>
                </li>
              </ul>
            </>
          )}
        </section>

        <section className="card chart-card">
          <header className="chart-head">
            <h3>Demographics Analysis</h3>
            <div className="legend-row">
              <span className="legend-dot" style={{ ['--c' as string]: MALE }}>
                Male
              </span>
              <span className="legend-dot" style={{ ['--c' as string]: FEMALE }}>
                Female
              </span>
            </div>
          </header>
          {isLoading ? (
            <div className="skeleton chart-skel" />
          ) : !data?.demographics.length ? (
            <Empty text="No demographic data for this day yet." />
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={demoSeries} margin={{ top: 10, right: 16, left: 4, bottom: 18 }}>
                <defs>
                  <linearGradient id="maleFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={MALE} stopOpacity={0.25} />
                    <stop offset="100%" stopColor={MALE} stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="femaleFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={FEMALE} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={FEMALE} stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#eceff1" strokeDasharray="4 4" />
                <XAxis dataKey="t" type="number" scale="time" domain={xDomain} ticks={xTicks} tickFormatter={tickFmt} tick={axisTick} axisLine={{ stroke: '#d6dadf' }} tickLine={false}>
                  <Label value="Time" position="bottom" offset={2} style={{ fontSize: 12, fill: '#374151', fontWeight: 500 }} />
                </XAxis>
                <YAxis tick={axisTick} axisLine={{ stroke: '#d6dadf' }} tickLine={false} allowDecimals={false} width={48}>
                  <Label value="Count" angle={-90} position="insideLeft" offset={4} style={{ fontSize: 12, fill: '#374151', fontWeight: 500, textAnchor: 'middle' }} />
                </YAxis>
                <Tooltip
                  labelFormatter={(t) => fmtTime(Number(t), tz)}
                  formatter={(v, name) => [nf.format(Number(v)), name === 'male' ? 'Male' : 'Female']}
                  contentStyle={{ borderRadius: 8, border: '1px solid #e5e7eb', fontSize: 13 }}
                />
                <Area type="monotone" dataKey="male" stroke={MALE} strokeWidth={2} fill="url(#maleFill)" dot={false} isAnimationActive={false} />
                <Area type="monotone" dataKey="female" stroke={FEMALE} strokeWidth={2} fill="url(#femaleFill)" dot={false} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </section>
      </div>
    </div>
  );
}

function Kpi({ label, value, trend, loading }: { label: string; value: ReactNode; trend: ReactNode; loading: boolean }) {
  return (
    <div className="kpi">
      <div className="kpi-label">{label}</div>
      {loading ? <div className="skeleton kpi-skel" /> : <div className="kpi-value">{value}</div>}
      <div className="kpi-trend">{loading ? <div className="skeleton trend-skel" /> : trend}</div>
    </div>
  );
}

function Trend({ cur, prev, vs }: { cur?: number | null; prev?: number | null; vs: string }) {
  if (cur == null || prev == null) return <span className="muted">No comparison yet</span>;
  if (prev === 0) return <span className="muted">No data for {vs}</span>;
  const pct = ((cur - prev) / prev) * 100;
  const r = Math.abs(pct) < 1 ? Math.abs(pct).toFixed(1) : Math.round(Math.abs(pct)).toString();
  if (Math.abs(pct) < 0.05) return <span className="trend flat">Same as {vs}</span>;
  return pct > 0 ? (
    <span className="trend up">
      <TrendingUp size={15} /> {r}% More than {vs}
    </span>
  ) : (
    <span className="trend down">
      <TrendingDown size={15} /> {r}% Less than {vs}
    </span>
  );
}

function LiveTag(props: { viewBox?: { x: number; y: number } }) {
  const x = props.viewBox?.x ?? 0;
  const y = props.viewBox?.y ?? 0;
  return (
    <g transform={`translate(${x - 9}, ${y - 20})`}>
      <rect width="18" height="34" rx="3" fill={LIVE_RED} />
      <text x="9" y="17" fill="#fff" fontSize="9" fontWeight="700" textAnchor="middle" dominantBaseline="middle" transform="rotate(-90 9 17)">
        LIVE
      </text>
    </g>
  );
}

function Person({ color }: { color: string }) {
  return (
    <svg width="12" height="20" viewBox="0 0 12 20" aria-hidden="true">
      <circle cx="6" cy="3.2" r="3" fill={color} />
      <path d="M2 7.5h8a1.5 1.5 0 0 1 1.5 1.5v4.5H9.5V20h-7v-6.5H.5V9A1.5 1.5 0 0 1 2 7.5Z" fill={color} />
    </svg>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="empty">{text}</div>;
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="error-box" role="alert">
      <span>{message}</span>
      <button className="btn-ghost" onClick={onRetry}>
        <RefreshCw size={14} /> Retry
      </button>
    </div>
  );
}
