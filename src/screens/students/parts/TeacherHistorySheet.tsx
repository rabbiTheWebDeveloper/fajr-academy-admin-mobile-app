import React, { useMemo, useState } from "react";
import { View } from "react-native";

import { absoluteUrl, api, errorMessage } from "@/api/client";
import { usePermissions } from "@/auth/PermissionContext";
import { successFeedback } from "@/lib/device";
import { academyDateKey, formatDate } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Avatar, Badge, Banner, Button, Chip, DateField, EmptyState, ErrorState, Icon, Input, LoadingView, Row, SearchBar, Select, Sheet, T, toast } from "@/ui";
import { teacherOptions } from "@/screens/students/parts/StudentFormFields";
import { statusTone, type SaveReply, type Student, type TeacherLite } from "@/screens/students/parts/shared";

interface HistoryEntry {
  _id: string;
  teacher?: { _id: string; fullName?: string; teacherId?: string; avatar?: string; phone?: string; email?: string } | null;
  teacherName?: string;
  teacherIdCode?: string;
  assignedAt?: string | null;
  unassignedAt?: string | null;
  note?: string;
  isActive?: boolean;
}

interface HistoryReply {
  success?: boolean;
  message?: string;
  student?: { fullName?: string; studentId?: string; status?: string; course?: string };
  history?: HistoryEntry[];
}

type Filter = "all" | "active" | "past";
type Mode = "none" | "assign" | "unassign";

/** "3 mo 12d", "1 yr 2m", "Same day": the website's calcDuration */
function calcDuration(from?: string | null, to?: string | null): string {
  if (!from) return "";
  const diffMs = (to ? new Date(to) : new Date()).getTime() - new Date(from).getTime();
  if (diffMs < 0 || Number.isNaN(diffMs)) return "";
  const days = Math.floor(diffMs / 86_400_000);
  if (days === 0) return "Same day";
  if (days < 30) return `${days} day${days === 1 ? "" : "s"}`;
  const months = Math.floor(days / 30);
  const remDays = days % 30;
  if (months < 12) return `${months} mo${remDays > 0 ? ` ${remDays}d` : ""}`;
  const years = Math.floor(months / 12);
  const remMonths = months % 12;
  return `${years} yr${remMonths > 0 ? ` ${remMonths}m` : ""}`;
}

/** "Teacher Assignment History" (website StudentTeacherHistoryModal): the record, plus assign / reassign / unassign */
export function TeacherHistorySheet({ student, teachers, onClose, onUpdated }: { student: Student; teachers: TeacherLite[]; onClose: () => void; onUpdated?: () => void }) {
  const { c } = useTheme();
  const { can } = usePermissions();
  // Assigning or unassigning changes the student's teacher, the same change "Update Schedule / Teacher" and "Edit
  // Student" make, so it needs the same student-crm update right. The website's modal and the route itself do not
  // check it, which let read-only roles (sales) switch a student's teacher from here.
  const canUpdate = can("student-crm", "update");
  const { data, loading, error, reload, retry } = useFetch<HistoryReply>(`/api/students/${student._id}/teacher-history`, undefined, { refetchOnFocus: false });
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [mode, setMode] = useState<Mode>("none");
  const [teacherId, setTeacherId] = useState("");
  const [date, setDate] = useState(() => academyDateKey());
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  const history = useMemo(() => (data?.success ? (data.history ?? []) : []), [data]);
  const meta = data?.student;
  const activeEntry = history.find((h) => h.isActive);
  const activeCount = history.filter((h) => h.isActive).length;
  const pastCount = history.length - activeCount;
  const teacherChoices = useMemo(() => teacherOptions(teachers).filter((o) => o.value !== ""), [teachers]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((h) => {
      if (filter === "active" && !h.isActive) return false;
      if (filter === "past" && h.isActive) return false;
      if (q && !(h.teacherName || "").toLowerCase().includes(q) && !(h.teacherIdCode || "").toLowerCase().includes(q) && !(h.note || "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [history, filter, search]);

  const open = (next: Mode) => {
    setMode(next);
    setTeacherId("");
    setDate(academyDateKey());
    setNote("");
    setActionError("");
  };

  const submit = async () => {
    if (busy || !canUpdate) return;
    if (mode === "assign" && !teacherId) {
      setActionError("Please select a teacher to assign.");
      return;
    }
    setBusy(true);
    setActionError("");
    try {
      const body = mode === "assign" ? { action: "assign", teacherId, assignedAt: date, note } : { action: "unassign", unassignedAt: date, note };
      const reply = await api.post<SaveReply>(`/api/students/${student._id}/teacher-history`, body);
      if (!reply.success) {
        setActionError(reply.message || (mode === "assign" ? "Failed to assign teacher." : "Failed to unassign teacher."));
        return;
      }
      successFeedback();
      toast.success(mode === "assign" ? "Teacher assigned successfully!" : "Teacher unassigned successfully!");
      setMode("none");
      await reload();
      onUpdated?.();
    } catch (e) {
      setActionError(errorMessage(e, mode === "assign" ? "Network error while assigning teacher." : "Network error while unassigning teacher."));
    } finally {
      setBusy(false);
    }
  };

  const status = meta?.status || student.status;
  const course = meta?.course || (typeof student.course === "object" ? student.course?.title : "") || "Student Record";

  return (
    <Sheet
      visible
      full
      onClose={onClose}
      title="Teacher Assignment History"
      subtitle={`${meta?.fullName || student.fullName || ""} • ${course}`}
      footer={
        <Row justify="space-between">
          <T variant="small" color="muted">
            Showing {shown.length} record{shown.length === 1 ? "" : "s"}
          </T>
          <Button title="Close" variant="secondary" size="sm" onPress={onClose} />
        </Row>
      }
    >
      <Row gap={6} wrap>
        {meta?.studentId || student.studentId ? <Badge label={String(meta?.studentId || student.studentId)} tone="primary" /> : null}
        {status ? <Badge label={status} tone={statusTone(status)} /> : null}
      </Row>

      {/* Current teacher and quick actions */}
      <View style={{ gap: 12, padding: 14, borderRadius: radius.lg, backgroundColor: c.violetSoft }}>
        {activeEntry ? (
          <Row gap={12} align="flex-start">
            <Avatar uri={activeEntry.teacher?.avatar ? absoluteUrl(activeEntry.teacher.avatar) : null} name={activeEntry.teacherName} size={46} square />
            <View style={{ flex: 1, gap: 4 }}>
              <T variant="bodyStrong">{activeEntry.teacherName}</T>
              <Row gap={6} wrap>
                {activeEntry.teacherIdCode ? <Badge label={activeEntry.teacherIdCode} tone="neutral" /> : null}
                <Badge label="Currently Assigned" tone="success" />
              </Row>
              <T variant="caption" color="muted">
                Assigned: {formatDate(activeEntry.assignedAt)}
                {calcDuration(activeEntry.assignedAt, null) ? ` (${calcDuration(activeEntry.assignedAt, null)})` : ""}
              </T>
            </View>
          </Row>
        ) : (
          <Row gap={12}>
            <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: c.surface, alignItems: "center", justifyContent: "center" }}>
              <Icon name="user" size={22} color={c.textFaint} />
            </View>
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">No Teacher Currently Assigned</T>
              <T variant="caption" color="muted">
                {canUpdate ? "Assign a faculty member to manage this student's classes." : "No faculty member is assigned to this student's classes yet."}
              </T>
            </View>
          </Row>
        )}
        {canUpdate ? (
          <Row>
            {activeEntry ? <Button title="Unassign" icon="user-minus" variant="dangerSoft" size="sm" style={{ flex: 1 }} block onPress={() => open("unassign")} /> : null}
            <Button title={activeEntry ? "Reassign Teacher" : "Assign Teacher"} icon="plus" size="sm" style={{ flex: 1 }} block onPress={() => open("assign")} />
          </Row>
        ) : null}
      </View>

      {mode !== "none" && canUpdate ? (
        <View style={{ gap: 12, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: mode === "assign" ? c.violet : c.warning, backgroundColor: c.surface }}>
          <Row justify="space-between">
            <T variant="label" color={mode === "assign" ? "violet" : "warning"}>
              {mode === "assign" ? "Assign / Switch Teacher" : "Unassign Current Teacher"}
            </T>
            <Button title="Cancel" variant="ghost" size="sm" onPress={() => setMode("none")} />
          </Row>
          {mode === "unassign" ? (
            <T variant="small" color="muted">
              Unassign {activeEntry?.teacherName} from this student. This will mark the assignment as past in their history.
            </T>
          ) : (
            <Select label="Select Faculty Teacher" required value={teacherId || null} options={teacherChoices} onChange={setTeacherId} placeholder="Select a Teacher..." searchable />
          )}
          <DateField label={mode === "assign" ? "Effective Assignment Date" : "Effective Unassignment Date"} required value={date} onChange={setDate} />
          <Input
            label={mode === "assign" ? "Assignment Note / Remark (Optional)" : "Reason / Note (Optional)"}
            value={note}
            onChangeText={setNote}
            placeholder={mode === "assign" ? "e.g. Assigned on admission / schedule change" : "e.g. Student requested teacher transfer"}
          />
          {actionError ? <Banner tone="danger" message={actionError} /> : null}
          <Button
            title={mode === "assign" ? "Confirm Assignment" : "Confirm Unassign"}
            icon={mode === "assign" ? "save" : "user-minus"}
            variant={mode === "assign" ? "primary" : "danger"}
            block
            loading={busy}
            disabled={mode === "assign" && !teacherId}
            onPress={() => void submit()}
          />
        </View>
      ) : null}

      <Row gap={8}>
        <Chip label="All" count={history.length} selected={filter === "all"} onPress={() => setFilter("all")} />
        <Chip label="Active" count={activeCount} selected={filter === "active"} onPress={() => setFilter("active")} />
        <Chip label="Past" count={pastCount} selected={filter === "past"} onPress={() => setFilter("past")} />
      </Row>
      <SearchBar value={search} onChangeText={setSearch} placeholder="Search history..." />

      {loading && !data ? (
        <LoadingView label="Loading teacher assignment records..." />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={retry} compact />
      ) : data && !data.success ? (
        <ErrorState message={data.message || "Failed to load teacher history"} onRetry={retry} compact />
      ) : shown.length === 0 ? (
        <EmptyState
          icon="clock"
          compact
          title="No assignment records found"
          message={search ? "No records match your search filter." : "This student currently has no recorded teacher history."}
          actionLabel={search || !canUpdate ? undefined : "Assign First Teacher"}
          onAction={search || !canUpdate ? undefined : () => open("assign")}
        />
      ) : (
        shown.map((item) => {
          const duration = calcDuration(item.assignedAt, item.unassignedAt);
          return (
            <View key={item._id} style={{ gap: 8, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: item.isActive ? c.success : c.border, backgroundColor: c.surface }}>
              <Row gap={12} align="flex-start">
                <Avatar uri={item.teacher?.avatar ? absoluteUrl(item.teacher.avatar) : null} name={item.teacherName} size={40} square />
                <View style={{ flex: 1, gap: 4 }}>
                  <T variant="bodyStrong">{item.teacherName}</T>
                  <Row gap={6} wrap>
                    {item.teacherIdCode ? <Badge label={item.teacherIdCode} tone="neutral" /> : null}
                    <Badge label={item.isActive ? "Currently Assigned" : "Past Assignment"} tone={item.isActive ? "success" : "neutral"} />
                  </Row>
                  {item.teacher?.phone ? (
                    <T variant="caption" color="muted" selectable>
                      {item.teacher.phone}
                    </T>
                  ) : null}
                  {item.teacher?.email ? (
                    <T variant="caption" color="muted" selectable>
                      {item.teacher.email}
                    </T>
                  ) : null}
                </View>
              </Row>
              <Row gap={6} wrap>
                <Badge label={`Assigned: ${formatDate(item.assignedAt)}`} tone="success" icon="calendar" />
                {item.unassignedAt ? <Badge label={`Unassigned: ${formatDate(item.unassignedAt)}`} tone="warning" icon="calendar" /> : null}
                {duration ? <Badge label={item.isActive ? `Active for ${duration}` : `Duration: ${duration}`} tone="info" icon="clock" /> : null}
              </Row>
              {item.note ? (
                <T variant="small" color="muted" style={{ fontStyle: "italic" }}>
                  “{item.note}”
                </T>
              ) : null}
              {item.isActive && canUpdate ? <Button title="Unassign" icon="user-minus" variant="dangerSoft" size="sm" onPress={() => open("unassign")} /> : null}
            </View>
          );
        })
      )}
    </Sheet>
  );
}
