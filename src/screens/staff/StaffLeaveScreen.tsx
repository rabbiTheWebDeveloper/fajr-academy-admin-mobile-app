import React, { useCallback, useMemo, useState } from "react";
import { View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { formatDate, titleCase } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { Badge, Button, Card, EmptyState, ErrorState, KeyValue, Pagination, Row, Screen, SearchBar, Sheet, SkeletonList, T, Tabs, toast, type IconName } from "@/ui";

import { ListHeading, StaffLine, dashToSpace, pageCount, staffMatches, type PagedReply, type StaffRef } from "@/screens/staff/shared";

const LIMIT = 20;

const LEAVE_TYPES: Record<string, string> = {
  "sick-leave": "Sick Leave",
  "casual-leave": "Casual Leave",
  "annual-leave": "Annual Leave",
  "emergency-leave": "Emergency Leave",
  "maternity-leave": "Maternity Leave",
  "paternity-leave": "Paternity Leave",
  "earned-leave": "Earned Leave",
  "unpaid-leave": "Unpaid Leave",
};

const STATUS_STYLE: Record<string, { tone: "warning" | "success" | "danger" | "neutral"; icon: IconName; label: string }> = {
  pending: { tone: "warning", icon: "clock", label: "Pending" },
  approved: { tone: "success", icon: "check-circle", label: "Approved" },
  rejected: { tone: "danger", icon: "x-circle", label: "Rejected" },
  cancelled: { tone: "neutral", icon: "x-circle", label: "Cancelled" },
};

type StatusTab = "" | "pending" | "approved" | "rejected";

interface LeaveRequest {
  _id: string;
  staff?: StaffRef | null;
  leaveType: string;
  fromDate: string;
  toDate: string;
  totalDays: number;
  reason: string;
  status: string;
  createdAt: string;
}

interface LeaveReply extends PagedReply {
  leaves: LeaveRequest[];
}

const leaveLabel = (type: string) => LEAVE_TYPES[type] || type;

const LeaveCard = React.memo(function LeaveCard({ leave, busy, onView, onAction }: { leave: LeaveRequest; busy: boolean; onView: (l: LeaveRequest) => void; onAction: (id: string, status: "approved" | "rejected") => void }) {
  const s = STATUS_STYLE[leave.status] ?? STATUS_STYLE.pending;
  return (
    <Card padding={14} onPress={() => onView(leave)}>
      <StaffLine staff={leave.staff} sub={titleCase(dashToSpace(leave.staff?.department)) || undefined} right={<Badge label={s.label} tone={s.tone} icon={s.icon} />} />
      <Row gap={8} wrap style={{ marginTop: 10 }}>
        <Badge label={leaveLabel(leave.leaveType)} tone="primary" />
        <Badge label={`${leave.totalDays}d`} tone="neutral" />
        <T variant="small" color="muted">
          {formatDate(leave.fromDate, "dayMonth")}
          {leave.fromDate !== leave.toDate ? ` → ${formatDate(leave.toDate, "dayMonth")}` : ""}
        </T>
      </Row>
      <T variant="small" color="muted" numberOfLines={1} style={{ marginTop: 8 }}>
        {leave.reason}
      </T>
      <Row justify="space-between" style={{ marginTop: 8 }}>
        <T variant="caption" color="faint">
          Applied {formatDate(leave.createdAt, "dayMonth")}
        </T>
        {leave.status === "pending" ? (
          <Row gap={8}>
            <Button title={busy ? "..." : "Approve"} size="sm" variant="success" disabled={busy} onPress={() => onAction(leave._id, "approved")} />
            <Button title={busy ? "..." : "Reject"} size="sm" variant="dangerSoft" disabled={busy} onPress={() => onAction(leave._id, "rejected")} />
          </Row>
        ) : null}
      </Row>
    </Card>
  );
});

/** Leave Requests (the website's /staff-management/leave): review and approve or reject staff leave */
export default function StaffLeaveScreen() {
  const [statusTab, setStatusTab] = useState<StatusTab>("pending");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [acting, setActing] = useState<string | null>(null);
  const [viewing, setViewing] = useState<LeaveRequest | null>(null);

  const { data, loading, error, refreshing, refresh, reload, retry, setData } = useFetch<LeaveReply>("/api/staff/leave", { page, limit: LIMIT, status: statusTab });

  const leaves = useMemo(() => data?.leaves ?? [], [data]);
  const total = data?.total ?? 0;
  const totalPages = pageCount(data?.totalPages);
  const filtered = useMemo(() => leaves.filter((l) => staffMatches(l.staff, search)), [leaves, search]);

  // As on the website: "All" shows the server's total for the current tab, the others count this page
  const counts = useMemo(
    () => ({
      pending: leaves.filter((l) => l.status === "pending").length,
      approved: leaves.filter((l) => l.status === "approved").length,
      rejected: leaves.filter((l) => l.status === "rejected").length,
    }),
    [leaves]
  );

  const act = useCallback(
    async (id: string, status: "approved" | "rejected") => {
      setActing(id);
      try {
        await api.put(`/api/staff/leave/${id}`, { status, actionRemark: "" });
        setData((prev) => (prev ? { ...prev, leaves: prev.leaves.map((l) => (l._id === id ? { ...l, status } : l)) } : prev));
        setViewing(null);
        toast.success(status === "approved" ? "Leave approved." : "Leave rejected.");
      } catch (e) {
        toast.error(errorMessage(e, "Action failed."));
      } finally {
        setActing(null);
      }
    },
    [setData]
  );
  const onAction = useCallback((id: string, status: "approved" | "rejected") => void act(id, status), [act]);
  const onView = useCallback((l: LeaveRequest) => setViewing(l), []);

  const tabs = (
    <Tabs<StatusTab>
      value={statusTab}
      onChange={(v) => {
        setStatusTab(v);
        setPage(1);
      }}
      options={[
        { value: "", label: "All", count: total },
        { value: "pending", label: "Pending", count: counts.pending },
        { value: "approved", label: "Approved", count: counts.approved },
        { value: "rejected", label: "Rejected", count: counts.rejected },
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
        <ListHeading title="Leave applications" count={filtered.length} page={page} totalPages={totalPages} />

        {error ? <ErrorState compact message={error} onRetry={() => void reload()} /> : null}

        {loading ? (
          <SkeletonList count={4} lines={3} />
        ) : filtered.length === 0 ? (
          <EmptyState icon="file-text" title="No leave applications found." />
        ) : (
          filtered.map((l) => <LeaveCard key={l._id} leave={l} busy={acting === l._id} onView={onView} onAction={onAction} />)
        )}

        <Pagination page={page} totalPages={totalPages} total={total} onChange={setPage} />
      </Screen>

      <Sheet
        visible={!!viewing}
        onClose={() => setViewing(null)}
        title="Leave Request Detail"
        footer={
          viewing?.status === "pending" ? (
            <Row>
              <Button title="Approve Leave" icon="check" variant="success" style={{ flex: 1 }} block loading={acting === viewing._id} disabled={!!acting} onPress={() => onAction(viewing._id, "approved")} />
              <Button title="Reject" icon="x" variant="dangerSoft" style={{ flex: 1 }} block disabled={!!acting} onPress={() => onAction(viewing._id, "rejected")} />
            </Row>
          ) : undefined
        }
      >
        {viewing ? (
          <>
            <Card tone="neutral">
              <T variant="bodyStrong">{viewing.staff?.fullName || "—"}</T>
              <T variant="small" color="muted">
                {[viewing.staff?.designation, titleCase(dashToSpace(viewing.staff?.department))].filter(Boolean).join(" · ")}
              </T>
            </Card>
            <View>
              <KeyValue label="Leave Type" value={leaveLabel(viewing.leaveType)} />
              <KeyValue label="From" value={formatDate(viewing.fromDate, "weekday")} />
              <KeyValue label="To" value={formatDate(viewing.toDate, "weekday")} />
              <KeyValue label="Total Days" value={`${viewing.totalDays} working day(s)`} />
              <KeyValue label="Applied On" value={formatDate(viewing.createdAt, "long")} />
              <KeyValue label="Status" value={<Badge label={(STATUS_STYLE[viewing.status] ?? STATUS_STYLE.pending).label} tone={(STATUS_STYLE[viewing.status] ?? STATUS_STYLE.pending).tone} />} />
            </View>
            <View style={{ gap: 6 }}>
              <T variant="smallStrong" color="faint">
                Reason
              </T>
              <Card tone="neutral" padding={12}>
                <T selectable>{viewing.reason}</T>
              </Card>
            </View>
          </>
        ) : null}
      </Sheet>
    </>
  );
}
