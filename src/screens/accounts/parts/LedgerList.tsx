import React, { useRef, useState } from "react";
import { View } from "react-native";

import { copyText } from "@/lib/device";
import { useNav } from "@/navigation/nav";
import { useAccounts } from "@/screens/accounts/AccountsContext";
import type { Pagination as PageInfo } from "@/screens/accounts/api";
import { formatBDT, formatDay, type LedgerRow } from "@/screens/accounts/lib/shared";
import { Badge, Banner, Button, Card, EmptyState, ErrorState, IconButton, IconChip, InfoGrid, Pagination, Row, Sheet, SkeletonList, T } from "@/ui";

/** Mirrors the website's LedgerTable.tsx: the ledger as one card per movement, with its running balance. */

interface Props {
  rows: LedgerRow[] | null;
  loading: boolean;
  error: string;
  onRetry: () => void;
  /** The Payment list shows the method on every card (the website's "full" table) */
  full?: boolean;
  pagination: PageInfo | null;
  onPage: (page: number) => void;
  emptyText: string;
}

export function LedgerList({ rows, loading, error, onRetry, full, pagination, onPage, emptyText }: Props) {
  const { can, openEntry, requestDelete } = useAccounts();
  const nav = useNav();
  const [open, setOpen] = useState<LedgerRow | null>(null);

  if (error && !rows) return <ErrorState compact title="Could not load the cash book" message={error} onRetry={onRetry} />;
  if (!rows) return <SkeletonList count={5} />;

  return (
    <View style={{ gap: 10 }}>
      {error ? (
        <Banner tone="danger" message={error}>
          <Button title="Retry" size="sm" variant="secondary" icon="refresh-cw" onPress={onRetry} />
        </Banner>
      ) : null}

      {rows.length === 0 ? (
        <EmptyState icon="inbox" title="No transactions" message={emptyText} actionLabel={can.create ? "Record transaction" : undefined} onAction={can.create ? () => openEntry() : undefined} compact />
      ) : (
        <View style={{ gap: 10, opacity: loading ? 0.6 : 1 }}>
          {rows.map((row) => (
            <LedgerCard key={row.id} row={row} full={!!full} onPress={setOpen} />
          ))}
        </View>
      )}

      {pagination && pagination.totalPages > 1 ? <Pagination page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} onChange={onPage} /> : null}

      <LedgerDetailSheet
        row={open}
        canUpdate={can.update}
        canDelete={can.delete}
        onClose={() => setOpen(null)}
        onEdit={(row) => {
          setOpen(null);
          setTimeout(() => openEntry({ row }), 60);
        }}
        onDelete={(row) => {
          setOpen(null);
          setTimeout(() => requestDelete(row), 60);
        }}
        onOpenFinance={() => {
          setOpen(null);
          nav.go("Finance");
        }}
      />
    </View>
  );
}

const LedgerCard = React.memo(function LedgerCard({ row, full, onPress }: { row: LedgerRow; full: boolean; onPress: (row: LedgerRow) => void }) {
  const isIn = row.direction === "in";
  const fromFinance = row.kind !== "manual";
  const details = [row.party, row.partyCode, row.soldBy && `sold by ${row.soldBy}`].filter(Boolean).join(" · ");
  const second = details || (full ? "" : row.methodLabel);

  return (
    <Card padding={14} onPress={() => onPress(row)} style={{ gap: 10 }}>
      <Row align="flex-start" gap={12}>
        <IconChip icon={isIn ? "arrow-down-left" : "arrow-up-right"} tone={isIn ? "primary" : "warning"} size={38} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T variant="bodyStrong" numberOfLines={2}>
            {row.description}
          </T>
          {second ? (
            <T variant="small" color="muted" numberOfLines={1}>
              {second}
            </T>
          ) : null}
        </View>
        <View style={{ alignItems: "flex-end", gap: 2 }}>
          <T variant="bodyStrong" color={isIn ? "primary" : "warning"}>
            {isIn ? "+" : "−"}
            {formatBDT(row.amount)}
          </T>
          <T variant="caption" color={row.balance < 0 ? "danger" : "faint"}>
            Bal {formatBDT(row.balance)}
          </T>
        </View>
      </Row>
      <Row gap={6} wrap>
        <T variant="caption" color="muted">
          {formatDay(row.date)}
        </T>
        <T variant="mono" color="muted" style={{ fontSize: 11 }}>
          {row.reference}
        </T>
        <Badge label={row.categoryName} tone={isIn ? "primary" : "warning"} />
        {fromFinance ? <Badge label={row.kind === "refund" ? "Refund" : "Sale"} tone="violet" icon="link-2" /> : null}
        {full ? <Badge label={row.methodLabel} tone="neutral" /> : null}
      </Row>
    </Card>
  );
});

function LedgerDetailSheet({
  row,
  canUpdate,
  canDelete,
  onClose,
  onEdit,
  onDelete,
  onOpenFinance,
}: {
  row: LedgerRow | null;
  canUpdate: boolean;
  canDelete: boolean;
  onClose: () => void;
  onEdit: (row: LedgerRow) => void;
  onDelete: (row: LedgerRow) => void;
  onOpenFinance: () => void;
}) {
  // Keep showing the last row while the sheet slides away
  const last = useRef<LedgerRow | null>(row);
  if (row) last.current = row;
  const r = last.current;
  if (!r) return null;

  const isIn = r.direction === "in";
  const fromFinance = r.kind !== "manual";
  const actions = fromFinance ? (
    <Button title="Open Finance" icon="external-link" variant="outline" block onPress={onOpenFinance} />
  ) : canUpdate || canDelete ? (
    <Row>
      {canUpdate ? <Button title="Edit" icon="edit-2" style={{ flex: 1 }} block onPress={() => onEdit(r)} /> : null}
      {canDelete ? <Button title="Delete" icon="trash-2" variant="dangerSoft" style={{ flex: 1 }} block onPress={() => onDelete(r)} /> : null}
    </Row>
  ) : undefined;

  return (
    <Sheet visible={!!row} onClose={onClose} title={r.description} subtitle={`${isIn ? "Cash in" : "Cash out"} · ${formatDay(r.date)}`} footer={actions}>
      <Row justify="space-between">
        <T variant="h1" color={isIn ? "primary" : "warning"}>
          {isIn ? "+" : "−"}
          {formatBDT(r.amount)}
        </T>
        <Row gap={4}>
          <T variant="mono" color="muted">
            {r.reference}
          </T>
          {r.reference !== "—" ? <IconButton icon="copy" size={36} accessibilityLabel="Copy reference" onPress={() => void copyText(r.reference, "Reference copied")} /> : null}
        </Row>
      </Row>
      <Row gap={6} wrap>
        <Badge label={r.categoryName} tone={isIn ? "primary" : "warning"} />
        <Badge label={r.kind === "manual" ? "Cash book" : r.kind === "refund" ? "Refund from Finance" : "Sale from Finance"} tone={fromFinance ? "violet" : "neutral"} icon={fromFinance ? "link-2" : "book-open"} />
      </Row>
      <InfoGrid
        items={[
          { label: fromFinance ? "Student" : isIn ? "Received from" : "Paid to", value: r.party },
          { label: "Student ID", value: r.partyCode, mono: true },
          { label: "Sold by", value: r.soldBy },
          { label: "Method", value: r.methodLabel },
          { label: "Balance after", value: formatBDT(r.balance) },
          { label: "Recorded by", value: r.createdBy },
          { label: "Notes", value: r.notes, full: true },
        ]}
      />
      {r.partyCode ? <Button title="Copy student ID" icon="copy" variant="secondary" size="sm" onPress={() => void copyText(r.partyCode, "Student ID copied")} /> : null}
      {fromFinance ? <Banner tone="info" message="Sales come from the Finance page. Change them there." /> : null}
    </Sheet>
  );
}
