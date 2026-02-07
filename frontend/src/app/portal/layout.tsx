"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import UserSwitcher from "@/components/auth/UserSwitcher";

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [authed, setAuthed] = useState<boolean | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem("user");
    if (!stored) {
      router.replace("/login");
    } else {
      setAuthed(true);
    }
  }, [router]);

  const isUser = pathname.startsWith("/portal/user");
  const isManager = pathname.startsWith("/portal/manager");

  // Show spinner while checking auth
  if (authed === null) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--primary)] border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      {/* Top navigation bar */}
      <nav className="glass sticky top-0 z-[var(--z-fixed)] border-b border-[var(--card-border)]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          {/* Logo */}
          <Link href="/" className="text-lg font-bold tracking-tight transition-colors hover:opacity-80">
            W<span className="gradient-text">In</span>TheChat
          </Link>

          {/* Portal toggle */}
          <div className="flex gap-1 rounded-lg bg-[var(--background)] p-1">
            <Link
              href="/portal/user"
              className={`rounded-md px-5 py-2 text-sm font-medium transition-all ${
                isUser
                  ? "bg-[var(--primary)] text-white shadow-[var(--shadow-primary)]"
                  : "text-[var(--text-muted)] hover:text-[var(--foreground)]"
              }`}
            >
              User Portal
            </Link>
            <Link
              href="/portal/manager"
              className={`rounded-md px-5 py-2 text-sm font-medium transition-all ${
                isManager
                  ? "bg-[var(--primary)] text-white shadow-[var(--shadow-primary)]"
                  : "text-[var(--text-muted)] hover:text-[var(--foreground)]"
              }`}
            >
              Manager Portal
            </Link>
          </div>

          {/* Right: Sub-nav + Avatar */}
          <div className="flex items-center gap-4">
            {isUser && (
              <div className="flex gap-1 rounded-lg bg-[var(--background-secondary)] p-1">
                {[
                  { href: "/portal/user", label: "Terminal", exact: true },
                  { href: "/portal/user/chat", label: "Coach" },
                  { href: "/portal/user/newsletter", label: "Newsletter" },
                  { href: "/portal/user/profile", label: "Profile" },
                ].map((item) => {
                  const active = item.exact
                    ? pathname === item.href
                    : pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`rounded-md px-4 py-1.5 text-sm font-medium transition-all ${
                        active
                          ? "bg-[var(--background-tertiary)] text-white"
                          : "text-[var(--text-muted)] hover:text-[var(--foreground)]"
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            )}

            {/* User switcher */}
            <UserSwitcher />
          </div>
        </div>
      </nav>

      {/* Page content */}
      <main className="mx-auto max-w-7xl px-6 py-6">{children}</main>
    </div>
  );
}
