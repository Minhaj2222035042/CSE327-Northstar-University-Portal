export const API_URL = (
  import.meta.env.VITE_API_URL ||
  "http://localhost:4000/api"
).replace(/\/+$/, "");

export async function request(endpoint, { signal, timeout = 10000, ...options } = {}) {
  const deadline = AbortSignal.timeout(timeout);
  const requestSignal = signal ? AbortSignal.any([signal, deadline]) : deadline;
  let response;
  let data;
  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      signal: requestSignal,
      credentials: "include",
      headers: {
        ...(options.body && { "Content-Type": "application/json" }),
        ...options.headers,
      },
    });
    const contentType = response.headers.get("content-type") || "";
    data = contentType.includes("application/json") ? await response.json() : null;
  } catch (error) {
    if (signal?.aborted) throw error;
    if (deadline.aborted) throw new Error("The portal server took too long to respond. Try again.");
    if (error instanceof SyntaxError) throw new Error("The portal server returned an invalid response. Try again.");
    throw new Error("Unable to reach the portal server. Check your connection and try again.");
  }

  if (!response.ok || data?.success !== true) {
    const error = new Error(data?.message || "The portal server returned an unexpected response. Try again.");
    error.status = response.status;
    error.reference = data?.reference;
    throw error;
  }
  return data;
}

export function login(credentials) {
  return request("/auth/login", {
    method: "POST",
    body: JSON.stringify(credentials),
  });
}

export function getCurrentUser(signal) {
  return request("/auth/me", { signal });
}

export function logout() {
  return request("/auth/logout", { method: "POST", timeout: 4000 });
}
