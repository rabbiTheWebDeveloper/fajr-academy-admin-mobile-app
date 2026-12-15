import React, { useEffect, useState } from "react";
import { Image, Pressable, View } from "react-native";

import { callPhone, copyText, openExternal, openWhatsApp } from "@/lib/device";
import { useTheme } from "@/theme/ThemeContext";
import { radius, toneColors, type Tone } from "@/theme/palette";
import { Avatar, Button, Icon, IconButton, IconChip, MIcon, Row, T } from "@/ui";

import { avatarUri, whatsAppNumber, type ClassSession } from "@/screens/classes/overview/types";

/**
 * Call and WhatsApp buttons for a phone number (nothing when there is no number). `stacked` puts them one above
 * the other, for rows whose text column is tall but too narrow to spare 86 px beside it on a 360 px phone.
 */
export function ContactButtons({ phone, name, stacked }: { phone?: string; name?: string; stacked?: boolean }) {
  const { c } = useTheme();
  if (!phone) return null;
  return (
    <View style={{ flexDirection: stacked ? "column" : "row", alignItems: "center", gap: 6 }}>
      <IconButton icon="phone" size={40} color={c.primaryText} background={c.primarySoft} accessibilityLabel={`Call ${name || phone}`} onPress={() => void callPhone(phone)} />
      <Pressable
        onPress={() => void openWhatsApp(whatsAppNumber(phone))}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityLabel={`Chat with ${name || phone} on WhatsApp`}
        style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: c.successSoft, opacity: pressed ? 0.6 : 1 })}
      >
        <MIcon name="whatsapp" size={20} color={c.successText} />
      </Pressable>
    </View>
  );
}

interface PersonRowProps {
  /** "Teacher" or "Student" */
  role: string;
  name?: string;
  /** Teacher ID / student ID */
  code?: string;
  avatar?: string;
  phone?: string;
  tone: Tone;
  fallbackName: string;
  /** Never cut the text short (the session detail sheet promises everything in full) */
  full?: boolean;
}

/**
 * Who teaches or attends a class: photo, name, ID and phone, with call and WhatsApp actions. Beside the two
 * contact buttons a 360 px phone leaves about 140 px for the text, so the ID and the phone get a line each
 * and the name may take two lines instead of being cut off.
 */
export function PersonRow({ role, name, code, avatar, phone, tone, fallbackName, full }: PersonRowProps) {
  const { c } = useTheme();
  const colors = toneColors(c, tone);
  const lines = (count: number) => (full ? undefined : count);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, paddingHorizontal: 10, borderRadius: radius.md, backgroundColor: colors.bg }}>
      <Avatar uri={avatarUri(avatar)} name={name || role} size={36} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T variant="label" color={colors.fg}>
          {role}
        </T>
        <T variant="smallStrong" numberOfLines={lines(2)} selectable={full}>
          {name || fallbackName}
        </T>
        <T variant="caption" color="muted" numberOfLines={lines(1)} selectable={full} style={{ fontFamily: "monospace" }}>
          {code || "—"}
        </T>
        {phone ? (
          <Row gap={4} align="flex-start">
            <Icon name="phone" size={10} color={c.textFaint} style={{ marginTop: 3 }} />
            <T variant="caption" color="muted" numberOfLines={lines(1)} selectable={full} style={{ flexShrink: 1, fontFamily: "monospace" }}>
              {phone}
            </T>
          </Row>
        ) : null}
      </View>
      <ContactButtons phone={phone} name={name} />
    </View>
  );
}

/** The course picture, or a book icon when the course has none (or it fails to load) */
export function CourseThumb({ uri, tone = "primary", size = 40 }: { uri?: string | null; tone?: Tone; size?: number }) {
  const { c } = useTheme();
  const [failed, setFailed] = useState(false);
  const source = avatarUri(uri);

  useEffect(() => setFailed(false), [source]);

  if (source && !failed) {
    return <Image source={{ uri: source }} onError={() => setFailed(true)} style={{ width: size, height: size, borderRadius: Math.round(size * 0.3), backgroundColor: c.surfaceAlt }} />;
  }
  return <IconChip icon="book-open" tone={tone} size={size} />;
}

/** "Join" and "copy link" for a class with a meeting link; a muted note when it has none */
export function MeetActions({ cls, joinLabel, emptyText, variant = "primary" }: { cls: ClassSession; joinLabel: string; emptyText: string; variant?: "primary" | "gold" }) {
  const { c } = useTheme();
  const link = cls.meetLink;
  if (!link) {
    return (
      <View style={{ paddingVertical: 10, borderRadius: radius.md, backgroundColor: c.surfaceAlt, alignItems: "center" }}>
        <T variant="small" color="faint" style={{ fontStyle: "italic" }}>
          {emptyText}
        </T>
      </View>
    );
  }
  return (
    <Row gap={8}>
      <Button title={joinLabel} icon="video" iconRight="external-link" variant={variant} block style={{ flex: 1 }} onPress={() => void openExternal(link)} />
      <IconButton icon="copy" size={44} color={c.textMuted} background={c.surfaceAlt} accessibilityLabel="Copy meeting link" onPress={() => void copyText(link, "Meeting link copied")} />
    </Row>
  );
}
