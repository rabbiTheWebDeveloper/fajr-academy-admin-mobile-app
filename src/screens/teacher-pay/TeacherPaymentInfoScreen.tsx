import React, { useCallback, useMemo, useState } from "react";
import { View } from "react-native";

import { errorMessage } from "@/api/client";
import { formatMoney } from "@/lib/format";
import { useDebounced, useFetch } from "@/lib/hooks";
import { Button, ButtonRow, Card, Chip, EmptyState, ErrorState, FilterRow, Screen, SearchBar, SectionHeader, SkeletonList, SkeletonTiles, StatTile, TileGrid, toast } from "@/ui";
import type { PaymentInfoReply, PaymentInfoRow } from "@/screens/teacher-pay/lib/types";
import { ListShell } from "@/screens/teacher-pay/parts/ListShell";
import PaymentRowCard from "@/screens/teacher-pay/payment-info/PaymentRowCard";
import { sharePaymentInfoCsv, sharePaymentInfoExcel, sharePaymentInfoPdf } from "@/screens/teacher-pay/payment-info/exports";

type FilterMode = "all" | "has_account";
type ExportKind = "pdf" | "xlsx" | "csv";

const hasAccount = (row: PaymentInfoRow) => !!row["Account Number"] && String(row["Account Number"]).trim() !== "";

/** Website: /teachers/payment-info — every active teacher's bank details and payout figures, with the bank sheet downloads */
export default function TeacherPaymentInfoScreen() {
  const query = useFetch<PaymentInfoReply>("/api/admin/teacher-payment-info");
  const [search, setSearch] = useState("");
  const searchQuery = useDebounced(search, 200);
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [exporting, setExporting] = useState<ExportKind | null>(null);

  const rawData = useMemo(() => query.data?.data ?? [], [query.data]);

  // Compute filtered & re-indexed list
  const filteredData = useMemo(() => {
    let result = rawData;

    // Filter by Account Number presence if selected
    if (filterMode === "has_account") result = result.filter(hasAccount);

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (row) =>
          String(row["Employee Name"] ?? "").toLowerCase().includes(q) ||
          String(row["Bank Name"] ?? "").toLowerCase().includes(q) ||
          String(row["Account Number"] ?? "").toLowerCase().includes(q) ||
          String(row["Branch Name"] ?? "").toLowerCase().includes(q) ||
          String(row["Routing Number"] ?? "").toLowerCase().includes(q)
      );
    }

    // Re-index SL No
    return result.map((row, idx) => ({ ...row, "SL No": String(idx + 1).padStart(2, "0") }));
  }, [rawData, filterMode, searchQuery]);

  // Stats
  const totalCount = rawData.length;
  const withAccountCount = useMemo(() => rawData.filter(hasAccount).length, [rawData]);
  const totalNetAmount = useMemo(() => filteredData.reduce((acc, r) => acc + (r["Net Amount"] || 0), 0), [filteredData]);

  const runExport = async (kind: ExportKind) => {
    // The website's buttons do nothing on an empty list; say so instead of staying silent
    if (filteredData.length === 0) {
      toast.info("There are no rows to export.");
      return;
    }
    setExporting(kind);
    try {
      if (kind === "pdf") await sharePaymentInfoPdf(filteredData);
      else if (kind === "xlsx") await sharePaymentInfoExcel(filteredData);
      else await sharePaymentInfoCsv(filteredData);
    } catch (e) {
      toast.error(errorMessage(e, "Could not create the file."));
    } finally {
      setExporting(null);
    }
  };

  const renderItem = useCallback(({ item }: { item: PaymentInfoRow }) => <PaymentRowCard row={item} />, []);

  if (query.loading && !query.data) {
    return (
      <Screen>
        <SkeletonTiles count={3} />
        <SkeletonList count={4} lines={3} />
      </Screen>
    );
  }
  if (query.error && !query.data) {
    return (
      <Screen onRefresh={query.refresh} refreshing={query.refreshing}>
        <ErrorState title="Failed to load data" message={query.error} onRetry={query.retry} />
      </Screen>
    );
  }

  const header = (
    <>
      <SectionHeader title="Teachers Payment Info" subtitle="Manage teacher bank accounts, routing numbers, and download payment statements." icon="credit-card" />

      {/* Three tiles in a row leave a phone too little room for the labels: the two counts share a row and the sum gets its own */}
      <View style={{ gap: 10 }}>
        <TileGrid columns={2} gap={10}>
          <StatTile label="Total Active Teachers" value={totalCount} icon="users" gradient="blue" />
          <StatTile label="With Account Number" value={withAccountCount} icon="check-circle" gradient="emerald" />
        </TileGrid>
        <StatTile label="Total Net Amount (Filtered)" value={formatMoney(totalNetAmount)} icon="grid" gradient="violet" />
      </View>

      <Card style={{ gap: 12 }}>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search name, account..." />
        <FilterRow>
          <Chip label="All Teachers" count={rawData.length} selected={filterMode === "all"} onPress={() => setFilterMode("all")} />
          <Chip label="Has Account Number Only" icon="check-circle" count={withAccountCount} selected={filterMode === "has_account"} onPress={() => setFilterMode("has_account")} />
        </FilterRow>
        <ButtonRow>
          <Button title="CSV" icon="file-text" variant="secondary" size="sm" style={{ flexGrow: 1 }} loading={exporting === "csv"} disabled={exporting !== null} onPress={() => void runExport("csv")} />
          <Button title="Excel" icon="grid" variant="secondary" size="sm" style={{ flexGrow: 1 }} loading={exporting === "xlsx"} disabled={exporting !== null} onPress={() => void runExport("xlsx")} />
          <Button title="PDF" icon="download" size="sm" style={{ flexGrow: 1 }} loading={exporting === "pdf"} disabled={exporting !== null} onPress={() => void runExport("pdf")} />
        </ButtonRow>
      </Card>
    </>
  );

  return (
    <ListShell
      data={filteredData}
      renderItem={renderItem}
      keyExtractor={(item, index) => `${item["SL No"]}-${item["Employee Name"]}-${index}`}
      header={header}
      empty={
        <Card>
          <EmptyState
            icon="file-text"
            title="No records match your view"
            message={filterMode === "has_account" ? "No teachers currently have an Account Number saved." : "No teacher records found matching your search."}
            compact
          />
        </Card>
      }
      refreshing={query.refreshing}
      onRefresh={query.refresh}
    />
  );
}
