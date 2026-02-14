"use client";

import { useState } from "react";

interface SidebarLeftProps {
    onSectorChange?: (sector: string) => void;
    activeSector?: string;
}

export default function SidebarLeft({ onSectorChange, activeSector: propActiveSector }: SidebarLeftProps) {
    const [activeSector, setActiveSector] = useState(propActiveSector || "All Sectors");

    const handleSectorClick = (sectorId: string, sectorLabel: string) => {
        setActiveSector(sectorLabel);
        onSectorChange?.(sectorId);
    };

    const iconClasses = "w-3.5 h-3.5 fill-current";

    const icons = {
        all: (
            <div className="grid grid-cols-2 gap-0.5 w-3.5 h-3.5">
                <div className="bg-current rounded-[1px]"></div>
                <div className="bg-current rounded-[1px]"></div>
                <div className="bg-current rounded-[1px]"></div>
                <div className="bg-current rounded-[1px]"></div>
            </div>
        ),
        tech: (
            <svg viewBox="0 0 24 24" className={iconClasses}><path d="M20 9V7c0-1.1-.9-2-2-2h-3c0-1.66-1.34-3-3-3S9 3.34 9 5H6c-1.1 0-2 .9-2 2v2c-1.66 0-3 1.34-3 3s1.34 3 3 3v2c0 1.1.9 2 2 2h3c0 1.66 1.34 3 3 3s3-1.34 3-3h3c1.1 0 2-.9 2-2v-2c1.66 0 3-1.34 3-3s-1.34-3-3-3zm-8 5c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z" /></svg>
        ),
        auto: (
            <svg viewBox="0 0 24 24" className={iconClasses}><path d="M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.85 7h10.29l1.08 3.11H5.77L6.85 7zM19 17H5v-5h14v5z" /><circle cx="7.5" cy="14.5" r="1.5" /><circle cx="16.5" cy="14.5" r="1.5" /></svg>
        ),
        energy: (
            <svg viewBox="0 0 24 24" className={iconClasses}><path d="M11.5 20l4.86-9.73H13V4l-5 9.73h3.5V20z" /></svg>
        ),
        finance: (
            <svg viewBox="0 0 24 24" className={iconClasses}><path d="M4 10h2v7H4zm6 0h2v7h-2zm6 0h2v7h-2zM2 22h19v-3H2v3zm19-12c-1.1 0-2 .9-2 2v7c0 1.1.9 2 2 2s2-.9 2-2v-7c0-1.1-.9-2-2-2zM3 8h18V6H3v2z" /></svg>
        ),
        health: (
            <svg viewBox="0 0 24 24" className={iconClasses}><path d="M19 3H5c-1.1 0-1.99.9-1.99 2L3 19c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-1 11h-4v4h-4v-4H6v-4h4V6h4v4h4v4z" /></svg>
        ),
        saved: (
            <svg viewBox="0 0 24 24" className={iconClasses}><path d="M17 3H7c-1.1 0-1.99.9-1.99 2L5 21l7-3 7 3V5c0-1.1-.9-2-2-2z" /></svg>
        ),
        alert: (
            <svg viewBox="0 0 24 24" className={iconClasses}><path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2zm-2 1H8v-6c0-2.48 1.51-4.5 4-4.5s4 2.02 4 4.5v6z" /></svg>
        )
    };

    const sectors = [
        { id: "all", label: "All Sectors", icon: icons.all },
        { id: "tech", label: "Technology", icon: icons.tech },
        { id: "auto", label: "EV & Auto", icon: icons.auto },
        { id: "energy", label: "Energy", icon: icons.energy },
        { id: "finance", label: "Finance", icon: icons.finance },
        { id: "health", label: "Healthcare", icon: icons.health },
    ];

    const tools = [
        { id: "saved", label: "Saved Insights", icon: icons.saved },
        { id: "alert", label: "Alerts", icon: icons.alert },
    ];

    return (
        <aside className="hidden xl:flex flex-col gap-6 sticky top-24 h-[calc(100vh-8rem)] overflow-y-auto pr-4">
            <div className="flex-1">
                {/* Market Sectors */}
                <div className="mb-8">
                    <h3 className="mb-4 text-xs font-bold uppercase tracking-widest text-[var(--text-muted)] px-3">
                        Market Sectors
                    </h3>
                    <div className="space-y-1">
                        {sectors.map((sector) => (
                            <button
                                key={sector.id}
                                onClick={() => handleSectorClick(sector.id, sector.label)}
                                className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-all duration-200 ${activeSector === sector.label
                                    ? "bg-[var(--primary)] text-white shadow-lg shadow-red-500/20"
                                    : "text-[var(--text-secondary)] hover:bg-white/[0.03] hover:text-white"
                                    }`}
                            >
                                <div className={`flex h-5 w-5 items-center justify-center opacity-70 ${activeSector === sector.label ? "opacity-100" : ""}`}>
                                    {sector.icon}
                                </div>
                                {sector.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Tools */}
                <div>
                    <h3 className="mb-4 text-xs font-bold uppercase tracking-widest text-[var(--text-muted)] px-3">
                        Tools
                    </h3>
                    <div className="space-y-1">
                        {tools.map((tool) => (
                            <button
                                key={tool.id}
                                className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-white/[0.03] hover:text-white"
                            >
                                <span className="opacity-70 flex items-center justify-center w-5">{tool.icon}</span>
                                {tool.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </aside>
    );
}
