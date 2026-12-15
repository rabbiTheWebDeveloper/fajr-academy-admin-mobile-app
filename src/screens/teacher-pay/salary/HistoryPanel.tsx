import React from "react";
import { ActivityIndicator, View } from "react-native";

import { formatDate, formatMonthKey } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { Badge, Card, Divider, EmptyState, ErrorState, Icon, Row, SkeletonList, T } from "@/ui";
import type { HistoryItem, HubEmployee } from "@/screens/teacher-pay/salary/hub";
import { EmployeePicker, SalaryFigures, describeBase } from "@/screens/teacher-pay/salary/parts";

interface HistoryPanelProps {
  isAdmin: boolean;
  employees: HubEmployee[];
  selectedEmpId: string;
  selectedEmployee: HubEmployee | null;
  onSelect: (emp: HubEmployee) => void;
  history: HistoryItem[];
  /** A new employee's history is on its way */
  loading: boolean;
  /** The last load failed: `history` may still be the previous person's */
  error: string;
  onRetry: () => void;
}

/** "Previous Months History": month-by-month statements of one employee (admins choose whose) */
export default function HistoryPanel({ isAdmin, employees, selectedEmpId, selectedEmployee, onSelect, history, loading, error, onRetry }: HistoryPanelProps) {
  const { c } = useTheme();

  // While a load runs or after it failed, the statements on hand may belong to someone else: never show them under this name
  let body: React.ReactNode;
  if (loading) {
    body = <SkeletonList count={2} lines={3} />;
  } else if (error) {
    body = <ErrorState compact title="Could not load the salary statements" message={error} onRetry={onRetry} />;
  } else if (history.length === 0) {
    body = <EmptyState icon="file-text" title="No previous salary statements found for this employee." message="Salary slips and disbursement records will appear here as each month is processed." compact />;
  } else {
    body = history.map((item, index) => (
      <View key={item._id} style={{ gap: 10 }}>
        {index > 0 ? <Divider /> : null}
        <Row justify="space-between" gap={8}>
          <Row gap={6} style={{ flex: 1 }}>
            <Icon name="calendar" size={14} color={c.primary} />
            <T variant="bodyStrong">{formatMonthKey(item.month)}</T>
          </Row>
          <Badge label={(item.status || "pending").toUpperCase()} tone={item.status === "paid" ? "success" : "warning"} />
        </Row>
        <SalaryFigures baseLabel="Base Salary" base={item.baseValue} bonus={item.bonus} deduction={item.deduction} net={item.netAmount} />
        <T variant="caption" color="faint">
          Paid Date: {item.paidAt ? formatDate(item.paidAt) : "—"}
        </T>
      </View>
    ));
  }

  return (
    <>
      {isAdmin ? <EmployeePicker employees={employees} value={selectedEmpId} onChange={onSelect} label="Select Employee" describe={describeBase} /> : null}

      <Card style={{ gap: 14 }}>
        <Row gap={10} align="flex-start">
          <Icon name="file-text" size={18} color={c.primary} />
          <View style={{ flex: 1 }}>
            <T variant="title">Monthly Salary Statements for: {selectedEmployee?.fullName || "Employee"}</T>
            <T variant="small" color="muted">
              Department: {selectedEmployee?.department || "Staff"} · Month-by-month financial ledger.
            </T>
          </View>
          {loading ? <ActivityIndicator size="small" color={c.primary} /> : error ? null : <Badge label={`${history.length} Past Statements`} tone="primary" />}
        </Row>

        {body}
      </Card>
    </>
  );
}
