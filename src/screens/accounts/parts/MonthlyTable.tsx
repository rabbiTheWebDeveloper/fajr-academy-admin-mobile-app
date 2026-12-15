import React from "react";
import { Pressable, View } from "react-native";

import { useAccounts } from "@/screens/accounts/AccountsContext";
import { bucketLabel, endOfMonth, formatBDT, type MonthlyData } from "@/screens/accounts/lib/shared";
import type { AccountsData } from "@/screens/accounts/useAccountsData";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Card, Divider, ErrorState, Icon, Row, SectionHeader, Skeleton, T } from "@/ui";

/** Mirrors the website's MonthlyTable.tsx: the cash book month by month. Picking a month shows its ledger. */
export function MonthlyTable({ monthly }: { monthly: AccountsData<MonthlyData> }) {
  const { c } = useTheme();
  const { period, setPeriod } = useAccounts();
  const rows = monthly.data?.rows ?? null;

  return (
    <Card style={{ gap: 12 }}>
      <SectionHeader title="Month by month" subtitle="Choose a month to see its ledger" icon="calendar" />
      {monthly.error && !rows ? (
        <ErrorState compact title="Could not load the months" message={monthly.error} onRetry={monthly.retry} />
      ) : rows === null ? (
        <View style={{ gap: 10 }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={52} rounded={12} />
          ))}
        </View>
      ) : rows.length === 0 ? (
        <View style={{ alignItems: "center", gap: 6, paddingVertical: 16 }}>
          <Icon name="calendar" size={26} color={c.textFaint} />
          <T variant="bodyStrong">No months yet</T>
          <T variant="small" color="muted" center>
            Each month appears here once it has a cash movement.
          </T>
        </View>
      ) : (
        <View style={{ opacity: monthly.loading ? 0.6 : 1 }}>
          {rows.map((row, index) => {
            const from = `${row.month}-01`;
            const to = endOfMonth(from);
            const selected = period.from === from && period.to === to;
            return (
              <View key={row.month}>
                {index > 0 ? <Divider /> : null}
                <Pressable
                  onPress={() => setPeriod({ from, to })}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  android_ripple={{ color: c.border }}
                  style={{ paddingVertical: 10, paddingHorizontal: 8, marginHorizontal: -8, borderRadius: radius.sm, backgroundColor: selected ? c.primarySoft : "transparent", gap: 4 }}
                >
                  <Row justify="space-between" gap={10}>
                    <Row gap={6} style={{ flex: 1 }}>
                      <T variant="bodyStrong" color={selected ? "primary" : "text"}>
                        {bucketLabel(from, "month", true)}
                      </T>
                      {selected ? <Icon name="check" size={14} color={c.primary} /> : null}
                    </Row>
                    <View style={{ alignItems: "flex-end" }}>
                      <T variant="bodyStrong">{formatBDT(row.balance)}</T>
                      <T variant="caption" color="faint">
                        Balance at month end
                      </T>
                    </View>
                  </Row>
                  <Row justify="space-between" gap={10}>
                    <T variant="small" color="primary" style={{ flexShrink: 1 }}>
                      In {formatBDT(row.cashIn)}
                    </T>
                    <T variant="small" color="warning" style={{ flexShrink: 1 }}>
                      Out {formatBDT(row.cashOut)}
                    </T>
                    <T variant="caption" color="faint">
                      {row.entries} {row.entries === 1 ? "entry" : "entries"}
                    </T>
                  </Row>
                </Pressable>
              </View>
            );
          })}
        </View>
      )}
    </Card>
  );
}
