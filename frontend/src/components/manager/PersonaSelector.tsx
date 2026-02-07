"use client";

interface Props {
  value: string;
  onChange: (persona: string) => void;
}

const personas = [
  { key: "buffett", label: "Buffett", color: "bg-[var(--success)]/10 text-[var(--success)] border-[var(--success)]/30" },
  { key: "trump", label: "Trump", color: "bg-orange-500/10 text-orange-400 border-orange-500/30" },
  { key: "burry", label: "Burry", color: "bg-[var(--primary)]/10 text-[var(--primary)] border-[var(--primary)]/30" },
  { key: "all", label: "All", color: "bg-[var(--accent)]/10 text-[var(--accent)] border-[var(--accent)]/30" },
];

export default function PersonaSelector({ value, onChange }: Props) {
  return (
    <div className="flex items-center bg-[var(--background)] rounded-lg p-1 border border-[var(--card-border)]">
      {personas.map((p) => (
        <button
          key={p.key}
          onClick={() => onChange(p.key)}
          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${value === p.key
              ? `${p.color} border shadow-[var(--shadow-xs)]`
              : "text-[var(--text-muted)] hover:bg-[var(--background-tertiary)] hover:text-[var(--foreground)]"
            }`}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}
