import { CalendarDays } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSite } from '../lib/site';
import { DAY, dateKey, fmtDayLabel } from '../lib/time';

/** "Today" button from the Figma; opens quick picks and a calendar input. */
export default function DatePicker() {
  const { site, date, setDate } = useSite();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  if (!site) return null;
  const tz = site.timezone;
  const today = dateKey(tz);
  const yesterday = dateKey(tz, Date.now() - DAY);
  const pick = (d: string | null) => {
    setDate(d === today ? null : d);
    setOpen(false);
  };

  return (
    <div className="datepicker" ref={ref}>
      <button className="date-btn" onClick={() => setOpen((o) => !o)} aria-haspopup="dialog" aria-expanded={open}>
        <CalendarDays size={16} />
        {fmtDayLabel(date, tz)}
      </button>
      {open && (
        <div className="date-pop" role="dialog" aria-label="Choose a day">
          <button className={!date ? 'on' : ''} onClick={() => pick(null)}>
            Today
          </button>
          <button className={date === yesterday ? 'on' : ''} onClick={() => pick(yesterday)}>
            Yesterday
          </button>
          <label>
            <span>Pick a date</span>
            <input
              type="date"
              max={today}
              value={date ?? today}
              onChange={(e) => e.target.value && pick(e.target.value)}
            />
          </label>
        </div>
      )}
    </div>
  );
}
