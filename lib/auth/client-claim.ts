const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * After login or signup, claim any persisted guest trip stored in sessionStorage
 * so the newly authenticated user does not lose access to their trip.
 */
export async function claimPendingGuestTrip(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const raw = sessionStorage.getItem("roamly_current_trip");
    if (!raw) return;
    const parsed = JSON.parse(raw) as { id?: unknown };
    if (typeof parsed?.id !== "string" || !UUID_RE.test(parsed.id)) return;
    await fetch(`/api/trips/${encodeURIComponent(parsed.id)}/claim`, {
      method: "POST",
    });
  } catch {
    // Best-effort claim; never block login/signup redirect
  }
}
