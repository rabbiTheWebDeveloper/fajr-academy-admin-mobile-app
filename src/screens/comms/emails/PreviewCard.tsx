import React from "react";
import { Pressable, View } from "react-native";

import { academyClock } from "@/lib/format";
import { openExternal } from "@/lib/device";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Card, GradientCard, Icon, Row, SectionHeader, T } from "@/ui";

/**
 * The website's "Live Email Preview": a picture of the frame the server puts around every email
 * (navy header, the message, the contact footer). Like the website's, it shows the frame, not the typed message.
 */
export function PreviewCard() {
  const { c } = useTheme();
  const year = academyClock().getUTCFullYear();

  return (
    <Card style={{ gap: 12 }}>
      <SectionHeader title="Live Email Preview" subtitle="Auto-applied to every email" icon="mail" />
      <View style={{ borderRadius: radius.md, borderWidth: 1, borderColor: c.border, overflow: "hidden" }}>
        <GradientCard gradient="navy" padding={18} style={{ borderRadius: 0, alignItems: "center" }}>
          <T variant="h2" color="onDark" center style={{ fontFamily: "serif" }}>
            Fajr Academy
          </T>
          <T variant="label" color="onDarkMuted" center style={{ marginTop: 6 }}>
            Official Communication
          </T>
        </GradientCard>
        <View style={{ backgroundColor: c.surface, paddingHorizontal: 18, paddingVertical: 20 }}>
          <T variant="small" color="faint" style={{ fontStyle: "italic" }}>
            Your message content appears here…
          </T>
        </View>
        <View style={{ backgroundColor: c.surfaceAlt, borderTopWidth: 1, borderTopColor: c.border, paddingHorizontal: 18, paddingVertical: 14, alignItems: "center", gap: 4 }}>
          <Pressable onPress={() => void openExternal("https://www.fajracademy.io/")} hitSlop={8} accessibilityRole="link">
            <T variant="smallStrong" color="primary">
              www.fajracademy.io
            </T>
          </Pressable>
          <Row gap={5}>
            <Icon name="phone" size={11} color={c.textFaint} />
            <T variant="caption" color="muted">
              01857-381244
            </T>
          </Row>
          <T variant="caption" color="faint" center>
            Automated email — please do not reply directly.{"\n"}© {year} Fajr Academy. All rights reserved.
          </T>
        </View>
      </View>
    </Card>
  );
}
