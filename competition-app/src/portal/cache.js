const PREFIX = 'srl-cache:';

export function readCache(key, maxAgeMs = 10 * 60 * 1000) {
  try {
    const raw = sessionStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const row = JSON.parse(raw);
    if (!row || Date.now() - Number(row.at) > maxAgeMs) return null;
    return row.data;
  } catch {
    return null;
  }
}

export function writeCache(key, data) {
  try {
    sessionStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), data }));
  } catch {
    /* storage full or private mode */
  }
}
