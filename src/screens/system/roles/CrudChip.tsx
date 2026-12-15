import React from "react";
import { Pressable, Text, View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { radius, toneColors, type Tone } from "@/theme/palette";

interface CrudChipProps {
  short: string;
  label: string;
  tone: Tone;
  on: boolean;
  /** Makes the chip a toggle; without it the chip only shows the state */
  onPress?: () => void;
  disabled?: boolean;
  /** Small square (the read-only breakdown) or a full 44 px touch target (the editor) */
  size?: "sm" | "lg";
}

/** One R / C / U / D square: coloured when the action is granted, grey when not */
export function CrudChip({ short, label, tone, on, onPress, disabled, size = "lg" }: CrudChipProps) {
  const { c } = useTheme();
  const t = toneColors(c, tone);
  const big = size === "lg";
  const body = (
    <Text style={{ color: on ? t.fg : c.textFaint, fontSize: big ? 14 : 10.5, fontWeight: "800", fontFamily: "monospace" }}>{short}</Text>
  );
  const style = {
    width: big ? 44 : 22,
    height: big ? 40 : 22,
    borderRadius: big ? radius.sm + 2 : 5,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    backgroundColor: on ? t.bg : c.surfaceAlt,
    borderWidth: big ? 1.5 : 0,
    borderColor: on ? t.solid : c.border,
  };
  if (!onPress) {
    return (
      <View accessibilityLabel={`${label}: ${on ? "granted" : "not granted"}`} style={style}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: on, disabled: !!disabled }}
      hitSlop={2}
      style={({ pressed }) => [style, { opacity: disabled ? 0.5 : pressed ? 0.75 : 1 }]}
    >
      {body}
    </Pressable>
  );
}
