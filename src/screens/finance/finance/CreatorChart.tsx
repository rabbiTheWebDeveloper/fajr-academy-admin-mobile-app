import React, { useMemo } from "react";
import { Pressable, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { useTheme } from "@/theme/ThemeContext";
import { Avatar, Skeleton, T } from "@/ui";
import { formatTaka, roleLabel, type CountAmount, type CreatorRow } from "@/screens/finance/lib/finance-shared";
import { formatCount } from "@/screens/finance/lib/plain-format";

/** How many users get a slice of their own; the rest share "Others" */
const MAX_SLICES = 4;

/**
 * Slice colours, the website's validated four-hue chart palette (blue-600, orange-500, emerald-500, pink-400 and
 * their dark-mode steps). Neighbours are separated by a gap in the card colour and every slice is named, counted
 * and given its share in the list beside the pie, so the colours are never the only way to tell users apart.
 */
const SLICE_COLORS = {
  light: ["#2563eb", "#f97316", "#10b981", "#f472b6"],
  dark: ["#3b82f6", "#ea580c", "#059669", "#ec4899"],
};
/** "Others": slate-700 / slate-300, a dark neutral that stays apart from all four hues */
const OTHERS_COLOR = { light: "#334155", dark: "#cbd5e1" };

interface Slice {
  key: string;
  label: string;
  count: number;
  amount: number;
  color: string;
  row: CreatorRow | null;
}

const SIZE = 150;
const RADIUS = SIZE / 2;

const plural = (count: number) => `${formatCount(count)} ${count === 1 ? "payment" : "payments"}`;

/** The SVG path of a pie slice from `from` to `to` (fractions of the circle, clockwise from 12 o'clock) */
function slicePath(from: number, to: number, radius: number): string {
  const point = (fraction: number) => {
    const angle = fraction * 2 * Math.PI - Math.PI / 2;
    return `${(radius + radius * Math.cos(angle)).toFixed(2)} ${(radius + radius * Math.sin(angle)).toFixed(2)}`;
  };
  return `M ${radius} ${radius} L ${point(from)} A ${radius} ${radius} 0 ${to - from > 0.5 ? 1 : 0} 1 ${point(to)} Z`;
}

interface Props {
  rows: CreatorRow[];
  /** Payments nobody is recorded for; they are left out of the pie and mentioned under it */
  withoutCreator: CountAmount;
  loading: boolean;
  /** The user the list is filtered to, "" for everyone */
  selected: string;
  onSelect: (row: CreatorRow | null) => void;
}

/**
 * Who recorded the payments: a pie of the payment count per office user, with a list under it that names every
 * slice (photo, role, count, amount, share). Tap a user to show only their payments in the list.
 */
export default function CreatorChart({ rows, withoutCreator, loading, selected, onSelect }: Props) {
  const { c, isDark } = useTheme();

  const slices = useMemo(() => {
    const palette = isDark ? SLICE_COLORS.dark : SLICE_COLORS.light;
    const others = isDark ? OTHERS_COLOR.dark : OTHERS_COLOR.light;
    const shown = rows.slice(0, MAX_SLICES);
    // A colour belongs to the user, not to their rank: the users on show take the colours in user-ID order
    const colorOf = new Map([...shown].sort((a, b) => a.userId.localeCompare(b.userId)).map((row, index) => [row.userId, palette[index]]));
    const rest = rows.slice(MAX_SLICES);
    const list: Slice[] = shown.map((row) => ({ key: row.userId, label: row.name, count: row.count, amount: row.amount, color: colorOf.get(row.userId) ?? others, row }));
    if (rest.length > 0) {
      list.push({
        key: "others",
        label: `${rest.length} other ${rest.length === 1 ? "user" : "users"}`,
        count: rest.reduce((sum, row) => sum + row.count, 0),
        amount: rest.reduce((sum, row) => sum + row.amount, 0),
        color: others,
        row: null,
      });
    }
    return { list, restCount: rest.length };
  }, [rows, isDark]);

  const total = slices.list.reduce((sum, slice) => sum + slice.count, 0);
  const share = (slice: Slice) => (total > 0 ? Math.round((slice.count / total) * 100) : 0);
  const pick = (slice: Slice) => {
    if (slice.row) onSelect(selected === slice.key ? null : slice.row);
  };

  let running = 0;
  const starts = slices.list.map((slice) => {
    const start = total > 0 ? running / total : 0;
    running += slice.count;
    return start;
  });

  return (
    <View style={{ gap: 10 }}>
      <T variant="label" color="muted">
        Recorded by
      </T>

      {loading ? (
        <View style={{ flexDirection: "row", gap: 16, alignItems: "center" }} accessibilityLabel="Loading">
          <Skeleton width={120} height={120} rounded={60} />
          <View style={{ flex: 1, gap: 10 }}>
            <Skeleton height={28} />
            <Skeleton height={28} />
            <Skeleton height={28} />
          </View>
        </View>
      ) : slices.list.length === 0 ? (
        <T variant="small" color="muted">
          No payment here has a recorded user yet. New payments recorded from this page will appear in this chart.
        </T>
      ) : (
        <>
          <View style={{ alignItems: "center" }} accessibilityRole="image" accessibilityLabel={`Payments recorded per user. ${slices.list.map((s) => `${s.label}: ${plural(s.count)} (${share(s)}%), ${formatTaka(s.amount)}`).join(". ")}.`}>
            <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
              {slices.list.map((slice, index) => {
                const dimmed = !!selected && selected !== slice.key;
                const common = { fill: slice.color, stroke: c.surface, strokeWidth: 2, opacity: dimmed ? 0.35 : 1, onPress: slice.row ? () => pick(slice) : undefined };
                return slices.list.length === 1 ? (
                  <Circle key={slice.key} cx={RADIUS} cy={RADIUS} r={RADIUS - 1} {...common} />
                ) : (
                  <Path key={slice.key} d={slicePath(starts[index], starts[index] + slice.count / total, RADIUS)} strokeLinejoin="round" {...common} />
                );
              })}
            </Svg>
          </View>

          <View style={{ gap: 4 }}>
            {slices.list.map((slice) => {
              const active = selected === slice.key;
              const body = (
                <>
                  <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: slice.color }} />
                  {slice.row ? (
                    <Avatar uri={slice.row.avatar} name={slice.row.name} size={30} />
                  ) : (
                    <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: c.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
                      <T variant="caption" color="muted" weight="800">
                        +{slices.restCount}
                      </T>
                    </View>
                  )}
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T variant="smallStrong" numberOfLines={1}>
                      {slice.label}
                    </T>
                    <T variant="caption" color="muted" numberOfLines={1}>
                      {[slice.row && roleLabel(slice.row.role), formatTaka(slice.amount)].filter(Boolean).join(" · ")}
                    </T>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <T variant="smallStrong">{formatCount(slice.count)}</T>
                    <T variant="caption" color="muted">
                      {share(slice)}%
                    </T>
                  </View>
                </>
              );
              const rowStyle = {
                flexDirection: "row" as const,
                alignItems: "center" as const,
                gap: 10,
                minHeight: 44,
                paddingHorizontal: 8,
                paddingVertical: 6,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: active ? c.primary : "transparent",
                backgroundColor: active ? c.primarySoft : "transparent",
              };
              return slice.row ? (
                <Pressable
                  key={slice.key}
                  onPress={() => pick(slice)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={active ? "Show payments from everyone" : `Show only payments recorded by ${slice.label}`}
                  android_ripple={{ color: c.border }}
                  style={rowStyle}
                >
                  {body}
                </Pressable>
              ) : (
                <View key={slice.key} style={rowStyle}>
                  {body}
                </View>
              );
            })}
          </View>
        </>
      )}

      {!loading && withoutCreator.count > 0 ? (
        <T variant="caption" color="muted">
          Not in the chart: {plural(withoutCreator.count)} ({formatTaka(withoutCreator.amount)}) with no recorded user. These are online payments, payments students sent in themselves, and records from before this was tracked.
        </T>
      ) : null}
    </View>
  );
}
