import React, { useMemo, useState } from "react";
import { View } from "react-native";

import { formatMonthKey } from "@/lib/format";
import { Badge, Button, Card, Chip, Col, FilterRow, Row, Sheet, StatTile, T, TileGrid, toast } from "@/ui";

import { exportTracker, type ExportFormat } from "./export";
import { ACTIVITY_TABS, matchesActivity, trackerStatus, type RoutineOverview, type TeacherActivityFilter, type TeacherBreakdownRow } from "./types";

interface Props {
  month: string;
  overview?: RoutineOverview;
  rows: TeacherBreakdownRow[];
  activity: TeacherActivityFilter;
  onActivityChange: (next: TeacherActivityFilter) => void;
  /** Tap a teacher: filter the class list to them */
  onPickTeacher: (teacherId: string) => void;
}

function Stat({ label, value, tone }: { label: string; value: number | string; tone?: "danger" | "success" | "warning" | "muted" }) {
  return (
    <View style={{ minWidth: 64, flex: 1 }}>
      <T variant="caption" color="faint">
        {label}
      </T>
      <T variant="bodyStrong" color={tone === "danger" ? "danger" : tone === "success" ? "success" : tone === "warning" ? "warning" : undefined}>
        {value}
      </T>
    </View>
  );
}

/** The website's Monthly Routine Tracker: how many routine classes each teacher had, took, missed and has left this month */
export function RoutineTracker({ month, overview, rows, activity, onActivityChange, onPickTeacher }: Props) {
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const visible = useMemo(() => rows.filter((r) => matchesActivity(r, activity)), [rows, activity]);

  if (!overview) return null;
  const o = overview;
  const counts: Record<TeacherActivityFilter, number> = {
    all: o.totalTeachers,
    missed: o.teachersWithMissedCount,
    "no-class": o.teachersWithZeroDoneCount,
    "on-track": o.teachersOnTrackCount,
    "no-routine": o.teachersNoRoutineCount,
  };

  const doExport = async (format: ExportFormat) => {
    if (!visible.length) {
      toast.error("No teachers to export.");
      return;
    }
    setExporting(format);
    try {
      await exportTracker(visible, format, month, ACTIVITY_TABS.find((t) => t.key === activity)?.label ?? "All");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed.");
    } finally {
      setExporting(null);
    }
  };

  return (
    <Col gap={10}>
      <Row justify="space-between" align="center">
        <T variant="title">Routine Tracker · {month ? formatMonthKey(month, true) : "All"}</T>
        <Button title="Teachers" size="sm" variant="outline" icon="users" onPress={() => setOpen(true)} />
      </Row>
      <TileGrid columns={2} gap={10}>
        <StatTile label="Month routine" value={o.monthTotalRoutineClasses} sub={`${o.occurredRoutineClasses} occurred so far`} icon="calendar" gradient="navy" />
        <StatTile label="Done" value={o.doneClasses} sub={`${o.remainingRoutineClasses} remaining`} icon="check-circle" gradient="emerald" />
        <StatTile label="Missed" value={o.missedClasses} sub={`${o.teachersWithMissedCount} teachers`} icon="alert-triangle" gradient="rose" onPress={() => { onActivityChange("missed"); setOpen(true); }} />
        <StatTile label="0 class taken" value={o.teachersWithZeroDoneCount} sub={`${o.unscheduledStudentsTotal} unscheduled students`} icon="user-x" gradient="amber" onPress={() => { onActivityChange("no-class"); setOpen(true); }} />
      </TileGrid>
      <FilterRow>
        {ACTIVITY_TABS.map((t) => (
          <Chip key={t.key} label={t.label} count={counts[t.key]} selected={activity === t.key} onPress={() => onActivityChange(t.key)} />
        ))}
      </FilterRow>

      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        full
        title="Teacher Routine Tracker"
        subtitle={`${month ? formatMonthKey(month) : "All months"} · ${visible.length} teachers`}
        footer={
          <Row gap={10}>
            <Button title="PDF" icon="file-text" variant="secondary" loading={exporting === "pdf"} onPress={() => void doExport("pdf")} style={{ flex: 1 }} />
            <Button title="Excel" icon="grid" variant="secondary" loading={exporting === "xlsx"} onPress={() => void doExport("xlsx")} style={{ flex: 1 }} />
          </Row>
        }
      >
        <Col gap={10}>
          <FilterRow>
            {ACTIVITY_TABS.map((t) => (
              <Chip key={t.key} label={t.label} count={counts[t.key]} selected={activity === t.key} onPress={() => onActivityChange(t.key)} />
            ))}
          </FilterRow>
          {visible.length === 0 ? (
            <T color="muted" style={{ textAlign: "center", paddingVertical: 24 }}>
              No teachers in this group.
            </T>
          ) : (
            visible.map((r) => {
              const st = trackerStatus(r);
              return (
                <Card
                  key={r.teacherId}
                  padding={12}
                  onPress={() => {
                    setOpen(false);
                    onPickTeacher(r.teacherId);
                  }}
                >
                  <Row justify="space-between" gap={8}>
                    <Col style={{ flex: 1 }}>
                      <T variant="bodyStrong" numberOfLines={1}>
                        {r.fullName}
                      </T>
                      <T variant="caption" color="faint" numberOfLines={1}>
                        {[r.teacherCode, r.phone].filter(Boolean).join(" · ")}
                      </T>
                    </Col>
                    <Badge label={st.label} tone={st.tone} />
                  </Row>
                  <Row gap={6} wrap style={{ marginTop: 8 }}>
                    <Stat label="Students" value={`${r.scheduledStudents}/${r.assignedStudents}`} />
                    <Stat label="Month" value={r.monthTotalClasses} />
                    <Stat label="Occurred" value={r.occurredClasses} />
                    <Stat label="Done" value={r.doneClasses} tone="success" />
                    <Stat label="Missed" value={r.missedClasses} tone={r.missedClasses > 0 ? "danger" : undefined} />
                    <Stat label="Left" value={r.remainingClasses} />
                  </Row>
                  <Row gap={6} wrap style={{ marginTop: 4 }}>
                    <Stat label="Live" value={r.liveSessions} />
                    <Stat label="Scheduled" value={r.scheduledSessions} />
                    <Stat label="Cancelled" value={r.cancelledSessions} />
                    <Stat label="Unscheduled" value={r.unscheduledStudents} tone={r.unscheduledStudents > 0 ? "warning" : undefined} />
                    <Stat label="Complete" value={`${Math.round(r.completionRate)}%`} />
                    <View style={{ minWidth: 64, flex: 1 }} />
                  </Row>
                </Card>
              );
            })
          )}
        </Col>
      </Sheet>
    </Col>
  );
}
