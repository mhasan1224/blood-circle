"use client";

import { Check, Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useTheme } from "next-themes";

import useMounted from "@/hooks/use-mounted";

type ThemePreference = "light" | "dark" | "system";

type ThemeOption = {
  value: ThemePreference;
  label: string;
  description: string;
  icon: LucideIcon;
};

const THEME_OPTIONS: ThemeOption[] = [
  {
    value: "light",
    label: "Light",
    description: "Always use the light appearance.",
    icon: Sun,
  },
  {
    value: "dark",
    label: "Dark",
    description: "Always use the dark appearance.",
    icon: Moon,
  },
  {
    value: "system",
    label: "System (Auto)",
    description: "Follow your device appearance automatically.",
    icon: Monitor,
  },
];

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();

  return (
    <main className="min-h-full bg-[#F4F7FA] px-4 py-8 text-slate-950 dark:bg-slate-950 dark:text-slate-50 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-4xl">
        <header className="border-b border-slate-200 pb-6 dark:border-slate-800">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B93645] dark:text-rose-300">
            Dashboard preferences
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#142B4A] dark:text-white sm:text-4xl">
            Settings
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-300">
            Manage your application preferences.
          </p>
        </header>

        <section
          aria-labelledby="appearance-heading"
          className="mt-8 rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="border-b border-slate-100 px-6 py-5 dark:border-slate-800 sm:px-8">
            <h2
              className="text-lg font-semibold text-[#142B4A] dark:text-white"
              id="appearance-heading"
            >
              Appearance
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Customize how Blood Circle looks on your device.
            </p>
          </div>

          <div
            aria-labelledby="appearance-heading"
            className="grid gap-4 p-6 sm:grid-cols-3 sm:p-8"
            role="radiogroup"
          >
            {THEME_OPTIONS.map((option) => {
              const Icon = option.icon;
              const isSelected = mounted && theme === option.value;

              return (
                <label
                  className={`flex h-full cursor-pointer flex-col rounded-xl border p-5 transition-colors focus-within:ring-2 focus-within:ring-[#E84D5B] focus-within:ring-offset-2 dark:focus-within:ring-offset-slate-900 ${
                    isSelected
                      ? "border-[#E84D5B] bg-rose-50 dark:border-rose-400 dark:bg-rose-950/30"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-slate-700 dark:hover:bg-slate-800/60"
                  }`}
                  key={option.value}
                >
                  <input
                    checked={isSelected}
                    className="sr-only"
                    name="theme"
                    onChange={() => setTheme(option.value)}
                    type="radio"
                    value={option.value}
                  />
                  <span
                    aria-hidden="true"
                    className={`flex h-11 w-11 items-center justify-center rounded-lg ${
                      isSelected
                        ? "bg-[#E84D5B] text-white"
                        : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="mt-4 block text-sm font-semibold text-[#142B4A] dark:text-white">
                    {option.label}
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-slate-600 dark:text-slate-300">
                    {option.description}
                  </span>
                  <span
                    aria-hidden="true"
                    className="mt-auto flex min-h-5 items-center gap-1.5 pt-4 text-xs font-semibold text-[#B93645] dark:text-rose-300"
                  >
                    {isSelected ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Selected
                      </>
                    ) : null}
                  </span>
                </label>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
