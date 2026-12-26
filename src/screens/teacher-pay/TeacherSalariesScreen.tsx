import React, { useCallback, useMemo, useState } from "react";
import { View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { callPhone, copyText, openWhatsApp } from "@/lib/device";
import { academyMonthKey, formatMoney, formatMonthKey } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useNav } from "@/navigation/nav";
import { ActionMenu, Button, ButtonRow, Card, EmptyState, ErrorState, Fab, Screen, SearchBar, Select, SkeletonList, SkeletonTiles, StatTile, T, TileGrid, confirmAsync, toast, type ActionItem, type Option } from "@/ui";
import { whatsappNumber } from "@/screens/teacher-pay/lib/money";
import { formFromSalary, monthLabel, newSalaryForm, previousMonthKey, salaryPayload, type SalaryForm } from "@/screens/teacher-pay/lib/salary-form";
import type { SalaryMutationReply, TeacherChoicesReply, TeacherSalariesReply, TeacherSalaryRecord } from "@/screens/teacher-pay/lib/types";
import { ListShell } from "@/screens/teacher-pay/parts/ListShell";
import SalaryFormSheet from "@/screens/teacher-pay/parts/SalaryFormSheet";
import SalaryCard from "@/screens/teacher-pay/salaries/SalaryCard";
import { shareSalaryBankCsv, shareSalaryBankExcel, shareSalarySheetPdf } from "@/screens/teacher-pay/salaries/exports";

interface FormState {
  mode: "create" | "edit";
  initial: SalaryForm;
  salary: TeacherSalaryRecord | null;
}

type ExportKind = "pdf" | "xlsx" | "csv";

/**
 * Website: /teachers/salary — monthly salary records: create, edit, approve, delete, and the bank sheet exports.
 * As on the website, everyone who can open the page (teacher-salaries read, checked by the navigator) gets
 * every action: the page has no further permission checks and neither does /api/admin/teacher-salary.
 */
export default function TeacherSalariesScreen() {
  const nav = useNav();
  const salariesQuery = useFetch<TeacherSalariesReply>("/api/admin/teacher-salary");
  const teachersQuery = useFetch<TeacherChoicesReply>("/api/admin/teacher-salary/teachers", undefined, { refetchOnFocus: false });

  const [monthFilter, setMonthFilter] = useState(previousMonthKey);
  const [search, setSearch] = useState("");
  const [lockFilter, setLockFilter] = useState<"all" | "locked" | "unlocked">("all");
  const [formState, setFormState] = useState<FormState | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<TeacherSalaryRecord | null>(null);
  const [exporting, setExporting] = useState<ExportKind | null>(null);

  const setSalariesData = salariesQuery.setData;
  const salaries = useMemo(() => salariesQuery.data?.salaries ?? [], [salariesQuery.data]);
  const teachers = useMemo(() => teachersQuery.data?.teachers ?? [], [teachersQuery.data]);

  // Filtered lists
  const filteredSalaries = useMemo(() => {
    const q = search.toLowerCase();
    return salaries.filter((s) => {
      const matchesMonth = monthFilter === "all" || s.month === monthFilter;
      const matchesSearch = !search || s.teacher?.fullName?.toLowerCase().includes(q) || s.teacher?.teacherId?.toLowerCase().includes(q);
      const matchesLock = lockFilter === "all" || (lockFilter === "locked" ? Boolean(s.locked) : !s.locked);
      return matchesMonth && matchesSearch && matchesLock;
    });
  }, [salaries, monthFilter, search, lockFilter]);

  const monthOptions = useMemo<Option[]>(() => {
    // The chosen month stays in the list even after its last record is deleted, so the picker never falls back to its placeholder
    const selected = monthFilter !== "all" && monthFilter ? [monthFilter] : [];
    const uniqueMonths = Array.from(new Set([previousMonthKey(), academyMonthKey(), ...selected, ...salaries.map((s) => s.month).filter(Boolean)]))
      .sort()
      .reverse();
    return [{ value: "all", label: "All Months" }, ...uniqueMonths.map((m) => ({ value: m, label: formatMonthKey(m), description: m }))];
  }, [salaries, monthFilter]);

  // Summary statistics
  const { totalPending, totalPaid } = useMemo(
    () => ({
      totalPending: filteredSalaries.filter((s) => s.status === "pending").reduce((a, s) => a + s.calculatedAmount, 0),
      totalPaid: filteredSalaries.filter((s) => s.status === "paid").reduce((a, s) => a + s.calculatedAmount, 0),
    }),
    [filteredSalaries]
  );

  const openCreate = () => {
    setFormState({ mode: "create", initial: newSalaryForm(teachers[0]?._id || "", previousMonthKey()), salary: null });
    setServerError("");
    setFormOpen(true);
  };

  const openEdit = (salary: TeacherSalaryRecord) => {
    setFormState({ mode: "edit", initial: formFromSalary(salary), salary });
    setServerError("");
    setFormOpen(true);
  };

  const submitForm = async (form: SalaryForm) => {
    if (!formState) return;
    const isEdit = formState.mode === "edit";
    setSubmitting(true);
    setServerError("");
    try {
      const reply = isEdit
        ? await api.patch<SalaryMutationReply>("/api/admin/teacher-salary", { salaryId: formState.salary?._id, ...salaryPayload(form) })
        : await api.post<SalaryMutationReply>("/api/admin/teacher-salary", salaryPayload(form));
      if (reply.success === false) throw new Error(reply.message || "Failed to save salary record");
      toast.success(isEdit ? "Salary record updated successfully!" : "Salary record created successfully!");
      setFormOpen(false);
      void salariesQuery.reload();
    } catch (e) {
      const message = errorMessage(e, "Failed to save salary record");
      setServerError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const approve = useCallback(
    async (salary: TeacherSalaryRecord) => {
      const ok = await confirmAsync({ title: "Approve salary?", message: "Are you sure you want to approve this salary? This will mark it as paid and generate an invoice.", confirmText: "Approve" });
      if (!ok) return;
      setApprovingId(salary._id);
      try {
        const reply = await api.patch<SalaryMutationReply>("/api/admin/teacher-salary", { salaryId: salary._id, status: "paid" });
        if (reply.success === false) throw new Error(reply.message || "Failed to approve salary");
        setSalariesData((prev) =>
          prev
            ? {
                ...prev,
                salaries: (prev.salaries ?? []).map((s) => (s._id === salary._id ? { ...s, status: "paid", paidAt: reply.salary?.paidAt ?? s.paidAt, invoiceId: reply.salary?.invoiceId ?? s.invoiceId } : s)),
              }
            : prev
        );
        toast.success("Payment approved and invoice generated successfully!");
      } catch (e) {
        toast.error(errorMessage(e, "Failed to approve salary"));
      } finally {
        setApprovingId(null);
      }
    },
    [setSalariesData]
  );

  const remove = async (salary: TeacherSalaryRecord) => {
    const ok = await confirmAsync({
      title: "Delete Salary Record?",
      message: `Are you sure you want to permanently delete this salary record for ${salary.teacher?.fullName || "this teacher"} (${salary.month})? This action cannot be undone.`,
      confirmText: "Delete Record",
      destructive: true,
    });
    if (!ok) return;
    setSubmitting(true);
    try {
      const reply = await api.delete<SalaryMutationReply>("/api/admin/teacher-salary", { id: salary._id });
      if (reply.success === false) throw new Error(reply.message || "Failed to delete record");
      setSalariesData((prev) => (prev ? { ...prev, salaries: (prev.salaries ?? []).filter((s) => s._id !== salary._id) } : prev));
      toast.success("Salary record deleted successfully!");
    } catch (e) {
      toast.error(errorMessage(e, "Failed to delete record"));
    } finally {
      setSubmitting(false);
    }
  };

  /** The Teachers Development Department clears the class-percentage lock so the teacher's lock notice goes away */
  const releaseLock = async (salary: TeacherSalaryRecord) => {
    const ok = await confirmAsync({ title: "Release salary lock?", message: "Release the class-percentage lock on this salary? The teacher's lock notice will disappear.", confirmText: "Release Lock" });
    if (!ok) return;
    setSubmitting(true);
    try {
      const reply = await api.patch<SalaryMutationReply>("/api/admin/teacher-salary", { salaryId: salary._id, lockReleased: true });
      if (reply.success === false) throw new Error(reply.message || "Failed to release lock");
      setSalariesData((prev) => (prev ? { ...prev, salaries: (prev.salaries ?? []).map((s) => (s._id === salary._id ? { ...s, lockReleased: true, locked: false } : s)) } : prev));
      toast.success("Salary lock released.");
    } catch (e) {
      toast.error(errorMessage(e, "Failed to release lock"));
    } finally {
      setSubmitting(false);
    }
  };

  const runExport = async (kind: ExportKind) => {
    setExporting(kind);
    try {
      if (kind === "pdf") await shareSalarySheetPdf(filteredSalaries, monthFilter);
      else if (kind === "xlsx") await shareSalaryBankExcel(filteredSalaries, monthFilter);
      else await shareSalaryBankCsv(filteredSalaries, monthFilter);
    } catch (e) {
      toast.error(errorMessage(e, "Could not create the file."));
    } finally {
      setExporting(null);
    }
  };

  const busy = submitting || approvingId !== null;

  const renderItem = useCallback(
    ({ item }: { item: TeacherSalaryRecord }) => <SalaryCard salary={item} approving={approvingId === item._id} busy={busy} onApprove={approve} onMore={setMenuFor} />,
    [approvingId, busy, approve]
  );

  if (salariesQuery.loading && !salariesQuery.data) {
    return (
      <Screen>
        <SkeletonTiles count={3} />
        <SkeletonList count={4} lines={3} />
      </Screen>
    );
  }
  if (salariesQuery.error && !salariesQuery.data) {
    return (
      <Screen onRefresh={salariesQuery.refresh} refreshing={salariesQuery.refreshing}>
        <ErrorState title="Could not load salaries" message={salariesQuery.error} onRetry={salariesQuery.retry} />
      </Screen>
    );
  }

  const phone = menuFor?.teacher?.phone;
  const email = menuFor?.teacher?.email;
  const menuActions: ActionItem[] = menuFor
    ? [
        { key: "approve", label: "Approve payment", icon: "file-text", description: "Marks it paid and generates an invoice", hidden: menuFor.status === "paid", disabled: busy, onPress: () => void approve(menuFor) },
        {
          key: "release",
          label: "Release Lock",
          icon: "unlock",
          description: "Clears the under-90% class lock for this month",
          hidden: !(menuFor.status === "pending" && !menuFor.lockReleased && (menuFor.locked || (typeof menuFor.classPercentage === "number" && menuFor.classPercentage < 90))),
          disabled: busy,
          onPress: () => void releaseLock(menuFor),
        },
        { key: "edit", label: "Edit salary details", icon: "edit-2", onPress: () => openEdit(menuFor) },
        { key: "invoice", label: "Copy invoice ID", icon: "copy", description: menuFor.invoiceId || undefined, hidden: !(menuFor.status === "paid" && menuFor.invoiceId), onPress: () => void copyText(menuFor.invoiceId || "", "Invoice ID copied") },
        { key: "call", label: "Call teacher", icon: "phone", description: phone, hidden: !phone, onPress: () => void callPhone(phone || "") },
        { key: "whatsapp", label: "WhatsApp", icon: "message-circle", description: phone, hidden: !phone, onPress: () => void openWhatsApp(whatsappNumber(phone || "")) },
        { key: "email", label: "Copy email", icon: "mail", description: email, hidden: !email, onPress: () => void copyText(email || "", "Email copied") },
        { key: "delete", label: "Delete record", icon: "trash-2", destructive: true, disabled: busy, onPress: () => void remove(menuFor) },
      ]
    : [];

  const header = (
    <>
      <Button title="Monthly Reports" icon="calendar" variant="outline" block onPress={() => nav.go("TeacherSalaryReports")} />

      {/* Three tiles in a row leave a phone too little room for the labels: the count gets its own row and the two sums sit side by side */}
      <View style={{ gap: 10 }}>
        <StatTile label="Total Requests" value={filteredSalaries.length} icon="file-text" gradient="violet" />
        <TileGrid columns={2} gap={10}>
          <StatTile label="Total Pending (Unpaid)" value={formatMoney(totalPending)} icon="clock" gradient="amber" />
          <StatTile label="Total Paid" value={formatMoney(totalPaid)} icon="check-circle" gradient="emerald" />
        </TileGrid>
      </View>

      <Card style={{ gap: 12 }}>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search by teacher name or ID…" />
        <Select label="Month" icon="calendar" value={monthFilter} options={monthOptions} onChange={setMonthFilter} searchable={false} />
        <Select<"all" | "locked" | "unlocked">
          label="Lock"
          icon="lock"
          value={lockFilter}
          onChange={setLockFilter}
          options={[
            { value: "all", label: "All" },
            { value: "locked", label: "Locked" },
            { value: "unlocked", label: "Unlocked" },
          ]}
        />
        <ButtonRow>
          <Button title="PDF" icon="file-text" variant="dangerSoft" size="sm" style={{ flexGrow: 1 }} loading={exporting === "pdf"} disabled={exporting !== null} onPress={() => void runExport("pdf")} />
          <Button title="Excel" icon="grid" variant="secondary" size="sm" style={{ flexGrow: 1 }} loading={exporting === "xlsx"} disabled={exporting !== null} onPress={() => void runExport("xlsx")} />
          <Button title="CSV" icon="download" variant="secondary" size="sm" style={{ flexGrow: 1 }} loading={exporting === "csv"} disabled={exporting !== null} onPress={() => void runExport("csv")} />
        </ButtonRow>
      </Card>

      <T variant="smallStrong" color="muted">
        {filteredSalaries.length} record{filteredSalaries.length === 1 ? "" : "s"} · {monthLabel(monthFilter)}
      </T>
    </>
  );

  return (
    <View style={{ flex: 1 }}>
      <ListShell
        data={filteredSalaries}
        renderItem={renderItem}
        keyExtractor={(item) => item._id}
        header={header}
        empty={
          <Card>
            <EmptyState
              mIcon="cash-multiple"
              title="No Salary Records"
              message={monthFilter !== "all" ? `There are no generated salary records for ${monthFilter}.` : "No salary records found. Tap 'Generate Record' to create one."}
              compact
            />
          </Card>
        }
        refreshing={salariesQuery.refreshing}
        onRefresh={async () => {
          await Promise.all([salariesQuery.refresh(), teachersQuery.reload()]);
        }}
        fabSpace
        extraData={approvingId}
      />

      <Fab label="Generate Record" onPress={openCreate} />

      <ActionMenu visible={!!menuFor} onClose={() => setMenuFor(null)} title={menuFor?.teacher?.fullName || "Salary record"} subtitle={menuFor ? `${formatMonthKey(menuFor.month)} · ${formatMoney(menuFor.calculatedAmount)}` : undefined} actions={menuActions} />

      {formState ? (
        <SalaryFormSheet
          visible={formOpen}
          onClose={() => setFormOpen(false)}
          mode={formState.mode}
          initial={formState.initial}
          editTeacherLabel={formState.salary ? (formState.salary.teacher ? `${formState.salary.teacher.fullName || "Teacher"} (${formState.salary.teacher.teacherId || "No ID"})` : "Unknown Teacher") : undefined}
          teachers={teachers}
          teachersLoading={teachersQuery.loading}
          teachersError={teachersQuery.error}
          onRetryTeachers={teachersQuery.retry}
          preselectFirstTeacher
          amountLabel="Calculated Amount (BDT)"
          notesPlaceholder="Payment remarks or reference details..."
          submitting={submitting}
          serverError={serverError}
          onSubmit={(form) => void submitForm(form)}
        />
      ) : null}
    </View>
  );
}
