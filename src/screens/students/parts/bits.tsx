import React from "react";
import { View } from "react-native";

import { absoluteUrl } from "@/api/client";
import { usePermissions } from "@/auth/PermissionContext";
import { callPhone, openWhatsApp } from "@/lib/device";
import { useTheme } from "@/theme/ThemeContext";
import { Avatar, Badge, Icon, IconButton, Row, T, type IconName } from "@/ui";
import { countryOfPhone, dialable, flagOf, whatsappDigits } from "@/screens/students/parts/phone";
import { roleLabel, type StampUser, type Student } from "@/screens/students/parts/shared";

/**
 * The student's picture as the website shows it: the photo; for a girl without one, the academy's default
 * portrait when the role may see female photos; otherwise initials.
 */
export function StudentAvatar({ student, size = 44 }: { student: Pick<Student, "avatar" | "gender" | "fullName" | "phone" | "studentId">; size?: number }) {
  const { can } = usePermissions();
  const fallbackFemale = !student.avatar && student.gender?.toLowerCase() === "female" && can("female-photos");
  const uri = student.avatar ? absoluteUrl(student.avatar) : fallbackFemale ? absoluteUrl("/default-female.png") : null;
  return <Avatar uri={uri} name={student.fullName || student.phone || student.studentId || "S"} size={size} />;
}

/** A phone number with its country flag, and call / WhatsApp buttons */
export function PhoneLine({ phone, whatsapp }: { phone: string; whatsapp?: boolean }) {
  const { c } = useTheme();
  const flag = flagOf(countryOfPhone(phone));
  return (
    <Row gap={6}>
      <T variant="small">{flag}</T>
      {whatsapp ? <Badge label="WA" tone="success" style={{ paddingHorizontal: 5, paddingVertical: 1 }} /> : null}
      <T variant="mono" color={whatsapp ? "success" : "muted"} numberOfLines={1} style={{ flexShrink: 1 }} selectable>
        {phone}
      </T>
      <View style={{ flex: 1 }} />
      {whatsapp ? null : <IconButton icon="phone" size={34} color={c.primary} accessibilityLabel={`Call ${phone}`} onPress={() => void callPhone(dialable(phone))} />}
      <IconButton icon="message-circle" size={34} color={c.success} accessibilityLabel={`WhatsApp ${phone}`} onPress={() => void openWhatsApp(whatsappDigits(phone))} />
    </Row>
  );
}

/** Who created or last changed a record and when (the website's UserStamp) */
export function UserStamp({ label, icon, user, when, large }: { label: string; icon: IconName; user?: StampUser | null; when: string; large?: boolean }) {
  const { c } = useTheme();
  const name = user ? user.fullName || "Unknown user" : "";
  const size = large ? 36 : 24;
  return (
    <Row gap={8} style={{ minWidth: 0 }}>
      {user ? (
        <Avatar uri={user.avatar ? absoluteUrl(user.avatar) : null} name={name} size={size} />
      ) : (
        <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
          <Icon name={icon} size={large ? 16 : 12} color={c.textMuted} />
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T variant={large ? "bodyStrong" : "smallStrong"} numberOfLines={1}>
          {user ? name : large ? "Not recorded" : "—"}
        </T>
        <T variant="caption" color="muted" numberOfLines={1}>
          {large && user?.role ? `${roleLabel(user.role)} · ` : ""}
          {label} {when}
        </T>
      </View>
    </Row>
  );
}

/** A small titled block inside a form */
export function FormSection({ icon, title, tone, right, children }: { icon: IconName; title: string; tone?: "primary" | "success" | "violet" | "warning"; right?: React.ReactNode; children: React.ReactNode }) {
  const { c } = useTheme();
  const color = tone === "success" ? c.success : tone === "violet" ? c.violet : tone === "warning" ? c.warning : c.primary;
  return (
    <View style={{ gap: 12 }}>
      <Row justify="space-between" style={{ paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: c.border }}>
        <Row gap={8} style={{ flex: 1 }}>
          <Icon name={icon} size={16} color={color} />
          <T variant="label" color="muted" style={{ flex: 1 }}>
            {title}
          </T>
        </Row>
        {right}
      </Row>
      {children}
    </View>
  );
}
