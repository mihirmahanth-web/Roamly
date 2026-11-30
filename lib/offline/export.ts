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
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 820px; margin: 2rem auto; padding: 0 1rem; color: #264653; background: #fafaf8; }
    header { border-bottom: 2px solid #e8694a; padding-bottom: 1rem; margin-bottom: 1.5rem; }
    h1 { margin: 0 0 0.25rem; }
    .sub { color: #556; font-size: 0.9rem; }
    .day { margin-bottom: 1.5rem; background: #fff; border: 1px solid #e7dec8; border-radius: 10px; padding: 1rem 1.25rem; }
    .day h2 { margin-top: 0; font-size: 1.1rem; color: #e8694a; }
    .act { border-top: 1px solid #f2ede2; padding: 0.65rem 0; }
    .act:first-of-type { border-top: none; }
    .act-head { display: flex; justify-content: space-between; gap: 1rem; }
    .meta { font-size: 0.82rem; color: #667; margin-top: 0.2rem; }
    .note { font-size: 0.82rem; color: #207a6e; }
    @media print { body { background: #fff; } }
  </style>
</head>
<body>
  <header>
    <h1>${escapeHtml(trip.title || `${trip.destination} Trip`)}</h1>
    <div class="sub">${escapeHtml(trip.origin)} → ${escapeHtml(trip.destination)} · ${escapeHtml(trip.startDate.slice(0, 10))} to ${escapeHtml(trip.endDate.slice(0, 10))} · Budget: ${escapeHtml(trip.currency)} ${trip.budget}</div>
  </header>
  ${daysHtml}
</body>
</html>`;
}
