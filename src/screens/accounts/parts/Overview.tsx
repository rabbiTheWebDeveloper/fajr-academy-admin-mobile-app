import React from "react";
import { Pressable, Text, View } from "react-native";

import { useNav } from "@/navigation/nav";
import { useAccounts } from "@/screens/accounts/AccountsContext";
import { formatBDT, formatDay, type CategoryTotal, type Direction, type SummaryData } from "@/screens/accounts/lib/shared";
import { useTheme } from "@/theme/ThemeContext";
import type { GradientName } from "@/theme/palette";
import { Banner, Button, Card, ErrorState, GradientCard, Icon, Row, Skeleton, T, type IconName } from "@/ui";

/** Mirrors the website's Overview.tsx: the setup banner, KPI tiles and the per-category breakdown. */

/** One gradient per meaning, so a colour always means the same thing (as on the website) */
export const TILE_GRADIENTS = { cashIn: "blue", cashOut: "amber", balance: "emerald", neutral: "violet" } as const satisfies Record<string, GradientName>;

/** Asks for the real start date until someone has saved it once. The balance counts from that day. */
export function SetupBanner() {
  const { settings, openSettings, can } = useAccounts();
  if (!settings || settings.confirmed) return null;
  return (
    <Banner tone="warning" icon="calendar" message={`The cash book starts on ${formatDay(settings.startDay)}, and every balance counts from that day. Set the real start date so the figures are right.`}>
      {can.settings ? <Button title="Set start date" size="sm" variant="gold" onPress={openSettings} /> : null}
    </Banner>
  );
}

export interface Delta {
  /** Change against the previous period, as a fraction (0.12 = +12%). */
  change: number;
  /** Whether going up is good news for this figure. */
  upIsGood: boolean;
}

/** A gradient KPI tile with a money value and, optionally, the change against the previous period */
export function MoneyTile({ label, value, sub, gradient, icon, delta }: { label: string; value: number | undefined; sub: string; gradient: GradientName; icon: IconName; delta?: Delta | null }) {
  const good = delta ? delta.change >= 0 === delta.upIsGood : true;
  const showDelta = !!delta && Number.isFinite(delta.change);
  return (
    <GradientCard gradient={gradient} padding={14} style={{ minHeight: 104, gap: 6 }}>
      <Row justify="space-between">
        <Text numberOfLines={1} style={{ flex: 1, color: "rgba(255,255,255,0.85)", fontSize: 10.5, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase" }}>
          {label}
        </Text>
        <Icon name={icon} size={16} color="#ffffff" />
      </Row>
      {value === undefined ? (
        <Skeleton width="75%" height={24} style={{ opacity: 0.4 }} />
      ) : (
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: "#ffffff", fontSize: 21, fontWeight: "800", letterSpacing: -0.3 }}>
          {formatBDT(value)}
        </Text>
      )}
      <Row gap={6} wrap>
        {showDelta && delta ? (
          <View
            accessibilityLabel={good ? "Better than the previous period" : "Worse than the previous period"}
            style={{ flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, backgroundColor: good ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)" }}
          >
            <Icon name={delta.change < 0 ? "trending-down" : "trending-up"} size={11} color="#ffffff" />
            <Text style={{ color: "#ffffff", fontSize: 11, fontWeight: "800" }}>
              {delta.change >= 0 ? "+" : "−"}
              {Math.abs(delta.change * 100).toFixed(Math.abs(delta.change) < 0.1 ? 1 : 0)}%
            </Text>
          </View>
        ) : null}
        {sub ? (
          <Text numberOfLines={2} style={{ flexShrink: 1, color: "rgba(255,255,255,0.85)", fontSize: 11, fontWeight: "500" }}>
            {sub}
          </Text>
        ) : null}
      </Row>
    </GradientCard>
  );
}

export function SummaryTiles({ summary, error, onRetry }: { summary: SummaryData | null; error: string; onRetry: () => void }) {
  if (error && !summary) {
    return (
      <Card>
        <ErrorState compact title="Could not load the totals" message={error} onRetry={onRetry} />
      </Card>
    );
  }
  const net = summary ? summary.cashIn.amount - summary.cashOut.amount : 0;
  return (
    <View style={{ gap: 12 }}>
      <Row gap={12} align="stretch">
        <View style={{ flex: 1 }}>
          <MoneyTile
            label="Cash in"
            value={summary?.cashIn.amount}
            sub={summary ? `${summary.cashIn.count} receipt${summary.cashIn.count === 1 ? "" : "s"}` : ""}
            gradient={TILE_GRADIENTS.cashIn}
            icon="arrow-down-left"
          />
        </View>
        <View style={{ flex: 1 }}>
          <MoneyTile
            label="Cash out"
            value={summary?.cashOut.amount}
            sub={summary ? `${summary.cashOut.count} payment${summary.cashOut.count === 1 ? "" : "s"}` : ""}
            gradient={TILE_GRADIENTS.cashOut}
            icon="arrow-up-right"
          />
        </View>
      </Row>
      <MoneyTile label="Balance" value={summary?.balance} sub={summary ? `Net ${net >= 0 ? "+" : ""}${formatBDT(net)} this period` : ""} gradient={TILE_GRADIENTS.balance} icon="credit-card" />
    </View>
  );
}

/** Totals per category with a bar each; a category opens the Payment list filtered to it */
export function CategoryBreakdown({ direction, items, loading }: { direction: Direction; items: CategoryTotal[] | null; loading: boolean }) {
  const { c } = useTheme();
  const nav = useNav();
  const isIn = direction === "in";
  const max = Math.max(1, ...(items ?? []).map((i) => i.amount));

  return (
    <Card style={{ gap: 12 }}>
      <T variant="title">{isIn ? "Cash in by category" : "Cash out by category"}</T>
      <View style={{ gap: 12, opacity: loading && items ? 0.6 : 1 }}>
        {items === null ? (
          [0, 1, 2, 3].map((i) => (
            <View key={i} style={{ gap: 6 }}>
              <Skeleton width="50%" height={12} />
              <Skeleton height={6} />
            </View>
          ))
        ) : items.length === 0 ? (
          <View style={{ alignItems: "center", gap: 6, paddingVertical: 12 }}>
            <Icon name="pie-chart" size={24} color={c.textFaint} />
            <T variant="small" color="muted">
              No {isIn ? "cash in" : "cash out"} in this period.
            </T>
          </View>
        ) : (
          items.map((item) => {
            const content = (
              <>
                <Row justify="space-between" gap={10}>
                  <T variant="smallStrong" numberOfLines={1} style={{ flex: 1 }}>
                    {item.name}
                  </T>
                  <T variant="small" color="muted">
                    {formatBDT(item.amount)}
                  </T>
                </Row>
                <View style={{ height: 6, borderRadius: 3, backgroundColor: c.surfaceAlt, overflow: "hidden", marginTop: 5 }}>
                  <View style={{ width: `${(item.amount / max) * 100}%`, height: "100%", borderRadius: 3, backgroundColor: isIn ? c.primary : c.warning }} />
                </View>
                <T variant="caption" color="faint" style={{ marginTop: 3 }}>
                  {item.count} transaction{item.count === 1 ? "" : "s"}
                  {item.categoryId ? " · tap to open in Payment list" : ""}
                </T>
              </>
            );
            return item.categoryId ? (
              <Pressable key={item.categoryId} onPress={() => nav.go("AccountsPaymentList", { category: item.categoryId })} accessibilityRole="button" style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1, minHeight: 40 })}>
                {content}
              </Pressable>
            ) : (
              <View key="uncategorised">{content}</View>
            );
          })
        )}
      </View>
    </Card>
  );
}
