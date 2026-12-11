export function rememberReturn(path) {
  if (path && path.startsWith('/') && !path.startsWith('//')) {
    sessionStorage.setItem('notelab_next', path);
  }
}

export function consumeReturn(fallback = '/dashboard') {
  const next = sessionStorage.getItem('notelab_next');
  sessionStorage.removeItem('notelab_next');
  if (next && next.startsWith('/') && !next.startsWith('//')) return next;
  return fallback;
}
