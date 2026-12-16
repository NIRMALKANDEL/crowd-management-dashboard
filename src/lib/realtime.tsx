import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { io, type Socket } from 'socket.io-client';
import { DEMO, SOCKET_EVENTS, SOCKET_URL } from './config';
import { startMockRealtime } from './mock';
import { classifyPayload, parseAlert, parseLive } from './parse';
import { getToken } from './tokenStore';
import type { AlertEvent } from './types';

export type SocketStatus = 'connecting' | 'live' | 'offline';

interface LiveState {
  site: Record<string, { value: number; t: number }>;
  zones: Record<string, { value: number; t: number; name?: string }>;
}

interface RealtimeCtx {
  status: SocketStatus;
  alerts: AlertEvent[];
  unread: number;
  markAllRead(): void;
  live: LiveState;
  latestAlert: AlertEvent | null;
}

const Ctx = createContext<RealtimeCtx | null>(null);
const MAX_ALERTS = 50;

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SocketStatus>('connecting');
  const [alerts, setAlerts] = useState<AlertEvent[]>([]);
  const [unread, setUnread] = useState(0);
  const [latestAlert, setLatestAlert] = useState<AlertEvent | null>(null);
  const [live, setLive] = useState<LiveState>({ site: {}, zones: {} });
  const seenEvents = useRef(new Set<string>());

  const handle = useCallback((event: string, payload: unknown) => {
    const p = Array.isArray(payload) ? payload[0] : payload;
    // Dev aid: show each new event name + its keys once (never values/tokens).
    if (import.meta.env.DEV && !seenEvents.current.has(event)) {
      seenEvents.current.add(event);
      console.debug('[socket] event', event, p && typeof p === 'object' ? Object.keys(p) : typeof p);
    }
    const kind = SOCKET_EVENTS.alert.includes(event)
      ? 'alert'
      : SOCKET_EVENTS.live.includes(event)
        ? 'live'
        : classifyPayload(p);

    if (kind === 'alert') {
      const a = parseAlert(p);
      if (!a) return;
      setAlerts((prev) => [a, ...prev].slice(0, MAX_ALERTS));
      setUnread((n) => n + 1);
      setLatestAlert(a);
    } else if (kind === 'live') {
      const u = parseLive(p);
      if (!u) return;
      setLive((prev) => {
        const next: LiveState = { site: { ...prev.site }, zones: { ...prev.zones } };
        if (u.zoneId && !u.siteLevel) next.zones[u.zoneId] = { value: u.value, t: u.t, name: u.zoneName };
        if (u.siteId && u.siteLevel) next.site[u.siteId] = { value: u.value, t: u.t };
        return next;
      });
    }
  }, []);

  useEffect(() => {
    if (DEMO) {
      setStatus('live');
      return startMockRealtime(handle);
    }
    const token = getToken();
    if (!token) {
      setStatus('offline');
      return;
    }
    // The server rejects sockets without a valid JWT. Send it in the handshake
    // `auth` payload first (not in the URL, so it stays out of access logs).
    // Only if the server refuses that do we retry once with ?token= instead,
    // because the expected field isn't documented.
    let socket: Socket;
    let triedQuery = false;
    const connect = (useQuery: boolean) => {
      socket = io(SOCKET_URL, {
        transports: ['websocket', 'polling'],
        ...(useQuery ? { query: { token } } : { auth: { token } }),
        reconnectionDelayMax: 10_000,
      });
      socket.on('connect', () => setStatus('live'));
      socket.on('disconnect', () => setStatus('offline'));
      socket.on('connect_error', (err) => {
        setStatus('offline');
        if (!triedQuery && /auth/i.test(err.message)) {
          triedQuery = true;
          socket.removeAllListeners();
          socket.disconnect();
          connect(true);
        }
      });
      socket.onAny(handle);
    };
    connect(false);
    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [handle]);

  const markAllRead = useCallback(() => setUnread(0), []);

  const value = useMemo(
    () => ({ status, alerts, unread, markAllRead, live, latestAlert }),
    [status, alerts, unread, markAllRead, live, latestAlert],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useRealtime() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useRealtime must be inside RealtimeProvider');
  return ctx;
}
