import React, { useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { useFetch } from "@/lib/hooks";
import { formatMoney, titleCase } from "@/lib/format";
import { useNav } from "@/navigation/nav";
import { useTheme } from "@/theme/ThemeContext";
import { Avatar, Badge, Card, Col, EmptyState, ErrorState, ProgressBar, Row, Screen, Select, SkeletonList, T, Segmented } from "@/ui";

interface BoardTeacher {
  _id: string;
  rank: number;
  fullName: string;
  avatar: string | null;
  teacherId: string;
  designation: string;
  category: string;
  status: string;
  rating: number;
  performanceScore: number;
  totalComplaints: number;
  totalPenalty: number;
  totalBonuses: number;
  totalBonusPoints: number;
  totalNotes: number;
  periodComplaints?: number;
  periodBonuses?: number;
  totalSessions: number;
  completedSessions: number;
  completionRate: number;
  studentCount: number;
  presentStudents: number;
  totalGems: number;
  periodGems: number;
  tierName: string;
  tierEmoji: string;
}
interface Summary {
  totalTeachers: number;
  avgPerformance: number;
  perfectCount: number;
  goodCount: number;
  needsCareCount: number;
  warningCount: number;
  totalComplaints: number;
  totalBonuses: number;
  totalCompletedSessions: number;
  totalActiveStudents: number;
}
interface Reply {
  success: boolean;
  message?: string;
  board: BoardTeacher[];
  summary?: Summary;
  periodLabel?: string;
  last3MonthsOptions?: { monthKey: string; label: string }[];
}

type Timeframe = "today" | "7days" | "thisMonth" | "previousMonth" | "last3Months";
const FRAMES: { value: Timeframe; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "7days", label: "Last 7 days" },
  { value: "thisMonth", label: "This month" },
  { value: "previousMonth", label: "Previous month" },
  { value: "last3Months", label: "Last 3 months" },
];

function scoreTone(score: number) {
  return score >= 80 ? ("success" as const) : score >= 60 ? ("warning" as const) : ("danger" as const);
}

/** The website's Teacher Board (/teachers/board): performance leaderboard with completion, complaints, bonuses and gems */
export default function TeacherBoardScreen() {
  const { c } = useTheme();
  const nav = useNav();
  const [timeframe, setTimeframe] = useState<Timeframe>("thisMonth");
  const [month, setMonth] = useState("");
  const [status, setStatus] = useState<"active" | "all">("active");

  const params: Record<string, string> = { timeframe, status };
  if (month) params.month = month;
  const { data, loading, error, refreshing, refresh, retry } = useFetch<Reply>("/api/admin/teacher-board", params);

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
        <ErrorState message={error || data?.message || "Failed to load Teacher Board."} onRetry={retry} />
      </Screen>
    );
  }

  const s = data?.summary;
  const header = (
    <Col gap={12} style={{ marginBottom: 12 }}>
      <Select<string>
        label="Period"
        value={month || timeframe}
        onChange={(v) => {
          if (/^\d{4}-\d{2}$/.test(v)) setMonth(v);
          else {
            setMonth("");
            setTimeframe(v as Timeframe);
          }
        }}
        options={[...FRAMES, ...(data?.last3MonthsOptions ?? []).map((m) => ({ value: m.monthKey, label: m.label }))]}
      />
      <Segmented<"active" | "all"> value={status} onChange={setStatus} options={[{ value: "active", label: "Active teachers" }, { value: "all", label: "All teachers" }]} />
      {data?.periodLabel ? (
        <T variant="small" color="muted">
          {data.periodLabel}
        </T>
      ) : null}
      <Row gap={8} wrap>
        <Badge label={`${s?.totalTeachers ?? 0} teachers`} tone="primary" />
        <Badge label={`Avg ${s?.avgPerformance ?? 0}`} tone="info" />
        <Badge label={`Perfect ${s?.perfectCount ?? 0}`} tone="success" />
        <Badge label={`Good ${s?.goodCount ?? 0}`} tone="success" />
        <Badge label={`Needs care ${s?.needsCareCount ?? 0}`} tone="warning" />
        <Badge label={`Warning ${s?.warningCount ?? 0}`} tone="danger" />
        <Badge label={`Complaints ${s?.totalComplaints ?? 0}`} tone="danger" />
        <Badge label={`Bonuses ${s?.totalBonuses ?? 0}`} tone="success" />
        <Badge label={`${s?.totalCompletedSessions ?? 0} classes done`} tone="neutral" />
      </Row>
    </Col>
  );

  return (
    <Screen scroll={false} padded={false}>
      <FlatList
        data={data?.board ?? []}
        keyExtractor={(t) => t._id}
        ListHeaderComponent={header}
        ListEmptyComponent={<EmptyState icon="award" title="No teachers on the board for this period." />}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
        renderItem={({ item }) => (
          <Card padding={14} onPress={() => nav.go("TeachersDetail", { id: item._id })}>
            <Row gap={10}>
              <T variant="title" color="faint" style={{ width: 30 }}>
                #{item.rank}
              </T>
              <Avatar uri={item.avatar} name={item.fullName} size={42} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T variant="bodyStrong" numberOfLines={1}>
                  {item.fullName}
                </T>
                <T variant="small" color="muted" numberOfLines={1}>
                  {item.teacherId} · {item.designation || item.category || titleCase(item.status)}
                </T>
              </View>
              <Badge label={`${item.performanceScore}`} tone={scoreTone(item.performanceScore)} />
            </Row>
            <View style={{ marginTop: 10, gap: 4 }}>
              <Row justify="space-between">
                <T variant="small" color="muted">
                  Classes {item.completedSessions}/{item.totalSessions}
                </T>
                <T variant="small" color="muted">
                  {item.completionRate}%
                </T>
              </Row>
              <ProgressBar value={item.completionRate} tone={scoreTone(item.completionRate)} />
            </View>
            <Row gap={8} wrap style={{ marginTop: 8 }}>
              <Badge label={`${item.tierEmoji || ""} ${item.tierName || "Tier"}`.trim()} tone="violet" />
              <Badge label={`Gems ${item.periodGems ?? item.totalGems}`} tone="warning" />
              <Badge label={`Students ${item.presentStudents}/${item.studentCount}`} tone="info" />
              {(item.periodComplaints ?? item.totalComplaints) ? <Badge label={`Complaints ${item.periodComplaints ?? item.totalComplaints}`} tone="danger" /> : null}
              {(item.periodBonuses ?? item.totalBonuses) ? <Badge label={`Bonuses ${item.periodBonuses ?? item.totalBonuses}`} tone="success" /> : null}
              {item.totalPenalty ? <Badge label={`Penalty ${formatMoney(item.totalPenalty)}`} tone="danger" /> : null}
            </Row>
          </Card>
        )}
      />
    </Screen>
  );
}
