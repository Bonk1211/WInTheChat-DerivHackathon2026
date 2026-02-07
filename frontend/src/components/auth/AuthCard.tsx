import Link from "next/link";

interface AuthCardProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: {
    text: string;
    linkText: string;
    href: string;
  };
}

export default function AuthCard({ title, subtitle, children, footer }: AuthCardProps) {
  return (
    <div className="relative flex min-h-screen items-center justify-center px-4">
      {/* Background glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 60% 40% at 50% 30%, rgba(255, 68, 79, 0.06) 0%, transparent 70%)",
        }}
      />

      <div className="relative z-10 w-full max-w-md animate-fade-in">
        {/* Logo */}
        <div className="mb-8 text-center">
          <Link href="/" className="inline-block">
            <h1 className="text-3xl font-bold tracking-tight">
              W<span className="gradient-text">In</span>TheChat
            </h1>
          </Link>
        </div>

        {/* Card */}
        <div className="rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-8 shadow-[var(--shadow-l)]">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-[var(--text-primary)]">{title}</h2>
            <p className="mt-1 text-sm text-[var(--text-tertiary)]">{subtitle}</p>
          </div>

          {children}
        </div>

        {/* Footer link */}
        <p className="mt-6 text-center text-sm text-[var(--text-tertiary)]">
          {footer.text}{" "}
          <Link
            href={footer.href}
            className="font-medium text-[var(--primary)] transition-colors hover:text-[var(--primary-light)]"
          >
            {footer.linkText}
          </Link>
        </p>
      </div>
    </div>
  );
}
