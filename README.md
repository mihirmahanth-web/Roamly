# Roamly 🌍✈️

An AI-powered travel planning platform that generates personalised, budget-aware itineraries with interactive maps — all in one place.

## Features (Phase 1 MVP)

- **AI Itinerary Generation** — Google Gemini generates day-by-day plans shaped by your interests, budget, and style
- **Smart Route Ordering** — OSRM API orders attractions by proximity and travel time (deterministic, not AI guesswork)
- **Conflict Detection** — Validates activities against opening hours, flags schedule conflicts
- **Interactive Map** — Leaflet/OpenStreetMap with day-colour-coded markers, route polylines, and bidirectional itinerary sync
- **Cost Breakdown** — Full breakdown: transport, accommodation, local travel, sightseeing, food, contingency buffer
- **Multi-currency** — 20+ currencies; all stored in USD, displayed in user's chosen currency
- **Data Transparency** — Every price shows Live 🟢 / Estimated 🟡 / Unavailable 🔴 with source and timestamp
- **Shareable Links** — Read-only trip links viewable without an account
- **Guest Mode** — Generate and view itineraries without signing up

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router) + TypeScript |
| Styling | Tailwind CSS |
| Map | Leaflet + OpenStreetMap (free, no API key) |
| AI | Google Gemini 1.5 Flash |
| Routing | OSRM (open source, public API) |
| Geocoding | Nominatim (OSM, free) |
| Exchange rates | exchangerate.host (free, no key) |
| Auth | Cookie-based (MVP) → Supabase Auth (production) |
| Database | In-memory (MVP) → PostgreSQL/Prisma/Supabase (production) |

## Getting Started

### 1. Clone & Install

```bash
cd Roamly
pnpm install
```

### 2. Set up environment variables

```bash
cp .env.local.example .env.local
```

Edit `.env.local` and add your **Gemini API key** (required for itinerary generation):

```
GEMINI_API_KEY=your_key_here
```

Get a free key at [https://aistudio.google.com/](https://aistudio.google.com/)

All other services (map, geocoding, exchange rates) work without API keys.

### 3. Run the dev server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000)

## Project Structure

```
app/
├── page.tsx                 # Landing page
├── login/page.tsx           # Sign in
├── signup/page.tsx          # Create account  
├── dashboard/page.tsx       # Trip list
├── trips/
│   ├── new/page.tsx         # Trip creation wizard (3 steps)
│   └── [id]/page.tsx        # Trip view: itinerary + map
├── share/[token]/page.tsx   # Read-only shared view
└── api/
    ├── trips/generate/      # AI itinerary generation + scheduling
    ├── geocode/             # Nominatim location search
    ├── exchange-rates/      # Currency conversion
    └── auth/                # Login / signup / logout

components/
├── trip-wizard/             # Location autocomplete, preferences chips
├── itinerary/               # Day tabs, activity cards, conflict banners
├── map/                     # Leaflet map with markers + route polylines
└── cost/                    # Cost breakdown panel

lib/
├── ai/gemini.ts             # Gemini prompt builder + response parser
├── scheduling/optimizer.ts  # Proximity ordering + conflict detection
├── cost/calculator.ts       # Deterministic cost calculation engine
├── geocoding/nominatim.ts   # OSM geocoding wrapper
└── utils.ts                 # Shared helpers
```

## Roadmap

- **Phase 2** — AI chat assistant, transport mode comparison (Rome2Rio style), budget tracking
- **Phase 3** — Trip collaboration, expense splitting, Tripadvisor-style discovery
- **Phase 4** — Offline access, weather adjustments, notifications, multi-language

## Production Setup

For production, replace the in-memory stores with:
1. **Supabase** — Auth + PostgreSQL (schema in `prisma/schema.prisma`)
2. **Prisma** — Run `pnpm db:push` after setting `DATABASE_URL`
3. **Vercel** — Deploy with `vercel deploy`
