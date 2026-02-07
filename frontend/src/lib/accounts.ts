export interface StoredAccount {
  id: string;
  name: string;
  email: string;
  balance: number;
}

const STORAGE_KEY = "knownAccounts";

export function getKnownAccounts(): StoredAccount[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

export function addKnownAccount(account: StoredAccount): void {
  const accounts = getKnownAccounts();
  const idx = accounts.findIndex((a) => a.id === account.id);
  if (idx >= 0) {
    accounts[idx] = account; 
  } else {
    accounts.push(account);
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
}

export function removeKnownAccount(id: string): void {
  const accounts = getKnownAccounts().filter((a) => a.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
}

export function clearKnownAccounts(): void {
  localStorage.removeItem(STORAGE_KEY);
}
