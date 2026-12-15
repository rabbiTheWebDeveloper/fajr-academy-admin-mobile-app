import React from "react";
import { Pressable, View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { T } from "@/ui";
import { formatCount } from "@/screens/finance/lib/plain-format";

interface Option<V extends string> {
  value: V;
  label: string;
  count?: number;
}

interface Props<V extends string> {
  value: V;
  onChange: (value: V) => void;
  options: Option<V>[];
}

/**
 * The page tabs with their sizes, drawn like the kit's Segmented track. The kit puts each count beside a one-line
 * label in an equal third of the width, which cuts "All payments" short on a 360dp phone; here the count sits under
 * the label, so the label has the whole tab, and a label that still does not fit (large system font) shrinks a little.
 */
function SegmentTabs<V extends string>({ value, onChange, options }: Props<V>) {
  const { c, isDark } = useTheme();
  // Once any tab has a count, every tab gets the count line so the labels stay level; the 44px minimum height holds
  // the label and that line, so the track does not jump when the summary arrives
  const withCounts = options.some((option) => typeof option.count === "number");
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", backgroundColor: c.surfaceAlt, borderRadius: radius.md, padding: 4, gap: 4 }}>
      {options.map((option) => {
        const active = option.value === value;
        const fg = active ? (isDark ? c.gold : c.navy) : c.textMuted;
        const hasCount = typeof option.count === "number";
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={hasCount ? `${option.label}, ${option.count}` : option.label}
            style={{
              flex: 1,
              minWidth: 0,
              minHeight: 44,
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: 6,
              paddingVertical: 5,
              borderRadius: radius.sm + 2,
              backgroundColor: active ? (isDark ? c.navy : c.surface) : "transparent",
              ...(active && !isDark ? { shadowColor: c.shadow, shadowOpacity: 0.08, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 } : null),
            }}
          >
            <T variant="smallStrong" color={fg} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} center weight="700">
              {option.label}
            </T>
            {withCounts ? (
              <T variant="caption" color={fg} numberOfLines={1} center weight="700" style={{ opacity: 0.75 }}>
                {hasCount ? formatCount(option.count ?? 0) : " "}
              </T>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export default SegmentTabs;
