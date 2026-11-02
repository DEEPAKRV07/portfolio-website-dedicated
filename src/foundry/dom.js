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
    const u = new URL(url, location.href);
    return u.protocol === "https:" ? u.href : null;
  } catch {
    return null;
  }
}
