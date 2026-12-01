import test from "node:test";
import assert from "node:assert/strict";
import { detectConflicts, optimiseDayOrder } from "../lib/scheduling/optimizer.ts";
import { calculateCostBreakdown } from "../lib/cost/calculator.ts";
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
} from "../lib/auth/crypto.ts";
import { checkRateLimit } from "../lib/auth/rate-limit.ts";
import { extractJsonObject, validateAndMergeAssistantDays } from "../lib/ai/validate.ts";
import { optimiseForBudget } from "../lib/cost/budget-optimiser.ts";
import { computeExpenseSplits } from "../lib/cost/split-expenses.ts";
import { adjustItineraryForWeather, type DayWeather } from "../lib/weather/open-meteo.ts";
import { buildOfflineHtml } from "../lib/offline/export.ts";
import { learnFromTripHistory } from "../lib/personalisation/learner.ts";
import { LOCALES, TRANSLATIONS } from "../lib/i18n/translations.ts";
import type { Activity, Day, Trip, TripExpense } from "../types/index.ts";

function makeActivity(overrides: Partial<Activity>): Activity {
  return {
    id: "act-1",
    dayId: "day-1",
    name: "Test Activity",
    type: "attraction",
    costCurrency: "USD",
    costStatus: "estimated",
    lastUpdated: "2026-11-29T00:00:00.000Z",
    hasConflict: false,
    isPinned: false,
    sortOrder: 0,
    durationMins: 60,
    ...overrides,
  };
}

test("detectConflicts flags overlapping times and closed opening hours", () => {
  // 2026-11-30 is Monday (mon)
  const acts: Activity[] = [
    makeActivity({
      id: "a1",
      name: "Morning Museum",
      startTime: "09:00",
      endTime: "11:00",
      openingHours: { mon: "closed" },
    }),
    makeActivity({
      id: "a2",
      name: "Overlapping Cafe",
      startTime: "10:30",
      endTime: "11:30",
    }),
    makeActivity({
      id: "a3",
      name: "Late Gallery",
      startTime: "17:30",
      endTime: "19:00",
      openingHours: { mon: "09:00-18:00" },
    }),
  ];

  const checked = detectConflicts(acts, "2026-11-30T00:00:00.000Z");
  assert.equal(checked[0].hasConflict, true);
  assert.match(checked[0].conflictMessage || "", /Closed on MON/);

  assert.equal(checked[1].hasConflict, true);
  assert.match(checked[1].conflictMessage || "", /before previous ends/);

  assert.equal(checked[2].hasConflict, true);
  assert.match(checked[2].conflictMessage || "", /after closing/);
});

test("optimiseDayOrder preserves pinned activities in their exact slot", async () => {
  const day: Day = {
    id: "day-1",
    tripId: "trip-1",
    dayNumber: 1,
    date: "2026-12-01T00:00:00.000Z",
    activities: [
      makeActivity({ id: "a1", name: "Start", lat: 48.8566, lng: 2.3522 }),
      makeActivity({
        id: "a2",
        name: "Pinned Lunch",
        type: "restaurant",
        isPinned: true,
        startTime: "12:30",
        endTime: "13:30",
        lat: 48.86,
        lng: 2.34,
      }),
      makeActivity({ id: "a3", name: "Far Stop", lat: 48.89, lng: 2.4 }),
      makeActivity({ id: "a4", name: "Near Stop", lat: 48.857, lng: 2.353 }),
    ],
  };

  const result = await optimiseDayOrder(day);
  assert.equal(result.length, 4);
  assert.equal(result[1].id, "a2");
  assert.equal(result[1].isPinned, true);
  assert.equal(result[1].startTime, "12:30");
});

test("calculateCostBreakdown computes categories and 10% contingency", () => {
  const days: Day[] = [
    {
      id: "d1",
      tripId: "t1",
      dayNumber: 1,
      date: "2026-12-01T00:00:00.000Z",
      activities: [
        makeActivity({ id: "1", type: "attraction", cost: 30 }),
        makeActivity({ id: "2", type: "restaurant", cost: 40 }),
      ],
    },
  ];

  const breakdown = calculateCostBreakdown(days, {
    budget: 2000,
    currency: "USD",
    numTravelers: 2,
    preferences: { travelStyle: "moderate", accommodationType: "hotel" } as never,
  });

  assert.equal(breakdown.sightseeing, 60);
  assert.ok(breakdown.total > breakdown.sightseeing);
  const subtotal =
    breakdown.transport +
    breakdown.accommodation +
    breakdown.localTravel +
    breakdown.sightseeing +
    breakdown.food;
  assert.equal(breakdown.contingency, Math.round(subtotal * 0.1));
  assert.equal(breakdown.total, subtotal + breakdown.contingency);
});

test("password hashing and HMAC session tokens round-trip", () => {
  const prevSecret = process.env.SESSION_SECRET;
  process.env.SESSION_SECRET = "0123456789abcdef0123456789abcdef_core_test";
  try {
    const hash = hashPassword("SuperSecret123!");
    assert.equal(verifyPassword("SuperSecret123!", hash), true);
    assert.equal(verifyPassword("WrongPassword", hash), false);

    const token = signSessionToken({
      userId: "user-123",
      email: "test@example.com",
      name: "Test",
    });
    const decoded = verifySessionToken(token);
    assert.deepEqual(decoded, {
      userId: "user-123",
      email: "test@example.com",
      name: "Test",
    });
    assert.equal(verifySessionToken(`${token}tampered`), null);
  } finally {
    if (prevSecret !== undefined) process.env.SESSION_SECRET = prevSecret;
    else delete process.env.SESSION_SECRET;
  }
});

test("checkRateLimit blocks after maxAttempts", async () => {
  const key = `test-key-${Date.now()}`;
  assert.equal((await checkRateLimit(key, 2, 60_000)).allowed, true);
  assert.equal((await checkRateLimit(key, 2, 60_000)).allowed, true);
  const blocked = await checkRateLimit(key, 2, 60_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSecs >= 1);
});

test("extractJsonObject strips markdown fences and validateAndMergeAssistantDays preserves pinned items", () => {
  const parsed = extractJsonObject("```json\n{\"ok\":true}\n```") as { ok: boolean };
  assert.equal(parsed.ok, true);

  const origDays: Day[] = [
    {
      id: "d1",
      tripId: "t1",
      dayNumber: 1,
      date: "2026-12-01T00:00:00.000Z",
      activities: [
        makeActivity({ id: "pinned-1", name: "Must Keep", isPinned: true }),
        makeActivity({ id: "a2", name: "Old Stop", isPinned: false }),
      ],
    },
  ];

  const merged = validateAndMergeAssistantDays(origDays, [
    { activities: [{ id: "a3", name: "New Stop", type: "invalid-type", cost: -5 }] },
  ]);
  assert.equal(merged[0].activities.length, 2);
  assert.equal(merged[0].activities[0].id, "pinned-1");
  assert.equal(merged[0].activities[1].type, "attraction");
  assert.equal(merged[0].activities[1].cost, 0);
});

test("optimiseForBudget suggests cheaper tiers when trip exceeds target budget", () => {
  const trip: Trip = {
    id: "t1",
    shareToken: "tok",
    title: "Luxury Paris",
    origin: "London",
    destination: "Paris",
    startDate: "2026-12-01",
    endDate: "2026-12-03",
    budget: 500,
    currency: "USD",
    numTravelers: 2,
    status: "generated",
    createdAt: "2026-11-29T00:00:00.000Z",
    updatedAt: "2026-11-29T00:00:00.000Z",
    preferences: {
      interests: [],
      travelStyle: "luxury",
      activityPace: "moderate",
      foodPreferences: [],
      accommodationType: "resort",
      preferredTransport: "taxi",
      accessibilityNeeds: [],
      sightseeingDuration: "full-day",
    },
    days: [
      {
        id: "d1",
        tripId: "t1",
        dayNumber: 1,
        date: "2026-12-01T00:00:00.000Z",
        activities: [makeActivity({ id: "a1", cost: 50 })],
      },
    ],
  };

  const res = optimiseForBudget(trip, 500);
  assert.ok(res.suggestions.length >= 2);
  assert.ok(res.newTotal < res.previousTotal);
  assert.equal(res.updatedPreferences.preferredTransport, "public");
});

test("computeExpenseSplits calculates net balances and minimal settlements", () => {
  const expenses: TripExpense[] = [
    {
      id: "e1",
      tripId: "t1",
      title: "Hotel",
      amount: 300,
      currency: "USD",
      paidBy: "Alice",
      splitAmong: ["Alice", "Bob", "Carol"],
      createdAt: "2026-11-30T00:00:00.000Z",
    },
    {
      id: "e2",
      tripId: "t1",
      title: "Dinner",
      amount: 90,
      currency: "USD",
      paidBy: "Bob",
      splitAmong: ["Alice", "Bob", "Carol"],
      createdAt: "2026-11-30T00:00:00.000Z",
    },
  ];

  const summary = computeExpenseSplits(expenses, "USD");
  assert.equal(summary.totalSpent, 390);
  // Each owes 130: Alice paid 300 (+170), Bob paid 90 (-40), Carol paid 0 (-130)
  assert.equal(summary.balances["Alice"], 170);
  assert.equal(summary.balances["Bob"], -40);
  assert.equal(summary.balances["Carol"], -130);
  assert.equal(summary.settlements.length, 2);
  assert.deepEqual(summary.settlements[0], {
    from: "Carol",
    to: "Alice",
    amount: 130,
    currency: "USD",
  });
  assert.deepEqual(summary.settlements[1], {
    from: "Bob",
    to: "Alice",
    amount: 40,
    currency: "USD",
  });
});

test("adjustItineraryForWeather swaps unpinned outdoor stops on rainy days and preserves pinned", () => {
  const days: Day[] = [
    {
      id: "d1",
      tripId: "t1",
      dayNumber: 1,
      date: "2026-12-01T00:00:00.000Z",
      activities: [
        makeActivity({ id: "out-1", name: "Botanical Park Walk", isPinned: false }),
        makeActivity({ id: "out-pin", name: "Beach Hike", isPinned: true }),
      ],
    },
  ];
  const weather: DayWeather[] = [
    {
      date: "2026-12-01T00:00:00.000Z",
      weatherCode: 63,
      condition: "Rain",
      iconKey: "rain",
      tempMaxC: 19,
      tempMinC: 14,
      precipitationProb: 80,
      isRainy: true,
      source: "Open-Meteo",
      status: "live",
    },
  ];

  const { adjustedDays, changes } = adjustItineraryForWeather(days, weather, "Ooty");
  assert.equal(changes.length, 2);
  assert.match(adjustedDays[0].activities[0].name, /Indoor Cultural Museum/);
  assert.equal(adjustedDays[0].activities[1].name, "Beach Hike");
  assert.match(adjustedDays[0].activities[1].notes || "", /Weather alert/);
});

test("buildOfflineHtml and learnFromTripHistory and i18n locales work", () => {
  const trip: Trip = {
    id: "t1",
    shareToken: "tok",
    title: "Kyoto Escape",
    origin: "Tokyo",
    destination: "Kyoto, Japan",
    startDate: "2026-12-01",
    endDate: "2026-12-02",
    budget: 600,
    currency: "USD",
    numTravelers: 1,
    status: "saved",
    createdAt: "2026-11-30T00:00:00.000Z",
    updatedAt: "2026-11-30T00:00:00.000Z",
    preferences: {
      interests: ["culture", "food"],
      travelStyle: "budget",
      activityPace: "moderate",
      foodPreferences: [],
      accommodationType: "hostel",
      preferredTransport: "public",
      accessibilityNeeds: [],
      sightseeingDuration: "full-day",
    },
    days: [
      {
        id: "d1",
        tripId: "t1",
        dayNumber: 1,
        date: "2026-12-01T00:00:00.000Z",
        activities: [makeActivity({ id: "a1", name: "Fushimi Inari" })],
      },
    ],
  };

  const html = buildOfflineHtml(trip);
  assert.match(html, /Kyoto Escape/);
  assert.match(html, /Fushimi Inari/);

  const learned = learnFromTripHistory([trip]);
  assert.equal(learned.tripCount, 1);
  assert.equal(learned.preferredTravelStyle, "budget");
  assert.equal(learned.preferredAccommodation, "hostel");
  assert.ok(learned.suggestedDestinations.length > 0);
  assert.ok(
    learned.suggestedDestinations.every((d) => d.destination !== "Kyoto, Japan"),
  );

  for (const loc of LOCALES) {
    assert.ok(TRANSLATIONS[loc.code].explore.length > 0);
    assert.ok(TRANSLATIONS[loc.code].weather.length > 0);
  }
});
