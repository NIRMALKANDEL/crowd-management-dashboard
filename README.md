# Crowd Management System – Frontend

A responsive single-page dashboard for the Kloudspot Crowd Management System assessment: login, live occupancy, footfall, dwell time, occupancy and demographic charts, real-time Socket.IO alerts, and a paginated visitor entry/exit table.

**Live demo:** _coming soon_

## Features

- **Login** – login ID + password with show/hide toggle, inline errors, all other routes protected; an expired token sends you back to login.
- **Overview dashboard** (matches the Figma)
  - Live Occupancy, Today's Footfall and Avg Dwell Time, each with "% more/less than yesterday" for the same time window.
  - Overall Occupancy chart with a red **LIVE** marker at the current time.
  - Chart of Demographics (male/female donut with percentages) and Demographics Analysis (male vs female over the day).
  - Day picker ("Today" button): Today, Yesterday or any past date.
- **Crowd Entries** – Name, Sex, Entry, Exit and Dwell Time (hh:mm), paginated, for the chosen day.
- **Real-time** – Socket.IO (no polling) updates live occupancy and footfall, fills the Alerts drawer (newest highlighted, severity badges) with an unread badge on the bell, and pops a toast for high-security zones. Connection status is shown in the sidebar.
- **Multi-site** – site picker from `GET /api/sites`; all times shown in the site's own time zone.
- Loading skeletons, empty and error states with retry; tokens are never logged.

## Tech stack

React 18 · TypeScript · Vite · React Router · Axios · Recharts · socket.io-client · lucide-react · plain CSS

## API usage

| Screen | Endpoint |
|---|---|
| Login | `POST /api/auth/login` |
| Site picker | `GET /api/sites` |
| Footfall card | `POST /api/analytics/footfall` |
| Dwell card | `POST /api/analytics/dwell` |
| Occupancy chart, live card fallback | `POST /api/analytics/occupancy` |
| Demographics charts | `POST /api/analytics/demographics` |
| Crowd Entries table | `POST /api/analytics/entry-exit` |

All analytics calls send `siteId`, `fromUtc`, `toUtc` (epoch ms). "Today" is midnight to now in the site's time zone.

## Project structure

```
src/
  lib/          api client, auth, site + realtime contexts, parsing, time helpers, sample-data backend
  components/   layout, stat card, alerts panel, toasts
  pages/        Login, Dashboard, Entries
```

## Security

- **Token handling:** JWT kept in `sessionStorage` (cleared when the browser closes, not shared across tabs), never logged, never put in a URL. Expired tokens are discarded on load and the user is signed out automatically at the token's expiry time; any `401` from the API also signs out.
- **Protected routes:** every page except Login requires a session; after login only internal paths are followed (no open redirect).
- **Real-time auth:** the Socket.IO connection sends the JWT in the handshake `auth` payload (falls back to `?token=` only if the server rejects that) and is closed on logout.
- **No CORS / mixed-origin calls in production:** `/api` is proxied by Vercel, so the browser only talks to the app's own origin.
- **Security headers (vercel.json):** Content-Security-Policy (scripts only from the app itself; network only to the app and the Kloudspot host), `X-Frame-Options: DENY`, `nosniff`, strict referrer policy, HSTS, and a locked-down Permissions-Policy.
- **XSS-safe rendering:** all API and socket data is rendered as React text (no `dangerouslySetInnerHTML`); server error messages are length-checked before display.
- **Friendly failures:** timeouts, offline, `429` rate limits and `5xx` errors show a clear message with Retry instead of raw errors.
- **No secrets in the repo:** `.env` files are git-ignored; there are no keys or credentials in the code.

## Notes

- The Swagger spec documents occupancy, demographics, the login token and the Socket.IO events only in prose, so `src/lib/parse.ts` accepts the common field-name variants. In dev, each new socket event name and its payload keys are printed once to the console.
- Unknown socket events are classified by payload shape (alert vs occupancy update), so the UI keeps working if event names differ.
