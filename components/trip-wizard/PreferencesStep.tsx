"use client";

import { cn } from "@/lib/utils";
import type { TravelPreferences } from "@/types";

interface Props {
  prefs: Partial<TravelPreferences>;
  onChange: (p: Partial<TravelPreferences>) => void;
}

function ChipGroup<T extends string>({
  label,
  options,
  selected,
  onToggle,
  multi = true,
}: {
  label: string;
  options: { value: T; label: string; emoji?: string }[];
  selected: T | T[];
  onToggle: (val: T) => void;
  multi?: boolean;
}) {
  const isSelected = (v: T) =>
    multi ? (selected as T[]).includes(v) : selected === v;

  return (
    <div className="mb-6">
      <p className="text-sm font-semibold text-ocean-900 mb-3">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => (
          <button
            key={opt.value}
            onClick={() => onToggle(opt.value)}
            className={cn(
              "chip",
              isSelected(opt.value) ? "chip-selected" : "chip-unselected",
            )}
          >
            {opt.emoji && <span>{opt.emoji}</span>}
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function PreferencesStep({ prefs, onChange }: Props) {
  function toggleMulti<K extends keyof TravelPreferences>(
    key: K,
    value: string,
  ) {
    const current = (prefs[key] as string[]) || [];
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    onChange({ ...prefs, [key]: next });
  }

  function setSingle<K extends keyof TravelPreferences>(key: K, value: TravelPreferences[K]) {
    onChange({ ...prefs, [key]: value });
  }

  return (
    <div className="space-y-1">
      <ChipGroup
        label="What interests you most?"
        options={[
          { value: "culture", label: "Culture", emoji: "🏛️" },
          { value: "nature", label: "Nature", emoji: "🌿" },
          { value: "adventure", label: "Adventure", emoji: "🧗" },
          { value: "food", label: "Food & Drink", emoji: "🍜" },
          { value: "nightlife", label: "Nightlife", emoji: "🌙" },
          { value: "shopping", label: "Shopping", emoji: "🛍️" },
          { value: "history", label: "History", emoji: "📜" },
          { value: "art", label: "Art & Design", emoji: "🎨" },
          { value: "beaches", label: "Beaches", emoji: "🏖️" },
          { value: "wellness", label: "Wellness", emoji: "🧘" },
        ]}
        selected={(prefs.interests as string[]) || []}
        onToggle={(v) => toggleMulti("interests", v)}
      />

      <ChipGroup
        label="Travel style"
        options={[
          { value: "backpacker", label: "Backpacker", emoji: "🎒" },
          { value: "budget", label: "Budget-smart", emoji: "💡" },
          { value: "moderate", label: "Moderate", emoji: "✈️" },
          { value: "luxury", label: "Luxury", emoji: "✨" },
        ]}
        selected={prefs.travelStyle || "moderate"}
        onToggle={(v) => setSingle("travelStyle", v as TravelPreferences["travelStyle"])}
        multi={false}
      />

      <ChipGroup
        label="Daily pace"
        options={[
          { value: "relaxed", label: "Relaxed", emoji: "☀️" },
          { value: "moderate", label: "Moderate", emoji: "🚶" },
          { value: "packed", label: "Action-packed", emoji: "⚡" },
        ]}
        selected={prefs.activityPace || "moderate"}
        onToggle={(v) => setSingle("activityPace", v as TravelPreferences["activityPace"])}
        multi={false}
      />

      <ChipGroup
        label="Food preferences"
        options={[
          { value: "local", label: "Local cuisine", emoji: "🍛" },
          { value: "street-food", label: "Street food", emoji: "🌮" },
          { value: "vegetarian", label: "Vegetarian", emoji: "🥗" },
          { value: "vegan", label: "Vegan", emoji: "🌱" },
          { value: "halal", label: "Halal", emoji: "☪️" },
          { value: "fine-dining", label: "Fine dining", emoji: "🍷" },
        ]}
        selected={(prefs.foodPreferences as string[]) || []}
        onToggle={(v) => toggleMulti("foodPreferences", v)}
      />

      <ChipGroup
        label="Accommodation type"
        options={[
          { value: "hostel", label: "Hostel", emoji: "🛏️" },
          { value: "guesthouse", label: "Guesthouse", emoji: "🏡" },
          { value: "airbnb", label: "Airbnb / Apartment", emoji: "🔑" },
          { value: "hotel", label: "Hotel", emoji: "🏨" },
          { value: "resort", label: "Resort", emoji: "🌴" },
        ]}
        selected={prefs.accommodationType || "hotel"}
        onToggle={(v) => setSingle("accommodationType", v as TravelPreferences["accommodationType"])}
        multi={false}
      />

      <ChipGroup
        label="Preferred transport"
        options={[
          { value: "public", label: "Public transit", emoji: "🚇" },
          { value: "rental-car", label: "Rental car", emoji: "🚗" },
          { value: "taxi", label: "Taxi / Rideshare", emoji: "🚕" },
          { value: "mixed", label: "Mix it up", emoji: "🔀" },
        ]}
        selected={prefs.preferredTransport || "mixed"}
        onToggle={(v) => setSingle("preferredTransport", v as TravelPreferences["preferredTransport"])}
        multi={false}
      />

      <ChipGroup
        label="Accessibility needs (optional)"
        options={[
          { value: "wheelchair", label: "Wheelchair accessible", emoji: "♿" },
          { value: "elevator-required", label: "Elevator required", emoji: "🛗" },
          { value: "minimal-walking", label: "Minimal walking", emoji: "🦯" },
          { value: "audio-guides", label: "Audio guides", emoji: "🎧" },
        ]}
        selected={(prefs.accessibilityNeeds as string[]) || []}
        onToggle={(v) => toggleMulti("accessibilityNeeds", v)}
      />

      <ChipGroup
        label="Sightseeing duration"
        options={[
          { value: "2-3-hours", label: "2–3 hours / day", emoji: "⏱️" },
          { value: "half-day", label: "Half day", emoji: "🌤️" },
          { value: "full-day", label: "Full day", emoji: "🌞" },
        ]}
        selected={prefs.sightseeingDuration || "full-day"}
        onToggle={(v) => setSingle("sightseeingDuration", v as TravelPreferences["sightseeingDuration"])}
        multi={false}
      />

      <div>
        <label className="block text-sm font-semibold text-ocean-900 mb-2">
          Max daily spending limit (optional)
        </label>
        <input
          type="number"
          min="0"
          value={prefs.maxDailySpend ?? ""}
          onChange={(e) =>
            onChange({
              ...prefs,
              maxDailySpend: e.target.value ? Number(e.target.value) : undefined,
            })
          }
          placeholder="Leave blank for no daily cap"
          className="w-full px-3 py-2.5 rounded-lg border border-sand-200 text-sm text-ocean-900 placeholder-ocean-900/30 focus:outline-none focus:ring-2 focus:ring-coral-300 focus:border-coral-400"
        />
      </div>
    </div>
  );
}
