import React from "react";
import { View } from "react-native";

import { formatDateTime } from "@/screens/leads/lib/lead-meta";
import type { TrialBooking } from "@/screens/leads/lib/types";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Icon, Row, T } from "@/ui";

const row = (label: string, value?: string | number | null) => (value === undefined || value === null || value === "" ? null : { label, value: String(value) });

/** What the family filled in on the website's free-trial form. Shown only for leads that came through it. */
export function WebsiteBooking({ booking }: { booking: TrialBooking }) {
  const { c } = useTheme();
  const rows = [
    row("Student", booking.studentName),
    row("Age", booking.studentAge),
    row("Gender", booking.studentGender),
    row("Preferred day", booking.preferredDate),
    row("Preferred time", booking.preferredTime && `${booking.preferredTime} (Bangladesh time)`),
    row("Teacher language", booking.teacherLanguage),
    row("Teacher gender", booking.teacherGender),
    row("Course", booking.courseSlug),
    row("Visitor time zone", booking.visitorTimeZone),
    row("Submitted", booking.submittedAt && formatDateTime(booking.submittedAt)),
  ].filter((item): item is { label: string; value: string } => item !== null);

  if (rows.length === 0 && !booking.visitorNote) return null;

  return (
    <View style={{ gap: 8, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: c.violet, backgroundColor: c.violetSoft }}>
      <Row gap={6}>
        <Icon name="globe" size={14} color={c.violetText} />
        <T variant="label" color="violet">
          Website trial booking
        </T>
      </Row>
      {rows.map((item) => (
        <Row key={item.label} justify="space-between" align="flex-start" gap={12}>
          <T variant="small" color="muted">
            {item.label}
          </T>
          <T variant="smallStrong" selectable style={{ flex: 1, textAlign: "right", textTransform: "capitalize" }}>
            {item.value}
          </T>
        </Row>
      ))}
      {booking.visitorNote ? (
        <View style={{ padding: 10, borderRadius: radius.sm, backgroundColor: c.surface }}>
          <T variant="small" selectable>
            “{booking.visitorNote}”
          </T>
        </View>
      ) : null}
    </View>
  );
}
