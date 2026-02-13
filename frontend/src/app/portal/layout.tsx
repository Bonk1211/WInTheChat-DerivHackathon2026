"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import UserSwitcher from "@/components/auth/UserSwitcher";
import PillNav from "@/components/PillNav/PillNav";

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

  const navItems = [
    { label: "Trade", href: "/portal/user", exact: true },
    { label: "Coach", href: "/portal/user/chat" },
    { label: "Newsletter", href: "/portal/user/newsletter" },
    { label: "Podcast", href: "/portal/user/podcast" },
    { label: "Profile", href: "/portal/user/profile" },
    { label: "Social Content", href: "/portal/manager" },
  ];

  return (
    <div className="min-h-screen">
      {/* Top navigation bar */}
      <nav className="glass sticky top-0 z-[var(--z-fixed)] border-b border-[var(--card-border)]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          {/* Logo */}
          <Link href="/" className="text-lg font-bold tracking-tight transition-colors hover:opacity-80">
            W<span className="gradient-text">In</span>TheChat
          </Link>

          {/* Right: Nav + Avatar */}
          <div className="flex items-center gap-4">
            <PillNav
              items={navItems}
              baseColor="#1A1A1A"
              pillColor="#242424"
              hoveredPillTextColor="#FFFFFF"
              pillTextColor="#AAAAAA"
              initialLoadAnimation={false}
            />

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
