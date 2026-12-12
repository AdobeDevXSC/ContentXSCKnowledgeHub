// Both cookies are HS256-signed with the same secret, so each carries a token
// type and readers check it: a login (tx) cookie must never pass as a session.
export const SESSION_TYP = 'session';
export const TX_TYP = 'tx';

const nonEmpty = (value) => typeof value === 'string' && value.trim() !== '';

/** A verified cookie payload is a session only if typed as one and tied to a user. */
export function asSession(payload) {
  if (!payload || payload.typ !== SESSION_TYP) return null;
  if (!nonEmpty(payload.sub) || !nonEmpty(payload.email)) return null;
  return payload;
}

/** A verified cookie payload is a login transaction only if typed as one. */
export function asTx(payload) {
  if (!payload || payload.typ !== TX_TYP || !nonEmpty(payload.state)) return null;
  return payload;
}

const BASE = 'https://return-to.invalid';
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]/;

/**
 * Only same-site relative redirects. Browsers strip tabs and newlines from
 * URLs, so "/\t/evil.example" would become "//evil.example"; parse the value
 * the way a browser does and keep only the path, query and hash.
 */
export function safeReturnTo(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || CONTROL.test(value) || value.includes('\\')) {
    return '/';
  }
  let url;
  try {
    url = new URL(value, BASE);
  } catch {
    return '/';
  }
  if (url.origin !== BASE) return '/';
  const result = `${url.pathname}${url.search}${url.hash}`;
  return result.startsWith('//') ? '/' : result;
}
