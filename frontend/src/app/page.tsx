import Link from "next/link";

export default function Home() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6">
      {/* Background gradient */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 80% 60% at 50% 40%, rgba(255, 68, 79, 0.08) 0%, transparent 70%)",
        }}
      />

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center gap-10 text-center">
        {/* Logo */}
        <div className="animate-fade-in">
          <h1 className="text-6xl font-bold tracking-tight md:text-7xl">
            W<span className="gradient-text">In</span>TheChat
          </h1>
          <p className="mt-4 text-lg text-[var(--text-secondary)] md:text-xl">
            AI-Powered Intelligent Trading Analyst
          </p>
        </div>

        {/* Feature highlights */}
        <div
          className="flex flex-wrap justify-center gap-6 text-sm text-[var(--text-tertiary)]"
          style={{ animationDelay: "0.15s" }}
        >
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--primary)]" />
            Behavioral Analysis
          </div>
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)]" />
            AI Coaching
          </div>
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
            Content Generation
          </div>
        </div>

        {/* CTA Buttons */}
        <div className="flex flex-wrap justify-center gap-4 animate-fade-in" style={{ animationDelay: "0.25s" }}>
          <Link
            href="/login"
            className="group relative rounded-lg bg-[var(--primary)] px-8 py-3.5 font-medium text-white transition-all hover:bg-[var(--primary-hover)] hover:shadow-[var(--shadow-primary)]"
          >
            <span className="relative z-10">Sign in</span>
          </Link>
          <Link
            href="/register"
            className="rounded-lg border border-[var(--card-border)] bg-[var(--card)] px-8 py-3.5 font-medium text-white transition-all hover:border-[var(--primary)] hover:bg-[var(--background-tertiary)]"
          >
            Create account
          </Link>
        </div>

        {/* Portal quick links */}
        <div className="flex gap-4 text-sm animate-fade-in" style={{ animationDelay: "0.3s" }}>
          <Link href="/portal/user" className="text-[var(--text-tertiary)] transition-colors hover:text-[var(--primary)]">
            User Portal &rarr;
          </Link>
          <Link href="/portal/manager" className="text-[var(--text-tertiary)] transition-colors hover:text-[var(--primary)]">
            Manager Portal &rarr;
          </Link>
        </div>

        {/* Stats bar */}
        <div
          className="mt-4 flex gap-12 text-center animate-fade-in"
          style={{ animationDelay: "0.4s" }}
        >
          <div>
            <p className="text-2xl font-bold text-[var(--primary)]">6+</p>
            <p className="text-xs text-[var(--text-muted)]">AI Agents</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-[var(--foreground)]">Real-time</p>
            <p className="text-xs text-[var(--text-muted)]">Event Pipeline</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-[var(--success)]">3</p>
            <p className="text-xs text-[var(--text-muted)]">Personas</p>
          </div>
        </div>
      </div>

      {/* Bottom subtle branding */}
      <div className="absolute bottom-6 text-xs text-[var(--text-disabled)]">
        Built with Next.js &middot; Powered by AI
      </div>
    </div>
  );
}
