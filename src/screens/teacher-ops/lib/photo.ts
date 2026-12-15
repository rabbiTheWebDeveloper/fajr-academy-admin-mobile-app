/**
 * The website's female-photo rule (src/lib/photo-access.ts): only accounts with the "female-photos" Read right see
 * female teachers' photos. Most routes apply it on the server, but the two schedule routes send every photo as it is
 * stored, so these screens apply it themselves before drawing a photo.
 */
import { useMemo } from "react";

import { useFetch } from "@/lib/hooks";

/** The Roles page permission (Privacy group) that lets an account see female teachers' photos; Read is its only action */
export const FEMALE_PHOTO_MODULE = "female-photos";

/** The photo to draw, or null (initials) when it is a female teacher's and the viewer may not see it */
export function visiblePhoto(avatar: string | null | undefined, gender: string | null | undefined, canSeeFemale: boolean): string | null {
  if (!avatar) return null;
  if (!canSeeFemale && (gender ?? "").toLowerCase() === "female") return null;
  return avatar;
}

interface MinimalTeachersReply {
  success: boolean;
  teachers?: { _id: string; avatar?: string }[];
}

/**
 * Teacher _id → photo, from GET /api/teachers (minimal), which the server passes through the photo rule, so female
 * photos come back empty for this viewer. Used where the reply in hand carries no gender to apply the rule with.
 * Loads only while `enabled`; until it arrives, or for a teacher missing from it, the map has no photo (initials).
 */
export function usePhotoSafeTeacherAvatars(enabled: boolean): Record<string, string> {
  // Every active teacher on one page, matching the availability route's own "every active teacher"
  const { data } = useFetch<MinimalTeachersReply>(enabled ? "/api/teachers" : null, { minimal: "true", status: "active", page: 1, limit: 1000 }, { refetchOnFocus: false });
  return useMemo(() => {
    const map: Record<string, string> = {};
    for (const t of data?.teachers ?? []) {
      if (t.avatar) map[String(t._id)] = t.avatar;
    }
    return map;
  }, [data]);
}
