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

  const mainNavItems = [
    { label: "Trade", href: "/portal/user", exact: true },
    { label: "Coach", href: "/portal/user/chat" },
    { label: "Newsletter", href: "/portal/user/newsletter" },
    { label: "Podcast", href: "/portal/user/podcast" },
  ];

  const rightNavItems = [
    { label: "Profile", href: "/portal/user/profile" },
    { label: "Social Content", href: "/portal/manager" },
  ];

  return (
    <div className="min-h-screen">
      <nav className="glass sticky top-0 z-[var(--z-fixed)] border-b border-[var(--card-border)]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 relative">
          <Link href="/" className="text-lg font-bold tracking-tight transition-colors hover:opacity-80 z-10">
            W<span className="gradient-text">In</span>TheChat
          </Link>
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <PillNav items={mainNavItems} />
          </div>
          <div className="z-10 flex items-center gap-4">
            {rightNavItems.map((item) => {
              const active = item.href === "/portal/user/profile"
                ? pathname === item.href
                : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`text-[12px] font-medium tracking-wide transition-colors duration-200 ${active ? "text-white" : "text-white/40 hover:text-white/70"
                    }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="ml-1 h-4 w-px bg-white/[0.08]" />
            <UserSwitcher />
          </div>
        </div>
      </nav>
      <main className="mx-auto max-w-7xl px-6 py-6">{children}</main>
    </div>
  );
}
