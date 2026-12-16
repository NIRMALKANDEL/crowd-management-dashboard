// Session token storage.
// - sessionStorage (not localStorage): the token is gone when the tab/browser
//   closes, and isn't shared with other tabs.
// - Falls back to memory when storage is unavailable (privacy mode, sandboxes).
// - The token is never logged, put in a URL, or shown in the UI.
const KEY = 'cms.auth';
let memory: StoredAuth | null = null;

export interface StoredAuth {
  token: string;
  email: string;
}

/** `exp` (ms) from a JWT payload, or null. Client-side only, NOT a signature check. */
export function tokenExpiry(token: string): number | null {
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const json = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
    return typeof json.exp === 'number' ? json.exp * 1000 : null;
  } catch {
    return null;
  }
}

function isExpired(token: string) {
  const exp = tokenExpiry(token);
  return exp !== null && exp <= Date.now();
}

export function readAuth(): StoredAuth | null {
  let auth: StoredAuth | null = memory;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) auth = JSON.parse(raw) as StoredAuth;
  } catch {
    /* storage unavailable or corrupt: use memory */
  }
  if (!auth || typeof auth.token !== 'string' || isExpired(auth.token)) {
    if (auth) writeAuth(null);
    return null;
  }
  return auth;
}

export function writeAuth(auth: StoredAuth | null) {
  memory = auth;
  try {
    if (auth) sessionStorage.setItem(KEY, JSON.stringify(auth));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function getToken(): string | null {
  return readAuth()?.token ?? null;
}
