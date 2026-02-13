import { ArrowLeft, ArrowRight } from "lucide-react";

interface WizardStepProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  onBack?: () => void;
  onContinue?: () => void; // Optional if button is inside children or custom
  canContinue?: boolean;
  showContinue?: boolean;
  isLastStep?: boolean;
  loading?: boolean;
}

export default function WizardStep({
  title,
  subtitle,
  children,
  onBack,
  onContinue,
  canContinue = true,
  showContinue = true,
  isLastStep = false,
  loading = false,
}: WizardStepProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4 py-12">
      <div className="w-full max-w-2xl animate-fade-in space-y-8">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            {title}
          </h1>
          {subtitle && (
            <p className="text-[var(--text-secondary)]">
              {subtitle}
            </p>
          )}
        </div>

        {/* Content Card */}
        <div className="rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-8 shadow-[var(--shadow-m)] md:p-10">
          {children}
        </div>

        {/* Navigation Actions */}
        <div className="flex items-center justify-between pt-4">
          <div className="w-32">
            {onBack && (
              <button
                onClick={onBack}
                className="group flex items-center text-sm font-medium text-[var(--text-tertiary)] hover:text-[var(--text-primary)] transition-colors"
                disabled={loading}
              >
                <ArrowLeft className="mr-2 h-4 w-4 transition-transform group-hover:-translate-x-1" />
                Go back
              </button>
            )}
          </div>

          <div className="w-32 text-right">
            {showContinue && onContinue && (
              <button
                onClick={onContinue}
                disabled={!canContinue || loading}
                className={`
                  inline-flex items-center justify-center rounded-lg px-6 py-2.5 text-sm font-medium text-white shadow-[var(--shadow-primary)] transition-all
                  ${!canContinue || loading 
                    ? "bg-[var(--text-disabled)] cursor-not-allowed opacity-50" 
                    : "bg-[var(--primary)] hover:bg-[var(--primary-hover)] hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0"
                  }
                `}
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-white" />
                    Saving...
                  </span>
                ) : (
                  <>
                    {isLastStep ? "Finish" : "Continue"}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
