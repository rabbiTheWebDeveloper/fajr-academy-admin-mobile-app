import React, { useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { academyMonthKey, formatMonthKey, minutesToTime12 } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { radius, type Tone } from "@/theme/palette";
import { Avatar, Badge, Banner, Button, Card, EmptyState, ErrorState, Icon, MonthPicker, Row, SkeletonList, SkeletonTiles, StatTile, T, TileGrid } from "@/ui";

import { calculatorTotals, type CalculatorSalaryType, type CalculatorStudent, type SalaryCalculatorData, type WeeklyClass } from "@/screens/teachers/lib/teacher-salary-calculator";
import { capitalize, taka } from "@/screens/teachers/parts/helpers";
import { Meter } from "@/screens/teachers/parts/ui";

interface Reply {
  success: boolean;
  data: SalaryCalculatorData;
}

/** Student status colours of the calculator, as its own STATUS_COLORS on the website (students have more statuses than teachers) */
const STUDENT_STATUS_TONES: Record<string, Tone> = {
  active: "success",
  inactive: "neutral",
  completed: "info",
  "at-risk": "danger",
  suspended: "warning",
  pause: "warning",
  paused: "warning",
  discontinue: "danger",
  discontinued: "danger",
};

const studentStatusTone = (status: string): Tone => STUDENT_STATUS_TONES[status] ?? "neutral";

const dayShort = (day: string) => day.charAt(0).toUpperCase() + day.slice(1, 3);

/** "Mon 2:30 PM" or just "Mon" when the routine has no time for that day */
const weeklyLabel = (slot: WeeklyClass) => (slot.startMins === null ? dayShort(slot.day) : `${dayShort(slot.day)} ${minutesToTime12(slot.startMins)}`);

function rateLabel(salaryType: CalculatorSalaryType, rate: number): string {
  if (salaryType === "per-student-percentage") return `${rate}% of each student's monthly fee`;
  if (salaryType === "per-student-amount") return `${taka(rate)} per student`;
  return `Fixed monthly salary ${taka(rate)}`;
}

function NumberBox({ label, value, children, tone }: { label: string; value: string; children?: React.ReactNode; tone?: "primary" | "success" }) {
  const { c } = useTheme();
  const bg = tone === "primary" ? c.primarySoft : tone === "success" ? c.successSoft : c.surfaceAlt;
  return (
    <View style={{ width: "48%", flexGrow: 1, padding: 10, borderRadius: radius.md, backgroundColor: bg, gap: 2 }}>
      <T variant="caption" color={tone ?? "muted"}>
        {label}
      </T>
      <T variant="bodyStrong" weight="800">
        {value}
      </T>
      {children}
    </View>
  );
}

const StudentRow = React.memo(function StudentRow({ student, perStudent }: { student: CalculatorStudent; perStudent: boolean }) {
  const scheduled = student.totalClasses !== null;
  const progressTone = student.progress === null ? "neutral" : student.progress >= 100 ? "success" : student.progress >= 50 ? "primary" : "warning";
  return (
    <Card style={{ gap: 10 }} padding={14}>
      <Row gap={12} align="flex-start">
        <Avatar name={student.fullName || "S"} size={38} />
        <View style={{ flex: 1, gap: 4 }}>
          <T variant="bodyStrong" numberOfLines={1}>
            {student.fullName || "Unnamed student"}
          </T>
          <Row wrap gap={6}>
            <Badge label={student.studentId || "No ID"} tone="neutral" />
            {student.courseTitle ? <Badge label={student.courseTitle} tone="violet" /> : null}
            {student.status ? <Badge label={capitalize(student.status)} tone={studentStatusTone(student.status)} /> : null}
          </Row>
        </View>
      </Row>
      {student.weekly.length === 0 ? (
        <Badge label="No weekly schedule set" tone="warning" icon="clock" />
      ) : (
        <Row wrap gap={6}>
          <T variant="caption" weight="700">
            {student.weekly.length} class{student.weekly.length === 1 ? "" : "es"} a week:
          </T>
          {student.weekly.map((slot, i) => (
            <Badge key={`${slot.day}-${i}`} label={weeklyLabel(slot)} tone="neutral" />
          ))}
        </Row>
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <NumberBox label="Monthly Fee" value={taka(student.monthlyFee)} />
        <NumberBox label="Classes Done" value={`${student.doneClasses} / ${scheduled ? student.totalClasses : "—"}`}>
          <Meter pct={student.progress ?? 0} tone={progressTone} height={6} min={0} />
          <T variant="caption" color="muted">
            {scheduled ? `${student.progress}% · ${student.remainingClasses} left` : "Total unknown"}
            {student.absentClasses > 0 ? ` · ${student.absentClasses} absent` : ""}
          </T>
        </NumberBox>
        <NumberBox label="Salary (full month)" value={student.fullSalary === null ? "—" : taka(student.fullSalary)} tone="primary">
          {!perStudent ? (
            <T variant="caption" color="primary">
              Fixed salary, not per student
            </T>
          ) : null}
        </NumberBox>
        <NumberBox label="Earned So Far" value={student.earnedSalary === null ? "—" : taka(student.earnedSalary)} tone="success">
          {perStudent && !scheduled ? (
            <T variant="caption" color="success">
              Needs a schedule
            </T>
          ) : null}
        </NumberBox>
      </View>
    </Card>
  );
});

/**
 * The Salary Calculator tab: for one month, each assigned student's weekly routine, monthly fee, classes due and done,
 * what the student adds to the teacher's salary and how much of it the classes done cover.
 */
export function SalaryCalculatorTab({ teacherId, search, header }: { teacherId: string; search: string; header: React.ReactElement }) {
  const { c } = useTheme();
  const [month, setMonth] = useState(() => academyMonthKey());
  const { data: reply, loading, error, refreshing, refresh, retry } = useFetch<Reply>(`/api/teachers/${teacherId}/salary-calculator`, { month });
  const data = reply?.data ?? null;
  const term = search.trim().toLowerCase();

  const students = useMemo(() => {
    const all = data?.students ?? [];
    if (!term) return all;
    return all.filter((s) => s.fullName.toLowerCase().includes(term) || s.studentId.toLowerCase().includes(term) || s.courseTitle.toLowerCase().includes(term));
  }, [data, term]);
  const totals = useMemo(() => (data ? calculatorTotals(students, data.salaryType, data.rate) : null), [data, students]);

  const currentMonth = data?.currentMonth ?? academyMonthKey();
  const perStudent = data ? data.salaryType !== "monthly" : true;
  // While another month loads, the previous month's tiles stay on screen (dimmed) instead of flashing a skeleton.
  // "Not failed" also covers the one render between picking a month and its request starting.
  const stale = !!data && data.month !== month && (loading || !error);
  // Student rows are listed only for the month the picker shows: never the previous month's numbers under the new label,
  // neither while the new month loads nor after its request failed
  const showRows = !!data && !!totals && data.month === month;

  const top = (
    <View style={{ gap: 14, paddingBottom: 12 }}>
      {header}
      <MonthPicker value={month} onChange={setMonth} />
      <Row wrap gap={8}>
        {month !== currentMonth ? <Button title="This month" variant="outline" size="sm" onPress={() => setMonth(currentMonth)} /> : null}
        {data ? <Badge label={rateLabel(data.salaryType, data.rate)} tone="violet" icon="percent" /> : null}
      </Row>
      {error && !loading ? (
        <ErrorState compact message={error} onRetry={retry} />
      ) : !data || !totals ? (
        <>
          <SkeletonTiles count={4} />
          <SkeletonList count={2} lines={4} />
        </>
      ) : (
        <View style={{ gap: 14, opacity: stale ? 0.5 : 1 }}>
          <TileGrid>
            <StatTile label="Total Monthly Fee" value={taka(totals.monthlyFee)} sub={`${totals.students} student${totals.students === 1 ? "" : "s"}${term ? " matching the search" : ""}`} icon="users" gradient="blue" />
            <StatTile
              label="Classes Done"
              value={`${totals.countedClasses} / ${totals.totalClasses}`}
              sub={
                totals.progress === null
                  ? `No schedules set${totals.doneClasses > 0 ? ` · ${totals.doneClasses} done` : ""}`
                  : `${totals.progress}% · ${totals.remainingClasses} left${totals.doneClasses > totals.countedClasses ? ` · ${totals.doneClasses - totals.countedClasses} extra` : ""}`
              }
              icon="book-open"
              gradient="sky"
            />
            <StatTile label="Salary (full month)" value={taka(totals.fullSalary)} sub={perStudent ? "All students together" : "Fixed monthly salary"} icon="dollar-sign" gradient="violet" />
            <StatTile label="Earned So Far" value={taka(totals.earnedSalary)} sub={totals.fullSalary > 0 ? `${Math.round((totals.earnedSalary / totals.fullSalary) * 100)}% of the full month` : "By classes done"} icon="credit-card" gradient="emerald" />
          </TileGrid>
          {data.generated ? (
            <Banner
              tone="success"
              title={`Salary for ${formatMonthKey(data.month)} is generated: ${taka(data.generated.calculatedAmount)}`}
              message={[data.generated.bonus > 0 ? `+ bonus ${taka(data.generated.bonus)}` : "", data.generated.deduction > 0 ? `− deduction ${taka(data.generated.deduction)}` : ""].filter(Boolean).join(" ") || undefined}
            >
              <Badge label={data.generated.status === "paid" ? "Paid" : "Due"} tone={data.generated.status === "paid" ? "success" : "warning"} />
            </Banner>
          ) : (
            <Banner tone="warning" message={`Salary for ${formatMonthKey(data.month)} has not been generated yet. Generate it from Salary History.`} />
          )}
        </View>
      )}
    </View>
  );

  return (
    <FlatList
      data={showRows ? students : []}
      keyExtractor={(s) => s._id}
      contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
      ListHeaderComponent={top}
      ListEmptyComponent={
        showRows ? (
          <EmptyState icon="users" title="No students to calculate" message={term ? "No students match your search." : "This teacher currently has no students assigned."} />
        ) : stale ? (
          <SkeletonList count={2} lines={4} />
        ) : undefined
      }
      ListFooterComponent={
        showRows && totals ? (
          <Row gap={8} align="flex-start" style={{ marginTop: 6 }}>
            <Icon name="info" size={14} color={c.textFaint} />
            <T variant="caption" color="muted" style={{ flex: 1 }}>
              Classes for the month come from each student&apos;s weekly schedule. “Earned so far” is the full-month salary in proportion to the classes completed, so it is a progress figure, not the
              payout.
              {totals.unscheduled > 0 ? ` ${totals.unscheduled} student${totals.unscheduled === 1 ? " has" : "s have"} no schedule and ${totals.unscheduled === 1 ? "is" : "are"} left out of the class totals.` : ""}
            </T>
          </Row>
        ) : undefined
      }
      renderItem={({ item }) => <StudentRow student={item} perStudent={perStudent} />}
    />
  );
}
