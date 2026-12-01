"use client";

import Link from "next/link";
import { useState } from "react";
import { Compass, Menu, X } from "lucide-react";
import { LOCALES, type LocaleCode } from "@/lib/i18n/translations";
import { CURRENCIES } from "@/types";
import { Button } from "@/components/ui/Button";

interface NavbarProps {
  locale?: LocaleCode;
  onLocaleChange?: (locale: LocaleCode) => void;
  currency?: string;
  onCurrencyChange?: (currency: string) => void;
  showPreferences?: boolean;
}

export function Navbar({
  locale = "en",
  onLocaleChange,
  currency = "USD",
  onCurrencyChange,
  showPreferences = true,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 bg-canvas/95 backdrop-blur-sm border-b border-line">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Left: Wordmark */}
        <Link
          href="/"
          className="flex items-center gap-2.5 text-ink font-semibold text-lg tracking-tight shrink-0"
        >
          <span className="w-8 h-8 rounded-full bg-accent text-white flex items-center justify-center">
            <Compass size={17} />
          </span>
          <span>Roamly</span>
        </Link>

        {/* Centre: Navigation links */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-ink-secondary"
        >
          <Link href="/#destinations" className="hover:text-ink transition-colors whitespace-nowrap">
            Destinations
          </Link>
          <Link href="/#how-it-works" className="hover:text-ink transition-colors whitespace-nowrap">
            How it works
          </Link>
          <Link href="/#faq" className="hover:text-ink transition-colors whitespace-nowrap">
            FAQ
          </Link>
          <Link href="/dashboard" className="hover:text-ink transition-colors whitespace-nowrap">
            My trips
          </Link>
        </nav>

        {/* Right: Selectors + Auth */}
        <div className="hidden md:flex items-center gap-2.5 shrink-0">
          {showPreferences && (
            <>
              <select
                aria-label="Language"
                value={locale}
                onChange={(e) => onLocaleChange?.(e.target.value as LocaleCode)}
                className="h-9 px-3 rounded-full border border-line bg-canvas text-xs font-medium text-ink-secondary hover:text-ink focus:outline-none focus:border-accent"
              >
                {LOCALES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.code.toUpperCase()}
                  </option>
                ))}
              </select>
              <select
                aria-label="Currency"
                value={currency}
                onChange={(e) => onCurrencyChange?.(e.target.value)}
                className="h-9 px-3 rounded-full border border-line bg-canvas text-xs font-medium text-ink-secondary hover:text-ink focus:outline-none focus:border-accent"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </select>
            </>
          )}
          <Link
            href="/login"
            className="h-9 px-4 inline-flex items-center justify-center rounded-full border border-line bg-canvas text-sm font-medium text-ink hover:bg-surface transition-colors whitespace-nowrap"
          >
            Sign in
          </Link>
          <Link
            href="/trips/new"
            className="h-9 px-4 inline-flex items-center justify-center rounded-full bg-accent hover:bg-accent-hover text-white text-sm font-medium transition-colors whitespace-nowrap"
          >
            Get started
          </Link>
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle menu"
          aria-expanded={mobileOpen}
          className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full border border-line text-ink"
        >
          {mobileOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-line bg-canvas px-4 py-4 space-y-3">
          <div className="flex flex-col gap-1 text-sm font-medium text-ink-secondary">
            <Link
              href="/#destinations"
              onClick={() => setMobileOpen(false)}
              className="py-2.5 hover:text-ink"
            >
              Destinations
            </Link>
            <Link
              href="/#how-it-works"
              onClick={() => setMobileOpen(false)}
              className="py-2.5 hover:text-ink"
            >
              How it works
            </Link>
            <Link
              href="/#faq"
              onClick={() => setMobileOpen(false)}
              className="py-2.5 hover:text-ink"
            >
              FAQ
            </Link>
            <Link
              href="/dashboard"
              onClick={() => setMobileOpen(false)}
              className="py-2.5 hover:text-ink"
            >
              My trips
            </Link>
          </div>

          {showPreferences && (
            <div className="flex gap-2 pt-2 border-t border-line">
              <select
                aria-label="Language"
                value={locale}
                onChange={(e) => onLocaleChange?.(e.target.value as LocaleCode)}
                className="flex-1 min-h-[44px] px-3 rounded-[10px] border border-line bg-canvas text-xs font-medium"
              >
                {LOCALES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label} ({l.code.toUpperCase()})
                  </option>
                ))}
              </select>
              <select
                aria-label="Currency"
                value={currency}
                onChange={(e) => onCurrencyChange?.(e.target.value)}
                className="flex-1 min-h-[44px] px-3 rounded-[10px] border border-line bg-canvas text-xs font-medium"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex gap-2 pt-2">
            <Link href="/login" className="flex-1">
              <Button variant="secondary" className="w-full">
                Sign in
              </Button>
            </Link>
            <Link href="/trips/new" className="flex-1">
              <Button className="w-full">Get started</Button>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
