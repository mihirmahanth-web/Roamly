"use client";

import { cn } from "@/lib/utils";
import type { TravelPreferences } from "@/types";
import { Input } from "@/components/ui/Input";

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
  options: { value: T; label: string }[];
  selected: T | T[];
  onToggle: (val: T) => void;
  multi?: boolean;
}) {
  const isSelected = (v: T) =>
    multi ? (selected as T[]).includes(v) : selected === v;

  return (
    <div>
      <p className="text-xs font-semibold text-ink mb-2.5">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const active = isSelected(opt.value);
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onToggle(opt.value)}
              aria-pressed={active}
              className={cn(
                "min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors",
                active
                  ? "bg-ink text-white border-ink"
                  : "bg-canvas text-ink-secondary border-line hover:border-ink/40 hover:text-ink",
              )}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function PreferencesStep({ prefs, onChange }: Props) {
  function toggleMulti<K extends keyof TravelPreferences>(key: K, value: string) {
    const current = (prefs[key] as string[]) || [];
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    onChange({ ...prefs, [key]: next });
  }

  function setSingle<K extends keyof TravelPreferences>(
    key: K,
    value: TravelPreferences[K],
  ) {
    onChange({ ...prefs, [key]: value });
  }

  return (
    <div className="space-y-6">
      <ChipGroup
        label="Interests"
        options={[
          { value: "culture", label: "Culture" },
          { value: "nature", label: "Nature" },
          { value: "adventure", label: "Adventure" },
          { value: "food", label: "Food & drink" },
          { value: "nightlife", label: "Nightlife" },
          { value: "shopping", label: "Shopping" },
          { value: "history", label: "History" },
          { value: "art", label: "Art & design" },
          { value: "beaches", label: "Beaches" },
          { value: "wellness", label: "Wellness" },
        ]}
        selected={(prefs.interests as string[]) || []}
        onToggle={(v) => toggleMulti("interests", v)}
      />

      <ChipGroup
        label="Travel style"
        options={[
          { value: "backpacker", label: "Backpacker" },
          { value: "budget", label: "Budget" },
          { value: "moderate", label: "Moderate" },
          { value: "luxury", label: "Luxury" },
        ]}
        selected={prefs.travelStyle || "moderate"}
        onToggle={(v) => setSingle("travelStyle", v as TravelPreferences["travelStyle"])}
        multi={false}
      />

      <ChipGroup
        label="Daily pace"
        options={[
          { value: "relaxed", label: "Relaxed" },
          { value: "moderate", label: "Moderate" },
          { value: "packed", label: "Action-packed" },
        ]}
        selected={prefs.activityPace || "moderate"}
        onToggle={(v) => setSingle("activityPace", v as TravelPreferences["activityPace"])}
        multi={false}
      />

      <ChipGroup
        label="Food preferences"
        options={[
          { value: "local", label: "Local cuisine" },
          { value: "street-food", label: "Street food" },
          { value: "vegetarian", label: "Vegetarian" },
          { value: "vegan", label: "Vegan" },
          { value: "halal", label: "Halal" },
          { value: "fine-dining", label: "Fine dining" },
        ]}
        selected={(prefs.foodPreferences as string[]) || []}
        onToggle={(v) => toggleMulti("foodPreferences", v)}
      />

      <ChipGroup
        label="Accommodation type"
        options={[
          { value: "hostel", label: "Hostel" },
          { value: "guesthouse", label: "Guesthouse" },
          { value: "airbnb", label: "Apartment" },
          { value: "hotel", label: "Hotel" },
          { value: "resort", label: "Resort" },
        ]}
        selected={prefs.accommodationType || "hotel"}
        onToggle={(v) =>
          setSingle("accommodationType", v as TravelPreferences["accommodationType"])
        }
        multi={false}
      />

      <ChipGroup
        label="Preferred local transport"
        options={[
          { value: "public", label: "Public transit" },
          { value: "rental-car", label: "Rental car" },
          { value: "taxi", label: "Taxi / rideshare" },
          { value: "mixed", label: "Mixed" },
        ]}
        selected={prefs.preferredTransport || "mixed"}
        onToggle={(v) =>
          setSingle("preferredTransport", v as TravelPreferences["preferredTransport"])
        }
        multi={false}
      />

      <ChipGroup
        label="Sightseeing duration"
        options={[
          { value: "2-3-hours", label: "2–3 hours / day" },
          { value: "half-day", label: "Half day" },
          { value: "full-day", label: "Full day" },
        ]}
        selected={prefs.sightseeingDuration || "full-day"}
        onToggle={(v) =>
          setSingle("sightseeingDuration", v as TravelPreferences["sightseeingDuration"])
        }
        multi={false}
      />

      <ChipGroup
        label="Accessibility requirements (optional)"
        options={[
          { value: "wheelchair", label: "Wheelchair accessible" },
          { value: "elevator-required", label: "Elevator required" },
          { value: "minimal-walking", label: "Minimal walking" },
          { value: "audio-guides", label: "Audio guides" },
        ]}
        selected={(prefs.accessibilityNeeds as string[]) || []}
        onToggle={(v) => toggleMulti("accessibilityNeeds", v)}
      />

      <div>
        <label className="block text-xs font-semibold text-ink mb-2">
          Max daily spending limit (optional)
        </label>
        <Input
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
        />
      </div>
    </div>
  );
}
