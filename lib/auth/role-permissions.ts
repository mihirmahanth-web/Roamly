import type { CollaboratorRole } from "../../types/index.ts";

export type TripPermission =
  | "view"
  | "edit_itinerary"
  | "manage_collaborators"
  | "manage_expenses"
  | "vote"
  | "manage_sharing"
  | "delete_trip";

export const ROLE_PERMISSIONS: Record<CollaboratorRole, TripPermission[]> = {
  owner: [
    "view",
    "edit_itinerary",
    "manage_collaborators",
    "manage_expenses",
    "vote",
    "manage_sharing",
    "delete_trip",
  ],
  collaborator: ["view", "edit_itinerary", "manage_expenses", "vote"],
  viewer: ["view"],
};

export function resolveCollaboratorPermissions(
  role: unknown,
): { role: CollaboratorRole; permissions: Set<TripPermission> } | null {
  if (typeof role !== "string" || !Object.prototype.hasOwnProperty.call(ROLE_PERMISSIONS, role)) {
    return null;
  }
  const typedRole = role as CollaboratorRole;
  return {
    role: typedRole,
    permissions: new Set<TripPermission>(ROLE_PERMISSIONS[typedRole]),
  };
}
