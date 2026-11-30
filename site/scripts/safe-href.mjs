// Link targets in skill Markdown come from other authors. Browsers drop tabs and newlines anywhere in a URL
// and C0 controls or spaces at its ends before reading the scheme, so "java\tscript:" runs as javascript:.
// Refuse any control character outright, then allow only http(s), mailto or a scheme-less target.
export const safeHref = (href) => {
  if (typeof href !== "string" || /[\u0000-\u001f\u007f]/.test(href)) return null;
  const t = href.trim();
  if (!t) return null;
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(t);
  if (scheme) return /^(https?|mailto)$/i.test(scheme[1]) ? t : null;
  return t;
};
