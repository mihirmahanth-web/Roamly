"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  MapPin,
  Calendar,
  Users,
  Sparkles,
  Map,
  ShieldCheck,
  Coins,
  Route,
  Share2,
  Check,
  X,
  ChevronDown,
  ArrowRight,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const POPULAR_DESTINATIONS = [
  { name: "Santorini", country: "Greece", query: "Santorini, Greece" },
  { name: "Kyoto", country: "Japan", query: "Kyoto, Japan" },
  { name: "Patagonia", country: "Argentina", query: "Patagonia, Argentina" },
  { name: "Marrakech", country: "Morocco", query: "Marrakech, Morocco" },
];

const FEATURES = [
  {
    icon: Sparkles,
    title: "AI-assisted itineraries",
    desc: "Generate a day-by-day schedule shaped by your dates, budget, and travel preferences.",
  },
  {
    icon: Route,
    title: "Heuristic route ordering",
    desc: "Stops are ordered using distance and travel-time matrices, with opening-hour checks.",
  },
  {
    icon: Map,
    title: "Synchronised map",
    desc: "View numbered stops and routes on an interactive map that stays in sync with each day.",
  },
  {
    icon: ShieldCheck,
    title: "Transparent data status",
    desc: "Every price and forecast is labelled Live, Estimated, or Unavailable with timestamps.",
  },
  {
    icon: Coins,
    title: "Multi-currency budgets",
    desc: "Track transport, stays, food, and sightseeing in your chosen display currency.",
  },
  {
    icon: Share2,
    title: "Collaboration & sharing",
    desc: "Share read-only links with anyone or invite collaborators to vote and split expenses.",
  },
];

const FAQS = [
  {
    q: "Does Roamly handle bookings or payments?",
    a: "No. Roamly never processes bookings or payments. Transport and accommodation options link out to external booking providers.",
  },
  {
    q: "How accurate are the prices and schedules?",
    a: "Every item carries a Live, Estimated, or Unavailable status badge with a last-updated date so you can tell AI estimates apart from live data.",
  },
  {
    q: "Can I try Roamly without creating an account?",
    a: "Yes. Guest visitors can generate and view an itinerary right away. Create a free account when you want to save trips and keep history.",
  },
  {
    q: "Can I edit the itinerary after it is generated?",
    a: "Yes. You can edit, add, remove, or pin activities and re-optimise the route while keeping your pinned stops in place.",
  },
];

export default function LandingPage() {
  const router = useRouter();
  const [dest, setDest] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [travelers, setTravelers] = useState("1");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (dest.trim()) params.set("dest", dest.trim());
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    if (travelers && travelers !== "1") params.set("travelers", travelers);
    const qs = params.toString();
    router.push(qs ? `/trips/new?${qs}` : "/trips/new");
  }

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <Navbar />

      <main className="flex-1">
        {/* 1. Hero + Floating Search Bar */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-16">
          <div className="relative rounded-[16px] overflow-hidden border border-line bg-ink min-h-[380px] sm:min-h-[430px] flex items-center">
            {/* Subtle neutral photographic backdrop placeholder */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[#1B1D24]"
            />
            <div className="relative z-10 max-w-2xl px-6 sm:px-12 py-12 text-white">
              <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.12] mb-4">
                Plan your entire trip in one place
              </h1>
              <p className="text-sm sm:text-base text-white/80 leading-relaxed mb-7 max-w-xl">
                Build a realistic, budget-aware itinerary with route ordering, opening-hour checks, and a synchronised map.
              </p>
              <Link href="/trips/new">
                <Button size="lg">
                  Start planning <ArrowRight size={16} />
                </Button>
              </Link>
            </div>
          </div>

          {/* Floating Search Bar */}
          <form
            onSubmit={handleSearch}
            className="relative z-20 -mt-8 mx-auto max-w-4xl bg-canvas border border-line rounded-card shadow-float p-3 sm:p-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_0.8fr_auto] gap-3 items-end">
              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Where to
                </label>
                <div className="relative">
                  <MapPin size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
                  <input
                    type="text"
                    value={dest}
                    onChange={(e) => setDest(e.target.value)}
                    placeholder="City or country"
                    className="w-full min-h-[44px] pl-9 pr-3 rounded-[10px] border border-line bg-canvas text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Departure
                </label>
                <div className="relative">
                  <Calendar size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none" />
                  <input
                    type="date"
                    value={startDate}
                    min={new Date().toISOString().split("T")[0]}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full min-h-[44px] pl-9 pr-3 rounded-[10px] border border-line bg-canvas text-sm text-ink focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Return
                </label>
                <div className="relative">
                  <Calendar size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none" />
                  <input
                    type="date"
                    value={endDate}
                    min={startDate || new Date().toISOString().split("T")[0]}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full min-h-[44px] pl-9 pr-3 rounded-[10px] border border-line bg-canvas text-sm text-ink focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-ink-secondary mb-1">
                  Travelers
                </label>
                <div className="relative">
                  <Users size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={travelers}
                    onChange={(e) => setTravelers(e.target.value)}
                    className="w-full min-h-[44px] pl-9 pr-3 rounded-[10px] border border-line bg-canvas text-sm text-ink focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              <button
                type="submit"
                aria-label="Search trips"
                className="min-h-[44px] min-w-[44px] lg:w-[44px] px-4 lg:px-0 rounded-[10px] bg-accent hover:bg-accent-hover text-white flex items-center justify-center gap-2 transition-colors"
              >
                <Search size={18} />
                <span className="lg:hidden text-sm font-medium">Search</span>
              </button>
            </div>
          </form>
        </section>

        {/* 2. Popular Destinations */}
        <section id="destinations" className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
          <div className="flex items-end justify-between mb-6">
            <div>
              <h2 className="text-2xl font-semibold text-ink">Popular destinations</h2>
              <p className="text-sm text-ink-secondary mt-1">
                Select a destination to pre-fill your trip plan.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {POPULAR_DESTINATIONS.map((d) => (
              <Link
                key={d.query}
                href={`/trips/new?dest=${encodeURIComponent(d.query)}`}
                className="group block rounded-card border border-line bg-canvas overflow-hidden hover:border-ink/30 transition-colors"
              >
                <div className="aspect-[4/3] bg-surface border-b border-line flex items-center justify-center text-ink-muted">
                  <MapPin size={24} className="group-hover:text-accent transition-colors" />
                </div>
                <div className="p-4">
                  <div className="text-sm font-semibold text-ink">{d.name}</div>
                  <div className="text-xs text-ink-secondary mt-0.5">{d.country}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* 3. Why Roamly */}
        <section className="bg-surface border-y border-line py-14 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto">
            <h2 className="text-2xl font-semibold text-ink mb-8">Why Roamly</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card className="p-6">
                <h3 className="text-base font-semibold text-ink mb-4">
                  Planning across many sites
                </h3>
                <ul className="space-y-3 text-sm text-ink-secondary">
                  {[
                    "Separate tabs for maps, notes, transport, and spreadsheets",
                    "Manual route ordering with no travel-time validation",
                    "Hard to spot closed attractions or overlapping times",
                    "Unclear totals across currencies and categories",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <X size={16} className="text-ink-muted shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card className="p-6 border-accent/40">
                <h3 className="text-base font-semibold text-ink mb-4">
                  Planning in Roamly
                </h3>
                <ul className="space-y-3 text-sm text-ink">
                  {[
                    "Itinerary, interactive map, and cost breakdown in one workspace",
                    "Heuristic route ordering with opening-hour conflict flags",
                    "Live, Estimated, and Unavailable badges on every cost item",
                    "Shareable read-only links and group expense splitting",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check size={16} className="text-accent shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </div>
        </section>

        {/* 4. How it works */}
        <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
          <h2 className="text-2xl font-semibold text-ink mb-8">How it works</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: "1",
                title: "Enter trip details",
                desc: "Choose your origin, destination, dates, budget, and optional preferences.",
              },
              {
                step: "2",
                title: "Generate and check feasibility",
                desc: "AI suggests stops while routing and scheduling algorithms order days and flag conflicts.",
              },
              {
                step: "3",
                title: "Refine, budget, and share",
                desc: "Pin must-see stops, compare transport, track expenses, or share a read-only link.",
              },
            ].map((item) => (
              <Card key={item.step} className="p-6">
                <div className="w-8 h-8 rounded-full bg-surface border border-line text-ink text-sm font-semibold flex items-center justify-center mb-4">
                  {item.step}
                </div>
                <h3 className="text-base font-semibold text-ink mb-2">{item.title}</h3>
                <p className="text-sm text-ink-secondary leading-relaxed">{item.desc}</p>
              </Card>
            ))}
          </div>
        </section>

        {/* 5. Features */}
        <section className="bg-surface border-y border-line py-14 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto">
            <h2 className="text-2xl font-semibold text-ink mb-8">Built for practical planning</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {FEATURES.map((f) => (
                <Card key={f.title} className="p-5">
                  <div className="w-9 h-9 rounded-[10px] bg-surface border border-line flex items-center justify-center mb-4 text-accent">
                    <f.icon size={18} />
                  </div>
                  <h3 className="text-sm font-semibold text-ink mb-1.5">{f.title}</h3>
                  <p className="text-sm text-ink-secondary leading-relaxed">{f.desc}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* 6. FAQ Accordion */}
        <section id="faq" className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
          <h2 className="text-2xl font-semibold text-ink mb-6">Frequently asked questions</h2>
          <div className="divide-y divide-line border border-line rounded-card bg-canvas">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left min-h-[52px]"
                  >
                    <span className="text-sm font-medium text-ink">{item.q}</span>
                    <ChevronDown
                      size={16}
                      className={`text-ink-muted shrink-0 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-ink-secondary leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 7. Final CTA */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
          <Card className="p-8 sm:p-10 bg-surface flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div>
              <h2 className="text-2xl font-semibold text-ink mb-1">Ready to plan your next trip?</h2>
              <p className="text-sm text-ink-secondary">
                Generate an itinerary as a guest or sign in to save your trips.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/trips/new">
                <Button>
                  Plan a trip <ArrowRight size={16} />
                </Button>
              </Link>
              <Link href="/signup">
                <Button variant="secondary">Create account</Button>
              </Link>
            </div>
          </Card>
        </section>
      </main>

      <Footer />
    </div>
  );
}
