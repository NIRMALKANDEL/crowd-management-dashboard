import { ShieldAlert, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useRealtime } from '../lib/realtime';
import type { AlertEvent } from '../lib/types';

/** Pops a toast for high-severity alerts so operators notice them. */
export default function Toasts() {
  const { latestAlert } = useRealtime();
  const [toasts, setToasts] = useState<AlertEvent[]>([]);

  useEffect(() => {
    if (!latestAlert || latestAlert.severity !== 'high') return;
    setToasts((t) => [latestAlert, ...t].slice(0, 3));
    const id = setTimeout(() => setToasts((t) => t.filter((x) => x.id !== latestAlert.id)), 6000);
    return () => clearTimeout(id);
  }, [latestAlert]);

  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((a) => (
        <div key={a.id} className="toast">
          <ShieldAlert size={18} />
          <div>
            <strong>High-security zone {a.action === 'exit' ? 'exit' : 'entry'}</strong>
            <span>
              {a.zoneName ?? a.zoneId} · {a.siteName ?? a.siteId}
            </span>
          </div>
          <button className="icon-btn" aria-label="Dismiss" onClick={() => setToasts((t) => t.filter((x) => x.id !== a.id))}>
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}
