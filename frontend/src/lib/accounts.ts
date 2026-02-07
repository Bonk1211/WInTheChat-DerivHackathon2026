/**
 * Manage locally-known accounts in localStorage.
 * Only accounts that have logged in on THIS device appear in the switcher.
 */

export interface StoredAccount {
  id: string;
  name: string;
  email: string;
  balance: number;
}

const STORAGE_KEY = "knownAccounts";

/** Return all locally-known accounts. */
export function getKnownAccounts(): StoredAccount[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

/** Add or update an account in the local list. */
export function addKnownAccount(account: StoredAccount): void {
  const accounts = getKnownAccounts();
  const idx = accounts.findIndex((a) => a.id === account.id);
  if (idx >= 0) {
    accounts[idx] = account; // refresh data
  } else {
    accounts.push(account);
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
}

/** Remove a single account from the local list. */
export function removeKnownAccount(id: string): void {
  const accounts = getKnownAccounts().filter((a) => a.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
}

/** Clear all known accounts (full sign-out). */
export function clearKnownAccounts(): void {
  localStorage.removeItem(STORAGE_KEY);
}
