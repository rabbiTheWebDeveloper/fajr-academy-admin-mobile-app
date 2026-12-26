import React, { useCallback, useMemo, useState } from "react";
import { View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { academyMonthKey, formatMoney, formatMonthKey } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useNav } from "@/navigation/nav";
import { useTheme } from "@/theme/ThemeContext";
import { Badge, Button, ButtonRow, Card, Col, EmptyState, ErrorState, Fab, IconButton, InfoGrid, MonthPicker, Row, Screen, Select, SectionHeader, Sheet, SkeletonList, T, toast } from "@/ui";
import { pickAndUploadSalaries, shareUploadTemplate, type BulkUploadResult } from "@/screens/teacher-pay/reports/bulk";
import { formFromReportRow, newSalaryForm, salaryPayload, type SalaryForm } from "@/screens/teacher-pay/lib/salary-form";
import type { SalaryMutationReply, SalaryReportReply, SalaryReportRow, TeacherChoicesReply } from "@/screens/teacher-pay/lib/types";
import { ListShell } from "@/screens/teacher-pay/parts/ListShell";
import SalaryFormSheet from "@/screens/teacher-pay/parts/SalaryFormSheet";
import ReportRowCard from "@/screens/teacher-pay/reports/ReportRowCard";
import { SORT_OPTIONS, reportTotals, shareReportCsv, shareReportExcel, shareReportPdf, sortReport, type SortDirection, type SortField } from "@/screens/teacher-pay/reports/report";

type ExportKind = "pdf" | "xlsx" | "csv";

/**
 * Website: /teachers/salary/reports — each active teacher's month: classes, students, fees, salary and performance.
 * As on the website, everyone who can open the page may generate salary records from it (the page and
 * /api/admin/teacher-salary check no further permission).
 */
export default function TeacherSalaryReportsScreen() {
  const { c } = useTheme();
  const nav = useNav();
  const [month, setMonth] = useState(academyMonthKey);
  const report = useFetch<SalaryReportReply>("/api/reports/teacher-salary", { month });

  // Sorting state: default highest student wise
  const [sortField, setSortField] = useState<SortField>("totalStudents");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  const [formOpen, setFormOpen] = useState(false);
  const [formInitial, setFormInitial] = useState<SalaryForm>(() => newSalaryForm("", academyMonthKey()));
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [exporting, setExporting] = useState<ExportKind | null>(null);
  // As on the website, the teacher list is (re)loaded each time the form opens
  const teachersQuery = useFetch<TeacherChoicesReply>("/api/admin/teacher-salary/teachers", undefined, { enabled: formOpen, refetchOnFocus: false });
  const teachers = useMemo(() => teachersQuery.data?.teachers ?? [], [teachersQuery.data]);

  const reportData = useMemo(() => report.data?.data ?? [], [report.data]);
  // Locked = finished month under 90%; Unlocked = everything that is not locked (90%+, released or paid)
  const [lockFilter, setLockFilter] = useState<"all" | "locked" | "unlocked">("all");
  const displayData = useMemo(
    () => sortReport(reportData, sortField, sortDirection).filter((row) => lockFilter === "all" || (lockFilter === "locked" ? row.lockState === "locked" : row.lockState !== "locked")),
    [reportData, sortField, sortDirection, lockFilter]
  );
  const lockedCount = useMemo(() => displayData.filter((row) => row.lockState === "locked").length, [displayData]);
  const [uploading, setUploading] = useState(false);
  const [upload, setUpload] = useState<{ message: string; results: BulkUploadResult[] } | null>(null);

  const runUpload = async () => {
    setUploading(true);
    try {
      const res = await pickAndUploadSalaries(month);
      if (!res) return;
      setUpload(res);
      if (res.created > 0) void report.reload();
    } catch (e) {
      toast.error(errorMessage(e, "Could not read the Excel file. Please use the downloaded template (.xlsx)."));
    } finally {
      setUploading(false);
    }
  };
  const totals = useMemo(() => reportTotals(displayData), [displayData]);

  // While another month loads (or failed to), the rows on hand belong to the previous month: do not show them
  const stale = report.loading || !!report.error;

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
  };

  const openCreate = () => {
    setFormInitial(newSalaryForm(teachers[0]?._id || "", month));
    setServerError("");
    setFormOpen(true);
  };

  const openCreateRow = useCallback(
    (row: SalaryReportRow) => {
      setFormInitial(formFromReportRow(row, month));
      setServerError("");
      setFormOpen(true);
    },
    [month]
  );

  const submitForm = async (form: SalaryForm) => {
    setSubmitting(true);
    setServerError("");
    try {
      const reply = await api.post<SalaryMutationReply>("/api/admin/teacher-salary", salaryPayload(form));
      if (reply.success === false) throw new Error(reply.message || "Failed to save salary record");
      toast.success("Salary record created successfully as pending!");
      setFormOpen(false);
      void report.reload();
    } catch (e) {
      const message = errorMessage(e, "Failed to save salary record");
      setServerError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const runExport = async (kind: ExportKind) => {
    setExporting(kind);
    try {
      if (kind === "pdf") await shareReportPdf(displayData, totals, month);
      else if (kind === "xlsx") await shareReportExcel(displayData, month);
      else await shareReportCsv(displayData, month);
    } catch (e) {
      toast.error(errorMessage(e, "Could not create the file."));
    } finally {
      setExporting(null);
    }
  };

  const renderItem = useCallback(({ item }: { item: SalaryReportRow }) => <ReportRowCard row={item} onGenerate={openCreateRow} />, [openCreateRow]);

  if (report.loading && !report.data) {
    return (
      <Screen>
        <MonthPicker value={month} onChange={setMonth} />
        <SkeletonList count={4} lines={3} />
      </Screen>
    );
  }
  if (report.error && !report.data) {
    return (
      <Screen onRefresh={report.refresh} refreshing={report.refreshing}>
        <MonthPicker value={month} onChange={setMonth} />
        <ErrorState title="Could not load the salary report" message={report.error} onRetry={report.retry} />
      </Screen>
    );
  }

  const sortLabel = SORT_OPTIONS.find((o) => o.value === sortField)?.label ?? "";

  const header = (
    <>
      <SectionHeader
        title="Teacher Salary Report"
        subtitle="Monthly breakdown of teacher salaries, student payments, and performance."
        icon="dollar-sign"
        action={<Button title="Salaries" icon="arrow-left" variant="ghost" size="sm" onPress={() => nav.go("TeacherSalaries")} accessibilityLabel="Back to Salaries" />}
      />
      <MonthPicker value={month} onChange={setMonth} />

      <Card style={{ gap: 12 }}>
        <Row gap={8}>
          <Select<SortField>
            compact
            icon="bar-chart-2"
            title="Sort by"
            value={sortField}
            options={SORT_OPTIONS}
            onChange={handleSort}
            containerStyle={{ flex: 1 }}
            searchable={false}
          />
          <IconButton
            icon={sortDirection === "asc" ? "arrow-up" : "arrow-down"}
            color={c.primary}
            background={c.primarySoft}
            accessibilityLabel={`Sorted by ${sortLabel}, ${sortDirection === "asc" ? "lowest first" : "highest first"}. Tap to reverse`}
            onPress={() => setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"))}
          />
        </Row>
        <ButtonRow>
          <Button title="PDF" icon="file-text" variant="dangerSoft" size="sm" style={{ flexGrow: 1 }} loading={exporting === "pdf"} disabled={exporting !== null || stale} onPress={() => void runExport("pdf")} />
          <Button title="Excel" icon="grid" variant="secondary" size="sm" style={{ flexGrow: 1 }} loading={exporting === "xlsx"} disabled={exporting !== null || stale} onPress={() => void runExport("xlsx")} />
          <Button title="CSV" icon="download" variant="secondary" size="sm" style={{ flexGrow: 1 }} loading={exporting === "csv"} disabled={exporting !== null || stale} onPress={() => void runExport("csv")} />
        </ButtonRow>
        <Select<"all" | "locked" | "unlocked">
          compact
          icon="lock"
          title="Salary lock"
          value={lockFilter}
          onChange={setLockFilter}
          searchable={false}
          options={[
            { value: "all", label: "Lock: All" },
            { value: "locked", label: "Locked" },
            { value: "unlocked", label: "Unlocked" },
          ]}
        />
        <ButtonRow>
          <Button title="Upload Template" icon="download" variant="outline" size="sm" style={{ flexGrow: 1 }} disabled={stale} onPress={() => void shareUploadTemplate(reportData, month).catch((e) => toast.error(errorMessage(e)))} />
          <Button title="Upload Excel" icon="upload" variant="navy" size="sm" style={{ flexGrow: 1 }} loading={uploading} onPress={() => void runUpload()} />
        </ButtonRow>
      </Card>

      {reportData.length > 0 && !stale ? (
        <Card style={{ gap: 12 }}>
          <T variant="title">Total · {formatMonthKey(month)}</T>
          <InfoGrid
            items={[
              { label: "Class", value: String(totals.totalClassesSum) },
              { label: "Student", value: String(totals.totalStudentsSum) },
              { label: "Paid Count", value: String(totals.totalPaidCountSum) },
              { label: "Base", value: formatMoney(totals.totalBaseSalarySum) },
              { label: "Paid Amt", value: <T variant="bodyStrong" color="success">{formatMoney(totals.totalPaidAmtSum)}</T> },
              { label: "Due Amt", value: <T variant="bodyStrong" color="danger">{formatMoney(totals.totalDueAmtSum)}</T> },
              { label: "Total Salary", value: <T variant="h2">{formatMoney(totals.totalCalculatedSalarySum)}</T>, full: true },
            ]}
          />
        </Card>
      ) : null}

      {!stale ? (
        <T variant="smallStrong" color="muted">
          {displayData.length} teacher{displayData.length === 1 ? "" : "s"}{lockedCount ? ` · ${lockedCount} locked` : ""} · sorted by {sortLabel} ({sortDirection === "asc" ? "lowest first" : "highest first"})
        </T>
      ) : null}
    </>
  );

  return (
    <View style={{ flex: 1 }}>
      <ListShell
        data={stale ? [] : displayData}
        renderItem={renderItem}
        keyExtractor={(item, index) => item._id || `${item.teacherId}-${index}`}
        header={header}
        empty={
          report.loading ? (
            <SkeletonList count={3} lines={3} />
          ) : report.error ? (
            <Card>
              <ErrorState compact title="Could not load the salary report" message={report.error} onRetry={report.retry} />
            </Card>
          ) : (
            <Card>
              <EmptyState icon="bar-chart-2" title="No data found for this month." message="Only active teachers appear in the report." compact />
            </Card>
          )
        }
        refreshing={report.refreshing}
        onRefresh={report.refresh}
        fabSpace
      />

      <Fab label="Generate Record" onPress={openCreate} />

      <Sheet visible={!!upload} onClose={() => setUpload(null)} title="Bulk upload result" subtitle={upload?.message} full footer={<Button title="Close" variant="secondary" onPress={() => setUpload(null)} block />}>
        <Col gap={8}>
          {(upload?.results ?? []).map((r) => (
            <Card key={`${r.row}-${r.teacherId}`} padding={10} tone={r.success ? "success" : "danger"}>
              <Row gap={8} justify="space-between">
                <T variant="smallStrong" style={{ flex: 1 }} numberOfLines={1}>
                  Row {r.row} · {r.teacherId || "—"}
                </T>
                <Badge label={r.month || "—"} tone="neutral" />
              </Row>
              <T variant="caption" color={r.success ? "success" : "danger"}>
                {r.message}
              </T>
            </Card>
          ))}
        </Col>
      </Sheet>

      <SalaryFormSheet
        visible={formOpen}
        onClose={() => setFormOpen(false)}
        mode="create"
        initial={formInitial}
        teachers={teachers}
        teachersLoading={teachersQuery.loading}
        teachersError={teachersQuery.error}
        onRetryTeachers={teachersQuery.retry}
        preselectFirstTeacher
        amountLabel="Final Salary Amount (BDT)"
        notesPlaceholder="Reference, adjustments reasons..."
        submitting={submitting}
        serverError={serverError}
        onSubmit={(form) => void submitForm(form)}
      />
    </View>
  );
}
