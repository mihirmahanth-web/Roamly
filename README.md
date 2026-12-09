# Roamly

**AI-Powered Travel Planning Platform**

Roamly is an AI-powered travel planning platform that helps users create personalised, budget-aware travel itineraries. It combines generative AI, route optimisation, interactive maps and collaborative planning to make trip organisation easier.

**Live Demo:** https://roamly-omega-ten.vercel.app  
**Repository:** https://github.com/mihirmahanth-web/Roamly

---

## Overview

Planning a trip often involves switching between multiple applications for destinations, routes, budgets and activity scheduling.

Roamly brings these capabilities together in one platform. Users can generate itineraries using AI, organise activities geographically, manage expenses and collaborate with other travellers.

## Features

### AI-Powered Itinerary Generation
- Generates personalised, day-by-day travel itineraries.
- Uses Google Gemini to generate travel recommendations.
- Considers destination, duration, interests and budget preferences.
- Includes retry handling for temporary Gemini API failures.

### Intelligent Route Optimisation
- Uses OSRM for route optimisation.
- Organises activities based on geographical proximity.
- Reduces unnecessary travel between destinations.

### Interactive Maps
- Leaflet-based interactive maps.
- OpenStreetMap integration.
- Visual representation of destinations and activities.
- Route visualisation.

### Budget Management
- Trip budget planning.
- Activity and travel cost breakdowns.
- Expense tracking.
- Multi-currency support.

### Collaborative Trip Planning
- Shared trip access.
- Collaborative planning and voting.
- Trip expense management.
- Shareable itineraries.

### Authentication and Security
- Secure session management.
- HMAC-signed sessions.
- HTTP-only cookies.
- Password hashing.
- API authentication and authorisation.
- Role-based access control.
- Input validation using Zod.
- API rate limiting.

### Additional Capabilities
- Guest trip handling.
- Trip creation and management.
- Offline itinerary support.
- Location search and geocoding.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15, React, TypeScript |
| Styling | Tailwind CSS |
| Backend | Next.js API Routes |
| Database | PostgreSQL |
| ORM | Prisma 6 |
| Database Platform | Supabase |
| AI Integration | Google Gemini API |
| Maps | Leaflet, OpenStreetMap |
| Route Optimisation | OSRM |
| Geocoding | Nominatim |
| Rate Limiting | Upstash Redis |
| Validation | Zod |
| Deployment | Vercel |
| Version Control | Git, GitHub |

## Architecture

Roamly follows a full-stack architecture built around Next.js.

**Frontend Layer**
- React components and Next.js pages.
- Interactive itinerary management.
- Map visualisation.
- Budget and expense interfaces.

**Application Layer**
- Next.js API routes.
- Authentication and authorisation.
- Request validation.
- AI itinerary generation.
- Route optimisation.
- Cost calculations.

**Data Layer**
- PostgreSQL database.
- Prisma ORM.
- Persistent trip and activity data.
- Relationships between users, trips and activities.

**External Services**
- Google Gemini for AI generation.
- OSRM for route optimisation.
- OpenStreetMap and Nominatim for mapping and geocoding.
- Upstash Redis for rate limiting.

## Getting Started

### Prerequisites

Install the following:

- Node.js
- npm
- Git
- PostgreSQL database
- Google Gemini API key

### 1. Clone the repository

```bash
git clone https://github.com/mihirmahanth-web/Roamly.git
cd Roamly
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create your local environment file:

```bash
cp .env.local.example .env.local
```

On Windows PowerShell, use:

```powershell
Copy-Item .env.local.example .env.local
```

Configure the following variables in `.env.local`:

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role credential |
| `DATABASE_URL` | PostgreSQL connection string |
| `DIRECT_URL` | Direct PostgreSQL connection string |
| `SESSION_SECRET` | Session signing secret (minimum 32 characters) |
| `GEMINI_API_KEY` | Google Gemini API key |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST endpoint |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis credential |
| `EXCHANGE_RATES_API_KEY` | Exchange-rate service credential |
| `NEXT_PUBLIC_APP_URL` | Application URL |

Obtain a Gemini API key from:

https://aistudio.google.com/

**Security:** Never commit `.env.local` or publish API keys, database passwords, session secrets or service-role credentials.

### 4. Generate the Prisma client

```bash
npx prisma generate
```

Ensure your PostgreSQL database is configured and its schema migrations have been applied before running database-dependent features.

### 5. Start the development server

```bash
npm run dev
```

Open:

http://localhost:3000

## Production Deployment

Roamly is deployed using Vercel.

Production deployment requires:

1. A configured PostgreSQL database.
2. Correct production environment variables.
3. A valid Gemini API key.
4. Upstash Redis configuration for production rate limiting.
5. Prisma client generation and database migrations.
6. A successful Next.js production build.

The application is deployed at:

https://roamly-omega-ten.vercel.app

## Security Considerations

Security is an important part of Roamly's architecture.

The application includes:

- Secure password hashing.
- HMAC-based session signing.
- HTTP-only session cookies.
- Authentication and authorisation checks.
- Role-based permissions.
- Request validation.
- Rate limiting.
- Protected environment variables.
- Database relationship and integrity constraints.

Never expose private credentials in source code or GitHub commits.

## Engineering Highlights

Roamly demonstrates several practical full-stack engineering concepts:

- Integrating generative AI into a production-oriented application.
- Designing relational database models using Prisma and PostgreSQL.
- Building authenticated REST-style API endpoints.
- Managing session security and access control.
- Integrating external geospatial services.
- Implementing deterministic route optimisation.
- Managing asynchronous API failures.
- Deploying and maintaining a full-stack application.

## Future Improvements

Potential areas for further development include:

- Improving AI generation response times.
- Additional transport comparison capabilities.
- More advanced itinerary personalisation.
- Expanded travel discovery features.
- Enhanced offline functionality.
- Additional analytics for trip budgets.

## Contributing

Contributions, suggestions and bug reports are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Implement your changes.
4. Test your changes.
5. Submit a pull request.

## Author

**Roamly — AI-Powered Travel Planning Platform**

Built using Next.js, TypeScript, PostgreSQL, Prisma and Google Gemini.

[Live Application](https://roamly-omega-ten.vercel.app) · [GitHub Repository](https://github.com/mihirmahanth-web/Roamly)