export default function OnboardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] selection:bg-[var(--primary)] selection:text-white">
      {/* Abstract Background Elements similar to Auth */}
      <div 
        className="fixed inset-0 pointer-events-none z-0"
        style={{
          background: "radial-gradient(circle at 50% 10%, rgba(255, 68, 79, 0.05), transparent 40%)"
        }}
      />
      
      <main className="relative z-10">
        {children}
      </main>
    </div>
  );
}
