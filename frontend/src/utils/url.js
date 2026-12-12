/** Normalize user-entered URLs so missing https:// never fails validation or creates relative links. */
export function normalizeUrl(value) {
  const s = String(value ?? '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  return `https://${s}`;
}

export function safeHref(value) {
  const normalized = normalizeUrl(value);
  return normalized || '#';
}
