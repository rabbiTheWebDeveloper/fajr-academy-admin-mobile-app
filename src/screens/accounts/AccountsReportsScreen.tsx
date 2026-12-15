import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";

import { errorMessage } from "@/api/client";
import { useRouteParams } from "@/navigation/nav";
import { AccountsProvider, useAccounts } from "@/screens/accounts/AccountsContext";
import { buildReportDoc } from "@/screens/accounts/lib/reportDoc";
import { exportExcel, exportPdf, printReport } from "@/screens/accounts/lib/reportExport";
import { allowedGroups, autoGroup, type Granularity, type ReportData, type ReportType } from "@/screens/accounts/lib/shared";
import { AccountsHeader, GroupToggle } from "@/screens/accounts/parts/AccountsHeader";
import { SetupBanner } from "@/screens/accounts/parts/Overview";
import { ReportView } from "@/screens/accounts/parts/ReportView";
import { useAccountsData } from "@/screens/accounts/useAccountsData";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Button, ButtonRow, Card, ErrorState, Fab, IconChip, Screen, Skeleton, T, toast, type IconName } from "@/ui";

/** The website's /accounts/reports (ReportsPage.tsx): statements and summaries, printable and exportable. */
export default function AccountsReportsScreen() {
  return (
    <AccountsProvider>
      <Reports />
    </AccountsProvider>
  );
}

const REPORTS: { id: ReportType; title: string; description: string; icon: IconName }[] = [
  { id: "statement", title: "Income & expense statement", description: "Cash in and cash out by category, compared with the previous period.", icon: "file-text" },
  { id: "cashflow", title: "Cash flow summary", description: "Cash in, cash out and the balance at the end of each day, week or month.", icon: "calendar" },
  { id: "sales", title: "Sales report", description: "Finance sales by salesperson, payment type and method, with refunds.", icon: "trending-up" },
];

type Exporting = "print" | "pdf" | "excel" | null;

function Reports() {
  const { c } = useTheme();
  const { period, version, can, openEntry, reloadShared } = useAccounts();
  const params = useRouteParams<{ report?: string }>();
  const [report, setReport] = useState<ReportType>(() => REPORTS.find((r) => r.id === params.report)?.id ?? "statement");
  const [groupChoice, setGroupChoice] = useState<Granularity | null>(null);
  const [exporting, setExporting] = useState<Exporting>(null);

  const allowed = allowedGroups(period);
  const group = groupChoice && allowed.includes(groupChoice) ? groupChoice : autoGroup(period);
  const res = useAccountsData<ReportData>("/reports", { type: report, from: period.from, to: period.to, group: report === "cashflow" ? group : undefined }, version);
  // While another report type loads, the previous one's data must not be drawn with this one's layout
  const data = res.data?.type === report ? res.data : null;
  const doc = useMemo(() => (data ? buildReportDoc(data) : null), [data]);

  const run = async (kind: Exclude<Exporting, null>) => {
    if (!doc) return;
    setExporting(kind);
    try {
      if (kind === "excel") await exportExcel(doc);
      else if (kind === "pdf") await exportPdf(doc);
      else await printReport(doc);
    } catch (e) {
      toast.error(`Could not create the ${kind === "excel" ? "Excel file" : "PDF"}: ${errorMessage(e)}`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <>
      <Screen
        onRefresh={async () => {
          await Promise.all([res.refresh(), reloadShared()]);
        }}
        refreshing={res.refreshing}
      >
        <AccountsHeader
          current="AccountsReports"
          subtitle="Statements and summaries in Bangladeshi Taka, ready to print or export to PDF and Excel."
          hideExport
          filters={report === "cashflow" ? <GroupToggle value={group} allowed={allowed} onChange={setGroupChoice} /> : null}
        />
        <SetupBanner />

        <View accessibilityRole="tablist" style={{ gap: 10 }}>
          {REPORTS.map((r) => {
            const active = report === r.id;
            return (
              <Pressable
                key={r.id}
                onPress={() => setReport(r.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "flex-start",
                  gap: 12,
                  padding: 14,
                  borderRadius: radius.lg,
                  borderWidth: active ? 2 : 1,
                  borderColor: active ? c.primary : c.border,
                  backgroundColor: c.surface,
                  opacity: pressed ? 0.85 : 1,
                })}
              >
                <IconChip icon={r.icon} tone="primary" size={40} />
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong" color={active ? "primary" : "text"}>
                    {r.title}
                  </T>
                  <T variant="small" color="muted">
                    {r.description}
                  </T>
                </View>
              </Pressable>
            );
          })}
        </View>

        <Card style={{ gap: 16 }}>
          <ButtonRow>
            <Button title="Print" icon="printer" variant="outline" size="sm" loading={exporting === "print"} disabled={!doc || exporting !== null} onPress={() => void run("print")} />
            <Button title="Excel" icon="grid" variant="outline" size="sm" loading={exporting === "excel"} disabled={!doc || exporting !== null} onPress={() => void run("excel")} />
            <Button title="Download PDF" icon="download" size="sm" loading={exporting === "pdf"} disabled={!doc || exporting !== null} onPress={() => void run("pdf")} />
          </ButtonRow>

          {res.error && !doc ? (
            <ErrorState compact title="Could not build the report" message={res.error} onRetry={res.retry} />
          ) : !doc ? (
            <View style={{ gap: 12 }} accessibilityLabel="Loading">
              <Skeleton height={64} rounded={12} />
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} width="48%" height={58} rounded={12} style={{ flexGrow: 1 }} />
                ))}
              </View>
              <Skeleton height={220} rounded={12} />
            </View>
          ) : (
            <View style={{ opacity: res.loading ? 0.6 : 1 }}>
              <ReportView doc={doc} />
            </View>
          )}
        </Card>
        {can.create ? <View style={{ height: 56 }} /> : null}
      </Screen>
      {can.create ? <Fab label="Record transaction" onPress={() => openEntry()} /> : null}
    </>
  );
}
