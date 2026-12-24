import React, { useMemo, useState } from "react";
import { View } from "react-native";

import { academyDateKey, academyMonthKey, formatDate, shiftDateKey, shiftMonthKey } from "@/lib/format";
import { Button, Chip, DateField, FilterRow, Row, Select, Sheet, T, type Option } from "@/ui";
import type { DueFollowUpCounts } from "@/screens/students/parts/FollowUpSheets";
import { STATUS_OPTIONS, byName, currentMonthLabel, formatRoleLabel, isCrmOrSalesUser, monthChoices, type CountryOption, type CourseLite, type TeacherLite, type UserLite } from "@/screens/students/parts/shared";

/** The list filters the website keeps in the URL */
export interface StudentFilters {
  status: string;
  month: string;
  paymentStatus: string;
  teacherFilter: string;
  crmFilter: string;
  /** Country code of the student's phone number (WhatsApp number when there is no phone) */
  country: string;
  fromDate: string;
  toDate: string;
  /** Only set when another page opens the list for one course (the website's courses page links /students?courseId=) */
  courseId: string;
  /** General follow-up state: due, overdue, due-today, scheduled, has-followup, no-followup */
  followUpFilter: string;
  /** Fee due follow-up state: due, overdue, due-today, pending, resolved, fee-due-unfollowed, fee-due-followed */
  dueFollowUpFilter: string;
}

export const defaultFilters = (): StudentFilters => ({
  status: "",
  month: currentMonthLabel(),
  paymentStatus: "",
  teacherFilter: "",
  crmFilter: "",
  country: "",
  fromDate: "",
  toDate: "",
  courseId: "",
  followUpFilter: "",
  dueFollowUpFilter: "",
});

interface Props {
  filters: StudentFilters;
  onChange: (patch: Partial<StudentFilters>) => void;
  teachers: TeacherLite[];
  users: UserLite[];
  courses: CourseLite[];
  showReset: boolean;
  onReset: () => void;
  /** The due follow-up counts the list reply carries, for the quick chips */
  dueCounts?: DueFollowUpCounts;
  /** Only the countries existing students have; the list reply carries them */
  countries?: CountryOption[];
}

const FOLLOW_UP_OPTIONS: Option[] = [
  { value: "", label: "All Follow-ups" },
  { value: "due", label: "Due (Overdue + Today)" },
  { value: "overdue", label: "Overdue" },
  { value: "due-today", label: "Due Today" },
  { value: "scheduled", label: "Scheduled" },
  { value: "has-followup", label: "Has Follow-up" },
  { value: "no-followup", label: "No Follow-up" },
];

const DUE_FOLLOW_UP_OPTIONS: Option[] = [
  { value: "", label: "All Due Follow-ups" },
  { value: "due", label: "Due Reminder (Overdue + Today)" },
  { value: "overdue", label: "Overdue Due Follow-ups" },
  { value: "due-today", label: "Due Today" },
  { value: "pending", label: "Pending / Promised" },
  { value: "resolved", label: "Resolved" },
  { value: "fee-due-unfollowed", label: "Fee Unpaid · No Due F/U" },
  { value: "fee-due-followed", label: "Fee Unpaid · Followed Up" },
];

const PAYMENT_OPTIONS: Option[] = [
  { value: "", label: "All Payments" },
  { value: "paid", label: "Paid" },
  { value: "unpaid", label: "Unpaid" },
  { value: "pending", label: "Pending Approval" },
];

/** Status, month, payment, teacher and CRM pickers in one sideways row, and the created-date range in a sheet */
export function FilterBar({ filters, onChange, teachers, users, courses, showReset, onReset, dueCounts, countries }: Props) {
  const [datesOpen, setDatesOpen] = useState(false);
  const current = currentMonthLabel();

  const statusOptions = useMemo<Option[]>(() => [{ value: "", label: "All Status" }, ...STATUS_OPTIONS], []);
  const monthOptions = useMemo<Option[]>(() => {
    const list = monthChoices();
    if (filters.month && !list.includes(filters.month)) list.push(filters.month);
    return list.map((m) => ({ value: m, label: m === current ? `${m} (Current)` : m }));
  }, [filters.month, current]);
  const teacherOptions = useMemo<Option[]>(
    () => [
      { value: "", label: "All Teachers" },
      { value: "assigned", label: "Assigned" },
      { value: "unassigned", label: "Unassigned" },
      ...[...teachers].sort(byName).map((t) => ({ value: t._id, label: `${t.fullName || "Teacher"}${t.teacherId ? ` (${t.teacherId})` : ""}` })),
    ],
    [teachers]
  );
  const crmOptions = useMemo<Option[]>(
    () => [
      { value: "", label: "All CRM Staff" },
      { value: "assigned", label: "Assigned CRM" },
      { value: "unassigned", label: "Unassigned CRM" },
      ...users
        .filter(isCrmOrSalesUser)
        .sort(byName)
        .map((u) => ({ value: u._id, label: `${u.fullName || "User"} (${formatRoleLabel(u.role)})` })),
    ],
    [users]
  );

  const countryOptions = useMemo<Option[]>(() => {
    const list = (countries ?? []).map((country) => ({ value: country.code, label: `${country.name} (${country.count})` }));
    // A country no student has any more still shows as selected
    if (filters.country && !list.some((country) => country.value === filters.country)) list.push({ value: filters.country, label: countries ? `${filters.country} (0)` : filters.country });
    return [{ value: "", label: "All Countries" }, ...list];
  }, [countries, filters.country]);

  const dateLabel =
    filters.fromDate || filters.toDate ? `${filters.fromDate ? formatDate(filters.fromDate, "dayMonth") : "…"} → ${filters.toDate ? formatDate(filters.toDate, "dayMonth") : "…"}` : "Created date";
  const courseName = filters.courseId ? courses.find((c) => c._id === filters.courseId)?.title || "Selected course" : "";

  const preset = (kind: "today" | "thisMonth" | "last30Days") => {
    const today = academyDateKey();
    if (kind === "today") onChange({ fromDate: today, toDate: today });
    else if (kind === "thisMonth") {
      const month = academyMonthKey();
      onChange({ fromDate: `${month}-01`, toDate: shiftDateKey(`${shiftMonthKey(month, 1)}-01`, -1) });
    } else onChange({ fromDate: shiftDateKey(today, -30), toDate: today });
  };

  return (
    <View style={{ gap: 10 }}>
      <FilterRow>
        <Chip label={dateLabel} icon="calendar" selected={!!(filters.fromDate || filters.toDate)} onPress={() => setDatesOpen(true)} />
        <Select compact value={filters.status} options={statusOptions} onChange={(status) => onChange({ status })} title="Status" icon="activity" containerStyle={{ minWidth: 130 }} />
        <Select compact value={filters.month} options={monthOptions} onChange={(month) => onChange({ month })} title="Month" icon="calendar" containerStyle={{ minWidth: 170 }} />
        <Select compact value={filters.paymentStatus} options={PAYMENT_OPTIONS} onChange={(paymentStatus) => onChange({ paymentStatus })} title="Payment" icon="credit-card" containerStyle={{ minWidth: 150 }} />
        <Select compact value={filters.teacherFilter} options={teacherOptions} onChange={(teacherFilter) => onChange({ teacherFilter })} title="Teacher" icon="user" searchable containerStyle={{ minWidth: 160, maxWidth: 220 }} />
        <Select compact value={filters.crmFilter} options={crmOptions} onChange={(crmFilter) => onChange({ crmFilter })} title="CRM In Charge" icon="briefcase" searchable containerStyle={{ minWidth: 160, maxWidth: 220 }} />
        <Select compact value={filters.country} options={countryOptions} onChange={(country) => onChange({ country })} title="Country" icon="globe" searchable containerStyle={{ minWidth: 150, maxWidth: 220 }} />
        <Select compact value={filters.followUpFilter} options={FOLLOW_UP_OPTIONS} onChange={(followUpFilter) => onChange({ followUpFilter })} title="Follow-up" icon="message-square" containerStyle={{ minWidth: 160 }} />
        <Select compact value={filters.dueFollowUpFilter} options={DUE_FOLLOW_UP_OPTIONS} onChange={(dueFollowUpFilter) => onChange({ dueFollowUpFilter })} title="Due Follow-up" icon="bell" containerStyle={{ minWidth: 170 }} />
        {showReset ? <Chip label="Reset Filters" icon="rotate-ccw" onPress={onReset} /> : null}
      </FilterRow>
      <FilterRow>
        {[
          { key: "due", label: "All Due", count: dueCounts?.dueCount },
          { key: "overdue", label: "Overdue", count: dueCounts?.overdueCount },
          { key: "due-today", label: "Due Today", count: dueCounts?.dueTodayCount },
          { key: "pending", label: "Pending / Promised", count: dueCounts?.pendingCount },
          { key: "fee-due-unfollowed", label: `${filters.month} Unpaid · No Due F/U`, count: undefined },
        ].map((pill) => (
          <Chip
            key={pill.key}
            label={pill.label}
            icon={pill.key === "due" ? "bell" : undefined}
            count={pill.count ?? undefined}
            selected={filters.dueFollowUpFilter === pill.key}
            onPress={() => onChange({ dueFollowUpFilter: filters.dueFollowUpFilter === pill.key ? "" : pill.key })}
          />
        ))}
      </FilterRow>
      {filters.courseId ? (
        <Row>
          <Chip label={`Course: ${courseName}`} icon="x" selected onPress={() => onChange({ courseId: "" })} />
        </Row>
      ) : null}

      <Sheet
        visible={datesOpen}
        onClose={() => setDatesOpen(false)}
        title="Created date"
        subtitle="Show students whose record was created in this range"
        footer={
          <Row>
            {filters.fromDate || filters.toDate ? <Button title="Clear Dates" icon="x" variant="dangerSoft" style={{ flex: 1 }} block onPress={() => onChange({ fromDate: "", toDate: "" })} /> : null}
            <Button title="Done" style={{ flex: 1 }} block onPress={() => setDatesOpen(false)} />
          </Row>
        }
      >
        <DateField label="From" value={filters.fromDate} onChange={(fromDate) => onChange({ fromDate })} clearable />
        <DateField label="To" value={filters.toDate} onChange={(toDate) => onChange({ toDate })} clearable />
        <T variant="smallStrong" color="muted">
          Quick ranges
        </T>
        <Row>
          <Button title="Today" variant="outline" size="sm" style={{ flex: 1 }} block onPress={() => preset("today")} />
          <Button title="This Month" variant="outline" size="sm" style={{ flex: 1 }} block onPress={() => preset("thisMonth")} />
          <Button title="30 Days" variant="outline" size="sm" style={{ flex: 1 }} block onPress={() => preset("last30Days")} />
        </Row>
      </Sheet>
    </View>
  );
}
