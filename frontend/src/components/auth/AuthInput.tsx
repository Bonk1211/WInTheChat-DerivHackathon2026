"use client";

import { type InputHTMLAttributes, forwardRef } from "react";

interface AuthInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

const AuthInput = forwardRef<HTMLInputElement, AuthInputProps>(
  ({ label, error, id, ...props }, ref) => (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="text-sm font-medium text-[var(--text-secondary)]"
      >
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        className={`
          w-full rounded-lg border bg-[var(--background-tertiary)] px-4 py-3
          text-[var(--text-primary)] placeholder:text-[var(--text-muted)]
          transition-colors duration-[var(--transition-fast)]
          focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:ring-offset-0
          ${error ? "border-[var(--danger)]" : "border-[var(--card-border)] focus:border-[var(--primary)]"}
        `}
        {...props}
      />
      {error && (
        <p className="text-xs text-[var(--danger)]">{error}</p>
      )}
    </div>
  )
);

AuthInput.displayName = "AuthInput";

export default AuthInput;
