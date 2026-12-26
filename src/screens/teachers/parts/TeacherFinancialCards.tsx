import React from "react";
import { View } from "react-native";

import { academyMonthKey, formatMonthKey, formatMoney } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Button, Col, MonthPicker, Row, Segmented, StatTile, T, TileGrid } from "@/ui";

export type TeacherSummaryScope = "month-active" | "month-assigned";

/** The website's FilteredTeachersSalarySummary (GET /api/teachers?financialSummary=true&salaryMonth=&salaryScope=) */
export interface TeacherFinancialSummary {
  month: string;
  currentMonth: string;
  scope: TeacherSummaryScope;
  teachersCount: number;
  teachersWithStudents: number;
  totalStudents: number;
  activeStudents: number;
  totalMonthlyFee: number;
  activeMonthlyFee: number;
  monthlyAssignedStudents: number;
  monthlyAssignedFee: number;
  monthActiveStudents: number;
  monthActiveFee: number;
  earnedSoFar: number;
  fullMonthSalary: number;
  countedClasses: number;
  doneClasses: number;
  totalClasses: number;
  remainingClasses: number;
  unscheduledStudents: number;
  /** Classes done with students who were another teacher's that month: not counted */
  substituteClasses?: number;
  progressPct: number | null;
  earnedPct: number | null;
}

interface Props {
  summary: TeacherFinancialSummary | null | undefined;
  month: string;
  scope: TeacherSummaryScope;
  onMonthChange: (month: string) => void;
  onScopeChange: (scope: TeacherSummaryScope) => void;
  hasActiveFilters: boolean;
}

function Progress({ pct }: { pct: number }) {
  const { c } = useTheme();
  return (
    <View style={{ height: 6, borderRadius: radius.pill ?? 99, backgroundColor: c.surfaceAlt, overflow: "hidden" }}>
      <View style={{ width: `${Math.min(100, Math.max(0, pct))}%`, height: "100%", backgroundColor: c.primary }} />
    </View>
  );
}

/** Filter-wise monthly fee, earnings and classes for the teachers in the list (admins and super admins only) */
export function TeacherFinancialCards({ summary, month, scope, onMonthChange, onScopeChange, hasActiveFilters }: Props) {
  const s = summary;
  const shown = s?.month || month;
  const label = formatMonthKey(shown);
  const short = formatMonthKey(shown, true);
  const current = s?.currentMonth || academyMonthKey();
  const remainingSalary = Math.max(0, (s?.fullMonthSalary ?? 0) - (s?.earnedSoFar ?? 0));
  const extra = (s?.doneClasses ?? 0) - (s?.countedClasses ?? 0);

  return (
    <Col gap={10}>
      <Row justify="space-between" align="center" gap={8}>
        <Col style={{ flex: 1 }}>
          <T variant="title">Fees & Earnings</T>
          <T variant="caption" color="muted">
            {hasActiveFilters ? "For the teachers matching the filters" : "All teachers"} · {label}
          </T>
        </Col>
        {shown !== current ? <Button title="Current" size="sm" variant="ghost" onPress={() => onMonthChange(current)} /> : null}
      </Row>
      <MonthPicker value={month} onChange={onMonthChange} max={current} />
      <Segmented<TeacherSummaryScope>
        value={scope}
        onChange={onScopeChange}
        options={[
          { value: "month-active", label: `All active in ${short}` },
          { value: "month-assigned", label: `Assigned in ${short}` },
        ]}
      />
      <TileGrid columns={2} gap={10}>
        <StatTile label="Total Monthly Fee" value={formatMoney(s?.totalMonthlyFee ?? 0)} sub={`${s?.totalStudents ?? 0} students · active ${formatMoney(s?.activeMonthlyFee ?? 0)}`} icon="dollar-sign" gradient="navy" />
        <StatTile
          label={`${short} Assigned`}
          value={formatMoney(s?.monthlyAssignedFee ?? 0)}
          sub={scope === "month-assigned" ? `All ${short} (${s?.monthActiveStudents ?? 0}): ${formatMoney(s?.monthActiveFee ?? 0)}` : `${s?.monthlyAssignedStudents ?? 0} new students`}
          icon="user-plus"
          gradient="amber"
          onPress={() => onScopeChange(scope === "month-assigned" ? "month-active" : "month-assigned")}
        />
        <StatTile label="Earned So Far" value={formatMoney(s?.earnedSoFar ?? 0)} sub={`${s?.earnedPct != null ? `${s.earnedPct}% earned · ` : ""}${scope === "month-assigned" ? "new students, fixed salaries left out" : "by classes completed"}`} icon="trending-up" gradient="emerald" />
        <StatTile label="Salary (Full Month)" value={formatMoney(s?.fullMonthSalary ?? 0)} sub={`Left ${formatMoney(remainingSalary)} · 100% routine`} icon="briefcase" gradient="violet" />
      </TileGrid>
      <View style={{ gap: 6 }}>
        <Row justify="space-between">
          <T variant="smallStrong">
            Classes done {s ? `${(s.countedClasses ?? 0).toLocaleString("en-US")} / ${(s.totalClasses ?? 0).toLocaleString("en-US")}` : "—"}
          </T>
          <T variant="smallStrong" color="primary">
            {s?.progressPct != null ? `${s.progressPct}%` : "—"}
          </T>
        </Row>
        <Progress pct={s?.progressPct ?? 0} />
        <T variant="caption" color="muted">
          {(s?.remainingClasses ?? 0).toLocaleString("en-US")} left
          {extra > 0 ? ` · +${extra} extra` : ""}
          {(s?.unscheduledStudents ?? 0) > 0 ? ` · ${s?.unscheduledStudents} unscheduled` : ""}
          {(s?.substituteClasses ?? 0) > 0 ? ` · ${s?.substituteClasses} substitute` : ""} · {s?.teachersWithStudents ?? 0} teachers with students
        </T>
      </View>
    </Col>
  );
}
