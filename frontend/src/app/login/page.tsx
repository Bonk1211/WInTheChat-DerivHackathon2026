"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import AuthCard from "@/components/auth/AuthCard";
import AuthInput from "@/components/auth/AuthInput";
import { addKnownAccount } from "@/lib/accounts";

interface FormErrors {
  email?: string;
  password?: string;
  general?: string;
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [loading, setLoading] = useState(false);

  function validate(): boolean {
    const next: FormErrors = {};
    if (!email.trim()) next.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = "Invalid email address";
    if (!password) next.password = "Password is required";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    setErrors({});

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || ""}/api/auth/login`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        }
      );

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setErrors({ general: data?.detail || "No account found with that email" });
        return;
      }

      const data = await res.json();
      localStorage.setItem("user", JSON.stringify(data.user));

      addKnownAccount(data.user);

      router.push("/portal/user");
    } catch {
      setErrors({ general: "Unable to connect. Please try again." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to your trading dashboard"
      footer={{
        text: "Don't have an account?",
        linkText: "Create one",
        href: "/register",
      }}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        {errors.general && (
          <div className="rounded-lg border border-[var(--danger-dark)] bg-[var(--danger-dark)]/10 px-4 py-3 text-sm text-[var(--danger-light)]">
            {errors.general}
          </div>
        )}

        <AuthInput
          id="email"
          label="Email"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />

        <AuthInput
          id="password"
          label="Password"
          type="password"
          placeholder="Enter password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />

        <button
          type="submit"
          disabled={loading}
          className="mt-2 w-full rounded-lg bg-[var(--primary)] py-3 font-medium text-white transition-all hover:bg-[var(--primary-hover)] hover:shadow-[var(--shadow-primary)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </AuthCard>
  );
}
