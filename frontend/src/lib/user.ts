/** Get the active user ID from localStorage, or empty string if none. */
export function getActiveUserId(): string {
  if (typeof window === "undefined") return "";
  try {
    const stored = localStorage.getItem("user");
    if (stored) return JSON.parse(stored).id;
  } catch {
    /* ignore */
  }
  return "";
}
