"use client";

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export type PillNavItem = {
  label: string;
  href: string;
  ariaLabel?: string;
  exact?: boolean;
};

export interface PillNavProps {
  items: PillNavItem[];
  className?: string;
  ease?: string;
  baseColor?: string;
  pillColor?: string;
  hoveredPillTextColor?: string;
  pillTextColor?: string;
  initialLoadAnimation?: boolean;
}

const PillNav: React.FC<PillNavProps> = ({
  items,
  className = '',
}) => {
  const pathname = usePathname();

  const isExternalLink = (href: string) =>
    href.startsWith('http://') ||
    href.startsWith('https://') ||
    href.startsWith('//') ||
    href.startsWith('mailto:') ||
    href.startsWith('tel:') ||
    href.startsWith('#');

  const isActive = (item: PillNavItem) => {
    if (item.exact) return pathname === item.href;
    return pathname === item.href;
  };

  const linkClasses = (active: boolean) =>
    [
      'relative px-4 py-1.5 text-[12px] font-semibold tracking-[0.08em] uppercase no-underline whitespace-nowrap',
      'transition-all duration-200 ease-out rounded-full',
      active
        ? 'text-white bg-white/[0.12]'
        : 'text-[#666] hover:text-white/80',
    ].join(' ');

  return (
    <nav className={`flex items-center ${className}`} role="menubar">
      <div className="flex items-center gap-0.5">
        {items.map((item) => {
          const active = isActive(item);

          const content = (
            <span className="relative z-[1]">{item.label}</span>
          );

          if (isExternalLink(item.href)) {
            return (
              <a
                key={item.href}
                role="menuitem"
                href={item.href}
                className={linkClasses(active)}
                aria-label={item.ariaLabel || item.label}
              >
                {content}
              </a>
            );
          }

          return (
            <Link
              key={item.href}
              role="menuitem"
              href={item.href}
              className={linkClasses(active)}
              aria-label={item.ariaLabel || item.label}
            >
              {content}
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default PillNav;
