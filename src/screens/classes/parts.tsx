import React from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { toneColors, type Tone } from "@/theme/palette";
import { T } from "@/ui";

export interface MiniStat {
  label: string;
  value: string | number;
  /** Colours the number; plain text colour when left out */
  tone?: Tone;
}

/**
 * A row of small "number over caption" cells that wraps after `columns` cells: the phone's stand-in for the
 * numeric columns of the website's class tables.
 */
export function MiniStatGrid({ items, columns = 4, style }: { items: MiniStat[]; columns?: number; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <View style={[{ flexDirection: "row", flexWrap: "wrap", rowGap: 10 }, style]}>
      {items.map((item) => (
        <View key={item.label} style={{ width: `${100 / columns}%`, alignItems: "center", paddingHorizontal: 2 }}>
          <T variant="bodyStrong" weight="800" color={item.tone ? toneColors(c, item.tone).fg : undefined} numberOfLines={1}>
            {item.value}
          </T>
          <T variant="caption" color="faint" numberOfLines={1}>
            {item.label}
          </T>
        </View>
      ))}
    </View>
  );
}

/** A bar split into coloured parts in proportion to their values (completed vs remaining, present vs absent) */
export function SplitBar({ parts, height = 10 }: { parts: { value: number; tone: Tone }[]; height?: number }) {
  const { c } = useTheme();
  const total = parts.reduce((sum, part) => sum + Math.max(0, part.value), 0);
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: c.surfaceAlt, overflow: "hidden", flexDirection: "row" }}>
      {total > 0
        ? parts.map((part, index) => (part.value > 0 ? <View key={index} style={{ width: `${(part.value / total) * 100}%`, height: "100%", backgroundColor: toneColors(c, part.tone).solid }} /> : null))
        : null}
    </View>
  );
}

/** A coloured dot with a label and a number: the legend line above a SplitBar */
export function LegendItem({ label, value, tone }: { label: string; value: number | string; tone: Tone }) {
  const { c } = useTheme();
  const colors = toneColors(c, tone);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.solid }} />
      <T variant="smallStrong" color={colors.fg}>
        {label}: {value}
      </T>
    </View>
  );
}
