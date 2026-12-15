import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { academyMonthKey, formatMoney, formatMonthKey } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Button, Card, EmptyState, ErrorState, FilterRow, GradientCard, Icon, IconButton, MonthPicker, Row, Screen, SearchBar, Segmented, Select, SkeletonList, SkeletonTiles, StatTile, T, TileGrid, confirmAsync, toast } from "@/ui";
import { ListShell } from "@/screens/teacher-pay/parts/ListShell";
import GenerateSalarySheet, { type GeneratePayload } from "@/screens/teacher-pay/salary/GenerateSalarySheet";
import HistoryPanel from "@/screens/teacher-pay/salary/HistoryPanel";
import PaymentInfoPanel from "@/screens/teacher-pay/salary/PaymentInfoPanel";
import SheetRowCard from "@/screens/teacher-pay/salary/SheetRowCard";
import {
  DEPT_FILTER_OPTIONS,
  EMPTY_PAYMENT_FORM,
  STATUS_FILTER_OPTIONS,
  filterSalaries,
  paymentFormFor,
  savePaymentPayload,
  type HubEmployee,
  type HubReply,
  type HubSalary,
  type MutationReply,
  type PaymentForm,
} from "@/screens/teacher-pay/salary/hub";
import { PaymentWindowBanner } from "@/screens/teacher-pay/salary/parts";

type Tab = "salary_sheet" | "payment_info" | "salary_history";

/**
 * Website: /salary — the staff & teacher salary hub: the month's unified salary sheet (mark paid, delete),
 * each employee's past statements, payment-details entry, and "Calculate Salary".
 * Teachers / staff (isAdmin false from the server) see only their own history and payment details.
 * As on the website, the server's isAdmin alone decides who gets the admin actions; everyone may save payment details.
 */
export default function SalaryProcessingScreen() {
  const { c } = useTheme();
  const [selectedMonth, setSelectedMonth] = useState(academyMonthKey);
  // Whose history the server should send; empty means its default, the first employee (the one picked automatically)
  const [historyFor, setHistoryFor] = useState("");
  const query = useFetch<HubReply>("/api/admin/salary", { month: selectedMonth, historyEmployeeId: historyFor || undefined });

  const [activeTab, setActiveTab] = useState<Tab>("salary_sheet");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [deptFilter, setDeptFilter] = useState("all");

  const [selectedEmpId, setSelectedEmpId] = useState("");
  const [paymentForm, setPaymentForm] = useState<PaymentForm>(EMPTY_PAYMENT_FORM);
  const [savingPayment, setSavingPayment] = useState(false);

  const [generateOpen, setGenerateOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const data = query.data;
  const isAdmin = data ? data.isAdmin !== false : true;
  const employees = useMemo(() => data?.employees ?? [], [data]);
  const salaries = useMemo(() => data?.salaries ?? [], [data]);
  const teacherHistory = useMemo(() => data?.teacherHistory ?? [], [data]);
  const summary = data?.summary ?? null;
  const currentUser = data?.currentUser ?? null;

  // A teacher or staff member has no salary sheet: their page opens on their own statements
  useEffect(() => {
    if (data?.isAdmin === false) setActiveTab("salary_history");
  }, [data]);

  // Auto select first employee
  useEffect(() => {
    if (selectedEmpId || employees.length === 0) return;
    setSelectedEmpId(employees[0]._id);
    setPaymentForm(paymentFormFor(employees[0]));
  }, [employees, selectedEmpId]);

  const selectEmployee = useCallback((emp: HubEmployee) => {
    setSelectedEmpId(emp._id);
    setPaymentForm(paymentFormFor(emp));
    setHistoryFor(emp._id);
  }, []);

  const selectedEmployee = useMemo(() => employees.find((e) => e._id === selectedEmpId) || (employees.length > 0 ? employees[0] : null), [employees, selectedEmpId]);
  const filteredSalaries = useMemo(() => filterSalaries(salaries, searchQuery, statusFilter, deptFilter), [salaries, searchQuery, statusFilter, deptFilter]);

  const handleSavePaymentInfo = async () => {
    if (!selectedEmpId && isAdmin) {
      toast.error("Please select an employee / teacher first.");
      return;
    }
    setSavingPayment(true);
    try {
      const reply = await api.post<MutationReply>("/api/admin/salary", savePaymentPayload(paymentForm, selectedEmpId || currentUser?._id));
      if (reply.success === false) throw new Error(reply.message || "Failed to update payment info.");
      toast.success(reply.message || "Payment info saved successfully!");
      void query.reload();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to update payment info."));
    } finally {
      setSavingPayment(false);
    }
  };

  const handleGenerate = async (payload: GeneratePayload) => {
    setGenerating(true);
    try {
      const reply = await api.post<MutationReply>("/api/admin/salary", payload);
      if (reply.success === false) throw new Error(reply.message || "Failed to generate salary");
      toast.success(reply.message || "Salary generated.");
      setGenerateOpen(false);
      void query.reload();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to generate salary"));
    } finally {
      setGenerating(false);
    }
  };

  const reload = query.reload;

  const handleTogglePaidStatus = useCallback(
    async (row: HubSalary) => {
      const nextStatus = row.status === "paid" ? "pending" : "paid";
      setTogglingId(row._id);
      try {
        const reply = await api.patch<MutationReply>("/api/admin/salary", { salaryId: row._id, status: nextStatus });
        if (reply.success === false) throw new Error(reply.message || "Could not update the status.");
        await reload();
      } catch (e) {
        toast.error(errorMessage(e, "Could not update the status."));
      } finally {
        setTogglingId(null);
      }
    },
    [reload]
  );

  const handleDeleteSalary = useCallback(
    async (row: HubSalary) => {
      const ok = await confirmAsync({ title: "Delete salary record?", message: "Are you sure you want to delete this salary record?", confirmText: "Delete", destructive: true });
      if (!ok) return;
      try {
        const reply = await api.delete<MutationReply>("/api/admin/salary", { id: row._id });
        if (reply.success === false) throw new Error(reply.message || "Could not delete the record.");
        toast.success(reply.message || "Salary record deleted successfully.");
        void reload();
      } catch (e) {
        toast.error(errorMessage(e, "Could not delete the record."));
      }
    },
    [reload]
  );

  const showHistory = useCallback(
    (row: HubSalary) => {
      const matchEmp = employees.find((e) => e._id === row.employeeId);
      if (matchEmp) selectEmployee(matchEmp);
      setActiveTab("salary_history");
    },
    [employees, selectEmployee]
  );

  const renderItem = useCallback(
    ({ item, index }: { item: HubSalary; index: number }) => (
      <SheetRowCard
        row={item}
        index={index}
        toggling={togglingId === item._id}
        onToggle={handleTogglePaidStatus}
        onHistory={showHistory}
        onDelete={handleDeleteSalary}
      />
    ),
    [togglingId, handleTogglePaidStatus, showHistory, handleDeleteSalary]
  );

  if (query.loading && !data) {
    return (
      <Screen>
        <SkeletonTiles count={4} />
        <SkeletonList count={3} lines={3} />
      </Screen>
    );
  }
  if (query.error && !data) {
    return (
      <Screen onRefresh={query.refresh} refreshing={query.refreshing}>
        <ErrorState title="Could not load salary data" message={query.error} onRetry={query.retry} />
      </Screen>
    );
  }

  const onSheet = isAdmin && activeTab === "salary_sheet";
  const latest = teacherHistory[0];
  // While another month or employee loads (or failed to), the sheet, summary and history on hand belong to the
  // previous choice: they are not shown under the new month or name
  const stale = query.loading || !!query.error;
  const staleError = query.error ? (
    <Card>
      <ErrorState compact title="Could not load salary data" message={query.error} onRetry={query.retry} />
    </Card>
  ) : null;

  const tabs: { value: Tab; label: string; count?: number }[] = isAdmin
    ? [
        { value: "salary_sheet", label: "Salary Sheet", count: stale ? undefined : filteredSalaries.length },
        { value: "salary_history", label: "History" },
        { value: "payment_info", label: "Payment Info" },
      ]
    : [
        { value: "salary_history", label: "My Statements" },
        { value: "payment_info", label: "My Payment Info" },
      ];

  const header = (
    <>
      <GradientCard gradient="navy" style={{ gap: 12 }}>
        <Row gap={6} style={{ alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: "rgba(255,255,255,0.12)" }}>
          <Icon name="star" size={12} color={c.gold} />
          <T variant="caption" color="onDark">
            {isAdmin ? "Admin Payroll Management" : "My Personal Salary Portal"}
          </T>
        </Row>
        <T variant="h2" color="onDark">
          {isAdmin ? "Staff & Teacher Salary Hub" : `Salary & Payment Information — ${selectedEmployee?.fullName || "Employee"}`}
        </T>
        <T variant="small" color="onDarkMuted">
          {isAdmin
            ? "Process monthly salaries, manage banking credentials, and review historical ledgers."
            : `Department: ${selectedEmployee?.department || "After Sales"} · Review your monthly salary slips and update payment credentials.`}
        </T>
        <Row gap={8}>
          <MonthPicker value={selectedMonth} onChange={setSelectedMonth} style={{ flex: 1 }} />
          <IconButton icon="refresh-cw" size={44} color="#ffffff" background="rgba(255,255,255,0.14)" accessibilityLabel="Refresh data" disabled={query.refreshing} onPress={() => void query.refresh()} />
        </Row>
        {isAdmin ? <Button title="Calculate Salary" icon="sliders" variant="gold" block onPress={() => setGenerateOpen(true)} /> : null}
      </GradientCard>

      {query.loading ? (
        <SkeletonTiles count={4} />
      ) : stale ? null : (
        <TileGrid columns={2} gap={10}>
          <StatTile label={isAdmin ? "Total Gross" : "Base Salary"} value={formatMoney((isAdmin ? summary?.totalGross : selectedEmployee?.salary) || 0)} sub={formatMonthKey(selectedMonth)} icon="dollar-sign" gradient="blue" />
          <StatTile
            label={isAdmin ? "Net Disbursable" : "Net Monthly Payout"}
            value={formatMoney((isAdmin ? summary?.totalNet : latest?.netAmount || selectedEmployee?.salary) || 0)}
            // The web card says "After allowances & deductions", but a tile's sub is one line and a half-width
            // tile on a 360 dp phone holds about 22 characters, so the longer wording was cut mid-word
            sub="After adjustments"
            icon="trending-up"
            gradient="emerald"
          />
          <StatTile
            label={isAdmin ? "Paid Status" : "Current Month Status"}
            value={isAdmin ? `${summary?.paidCount || 0} Paid` : latest?.status?.toUpperCase() || "PENDING"}
            sub={isAdmin ? `${summary?.pendingCount || 0} Pending` : "Verified status"}
            icon="check-circle"
            gradient="violet"
          />
          <StatTile
            label={isAdmin ? "Total Employees" : "Department"}
            value={isAdmin ? employees.length : selectedEmployee?.department || "Staff"}
            sub={isAdmin ? `${summary?.teachersCount || 0} Teachers · ${summary?.staffCount || 0} Staff` : selectedEmployee?.employeeId || "Emp ID"}
            icon="users"
            gradient="amber"
          />
        </TileGrid>
      )}

      <PaymentWindowBanner />

      <Segmented value={activeTab} onChange={setActiveTab} options={tabs} />

      {onSheet ? (
        <Card style={{ gap: 12 }}>
          <SearchBar value={searchQuery} onChangeText={setSearchQuery} placeholder="Search by name or role..." />
          <FilterRow>
            <Select compact icon="layers" title="Department" value={deptFilter} options={DEPT_FILTER_OPTIONS} onChange={setDeptFilter} searchable={false} />
            <Select compact icon="filter" title="Status" value={statusFilter} options={STATUS_FILTER_OPTIONS} onChange={setStatusFilter} searchable={false} />
          </FilterRow>
        </Card>
      ) : null}
    </>
  );

  let footer: React.ReactElement | null = null;
  if (activeTab === "salary_history") {
    footer = (
      <HistoryPanel
        isAdmin={isAdmin}
        employees={employees}
        selectedEmpId={selectedEmpId}
        selectedEmployee={selectedEmployee}
        onSelect={selectEmployee}
        history={teacherHistory}
        loading={query.loading}
        error={query.error}
        onRetry={query.retry}
      />
    );
  } else if (activeTab === "payment_info") {
    // The payment details do not depend on the month, so they stay usable; the error explains the missing summary
    footer = (
      <>
        {staleError}
        <PaymentInfoPanel
          isAdmin={isAdmin}
          employees={employees}
          selectedEmpId={selectedEmpId}
          selectedEmployee={selectedEmployee}
          onSelect={selectEmployee}
          form={paymentForm}
          onChange={setPaymentForm}
          saving={savingPayment}
          onSave={() => void handleSavePaymentInfo()}
        />
      </>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <ListShell
        data={onSheet && !stale ? filteredSalaries : []}
        renderItem={renderItem}
        keyExtractor={(item) => item._id}
        header={header}
        empty={
          onSheet ? (
            query.loading ? (
              <SkeletonList count={3} lines={3} />
            ) : staleError ? (
              staleError
            ) : (
              <Card>
                <EmptyState mIcon="cash-multiple" title={`No salary records generated for ${selectedMonth}.`} message={'Tap "Calculate Salary" above to create or calculate monthly payroll.'} compact />
              </Card>
            )
          ) : null
        }
        footer={footer}
        refreshing={query.refreshing}
        onRefresh={query.refresh}
        extraData={togglingId}
      />

      <GenerateSalarySheet visible={generateOpen} onClose={() => setGenerateOpen(false)} employees={employees} month={selectedMonth} generating={generating} onSubmit={(payload) => void handleGenerate(payload)} />
    </View>
  );
}
