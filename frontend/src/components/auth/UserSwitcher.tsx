"use client";

import { useState, useEffect, useRef } from "react";
import { getKnownAccounts, addKnownAccount, removeKnownAccount, clearKnownAccounts, getNextAccount } from "@/lib/accounts";

interface UserInfo {
  id: string;
  name: string;
  email: string;
  balance: number;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function formatBalance(balance: number): string {
  return balance.toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export default function UserSwitcher() {
  const [open, setOpen] = useState(false);
  const [users, setUsers] = useState<UserInfo[]>([]);
  const [active, setActive] = useState<UserInfo | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  // Load active user + known accounts from localStorage
  useEffect(() => {
    const stored = localStorage.getItem("user");
    if (stored) {
      try {
        const user = JSON.parse(stored);
        setActive(user);
        addKnownAccount(user); // ensure active user is in the list
      } catch {
        /* ignore */
      }
    }
    setUsers(getKnownAccounts());
  }, []);

  // Refresh known accounts list when dropdown opens
  useEffect(() => {
    if (open) setUsers(getKnownAccounts());
  }, [open]);

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  async function switchUser(user: UserInfo) {
    // Fetch fresh data from the DB so balance is up-to-date
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || ""}/api/auth/login`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: user.email }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        user = data.user;
      }
    } catch {
      /* fall back to cached data */
    }

    setActive(user);
    localStorage.setItem("user", JSON.stringify(user));
    addKnownAccount(user);
    setOpen(false);
    window.location.reload();
  }

  function handleRemoveAccount(id: string) {
    removeKnownAccount(id);
    setUsers(getKnownAccounts());
    if (active?.id === id) {
      handleLogout();
    }
  }

  function handleLogout() {
    const currentId = active?.id || "";

    // Remove this account so they must log in again to use it
    removeKnownAccount(currentId);
    localStorage.removeItem("user");

    const next = getNextAccount(currentId);

    if (next) {
      switchUser(next);
    } else {
      setOpen(false);
      window.location.href = "/login";
    }
  }

  function handleLogoutAll() {
    clearKnownAccounts();
    localStorage.removeItem("user");
    setOpen(false);
    window.location.href = "/login";
  }

  const initials = active ? getInitials(active.name) : "?";
  const otherAccounts = users.filter((u) => u.id !== active?.id);

  return (
    <div className="relative" ref={ref}>
      {/* Avatar button */}
      <button
        onClick={() => setOpen(!open)}
        className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--primary)] text-xs font-bold text-white shadow-[var(--shadow-primary)] transition-transform hover:scale-105"
        aria-label="Switch user"
      >
        {initials}
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute right-0 top-12 z-[var(--z-dropdown)] w-72 animate-scale-in rounded-xl border border-[var(--card-border)] bg-[var(--card)] shadow-[var(--shadow-xl)]">
          {/* Active user header */}
          {active && (
            <div className="border-b border-[var(--card-border)] px-4 py-3">
              <p className="text-sm font-medium text-[var(--text-primary)]">{active.name}</p>
              <p className="text-xs text-[var(--text-muted)]">{active.email}</p>
              <p className="mt-1 text-xs font-medium text-[var(--success)]">
                {formatBalance(active.balance)}
              </p>
            </div>
          )}

          {/* User list */}
          <div className="max-h-52 overflow-y-auto py-1">
            <p className="px-4 py-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Switch account
            </p>
            {otherAccounts.length === 0 && (
              <p className="px-4 py-3 text-xs text-[var(--text-muted)]">No other accounts on this device</p>
            )}
            {otherAccounts.map((user) => (
              <div
                key={user.id}
                className="group flex w-full items-center gap-3 px-4 py-2.5 transition-colors hover:bg-[var(--background-tertiary)]"
              >
                <button
                  onClick={() => switchUser(user)}
                  className="flex flex-1 items-center gap-3 text-left"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--background-tertiary)] text-[10px] font-bold text-[var(--text-secondary)]">
                    {getInitials(user.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-[var(--text-primary)]">{user.name}</p>
                    <p className="truncate text-xs text-[var(--text-muted)]">{user.email}</p>
                  </div>
                </button>
                <button
                  onClick={() => handleRemoveAccount(user.id)}
                  className="shrink-0 rounded p-1 text-xs text-[var(--text-muted)] opacity-0 transition-all hover:bg-[var(--danger)]/10 hover:text-[var(--danger)] group-hover:opacity-100"
                  title="Remove from this device"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="border-t border-[var(--card-border)] p-2">
            <a
              href="/register"
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--text-secondary)] transition-colors hover:bg-[var(--background-tertiary)] hover:text-[var(--text-primary)]"
            >
              <span className="text-base leading-none">+</span>
              Add account
            </a>
            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--danger)] transition-colors hover:bg-[var(--danger)]/10"
            >
              Sign out
            </button>
            {users.length > 1 && (
              <button
                onClick={handleLogoutAll}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-[var(--text-muted)] transition-colors hover:bg-[var(--danger)]/10 hover:text-[var(--danger)]"
              >
                Sign out of all accounts
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
