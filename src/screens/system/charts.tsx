import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import Svg, { Circle, Line, Path, Polyline } from "react-native-svg";

import { formatNumber } from "@/lib/format";
import { percentOf } from "@/screens/system/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { T } from "@/ui";

/**
 * The charts of the System Health and Visitor Stats pages. The website draws them with recharts and shows the
 * exact number in a hover tooltip; here a tap on a bar or a day shows the same number in the line under the chart.
 */

export interface HourDatum {
  hour: number;
  /** "14:00" */
  label: string;
  count: number;
}

/** The busiest hour, or null when nothing was counted (the website's "Peak" pill) */
export function peakHourOf(data: HourDatum[]): HourDatum | null {
  let peak: HourDatum | null = null;
  for (const item of data) {
    if (item.count > 0 && (!peak || item.count > peak.count)) peak = item;
  }
  return peak;
}

interface HourBarsProps {
  data: HourDatum[];
  /** "23 requests" / "23 visits" */
  describe: (count: number) => string;
  height?: number;
}

/** One bar per hour of the day, the busiest hour in the strong colour */
export function HourBars({ data, describe, height = 150 }: HourBarsProps) {
  const { c } = useTheme();
  const [picked, setPicked] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.count));
  const peak = peakHourOf(data);
  const shown = picked !== null ? data.find((d) => d.hour === picked) : undefined;
  // An axis label every six hours, as on the website
  const ticks = data.filter((_, index) => index % 6 === 0);

  return (
    <View style={{ gap: 6 }}>
      <View style={{ height, flexDirection: "row", alignItems: "flex-end", gap: 2, borderBottomWidth: 1, borderBottomColor: c.border }}>
        {data.map((d) => {
          const isPeak = !!peak && d.hour === peak.hour;
          const isPicked = d.hour === picked;
          return (
            <Pressable
              key={d.hour}
              onPress={() => setPicked(isPicked ? null : d.hour)}
              accessibilityRole="button"
              accessibilityLabel={`${d.label}, ${describe(d.count)}`}
              style={{ flex: 1, height: "100%", justifyContent: "flex-end", backgroundColor: isPicked ? c.surfaceAlt : "transparent" }}
            >
              <View
                style={{
                  height: Math.max(d.count > 0 ? 3 : 0, (d.count / max) * (height - 6)),
                  backgroundColor: c.violet,
                  opacity: isPeak || isPicked ? 1 : 0.4,
                  borderTopLeftRadius: 4,
                  borderTopRightRadius: 4,
                }}
              />
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: "row" }}>
        {ticks.map((d) => (
          <View key={d.hour} style={{ flex: 1 }}>
            <T variant="caption" color="faint">
              {d.label}
            </T>
          </View>
        ))}
      </View>
      <T variant="small" color={shown ? "text" : "faint"} weight={shown ? "700" : undefined}>
        {shown ? `${shown.label} · ${describe(shown.count)}` : "Tap a bar to see its count."}
      </T>
    </View>
  );
}

export interface TrendDatum {
  /** "05 Nov" */
  label: string;
  value: number;
}

/** A filled line chart for a month of daily counts, with the first, middle and last day on the axis */
export function TrendChart({ data, describe, height = 180 }: { data: TrendDatum[]; describe: (value: number) => string; height?: number }) {
  const { c } = useTheme();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);

  const max = Math.max(1, ...data.map((d) => d.value));
  const padX = 6;
  const padY = 10;

  const points = useMemo(() => {
    const innerW = Math.max(1, width - padX * 2);
    const innerH = height - padY * 2;
    return data.map((d, i) => ({
      x: padX + (data.length <= 1 ? innerW / 2 : (i / (data.length - 1)) * innerW),
      y: padY + innerH - (d.value / max) * innerH,
    }));
  }, [data, width, height, max]);

  const line = points.map((p) => `${p.x},${p.y}`).join(" ");
  const area = points.length ? `M ${points[0].x} ${height - padY} L ${points.map((p) => `${p.x} ${p.y}`).join(" L ")} L ${points[points.length - 1].x} ${height - padY} Z` : "";
  const active = picked !== null && picked < data.length ? picked : null;
  const middle = Math.floor((data.length - 1) / 2);

  return (
    <View style={{ gap: 6 }}>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height }}>
        {width > 0 ? (
          <Svg width={width} height={height}>
            {[0, 0.5, 1].map((f) => (
              <Line key={f} x1={padX} x2={width - padX} y1={padY + (height - padY * 2) * f} y2={padY + (height - padY * 2) * f} stroke={c.border} strokeWidth={1} />
            ))}
            {area ? <Path d={area} fill={c.primary} opacity={0.14} /> : null}
            <Polyline points={line} fill="none" stroke={c.primary} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
            {active !== null ? (
              <>
                <Line x1={points[active].x} x2={points[active].x} y1={padY} y2={height - padY} stroke={c.borderStrong} strokeWidth={1} />
                <Circle cx={points[active].x} cy={points[active].y} r={5} fill={c.primary} />
              </>
            ) : null}
          </Svg>
        ) : null}
        {/* One invisible column per day takes the taps */}
        <View style={{ position: "absolute", top: 0, bottom: 0, left: padX, right: padX, flexDirection: "row" }}>
          {data.map((d, i) => (
            <Pressable key={`${d.label}-${i}`} onPress={() => setPicked(i === picked ? null : i)} accessibilityRole="button" accessibilityLabel={`${d.label}, ${describe(d.value)}`} style={{ flex: 1 }} />
          ))}
        </View>
        <T variant="caption" color="faint" style={{ position: "absolute", top: 0, right: padX }}>
          {formatNumber(max)}
        </T>
      </View>
      {data.length > 0 ? (
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <T variant="caption" color="faint">
            {data[0].label}
          </T>
          {data.length > 2 ? (
            <T variant="caption" color="faint">
              {data[middle].label}
            </T>
          ) : null}
          {data.length > 1 ? (
            <T variant="caption" color="faint">
              {data[data.length - 1].label}
            </T>
          ) : null}
        </View>
      ) : null}
      <T variant="small" color={active !== null ? "text" : "faint"} weight={active !== null ? "700" : undefined}>
        {active !== null ? `${data[active].label} · ${describe(data[active].value)}` : "Tap the chart to see a day's count."}
      </T>
    </View>
  );
}

/** "Label ▇▇▇▇░░ 1,204 62%": one line of a breakdown, the value's share of the total drawn as a bar */
export function ShareRow({ label, value, total, color, dot }: { label: string; value: number; total: number; color: string; dot?: boolean }) {
  const { c } = useTheme();
  const pct = percentOf(value, total);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 }}>
      {dot ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} /> : null}
      <T variant="smallStrong" color="muted" numberOfLines={1} style={{ width: dot ? 78 : 64 }}>
        {label}
      </T>
      <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: c.surfaceAlt, overflow: "hidden" }}>
        <View style={{ width: `${Math.min(100, pct)}%`, height: "100%", borderRadius: 4, backgroundColor: color }} />
      </View>
      <T variant="bodyStrong" style={{ minWidth: 52, textAlign: "right" }}>
        {formatNumber(value)}
      </T>
      <T variant="caption" color="faint" style={{ width: 34, textAlign: "right" }}>
        {pct}%
      </T>
    </View>
  );
}
