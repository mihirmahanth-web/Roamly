import type { Trip } from "@/types";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Build a self-contained offline HTML itinerary that works with zero internet access.
 */
export function buildOfflineHtml(trip: Trip): string {
  const daysHtml = (trip.days || [])
    .map(
      (day) => `
      <section class="day">
        <h2>Day ${day.dayNumber} — ${escapeHtml(new Date(day.date).toDateString())}</h2>
        ${day.activities
          .map(
            (act, idx) => `
          <div class="act">
            <div class="act-head">
              <strong>${idx + 1}. ${escapeHtml(act.name)}</strong>
              <span>${act.startTime ? escapeHtml(`${act.startTime}${act.endTime ? ` - ${act.endTime}` : ""}`) : ""}</span>
            </div>
            <div class="meta">
              ${escapeHtml(act.type.toUpperCase())}
              ${act.cost ? ` · ${escapeHtml(trip.currency)} ${act.cost}` : ""}
              ${act.address ? ` · ${escapeHtml(act.address)}` : ""}
              · Status: ${escapeHtml(act.costStatus)}
            </div>
            ${act.description ? `<p>${escapeHtml(act.description)}</p>` : ""}
            ${act.notes ? `<p class="note">Note: ${escapeHtml(act.notes)}</p>` : ""}
          </div>`,
          )
          .join("")}
      </section>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(trip.title || trip.destination)} — Roamly Offline Itinerary</title>
  <style>
    body { font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; max-width: 820px; margin: 2rem auto; padding: 0 1rem; color: #111114; background: #F7F7F8; }
    header { background: #FFFFFF; border: 1px solid #E6E6EA; border-radius: 12px; padding: 1.25rem; margin-bottom: 1rem; }
    h1 { margin: 0 0 0.25rem; font-size: 1.5rem; font-weight: 600; }
    .sub { color: #5B5B66; font-size: 0.875rem; }
    .offline-note { background: #FFFFFF; border: 1px solid #E6E6EA; border-radius: 12px; padding: 0.85rem 1.25rem; margin-bottom: 1.25rem; font-size: 0.82rem; color: #5B5B66; }
    .day { margin-bottom: 1.25rem; background: #FFFFFF; border: 1px solid #E6E6EA; border-radius: 12px; padding: 1rem 1.25rem; break-inside: avoid; }
    .day h2 { margin: 0 0 0.75rem; font-size: 1rem; font-weight: 600; color: #111114; }
    .act { border-top: 1px solid #E6E6EA; padding: 0.65rem 0; }
    .act:first-of-type { border-top: none; }
    .act-head { display: flex; justify-content: space-between; gap: 1rem; font-size: 0.9rem; }
    .meta { font-size: 0.8rem; color: #5B5B66; margin-top: 0.2rem; }
    .note { font-size: 0.8rem; color: #1F4EF5; }
    @media print {
      body { background: #FFFFFF; margin: 0; }
      .offline-note { border-color: #D4D4D8; }
    }
  </style>
</head>
<body>
  <header>
    <h1>${escapeHtml(trip.title || `${trip.destination} Trip`)}</h1>
    <div class="sub">${escapeHtml(trip.origin)} to ${escapeHtml(trip.destination)} · ${escapeHtml(trip.startDate.slice(0, 10))} to ${escapeHtml(trip.endDate.slice(0, 10))} · Budget: ${escapeHtml(trip.currency)} ${trip.budget}</div>
  </header>
  <div class="offline-note">
    <strong>Offline copy:</strong> This itinerary works without internet access. Interactive map tiles, live weather updates, currency rate refreshes, and external booking links require an internet connection.
  </div>
  ${daysHtml}
</body>
</html>`;
}
