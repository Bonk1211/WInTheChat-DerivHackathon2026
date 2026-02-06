import Link from "next/link";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 p-8">
      <div className="text-center">
        <h1 className="text-5xl font-bold tracking-tight">
          W<span className="text-[var(--primary)]">In</span>TheChat
        </h1>
        <p className="mt-3 text-lg text-[var(--muted)]">
          Intelligent Trading Analyst
        </p>
      </div>

      <div className="flex gap-4">
        <Link
          href="/portal/user"
          className="rounded-lg bg-[var(--primary)] px-6 py-3 font-medium text-white transition hover:bg-[var(--primary-hover)]"
        >
          User Portal
        </Link>
        <Link
          href="/portal/manager"
          className="rounded-lg border border-[var(--card-border)] bg-[var(--card)] px-6 py-3 font-medium text-white transition hover:border-[var(--primary)]"
        >
          Manager Portal
        </Link>
      </div>
    </div>
  );
}
