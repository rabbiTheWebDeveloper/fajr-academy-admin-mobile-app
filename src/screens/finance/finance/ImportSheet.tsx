import React, { memo, useEffect, useMemo, useState } from "react";
import { FlatList, View, type ListRenderItem } from "react-native";

import { api, errorMessage } from "@/api/client";
import { pickSpreadsheet, shareXlsx, type Cell } from "@/lib/export";
import { formatMonthKey } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { Badge, Banner, Button, Card, Divider, EmptyState, IconChip, IconButton, Row, Sheet, T, TileGrid, toast } from "@/ui";
import { currentMonth, shiftMonth } from "@/screens/finance/lib/finance-shared";
import { groupWestern } from "@/screens/finance/lib/plain-format";

/**
 * "Import Invoices from Excel" (super admin only): the website's ImportExcelModal.tsx. The same sample template,
 * the same column names and checks, the same preview, and the same POST to /api/payments/import-invoices, whose
 * answer lists what was created, skipped as a duplicate, or failed.
 */

interface ParsedRow {
  rowNumber: number;
  studentId: string;
  amount: number;
  month: string;
  status: string;
  notes: string;
  isValid: boolean;
  error?: string;
}

interface ImportDetail {
  rowNumber: number;
  studentId: string;
  studentName: string;
  month: string;
  amount: number;
  status: "created" | "skipped" | "failed";
  invoiceId?: string;
  reason?: string;
}

interface ImportReply {
  success?: boolean;
  message?: string;
  summary?: { total: number; created: number; skipped: number; failed: number };
  details?: ImportDetail[];
}

interface PickedInfo {
  name: string;
  size?: number;
}

/** The website's defaults: new invoices are pending and dated this month unless a row says otherwise */
const DEFAULT_STATUS = "pending";

/** `row[a] || row[b] || …` of the website: the first key with a truthy value */
const firstOf = (row: Record<string, Cell>, keys: string[]): Cell => {
  for (const key of keys) if (row[key]) return row[key];
  return undefined;
};

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Reads the sheet's rows the way the website does: column aliases, a Month cell that Excel stored as a date, the defaults */
function parseRows(records: Record<string, Cell>[], defaultMonth: string): ParsedRow[] {
  return records.map((row, idx) => {
    const studentId = String(firstOf(row, ["Student ID", "studentId", "StudentId", "student_id", "Student Id", "ID", "Id"]) ?? "").trim();
    const rawAmount = firstOf(row, ["Amount", "amount", "Fee", "fee", "Monthly Fee", "Total"]);
    const amount = Number(rawAmount);

    let monthVal = String(firstOf(row, ["Month", "month", "Billing Month", "Date"]) ?? "").trim();
    // A month Excel turned into a date reads as "September 2026" (the date's own calendar month on this phone)
    const monthCell = row["Month"];
    if (monthCell instanceof Date) monthVal = formatMonthKey(`${monthCell.getFullYear()}-${pad2(monthCell.getMonth() + 1)}`);

    const statusVal = String(firstOf(row, ["Status", "status"]) || DEFAULT_STATUS).toLowerCase().trim();
    const notesVal = String(firstOf(row, ["Notes", "notes"]) ?? "").trim();

    let isValid = true;
    let error = "";
    if (!studentId) {
      isValid = false;
      error = "Missing Student ID";
    } else if (Number.isNaN(amount) || amount <= 0) {
      isValid = false;
      error = "Invalid amount (must be > 0)";
    }

    return {
      rowNumber: idx + 1,
      studentId,
      amount: Number.isNaN(amount) ? 0 : amount,
      month: monthVal || defaultMonth,
      status: ["completed", "pending"].includes(statusVal) ? statusVal : "pending",
      notes: notesVal,
      isValid,
      error,
    };
  });
}

/** One row of the import's answer: memoised, because a whole month's import answers with hundreds of them */
const ResultRow = memo(function ResultRow({ item }: { item: ImportDetail }) {
  return (
    <Card padding={12} style={{ gap: 4 }}>
      <Row justify="space-between" gap={8} align="flex-start">
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="mono" numberOfLines={1}>
            {item.rowNumber}. {item.studentId}
          </T>
          <T variant="caption" color="muted" numberOfLines={1}>
            {item.studentName} · {item.month}
          </T>
        </View>
        <View style={{ alignItems: "flex-end", gap: 4 }}>
          <T variant="smallStrong">৳{groupWestern(item.amount)}</T>
          <Badge
            label={item.status.toUpperCase()}
            tone={item.status === "created" ? "success" : item.status === "skipped" ? "warning" : "danger"}
            icon={item.status === "created" ? "check-circle" : item.status === "skipped" ? "alert-triangle" : "x-circle"}
          />
        </View>
      </Row>
      {item.status === "created" ? (
        <T variant="mono" color="success">
          {item.invoiceId}
        </T>
      ) : (
        <T variant="caption" color="muted">
          {item.reason}
        </T>
      )}
    </Card>
  );
});

const resultKey = (item: ImportDetail, index: number) => `${item.rowNumber}-${index}`;
const renderResult: ListRenderItem<ImportDetail> = ({ item }) => <ResultRow item={item} />;

interface Props {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
  /** Student IDs from the list on screen, only used to put a few real IDs in the sample file */
  sampleStudentIds: string[];
}

export default function ImportSheet({ visible, onClose, onSuccess, sampleStudentIds }: Props) {
  const { c } = useTheme();
  const [file, setFile] = useState<PickedInfo | null>(null);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [parseError, setParseError] = useState("");
  const [processing, setProcessing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [sampleBusy, setSampleBusy] = useState(false);
  const [result, setResult] = useState<ImportReply | null>(null);
  const [defaultMonth, setDefaultMonth] = useState(currentMonth);

  const reset = () => {
    setFile(null);
    setRows([]);
    setResult(null);
    setParseError("");
  };

  // The default month is this month at the moment the sheet opens
  useEffect(() => {
    if (visible) setDefaultMonth(currentMonth());
  }, [visible]);

  const validCount = useMemo(() => rows.filter((row) => row.isValid).length, [rows]);

  const downloadSample = async () => {
    setSampleBusy(true);
    try {
      const thisMonth = currentMonth();
      const nextMonth = shiftMonth(thisMonth, 1) ?? thisMonth;
      const invoices: Cell[][] = [
        ["Student ID", "Amount", "Month", "Status", "Notes"],
        [sampleStudentIds[0] || "FJRA-001", 1500, thisMonth, "pending", "Monthly tuition fee invoice"],
        [sampleStudentIds[1] || "STU-2026-002", 2000, thisMonth, "completed", "Tuition fee (Paid)"],
        [sampleStudentIds[2] || "STU-2026-003", 1500, nextMonth, "pending", "Advance fee"],
      ];
      const instructions: Cell[][] = [
        ["Guide", "Requirement", "Details"],
        ["Excel Column Name", "Required / Optional", "Explanation"],
        ["Student ID", "Required", "The unique student ID (e.g. STU-2026-001 or FJRA-001)"],
        ["Amount", "Required", "Numeric fee amount (e.g. 1500)"],
        ["Month", "Recommended", "e.g. 'September 2026' or '2026-09'. Defaults to selected month if empty."],
        ["Status", "Optional", "'pending' or 'completed'. Defaults to pending."],
        ["Notes", "Optional", "Optional memo or description for the invoice"],
        ["DUPLICATE POLICY", "AUTOMATIC", "If an invoice already exists for that student in that month, it will be skipped automatically!"],
      ];
      await shareXlsx(
        [
          { name: "Invoices", rows: invoices, widths: [18, 12, 20, 14, 32] },
          { name: "Instructions", rows: instructions, widths: [22, 22, 60] },
        ],
        "fajr_invoices_sample_template.xlsx"
      );
    } catch {
      toast.error("Failed to download template. Please try again.");
    } finally {
      setSampleBusy(false);
    }
  };

  const pickFile = async () => {
    setParseError("");
    setResult(null);
    setPicking(true);
    try {
      const picked = await pickSpreadsheet();
      if (!picked) return;
      setFile({ name: picked.file.name, size: picked.file.size });
      const first = picked.sheets[0];
      if (!first || first.records.length === 0) {
        setParseError("The uploaded Excel sheet appears to be empty.");
        setRows([]);
        return;
      }
      setRows(parseRows(first.records, defaultMonth));
    } catch {
      setParseError("Could not parse file. Please upload a valid .xlsx, .xls, or .csv file.");
      setRows([]);
    } finally {
      setPicking(false);
    }
  };

  const generate = async () => {
    if (rows.length === 0) return;
    setProcessing(true);
    setParseError("");
    try {
      const items = rows.map((row) => ({ studentId: row.studentId, amount: row.amount, month: row.month || defaultMonth, status: row.status || DEFAULT_STATUS, notes: row.notes }));
      const data = await api.post<ImportReply>("/api/payments/import-invoices", { items, defaultStatus: DEFAULT_STATUS, defaultMonth }, { timeoutMs: 120000 });
      if (!data?.success) throw new Error(data?.message || "Failed to process invoices.");
      setResult(data);
      onSuccess();
    } catch (e) {
      setParseError(errorMessage(e, "Failed to generate invoices."));
    } finally {
      setProcessing(false);
    }
  };

  const summary = result?.summary;
  const details = result?.details ?? [];

  const banners = (
    <>
      <Banner tone="info" icon="shield" title="Duplicate billing safeguard active" message="If a student already has an active invoice for the specified month, it will be automatically skipped to avoid duplicate billing." />
      {parseError ? <Banner tone="danger" message={parseError} /> : null}
    </>
  );

  return (
    <Sheet
      visible={visible}
      onClose={processing ? () => undefined : onClose}
      title="Import Invoices from Excel"
      subtitle="Bulk generate tuition and fee invoices with duplicate prevention."
      full
      // The results bring their own scrolling list, one row per imported line
      scroll={!result}
      // The buttons are stacked, main action on top, each the full width of the sheet: side by side, a narrow phone
      // cut "Generate invoices (N valid)" short and hid the count of valid rows
      footer={
        result ? (
          <>
            <Button
              title="Done & view payments"
              variant="navy"
              block
              onPress={() => {
                onClose();
                reset();
              }}
            />
            <Button title="Import another file" icon="refresh-cw" variant="secondary" block onPress={reset} />
          </>
        ) : (
          <>
            <Button
              title={processing ? "Generating invoices…" : `Generate invoices (${validCount} valid)`}
              icon="file-plus"
              variant="success"
              block
              loading={processing}
              disabled={rows.length === 0 || validCount === 0}
              onPress={() => void generate()}
            />
            <Button title="Cancel" variant="secondary" block disabled={processing} onPress={onClose} />
          </>
        )
      }
    >
      {!result ? (
        <>
          {banners}
          <Card padding={14} style={{ gap: 10 }}>
            <T variant="bodyStrong">Need the format? Download the sample Excel template</T>
            <T variant="small" color="muted">
              Includes formatted columns: Student ID, Amount, Month, Status.
            </T>
            <Button title="Download sample template (.xlsx)" icon="download" variant="outline" size="sm" loading={sampleBusy} onPress={() => void downloadSample()} />
          </Card>

          {!file ? (
            <Card padding={20} onPress={picking ? undefined : () => void pickFile()} style={{ alignItems: "center", gap: 8, borderStyle: "dashed", borderWidth: 2, borderColor: c.borderStrong }}>
              <IconChip icon="upload" tone="success" size={52} />
              <T variant="bodyStrong" center>
                {picking ? "Reading the file…" : "Tap to choose your Excel file"}
              </T>
              <T variant="small" color="muted" center>
                Supports .xlsx, .xls or .csv files with student invoice rows
              </T>
            </Card>
          ) : (
            <Card tone="success" padding={12}>
              <Row gap={10}>
                <IconChip icon="file" tone="success" size={36} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T variant="smallStrong" numberOfLines={1}>
                    {file.name}
                  </T>
                  <T variant="caption" color="muted">
                    {file.size !== undefined ? `${(file.size / 1024).toFixed(1)} KB • ` : ""}
                    {rows.length} rows detected ({validCount} valid)
                  </T>
                </View>
                <IconButton icon="x" accessibilityLabel="Remove file" onPress={reset} />
              </Row>
            </Card>
          )}

          {rows.length > 0 ? (
            <View style={{ gap: 8 }}>
              <Row justify="space-between">
                <T variant="label" color="muted">
                  File preview ({rows.length} rows found)
                </T>
                <T variant="caption" color="muted">
                  First {Math.min(10, rows.length)} rows
                </T>
              </Row>
              <Card padding={0}>
                {rows.slice(0, 10).map((row, index) => (
                  <View key={row.rowNumber} style={{ backgroundColor: row.isValid ? "transparent" : c.dangerSoft }}>
                    {index > 0 ? <Divider /> : null}
                    <View style={{ padding: 12, gap: 4 }}>
                      <Row justify="space-between" gap={8}>
                        <T variant="mono" numberOfLines={1} style={{ flex: 1 }}>
                          {row.rowNumber}. {row.studentId || "Empty"}
                        </T>
                        <T variant="smallStrong" color={row.amount > 0 ? "success" : "danger"}>
                          {row.amount > 0 ? `৳${groupWestern(row.amount)}` : "Invalid"}
                        </T>
                      </Row>
                      <Row gap={8} wrap>
                        <T variant="caption" color="muted">
                          {row.month}
                        </T>
                        <Badge label={row.status.toUpperCase()} tone={row.status === "completed" ? "success" : "warning"} />
                      </Row>
                      {row.notes ? (
                        <T variant="caption" color="muted" numberOfLines={1}>
                          {row.notes}
                        </T>
                      ) : null}
                      {!row.isValid ? (
                        <T variant="caption" color="danger">
                          {row.error}
                        </T>
                      ) : null}
                    </View>
                  </View>
                ))}
              </Card>
              {rows.length > 10 ? (
                <T variant="caption" color="muted" center>
                  + {rows.length - 10} additional rows will be processed.
                </T>
              ) : null}
            </View>
          ) : null}
        </>
      ) : (
        <FlatList
          data={details}
          keyExtractor={resultKey}
          renderItem={renderResult}
          keyboardShouldPersistTaps="handled"
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 18, gap: 8 }}
          initialNumToRender={10}
          windowSize={7}
          ListHeaderComponent={
            <View style={{ gap: 14, marginBottom: 6 }}>
              {banners}
              <TileGrid columns={3} gap={8}>
                <Card tone="success" padding={10} style={{ alignItems: "center" }}>
                  <T variant="caption" color="success">
                    Created
                  </T>
                  <T variant="h2" color="success">
                    {summary?.created ?? 0}
                  </T>
                  <T variant="caption" color="success" center>
                    Invoices generated
                  </T>
                </Card>
                <Card tone="warning" padding={10} style={{ alignItems: "center" }}>
                  <T variant="caption" color="warning">
                    Skipped
                  </T>
                  <T variant="h2" color="warning">
                    {summary?.skipped ?? 0}
                  </T>
                  <T variant="caption" color="warning" center>
                    Already invoiced
                  </T>
                </Card>
                <Card tone="danger" padding={10} style={{ alignItems: "center" }}>
                  <T variant="caption" color="danger">
                    Failed
                  </T>
                  <T variant="h2" color="danger">
                    {summary?.failed ?? 0}
                  </T>
                  <T variant="caption" color="danger" center>
                    Not found / errors
                  </T>
                </Card>
              </TileGrid>

              <Row justify="space-between">
                <T variant="label" color="muted">
                  Import audit results
                </T>
                <T variant="caption" color="muted">
                  {summary?.total ?? details.length} total rows
                </T>
              </Row>
            </View>
          }
          ListEmptyComponent={<EmptyState compact icon="file-text" title="No row results" message="The server did not list any rows for this import." />}
        />
      )}
    </Sheet>
  );
}
