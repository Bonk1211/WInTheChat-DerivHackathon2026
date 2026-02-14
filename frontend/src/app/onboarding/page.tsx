"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getOnboardingProfile } from "@/lib/api";
import { getActiveUserId } from "@/lib/user";

import WizardStep from "@/components/onboarding/WizardStep";
import {
  Briefcase,
  TrendingUp,
  Shield,
  Target,
  Clock,
  DollarSign,
  Globe,
  CheckCircle2
} from "lucide-react";

interface ProfileData {
 
  investment_experience_years: string;
  products_traded: string[];
  trading_frequency_per_month: string;

 
  investment_objective: string;
  investment_horizon: string;
  risk_tolerance: string;
  max_acceptable_loss_pct: number;

  
  employment_status: string;
  annual_income_range: string;
  liquid_net_worth_usd: string;
  total_net_worth_usd: string;

  country_residence: string;
  state_residence: string;
  source_of_funds: string;
}

const INITIAL_DATA: ProfileData = {
  investment_experience_years: "",
  products_traded: [],
  trading_frequency_per_month: "",
  investment_objective: "",
  investment_horizon: "",
  risk_tolerance: "",
  max_acceptable_loss_pct: 10,
  employment_status: "",
  annual_income_range: "",
  liquid_net_worth_usd: "",
  total_net_worth_usd: "",
  country_residence: "",
  state_residence: "",
  source_of_funds: "",
};

function SelectionCard({
  selected,
  onClick,
  title,
  description,
  icon: Icon
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  description?: string;
  icon?: any;
}) {
  return (
    <div
      onClick={onClick}
      className={`
        cursor-pointer rounded-xl border p-4 transition-all
        ${selected
          ? "border-[var(--primary)] bg-[var(--primary)]/10 ring-1 ring-[var(--primary)] text-[var(--text-primary)]"
          : "border-[var(--border-light)] bg-[var(--card-hover)] hover:border-[var(--border-medium)] text-[var(--text-secondary)]"
        }
      `}
    >
      <div className="flex items-center gap-3">
        {Icon && (
          <div className={`rounded-lg p-2 ${selected ? "bg-[var(--primary)] text-white" : "bg-[var(--background-tertiary)] text-[var(--text-tertiary)]"}`}>
            <Icon size={20} />
          </div>
        )}
        <div className="text-left">
          <div className={`font-medium ${selected ? "text-[var(--primary-light)]" : ""}`}>{title}</div>
          {description && <div className="text-xs text-[var(--text-muted)] mt-0.5">{description}</div>}
        </div>
      </div>
    </div>
  );
}

//Main Page

export default function OnboardingPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isEditMode = searchParams.get("edit") === "true";

  const [step, setStep] = useState(isEditMode ? 1 : 0);
  const [data, setData] = useState<ProfileData>(INITIAL_DATA);
  const [loading, setLoading] = useState(false);
  const [prefilling, setPrefilling] = useState(isEditMode);
  const [user, setUser] = useState<{ id: string; name: string } | null>(null);
  const [result, setResult] = useState<{
    suitability_tier: string;
    confidence: Record<string, number>;
  } | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem("user");
    if (stored) {
      setUser(JSON.parse(stored));
    } else {
    }
  }, []);

  // Pre-fill data during edit mode
  useEffect(() => {
    if (!isEditMode || !user) return;

    const fetchProfile = async () => {
      try {
        const res = await getOnboardingProfile(user.id);
        if (res.profile) {
          const p = res.profile as Record<string, any>;
          setData({
            investment_experience_years: p.investment_experience_years || "",
            products_traded: p.products_traded || [],
            trading_frequency_per_month: p.trading_frequency_per_month || "",
            investment_objective: p.investment_objective || "",
            investment_horizon: p.investment_horizon || "",
            risk_tolerance: p.risk_tolerance || "",
            max_acceptable_loss_pct: p.max_acceptable_loss_pct ?? 10,
            employment_status: p.employment_status || "",
            annual_income_range: p.annual_income_range || "",
            liquid_net_worth_usd: p.liquid_net_worth_usd || "",
            total_net_worth_usd: p.total_net_worth_usd || "",
            country_residence: p.country_residence || "",
            state_residence: p.state_residence || "",
            source_of_funds: p.source_of_funds || "",
          });
        }
      } catch (e) {
        console.error("Failed to load existing profile:", e);
      } finally {
        setPrefilling(false);
      }
    };

    fetchProfile();
  }, [isEditMode, user]);

  const update = (field: keyof ProfileData, value: any) => {
    setData((prev) => ({ ...prev, [field]: value }));
  };

  const toggleProduct = (product: string) => {
    setData((prev) => {
      const list = prev.products_traded.includes(product)
        ? prev.products_traded.filter((p) => p !== product)
        : [...prev.products_traded, product];
      return { ...prev, products_traded: list };
    });
  };

  const nextStep = () => setStep((s) => s + 1);
  const prevStep = () => setStep((s) => s - 1);

  const handleSubmit = async () => {
    if (!user) return;
    setLoading(true);

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || ""}/api/users/${user.id}/onboarding`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (res.ok) {
        const body = await res.json();
        if (body.suitability_tier) {
          setResult({
            suitability_tier: body.suitability_tier,
            confidence: body.confidence || {},
          });
          setStep(5); // Go to results step
        } else {
          router.push("/portal/user");
        }
      } else {
        alert("Failed to save profile. Please try again.");
      }
    } catch (e) {
      console.error(e);
      alert("Error saving profile");
    } finally {
      setLoading(false);
    }
  };

  // Show loading state while pre-filling data in edit mode
  if (prefilling) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-4">
        <div className="flex items-center gap-3 text-[var(--text-muted)]">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--text-muted)]/20 border-t-[var(--primary)]" />
          Loading your profile...
        </div>
      </div>
    );
  }


  if (step === 0) {
    return (
      <WizardStep
        title="Welcome aboard!"
        subtitle={`Hey ${user?.name || "there"}, let's personalize your trading experience.`}
        onContinue={nextStep}
        showContinue={true}
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-4 rounded-xl bg-[var(--background-secondary)] p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-500/20 text-green-500">
              <CheckCircle2 size={20} />
            </div>
            <div>
              <div className="font-medium text-[var(--text-primary)]">Account created</div>
              <div className="text-sm text-[var(--text-muted)]">Your secure ID is ready</div>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-xl bg-[var(--background-tertiary)] p-4 border border-[var(--primary)]/30">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--primary)]/20 text-[var(--primary-light)]">
              <div className="animate-pulse h-3 w-3 rounded-full bg-[var(--primary)]"></div>
            </div>
            <div>
              <div className="font-medium text-[var(--text-primary)]">Profile Setup</div>
              <div className="text-sm text-[var(--text-muted)]">We need a few details to tailor insights</div>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-xl bg-[var(--background-secondary)] p-4 opacity-50">
            <div className="h-10 w-10 rounded-full bg-[var(--gray-800)]"></div>
            <div>
              <div className="font-medium text-[var(--text-secondary)]">Complete Onboarding</div>
            </div>
          </div>
        </div>
      </WizardStep>
    );
  }

  if (step === 1) {
    const canContinue = !!data.investment_experience_years && !!data.trading_frequency_per_month && data.products_traded.length > 0;

    return (
      <WizardStep
        title={isEditMode ? "Edit Experience" : "Experience"}
        subtitle={isEditMode ? "Update your trading experience details" : "Tell us about your trading journey"}
        onBack={isEditMode ? () => router.back() : prevStep}
        onContinue={nextStep}
        canContinue={canContinue}
      >
        <div className="space-y-6">

          {/* Experience Years */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-[var(--text-secondary)]">Years of investment experience</label>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {["0-1", "1-3", "3-5", "5-10", "10+"].map(opt => (
                <SelectionCard
                  key={opt}
                  title={opt + " Years"}
                  selected={data.investment_experience_years === opt}
                  onClick={() => update("investment_experience_years", opt)}
                  icon={Briefcase}
                />
              ))}
            </div>
          </div>

          {/* Products */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-[var(--text-secondary)]">Products traded (Select all that apply)</label>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {["Stocks", "Crypto", "ETFs", "Options", "Forex", "Bonds"].map(opt => (
                <SelectionCard
                  key={opt}
                  title={opt}
                  selected={data.products_traded.includes(opt)}
                  onClick={() => toggleProduct(opt)}
                  icon={TrendingUp} // Basic icon for all, could customize
                />
              ))}
            </div>
          </div>

          {/* Frequency */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-[var(--text-secondary)]">Trades per month</label>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {["0-5", "6-20", "21-50", "50+"].map(opt => (
                <div
                  key={opt}
                  onClick={() => update("trading_frequency_per_month", opt)}
                  className={`cursor-pointer rounded-lg border p-3 text-center text-sm transition-colors
                    ${data.trading_frequency_per_month === opt
                      ? "border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary-light)]"
                      : "border-[var(--border-light)] hover:border-[var(--border-medium)]"
                    }`}
                >
                  {opt}
                </div>
              ))}
            </div>
          </div>

        </div>
      </WizardStep>
    );
  }

  if (step === 2) {
    const canContinue = !!data.investment_objective && !!data.investment_horizon && !!data.risk_tolerance;

    return (
      <WizardStep
        title={isEditMode ? "Edit Objectives & Risk" : "Objectives & Risk"}
        subtitle={isEditMode ? "Update your investment preferences" : "Help us manage your insights responsibly"}
        onBack={prevStep}
        onContinue={nextStep}
        canContinue={canContinue}
      >
        <div className="space-y-6">

          {/* Objective */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-[var(--text-secondary)]">Primary Objective</label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                { label: "Growth", desc: "Capital appreciation" },
                { label: "Income", desc: "Regular dividends/interest" },
                { label: "Speculation", desc: "Short-term high returns" },
                { label: "Hedging", desc: "Risk protection" },
              ].map(opt => (
                <SelectionCard
                  key={opt.label}
                  title={opt.label}
                  description={opt.desc}
                  selected={data.investment_objective === opt.label.toLowerCase()}
                  onClick={() => update("investment_objective", opt.label.toLowerCase())}
                  icon={Target}
                />
              ))}
            </div>
          </div>

          {/* Risk Tolerance */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-[var(--text-secondary)]">Risk Tolerance</label>
            <div className="flex gap-3">
              {["Low", "Medium", "High"].map(opt => (
                <button
                  key={opt}
                  onClick={() => update("risk_tolerance", opt.toLowerCase())}
                  className={`flex-1 rounded-lg border py-3 text-sm font-medium transition-all
                    ${data.risk_tolerance === opt.toLowerCase()
                      ? "bg-[var(--primary)] text-white border-[var(--primary)]"
                      : "bg-[var(--background-tertiary)] border-[var(--border-light)] hover:bg-[var(--card-hover)]"
                    }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          {/* Max Loss Slider */}
          <div className="space-y-2">
            <div className="flex justify-between">
              <label className="text-sm font-medium text-[var(--text-secondary)]">Max acceptable loss (per trade/period)</label>
              <span className="text-[var(--primary-light)] font-bold">{data.max_acceptable_loss_pct}%</span>
            </div>
            <input
              type="range"
              min="1"
              max="50"
              step="0.5"
              value={data.max_acceptable_loss_pct}
              onChange={(e) => update("max_acceptable_loss_pct", parseFloat(e.target.value))}
              className="w-full accent-[var(--primary)] h-2 bg-[var(--gray-800)] rounded-lg appearance-none cursor-pointer"
            />
            <div className="flex justify-between text-xs text-[var(--text-muted)]">
              <span>Conservative (1%)</span>
              <span>Aggressive (50%)</span>
            </div>
          </div>

          {/* Horizon */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-[var(--text-secondary)]">Time Horizon</label>
            <div className="grid grid-cols-3 gap-3">
              {["Short (<1yr)", "Medium (1-5yr)", "Long (>5yr)"].map(opt => (
                <div
                  key={opt}
                  onClick={() => update("investment_horizon", opt)}
                  className={`cursor-pointer rounded-lg border p-2 text-center text-xs sm:text-sm transition-colors
                    ${data.investment_horizon === opt
                      ? "border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary-light)]"
                      : "border-[var(--border-light)] hover:border-[var(--border-medium)]"
                    }`}
                >
                  {opt}
                </div>
              ))}
            </div>
          </div>

        </div>
      </WizardStep>
    );
  }

  if (step === 3) {
    const canContinue = !!data.employment_status && !!data.annual_income_range && !!data.liquid_net_worth_usd;

    return (
      <WizardStep
        title={isEditMode ? "Edit Financial Profile" : "Financial Profile"}
        subtitle={isEditMode ? "Update your financial information" : "Required for regulatory suitability check"}
        onBack={prevStep}
        onContinue={nextStep}
        canContinue={canContinue}
      >
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium text-[var(--text-secondary)]">Employment Status</label>
              <select
                className="w-full rounded-lg border border-[var(--border-light)] bg-[var(--background-secondary)] p-2.5 text-sm focus:border-[var(--primary)] focus:outline-none"
                value={data.employment_status}
                onChange={(e) => update("employment_status", e.target.value)}
              >
                <option value="">Select...</option>
                {["Employed", "Self-Employed", "Retired", "Student", "Unemployed"].map(o => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-[var(--text-secondary)]">Annual Income</label>
              <select
                className="w-full rounded-lg border border-[var(--border-light)] bg-[var(--background-secondary)] p-2.5 text-sm focus:border-[var(--primary)] focus:outline-none"
                value={data.annual_income_range}
                onChange={(e) => update("annual_income_range", e.target.value)}
              >
                <option value="">Select...</option>
                {["< $25k", "$25k-$50k", "$50k-$100k", "$100k-$200k", "> $200k"].map(o => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-[var(--text-secondary)]">Liquid Net Worth (USD)</label>
              <input
                type="text"
                placeholder="e.g. 50,000"
                className="w-full rounded-lg border border-[var(--border-light)] bg-[var(--background-secondary)] p-2.5 text-sm focus:border-[var(--primary)] focus:outline-none"
                value={data.liquid_net_worth_usd}
                onChange={(e) => update("liquid_net_worth_usd", e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-[var(--text-secondary)]">Total Net Worth (USD)</label>
              <input
                type="text"
                placeholder="e.g. 150,000"
                className="w-full rounded-lg border border-[var(--border-light)] bg-[var(--background-secondary)] p-2.5 text-sm focus:border-[var(--primary)] focus:outline-none"
                value={data.total_net_worth_usd}
                onChange={(e) => update("total_net_worth_usd", e.target.value)}
              />
            </div>
          </div>
        </div>
      </WizardStep>
    );
  }

  if (step === 4) {
    const canContinue = !!data.country_residence;

    return (
      <WizardStep
        title={isEditMode ? "Edit Final Details" : "Final Details"}
        subtitle={isEditMode ? "Update and re-submit your profile" : "Review and confirm"}
        onBack={prevStep}
        onContinue={handleSubmit}
        canContinue={canContinue}
        isLastStep={true}
        loading={loading}
      >
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium text-[var(--text-secondary)]">Country of Residence</label>
              <input
                type="text"
                placeholder="Country"
                className="w-full rounded-lg border border-[var(--border-light)] bg-[var(--background-secondary)] p-2.5 text-sm focus:border-[var(--primary)] focus:outline-none"
                value={data.country_residence}
                onChange={(e) => update("country_residence", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-[var(--text-secondary)]">State/Province</label>
              <input
                type="text"
                placeholder="State"
                className="w-full rounded-lg border border-[var(--border-light)] bg-[var(--background-secondary)] p-2.5 text-sm focus:border-[var(--primary)] focus:outline-none"
                value={data.state_residence}
                onChange={(e) => update("state_residence", e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-[var(--text-secondary)]">Source of Funds</label>
            <input
              type="text"
              placeholder="e.g. Employment, Savings, Inheritance"
              className="w-full rounded-lg border border-[var(--border-light)] bg-[var(--background-secondary)] p-2.5 text-sm focus:border-[var(--primary)] focus:outline-none"
              value={data.source_of_funds}
              onChange={(e) => update("source_of_funds", e.target.value)}
            />
          </div>

          <div className="mt-6 rounded-lg bg-[var(--primary)]/10 p-4 border border-[var(--primary)]/20">
            <div className="flex gap-3">
              <Shield className="text-[var(--primary)] shrink-0" size={20} />
              <div className="text-xs text-[var(--text-secondary)]">
                {isEditMode
                  ? "Your profile will be updated and your suitability tier will be re-assessed based on your new choices."
                  : "By proceeding, you confirm that the information provided is accurate and you understand the risks associated with trading financial products."
                }
              </div>
            </div>
          </div>
        </div>
      </WizardStep>
    );
  }

  if (step === 5 && result) {
    const tierConfig: Record<string, { color: string; gradient: string; icon: string; description: string }> = {
      Conservative: {
        color: "text-blue-400",
        gradient: "from-blue-500/20 to-blue-600/5",
        icon: "🛡️",
        description: "You prefer stability over high returns. Your portfolio will focus on lower-risk instruments with steady growth potential."
      },
      Balanced: {
        color: "text-amber-400",
        gradient: "from-amber-500/20 to-amber-600/5",
        icon: "⚖️",
        description: "You seek a mix of growth and security. Your portfolio will balance risk and reward across diversified asset classes."
      },
      Aggressive: {
        color: "text-red-400",
        gradient: "from-red-500/20 to-red-600/5",
        icon: "🚀",
        description: "You're comfortable with high risk for potentially higher returns. Your portfolio will include growth-oriented and speculative assets."
      },
    };

    const config = tierConfig[result.suitability_tier] || tierConfig.Balanced;
    const sortedConfidence = Object.entries(result.confidence).sort(([, a], [, b]) => b - a);
    const barColors: Record<string, string> = {
      Aggressive: "bg-red-500",
      Balanced: "bg-amber-500",
      Conservative: "bg-blue-500",
    };

    return (
      <WizardStep
        title={isEditMode ? "Updated Trading Profile" : "Your Trading Profile"}
        subtitle={isEditMode ? "Your suitability has been re-assessed based on your updated choices" : "Based on your responses, here's your suitability assessment"}
        onContinue={() => router.push(isEditMode ? "/portal/user/profile" : "/portal/user")}
        showContinue={true}
      >
        <div className="space-y-6">
          {/* Tier Badge */}
          <div className={`rounded-xl bg-gradient-to-br ${config.gradient} border border-white/10 p-6 text-center`}>
            <div className="text-5xl mb-3">{config.icon}</div>
            <div className={`text-2xl font-bold ${config.color}`}>
              {result.suitability_tier}
            </div>
            <p className="text-sm text-[var(--text-secondary)] mt-2 max-w-md mx-auto">
              {config.description}
            </p>
          </div>

          {/* Confidence Breakdown */}
          <div className="space-y-3">
            <label className="text-sm font-medium text-[var(--text-secondary)]">Confidence Breakdown</label>
            {sortedConfidence.map(([tier, score]) => (
              <div key={tier} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-[var(--text-secondary)]">{tier}</span>
                  <span className="font-mono text-[var(--text-primary)]">{(score * 100).toFixed(1)}%</span>
                </div>
                <div className="h-2 rounded-full bg-[var(--background-tertiary)] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${barColors[tier] || "bg-gray-500"} transition-all duration-700 ease-out`}
                    style={{ width: `${score * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Info */}
          <div className="rounded-lg bg-[var(--primary)]/10 p-4 border border-[var(--primary)]/20">
            <div className="flex gap-3">
              <CheckCircle2 className="text-green-500 shrink-0" size={20} />
              <div className="text-xs text-[var(--text-secondary)]">
                {isEditMode
                  ? "Your profile has been updated and your suitability tier has been re-assessed. Your trading insights and coaching will now reflect these changes."
                  : "Your profile has been saved and your suitability tier has been recorded. Your trading insights and coaching will be personalized based on this assessment."
                }
              </div>
            </div>
          </div>
        </div>
      </WizardStep>
    );
  }

  return null;
}
