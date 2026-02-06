"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  const isUser = pathname.startsWith("/portal/user");
  const isManager = pathname.startsWith("/portal/manager");

  return (
    <div className="min-h-screen">
      {/* Top navigation bar */}
      <nav className="border-b border-[var(--card-border)] bg-[var(--card)]">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
          <Link href="/" className="text-lg font-bold">
            W<span className="text-[var(--primary)]">In</span>TheChat
          </Link>

          <div className="flex gap-1 rounded-lg bg-[var(--background)] p-1">
            <Link
              href="/portal/user"
              className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${
                isUser
                  ? "bg-[var(--primary)] text-white"
                  : "text-[var(--muted)] hover:text-white"
              }`}
            >
              User Portal
            </Link>
            <Link
              href="/portal/manager"
              className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${
                isManager
                  ? "bg-[var(--primary)] text-white"
                  : "text-[var(--muted)] hover:text-white"
              }`}
            >
              Manager Portal
            </Link>
          </div>

          <div className="flex items-center gap-3">
            {isUser && (
              <div className="flex gap-1 text-sm">
                <Link
                  href="/portal/user"
                  className={`rounded-md px-3 py-1 transition ${
                    pathname === "/portal/user"
                      ? "bg-[var(--card-border)] text-white"
                      : "text-[var(--muted)] hover:text-white"
                  }`}
                >
                  Terminal
                </Link>
                <Link
                  href="/portal/user/chat"
                  className={`rounded-md px-3 py-1 transition ${
                    pathname === "/portal/user/chat"
                      ? "bg-[var(--card-border)] text-white"
                      : "text-[var(--muted)] hover:text-white"
                  }`}
                >
                  Coach
                </Link>
                <Link
                  href="/portal/user/newsletter"
                  className={`rounded-md px-3 py-1 transition ${
                    pathname === "/portal/user/newsletter"
                      ? "bg-[var(--card-border)] text-white"
                      : "text-[var(--muted)] hover:text-white"
                  }`}
                >
                  Newsletter
                </Link>
              </div>
            )}
            <div className="h-8 w-8 rounded-full bg-[var(--primary)] flex items-center justify-center text-xs font-bold">
              DT
            </div>
          </div>
        </div>
      </nav>

      {/* Page content */}
      <main className="mx-auto max-w-7xl p-4">{children}</main>
    </div>
  );
}
