import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from './api';
import { errorMessage } from './http';
import type { Site } from './types';

interface SiteCtx {
  sites: Site[];
  site: Site | null;
  setSiteId(id: string): void;
  loading: boolean;
  error: string | null;
  /** Selected day as YYYY-MM-DD in the site's time zone; null = today. */
  date: string | null;
  setDate(d: string | null): void;
}

const Ctx = createContext<SiteCtx | null>(null);
const KEY = 'cms.site';

export function SiteProvider({ children }: { children: ReactNode }) {
  const [sites, setSites] = useState<Site[]>([]);
  const [siteId, setSiteIdState] = useState<string | null>(() => {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    api
      .sites()
      .then((list) => alive && setSites(list))
      .catch((e) => alive && setError(errorMessage(e, 'Could not load sites.')))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const setSiteId = (id: string) => {
    setSiteIdState(id);
    try {
      localStorage.setItem(KEY, id);
    } catch {
      /* ignore */
    }
  };

  const site = useMemo(() => sites.find((s) => s.siteId === siteId) ?? sites[0] ?? null, [sites, siteId]);

  return <Ctx.Provider value={{ sites, site, setSiteId, loading, error, date, setDate }}>{children}</Ctx.Provider>;
}

export function useSite() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSite must be inside SiteProvider');
  return ctx;
}
