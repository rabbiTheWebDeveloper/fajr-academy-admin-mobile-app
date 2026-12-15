import React, { useEffect, useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { usePermissions } from "@/auth/PermissionContext";
import { copyText, openExternal } from "@/lib/device";
import { academyMonthKey, formatDateTime, formatMonthKey, formatTime12 } from "@/lib/format";
import { useDebounced, useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import {
  ActionMenu,
  Badge,
  Button,
  Card,
  Checkbox,
  Col,
  DateField,
  EmptyState,
  ErrorState,
  Fab,
  MonthPicker,
  Pagination,
  Row,
  Screen,
  SearchBar,
  Sheet,
  Select,
  SkeletonList,
  T,
  confirmAsync,
  toast,
  type ActionItem,
} from "@/ui";

import { ClassFormSheet } from "./classes/ClassFormSheet";
import { exportClasses, fetchAllClasses, type ExportFormat } from "./classes/export";
import { RoutineTracker } from "./classes/RoutineTracker";
import {
  ATTENDANCE_LABELS,
  CLASS_TYPE_LABELS,
  DAY_OPTIONS,
  STATUS_LABELS,
  STATUS_TONE,
  type ClassRow,
  type ClassStatus,
  type ClassesReply,
  type StudentAttendance,
  type TeacherActivityFilter,
} from "./classes/types";

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "startTime", label: "Start time" },
  { value: "duration", label: "Duration" },
];

/** The website's Teacher Class List (/teachers/classes): routine tracker, filters, create / edit, bulk delete and PDF / Excel export */
export default function TeacherClassesScreen() {
  const { c } = useTheme();
  const { can } = usePermissions();
  const canCreate = can("teacher-classes", "create");
  const canUpdate = can("teacher-classes", "update");
  const canDelete = can("teacher-classes", "delete");
  const [query, setQuery] = useState("");
  const search = useDebounced(query.trim(), 350);
  const [month, setMonth] = useState(() => academyMonthKey());
  const [teacherId, setTeacherId] = useState("all");
  const [activity, setActivity] = useState<TeacherActivityFilter>("all");
  const [courseId, setCourseId] = useState("all");
  const [status, setStatus] = useState("all");
  const [classType, setClassType] = useState("all");
  const [attendance, setAttendance] = useState("all");
  const [day, setDay] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [menuFor, setMenuFor] = useState<ClassRow | null>(null);
  const [viewing, setViewing] = useState<ClassRow | null>(null);
  const [form, setForm] = useState<{ open: boolean; row: ClassRow | null }>({ open: false, row: null });
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);

  const filterParams = useMemo(() => {
    const p: Record<string, string> = {};
    if (month) p.month = month;
    if (search) p.search = search;
    if (teacherId !== "all") p.teacherId = teacherId;
    if (activity !== "all") p.teacherActivity = activity;
    if (courseId !== "all") p.courseId = courseId;
    if (status !== "all") p.status = status;
    if (classType !== "all") p.classType = classType;
    if (attendance !== "all") p.studentAttendance = attendance;
    if (day !== "all") p.dayOfWeek = day;
    if (fromDate) p.fromDate = fromDate;
    if (toDate) p.toDate = toDate;
    if (sortBy !== "newest") p.sortBy = sortBy;
    return p;
  }, [month, search, teacherId, activity, courseId, status, classType, attendance, day, fromDate, toDate, sortBy]);

  const params = useMemo(() => ({ ...filterParams, page: String(page), limit: "15", withMeta: "true" }), [filterParams, page]);

  useEffect(() => {
    setPage(1);
    setSelected(new Set());
  }, [filterParams]);

  const { data, loading, error, refreshing, refresh, reload, retry } = useFetch<ClassesReply>("/api/admin/teachers/classes", params);

  const activeFilterCount = [teacherId !== "all", activity !== "all", courseId !== "all", status !== "all", classType !== "all", attendance !== "all", day !== "all", !!fromDate, !!toDate, sortBy !== "newest"].filter(Boolean).length;
  const resetFilters = () => {
    setTeacherId("all");
    setActivity("all");
    setCourseId("all");
    setStatus("all");
    setClassType("all");
    setAttendance("all");
    setDay("all");
    setFromDate("");
    setToDate("");
    setSortBy("newest");
  };

  const patch = async (row: ClassRow, body: { status?: ClassStatus; studentAttendance?: StudentAttendance }) => {
    try {
      await api.patch(`/api/admin/teachers/classes/${row._id}`, body);
      toast.success("Class updated.");
      void reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  const remove = async (row: ClassRow) => {
    const ok = await confirmAsync({ title: "Delete class?", message: `Class ${row.classId} will be removed permanently.`, confirmText: "Delete", destructive: true });
    if (!ok) return;
    try {
      await api.delete(`/api/admin/teachers/classes/${row._id}`);
      toast.success("Class deleted.");
      void reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  const bulkDelete = async () => {
    const ids = [...selected];
    if (!ids.length) return;
    const ok = await confirmAsync({ title: `Delete ${ids.length} classes?`, message: "The selected class sessions will be removed permanently.", confirmText: "Delete", destructive: true });
    if (!ok) return;
    setBusy("bulk");
    try {
      const reply = await api.delete<{ deletedCount?: number; message?: string }>("/api/admin/teachers/classes", { ids: ids.join(",") });
      toast.success(reply?.message || `${reply?.deletedCount ?? ids.length} classes deleted.`);
      setSelected(new Set());
      setSelecting(false);
      void reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const scopeLabel = () => {
    const parts = [month ? formatMonthKey(month) : fromDate || toDate ? `${fromDate || "Start"} to ${toDate || "Today"}` : "All months"];
    const t = data?.filterOptions?.teachers.find((x) => x._id === teacherId);
    if (t) parts.push(t.fullName);
    if (status !== "all") parts.push(STATUS_LABELS[status as ClassStatus] ?? status);
    if (search) parts.push(`"${search}"`);
    parts.push(`Sort: ${SORT_OPTIONS.find((s) => s.value === sortBy)?.label ?? sortBy}`);
    return parts.join(" · ");
  };
  const doExport = async (format: ExportFormat) => {
    setBusy(format);
    try {
      const rows = await fetchAllClasses(filterParams);
      if (!rows.length) {
        toast.error("No classes to export.");
        return;
      }
      await exportClasses(rows, format, scopeLabel());
    } catch (e) {
      toast.error(errorMessage(e, "Export failed."));
    } finally {
      setBusy(null);
    }
  };

  if (loading && !data) {
    return (
      <Screen>
        <SkeletonList />
      </Screen>
    );
  }
  if ((error && !data) || (data && data.success === false)) {
    return (
      <Screen>
        <ErrorState message={error || data?.message || "Failed to load class list."} onRetry={retry} />
      </Screen>
    );
  }

  const s = data?.summary;
  const opts = data?.filterOptions;
  const rows = data?.classes ?? [];

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const actions = (row: ClassRow): ActionItem[] => {
    const list: ActionItem[] = [{ key: "view", label: "View details", icon: "eye", onPress: () => setViewing(row) }];
    if (canUpdate) list.push({ key: "edit", label: "Edit class", icon: "edit-2", onPress: () => setForm({ open: true, row }) });
    if (row.meetLink) {
      list.push({ key: "join", label: "Open meeting link", icon: "video", onPress: () => void openExternal(row.meetLink as string) });
      list.push({ key: "copy", label: "Copy meeting link", icon: "copy", onPress: () => void copyText(row.meetLink as string, "Link copied") });
    }
    if (canUpdate) {
      (["scheduled", "completed", "cancelled", "paused"] as ClassStatus[]).filter((st) => st !== row.status).forEach((st) => list.push({ key: `st-${st}`, label: `Mark ${STATUS_LABELS[st]}`, icon: "check-circle", onPress: () => void patch(row, { status: st }) }));
      (["present", "absent", "not-marked"] as StudentAttendance[]).filter((a) => a !== row.studentAttendance).forEach((a) => list.push({ key: `at-${a}`, label: `Student ${ATTENDANCE_LABELS[a]}`, icon: "user-check", onPress: () => void patch(row, { studentAttendance: a }) }));
    }
    if (canDelete) list.push({ key: "del", label: "Delete class", icon: "trash-2", destructive: true, onPress: () => void remove(row) });
    return list;
  };

  const header = (
    <Col gap={12} style={{ marginBottom: 12 }}>
      <RoutineTracker
        month={month}
        overview={data?.routineOverview}
        rows={data?.teacherBreakdown ?? []}
        activity={activity}
        onActivityChange={setActivity}
        onPickTeacher={(id) => {
          setTeacherId(id);
          setActivity("all");
        }}
      />
      <Row gap={8} wrap>
        <Badge label={`Total ${s?.total ?? 0}`} tone="primary" />
        <Badge label={`Scheduled ${s?.scheduled ?? 0}`} tone="warning" />
        <Badge label={`Live ${s?.live ?? 0}`} tone="info" />
        {s?.paused ? <Badge label={`Paused ${s.paused}`} tone="neutral" /> : null}
        <Badge label={`Completed ${s?.completed ?? 0}`} tone="success" />
        <Badge label={`Cancelled ${s?.cancelled ?? 0}`} tone="danger" />
        <Badge label={`Present ${s?.present ?? 0}`} tone="success" />
        <Badge label={`Absent ${s?.absent ?? 0}`} tone="danger" />
        <Badge label={`Not marked ${s?.notMarked ?? 0}`} tone="neutral" />
      </Row>
      {month ? (
        <Row gap={8} align="center">
          <MonthPicker value={month} onChange={setMonth} style={{ flex: 1 }} />
          <Button title="All" size="sm" variant="outline" onPress={() => setMonth("")} />
        </Row>
      ) : (
        <Button title="All months · tap to pick a month" icon="calendar" variant="outline" onPress={() => setMonth(academyMonthKey())} />
      )}
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search class, teacher or student" />
      <Row gap={8} wrap>
        <Button title={`Filters${activeFilterCount ? ` (${activeFilterCount})` : ""}`} icon="sliders" size="sm" variant={showFilters ? "navy" : "outline"} onPress={() => setShowFilters((v) => !v)} />
        {activeFilterCount ? <Button title="Reset" icon="x" size="sm" variant="ghost" onPress={resetFilters} /> : null}
        <Button title="PDF" icon="file-text" size="sm" variant="secondary" loading={busy === "pdf"} onPress={() => void doExport("pdf")} />
        <Button title="Excel" icon="grid" size="sm" variant="secondary" loading={busy === "xlsx"} onPress={() => void doExport("xlsx")} />
        {canDelete ? (
          <Button
            title={selecting ? "Done" : "Select"}
            icon="check-square"
            size="sm"
            variant={selecting ? "navy" : "outline"}
            onPress={() => {
              setSelecting((v) => !v);
              setSelected(new Set());
            }}
          />
        ) : null}
      </Row>
      {showFilters ? (
        <Col gap={10}>
          <Select<string> label="Teacher" searchable value={teacherId} onChange={setTeacherId} options={[{ value: "all", label: "All teachers" }, ...(opts?.teachers ?? []).map((t) => ({ value: t._id, label: `${t.fullName}${t.teacherId ? ` (${t.teacherId})` : ""}` }))]} />
          <Select<string> label="Course" searchable value={courseId} onChange={setCourseId} options={[{ value: "all", label: "All courses" }, ...(opts?.courses ?? []).map((co) => ({ value: co._id, label: co.title }))]} />
          <Row gap={10} align="flex-start">
            <View style={{ flex: 1 }}>
              <Select<string> label="Status" value={status} onChange={setStatus} options={[{ value: "all", label: "All" }, ...(Object.keys(STATUS_LABELS) as ClassStatus[]).map((v) => ({ value: v, label: STATUS_LABELS[v] }))]} />
            </View>
            <View style={{ flex: 1 }}>
              <Select<string> label="Type" value={classType} onChange={setClassType} options={[{ value: "all", label: "All" }, ...Object.entries(CLASS_TYPE_LABELS).map(([v, l]) => ({ value: v, label: l }))]} />
            </View>
          </Row>
          <Row gap={10} align="flex-start">
            <View style={{ flex: 1 }}>
              <Select<string> label="Attendance" value={attendance} onChange={setAttendance} options={[{ value: "all", label: "All" }, ...Object.entries(ATTENDANCE_LABELS).map(([v, l]) => ({ value: v, label: l }))]} />
            </View>
            <View style={{ flex: 1 }}>
              <Select<string> label="Day" value={day} onChange={setDay} options={[{ value: "all", label: "All days" }, ...DAY_OPTIONS]} />
            </View>
          </Row>
          <Row gap={10} align="flex-start">
            <View style={{ flex: 1 }}>
              <DateField label="From" value={fromDate} onChange={setFromDate} max={toDate || undefined} clearable />
            </View>
            <View style={{ flex: 1 }}>
              <DateField label="To" value={toDate} onChange={setToDate} min={fromDate || undefined} clearable />
            </View>
          </Row>
          {(fromDate || toDate) && month ? (
            <Button title="Use date range only (clear month)" size="sm" variant="ghost" icon="calendar" onPress={() => setMonth("")} />
          ) : null}
          <Select<string> label="Sort" value={sortBy} onChange={setSortBy} options={SORT_OPTIONS} />
        </Col>
      ) : null}
      {selecting ? (
        <Row gap={8} justify="space-between" align="center">
          <Checkbox
            checked={rows.length > 0 && rows.every((r) => selected.has(r._id))}
            onChange={(on) => setSelected(on ? new Set(rows.map((r) => r._id)) : new Set())}
            label={`Select page (${selected.size} selected)`}
          />
          <Button title="Delete" icon="trash-2" size="sm" variant="danger" disabled={!selected.size} loading={busy === "bulk"} onPress={() => void bulkDelete()} />
        </Row>
      ) : null}
    </Col>
  );

  return (
    <Screen scroll={false} padded={false}>
      <FlatList
        data={rows}
        keyExtractor={(r) => r._id}
        ListHeaderComponent={header}
        ListEmptyComponent={<EmptyState icon="calendar" title="No classes match these filters." />}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        contentContainerStyle={{ padding: 16, paddingBottom: 96 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
        ListFooterComponent={<Pagination page={page} totalPages={data?.pagination?.totalPages ?? 1} onChange={setPage} total={data?.pagination?.total} style={{ marginTop: 12 }} />}
        renderItem={({ item }) => (
          <Card padding={14} onPress={() => (selecting ? toggle(item._id) : setMenuFor(item))}>
            <Row gap={8} justify="space-between">
              {selecting ? <Checkbox checked={selected.has(item._id)} onChange={() => toggle(item._id)} /> : null}
              <T variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                {item.teacher?.fullName || "Teacher"} → {item.student?.fullName || "Student"}
              </T>
              <Badge label={STATUS_LABELS[item.status] ?? item.status} tone={STATUS_TONE[item.status] ?? "neutral"} />
            </Row>
            <T variant="small" color="muted" numberOfLines={1}>
              {item.course?.title || "—"} · {CLASS_TYPE_LABELS[item.classType] ?? item.classType} · {item.classId}
            </T>
            <Row gap={8} justify="space-between" style={{ marginTop: 4 }}>
              <T variant="caption" color="faint">
                {item.dayOfWeek} · {formatTime12(item.startTime)} – {formatTime12(item.endTime)} · {item.duration}m{item.actualDuration != null ? ` (${item.actualDuration}m actual)` : ""}
              </T>
              <Badge label={ATTENDANCE_LABELS[item.studentAttendance] ?? item.studentAttendance} tone={item.studentAttendance === "present" ? "success" : item.studentAttendance === "absent" ? "danger" : "neutral"} />
            </Row>
            {item.startedAt ? (
              <T variant="caption" color="faint">
                Started {formatDateTime(item.startedAt)}
                {item.endedAt ? ` · Ended ${formatDateTime(item.endedAt)}` : ""}
              </T>
            ) : null}
            {item.topic ? (
              <T variant="small" color="muted" numberOfLines={2}>
                {item.topic}
              </T>
            ) : null}
          </Card>
        )}
      />
      {canCreate && !selecting ? <Fab label="Create class" onPress={() => setForm({ open: true, row: null })} /> : null}
      <ActionMenu visible={!!menuFor} onClose={() => setMenuFor(null)} title={menuFor?.classId} subtitle={menuFor?.student?.fullName} actions={menuFor ? actions(menuFor) : []} />
      <ClassFormSheet
        visible={form.open}
        initial={form.row}
        teachers={opts?.teachers ?? []}
        courses={opts?.courses ?? []}
        students={opts?.students ?? []}
        onClose={() => setForm({ open: false, row: null })}
        onSaved={() => {
          setForm({ open: false, row: null });
          void reload();
        }}
      />
      <ClassDetailSheet row={viewing} onClose={() => setViewing(null)} />
    </Screen>
  );
}

function ClassDetailSheet({ row, onClose }: { row: ClassRow | null; onClose: () => void }) {
  const lines: [string, string][] = row
    ? [
        ["Class ID", row.classId],
        ["Teacher", `${row.teacher?.fullName || "—"}${row.teacher?.teacherId ? ` (${row.teacher.teacherId})` : ""}`],
        ["Student", `${row.student?.fullName || "—"}${row.student?.studentId ? ` (${row.student.studentId})` : ""}`],
        ["Course", row.course?.title || "—"],
        ["Topic", row.topic || "—"],
        ["Type", CLASS_TYPE_LABELS[row.classType] ?? row.classType],
        ["Schedule", `${row.dayOfWeek} · ${formatTime12(row.startTime)} – ${formatTime12(row.endTime)}`],
        ["Duration", `${row.duration} min${row.actualDuration != null ? ` (actual ${row.actualDuration} min)` : ""}`],
        ["Status", STATUS_LABELS[row.status] ?? row.status],
        ["Attendance", ATTENDANCE_LABELS[row.studentAttendance] ?? row.studentAttendance],
        ["Started", row.startedAt ? formatDateTime(row.startedAt) : "—"],
        ["Ended", row.endedAt ? formatDateTime(row.endedAt) : "—"],
        ["Meeting link", row.meetLink || "—"],
        ["Notes", row.notes || "—"],
      ]
    : [];
  return (
    <Sheet visible={!!row} onClose={onClose} title={row ? `Class ${row.classId}` : ""}>
      <Col gap={8}>
        {lines.map(([k, v]) => (
          <Row key={k} gap={10} justify="space-between" align="flex-start">
            <T variant="small" color="faint" style={{ width: 96 }}>
              {k}
            </T>
            <T variant="small" style={{ flex: 1, textAlign: "right" }} selectable>
              {v}
            </T>
          </Row>
        ))}
      </Col>
    </Sheet>
  );
}
