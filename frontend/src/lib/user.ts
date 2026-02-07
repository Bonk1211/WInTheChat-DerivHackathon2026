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

/** Get the active user's display name from localStorage. */
export function getActiveUserName(): string {
  if (typeof window === "undefined") return "";
  try {
    const stored = localStorage.getItem("user");
    if (stored) return JSON.parse(stored).name || "";
  } catch {
    /* ignore */
  }
  return "";
}
