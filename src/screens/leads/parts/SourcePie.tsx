import React, { useMemo } from "react";
import { Pressable, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { formatNumber } from "@/lib/format";
import { LEAD_SOURCES, LEAD_SOURCE_META, type LeadSource } from "@/screens/leads/lib/lead-config";
import { slicePath, sliceStarts } from "@/screens/leads/lib/pie-geometry";
import { useTheme } from "@/theme/ThemeContext";
import { radius, type Palette } from "@/theme/palette";
import { Card, Icon, Row, Skeleton, T } from "@/ui";

interface SourcePieProps {
  /** Leads per source under the filters on screen (the source filter itself left out), as the list API returns them */
  counts: Record<string, number>;
  /** True until the first answer has arrived */
  loading: boolean;
  /** The source the list is filtered to, or null for every source */
  active: LeadSource | null;
  onSelect: (source: LeadSource | null) => void;
}

/**
 * One colour per source. As on the website, "Website" is drawn orange rather than its violet badge colour,
 * because violet cannot be told from Facebook's blue with red-green colour blindness; "Other" is a neutral.
 * WhatsApp and Website sit close for protan readers (checked with the palette validator), which is why every
 * slice is also named and counted in the list beside the pie, and slices are parted by a surface-coloured gap.
 */
const sourceColor = (c: Palette, source: LeadSource) => ({ facebook: c.primary, whatsapp: c.success, website: c.warning, other: c.textMuted })[source];

const SIZE = 132;
const RADIUS = SIZE / 2;

const leadsText = (count: number) => `${formatNumber(count)} ${count === 1 ? "lead" : "leads"}`;

/** Where the leads come from: a pie of leads per source with a list naming every slice. Tap a source to show only its leads. */
export function SourcePie({ counts, loading, active, onSelect }: SourcePieProps) {
  const { c } = useTheme();

  const rows = useMemo(() => LEAD_SOURCES.map((source) => ({ source, label: LEAD_SOURCE_META[source].label, emoji: LEAD_SOURCE_META[source].emoji, count: counts[source] ?? 0 })), [counts]);
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const share = (count: number) => (total > 0 ? Math.round((count / total) * 100) : 0);
  // Sources with no leads have no slice, but keep their line in the list
  const slices = rows.filter((row) => row.count > 0);
  const starts = sliceStarts(slices.map((slice) => slice.count));
  const toggle = (source: LeadSource) => onSelect(active === source ? null : source);

  return (
    <Card>
      <Row justify="space-between">
        <Row gap={6}>
          <Icon name="pie-chart" size={15} color={c.primary} />
          <T variant="label" color="muted">
            Leads by source
          </T>
        </Row>
        {!loading ? (
          <T variant="smallStrong" color="muted">
            {leadsText(total)}
          </T>
        ) : null}
      </Row>

      {loading ? (
        <Row gap={16} style={{ marginTop: 12 }}>
          <Skeleton width={SIZE} height={SIZE} rounded={SIZE / 2} />
          <View style={{ flex: 1, gap: 10 }}>
            {LEAD_SOURCES.map((source) => (
              <Skeleton key={source} height={26} />
            ))}
          </View>
        </Row>
      ) : (
        <View style={{ marginTop: 12, alignItems: "center", gap: 14 }}>
          {total === 0 ? (
            <View style={{ width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 2, borderStyle: "dashed", borderColor: c.borderStrong, alignItems: "center", justifyContent: "center", padding: 12 }}>
              <T variant="caption" color="faint" center>
                No leads for these filters
              </T>
            </View>
          ) : (
            <View accessible accessibilityRole="image" accessibilityLabel={`Leads per source. ${rows.map((row) => `${row.label}: ${leadsText(row.count)} (${share(row.count)}%)`).join(". ")}.`}>
              <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
                {slices.map((slice, index) => {
                  const dimmed = active !== null && active !== slice.source;
                  const shared = { fill: sourceColor(c, slice.source), stroke: c.surface, strokeWidth: 2, opacity: dimmed ? 0.35 : 1, onPress: () => toggle(slice.source) };
                  return slices.length === 1 ? (
                    <Circle key={slice.source} cx={RADIUS} cy={RADIUS} r={RADIUS - 1} {...shared} />
                  ) : (
                    <Path key={slice.source} d={slicePath(starts[index], starts[index] + slice.count / total, RADIUS)} strokeLinejoin="round" {...shared} />
                  );
                })}
              </Svg>
            </View>
          )}

          <View style={{ alignSelf: "stretch", gap: 4 }}>
            {rows.map((row) => {
              const on = active === row.source;
              return (
                <Pressable
                  key={row.source}
                  onPress={() => toggle(row.source)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={on ? "Show every source" : `Show only ${row.label} leads`}
                  android_ripple={{ color: c.border }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 10,
                    minHeight: 42,
                    paddingHorizontal: 10,
                    borderRadius: radius.md,
                    borderWidth: 1,
                    borderColor: on ? c.primary : "transparent",
                    backgroundColor: on ? c.primarySoft : "transparent",
                    opacity: row.count === 0 ? 0.6 : 1,
                  }}
                >
                  <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: sourceColor(c, row.source) }} />
                  <T variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                    {row.emoji} {row.label}
                  </T>
                  <T variant="bodyStrong">{formatNumber(row.count)}</T>
                  <T variant="caption" color="muted" style={{ width: 34, textAlign: "right" }}>
                    {share(row.count)}%
                  </T>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    </Card>
  );
}
