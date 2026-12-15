import React, { useMemo, useState } from "react";
import { Pressable, View, type GestureResponderEvent } from "react-native";
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from "react-native-svg";

import { bucketLabel, formatBDT, formatBDTCompact, type Granularity, type SeriesPoint } from "@/screens/accounts/lib/shared";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Card, Icon, IconButton, Row, Skeleton, T } from "@/ui";

/**
 * Mirrors the website's charts.tsx. The web charts show figures on hover; on a phone a tap on a bar or point shows
 * them above the chart instead. Series colours are the app's blue (cash in), amber (cash out) and emerald (balance).
 */

export function useChartColors() {
  const { c } = useTheme();
  return useMemo(() => ({ cashIn: c.primary, cashOut: c.warning, balance: c.success, grid: c.border, tick: c.textFaint, highlight: c.primarySoft }), [c]);
}

// ── Card ──

export interface TableView {
  columns: string[];
  rows: (string | number)[][];
}

export interface LegendItem {
  label: string;
  color: string;
}

/** Chart card with a legend and a Chart / Table switch, so every value is readable without tapping. */
export function ChartCard({
  title,
  subtitle,
  legend,
  table,
  ready,
  refreshing,
  emptyText,
  children,
}: {
  title: string;
  subtitle?: string;
  legend?: LegendItem[];
  table: TableView;
  ready: boolean;
  refreshing: boolean;
  /** Shown instead of the chart when there is nothing to plot. */
  emptyText?: string | null;
  children: React.ReactNode;
}) {
  const { c } = useTheme();
  const [view, setView] = useState<"chart" | "table">("chart");

  return (
    <Card style={{ gap: 12 }}>
      <Row align="flex-start" justify="space-between" gap={10}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="title">{title}</T>
          {subtitle ? (
            <T variant="small" color="muted">
              {subtitle}
            </T>
          ) : null}
        </View>
        <Row gap={2} style={{ backgroundColor: c.surfaceAlt, borderRadius: radius.md, padding: 2 }}>
          <IconButton icon="bar-chart-2" size={36} accessibilityLabel="Show chart" color={view === "chart" ? c.text : c.textFaint} background={view === "chart" ? c.surface : undefined} onPress={() => setView("chart")} />
          <IconButton icon="list" size={36} accessibilityLabel="Show table" color={view === "table" ? c.text : c.textFaint} background={view === "table" ? c.surface : undefined} onPress={() => setView("table")} />
        </Row>
      </Row>

      {legend && legend.length > 1 && view === "chart" ? (
        <Row gap={14} wrap>
          {legend.map((l) => (
            <Row key={l.label} gap={6}>
              <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: l.color }} />
              <T variant="small" color="muted">
                {l.label}
              </T>
            </Row>
          ))}
        </Row>
      ) : null}

      <View style={{ opacity: refreshing ? 0.6 : 1 }}>
        {!ready ? (
          <Skeleton height={220} rounded={12} />
        ) : view === "table" ? (
          <DataTable table={table} />
        ) : emptyText ? (
          <View style={{ alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 36 }}>
            <Icon name="inbox" size={26} color={c.textFaint} />
            <T variant="small" color="muted" center style={{ maxWidth: 280 }}>
              {emptyText}
            </T>
          </View>
        ) : (
          children
        )}
      </View>
    </Card>
  );
}

function DataTable({ table }: { table: TableView }) {
  const { c } = useTheme();
  const flexOf = (i: number) => (i === 0 ? 1.3 : 1);
  return (
    <View style={{ borderWidth: 1, borderColor: c.border, borderRadius: radius.md, overflow: "hidden" }}>
      <Row gap={8} style={{ backgroundColor: c.surfaceAlt, paddingHorizontal: 10, paddingVertical: 8 }}>
        {table.columns.map((col, i) => (
          <T key={col} variant="caption" color="muted" weight="700" numberOfLines={1} style={{ flex: flexOf(i), textAlign: i === 0 ? "left" : "right" }}>
            {col}
          </T>
        ))}
      </Row>
      {table.rows.length === 0 ? (
        <T variant="small" color="muted" center style={{ padding: 18 }}>
          No data in this period.
        </T>
      ) : (
        table.rows.map((row, r) => (
          <Row key={r} gap={8} align="flex-start" style={{ paddingHorizontal: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.border }}>
            {row.map((cell, i) => (
              <T key={i} variant={i === 0 ? "small" : "smallStrong"} style={{ flex: flexOf(i), textAlign: i === 0 ? "left" : "right" }}>
                {cell}
              </T>
            ))}
          </Row>
        ))
      )}
    </View>
  );
}

// ── Axis helpers ──

const HEIGHT = 210;
const AXIS_W = 48;
const PAD_TOP = 10;
const LABEL_H = 20;

/** Round tick values from min to max (about four steps) */
function niceTicks(min: number, max: number): number[] {
  const hiIn = max > min ? max : min + 100;
  const raw = (hiIn - min) / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  const f = raw / p;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(hiIn / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
  return ticks;
}

/** A line of figures for the tapped bucket, above the chart */
function Readout({ title, items, hint }: { title: string | null; items: { label: string; value: number; color: string }[]; hint: string }) {
  if (!title) {
    return (
      <T variant="caption" color="faint">
        {hint}
      </T>
    );
  }
  return (
    <View style={{ gap: 2 }}>
      <T variant="smallStrong" color="muted">
        {title}
      </T>
      <Row gap={12} wrap>
        {items.map((item) => (
          <Row key={item.label} gap={5}>
            <View style={{ width: 10, height: 3, borderRadius: 2, backgroundColor: item.color }} />
            <T variant="smallStrong">{formatBDT(item.value)}</T>
            <T variant="caption" color="muted">
              {item.label}
            </T>
          </Row>
        ))}
      </Row>
    </View>
  );
}

/** Which bucket a tap landed on */
function tapIndex(e: GestureResponderEvent, count: number, plotW: number, points: boolean): number | null {
  const x = e.nativeEvent.locationX - AXIS_W;
  if (x < -8 || count === 0) return null;
  const index = points ? Math.round((x / plotW) * Math.max(1, count - 1)) : Math.floor(x / (plotW / count));
  return Math.max(0, Math.min(count - 1, index));
}

// ── Charts ──

/** Cash in and cash out per bucket, side by side, on one money axis. */
export function CashFlowChart({ series, group }: { series: SeriesPoint[]; group: Granularity }) {
  const colors = useChartColors();
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const n = series.length;
  const plotW = Math.max(1, width - AXIS_W - 4);
  const plotH = HEIGHT - PAD_TOP - LABEL_H;
  const ticks = niceTicks(0, Math.max(0, ...series.flatMap((p) => [p.cashIn, p.cashOut])));
  const top = ticks[ticks.length - 1] || 1;
  const slot = plotW / Math.max(1, n);
  const barW = Math.max(1, Math.min(12, (slot * 0.78) / 2));
  const y = (v: number) => PAD_TOP + plotH - (v / top) * plotH;
  const labelEvery = Math.max(1, Math.ceil(n / 5));
  const sel = selected !== null && selected < n ? series[selected] : null;

  return (
    <View style={{ gap: 8 }}>
      <Readout
        title={sel ? bucketLabel(sel.key, group, true) : null}
        hint="Tap a bar to see its figures."
        items={
          sel
            ? [
                { label: "Cash in", value: sel.cashIn, color: colors.cashIn },
                { label: "Cash out", value: sel.cashOut, color: colors.cashOut },
                { label: "Net", value: sel.net, color: colors.tick },
              ]
            : []
        }
      />
      <Pressable onPress={(e) => setSelected(tapIndex(e, n, plotW, false))} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: HEIGHT }} accessibilityLabel="Cash in and cash out chart. Tap a bar to see its figures">
        {width > 0 ? (
          <View pointerEvents="none">
            <Svg width={width} height={HEIGHT}>
              {ticks.map((t) => (
                <G key={t}>
                  <Line x1={AXIS_W} x2={width} y1={y(t)} y2={y(t)} stroke={colors.grid} strokeWidth={1} />
                  <SvgText x={AXIS_W - 6} y={y(t) + 3.5} fontSize={9.5} fill={colors.tick} textAnchor="end">
                    {formatBDTCompact(t)}
                  </SvgText>
                </G>
              ))}
              {selected !== null && selected < n ? <Rect x={AXIS_W + selected * slot} y={PAD_TOP} width={slot} height={plotH} fill={colors.highlight} /> : null}
              {series.map((p, i) => {
                const cx = AXIS_W + i * slot + slot / 2;
                const inH = p.cashIn > 0 ? Math.max(1, PAD_TOP + plotH - y(p.cashIn)) : 0;
                const outH = p.cashOut > 0 ? Math.max(1, PAD_TOP + plotH - y(p.cashOut)) : 0;
                return (
                  <G key={p.key}>
                    {inH ? <Rect x={cx - barW} y={PAD_TOP + plotH - inH} width={barW} height={inH} rx={Math.min(3, barW / 2)} fill={colors.cashIn} /> : null}
                    {outH ? <Rect x={cx} y={PAD_TOP + plotH - outH} width={barW} height={outH} rx={Math.min(3, barW / 2)} fill={colors.cashOut} /> : null}
                    {i % labelEvery === 0 ? (
                      <SvgText x={Math.min(width - 16, Math.max(AXIS_W + 14, cx))} y={HEIGHT - 5} fontSize={9.5} fill={colors.tick} textAnchor="middle">
                        {bucketLabel(p.key, group)}
                      </SvgText>
                    ) : null}
                  </G>
                );
              })}
              <Line x1={AXIS_W} x2={width} y1={PAD_TOP + plotH} y2={PAD_TOP + plotH} stroke={colors.tick} strokeWidth={1} opacity={0.5} />
            </Svg>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

/** Cash book balance at the end of each bucket. Zero stays on the axis so the area reads honestly. */
export function BalanceChart({ series, group }: { series: SeriesPoint[]; group: Granularity }) {
  const colors = useChartColors();
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const n = series.length;
  const plotW = Math.max(1, width - AXIS_W - 8);
  const plotH = HEIGHT - PAD_TOP - LABEL_H;
  const values = series.map((p) => p.balance).filter((v): v is number => v !== null);
  const ticks = niceTicks(Math.min(0, ...values), Math.max(0, ...values));
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];
  const y = (v: number) => PAD_TOP + plotH - ((v - lo) / (hi - lo || 1)) * plotH;
  const x = (i: number) => AXIS_W + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const labelEvery = Math.max(1, Math.ceil(n / 5));
  const sel = selected !== null && selected < n ? series[selected] : null;

  // Runs of buckets that have a balance; buckets before the books start leave a gap
  const runs = useMemo(() => {
    const out: { i: number; v: number }[][] = [];
    let run: { i: number; v: number }[] = [];
    series.forEach((p, i) => {
      if (p.balance === null) {
        if (run.length) out.push(run);
        run = [];
      } else run.push({ i, v: p.balance });
    });
    if (run.length) out.push(run);
    return out;
  }, [series]);

  return (
    <View style={{ gap: 8 }}>
      <Readout
        title={sel ? `End of ${bucketLabel(sel.key, group, true)}` : null}
        hint="Tap the chart to see a balance."
        items={sel && sel.balance !== null ? [{ label: "Balance", value: sel.balance, color: colors.balance }] : []}
      />
      <Pressable onPress={(e) => setSelected(tapIndex(e, n, plotW, true))} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: HEIGHT }} accessibilityLabel="Cash balance chart. Tap to see a balance">
        {width > 0 ? (
          <View pointerEvents="none">
            <Svg width={width} height={HEIGHT}>
              {ticks.map((t) => (
                <G key={t}>
                  <Line x1={AXIS_W} x2={width} y1={y(t)} y2={y(t)} stroke={colors.grid} strokeWidth={t === 0 && lo < 0 ? 1.5 : 1} />
                  <SvgText x={AXIS_W - 6} y={y(t) + 3.5} fontSize={9.5} fill={colors.tick} textAnchor="end">
                    {formatBDTCompact(t)}
                  </SvgText>
                </G>
              ))}
              {runs.map((run) => {
                if (run.length === 1) return <Circle key={`dot-${run[0].i}`} cx={x(run[0].i)} cy={y(run[0].v)} r={3} fill={colors.balance} />;
                const line = run.map((pt, k) => `${k === 0 ? "M" : "L"} ${x(pt.i)} ${y(pt.v)}`).join(" ");
                const base = PAD_TOP + plotH;
                const area = `${line} L ${x(run[run.length - 1].i)} ${base} L ${x(run[0].i)} ${base} Z`;
                return (
                  <G key={`run-${run[0].i}`}>
                    <Path d={area} fill={colors.balance} opacity={0.1} />
                    <Path d={line} fill="none" stroke={colors.balance} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                  </G>
                );
              })}
              {sel && selected !== null && sel.balance !== null ? (
                <G>
                  <Line x1={x(selected)} x2={x(selected)} y1={PAD_TOP} y2={PAD_TOP + plotH} stroke={colors.tick} strokeWidth={1} />
                  <Circle cx={x(selected)} cy={y(sel.balance)} r={4.5} fill={colors.balance} />
                </G>
              ) : null}
              {series.map((p, i) =>
                i % labelEvery === 0 ? (
                  <SvgText key={p.key} x={Math.min(width - 16, Math.max(AXIS_W + 14, x(i)))} y={HEIGHT - 5} fontSize={9.5} fill={colors.tick} textAnchor="middle">
                    {bucketLabel(p.key, group)}
                  </SvgText>
                ) : null
              )}
            </Svg>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

const MAX_BARS = 8;

/** Top items plus everything else folded into one "Others" bar, so long lists stay readable. */
export function foldOthers<T extends { name: string; amount: number; count: number }>(items: T[]): { name: string; amount: number; count: number }[] {
  if (items.length <= MAX_BARS) return items;
  const rest = items.slice(MAX_BARS - 1);
  return [
    ...items.slice(0, MAX_BARS - 1),
    { name: `Others (${rest.length})`, amount: rest.reduce((s, r) => s + r.amount, 0), count: rest.reduce((s, r) => s + r.count, 0) },
  ];
}

/** One series of named amounts, largest first, with the value at each bar and the exact figure under it. */
export function RankedBars({ items, color }: { items: { name: string; amount: number; count: number }[]; color: string }) {
  const { c } = useTheme();
  const max = Math.max(1, ...items.map((i) => i.amount));
  return (
    <View style={{ gap: 12 }}>
      {items.map((item) => (
        <View key={item.name} style={{ gap: 4 }}>
          <Row justify="space-between" gap={10}>
            <T variant="smallStrong" numberOfLines={1} style={{ flex: 1 }}>
              {item.name}
            </T>
            <T variant="smallStrong" color="muted">
              {formatBDTCompact(item.amount)}
            </T>
          </Row>
          <View style={{ height: 10, borderRadius: 5, backgroundColor: c.surfaceAlt, overflow: "hidden" }}>
            <View style={{ width: `${(Math.max(0, item.amount) / max) * 100}%`, height: "100%", borderRadius: 5, backgroundColor: color }} />
          </View>
          <T variant="caption" color="faint">
            {formatBDT(item.amount)} · {item.count.toLocaleString()} transaction{item.count === 1 ? "" : "s"}
          </T>
        </View>
      ))}
    </View>
  );
}
