import React, { useState } from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Line, Path, Polyline } from "react-native-svg";

import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { IconButton, Row, T, type TProps } from "@/ui";

/**
 * The dashboard's charts. The kit's charts have no value axis and cannot be tapped; the website's charts
 * have both (an axis, and a tooltip on hover), so these add an axis and "tap a bar to read it".
 */

/** Room on the left for the axis numbers */
const GUTTER = 36;
/** Space above the tallest bar so the top grid line is not glued to the card edge */
const TOP_PAD = 10;

/** A round number at or above `max`, with the three axis marks (0, half, top). Half is always a whole number for counts. */
export function niceScale(max: number): { top: number; ticks: number[] } {
  if (!(max > 0)) return { top: 2, ticks: [0, 1, 2] };
  const magnitude = Math.pow(10, Math.floor(Math.log10(max)));
  const lead = max / magnitude;
  const step = lead <= 1 ? 1 : lead <= 2 ? 2 : lead <= 4 ? 4 : lead <= 6 ? 6 : lead <= 8 ? 8 : 10;
  const top = Math.max(2, step * magnitude);
  return { top, ticks: [0, top / 2, top] };
}

/** 12500 -> "12.5k", 1200000 -> "1.2M": short enough for an axis */
export function compactNumber(value: number): string {
  const trim = (n: number) => n.toFixed(1).replace(/\.0$/, "");
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${trim(value / 1_000_000)}M`;
  if (abs >= 1_000) return `${trim(value / 1_000)}k`;
  return trim(value);
}

function yOf(value: number, top: number, height: number): number {
  return height - (value / top) * (height - TOP_PAD);
}

function YAxis({ ticks, top, height, format }: { ticks: number[]; top: number; height: number; format: (value: number) => string }) {
  return (
    <View style={{ width: GUTTER, height }}>
      {ticks.map((tick) => (
        <T key={tick} variant="caption" color="faint" numberOfLines={1} style={{ position: "absolute", right: 6, top: yOf(tick, top, height) - 8, fontSize: 9.5 }}>
          {format(tick)}
        </T>
      ))}
    </View>
  );
}

function XLabels({ labels, every, gap }: { labels: string[]; every: number; gap: number }) {
  return (
    <View style={{ flexDirection: "row", marginLeft: GUTTER, marginTop: 6, gap, minHeight: 14 }}>
      {labels.map((label, index) => (
        <View key={`${label}-${index}`} style={{ flex: 1, alignItems: "center" }}>
          {/* A fixed width wider than a thin bar, so "16" is not clipped under a 31-day chart */}
          {index % every === 0 ? (
            <T variant="caption" color="faint" numberOfLines={1} style={{ width: 30, textAlign: "center", fontSize: 9.5 }}>
              {label}
            </T>
          ) : null}
        </View>
      ))}
    </View>
  );
}

/* ───────────────────────── Bars ───────────────────────── */

export interface BarDatum {
  label: string;
  value: number;
  /** The second bar of a pair (only drawn when the chart is given `color2`) */
  value2?: number;
}

interface BarsChartProps {
  data: BarDatum[];
  height?: number;
  color: string;
  /** Giving a second colour turns each slot into a pair of bars */
  color2?: string;
  /** Index of the bar being read, or null */
  selected: number | null;
  onSelect: (index: number | null) => void;
  formatTick?: (value: number) => string;
  /** Show only every Nth label under the bars */
  labelEvery?: number;
  /** What a screen reader says for a bar */
  describe?: (datum: BarDatum) => string;
}

/** Vertical bars with a value axis. Tapping a bar selects it; the card shows its numbers underneath. */
export function BarsChart({ data, height = 160, color, color2, selected, onSelect, formatTick = compactNumber, labelEvery = 1, describe }: BarsChartProps) {
  const { c } = useTheme();
  const paired = color2 !== undefined;
  const max = Math.max(0, ...data.map((d) => Math.max(d.value, paired ? (d.value2 ?? 0) : 0)));
  const { top, ticks } = niceScale(max);
  const gap = data.length > 14 ? 2 : 6;
  const barHeight = (value: number) => (value > 0 ? Math.max(2, (value / top) * (height - TOP_PAD)) : 0);

  return (
    <View>
      <View style={{ flexDirection: "row" }}>
        <YAxis ticks={ticks} top={top} height={height} format={formatTick} />
        <View style={{ flex: 1, height }}>
          {ticks.map((tick) => (
            <View key={tick} style={{ position: "absolute", left: 0, right: 0, top: yOf(tick, top, height) - 1, height: 1, backgroundColor: c.border }} />
          ))}
          <View style={{ flex: 1, flexDirection: "row", gap }}>
            {data.map((d, index) => {
              const active = selected === index;
              const dimmed = selected !== null && !active;
              return (
                <Pressable
                  key={`${d.label}-${index}`}
                  onPress={() => onSelect(active ? null : index)}
                  accessibilityRole="button"
                  accessibilityLabel={describe ? describe(d) : `${d.label}: ${d.value}`}
                  accessibilityState={{ selected: active }}
                  style={{ flex: 1, flexDirection: "row", alignItems: "flex-end", justifyContent: "center", gap: 2, borderTopLeftRadius: 6, borderTopRightRadius: 6, backgroundColor: active ? c.surfaceAlt : "transparent" }}
                >
                  <View style={{ flex: 1, maxWidth: paired ? 14 : 30, height: barHeight(d.value), backgroundColor: color, opacity: dimmed ? 0.45 : 1, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />
                  {paired ? <View style={{ flex: 1, maxWidth: 14, height: barHeight(d.value2 ?? 0), backgroundColor: color2, opacity: dimmed ? 0.45 : 1, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
      <XLabels labels={data.map((d) => d.label)} every={labelEvery} gap={gap} />
    </View>
  );
}

/* ───────────────────────── Area (trend) ───────────────────────── */

interface AreaChartProps {
  data: { label: string; value: number }[];
  height?: number;
  color: string;
  formatTick?: (value: number) => string;
  labelEvery?: number;
}

/** A line with the area under it filled, over a value axis */
export function AreaChart({ data, height = 150, color, formatTick = compactNumber, labelEvery = 1 }: AreaChartProps) {
  const { c } = useTheme();
  const [width, setWidth] = useState(0);
  const max = Math.max(0, ...data.map((d) => d.value));
  const { top, ticks } = niceScale(max);
  // Points sit over the middle of their label, like bars do
  const points = width > 0 ? data.map((d, index) => ({ x: ((index + 0.5) / data.length) * width, y: yOf(d.value, top, height) })) : [];
  const line = points.map((p) => `${p.x},${p.y}`).join(" ");
  const area = points.length > 1 ? `M ${points[0].x} ${height} L ${points.map((p) => `${p.x} ${p.y}`).join(" L ")} L ${points[points.length - 1].x} ${height} Z` : "";
  // A little room under the zero line so a flat line at 0 is not cut in half
  const svgHeight = height + 3;

  return (
    <View>
      <View style={{ flexDirection: "row" }}>
        <YAxis ticks={ticks} top={top} height={height} format={formatTick} />
        <View style={{ flex: 1, height: svgHeight }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
          {width > 0 ? (
            <Svg width={width} height={svgHeight}>
              {ticks.map((tick) => (
                <Line key={tick} x1={0} x2={width} y1={yOf(tick, top, height)} y2={yOf(tick, top, height)} stroke={c.border} strokeWidth={1} />
              ))}
              {area ? <Path d={area} fill={color} opacity={0.14} /> : null}
              {points.length > 1 ? <Polyline points={line} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" /> : null}
              {points.length <= 16 ? points.map((p, index) => <Circle key={index} cx={p.x} cy={p.y} r={3} fill={c.surface} stroke={color} strokeWidth={2} />) : null}
            </Svg>
          ) : null}
        </View>
      </View>
      <XLabels labels={data.map((d) => d.label)} every={labelEvery} gap={0} />
    </View>
  );
}

/* ───────────────────────── Donut ───────────────────────── */

interface DonutProps {
  /** A slice with value 0 is not drawn but keeps its place, so indexes match the list beside the chart */
  slices: { value: number; color: string }[];
  size?: number;
  strokeWidth?: number;
  /** Index of the slice to bring forward (the others fade), or null */
  selected: number | null;
  /** What sits in the hole */
  children?: React.ReactNode;
}

export function Donut({ slices, size = 190, strokeWidth = 28, selected, children }: DonutProps) {
  const { c } = useTheme();
  // The selected slice is drawn a little thicker, so the ring leaves room for that
  const bump = 6;
  const r = (size - strokeWidth - bump) / 2;
  const circumference = 2 * Math.PI * r;
  const total = slices.reduce((sum, slice) => sum + Math.max(0, slice.value), 0);
  const drawnCount = slices.filter((slice) => slice.value > 0).length;
  const gap = drawnCount > 1 ? 3 : 0;
  let offset = 0;

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.surfaceAlt} strokeWidth={strokeWidth} fill="none" />
        {total > 0
          ? slices.map((slice, index) => {
              const length = (Math.max(0, slice.value) / total) * circumference;
              const start = offset;
              offset += length;
              if (length <= 0) return null;
              const drawn = Math.max(0.5, length - gap);
              const active = selected === index;
              return (
                <Circle
                  key={index}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  stroke={slice.color}
                  strokeWidth={active ? strokeWidth + bump : strokeWidth}
                  fill="none"
                  strokeDasharray={`${drawn} ${circumference - drawn}`}
                  strokeDashoffset={-start}
                  opacity={selected === null || active ? 1 : 0.3}
                />
              );
            })
          : null}
      </Svg>
      {children}
    </View>
  );
}

/* ───────────────────────── Small pieces ───────────────────────── */

interface StackedBarProps {
  segments: { key: string; value: number; color: string }[];
  /** What a full bar stands for; defaults to the sum of the segments */
  total?: number;
  height?: number;
  trackColor?: string;
  style?: StyleProp<ViewStyle>;
}

/** One bar split into coloured parts (paid / unpaid, or the stages of the task pipeline) */
export function StackedBar({ segments, total, height = 10, trackColor, style }: StackedBarProps) {
  const { c } = useTheme();
  const sum = segments.reduce((acc, segment) => acc + Math.max(0, segment.value), 0);
  const whole = Math.max(total ?? sum, sum);
  return (
    <View style={[{ height, borderRadius: height / 2, backgroundColor: trackColor ?? c.surfaceAlt, overflow: "hidden", flexDirection: "row" }, style]}>
      {whole > 0 ? segments.map((segment) => (segment.value > 0 ? <View key={segment.key} style={{ flex: segment.value, backgroundColor: segment.color }} /> : null)) : null}
      {whole > sum ? <View style={{ flex: whole - sum }} /> : null}
    </View>
  );
}

export function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <Row gap={6}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
      <T variant="caption" color="muted">
        {label}
      </T>
    </Row>
  );
}

export interface DetailLine {
  label: string;
  value: string;
  color?: TProps["color"];
  strong?: boolean;
}

/**
 * The numbers of the bar that was tapped: the app's version of the website's hover tooltip.
 * The arrows step to the next bar, which is easier than hitting a thin bar in a 31-day chart.
 */
export function ChartDetail({ title, lines, onPrev, onNext }: { title: string; lines: DetailLine[]; onPrev?: () => void; onNext?: () => void }) {
  const { c } = useTheme();
  return (
    <View style={{ borderRadius: radius.md, backgroundColor: c.surfaceAlt, paddingHorizontal: 6, paddingTop: 2, paddingBottom: 10 }}>
      <Row justify="space-between">
        <IconButton icon="chevron-left" onPress={onPrev} disabled={!onPrev} accessibilityLabel="Previous day" />
        <T variant="smallStrong" numberOfLines={1} style={{ flex: 1 }} center>
          {title}
        </T>
        <IconButton icon="chevron-right" onPress={onNext} disabled={!onNext} accessibilityLabel="Next day" />
      </Row>
      <View style={{ paddingHorizontal: 8, gap: 4 }}>
        {lines.map((line) => (
          <Row key={line.label} justify="space-between" gap={12}>
            <T variant="small" color="muted">
              {line.label}
            </T>
            <T variant={line.strong ? "smallStrong" : "small"} color={line.color}>
              {line.value}
            </T>
          </Row>
        ))}
      </View>
    </View>
  );
}
