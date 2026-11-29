import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Roamly — Plan Your Perfect Trip",
  description:
    "AI-powered travel planning. Enter your destination, budget, and preferences — get a personalised, budget-aware itinerary with interactive maps.",
  keywords: ["travel planning", "itinerary", "AI travel", "trip planner"],
  openGraph: {
    title: "Roamly — Plan Your Perfect Trip",
    description:
      "AI-powered travel planning with interactive maps and real-time cost breakdown.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&display=swap"
          rel="stylesheet"
        />
        <link
          rel="stylesheet"
          href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
          integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="
          crossOrigin=""
        />
      </head>
      <body className="font-body bg-[#fafaf8] text-ocean-900 antialiased">
        {children}
      </body>
    </html>
  );
}
