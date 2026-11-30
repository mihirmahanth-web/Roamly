// Core shared types for Roamly

export type DataStatus = "live" | "estimated" | "unavailable";

export type ActivityType =
  | "attraction"
  | "restaurant"
  | "hotel"
  | "transport"
  | "other";

export interface TravelPreferences {
  // Interests
  interests: string[]; // ["culture", "nature", "adventure", "food", "nightlife", "shopping", "history", "art"]
  // Travel style
  travelStyle: string; // "budget" | "moderate" | "luxury" | "backpacker"
  // Activity preferences
  activityPace: string; // "relaxed" | "moderate" | "packed"
  // Food preferences
  foodPreferences: string[]; // ["local", "vegetarian", "vegan", "halal", "street-food"]
  // Accommodation
  accommodationType: string; // "hotel" | "hostel" | "airbnb" | "resort" | "guesthouse"
  // Transport
  preferredTransport: string; // "public" | "rental-car" | "taxi" | "mixed"
  // Spending
  maxDailySpend?: number;
  // Accessibility
  accessibilityNeeds: string[]; // ["wheelchair", "elevator-required", "minimal-walking"]
  // Sightseeing
  sightseeingDuration: string; // "half-day" | "full-day" | "2-3-hours"
}

export interface Activity {
  id: string;
  dayId: string;
  name: string;
  type: ActivityType;
  description?: string;
  address?: string;
  lat?: number;
  lng?: number;
  startTime?: string;
  endTime?: string;
  durationMins?: number;
  cost?: number;
  actualCost?: number;
  costCurrency: string;
  costStatus: DataStatus;
  costSource?: string;
  lastUpdated: string;
  openingHours?: Record<string, string>;
  hasConflict: boolean;
  conflictMessage?: string;
  isPinned: boolean;
  externalUrl?: string;
  imageUrl?: string;
  rating?: number;
  sortOrder: number;
  notes?: string;
}

export interface Day {
  id: string;
  tripId: string;
  dayNumber: number;
  date: string;
  notes?: string;
  activities: Activity[];
}

export interface CostBreakdown {
  id: string;
  tripId: string;
  transport: number;
  accommodation: number;
  localTravel: number;
  sightseeing: number;
  food: number;
  contingency: number;
  total: number;
  currency: string;
  calculatedAt: string;
}

export interface Trip {
  id: string;
  userId?: string;
  shareToken: string;
  title: string;
  origin: string;
  originLat?: number;
  originLng?: number;
  destination: string;
  destLat?: number;
  destLng?: number;
  startDate: string;
  endDate: string;
  budget: number;
  currency: string;
  numTravelers: number;
  preferences: TravelPreferences;
  status: "draft" | "generated" | "saved";
  version?: number;
  createdAt: string;
  updatedAt: string;
  days: Day[];
  costBreakdown?: CostBreakdown;
}

// ─── Phase 3: Collaboration, Expense Splitting & Discovery ───────────────────

export type CollaboratorRole = "owner" | "collaborator" | "viewer";

export interface TripCollaborator {
  id: string;
  tripId: string;
  email: string;
  name?: string;
  role: "owner" | "collaborator";
  invitedAt: string;
}

export interface ActivityVoteSummary {
  activityId: string;
  upvotes: number;
  downvotes: number;
  voters: Record<string, 1 | -1>;
}

export interface TripChangeLogEntry {
  id: string;
  tripId: string;
  actorEmail: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface TripExpense {
  id: string;
  tripId: string;
  title: string;
  amount: number;
  currency: string;
  paidBy: string;
  splitAmong: string[];
  createdAt: string;
}

export interface DiscoveryPlace {
  id: string;
  name: string;
  category: "attraction" | "restaurant";
  subCategory: string;
  rating: number;
  reviewCount: number;
  estimatedCost: number;
  currency: string;
  description: string;
  address: string;
  lat: number;
  lng: number;
  imageUrl?: string;
  status: DataStatus;
  source: string;
}

export interface AccommodationOption {
  id: string;
  name: string;
  type: "hotel" | "hostel" | "homestay";
  pricePerNight: number;
  currency: string;
  rating: number;
  distanceKmFromCenter: number;
  address: string;
  lat: number;
  lng: number;
  bookingUrl: string;
  status: DataStatus;
  source: string;
}

export interface TripCreateInput {
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  budget: number;
  currency: string;
  numTravelers: number;
  preferences: Partial<TravelPreferences>;
}

export interface GeocodedPlace {
  name: string;
  displayName: string;
  lat: number;
  lng: number;
  country?: string;
  countryCode?: string;
  placeId?: string;
}

export interface ExchangeRates {
  base: string;
  rates: Record<string, number>;
  timestamp: number;
}

export const CURRENCIES = [
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "EUR", symbol: "€", name: "Euro" },
  { code: "GBP", symbol: "£", name: "British Pound" },
  { code: "JPY", symbol: "¥", name: "Japanese Yen" },
  { code: "INR", symbol: "₹", name: "Indian Rupee" },
  { code: "AUD", symbol: "A$", name: "Australian Dollar" },
  { code: "CAD", symbol: "C$", name: "Canadian Dollar" },
  { code: "CHF", symbol: "Fr", name: "Swiss Franc" },
  { code: "CNY", symbol: "¥", name: "Chinese Yuan" },
  { code: "SGD", symbol: "S$", name: "Singapore Dollar" },
  { code: "MXN", symbol: "$", name: "Mexican Peso" },
  { code: "BRL", symbol: "R$", name: "Brazilian Real" },
  { code: "ZAR", symbol: "R", name: "South African Rand" },
  { code: "AED", symbol: "د.إ", name: "UAE Dirham" },
  { code: "THB", symbol: "฿", name: "Thai Baht" },
  { code: "IDR", symbol: "Rp", name: "Indonesian Rupiah" },
  { code: "MYR", symbol: "RM", name: "Malaysian Ringgit" },
  { code: "KRW", symbol: "₩", name: "South Korean Won" },
  { code: "NZD", symbol: "NZ$", name: "New Zealand Dollar" },
  { code: "HKD", symbol: "HK$", name: "Hong Kong Dollar" },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]["code"];
