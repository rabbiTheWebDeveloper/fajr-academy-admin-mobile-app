import React, { useState } from "react";
import { Pressable, View } from "react-native";

import { formatMonthKey, formatNumber } from "@/lib/format";
import { MIN_REVIEWS, RATING_CRITERIA, ranked, scoreTone, scoreWord, type FeedbackAnalytics, type FeedbackGroupRow } from "@/screens/crm-extras/feedback/student-feedback";
import { Badge, BarChart, Button, Card, EmptyState, IconButton, LineChart, ProgressBar, Row, SectionHeader, StatTile, T, TileGrid } from "@/ui";

const NONE = "No evaluations in this period";
const SHOWN = 5;

/** Headline numbers and the three charts (the website's src/components/feedback/FeedbackCharts.tsx) */
export function FeedbackCharts({ analytics }: { analytics: FeedbackAnalytics }) {
  const { summary, trend, distribution } = analytics;
  const overall = summary.averages.rating;
  const areas = RATING_CRITERIA.map((criterion) => ({ ...criterion, value: summary.averages[criterion.key] ?? 0 }));
  const scored = areas.filter((area) => area.key !== "rating" && area.value > 0);
  const strongest = scored.length ? scored.reduce((a, b) => (b.value > a.value ? b : a)) : null;
  const weakest = scored.length ? scored.reduce((a, b) => (b.value < a.value ? b : a)) : null;
  const last = trend[trend.length - 1];

  return (
    <>
      <TileGrid>
        <StatTile label="Evaluations" value={formatNumber(summary.count)} sub={`${formatNumber(summary.students)} students`} icon="bar-chart-2" gradient="blue" />
        <StatTile label="Overall rating" value={overall === null ? "—" : overall.toFixed(2)} sub={overall === null ? "No ratings yet" : `of 5 · ${scoreWord(overall)}`} icon="star" gradient="amber" />
        <StatTile label="Would recommend" value={summary.recommendRate === null ? "—" : `${summary.recommendRate}%`} sub="of evaluations" icon="thumbs-up" gradient="emerald" />
        <StatTile label="Concerns reported" value={formatNumber(summary.issuesCount)} sub={summary.issuesCount ? "need a follow-up" : "none"} icon="alert-triangle" gradient={summary.issuesCount ? "rose" : "slate"} />
      </TileGrid>

      <Card>
        <SectionHeader title="Overall rating by month" subtitle="Average overall score, out of 5" icon="trending-up" />
        {trend.length === 0 ? (
          <EmptyState compact icon="bar-chart-2" title={NONE} />
        ) : trend.length === 1 ? (
          <T color="muted">
            {formatMonthKey(last.period)}: {last.avgRating.toFixed(2)} / 5
          </T>
        ) : (
          <LineChart data={trend.map((t) => ({ label: formatMonthKey(t.period, true).replace(/ \d\d(\d\d)$/, " $1"), value: t.avgRating }))} labelEvery={Math.ceil(trend.length / 6)} />
        )}
        {last ? (
          <T variant="caption" color="muted" style={{ marginTop: 8 }}>
            Latest, {formatMonthKey(last.period)}: {last.avgRating.toFixed(2)} from {last.count} evaluation{last.count === 1 ? "" : "s"}, {last.recommendRate}% would recommend
          </T>
        ) : null}
      </Card>

      <Card>
        <SectionHeader title="Average by area" subtitle="Out of 5" icon="sliders" />
        {!areas.some((area) => area.value > 0) ? (
          <EmptyState compact icon="bar-chart-2" title={NONE} />
        ) : (
          <View style={{ gap: 10 }}>
            {areas.map((area) => (
              <View key={area.key} style={{ gap: 4 }}>
                <Row justify="space-between" gap={8}>
                  <T variant={area.key === "rating" ? "smallStrong" : "small"} style={{ flex: 1 }}>
                    {area.label}
                  </T>
                  <T variant="smallStrong">{area.value ? area.value.toFixed(2) : "—"}</T>
                </Row>
                <ProgressBar value={area.value} max={5} height={8} />
              </View>
            ))}
            {strongest && weakest && strongest.key !== weakest.key ? (
              <T variant="caption" color="muted">
                Strongest: {strongest.label} · Needs most attention: {weakest.label}
              </T>
            ) : null}
          </View>
        )}
      </Card>

      <Card>
        <SectionHeader title="Score spread" subtitle="Evaluations per overall score" icon="bar-chart" />
        {summary.count === 0 ? <EmptyState compact icon="bar-chart-2" title={NONE} /> : <BarChart height={120} data={[5, 4, 3, 2, 1].map((score) => ({ label: `${score}★`, value: distribution[score - 1] ?? 0 }))} />}
      </Card>
    </>
  );
}

interface RankingProps {
  kind: "teacher" | "course";
  rows: FeedbackGroupRow[];
  onSelect: (id: string) => void;
  /** Teachers only: download the PDF summary */
  onPdf?: (id: string) => void;
  /** The teacher whose PDF is being made */
  pdfBusy?: string;
}

/** Teachers or courses in rank order; tapping one filters the whole screen by it (the website's FeedbackRankings) */
export function FeedbackRanking({ kind, rows, onSelect, onPdf, pdfBusy }: RankingProps) {
  const [all, setAll] = useState(false);
  const list = ranked(rows);
  return (
    <Card>
      <SectionHeader title={kind === "teacher" ? "Teachers" : "Courses"} subtitle="Tap a name to filter by it" icon={kind === "teacher" ? "award" : "book-open"} action={<Badge label={String(rows.length)} tone="neutral" />} />
      {list.length === 0 ? <EmptyState compact icon={kind === "teacher" ? "award" : "book-open"} title={`${NONE}.`} /> : null}
      {(all ? list : list.slice(0, SHOWN)).map((row, index) => (
        <Row key={row.id} gap={10} style={{ paddingVertical: 8 }}>
          <T variant="smallStrong" color="faint" style={{ width: 24 }}>
            {index + 1}
          </T>
          <Pressable onPress={() => onSelect(row.id)} accessibilityRole="button" accessibilityLabel={`Filter by ${row.name}`} style={{ flex: 1, minWidth: 0 }}>
            <T variant="bodyStrong" numberOfLines={1}>
              {row.name}
            </T>
            <T variant="caption" color="muted">
              {row.count} review{row.count === 1 ? "" : "s"} · {row.recommendRate}% recommend
              {row.issuesCount ? ` · ${row.issuesCount} concern${row.issuesCount === 1 ? "" : "s"}` : ""}
            </T>
            {row.count < MIN_REVIEWS ? (
              <T variant="caption" color="faint">
                Few reviews, not ranked yet
              </T>
            ) : null}
          </Pressable>
          <Badge label={row.avgRating.toFixed(2)} tone={scoreTone(row.avgRating)} icon="star" />
          {onPdf ? <IconButton icon={pdfBusy === row.id ? "loader" : "file-text"} size={36} accessibilityLabel={`PDF summary of ${row.name}`} disabled={!!pdfBusy} onPress={() => onPdf(row.id)} /> : null}
        </Row>
      ))}
      {list.length > SHOWN ? <Button title={all ? "Show fewer" : `Show all ${list.length}`} variant="ghost" size="sm" onPress={() => setAll(!all)} /> : null}
    </Card>
  );
}
