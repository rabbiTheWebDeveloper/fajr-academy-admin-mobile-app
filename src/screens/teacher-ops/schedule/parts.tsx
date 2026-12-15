import React from "react";
import { Pressable, Text, View } from "react-native";

import { callPhone, copyText, openWhatsApp } from "@/lib/device";
import { useTheme } from "@/theme/ThemeContext";
import { radius, toneColors, type Tone } from "@/theme/palette";
import { Icon, IconButton, Row, T } from "@/ui";
import { whatsappNumber } from "@/screens/teacher-ops/lib/contact";

/** A teacher ID that copies itself when tapped (website: the ID chip with the copy icon) */
export function CopyId({ id }: { id: string }) {
  const { c } = useTheme();
  if (!id) return null;
  return (
    <Pressable
      onPress={() => void copyText(id, "Teacher ID copied")}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={`Copy teacher ID ${id}`}
      style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 7, paddingVertical: 3, borderRadius: radius.sm, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceAlt }}
    >
      <Text style={{ color: c.textMuted, fontSize: 11, fontWeight: "700", fontFamily: "monospace" }}>{id}</Text>
      <Icon name="copy" size={11} color={c.textFaint} />
    </Pressable>
  );
}

/** The phone number with call, WhatsApp and copy buttons */
export function PhoneActions({ phone, tone = "success" }: { phone: string; tone?: Tone }) {
  const { c } = useTheme();
  const t = toneColors(c, tone);
  if (!phone) {
    return (
      <T variant="caption" color="faint">
        No phone
      </T>
    );
  }
  return (
    <Row gap={2}>
      <Pressable onPress={() => void callPhone(phone)} accessibilityRole="button" accessibilityLabel={`Call ${phone}`} style={{ flexDirection: "row", alignItems: "center", gap: 5, minHeight: 36, paddingRight: 6 }}>
        <Icon name="phone" size={13} color={t.fg} />
        <Text style={{ color: t.fg, fontSize: 12.5, fontWeight: "700" }}>{phone}</Text>
      </Pressable>
      <IconButton icon="message-circle" size={36} color={t.fg} onPress={() => void openWhatsApp(whatsappNumber(phone))} accessibilityLabel={`WhatsApp ${phone}`} />
      <IconButton icon="copy" size={36} onPress={() => void copyText(phone, "Phone number copied")} accessibilityLabel={`Copy ${phone}`} />
    </Row>
  );
}

/** A small rounded tag ("Free till 4:00 PM", "12 students") */
export function Tag({ label, tone = "neutral", icon, solid }: { label: string; tone?: Tone; icon?: React.ComponentProps<typeof Icon>["name"]; solid?: boolean }) {
  const { c } = useTheme();
  const t = toneColors(c, tone);
  const fg = solid ? "#ffffff" : t.fg;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: solid ? t.solid : t.bg }}>
      {icon ? <Icon name={icon} size={12} color={fg} /> : null}
      <Text numberOfLines={1} style={{ color: fg, fontSize: 11.5, fontWeight: "700" }}>
        {label}
      </Text>
    </View>
  );
}
