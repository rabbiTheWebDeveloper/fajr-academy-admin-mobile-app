import React from "react";
import { Pressable, View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { Button, Card, Divider, Icon, Row, Skeleton, SkeletonTiles, StatTile, T, TileGrid } from "@/ui";
import CreatorChart from "@/screens/finance/finance/CreatorChart";
import { PaymentStatusBadge } from "@/screens/finance/finance/parts";
import {
  PAYMENT_STATUSES,
  collectionRate,
  formatTaka,
  methodLabel,
  typeLabel,
  type BreakdownRow,
  type CreatorRow,
  type FinanceSummary as Summary,
  type PaymentStatus,
} from "@/screens/finance/lib/finance-shared";
import { formatCount } from "@/screens/finance/lib/plain-format";

const plural = (count: number, one: string, many = `${one}s`) => `${formatCount(count)} ${count === 1 ? one : many}`;

/** One measure split into parts: a labelled bar per part, the amount and count printed beside it */
function Breakdown({ title, rows, label, loading }: { title: string; rows: BreakdownRow[]; label: (key: string) => string; loading: boolean }) {
  const { c } = useTheme();
  const top = Math.max(...rows.map((row) => row.amount), 0);
  return (
    <View style={{ gap: 10 }}>
      <T variant="label" color="muted">
        {title}
      </T>
      {loading ? (
        <View style={{ gap: 10 }} accessibilityLabel="Loading">
          <Skeleton height={24} />
          <Skeleton height={24} />
          <Skeleton height={24} />
        </View>
      ) : rows.length === 0 ? (
        <T variant="small" color="muted">
          Nothing collected yet
        </T>
      ) : (
        rows.map((row) => (
          <View key={row.key} style={{ gap: 4 }} accessibilityLabel={`${label(row.key)}: ${formatTaka(row.amount)} from ${plural(row.count, "payment")}`}>
            <Row justify="space-between" align="flex-end" gap={10}>
              <T variant="small" numberOfLines={1} style={{ flex: 1 }}>
                {label(row.key)}
              </T>
              <T variant="smallStrong">
                {formatTaka(row.amount)}
                <T variant="caption" color="muted">
                  {"  "}
                  {row.count}
                </T>
              </T>
            </Row>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: c.surfaceAlt, overflow: "hidden" }}>
              <View style={{ width: `${top > 0 ? Math.max(2, (row.amount / top) * 100) : 0}%`, height: "100%", borderRadius: 3, backgroundColor: c.primary }} />
            </View>
          </View>
        ))
      )}
    </View>
  );
}

/** A KPI tile that filters the list; a ring shows which one is on */
function FilterTile({ active, children }: { active: boolean; children: React.ReactNode }) {
  const { c } = useTheme();
  return <View style={{ borderRadius: 18, borderWidth: 2, borderColor: active ? c.primary : "transparent", padding: 2 }}>{children}</View>;
}

interface Props {
  summary: Summary | null | undefined;
  loading: boolean;
  error?: string;
  onRetry: () => void;
  /** What the numbers cover, e.g. "November 2026" */
  scopeLabel: string;
  status: PaymentStatus | "";
  onStatus: (status: PaymentStatus | "") => void;
  /** The office user the list is filtered to ("" = everyone), and how the chart changes it */
  createdBy: string;
  onCreator: (row: CreatorRow | null) => void;
}

/** The headline totals as tiles (tap one to filter the list by that status), then the report summary underneath */
export default function FinanceSummary({ summary, loading, error, onRetry, scopeLabel, status, onStatus, createdBy, onCreator }: Props) {
  const { c } = useTheme();
  const s = summary ?? undefined;
  const rate = s ? collectionRate(s) : undefined;
  const previous = s?.previous;
  const toggle = (value: PaymentStatus) => onStatus(status === value ? "" : value);
  const waiting = loading && !s;

  if (error && !s) {
    return (
      <Card tone="danger" style={{ gap: 10 }}>
        <Row gap={8} align="flex-start">
          <Icon name="alert-circle" size={17} color={c.dangerText} />
          <T variant="small" color="danger" style={{ flex: 1 }}>
            {error}
          </T>
        </Row>
        <Button title="Retry" icon="refresh-cw" size="sm" variant="outline" onPress={onRetry} />
      </Card>
    );
  }

  const value = (text: string | undefined) => text ?? "—";

  return (
    <View style={{ gap: 16, opacity: loading && s ? 0.7 : 1 }}>
      {waiting ? (
        <SkeletonTiles />
      ) : (
      <TileGrid>
        <FilterTile active={status === "completed"}>
          <StatTile
            label="Collected"
            value={value(s ? formatTaka(s.statuses.completed.amount) : undefined)}
            sub={s ? plural(s.statuses.completed.count, "completed payment") : undefined}
            icon="check-circle"
            gradient="emerald"
            onPress={() => toggle("completed")}
          />
        </FilterTile>
        <FilterTile active={status === "pending"}>
          <StatTile
            label="Pending dues"
            value={value(s ? formatTaka(s.statuses.pending.amount) : undefined)}
            sub={s ? (s.statuses.pending.count === 0 ? "Nothing waiting" : `${plural(s.statuses.pending.count, "invoice")} not paid yet`) : undefined}
            icon="clock"
            gradient="amber"
            onPress={() => toggle("pending")}
          />
        </FilterTile>
        <FilterTile active={status === "refunded"}>
          <StatTile
            label="Refunded"
            value={value(s ? formatTaka(s.statuses.refunded.amount) : undefined)}
            sub={s ? plural(s.statuses.refunded.count, "refund") : undefined}
            icon="rotate-ccw"
            gradient="rose"
            onPress={() => toggle("refunded")}
          />
        </FilterTile>
        <FilterTile active={false}>
          <StatTile
            label="Collection rate"
            value={value(rate !== undefined ? `${rate}%` : undefined)}
            sub={s ? `of ${formatTaka(s.statuses.completed.amount + s.statuses.pending.amount)} billed` : undefined}
            icon="percent"
            gradient="blue"
          />
        </FilterTile>
      </TileGrid>
      )}

      <Card style={{ gap: 16 }}>
        <View style={{ gap: 4 }}>
          <T variant="title">
            Report summary{" "}
            <T variant="body" color="muted">
              {scopeLabel}
            </T>
          </T>
          {previous ? (
            <Row gap={6} align="flex-start">
              {previous.change !== null ? <Icon name={previous.change >= 0 ? "trending-up" : "trending-down"} size={15} color={previous.change >= 0 ? c.successText : c.dangerText} /> : null}
              <T variant="small" color="muted" style={{ flex: 1 }}>
                {previous.change !== null ? (
                  <T variant="smallStrong">
                    {previous.change >= 0 ? "+" : "−"}
                    {Math.abs(previous.change)}%{" "}
                  </T>
                ) : null}
                {previous.change !== null ? "collected vs" : "Collected in"} {previous.month}
                {previous.change === null ? ":" : ""} ({formatTaka(previous.collected)})
              </T>
            </Row>
          ) : null}
        </View>

        <View style={{ gap: 6 }}>
          <T variant="label" color="muted">
            By status
          </T>
          {waiting ? (
            <View style={{ gap: 10 }} accessibilityLabel="Loading">
              <Skeleton height={24} />
              <Skeleton height={24} />
              <Skeleton height={24} />
            </View>
          ) : (
            <View>
              {PAYMENT_STATUSES.map((key) => {
                const row = s?.statuses[key] ?? { count: 0, amount: 0 };
                const active = status === key;
                return (
                  <View key={key}>
                    <Pressable
                      onPress={() => toggle(key)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={active ? "Show every status" : `Show only ${key} payments`}
                      style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 42, paddingHorizontal: 6, borderRadius: 10, backgroundColor: active ? c.primarySoft : "transparent", opacity: row.count === 0 ? 0.5 : 1 }}
                    >
                      <View style={{ flex: 1 }}>
                        <PaymentStatusBadge status={key} />
                      </View>
                      <T variant="small" color="muted" style={{ minWidth: 40, textAlign: "right" }}>
                        {formatCount(row.count)}
                      </T>
                      <T variant="smallStrong" style={{ minWidth: 96, textAlign: "right" }}>
                        {formatTaka(row.amount)}
                      </T>
                    </Pressable>
                    <Divider />
                  </View>
                );
              })}
              <Row gap={10} style={{ paddingHorizontal: 6, paddingTop: 8 }}>
                <T variant="label" color="muted" style={{ flex: 1 }}>
                  All
                </T>
                <T variant="small" color="muted" style={{ minWidth: 40, textAlign: "right" }}>
                  {formatCount(s?.total.count ?? 0)}
                </T>
                <T variant="bodyStrong" style={{ minWidth: 96, textAlign: "right" }}>
                  {formatTaka(s?.total.amount)}
                </T>
              </Row>
            </View>
          )}
        </View>

        <Divider />
        <Breakdown title="Collected by method" rows={s?.collectedByMethod ?? []} label={methodLabel} loading={waiting} />
        <Divider />
        <Breakdown title="Collected by type" rows={s?.collectedByType ?? []} label={typeLabel} loading={waiting} />
        <Divider />
        <CreatorChart rows={s?.byCreator ?? []} withoutCreator={s?.withoutCreator ?? { count: 0, amount: 0 }} loading={waiting} selected={createdBy} onSelect={onCreator} />
      </Card>
    </View>
  );
}
