import { NextResponse } from "next/server";

// Uses exchangerate.host (free, no key required) or fallback static rates
const RATES_URL = "https://api.exchangerate.host/latest?base=USD&symbols=EUR,GBP,JPY,INR,AUD,CAD,CHF,CNY,SGD,MXN,BRL,ZAR,AED,THB,IDR,MYR,KRW,NZD,HKD,USD";

// Static fallback if the API is down
const FALLBACK_RATES: Record<string, number> = {
  USD: 1, EUR: 0.92, GBP: 0.79, JPY: 149.5, INR: 83.2,
  AUD: 1.53, CAD: 1.36, CHF: 0.88, CNY: 7.24, SGD: 1.34,
  MXN: 17.1, BRL: 4.97, ZAR: 18.6, AED: 3.67, THB: 35.4,
  IDR: 15700, MYR: 4.72, KRW: 1320, NZD: 1.63, HKD: 7.82,
};

let cachedRates: Record<string, number> | null = null;
let cacheExpiry = 0;

export async function GET() {
  if (cachedRates && Date.now() < cacheExpiry) {
    return NextResponse.json({
      rates: cachedRates,
      base: "USD",
      timestamp: cacheExpiry - 3600_000,
      source: "cached",
    });
  }

  try {
    const res = await fetch(RATES_URL, { next: { revalidate: 3600 } });
    if (res.ok) {
      const data = await res.json();
      if (data.rates) {
        cachedRates = { USD: 1, ...data.rates };
        cacheExpiry = Date.now() + 3600_000; // 1 hour cache
        return NextResponse.json({
          rates: cachedRates,
          base: "USD",
          timestamp: Date.now(),
          source: "live",
        });
      }
    }
  } catch {
    // Fall through to static rates
  }

  return NextResponse.json({
    rates: FALLBACK_RATES,
    base: "USD",
    timestamp: Date.now(),
    source: "estimated",
  });
}
