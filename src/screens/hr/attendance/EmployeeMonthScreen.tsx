// One person's month: the app's page for the website's attendance employee-modal.tsx. Every day of the month with what
// it is, the person's leave, and (for HR with the rights) adding or correcting a day and recording or removing leave.
import React, { useCallback, useEffect, useState } from "react";
import { View, useWindowDimensions } from "react-native";

import { api, errorMessage } from "@/api/client";
import { useFetch } from "@/lib/hooks";
import { useRouteParams, useSetTitle } from "@/navigation/nav";
import { useTheme } from "@/theme/ThemeContext";
import { Avatar, Badge, Banner, Button, Card, EmptyState, ErrorState, MonthPicker, Row, Screen, SectionHeader, Segmented, SkeletonList, T, TileGrid, confirmAsync, toast } from "@/ui";
import { DayCard } from "@/screens/hr/attendance/DayCard";
import { EditDaySheet } from "@/screens/hr/attendance/EditDaySheet";
import { LeaveSheet } from "@/screens/hr/attendance/LeaveSheet";
import { LEAVE_TYPE_LABELS, dhakaDate, formatMinutes, isMonth, monthLabel, type EmployeeMonthData, type LeaveEntry, type MonthDay } from "@/screens/hr/lib/attendance-config";
import { roleLabel } from "@/screens/hr/lib/hr-config";
import { IdPill, RoleBadge } from "@/screens/hr/parts";

type Tab = "attendance" | "leave";

interface Params extends Record<string, unknown> {
  id: string;
  name: string;
  month: string;
  tab: Tab;
}

function MiniStat({ label, value, hint, tone }: { label: string; value: string | number; hint: string; tone?: "success" | "danger" | "violet" | "primary" | "warning" }) {
  const color = tone === "warning" && value === 0 ? "muted" : tone;
  return (
    <Card padding={10} tone={tone}>
      <T variant="label" color={tone ?? "muted"} numberOfLines={1} style={{ letterSpacing: 0.4 }}>
        {label}
      </T>
      <T variant="h2" color={color} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </T>
      <T variant="caption" color="muted" numberOfLines={1}>
        {hint}
      </T>
    </Card>
  );
}

const LeaveCard = React.memo(function LeaveCard({ leave, onDelete }: { leave: LeaveEntry; onDelete?: (leave: LeaveEntry) => void }) {
  return (
    <Card padding={14} style={{ gap: 6 }}>
      <Row wrap gap={8}>
        <Badge label={`${LEAVE_TYPE_LABELS[leave.leaveType] || leave.leaveType} Leave`} tone="violet" />
        <T variant="smallStrong">
          {leave.fromDate} → {leave.toDate}
        </T>
        <T variant="caption" color="muted">
          ({leave.daysInMonth} days this month)
        </T>
      </Row>
      {leave.reason ? (
        <T variant="small" color="muted">
          <T variant="smallStrong" color="muted">
            Reason:
          </T>{" "}
          {leave.reason}
        </T>
      ) : null}
      {leave.createdByName ? (
        <T variant="caption" color="muted">
          Recorded by {leave.createdByName}
        </T>
      ) : null}
      {onDelete ? <Button title="Delete" icon="trash-2" variant="dangerSoft" size="sm" onPress={() => onDelete(leave)} style={{ alignSelf: "flex-end" }} /> : null}
    </Card>
  );
});

export default function EmployeeMonthScreen() {
  const { c } = useTheme();
  const params = useRouteParams<Params>();
  const setTitle = useSetTitle();
  const id = typeof params.id === "string" ? params.id : "";
  const fallbackName = typeof params.name === "string" && params.name ? params.name : "Employee";
  const thisMonth = dhakaDate().slice(0, 7);
  const [month, setMonth] = useState(() => (isMonth(params.month) && params.month <= thisMonth ? params.month : thisMonth));
  const [tab, setTab] = useState<Tab>(params.tab === "leave" ? "leave" : "attendance");
  const [editing, setEditing] = useState<MonthDay | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  // Three stats a row leave about 80 px for a label on a 360 px phone, too little for "No Check-out"; narrow phones
  // (or large system text) get two a row so every label shows in full
  const { width, fontScale } = useWindowDimensions();
  const statColumns = width / Math.max(fontScale, 1) >= 400 ? 3 : 2;

  const { data, loading, error, refreshing, refresh, reload, retry } = useFetch<EmployeeMonthData>(id ? `/api/hr/attendance/employee/${id}` : null, { month });

  const employee = data?.employee;
  const name = employee?.fullName || fallbackName;
  useEffect(() => {
    setTitle(name);
  }, [name, setTitle]);

  const viewer = data?.viewer;
  const locked = data?.selfLocked ?? true;
  // The routes behind each button: PUT a day needs Update, POST leave needs Create, the deletes need Delete
  const canEditDay = !!viewer && !locked && viewer.canUpdate;
  const canRecordLeave = !!viewer && !locked && viewer.canCreate;
  const canDelete = !!viewer && !locked && viewer.canDelete;
  // Without Update, a recorded day still opens (read only) for someone who may delete it
  const deleteOnly = !canEditDay && canDelete;

  const openDay = useCallback((day: MonthDay) => {
    setEditing(day);
    setEditOpen(true);
  }, []);

  const deleteLeave = useCallback(
    async (leave: LeaveEntry) => {
      const ok = await confirmAsync({ title: "Remove this leave?", message: "Are you sure you want to remove this leave entry?", confirmText: "Remove", destructive: true });
      if (!ok) return;
      try {
        const reply = await api.delete<{ message?: string }>(`/api/hr/attendance/employee/${id}/leave`, { leaveId: leave._id });
        toast.success(reply.message || "Leave record removed successfully.");
        void reload();
      } catch (e) {
        toast.error(errorMessage(e));
      }
    },
    [id, reload]
  );

  if (!id) {
    return (
      <Screen>
        <EmptyState icon="user-x" title="No employee chosen" message="Open a person from the attendance list." />
      </Screen>
    );
  }

  const counts = data?.counts;
  const todayStr = dhakaDate();

  return (
    <>
      <Screen onRefresh={refresh} refreshing={refreshing}>
        <Card padding={14}>
          <Row gap={12}>
            <Avatar uri={employee?.avatar || null} name={name} size={52} />
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <Row gap={6}>
                <T variant="title" numberOfLines={1} style={{ flexShrink: 1 }}>
                  {name}
                </T>
                {employee?.employeeId ? <IdPill value={employee.employeeId} /> : null}
                {employee ? (
                  <View
                    accessible
                    accessibilityLabel={employee.isActive ? "Active employee" : "Inactive account"}
                    style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: employee.isActive ? c.success : c.danger }}
                  />
                ) : null}
              </Row>
              <Row wrap gap={6}>
                {employee?.role ? <RoleBadge role={employee.role} /> : null}
                {/* Skip a designation that only repeats the role badge beside it */}
                {employee?.designation && employee.designation !== roleLabel(employee.role) ? (
                  <T variant="small" color="muted" numberOfLines={1}>
                    • {employee.designation}
                  </T>
                ) : null}
                {employee?.department ? (
                  <T variant="small" color="muted" numberOfLines={1}>
                    • {employee.department}
                  </T>
                ) : null}
                {employee?.bloodGroup ? <Badge label={employee.bloodGroup} tone="danger" icon="droplet" /> : null}
              </Row>
            </View>
          </Row>
        </Card>

        <MonthPicker value={month} max={thisMonth} onChange={setMonth} />

        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "attendance", label: counts ? `Attendance ${counts.attended ?? 0}/${counts.totalDays ?? "—"}` : "Attendance Log", icon: "calendar" },
            { value: "leave", label: "Leave Records", icon: "clock", count: data?.leaves.length ? data.leaves.length : undefined },
          ]}
        />

        {error && data ? (
          <Banner tone="danger" title="Could not load employee attendance" message={error}>
            <Button title="Retry" size="sm" variant="outline" onPress={retry} />
          </Banner>
        ) : null}

        {loading && (!data || data.month !== month) ? (
          <SkeletonList count={5} />
        ) : error && !data ? (
          <ErrorState title="Could not load employee attendance" message={error} onRetry={retry} />
        ) : data && tab === "attendance" ? (
          <>
            <TileGrid columns={statColumns} gap={8}>
              <MiniStat label="Total Days" value={counts?.totalDays ?? "—"} hint="Working days" />
              <MiniStat label="Attended" value={counts?.attended ?? 0} hint="Present" tone="success" />
              <MiniStat label="Missed" value={counts?.missed ?? 0} hint="Absent" tone="danger" />
              <MiniStat label="Leave" value={counts?.leave ?? 0} hint="Approved" tone="violet" />
              <MiniStat label="Hours" value={formatMinutes(data.minutes)} hint="Completed" tone="primary" />
              <MiniStat label="No Check-out" value={data.noCheckout} hint="Incomplete" tone="warning" />
            </TileGrid>

            <SectionHeader
              title={`Monthly Attendance Log · ${monthLabel(month)}`}
              subtitle={
                canEditDay
                  ? "Full daily breakdown. Tap \"Edit\" on any day to modify or add attendance."
                  : deleteOnly
                    ? "Full daily breakdown. Tap \"View\" on a recorded day to see it in full or delete it."
                    : "Full daily breakdown."
              }
              action={data.selfLocked ? <Badge label="Self-record (read only)" tone="warning" /> : undefined}
            />
            {data.days.map((day) => (
              <DayCard key={day.date} day={day} isToday={day.date === todayStr} onEdit={canEditDay || (deleteOnly && day.record) ? openDay : undefined} viewOnly={deleteOnly} />
            ))}
          </>
        ) : data ? (
          <>
            <SectionHeader
              title="Leave History & Records"
              subtitle={`Leaves recorded for this employee that cover ${monthLabel(month)}.`}
              action={canRecordLeave ? <Button title="Record Leave" icon="plus" size="sm" onPress={() => setLeaveOpen(true)} /> : undefined}
            />
            {data.leaves.length === 0 ? (
              <Card>
                <EmptyState compact icon="clock" title="No leave recorded for this month" message="Approved employee leaves will appear here." tone="violet" />
              </Card>
            ) : (
              data.leaves.map((leave) => <LeaveCard key={leave._id} leave={leave} onDelete={canDelete ? deleteLeave : undefined} />)
            )}
          </>
        ) : null}
      </Screen>

      <EditDaySheet visible={editOpen} day={editing} userId={id} canSave={canEditDay} canDelete={canDelete} onClose={() => setEditOpen(false)} onChanged={() => void reload()} />
      <LeaveSheet visible={leaveOpen} userId={id} personName={name} month={month} onClose={() => setLeaveOpen(false)} onSaved={() => void reload()} />
    </>
  );
}
