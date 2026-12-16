import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import DatePicker from '../components/DatePicker';
import { api } from '../lib/api';
import { DEFAULT_PAGE_SIZE } from '../lib/config';
import { errorMessage } from '../lib/http';
import { useSite } from '../lib/site';
import { dayRange, fmtClock, fmtHHMM } from '../lib/time';
import type { EntriesPage, EntryRecord } from '../lib/types';
import { ErrorBox } from './Dashboard';

const nf = new Intl.NumberFormat('en-IN');

export default function Entries() {
  const { site, date } = useSite();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [data, setData] = useState<EntriesPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  // New site/day/page size -> back to page 1.
  useEffect(() => setPage(1), [site?.siteId, date, pageSize]);

  const range = useMemo(() => (site ? dayRange(date, site.timezone) : null), [site, date, reload]); // eslint-disable-line react-hooks/exhaustive-deps

  const load = useCallback(async () => {
    if (!site || !range) return;
    setLoading(true);
    setError(null);
    try {
      setData(await api.entries(site.siteId, { fromUtc: range.fromUtc, toUtc: range.toUtc }, page, pageSize));
    } catch (e) {
      setError(errorMessage(e, 'Could not load entries.'));
    } finally {
      setLoading(false);
    }
  }, [site, range, page, pageSize]);

  useEffect(() => {
    load();
  }, [load]);

  if (!site) return <div className="card skeleton" style={{ height: 400 }} />;
  const tz = site.timezone;
  const total = data?.totalRecords ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);

  return (
    <div className="page">
      <div className="page-head">
        <h1>Crowd Entries</h1>
        <div className="page-actions">
          <button className="icon-btn ghost" onClick={() => setReload((n) => n + 1)} disabled={loading} aria-label="Refresh" title="Refresh">
            <RefreshCw size={16} className={loading ? 'spin' : ''} />
          </button>
          <DatePicker />
        </div>
      </div>

      {error && <ErrorBox message={error} onRetry={() => setReload((n) => n + 1)} />}

      <div className="card table-card">
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Sex</th>
                <th>Entry</th>
                <th>Exit</th>
                <th>Dwell Time</th>
              </tr>
            </thead>
            <tbody className={loading && data ? 'dim' : ''} aria-busy={loading}>
              {loading && !data
                ? Array.from({ length: Math.min(pageSize, 10) }).map((_, i) => (
                    <tr key={i}>
                      {Array.from({ length: 5 }).map((__, j) => (
                        <td key={j}>
                          <div className="skeleton cell-skel" />
                        </td>
                      ))}
                    </tr>
                  ))
                : data?.records.map((r) => <Row key={`${r.personId}-${r.entryUtc}`} r={r} tz={tz} />)}
              {!loading && data && data.records.length === 0 && (
                <tr>
                  <td colSpan={5}>
                    <div className="empty">No entries for this day.</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <footer className="pager">
        <span className="muted small">
          {nf.format(from)}–{nf.format(to)} of {nf.format(total)}
        </span>
        <nav className="pager-nav" aria-label="Pagination">
          <button className="pg-arrow" onClick={() => setPage((p) => p - 1)} disabled={page <= 1 || loading} aria-label="Previous page">
            <ChevronLeft size={16} />
          </button>
          {pageWindow(page, totalPages).map((p, i) =>
            p === '…' ? (
              <span key={`gap-${i}`} className="pg-gap">
                …
              </span>
            ) : (
              <button key={p} className={`pg ${p === page ? 'active' : ''}`} aria-current={p === page ? 'page' : undefined} onClick={() => setPage(p)} disabled={loading}>
                {p}
              </button>
            ),
          )}
          <button className="pg-arrow" onClick={() => setPage((p) => p + 1)} disabled={page >= totalPages || loading} aria-label="Next page">
            <ChevronRight size={16} />
          </button>
        </nav>
        <label className="muted small page-size">
          Rows
          <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))}>
            {[10, 25, 50].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </footer>
    </div>
  );
}

function Row({ r, tz }: { r: EntryRecord; tz: string }) {
  const raw = r.gender ?? (r as unknown as { sex?: string }).sex ?? null;
  const g = raw?.toLowerCase().startsWith('f') ? 'Female' : raw?.toLowerCase().startsWith('m') ? 'Male' : null;
  const initials = (r.personName || '?')
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return (
    <tr>
      <td>
        <div className="person">
          <span className={`p-avatar ${g?.toLowerCase() ?? ''}`} aria-hidden="true">
            {initials}
          </span>
          <span>{r.personName || r.personId}</span>
        </div>
      </td>
      <td>{g ?? '--'}</td>
      <td>{fmtClock(r.entryUtc, tz)}</td>
      <td>{r.exitUtc ? fmtClock(r.exitUtc, tz) : '--'}</td>
      <td>{fmtHHMM(r.dwellMinutes)}</td>
    </tr>
  );
}

function pageWindow(page: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const out: (number | '…')[] = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(total - 1, page + 1);
  if (start > 2) out.push('…');
  for (let p = start; p <= end; p++) out.push(p);
  if (end < total - 1) out.push('…');
  out.push(total);
  return out;
}
