import { BellOff, MapPin, X } from 'lucide-react';
import { useEffect } from 'react';
import { useRealtime } from '../lib/realtime';
import { useSite } from '../lib/site';
import { fmtAlertDate } from '../lib/time';
import type { AlertEvent } from '../lib/types';

function title(a: AlertEvent) {
  const verb = a.action === 'exit' ? 'Exited' : a.action === 'entry' ? 'Entered' : 'Moved';
  return a.personName ? `${a.personName} ${verb}` : `Visitor ${verb}`;
}

/** Right-hand alerts drawer, as in the Figma. */
export default function AlertsDrawer({ onClose }: { onClose: () => void }) {
  const { alerts } = useRealtime();
  const { site } = useSite();

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);

  const list = site ? alerts.filter((a) => !a.siteId || a.siteId === site.siteId) : alerts;

  return (
    <>
      <div className="drawer-scrim" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label="Alerts">
        <header className="drawer-head">
          <h2>Alerts</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close alerts">
            <X size={18} />
          </button>
        </header>
        <div className="drawer-list">
          {list.length === 0 ? (
            <div className="empty small">
              <BellOff size={20} />
              No alerts yet. Entry and exit events for this site will appear here live.
            </div>
          ) : (
            list.map((a, i) => (
              <article key={a.id} className={`alert-card ${i === 0 ? 'newest' : ''}`}>
                <div className="alert-date">{fmtAlertDate(a.t, site?.timezone)}</div>
                <div className="alert-name">{title(a)}</div>
                <div className="alert-foot">
                  <span className="alert-zone">
                    <MapPin size={13} /> {a.zoneName ?? a.zoneId ?? 'Unknown zone'}
                  </span>
                  <span className={`sev sev-${a.severity}`}>{a.severity}</span>
                </div>
              </article>
            ))
          )}
        </div>
      </aside>
    </>
  );
}
