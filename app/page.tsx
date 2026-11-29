"use client";

import Link from "next/link";
import { useState } from "react";
import { MapPin, Calendar, Sparkles, ArrowRight, Globe, Shield, Zap } from "lucide-react";

const HERO_DESTINATIONS = [
  { name: "Santorini, Greece", emoji: "🇬🇷" },
  { name: "Kyoto, Japan", emoji: "🇯🇵" },
  { name: "Patagonia, Argentina", emoji: "🇦🇷" },
  { name: "Marrakech, Morocco", emoji: "🇲🇦" },
];

const FEATURES = [
  {
    icon: Sparkles,
    title: "AI-Powered Itineraries",
    desc: "Get a full day-by-day plan shaped by your interests, budget, and travel style — in seconds.",
  },
  {
    icon: MapPin,
    title: "Interactive Map",
    desc: "Every attraction, restaurant, and hotel pinned on a live map that stays in sync with your plan.",
  },
  {
    icon: Shield,
    title: "Transparent Costs",
    desc: "Every price shows whether it's live data or an estimate, with clear source attribution and timestamps.",
  },
  {
    icon: Globe,
    title: "Multi-Currency Budget",
    desc: "Set your budget in any currency. See costs converted, broken down by transport, stay, food, and more.",
  },
  {
    icon: Calendar,
    title: "Smart Scheduling",
    desc: "Routing algorithms order your days by proximity and travel time. Opening hours are validated automatically.",
  },
  {
    icon: Zap,
    title: "Shareable & Editable",
    desc: "Edit, pin, replace activities. Share a read-only link with anyone — no account required to view.",
  },
];

export default function LandingPage() {
  const [dest, setDest] = useState("");

  return (
    <div className="min-h-screen">
      {/* NAV */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b border-sand-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="text-2xl">✈️</span>
            <span className="font-display font-bold text-xl text-ocean-900">Roamly</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm font-medium text-ocean-900 hover:text-coral-500 transition-colors px-3 py-2"
            >
              Sign in
            </Link>
            <Link
              href="/trips/new"
              className="text-sm font-medium bg-coral-400 text-white rounded-lg px-4 py-2 hover:bg-coral-500 transition-colors"
            >
              Plan a trip
            </Link>
          </div>
        </div>
      </nav>

      {/* HERO */}
      <section className="relative pt-28 pb-20 px-4 overflow-hidden">
        {/* Background */}
        <div className="absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-gradient-to-br from-sand-50 via-white to-teal-50" />
          <div
            className="absolute top-20 right-0 w-96 h-96 rounded-full blur-3xl opacity-30"
            style={{ background: "radial-gradient(circle, #E8694A44, transparent)" }}
          />
          <div
            className="absolute bottom-10 left-10 w-72 h-72 rounded-full blur-3xl opacity-20"
            style={{ background: "radial-gradient(circle, #2A9D8F44, transparent)" }}
          />
        </div>

        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 bg-coral-50 border border-coral-200 rounded-full px-4 py-1.5 text-sm text-coral-600 font-medium mb-6">
            <Sparkles size={14} />
            AI-powered · Budget-aware · Interactive maps
          </div>

          <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold text-ocean-900 leading-tight mb-6">
            Your whole trip,{" "}
            <span className="gradient-text">planned in minutes</span>
          </h1>

          <p className="text-lg sm:text-xl text-ocean-800 opacity-80 max-w-2xl mx-auto mb-10 leading-relaxed">
            Enter your destination and budget. Roamly generates a personalised day-by-day itinerary 
            with routes, cost breakdowns, and an interactive map — all in one place.
          </p>

          {/* Quick Start Form */}
          <div className="bg-white rounded-2xl shadow-lg border border-sand-200 p-4 max-w-2xl mx-auto mb-6">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 relative">
                <MapPin size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-coral-400" />
                <input
                  type="text"
                  placeholder="Where do you want to go?"
                  value={dest}
                  onChange={(e) => setDest(e.target.value)}
                  className="w-full pl-9 pr-4 py-3 rounded-xl border border-sand-200 text-sm font-medium text-ocean-900 placeholder-ocean-900/40 focus:outline-none focus:ring-2 focus:ring-coral-300 focus:border-coral-400"
                />
              </div>
              <Link
                href={dest ? `/trips/new?dest=${encodeURIComponent(dest)}` : "/trips/new"}
                className="flex items-center justify-center gap-2 bg-coral-400 hover:bg-coral-500 text-white font-semibold px-6 py-3 rounded-xl transition-colors whitespace-nowrap text-sm"
              >
                Plan my trip <ArrowRight size={16} />
              </Link>
            </div>
          </div>

          {/* Popular destinations */}
          <div className="flex flex-wrap justify-center gap-2">
            <span className="text-sm text-ocean-900/50 self-center">Popular:</span>
            {HERO_DESTINATIONS.map((d) => (
              <Link
                key={d.name}
                href={`/trips/new?dest=${encodeURIComponent(d.name)}`}
                className="text-sm bg-white border border-sand-200 hover:border-teal-300 rounded-full px-3 py-1.5 text-ocean-900 hover:text-teal-600 transition-colors"
              >
                {d.emoji} {d.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="py-20 px-4 bg-white">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="font-display text-4xl font-bold text-ocean-900 mb-4">
              Everything in one place
            </h2>
            <p className="text-lg text-ocean-900/60 max-w-xl mx-auto">
              Stop switching between booking sites, maps, and spreadsheets. 
              Roamly brings it all together.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="group p-6 rounded-2xl border border-sand-200 hover:border-coral-200 hover:shadow-md transition-all duration-200 card-hover"
              >
                <div className="w-11 h-11 rounded-xl bg-coral-50 flex items-center justify-center mb-4 group-hover:bg-coral-100 transition-colors">
                  <f.icon size={22} className="text-coral-500" />
                </div>
                <h3 className="font-display text-lg font-semibold text-ocean-900 mb-2">{f.title}</h3>
                <p className="text-sm text-ocean-900/60 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="py-20 px-4 bg-gradient-to-br from-sand-50 to-white">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="font-display text-4xl font-bold text-ocean-900 mb-4">How it works</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { n: "1", title: "Tell us your trip", desc: "Enter your destination, dates, budget, and travel preferences. Takes about 2 minutes." },
              { n: "2", title: "AI builds your plan", desc: "We generate a day-by-day itinerary with real routing, cost breakdown, and opening-hour validation." },
              { n: "3", title: "Edit and share", desc: "Tweak activities, pin favourites, and share a read-only link with your travel companions." },
            ].map((step) => (
              <div key={step.n} className="text-center">
                <div className="w-14 h-14 rounded-full bg-coral-400 text-white font-display font-bold text-2xl flex items-center justify-center mx-auto mb-4">
                  {step.n}
                </div>
                <h3 className="font-display text-xl font-semibold text-ocean-900 mb-2">{step.title}</h3>
                <p className="text-sm text-ocean-900/60 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-4 bg-ocean-900 text-white">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="font-display text-4xl font-bold mb-4">Ready to explore?</h2>
          <p className="text-ocean-900/80 text-white/70 mb-8 text-lg">
            No credit card required. Start planning your next adventure in seconds.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="/trips/new"
              className="inline-flex items-center justify-center gap-2 bg-coral-400 hover:bg-coral-500 text-white font-semibold px-8 py-4 rounded-xl transition-colors text-base"
            >
              Plan a trip for free <ArrowRight size={18} />
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white font-semibold px-8 py-4 rounded-xl transition-colors text-base border border-white/20"
            >
              Create account
            </Link>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-ocean-900 border-t border-white/10 py-8 px-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xl">✈️</span>
            <span className="font-display font-bold text-white">Roamly</span>
          </div>
          <p className="text-white/40 text-sm">
            © 2026 Roamly. Plan smarter, travel better.
          </p>
          <div className="flex gap-4 text-sm text-white/50">
            <Link href="#" className="hover:text-white/80 transition-colors">Privacy</Link>
            <Link href="#" className="hover:text-white/80 transition-colors">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
