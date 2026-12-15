import React, { useMemo, useState } from "react";
import { View } from "react-native";

import { academyDateKey, formatDate, formatMoney, shiftDateKey, titleCase } from "@/lib/format";
import { useDebounced, useFetch } from "@/lib/hooks";
import { Badge, Card, Col, DateField, DonutChart, EmptyState, ErrorState, HorizontalBars, Row, Screen, SearchBar, Select, SectionHeader, SkeletonList, SkeletonTiles, T, Tabs, type ChartDatum } from "@/ui";

interface UserRow {
  userId: string;
  fullName: string;
  role: string;
  designation?: string;
  dueCount: number;
  dueResolved: number;
  dueOverdue: number;
  dueTotalAmount: number;
  followUpCount: number;
  followUpCompleted: number;
  followUpOverdue: number;
  totalFollowUps: number;
  combinedUniqueStudents: number;
}
interface Slice {
  userId: string;
  name: string;
  value: number;
}
interface Breakdown {
  key: string;
  count: number;
}
interface Student {
  fullName?: string;
  studentId?: string;
}
interface Report {
  success: boolean;
  kpis: {
    totalCombinedFollowUps: number;
    activeUsersCount: number;
    due: { totalCount: number; uniqueStudentsCount: number; pendingCount: number; promisedCount: number; resolvedCount: number; overdueCount: number; totalDueAmount: number; totalPromisedAmount: number; resolutionRate: number };
    studentFollowUp: { totalCount: number; uniqueStudentsCount: number; openCount: number; scheduledCount: number; completedCount: number; overdueCount: number; completionRate: number };
  };
  users: UserRow[];
  charts: { studentFollowUpByUser: Slice[]; dueFollowUpByUser: Slice[]; dueByStatus: Breakdown[]; dueByChannel: Breakdown[]; followUpByCategory: Breakdown[]; followUpByChannel: Breakdown[]; followUpByOutcome: Breakdown[] };
  filterOptions: { users: { _id: string; fullName: string; role: string }[]; roles: string[]; channels: string[]; categories: string[] };
  dueLogs: { _id: string; student?: Student | null; createdBy?: { fullName?: string } | null; billingMonth: string; dueAmount: number; promisedAmount: number; channel: string; outcome: string; status: string; note: string; followedUpAt: string }[];
  dueLogsTotal: number;
  followUpLogs: { _id: string; student?: Student | null; createdBy?: { fullName?: string } | null; channel: string; category: string; outcome: string; status: string; summary: string; followedUpAt: string }[];
  followUpLogsTotal: number;
}

type ReportTab = "users" | "charts" | "due" | "followups";
type Preset = "today" | "7d" | "this-month" | "30d" | "all";

const PALETTE = ["#2563eb", "#7c3aed", "#059669", "#d97706", "#e11d48", "#0891b2", "#4f46e5", "#ea580c", "#0d9488", "#db2777"];

function presetRange(preset: Preset): { from: string; to: string } {
  const today = academyDateKey();
  if (preset === "today") return { from: today, to: today };
  if (preset === "7d") return { from: shiftDateKey(today, -6), to: today };
  if (preset === "30d") return { from: shiftDateKey(today, -29), to: today };
  if (preset === "all") return { from: "", to: "" };
  return { from: `${today.slice(0, 7)}-01`, to: today };
}

const bars = (rows: Breakdown[]): ChartDatum[] => rows.map((r) => ({ label: titleCase(r.key), value: r.count }));

/** The website's After Sales Report (/students/after-sales-report): follow-up and due follow-up activity by user */
export default function AfterSalesReportScreen() {
  const [preset, setPreset] = useState<Preset>("this-month");
  const [range, setRange] = useState(() => presetRange("this-month"));
  const [role, setRole] = useState("all");
  const [userId, setUserId] = useState("all");
  const [dueStatus, setDueStatus] = useState("all");
  const [followUpStatus, setFollowUpStatus] = useState("all");
  const [channel, setChannel] = useState("all");
  const [query, setQuery] = useState("");
  const search = useDebounced(query.trim(), 350);
  const [tab, setTab] = useState<ReportTab>("users");

  const params = useMemo(() => {
    const p: Record<string, string> = { logsLimit: "200" };
    if (range.from) p.fromDate = range.from;
    if (range.to) p.toDate = range.to;
    if (role !== "all") p.role = role;
    if (userId !== "all") p.userId = userId;
    if (dueStatus !== "all") p.dueStatus = dueStatus;
    if (followUpStatus !== "all") p.followUpStatus = followUpStatus;
    if (channel !== "all") p.channel = channel;
    if (search) p.search = search;
    return p;
  }, [range, role, userId, dueStatus, followUpStatus, channel, search]);

  const { data, loading, error, refresh, retry } = useFetch<Report>("/api/admin/after-sales-report", params);

  const choosePreset = (next: Preset) => {
    setPreset(next);
    setRange(presetRange(next));
  };

  const filters = (
    <Col gap={10}>
      <Select<Preset>
        label="Period"
        value={preset}
        onChange={choosePreset}
        options={[
          { value: "today", label: "Today" },
          { value: "7d", label: "Last 7 days" },
          { value: "this-month", label: "This month" },
          { value: "30d", label: "Last 30 days" },
          { value: "all", label: "All time" },
        ]}
      />
      <Row gap={10} align="flex-start">
        <View style={{ flex: 1 }}>
          <DateField label="From" value={range.from} onChange={(v) => { setPreset("all"); setRange((r) => ({ ...r, from: v })); }} clearable />
        </View>
        <View style={{ flex: 1 }}>
          <DateField label="To" value={range.to} onChange={(v) => { setPreset("all"); setRange((r) => ({ ...r, to: v })); }} clearable />
        </View>
      </Row>
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search student, user or note" />
      <Row gap={10} align="flex-start">
        <View style={{ flex: 1 }}>
          <Select<string>
            label="Role"
            value={role}
            onChange={setRole}
            options={[{ value: "all", label: "All roles" }, ...(data?.filterOptions.roles ?? []).map((r) => ({ value: r, label: titleCase(r) }))]}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Select<string>
            label="User"
            value={userId}
            onChange={setUserId}
            options={[{ value: "all", label: "All users" }, ...(data?.filterOptions.users ?? []).map((u) => ({ value: u._id, label: u.fullName }))]}
          />
        </View>
      </Row>
      <Row gap={10} align="flex-start">
        <View style={{ flex: 1 }}>
          <Select<string>
            label="Due status"
            value={dueStatus}
            onChange={setDueStatus}
            options={[{ value: "all", label: "All" }, { value: "pending", label: "Pending" }, { value: "promised", label: "Promised" }, { value: "resolved", label: "Resolved" }]}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Select<string>
            label="Follow-up status"
            value={followUpStatus}
            onChange={setFollowUpStatus}
            options={[{ value: "all", label: "All" }, { value: "open", label: "Open" }, { value: "scheduled", label: "Scheduled" }, { value: "completed", label: "Completed" }]}
          />
        </View>
      </Row>
      <Select<string>
        label="Channel"
        value={channel}
        onChange={setChannel}
        options={[{ value: "all", label: "All channels" }, ...(data?.filterOptions.channels ?? []).map((ch) => ({ value: ch, label: titleCase(ch) }))]}
      />
    </Col>
  );

  const header = (
    <Tabs<ReportTab>
      value={tab}
      onChange={setTab}
      options={[
        { value: "users", label: "By User", icon: "users" },
        { value: "charts", label: "Charts", icon: "pie-chart" },
        { value: "due", label: "Due Logs", icon: "dollar-sign", count: data?.dueLogsTotal },
        { value: "followups", label: "Follow-Up Logs", icon: "message-square", count: data?.followUpLogsTotal },
      ]}
    />
  );

  if (loading && !data) {
    return (
      <Screen header={header}>
        <SkeletonTiles count={4} />
        <SkeletonList />
      </Screen>
    );
  }
  if (error && !data) {
    return (
      <Screen header={header}>
        <ErrorState message={error} onRetry={retry} />
      </Screen>
    );
  }
  const k = data?.kpis;

  return (
    <Screen header={header} onRefresh={refresh}>
      <Col gap={14}>
        <Card>{filters}</Card>

        <Row gap={10} wrap align="stretch">
          {[
            { label: "Total Follow-Ups", value: String(k?.totalCombinedFollowUps ?? 0), hint: `${k?.activeUsersCount ?? 0} active users` },
            { label: "Student Follow-Ups", value: String(k?.studentFollowUp.totalCount ?? 0), hint: `${k?.studentFollowUp.completionRate ?? 0}% completed · ${k?.studentFollowUp.overdueCount ?? 0} overdue` },
            { label: "Due Follow-Ups", value: String(k?.due.totalCount ?? 0), hint: `${k?.due.resolutionRate ?? 0}% resolved · ${k?.due.overdueCount ?? 0} overdue` },
            { label: "Total Due", value: formatMoney(k?.due.totalDueAmount), hint: `Promised ${formatMoney(k?.due.totalPromisedAmount)}` },
          ].map((tile) => (
            <Card key={tile.label} padding={12} style={{ flexBasis: "47%", flexGrow: 1 }}>
              <T variant="caption" color="muted">
                {tile.label.toUpperCase()}
              </T>
              <T variant="title" numberOfLines={1} adjustsFontSizeToFit>
                {tile.value}
              </T>
              <T variant="small" color="muted" numberOfLines={2}>
                {tile.hint}
              </T>
            </Card>
          ))}
        </Row>

        {tab === "users" ? (
          (data?.users ?? []).length === 0 ? (
            <EmptyState icon="users" title="No activity for these filters." />
          ) : (
            data!.users.map((u) => (
              <Card key={u.userId} padding={14}>
                <Row gap={8} justify="space-between">
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T variant="bodyStrong" numberOfLines={1}>
                      {u.fullName}
                    </T>
                    <T variant="small" color="muted" numberOfLines={1}>
                      {titleCase(u.role)}
                      {u.designation ? ` · ${u.designation}` : ""}
                    </T>
                  </View>
                  <Badge label={`${u.totalFollowUps} total`} tone="primary" />
                </Row>
                <Row gap={8} wrap style={{ marginTop: 8 }}>
                  <Badge label={`Follow-ups ${u.followUpCount}`} tone="info" />
                  <Badge label={`Done ${u.followUpCompleted}`} tone="success" />
                  {u.followUpOverdue ? <Badge label={`Overdue ${u.followUpOverdue}`} tone="danger" /> : null}
                  <Badge label={`Due logs ${u.dueCount}`} tone="violet" />
                  <Badge label={`Resolved ${u.dueResolved}`} tone="success" />
                  {u.dueOverdue ? <Badge label={`Due overdue ${u.dueOverdue}`} tone="danger" /> : null}
                </Row>
                <T variant="small" color="muted" style={{ marginTop: 6 }}>
                  {u.combinedUniqueStudents} students · {formatMoney(u.dueTotalAmount)} due handled
                </T>
              </Card>
            ))
          )
        ) : null}

        {tab === "charts" ? (
          <Col gap={14}>
            <Card>
              <SectionHeader title="Student follow-ups by user" icon="pie-chart" />
              {(data?.charts.studentFollowUpByUser ?? []).length ? (
                <DonutChart data={data!.charts.studentFollowUpByUser.map((s, i) => ({ label: s.name, value: s.value, color: PALETTE[i % PALETTE.length] }))} />
              ) : (
                <EmptyState compact icon="pie-chart" title="No data." />
              )}
            </Card>
            <Card>
              <SectionHeader title="Due follow-ups by user" icon="pie-chart" />
              {(data?.charts.dueFollowUpByUser ?? []).length ? (
                <DonutChart data={data!.charts.dueFollowUpByUser.map((s, i) => ({ label: s.name, value: s.value, color: PALETTE[i % PALETTE.length] }))} />
              ) : (
                <EmptyState compact icon="pie-chart" title="No data." />
              )}
            </Card>
            {(
              [
                ["Due status", data?.charts.dueByStatus],
                ["Due channel", data?.charts.dueByChannel],
                ["Follow-up category", data?.charts.followUpByCategory],
                ["Follow-up channel", data?.charts.followUpByChannel],
                ["Follow-up outcome", data?.charts.followUpByOutcome],
              ] as [string, Breakdown[] | undefined][]
            ).map(([title, rows]) => (
              <Card key={title}>
                <SectionHeader title={title} icon="bar-chart-2" />
                {rows?.length ? <HorizontalBars data={bars(rows)} /> : <EmptyState compact icon="bar-chart-2" title="No data." />}
              </Card>
            ))}
          </Col>
        ) : null}

        {tab === "due" ? (
          (data?.dueLogs ?? []).length === 0 ? (
            <EmptyState icon="dollar-sign" title="No due follow-up logs." />
          ) : (
            data!.dueLogs.map((l) => (
              <Card key={l._id} padding={14}>
                <Row gap={8} justify="space-between">
                  <T variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                    {l.student?.fullName || "Student"} {l.student?.studentId ? `· ${l.student.studentId}` : ""}
                  </T>
                  <Badge label={titleCase(l.status)} tone={l.status === "resolved" ? "success" : l.status === "promised" ? "warning" : "danger"} />
                </Row>
                <T variant="small" color="muted">
                  {l.billingMonth} · due {formatMoney(l.dueAmount)} · promised {formatMoney(l.promisedAmount)}
                </T>
                {l.note ? <T numberOfLines={3}>{l.note}</T> : null}
                <T variant="caption" color="faint">
                  {titleCase(l.channel)} · {titleCase(l.outcome)} · {formatDate(l.followedUpAt)}
                  {l.createdBy?.fullName ? ` · ${l.createdBy.fullName}` : ""}
                </T>
              </Card>
            ))
          )
        ) : null}

        {tab === "followups" ? (
          (data?.followUpLogs ?? []).length === 0 ? (
            <EmptyState icon="message-square" title="No follow-up logs." />
          ) : (
            data!.followUpLogs.map((l) => (
              <Card key={l._id} padding={14}>
                <Row gap={8} justify="space-between">
                  <T variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                    {l.student?.fullName || "Student"} {l.student?.studentId ? `· ${l.student.studentId}` : ""}
                  </T>
                  <Badge label={titleCase(l.status)} tone={l.status === "completed" ? "success" : l.status === "scheduled" ? "warning" : "info"} />
                </Row>
                {l.summary ? <T numberOfLines={3}>{l.summary}</T> : null}
                <T variant="caption" color="faint">
                  {titleCase(l.channel)} · {titleCase(l.category)} · {titleCase(l.outcome)} · {formatDate(l.followedUpAt)}
                  {l.createdBy?.fullName ? ` · ${l.createdBy.fullName}` : ""}
                </T>
              </Card>
            ))
          )
        ) : null}
      </Col>
    </Screen>
  );
}
