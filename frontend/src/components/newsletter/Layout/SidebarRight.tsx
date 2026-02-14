"use client";

interface SidebarRightProps {
    onTickerClick?: (ticker: string) => void;
}

export default function SidebarRight({ onTickerClick }: SidebarRightProps) {
    const trending = [
        { ticker: "META", name: "Meta", change: "+2.4%", up: true, subtitle: "Social" },
        { ticker: "NVDA", name: "NVIDIA", change: "-1.2%", up: false, subtitle: "Semis" },
        { ticker: "TSLA", name: "Tesla", change: "+3.1%", up: true, subtitle: "EV" },
        { ticker: "GOOGL", name: "Alphabet", change: "+0.9%", up: true, subtitle: "Tech" },
        { ticker: "AMD", name: "AMD", change: "-1.8%", up: false, subtitle: "Semis" },
        { ticker: "MSFT", name: "Microsoft", change: "+1.5%", up: true, subtitle: "Software" },
    ];

    const events = [
        { time: "Feb 15, 2:00 PM EST", title: "FOMC Meeting Minutes", impact: "High Volatility", color: "bg-red-500" },
        { time: "Feb 17, Pre-Market", title: "NVDA Earnings Report", impact: "Earnings", color: "bg-blue-500" },
        { time: "Feb 18, 8:30 AM EST", title: "Housing Starts Data", impact: "Macro Data", color: "bg-orange-500" },
        { time: "Feb 19, 4:00 PM EST", title: "Tech M&A Deadline", impact: "Corporate", color: "bg-purple-500" },
    ];

    const iconClasses = "w-3.5 h-3.5 fill-current";

    const icons = {
        trending: (
            <svg viewBox="0 0 24 24" className={iconClasses}><path d="M16 6l2.29 2.29-4.88 4.88-4-4L2 16.59 3.41 18l6-6 4 4 6.3-6.29L22 12V6z" /></svg>
        ),
        calendar: (
            <svg viewBox="0 0 24 24" className={iconClasses}><path d="M19 3h-1V1h-2v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.99 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11zM7 10h5v5H7z" /></svg>
        )
    };

    return (
        <aside className="hidden xl:flex flex-col gap-6 sticky top-24 h-[calc(100vh-8rem)] overflow-y-auto pl-6 border-l border-[var(--card-border)]">

            {/* Trending Tickers */}
            <div>
                <h3 className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[var(--text-muted)]">
                    <span className="text-red-500 w-3.5 h-3.5 block">{icons.trending}</span> Trending Tickers
                </h3>
                <div className="space-y-4">
                    {trending.map((item) => (
                        <div
                            key={item.ticker}
                            className="flex items-center justify-between group cursor-pointer hover:bg-white/[0.02] p-1.5 -mx-1.5 rounded-lg transition-colors"
                            onClick={() => onTickerClick?.(item.ticker)}
                        >
                            <div className="flex items-center gap-3">
                                <div className="flex h-8 w-8 items-center justify-center rounded bg-[var(--background-tertiary)] text-[10px] font-bold text-[var(--foreground)] group-hover:bg-[var(--primary)]/10 group-hover:text-[var(--primary)] transition-colors">
                                    {item.ticker}
                                </div>
                                <div>
                                    <p className="text-sm font-semibold text-[var(--foreground)] leading-none">{item.name}</p>
                                    <p className="text-[10px] text-[var(--text-muted)] mt-1">{item.subtitle}</p>
                                </div>
                            </div>
                            <span className={`text-xs font-bold ${item.up === true ? "text-green-500" : item.up === false ? "text-red-500" : "text-[var(--text-muted)]"
                                }`}>
                                {item.change}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            <div className="h-px bg-[var(--card-border)] w-full my-2 opacity-50"></div>

            {/* Upcoming Events */}
            <div className="flex-1">
                <h3 className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[var(--text-muted)]">
                    <span className="text-[var(--primary)] w-3.5 h-3.5 block">{icons.calendar}</span> Upcoming Events
                </h3>
                <div className="relative space-y-7 before:absolute before:left-[5px] before:top-2 before:h-[85%] before:w-[2px] before:bg-[var(--card-border)]">
                    {events.map((event, i) => (
                        <div key={i} className="relative pl-6">
                            <div className={`absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[#0a0a0a] ${event.color} shadow-[0_0_8px_rgba(255,255,255,0.2)]`} />
                            <p className="text-[10px] font-medium text-[var(--text-muted)] mb-0.5 uppercase tracking-wide opacity-80">{event.time}</p>
                            <p className="text-sm font-bold text-[var(--foreground)] leading-tight mb-1.5">{event.title}</p>
                            <span className={`inline-block rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white ${event.color.replace('bg-', 'bg-').replace('500', '500/20')} border ${event.color.replace('bg-', 'border-').replace('500', '500/30')} ${event.color.replace('bg-', 'text-').replace('500', '400')}`}>
                                {event.impact}
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        </aside>
    );
}
