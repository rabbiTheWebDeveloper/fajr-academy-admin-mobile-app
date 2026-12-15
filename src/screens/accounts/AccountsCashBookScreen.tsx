import React, { useState } from "react";
import { View } from "react-native";

import { useNav } from "@/navigation/nav";
import { AccountsProvider, useAccounts } from "@/screens/accounts/AccountsContext";
import type { LedgerData, MonthlyData, SummaryData } from "@/screens/accounts/lib/shared";
import { AccountsHeader } from "@/screens/accounts/parts/AccountsHeader";
import { LedgerList } from "@/screens/accounts/parts/LedgerList";
import { MonthlyTable } from "@/screens/accounts/parts/MonthlyTable";
import { CategoryBreakdown, SetupBanner, SummaryTiles } from "@/screens/accounts/parts/Overview";
import { QuickEntry } from "@/screens/accounts/parts/QuickEntry";
import { useAccountsData } from "@/screens/accounts/useAccountsData";
import { Button, Card, Fab, Screen, Segmented, T } from "@/ui";

/** The website's /accounts/payment-dashboard (CashBookDashboard.tsx): the cash book with its running balance. */
export default function AccountsCashBookScreen() {
  return (
    <AccountsProvider>
      <CashBook />
    </AccountsProvider>
  );
}

type Tab = "all" | "in" | "out";
const PAGE_SIZE = 25;

function CashBook() {
  const nav = useNav();
  const { period, version, can, openEntry, reloadShared } = useAccounts();
  const summary = useAccountsData<SummaryData>("/summary", { from: period.from, to: period.to }, version);
  const monthly = useAccountsData<MonthlyData>("/monthly", undefined, version);

  const [tab, setTab] = useState<Tab>("all");
  const direction = tab === "all" ? undefined : tab;
  // Page number resets whenever the period or tab changes, also in the paging itself (during the render, so still one
  // request), so going back to an earlier period or tab never brings back the page that was open under it
  const filterKey = `${period.from}|${period.to}|${tab}`;
  const [paging, setPaging] = useState({ key: filterKey, page: 1 });
  if (paging.key !== filterKey) setPaging({ key: filterKey, page: 1 });
  const page = paging.key === filterKey ? paging.page : 1;
  const ledger = useAccountsData<LedgerData>("/entries", { from: period.from, to: period.to, sort: "asc", limit: PAGE_SIZE, page, direction }, version);

  return (
    <>
      <Screen
        onRefresh={async () => {
          await Promise.all([summary.refresh(), ledger.reload(), monthly.reload(), reloadShared()]);
        }}
        refreshing={summary.refreshing}
      >
        <AccountsHeader current="AccountsCashBook" subtitle="Every cash movement in Bangladeshi Taka, with a running balance." exportParams={{ direction }} />
        <SetupBanner />
        <View style={{ opacity: summary.loading && summary.data ? 0.6 : 1 }}>
          <SummaryTiles summary={summary.data} error={summary.error} onRetry={summary.retry} />
        </View>

        <Card style={{ gap: 12 }}>
          <T variant="title">Ledger</T>
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: "all", label: "All" },
              { value: "in", label: "Cash in" },
              { value: "out", label: "Cash out" },
            ]}
          />
          <LedgerList
            rows={ledger.data?.rows ?? null}
            loading={ledger.loading}
            error={ledger.error}
            onRetry={ledger.retry}
            pagination={ledger.pagination}
            onPage={(p) => setPaging({ key: filterKey, page: p })}
            emptyText="Nothing was received or paid in this period. Sales from Finance appear here on their own."
          />
          {/* A fresh params object: a Payment list already in the stack starts over unfiltered, like the website's link */}
          <Button title="Search and filter in Payment list" iconRight="arrow-right" variant="ghost" size="sm" onPress={() => nav.go("AccountsPaymentList", {})} />
        </Card>

        <CategoryBreakdown direction="in" items={summary.data?.byCategory.in ?? null} loading={summary.loading} />
        <CategoryBreakdown direction="out" items={summary.data?.byCategory.out ?? null} loading={summary.loading} />
        <QuickEntry />
        <MonthlyTable monthly={monthly} />
        {can.create ? <View style={{ height: 56 }} /> : null}
      </Screen>
      {can.create ? <Fab label="Record transaction" onPress={() => openEntry()} /> : null}
    </>
  );
}
