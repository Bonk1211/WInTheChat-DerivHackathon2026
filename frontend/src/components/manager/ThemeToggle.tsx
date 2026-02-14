"use client";

import { Moon, Sun } from "lucide-react";

interface ThemeToggleProps {
    theme: "light" | "dark";
    onToggle: () => void;
}

export default function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
    return (
        <button
            onClick={onToggle}
            className="relative w-16 h-8 rounded-full bg-[var(--background)] shadow-neu-pressed flex items-center transition-all duration-300 ease-in-out cursor-pointer hover:shadow-neu-hover active:shadow-neu-pressed"
            aria-label="Toggle theme"
        >
            {/* Sliding Circle */}
            <div
                className={`absolute w-6 h-6 rounded-full bg-[var(--primary)] shadow-md transform transition-transform duration-300 ease-in-out flex items-center justify-center text-white ${theme === "dark" ? "translate-x-9" : "translate-x-1"
                    }`}
            >
                {theme === "dark" ? (
                    <Moon className="w-3.5 h-3.5" />
                ) : (
                    <Sun className="w-3.5 h-3.5" />
                )}
            </div>
        </button>
    );
}
