import React, { useEffect, useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { usePermissions } from "@/auth/PermissionContext";
import { copyText, openExternal } from "@/lib/device";
import { academyMonthKey, formatTime12, titleCase } from "@/lib/format";
import { useDebounced, useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { ActionMenu, Badge, Card, Col, EmptyState, ErrorState, MonthPicker, Pagination, Row, Screen, SearchBar, Select, SkeletonList, T, confirmAsync, toast, type ActionItem } from "@/ui";

type ClassStatus = "scheduled" | "in-progress" | "completed" | "cancelled" | "paused";
type Attendance = "present" | "absent" | "not-marked";

interface ClassRow {
  _id: string;
  classId: string;
  teacher?: { _id: string; fullName: string } | null;
  student?: { fullName: string; studentId?: string } | null;
  course?: { title: string } | null;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  classType: string;
  status: ClassStatus;
  studentAttendance: Attendance;
  topic?: string;
  meetLink?: string | null;
}
interface Reply {
  success: boolean;
  message?: string;
  classes: ClassRow[];
  pagination?: { totalPages: number; total: number };
  summary?: { total: number; scheduled: number; live: number; completed: number; cancelled: number; present: number; absent: number; notMarked: number };
  filterOptions?: { teachers: { _id: string; fullName: string }[]; courses: { _id: string; title: string }[] };
}

const STATUS_TONE: Record<string, "success" | "warning" | "danger" | "info" | "neutral"> = {
  completed: "success",
  "in-progress": "info",
  scheduled: "warning",
  paused: "neutral",
  cancelled: "danger",
};

/** The website's Teacher Class List (/teachers/classes): every class session with filters, quick status / attendance updates and delete */
export default function TeacherClassesScreen() {
  const { c } = useTheme();
  const { can } = usePermissions();
  const canUpdate = can("teacher-classes", "update");
  const canDelete = can("teacher-classes", "delete");
  const [query, setQuery] = useState("");
  const search = useDebounced(query.trim(), 350);
  const [month, setMonth] = useState(() => academyMonthKey());
  const [teacherId, setTeacherId] = useState("all");
  const [courseId, setCourseId] = useState("all");
  const [status, setStatus] = useState("all");
  const [classType, setClassType] = useState("all");
  const [attendance, setAttendance] = useState("all");
  const [page, setPage] = useState(1);
  const [menuFor, setMenuFor] = useState<ClassRow | null>(null);

  const params = useMemo(() => {
    const p: Record<string, string> = { page: String(page), limit: "15", month, withMeta: "true" };
    if (search) p.search = search;
    if (teacherId !== "all") p.teacherId = teacherId;
    if (courseId !== "all") p.courseId = courseId;
    if (status !== "all") p.status = status;
    if (classType !== "all") p.classType = classType;
    if (attendance !== "all") p.studentAttendance = attendance;
    return p;
  }, [page, month, search, teacherId, courseId, status, classType, attendance]);

  useEffect(() => setPage(1), [search, month, teacherId, courseId, status, classType, attendance]);

  const { data, loading, error, refreshing, refresh, reload, retry } = useFetch<Reply>("/api/admin/teachers/classes", params);

  const patch = async (row: ClassRow, body: { status?: ClassStatus; studentAttendance?: Attendance }) => {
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

  const actions = (row: ClassRow): ActionItem[] => {
    const list: ActionItem[] = [];
    if (row.meetLink) {
      list.push({ key: "join", label: "Open meeting link", icon: "video", onPress: () => void openExternal(row.meetLink as string) });
      list.push({ key: "copy", label: "Copy meeting link", icon: "copy", onPress: () => void copyText(row.meetLink as string, "Link copied") });
    }
    if (canUpdate) {
      (["scheduled", "completed", "cancelled", "paused"] as ClassStatus[]).filter((st) => st !== row.status).forEach((st) => list.push({ key: `st-${st}`, label: `Mark ${titleCase(st)}`, icon: "check-circle", onPress: () => void patch(row, { status: st }) }));
      (["present", "absent", "not-marked"] as Attendance[]).filter((a) => a !== row.studentAttendance).forEach((a) => list.push({ key: `at-${a}`, label: `Student ${titleCase(a)}`, icon: "user-check", onPress: () => void patch(row, { studentAttendance: a }) }));
    }
    if (canDelete) list.push({ key: "del", label: "Delete class", icon: "trash-2", destructive: true, onPress: () => void remove(row) });
    return list;
  };

  const header = (
    <Col gap={12} style={{ marginBottom: 12 }}>
      <Row gap={8} wrap>
        <Badge label={`Total ${s?.total ?? 0}`} tone="primary" />
        <Badge label={`Scheduled ${s?.scheduled ?? 0}`} tone="warning" />
        <Badge label={`Live ${s?.live ?? 0}`} tone="info" />
        <Badge label={`Completed ${s?.completed ?? 0}`} tone="success" />
        <Badge label={`Cancelled ${s?.cancelled ?? 0}`} tone="danger" />
        <Badge label={`Present ${s?.present ?? 0}`} tone="success" />
        <Badge label={`Absent ${s?.absent ?? 0}`} tone="danger" />
      </Row>
      <MonthPicker value={month} onChange={setMonth} />
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search class, teacher or student" />
      <Select<string> label="Teacher" value={teacherId} onChange={setTeacherId} options={[{ value: "all", label: "All teachers" }, ...(opts?.teachers ?? []).map((t) => ({ value: t._id, label: t.fullName }))]} />
      <Select<string> label="Course" value={courseId} onChange={setCourseId} options={[{ value: "all", label: "All courses" }, ...(opts?.courses ?? []).map((co) => ({ value: co._id, label: co.title }))]} />
      <Row gap={10} align="flex-start">
        <View style={{ flex: 1 }}>
          <Select<string> label="Status" value={status} onChange={setStatus} options={[{ value: "all", label: "All" }, ...["scheduled", "in-progress", "completed", "cancelled", "paused"].map((v) => ({ value: v, label: titleCase(v) }))]} />
        </View>
        <View style={{ flex: 1 }}>
          <Select<string> label="Type" value={classType} onChange={setClassType} options={[{ value: "all", label: "All" }, { value: "regular", label: "Regular" }, { value: "retake", label: "Retake" }, { value: "makeup", label: "Makeup" }]} />
        </View>
      </Row>
      <Select<string> label="Student attendance" value={attendance} onChange={setAttendance} options={[{ value: "all", label: "All" }, { value: "present", label: "Present" }, { value: "absent", label: "Absent" }, { value: "not-marked", label: "Not marked" }]} />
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
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
        ListFooterComponent={<Pagination page={page} totalPages={data?.pagination?.totalPages ?? 1} onChange={setPage} total={data?.pagination?.total} style={{ marginTop: 12 }} />}
        renderItem={({ item }) => (
          <Card padding={14} onPress={() => (actions(item).length ? setMenuFor(item) : undefined)}>
            <Row gap={8} justify="space-between">
              <T variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                {item.teacher?.fullName || "Teacher"} → {item.student?.fullName || "Student"}
              </T>
              <Badge label={titleCase(item.status)} tone={STATUS_TONE[item.status] ?? "neutral"} />
            </Row>
            <T variant="small" color="muted" numberOfLines={1}>
              {item.course?.title || "—"} · {titleCase(item.classType)} · {item.classId}
            </T>
            <Row gap={8} justify="space-between" style={{ marginTop: 4 }}>
              <T variant="caption" color="faint">
                {item.dayOfWeek} · {formatTime12(item.startTime)} – {formatTime12(item.endTime)}
              </T>
              <Badge label={titleCase(item.studentAttendance)} tone={item.studentAttendance === "present" ? "success" : item.studentAttendance === "absent" ? "danger" : "neutral"} />
            </Row>
            {item.topic ? (
              <T variant="small" color="muted" numberOfLines={2}>
                {item.topic}
              </T>
            ) : null}
          </Card>
        )}
      />
      <ActionMenu visible={!!menuFor} onClose={() => setMenuFor(null)} title={menuFor?.classId} subtitle={menuFor?.student?.fullName} actions={menuFor ? actions(menuFor) : []} />
    </Screen>
  );
}
