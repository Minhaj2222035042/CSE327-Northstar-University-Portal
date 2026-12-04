
const API_URL = import.meta.env.VITE_API_BASE_URL;

export async function testBackendConnection() {
  try {
    const response = await fetch(`${API_URL}/api/test-db`);

    if (!response.ok) {
      throw new Error("Backend connection failed");
    }

    return await response.json();
  } catch (error) {
    console.error("Connection error:", error);
    throw error;
  }
}
