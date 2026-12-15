import React, { useCallback, useMemo, useState } from "react";
import { View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { DAY_NAMES, DAY_SHORT, MONTH_NAMES, MONTH_SHORT, academyClock, titleCase } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { Badge, Button, Card, EmptyState, ErrorState, Icon, IconButton, Pagination, Row, Screen, SearchBar, Sheet, SkeletonList, T, Tabs, toast, type IconName } from "@/ui";

import { ListHeading, StaffLine, dashToSpace, pageCount, staffMatches, type PagedReply, type StaffRef } from "@/screens/staff/shared";

const LIMIT = 20;

const STATUS_STYLE: Record<string, { tone: "info" | "success" | "warning"; icon: IconName; label: string }> = {
  submitted: { tone: "info", icon: "clock", label: "Submitted" },
  reviewed: { tone: "success", icon: "check-circle", label: "Reviewed" },
  "needs-revision": { tone: "warning", icon: "clock", label: "Needs Revision" },
};

const MOOD_EMOJI: Record<string, string> = { excellent: "😃", good: "😊", neutral: "😐", tired: "😴", stressed: "😓" };

type StatusTab = "" | "submitted" | "reviewed";

interface DailyReport {
  _id: string;
  staff?: StaffRef | null;
  date: string;
  summary: string;
  tasksCompleted?: { title: string; category?: string; hoursSpent?: number }[];
  challenges?: string;
  nextDayPlan?: string;
  mood?: string;
  status: string;
}

interface ReportsReply extends PagedReply {
  reports: DailyReport[];
}

/** "Thu, Nov 5" (short) or "Thursday, November 5" (long), in academy time like the rest of the app */
function dayLabel(value: string, long = false): string {
  const d = academyClock(new Date(value));
  if (Number.isNaN(d.getTime())) return "—";
  const day = (long ? DAY_NAMES : DAY_SHORT)[d.getUTCDay()];
  const month = (long ? MONTH_NAMES : MONTH_SHORT)[d.getUTCMonth()];
  return `${day}, ${month} ${d.getUTCDate()}`;
}

const ReportCard = React.memo(function ReportCard({ report, busy, onView, onReview }: { report: DailyReport; busy: boolean; onView: (r: DailyReport) => void; onReview: (id: string) => void }) {
  const { c } = useTheme();
  const s = STATUS_STYLE[report.status] ?? STATUS_STYLE.submitted;
  const tasks = report.tasksCompleted ?? [];
  // The day is what tells two reports of the same person apart, so it gets its own line next to the mood
  // (wrapping, never cut) instead of trailing a long designation on one truncated line
  const meta = (
    <Row gap={10} wrap style={{ marginTop: 2 }}>
      <Row gap={4} align="center">
        <Icon name="calendar" size={12} color={c.textMuted} />
        <T variant="small" color="muted">
          {dayLabel(report.date)}
        </T>
      </Row>
      {report.mood ? (
        <T variant="small" color="muted">
          {`${MOOD_EMOJI[report.mood] || ""} ${titleCase(report.mood)}`.trim()}
        </T>
      ) : null}
    </Row>
  );
  return (
    <Card padding={14} onPress={() => onView(report)}>
      <StaffLine staff={report.staff} sub={report.staff?.designation} meta={meta} right={<IconButton icon="eye" accessibilityLabel="View report" onPress={() => onView(report)} />} />
      <Row gap={8} wrap style={{ marginTop: 10 }}>
        <Badge label={s.label} tone={s.tone} icon={s.icon} />
        {report.status === "submitted" ? <Button title={busy ? "..." : "Mark Reviewed"} icon="check" size="sm" variant="success" disabled={busy} onPress={() => onReview(report._id)} style={{ marginLeft: "auto" }} /> : null}
      </Row>
      <T color="muted" numberOfLines={4} style={{ marginTop: 10 }}>
        {report.summary}
      </T>
      {tasks.length > 0 ? (
        <Row gap={6} wrap style={{ marginTop: 10 }}>
          {tasks.slice(0, 4).map((t, i) => (
            <Badge key={`${t.title}-${i}`} label={t.title} tone="neutral" />
          ))}
          {tasks.length > 4 ? <Badge label={`+${tasks.length - 4} more`} tone="violet" /> : null}
        </Row>
      ) : null}
    </Card>
  );
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <T variant="label" color="faint">
        {title}
      </T>
      {children}
    </View>
  );
}

/** Daily Work Reports (the website's /staff-management/daily-reports): read staff end-of-day reports and mark them reviewed */
export default function StaffDailyReportsScreen() {
  const { c } = useTheme();
  const [statusTab, setStatusTab] = useState<StatusTab>("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [viewing, setViewing] = useState<DailyReport | null>(null);

  const { data, loading, error, refreshing, refresh, reload, retry, setData } = useFetch<ReportsReply>("/api/staff/daily-reports", { page, limit: LIMIT, status: statusTab });

  const reports = useMemo(() => data?.reports ?? [], [data]);
  const total = data?.total ?? 0;
  const totalPages = pageCount(data?.totalPages);
  const filtered = useMemo(() => reports.filter((r) => staffMatches(r.staff, search)), [reports, search]);
  const submittedCount = reports.filter((r) => r.status === "submitted").length;
  const reviewedCount = reports.filter((r) => r.status === "reviewed").length;

  const review = useCallback(
    async (id: string) => {
      setReviewing(id);
      try {
        await api.put(`/api/staff/daily-reports/${id}`, { status: "reviewed" });
        setData((prev) => (prev ? { ...prev, reports: prev.reports.map((r) => (r._id === id ? { ...r, status: "reviewed" } : r)) } : prev));
        setViewing((v) => (v && v._id === id ? { ...v, status: "reviewed" } : v));
        toast.success("Marked as reviewed.");
      } catch (e) {
        toast.error(errorMessage(e));
      } finally {
        setReviewing(null);
      }
    },
    [setData]
  );
  const onReview = useCallback((id: string) => void review(id), [review]);
  const onView = useCallback((r: DailyReport) => setViewing(r), []);

  // Sideways-scrolling tabs, as on Leave Requests: three equal segments cut "Pending Review" short on a phone
  const tabs = (
    <Tabs<StatusTab>
      value={statusTab}
      onChange={(v) => {
        setStatusTab(v);
        setPage(1);
      }}
      options={[
        { value: "", label: "All", count: total },
        { value: "submitted", label: "Pending Review", count: submittedCount },
        { value: "reviewed", label: "Reviewed", count: reviewedCount },
      ]}
    />
  );

  if (error && !data) {
    return (
      <Screen header={tabs}>
        <ErrorState message={error} onRetry={retry} />
      </Screen>
    );
  }

  return (
    <>
      <Screen header={tabs} onRefresh={refresh} refreshing={refreshing}>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search by staff name or department..." />
        <ListHeading title="Daily reports" count={filtered.length} page={page} totalPages={totalPages} />

        {error ? <ErrorState compact message={error} onRetry={() => void reload()} /> : null}

        {loading ? (
          <SkeletonList count={4} lines={3} />
        ) : filtered.length === 0 ? (
          <EmptyState icon="clipboard" title="No daily reports found." />
        ) : (
          filtered.map((r) => <ReportCard key={r._id} report={r} busy={reviewing === r._id} onView={onView} onReview={onReview} />)
        )}

        <Pagination page={page} totalPages={totalPages} total={total} onChange={setPage} />
      </Screen>

      <Sheet
        visible={!!viewing}
        onClose={() => setViewing(null)}
        title={viewing?.staff?.fullName ? `${viewing.staff.fullName}'s Report` : "Daily Report"}
        full
        footer={
          viewing?.status === "submitted" ? (
            <Button title={reviewing === viewing._id ? "Marking..." : "Mark as Reviewed"} icon="check" variant="success" block loading={reviewing === viewing._id} onPress={() => onReview(viewing._id)} />
          ) : undefined
        }
      >
        {viewing ? (
          <>
            <Card tone="neutral">
              <Row justify="space-between" align="flex-start" gap={12}>
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong">{viewing.staff?.fullName || "—"}</T>
                  <T variant="small" color="muted">
                    {[viewing.staff?.designation, dashToSpace(viewing.staff?.department)].filter(Boolean).join(" · ")}
                  </T>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <T variant="caption" color="muted">
                    {dayLabel(viewing.date, true)}
                  </T>
                  {viewing.mood ? (
                    <T variant="body">
                      {MOOD_EMOJI[viewing.mood]}{" "}
                      <T variant="caption" color="faint">
                        {titleCase(viewing.mood)}
                      </T>
                    </T>
                  ) : null}
                </View>
              </Row>
            </Card>
            <Badge label={(STATUS_STYLE[viewing.status] ?? STATUS_STYLE.submitted).label} tone={(STATUS_STYLE[viewing.status] ?? STATUS_STYLE.submitted).tone} />
            <Section title="Summary">
              <Card tone="neutral" padding={12}>
                <T selectable>{viewing.summary}</T>
              </Card>
            </Section>
            {viewing.tasksCompleted && viewing.tasksCompleted.length > 0 ? (
              <Section title={`Tasks Completed (${viewing.tasksCompleted.length})`}>
                {viewing.tasksCompleted.map((t, i) => (
                  <Row key={`${t.title}-${i}`} gap={8} align="flex-start">
                    <Icon name="check-circle" size={14} color={c.success} style={{ marginTop: 3 }} />
                    <T style={{ flex: 1 }}>{t.title}</T>
                  </Row>
                ))}
              </Section>
            ) : null}
            {viewing.challenges ? (
              <Section title="Challenges / Blockers">
                <T selectable>{viewing.challenges}</T>
              </Section>
            ) : null}
            {viewing.nextDayPlan ? (
              <Section title="Next Day Plan">
                <T selectable>{viewing.nextDayPlan}</T>
              </Section>
            ) : null}
          </>
        ) : null}
      </Sheet>
    </>
  );
}
