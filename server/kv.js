const KV_BASE = process.env.KV_INTERNAL_URL || process.env.KV_URL || 'https://kv.altare.global';
const KV_NS = process.env.KV_NAMESPACE;
const KV_TOKEN = process.env.KV_TOKEN;

export async function kvGet(key) {
  if (!KV_NS || !KV_TOKEN) {
    console.warn('KV_NAMESPACE eller KV_TOKEN mangler – returnerer null');
    return null;
  }
  const url = `${KV_BASE}/v1/ns/${KV_NS}/values/${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${KV_TOKEN}` },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`KV GET fejlede: ${res.status}`);
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function kvPut(key, value) {
  if (!KV_NS || !KV_TOKEN) {
    console.warn('KV_NAMESPACE eller KV_TOKEN mangler – springer PUT over');
    return;
  }
  const url = `${KV_BASE}/v1/ns/${KV_NS}/values/${encodeURIComponent(key)}`;
  const body = typeof value === 'string' ? value : JSON.stringify(value);
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${KV_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body,
  });
  if (!res.ok) throw new Error(`KV PUT fejlede: ${res.status}`);
}
