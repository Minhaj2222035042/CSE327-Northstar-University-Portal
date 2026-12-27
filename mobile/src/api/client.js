export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export function createClient({ baseUrl, development, timeout = 10000, transport = fetch }) {
  return async function request(path, { token, body, method = 'GET', signal } = {}) {
    const base = baseUrl?.trim().replace(/\/+$/, '');
    const allowed = development ? ['https:', 'http:'] : ['https:'];
    let url;
    try {
      url = new URL(base);
      if (!allowed.includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error();
    } catch {
      throw new ApiError('Set EXPO_PUBLIC_API_URL to the portal API address. Release builds require HTTPS.');
    }
    const apiBase = /\/api$/i.test(base) ? base : `${base}/api`;
    const controller = new AbortController();
    const cancel = () => controller.abort();
    signal?.addEventListener('abort', cancel, { once: true });
    if (signal?.aborted) cancel();
    const timer = setTimeout(cancel, path.startsWith('/student/ai/') ? 32000 : timeout);
    try {
      const response = await transport(`${apiBase}${path}`, {
        method,
        signal: controller.signal,
        credentials: 'omit',
        headers: {
          Accept: 'application/json',
          ...(body !== undefined && { 'Content-Type': 'application/json' }),
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const data = await response.json().catch(() => null);
      if (controller.signal.aborted) throw new Error();
      if (!response.ok || data?.success !== true) {
        throw new ApiError(data?.message || 'The portal returned an unexpected response.', response.status);
      }
      return data;
    } catch (error) {
      if (signal?.aborted || error instanceof ApiError) throw error;
      if (controller.signal.aborted) throw new ApiError('The portal took too long to respond. Try again.');
      throw new ApiError('Unable to reach the portal. Check your connection and API address, then retry.');
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
    }
  };
}

export const request = createClient({
  baseUrl: process.env.EXPO_PUBLIC_API_URL,
  development:
    (typeof __DEV__ !== 'undefined' && __DEV__) ||
    process.env.EXPO_PUBLIC_ALLOW_HTTP === 'true',
});
