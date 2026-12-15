import React from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { radius, toneColors, type Tone } from "@/theme/palette";
import { Avatar, Badge, Icon, IconChip, Row, T, type IconName } from "@/ui";

import { photoUrl, roleLabel } from "@/screens/teachers/parts/helpers";
import type { StampUser } from "@/screens/teachers/parts/types";

/** Who created or last changed a record and when (the website's UserStamp) */
export function UserStamp({ label, user, when, large }: { label: string; user?: StampUser | null; when: string; large?: boolean }) {
  const { c } = useTheme();
  const size = large ? 36 : 26;
  return (
    <Row gap={8} style={{ minWidth: 0 }}>
      {user ? (
        <Avatar uri={photoUrl(user.avatar)} name={user.fullName || "?"} size={size} />
      ) : (
        <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
          <Icon name={label === "Created" ? "user-plus" : "edit-3"} size={large ? 16 : 12} color={c.textFaint} />
        </View>
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T variant={large ? "bodyStrong" : "smallStrong"} numberOfLines={1}>
          {user ? user.fullName || "Unknown user" : large ? "Not recorded" : "—"}
        </T>
        <T variant="caption" color="muted" numberOfLines={1}>
          {large && user?.role ? `${roleLabel(user.role)} · ` : ""}
          {label} {when}
        </T>
      </View>
    </Row>
  );
}

/** A small tinted, tappable pill: the website's coloured inline buttons (salary badge, "3 Active", ID card status) */
export function PillButton({ label, icon, tone = "primary", solid, onPress, accessibilityLabel }: { label: string; icon?: IconName; tone?: Tone; solid?: boolean; onPress?: () => void; accessibilityLabel?: string }) {
  const { c } = useTheme();
  const t = toneColors(c, tone);
  const fg = solid ? "#ffffff" : t.fg;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      hitSlop={6}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 5, height: 32, paddingHorizontal: 11, borderRadius: radius.pill, backgroundColor: solid ? t.solid : t.bg, opacity: pressed ? 0.75 : 1 })}
    >
      {icon ? <Icon name={icon} size={13} color={fg} /> : null}
      <T variant="smallStrong" color={fg} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}

/** A section title with an icon chip and an optional count badge on the right */
export function SectionTitle({ icon, tone = "primary", title, subtitle, count, right }: { icon: IconName; tone?: Tone; title: string; subtitle?: string; count?: string; right?: React.ReactNode }) {
  return (
    <Row gap={10} align="center">
      <IconChip icon={icon} tone={tone} size={34} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T variant="title">{title}</T>
        {subtitle ? (
          <T variant="caption" color="muted">
            {subtitle}
          </T>
        ) : null}
      </View>
      {count ? <Badge label={count} tone={tone} /> : null}
      {right}
    </Row>
  );
}

/** The italic "nothing recorded yet" line inside a section */
export function EmptyNote({ text, style }: { text: string; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <View style={[{ padding: 12, borderRadius: radius.md, backgroundColor: c.surfaceAlt }, style]}>
      <T variant="small" color="faint" style={{ fontStyle: "italic" }}>
        {text}
      </T>
    </View>
  );
}

/** The colour of a completion percentage: emerald from 85, amber from 50, rose below (the website's Credential Score bar) */
export function completionTone(pct: number): Tone {
  return pct >= 85 ? "success" : pct >= 50 ? "warning" : "danger";
}

/** The list's "Profile X%" badge: the website turns it emerald from 80, not 85 like the dossier's Credential Score bar */
export function listCompletionTone(pct: number): Tone {
  return pct >= 80 ? "success" : pct >= 50 ? "warning" : "danger";
}

/** A thin rounded bar filled to `pct` */
export function Meter({ pct, tone, height = 8, min = 3 }: { pct: number; tone: Tone; height?: number; min?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: c.surfaceAlt, overflow: "hidden" }}>
      <View style={{ width: `${Math.max(pct, min)}%`, height: "100%", borderRadius: height / 2, backgroundColor: toneColors(c, tone).solid }} />
    </View>
  );
}

/** A soft tinted box (fee totals, generated-salary notes, previews) */
export function TintBox({ tone, children, style }: { tone: Tone; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const t = toneColors(c, tone);
  return <View style={[{ padding: 12, borderRadius: radius.md, backgroundColor: t.bg, borderWidth: 1, borderColor: `${t.solid}33`, gap: 6 }, style]}>{children}</View>;
}
