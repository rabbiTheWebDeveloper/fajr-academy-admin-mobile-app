import React, { useState } from "react";
import { View } from "react-native";

import { AccountsProvider, useAccounts } from "@/screens/accounts/AccountsContext";
import { GROUP_LABELS, allowedGroups, autoGroup, bucketLabel, formatBDT, formatPeriod, type AnalyticsData, type Granularity } from "@/screens/accounts/lib/shared";
import { AccountsHeader, GroupToggle } from "@/screens/accounts/parts/AccountsHeader";
import { BalanceChart, CashFlowChart, ChartCard, RankedBars, foldOthers, useChartColors } from "@/screens/accounts/parts/charts";
import { MoneyTile, SetupBanner, TILE_GRADIENTS, type Delta } from "@/screens/accounts/parts/Overview";
import { useAccountsData } from "@/screens/accounts/useAccountsData";
import { Card, ErrorState, Fab, Row, Screen, Select } from "@/ui";

/** The website's /accounts/dashboard (AnalyticsDashboard.tsx): KPIs, trends and comparisons. */
export default function AccountsDashboardScreen() {
  return (
    <AccountsProvider>
      <Dashboard />
    </AccountsProvider>
  );
}

type Source = "" | "sales" | "manual";

const SOURCE_OPTIONS: { value: Source; label: string }[] = [
  { value: "", label: "All sources" },
  { value: "sales", label: "Sales from Finance" },
  { value: "manual", label: "Added in cash book" },
];

function delta(current: number, previous: number | undefined, upIsGood: boolean): Delta | null {
  if (previous === undefined || previous === 0) return null;
  return { change: (current - previous) / Math.abs(previous), upIsGood };
}

function Dashboard() {
  const { period, version, can, openEntry, reloadShared } = useAccounts();
  const colors = useChartColors();
  const [groupChoice, setGroupChoice] = useState<Granularity | null>(null);
  const [source, setSource] = useState<Source>("");

  // A choice that is too fine for the period (days over a whole year) falls back to the automatic one
  const allowed = allowedGroups(period);
  const group = groupChoice && allowed.includes(groupChoice) ? groupChoice : autoGroup(period);
  const res = useAccountsData<AnalyticsData>("/analytics", { from: period.from, to: period.to, group, source: source || undefined }, version);
  const d = res.data;
  const ready = d !== null;
  const refreshing = res.loading && ready;

  const prev = d?.previous ?? null;
  const prevLabel = prev ? `vs ${formatPeriod(prev.period)}` : "";
  const hasFlows = !!d && d.totals.inCount + d.totals.outCount > 0;
  const per = GROUP_LABELS[group].toLowerCase();

  const categoryTable = (items: { name: string; amount: number; count: number }[]) => ({
    columns: ["Category", "Amount", "Transactions"],
    rows: items.map((i) => [i.name, formatBDT(i.amount), i.count.toLocaleString()]),
  });

  return (
    <>
      <Screen
        onRefresh={async () => {
          await Promise.all([res.refresh(), reloadShared()]);
        }}
        refreshing={res.refreshing}
      >
        <AccountsHeader
          current="AccountsDashboard"
          subtitle="Cash in, cash out and balance in Bangladeshi Taka, with trends and comparisons."
          exportParams={{ source: source || undefined }}
          filters={
            <>
              <GroupToggle value={group} allowed={allowed} onChange={setGroupChoice} />
              <Select compact value={source} options={SOURCE_OPTIONS} onChange={setSource} title="Source" icon="filter" containerStyle={{ width: 190 }} />
            </>
          }
        />
        <SetupBanner />

        {res.error && !d ? (
          <Card>
            <ErrorState compact title="Could not load the dashboard" message={res.error} onRetry={res.retry} />
          </Card>
        ) : null}

        <View style={{ gap: 12, opacity: refreshing ? 0.6 : 1 }}>
          <Row gap={12} align="stretch">
            <View style={{ flex: 1 }}>
              <MoneyTile
                label="Cash in"
                value={d?.totals.cashIn}
                sub={d ? `${d.totals.inCount.toLocaleString()} receipts ${prevLabel}`.trim() : ""}
                gradient={TILE_GRADIENTS.cashIn}
                icon="arrow-down-left"
                delta={d ? delta(d.totals.cashIn, prev?.cashIn, true) : null}
              />
            </View>
            <View style={{ flex: 1 }}>
              <MoneyTile
                label="Cash out"
                value={d?.totals.cashOut}
                sub={d ? `${d.totals.outCount.toLocaleString()} payments ${prevLabel}`.trim() : ""}
                gradient={TILE_GRADIENTS.cashOut}
                icon="arrow-up-right"
                delta={d ? delta(d.totals.cashOut, prev?.cashOut, false) : null}
              />
            </View>
          </Row>
          <Row gap={12} align="stretch">
            <View style={{ flex: 1 }}>
              <MoneyTile
                label="Net cash flow"
                value={d?.totals.net}
                sub={d ? (prev ? prevLabel : "Cash in minus cash out") : ""}
                gradient={TILE_GRADIENTS.neutral}
                icon="sliders"
                delta={d ? delta(d.totals.net, prev?.net, true) : null}
              />
            </View>
            <View style={{ flex: 1 }}>
              <MoneyTile label="Balance" value={d?.balance} sub={d ? "At the end of this period · all sources" : ""} gradient={TILE_GRADIENTS.balance} icon="credit-card" />
            </View>
          </Row>
        </View>

        <ChartCard
          title="Cash in and cash out"
          subtitle={`Per ${per}${source === "sales" ? " · sales from Finance only" : source === "manual" ? " · cash book entries only" : ""}`}
          legend={[
            { label: "Cash in", color: colors.cashIn },
            { label: "Cash out", color: colors.cashOut },
          ]}
          ready={ready}
          refreshing={refreshing}
          emptyText={ready && !hasFlows ? "No cash movements in this period." : null}
          table={{
            columns: [GROUP_LABELS[group], "Cash in", "Cash out", "Net"],
            rows: (d?.series ?? []).map((p) => [bucketLabel(p.key, d?.group ?? group, true), formatBDT(p.cashIn), formatBDT(p.cashOut), formatBDT(p.net)]),
          }}
        >
          {d ? <CashFlowChart series={d.series} group={d.group} /> : null}
        </ChartCard>

        <ChartCard
          title="Cash balance"
          subtitle={d ? `End of each ${per} · now ${formatBDT(d.balance)}` : `End of each ${per}`}
          ready={ready}
          refreshing={refreshing}
          emptyText={d && d.series.every((p) => p.balance === null) ? "This period is before the cash book starts." : null}
          table={{
            columns: [GROUP_LABELS[group], "Balance"],
            rows: (d?.series ?? []).filter((p) => p.balance !== null).map((p) => [bucketLabel(p.key, d?.group ?? group, true), formatBDT(p.balance ?? 0)]),
          }}
        >
          {d ? <BalanceChart series={d.series} group={d.group} /> : null}
        </ChartCard>

        <ChartCard
          title="Cash in by category"
          subtitle="Largest first · tap the list icon for every category"
          ready={ready}
          refreshing={refreshing}
          emptyText={d && d.byCategory.in.length === 0 ? "No cash in during this period." : null}
          table={categoryTable(d?.byCategory.in ?? [])}
        >
          {d ? <RankedBars items={foldOthers(d.byCategory.in)} color={colors.cashIn} /> : null}
        </ChartCard>

        <ChartCard
          title="Cash out by category"
          subtitle="Largest first · tap the list icon for every category"
          ready={ready}
          refreshing={refreshing}
          emptyText={d && d.byCategory.out.length === 0 ? "No cash out during this period." : null}
          table={categoryTable(d?.byCategory.out ?? [])}
        >
          {d ? <RankedBars items={foldOthers(d.byCategory.out)} color={colors.cashOut} /> : null}
        </ChartCard>

        <ChartCard
          title="Sales by salesperson"
          subtitle="Finance sales, by the student's CRM in charge"
          ready={ready}
          refreshing={refreshing}
          emptyText={
            d && d.sellers.length === 0 ? (source === "manual" ? "Sales come from Finance. Choose All sources or Sales from Finance to see them." : "No sales in this period.") : null
          }
          table={{
            columns: ["Salesperson", "Sales", "Payments"],
            rows: (d?.sellers ?? []).map((s) => [s.name, formatBDT(s.amount), s.count.toLocaleString()]),
          }}
        >
          {d ? <RankedBars items={d.sellers} color={colors.cashIn} /> : null}
        </ChartCard>
        {can.create ? <View style={{ height: 56 }} /> : null}
      </Screen>
      {can.create ? <Fab label="Record transaction" onPress={() => openEntry()} /> : null}
    </>
  );
}
