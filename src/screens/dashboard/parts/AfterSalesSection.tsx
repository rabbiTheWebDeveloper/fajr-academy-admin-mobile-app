import React, { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { tapFeedback } from "@/lib/device";
import { useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { darkPalette, radius, type GradientName } from "@/theme/palette";
import { StackedBar } from "@/screens/dashboard/parts/charts";
import { useOnPullRefresh } from "@/screens/dashboard/parts/refresh";
import { InfoSheet, SectionCard, type InfoText } from "@/screens/dashboard/parts/SectionCard";
import { money, recentMonths, replyError, shareOf } from "@/screens/dashboard/parts/shared";
import type { FeeStatsReply, FeeTotals, FeeTrendMonth } from "@/screens/dashboard/parts/types";
import { Badge, ErrorState, GradientCard, Icon, ProgressBar, Row, Segmented, Skeleton, T, TileGrid, type IconName } from "@/ui";

// The paid / unpaid split sits on the dark violet tile in both themes, so it takes the dark theme's brighter tones
const PAID_ON_GRADIENT = darkPalette.success;
const UNPAID_ON_GRADIENT = darkPalette.danger;
const WHITE = "#ffffff";
const WHITE_SOFT = "rgba(255,255,255,0.8)";

interface FeeTileProps {
  gradient: GradientName;
  icon: IconName;
  label: string;
  pill?: string;
  onInfo?: () => void;
  value: string;
  loading: boolean;
  footer: string[];
  children?: React.ReactNode;
}

function FeeTile({ gradient, icon, label, pill, onInfo, value, loading, footer, children }: FeeTileProps) {
  return (
    <GradientCard gradient={gradient} padding={14} style={{ flexGrow: 1, minHeight: 132, gap: 8, justifyContent: "space-between" }}>
      {/* The icon and the "i" sit on their own line so the label gets the tile's full width: squeezed between them
          (about 75 dp on a 360 dp phone) "Target Monthly Fee" lost its last word */}
      <View style={{ gap: 4 }}>
        <Row justify="space-between" gap={6}>
          <Icon name={icon} size={13} color={WHITE_SOFT} />
          {onInfo ? (
            <Pressable onPress={onInfo} hitSlop={13} accessibilityRole="button" accessibilityLabel={`How ${label} is worked out`}>
              <Icon name="info" size={15} color={WHITE_SOFT} />
            </Pressable>
          ) : null}
        </Row>
        <Text numberOfLines={2} style={{ color: WHITE_SOFT, fontSize: 10.5, fontWeight: "800", letterSpacing: 0.4, textTransform: "uppercase" }}>
          {label}
        </Text>
      </View>
      {pill ? (
        <View style={{ alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.2)" }}>
          <Text style={{ color: WHITE, fontSize: 10.5, fontWeight: "800" }}>{pill}</Text>
        </View>
      ) : null}
      {loading ? (
        <View style={{ height: 26, width: "70%", borderRadius: 8, backgroundColor: "rgba(255,255,255,0.22)" }} />
      ) : (
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: WHITE, fontSize: 22, fontWeight: "800", letterSpacing: -0.3 }}>
          {value}
        </Text>
      )}
      {children}
      {/* A tile is only about 115 dp wide on a phone, so a footer line may wrap once rather than lose its end (e.g. the partial count) */}
      <View style={{ gap: 1, paddingTop: 6, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.22)" }}>
        {footer.filter(Boolean).map((line) => (
          <Text key={line} numberOfLines={2} style={{ color: WHITE_SOFT, fontSize: 10.5, fontWeight: "600" }}>
            {line}
          </Text>
        ))}
      </View>
    </GradientCard>
  );
}

/** The website's "After Sales: Monthly Fee Collection": what the students who joined before the month owe for it, and what they paid */
export function AfterSalesSection() {
  const months = useMemo(() => recentMonths(3), []);
  // "2026-9", the same key the trend months carry, so tapping a trend card selects that month
  const [period, setPeriod] = useState(months[0].value);
  const [info, setInfo] = useState<InfoText | null>(null);
  const [year, month] = period.split("-").map(Number);

  const { data, loading, error, refreshing, refresh, reload, retry } = useFetch<FeeStatsReply>("/api/dashboard/monthly-fee-stats", { month, year });
  useOnPullRefresh(reload);

  const reply = data?.success ? data.data : undefined;
  // The reply names its month, so a slow answer for the previous choice is never shown under the new one
  const fresh = reply && reply.month === month && reply.year === year ? reply : undefined;
  const failed = replyError(data, error, "Could not load the monthly fee figures.");
  // A retry or a new month after a failure shows the skeleton while it loads, not the old error
  const busy = !fresh && (loading || !failed);
  const totals: FeeTotals | undefined = fresh?.totals;
  const trendMonths = useMemo(() => fresh?.trendMonths ?? reply?.trendMonths ?? [], [fresh, reply]);

  const option = months.find((m) => m.value === period);
  const periodName = option ? (option.isCurrent ? "Current Month" : option.short) : (trendMonths.find((t) => t.monthKey === period)?.monthName ?? period);
  const monthName = fresh?.monthName || "this month";

  const choose = (next: string) => {
    tapFeedback();
    setPeriod(next);
  };

  const t = totals;
  const rate = t ? Number(t.collectionRate) || 0 : 0;
  const targetInfo: InfoText | null = t
    ? {
        title: "After Sales Calculation",
        body: `Target expected fee from all ${t.totalEligibleStudents} recurring students created prior to ${monthName}.`,
        note: t.excludedNewStudentsCount > 0 ? `${t.excludedNewStudentsCount} students created in ${monthName} are excluded.` : undefined,
      }
    : null;

  return (
    <SectionCard
      icon="file-text"
      tone="violet"
      title="After Sales: Monthly Fee Collection"
      badge={periodName}
      badgeTone="success"
      subtitle={
        t
          ? `Showing ${t.totalEligibleStudents} After Sales Students${t.totalCandidateStudents > 0 ? ` (of ${t.totalCandidateStudents} total)` : ""}.`
          : "Fees owed and paid by the students who joined before the month."
      }
      onRefresh={() => void refresh()}
      refreshing={refreshing || loading}
    >
      {t && t.excludedNewStudentsCount > 0 ? <Badge label={`${t.excludedNewStudentsCount} newly joined this month excluded`} tone="warning" icon="user-x" /> : null}

      <Segmented value={option ? period : ""} options={months.map((m) => ({ value: m.value, label: m.short }))} onChange={choose} />

      {failed && !fresh && !loading ? (
        <ErrorState compact message={failed} onRetry={retry} />
      ) : (
        <TileGrid gap={10}>
          <FeeTile
            gradient="navy"
            icon="credit-card"
            label="Target Monthly Fee"
            onInfo={targetInfo ? () => setInfo(targetInfo) : undefined}
            value={money(t?.totalExpectedFee)}
            loading={busy}
            footer={[`${t?.totalEligibleStudents ?? 0} After Sales Students`, t && t.excludedNewStudentsCount > 0 ? `+${t.excludedNewStudentsCount} new excluded` : ""]}
          />
          <FeeTile
            gradient="emerald"
            icon="check-circle"
            label="Monthly Fee Paid"
            pill={t ? `${t.collectionRate}% Realized` : undefined}
            value={money(t?.totalPaidAmount)}
            loading={busy}
            footer={[`${t?.paidStudentsCount ?? 0} Students Paid`, t && t.totalEligibleStudents > 0 ? `${shareOf(t.paidStudentsCount, t.totalEligibleStudents)}% count` : ""]}
          />
          <FeeTile
            gradient="rose"
            icon="alert-triangle"
            label="Monthly Fee Unpaid"
            pill={t ? `${(100 - rate).toFixed(1)}% Due` : undefined}
            value={money(t?.totalUnpaidAmount)}
            loading={busy}
            footer={[
              `${t?.unpaidStudentsCount ?? 0} Students Unpaid${t && t.partialStudentsCount > 0 ? ` (${t.partialStudentsCount} partial)` : ""}`,
              t && t.totalEligibleStudents > 0 ? `${shareOf(t.unpaidStudentsCount, t.totalEligibleStudents)}% count` : "",
            ]}
          />
          <FeeTile gradient="violet" icon="trending-up" label="Performance Rate" value={`${t?.collectionRate ?? 0}% collected`} loading={busy} footer={[`${t?.studentPaidRate ?? 0}% Student Coverage`, `${t?.paidStudentsCount ?? 0}/${t?.totalEligibleStudents ?? 0} Cleared`]}>
            <StackedBar
              height={8}
              trackColor="rgba(0,0,0,0.3)"
              total={100}
              segments={[
                { key: "paid", value: Math.min(100, Math.max(0, rate)), color: PAID_ON_GRADIENT },
                { key: "unpaid", value: Math.max(0, 100 - rate), color: UNPAID_ON_GRADIENT },
              ]}
            />
          </FeeTile>
        </TileGrid>
      )}

      {trendMonths.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Row justify="space-between">
            <T variant="label" color="faint">
              Last 3 Months Trend
            </T>
            <T variant="caption" color="faint">
              Tap a month to view it
            </T>
          </Row>
          {trendMonths.map((m) => (
            <TrendRow key={m.monthKey} month={m} selected={m.monthKey === period} onPress={() => choose(m.monthKey)} />
          ))}
        </View>
      ) : busy ? (
        <Skeleton height={64} rounded={12} />
      ) : null}

      <InfoSheet info={info} onClose={() => setInfo(null)} />
    </SectionCard>
  );
}

const TrendRow = React.memo(function TrendRow({ month, selected, onPress }: { month: FeeTrendMonth; selected: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${month.monthName}: paid ${money(month.paid)}, unpaid ${money(month.unpaid)}`}
      android_ripple={{ color: c.border }}
      style={{ padding: 12, gap: 8, borderRadius: radius.md, borderWidth: selected ? 2 : 1, borderColor: selected ? c.primary : c.border, backgroundColor: selected ? c.primarySoft : c.surfaceAlt }}
    >
      <Row justify="space-between">
        <T variant="smallStrong">{month.monthName}</T>
        {month.isCurrent ? <Badge label="Current" tone="primary" /> : <T variant="mono" color="muted">{`${month.collectionRate}%`}</T>}
      </Row>
      <Row justify="space-between">
        <T variant="caption" color="muted">
          Paid <T variant="caption" color="success" weight="700">{money(month.paid)}</T>
        </T>
        <T variant="caption" color="muted">
          Unpaid <T variant="caption" color="danger" weight="700">{money(month.unpaid)}</T>
        </T>
      </Row>
      <ProgressBar value={Math.min(100, Math.max(0, month.collectionRate))} tone="success" height={6} />
    </Pressable>
  );
});
