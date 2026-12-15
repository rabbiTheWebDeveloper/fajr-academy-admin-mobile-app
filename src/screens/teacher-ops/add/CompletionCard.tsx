import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { radius, toneColors, type Tone } from "@/theme/palette";
import { GradientCard, Icon, ProgressBar, Row, type IconName } from "@/ui";
import type { ProfileCompletionResult } from "@/screens/teacher-ops/lib/teacher-profile-helper";

function overallTone(pct: number): Tone {
  if (pct >= 85) return "success";
  if (pct >= 50) return "warning";
  return "danger";
}

function categoryTone(pct: number): Tone {
  if (pct >= 80) return "success";
  if (pct >= 50) return "warning";
  return "danger";
}

const CATEGORY_TILES: { key: keyof ProfileCompletionResult["byCategory"]; label: string; icon: IconName }[] = [
  { key: "personal", label: "Personal Details", icon: "user" },
  { key: "professional", label: "Professional Details", icon: "file-text" },
  { key: "portfolio", label: "Portfolio & Credentials", icon: "star" },
  { key: "verification", label: "Verification & Accounts", icon: "shield" },
];

/** The website's live "Teacher Profile Completion" tracker on the navy card */
export function CompletionCard({ stats }: { stats: ProfileCompletionResult }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const tone = toneColors(c, overallTone(stats.pct));

  return (
    <GradientCard gradient="navy" style={{ gap: 12 }}>
      <Row justify="space-between" align="flex-start" gap={12}>
        <View style={{ flex: 1, gap: 6 }}>
          <Row gap={6}>
            <Icon name="zap" size={16} color={c.gold} />
            <Text style={{ color: "#ffffff", fontSize: 15, fontWeight: "800", flexShrink: 1 }}>Teacher Profile Completion</Text>
          </Row>
          <Row gap={6} wrap>
            <View style={{ paddingHorizontal: 9, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: tone.solid }}>
              <Text style={{ color: "#ffffff", fontSize: 11, fontWeight: "800" }}>● {stats.pct}% Complete</Text>
            </View>
            <Text style={{ color: "rgba(255,255,255,0.75)", fontSize: 11.5, fontWeight: "600" }}>({stats.status.label})</Text>
          </Row>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={{ color: c.gold, fontSize: 26, fontWeight: "900", fontFamily: "monospace" }}>{stats.pct}%</Text>
          <Text style={{ color: "rgba(255,255,255,0.65)", fontSize: 11 }}>
            {stats.done} / {stats.total} fields filled
          </Text>
        </View>
      </Row>

      <ProgressBar value={Math.max(stats.pct, 3)} color={tone.solid} height={10} style={{ backgroundColor: "rgba(255,255,255,0.12)" }} />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {CATEGORY_TILES.map(({ key, label, icon }) => {
          const cat = stats.byCategory[key];
          // A half-width tile on a 360-412 dp phone is too narrow for these names on one line, so the label
          // gets the whole tile width and may wrap, and the percentage sits beside the bar instead. Tiles in
          // one row stretch to the same height; space-between keeps their bars level when only one label wraps.
          return (
            <View key={key} style={{ width: "48%", flexGrow: 1, padding: 10, gap: 6, justifyContent: "space-between", borderRadius: radius.md, backgroundColor: "rgba(255,255,255,0.06)", borderWidth: 1, borderColor: "rgba(255,255,255,0.1)" }}>
              <Row gap={5} align="flex-start">
                <Icon name={icon} size={12} color={c.gold} style={{ marginTop: 1.5 }} />
                <Text numberOfLines={2} style={{ color: "rgba(255,255,255,0.8)", fontSize: 11, lineHeight: 15, fontWeight: "700", flex: 1 }}>
                  {label}
                </Text>
              </Row>
              <View style={{ gap: 5 }}>
                <Row gap={6}>
                  <ProgressBar value={cat.pct} height={5} color={toneColors(c, categoryTone(cat.pct)).solid} style={{ flex: 1, backgroundColor: "rgba(255,255,255,0.12)" }} />
                  <Text style={{ color: c.gold, fontSize: 11, fontWeight: "800", fontFamily: "monospace" }}>{cat.pct}%</Text>
                </Row>
                <Text style={{ color: "rgba(255,255,255,0.6)", fontSize: 10.5 }}>
                  {cat.done} / {cat.total} completed
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, minHeight: 40, borderRadius: radius.md, borderWidth: 1, borderColor: "rgba(255,255,255,0.18)", backgroundColor: "rgba(255,255,255,0.08)" }}
      >
        <Text style={{ color: "#ffffff", fontSize: 12.5, fontWeight: "700" }}>{open ? "Hide Details" : "View Breakdown"}</Text>
        <Icon name={open ? "chevron-up" : "chevron-down"} size={15} color="#ffffff" />
      </Pressable>

      {open ? (
        <View style={{ gap: 12, paddingTop: 4 }}>
          {stats.missing.length > 0 ? (
            <View style={{ gap: 6 }}>
              <Text style={{ color: c.gold, fontSize: 11, fontWeight: "800", letterSpacing: 0.6, textTransform: "uppercase" }}>Remaining details to reach 100% ({stats.missing.length})</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {stats.missing.map((item) => (
                  <View key={item} style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: `${c.danger}33`, borderWidth: 1, borderColor: `${c.danger}66` }}>
                    <Text style={{ color: "#ffffff", fontSize: 11, fontWeight: "600" }}>✕ {item}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : (
            <Row gap={8} style={{ padding: 10, borderRadius: radius.md, backgroundColor: `${c.success}26` }}>
              <Icon name="check-circle" size={16} color={c.success} />
              <Text style={{ color: "#ffffff", fontSize: 12, fontWeight: "700", flex: 1 }}>All profile fields, documents, and credentials have been completely filled!</Text>
            </Row>
          )}
          {stats.completed.length > 0 ? (
            <View style={{ gap: 6 }}>
              <Text style={{ color: c.success, fontSize: 11, fontWeight: "800", letterSpacing: 0.6, textTransform: "uppercase" }}>Completed details ({stats.completed.length})</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {stats.completed.map((item) => (
                  <View key={item} style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.sm, backgroundColor: `${c.success}2b`, borderWidth: 1, borderColor: `${c.success}55` }}>
                    <Text style={{ color: "#ffffff", fontSize: 10.5, fontWeight: "600" }}>✓ {item}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
    </GradientCard>
  );
}
