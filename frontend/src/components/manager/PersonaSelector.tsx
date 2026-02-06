"use client";

interface Props {
  value: string;
  onChange: (persona: string) => void;
}

const personas = [
  { key: "buffett", label: "Buffett", desc: "Patient, value-driven", color: "border-emerald-500" },
  { key: "trump", label: "Trump", desc: "Hyperbolic, bullish", color: "border-orange-500" },
  { key: "burry", label: "Burry", desc: "Doom-laden, cryptic", color: "border-red-500" },
  { key: "all", label: "All", desc: "Generate all styles", color: "border-[var(--primary)]" },
];

export default function PersonaSelector({ value, onChange }: Props) {
  return (
    <div className="flex gap-2">
      {personas.map((p) => (
        <button
          key={p.key}
          onClick={() => onChange(p.key)}
          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
            value === p.key
              ? `${p.color} bg-[var(--card)]`
              : "border-[var(--card-border)] text-[var(--muted)] hover:text-white"
          }`}
          title={p.desc}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}
