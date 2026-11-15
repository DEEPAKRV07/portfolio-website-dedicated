export function element(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v;
    else if (k === "text") e.textContent = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k.startsWith("aria-")) e.setAttribute(k, String(v));
    else if (v !== false && v != null) e.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) {
    if (c != null)
      e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return e;
}
export function safeLink(url) {
  try {
    if (typeof url !== "string" || /[\r\n]/.test(url)) return null;
    const raw = url.trim();
    if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(raw)) return raw;
    const decoded = raw.replace(/%2e/gi, ".").replace(/%5c/gi, "\\");
    if (decoded.split(/[\\/]/).includes("..")) return null;
    const u = new URL(raw, location.href);
    if (u.username || u.password) return null;
    if (u.protocol === "https:") return u.href;
    if ((u.protocol === "http:" || u.protocol === "https:") && u.origin === location.origin)
      return u.href;
    return null;
  } catch {
    return null;
  }
}
