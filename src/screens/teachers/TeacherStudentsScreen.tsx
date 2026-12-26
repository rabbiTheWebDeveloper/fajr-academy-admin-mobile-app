import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { useFetch } from "@/lib/hooks";
import { useRouteParams, useSetTitle } from "@/navigation/nav";
import { useTheme } from "@/theme/ThemeContext";
import { Button, Chip, EmptyState, ErrorState, FilterRow, Row, Screen, SearchBar, Segmented, SkeletonList, T } from "@/ui";

import { taka } from "@/screens/teachers/parts/helpers";
import { SalaryCalculatorTab } from "@/screens/teachers/parts/students/SalaryCalculatorTab";
import { AssignStudentSheet, UnassignStudentSheet, type AssignPreset } from "@/screens/teachers/parts/students/StudentSheets";
import { AssignedRow, HistoryRow } from "@/screens/teachers/parts/students/StudentRows";
import type { AssignedStudent, HistoryEntry, StudentsReply } from "@/screens/teachers/parts/types";
import { TintBox } from "@/screens/teachers/parts/ui";

type SubTab = "assigned" | "history" | "salary";
type HistoryFilter = "all" | "active" | "unassigned";

/** A teacher's students: who is assigned now, the assign / unassign history with dates, and the month's salary calculator */
export default function TeacherStudentsScreen() {
  const params = useRouteParams<{ id: string; name: string; teacherId: string; tab: string }>();
  const id = params.id ?? "";
  const teacherName = params.name ?? "";
  const { c } = useTheme();
  const setTitle = useSetTitle();
  const openedOn = params.tab;

  useEffect(() => {
    setTitle(openedOn === "history" ? "Student Assignment History" : "Assigned Students & History");
  }, [openedOn, setTitle]);

  const [tab, setTab] = useState<SubTab>(params.tab === "history" ? "history" : params.tab === "salary" ? "salary" : "assigned");
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>("all");
  const [search, setSearch] = useState("");
  const [assignOpen, setAssignOpen] = useState(false);
  const [preset, setPreset] = useState<AssignPreset | null>(null);
  const [unassignTarget, setUnassignTarget] = useState<AssignedStudent | null>(null);

  const { data, loading, error, refreshing, refresh, reload, retry } = useFetch<StudentsReply>(id ? `/api/teachers/${id}/students` : null);
  const assigned = useMemo(() => data?.assigned ?? [], [data]);
  const history = useMemo(() => data?.history ?? [], [data]);
  const term = search.toLowerCase();

  const filteredAssigned = useMemo(
    () => assigned.filter((s) => (s.fullName || "").toLowerCase().includes(term) || (s.studentId || "").toLowerCase().includes(term) || (s.phone || "").includes(search) || (s.course?.title || "").toLowerCase().includes(term)),
    [assigned, term, search]
  );
  const filteredHistory = useMemo(
    () =>
      history
        .filter((h) => (historyFilter === "active" ? h.isActive : historyFilter === "unassigned" ? !h.isActive : true))
        .filter((h) => (h.student?.fullName || "").toLowerCase().includes(term) || (h.student?.studentId || "").toLowerCase().includes(term) || (h.student?.phone || "").includes(search) || (h.note || "").toLowerCase().includes(term)),
    [history, historyFilter, term, search]
  );

  // Monthly fee of the students listed (the search narrows it), and the part of it that comes from active students
  const feeOf = (rows: AssignedStudent[]) => rows.reduce((sum, s) => sum + (Number(s.monthlyFee) || 0), 0);
  const activeAssigned = filteredAssigned.filter((s) => s.status === "active");

  const openAssign = useCallback(() => {
    setPreset(null);
    setAssignOpen(true);
  }, []);
  const onUnassign = useCallback((s: AssignedStudent) => setUnassignTarget(s), []);
  const onUnassignHistory = useCallback((h: HistoryEntry) => setUnassignTarget(h.assignedAt && !h.student.assignedAt ? { ...h.student, assignedAt: h.assignedAt } : h.student), []);
  const onReassign = useCallback(
    (h: HistoryEntry) => {
      setPreset({ student: h.student, note: `Re-assigned back to ${teacherName || "teacher"}` });
      setAssignOpen(true);
    },
    [teacherName]
  );

  const header = (
    <View style={{ gap: 12 }}>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "assigned", label: "Assigned", icon: "users", count: assigned.length },
          { value: "history", label: "History", icon: "clock", count: history.length },
          { value: "salary", label: "Salary", icon: "percent" },
        ]}
      />
      <Row gap={10}>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search students..." style={{ flex: 1 }} />
        <Button title="Assign" icon="plus" onPress={openAssign} />
      </Row>
      {tab === "history" ? (
        <FilterRow>
          <Chip label="All" count={history.length} selected={historyFilter === "all"} onPress={() => setHistoryFilter("all")} />
          <Chip label="Active" count={history.filter((h) => h.isActive).length} selected={historyFilter === "active"} onPress={() => setHistoryFilter("active")} />
          <Chip label="Unassigned" count={history.filter((h) => !h.isActive).length} selected={historyFilter === "unassigned"} onPress={() => setHistoryFilter("unassigned")} />
        </FilterRow>
      ) : null}
    </View>
  );

  const refreshControl = <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />;

  let body: React.ReactNode;
  if (tab === "salary") {
    body = <SalaryCalculatorTab teacherId={id} search={search} header={header} />;
  } else if (loading && !data) {
    body = (
      <View style={{ padding: 16, gap: 16 }}>
        {header}
        <SkeletonList count={4} lines={3} />
      </View>
    );
  } else if (error && !data) {
    body = (
      <View style={{ padding: 16, gap: 16 }}>
        {header}
        <ErrorState message={error} onRetry={retry} />
      </View>
    );
  } else if (tab === "assigned") {
    body = (
      <FlatList
        data={filteredAssigned}
        keyExtractor={(s) => s._id}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
        ListHeaderComponent={
          <View style={{ gap: 12, paddingBottom: 2 }}>
            {header}
            {filteredAssigned.length > 0 ? (
              <TintBox tone="success">
                <Row justify="space-between" gap={10}>
                  <View style={{ flex: 1 }}>
                    <T variant="bodyStrong" color="success">
                      Total Monthly Fee
                    </T>
                    <T variant="caption" color="success">
                      {filteredAssigned.length} student{filteredAssigned.length === 1 ? "" : "s"}
                      {search ? " matching the search" : ""}
                      {activeAssigned.length !== filteredAssigned.length ? ` · active only (${activeAssigned.length}): ${taka(feeOf(activeAssigned))}` : ""}
                    </T>
                  </View>
                  <T variant="h2" color="success">
                    {taka(feeOf(filteredAssigned))}
                  </T>
                </Row>
              </TintBox>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="users"
            title="No assigned students found"
            message={search ? "No students match your search criteria." : "This teacher currently has no students assigned."}
            actionLabel={search ? undefined : "Assign First Student"}
            onAction={search ? undefined : openAssign}
          />
        }
        renderItem={({ item }) => <AssignedRow s={item} onUnassign={onUnassign} />}
      />
    );
  } else {
    body = (
      <FlatList
        data={filteredHistory}
        keyExtractor={(h, i) => h._id || String(i)}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
        ListHeaderComponent={<View style={{ paddingBottom: 2 }}>{header}</View>}
        ListEmptyComponent={<EmptyState icon="clock" title="No assignment history records" message={search ? "No records match your search." : "When students are assigned or unassigned, history with dates will appear here."} />}
        renderItem={({ item }) => <HistoryRow h={item} onUnassign={onUnassignHistory} onReassign={onReassign} />}
      />
    );
  }

  return (
    <>
      <Screen scroll={false} padded={false}>
        {teacherName ? (
          <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
            <T variant="small" color="muted" numberOfLines={1}>
              <T variant="smallStrong">{teacherName}</T>
              {params.teacherId ? ` · ${params.teacherId}` : ""}
            </T>
          </View>
        ) : null}
        {body}
      </Screen>
      <AssignStudentSheet visible={assignOpen} teacherId={id} teacherName={teacherName} preset={preset} onClose={() => setAssignOpen(false)} onDone={() => void reload()} />
      <UnassignStudentSheet target={unassignTarget} teacherId={id} teacherName={teacherName} onClose={() => setUnassignTarget(null)} onDone={() => void reload()} />
    </>
  );
}
