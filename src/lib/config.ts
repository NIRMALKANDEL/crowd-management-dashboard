export const DEMO = import.meta.env.VITE_DEMO === 'true' || import.meta.env.MODE === 'demo';

/** Empty = same-origin `/api` (Vite proxy in dev, vercel.json rewrite in prod). */
export const API_BASE: string = import.meta.env.VITE_API_BASE ?? '';

export const SOCKET_URL: string =
  import.meta.env.VITE_SOCKET_URL || 'https://hiring-dev.internal.kloudspot.com';

/**
 * Socket.IO event names. The Swagger spec doesn't list them, so we listen for
 * the likely names AND classify any other event by its payload shape
 * (see realtime.tsx), which keeps the UI working if the names differ.
 */
export const SOCKET_EVENTS = {
  alert: ['alert', 'alerts', 'zone_alert', 'movement'],
  live: ['live_occupancy', 'liveOccupancy', 'occupancy', 'occupancy_update'],
};

export const DEFAULT_PAGE_SIZE = 10;
