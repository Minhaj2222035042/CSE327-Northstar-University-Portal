const API_URL = (
  import.meta.env.VITE_API_URL ||
  "http://localhost:4000/api"
).replace(/\/+$/, "");

async function request(endpoint, options = {}) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const contentType =
    response.headers.get("content-type") || "";

  const data = contentType.includes("application/json")
    ? await response.json()
    : null;

  if (!response.ok || data?.success === false) {
    const error = new Error(
      data?.message || "Authentication request failed."
    );

    error.status = response.status;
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
  return request("/auth/logout", {
    method: "POST",
  });
}
