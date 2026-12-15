import React, { useMemo, useState } from "react";
import { View } from "react-native";

import { academyMonthKey, formatDate, formatMonthKey, shiftMonthKey, titleCase } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import type { Tone } from "@/theme/palette";
import { Badge, Card, EmptyState, ErrorState, MonthPicker, Pagination, Row, Screen, SearchBar, SkeletonList, SkeletonTiles, T, TileGrid } from "@/ui";

import { CountTile, ListHeading, StaffLine, dashToSpace, pageCount, staffMatches, type PagedReply, type StaffRef } from "@/screens/staff/shared";

const LIMIT = 20;

const STATUS_OPTIONS: { value: string; label: string; tone: Tone }[] = [
  { value: "present", label: "Present", tone: "success" },
  { value: "absent", label: "Absent", tone: "danger" },
  { value: "late", label: "Late", tone: "warning" },
  { value: "half-day", label: "Half Day", tone: "warning" },
  { value: "on-leave", label: "On Leave", tone: "info" },
  { value: "holiday", label: "Holiday", tone: "violet" },
];
const STATUS_MAP = Object.fromEntries(STATUS_OPTIONS.map((s) => [s.value, s]));

interface AttendanceRecord {
  _id: string;
  staff?: StaffRef | null;
  date: string;
  status: string;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  workingMinutes?: number;
}

interface AttendanceReply extends PagedReply {
  records: AttendanceRecord[];
}

const AttendanceCard = React.memo(function AttendanceCard({ record }: { record: AttendanceRecord }) {
  // Unknown statuses fall back to "Absent", as on the website
  const s = STATUS_MAP[record.status] ?? STATUS_MAP.absent;
  const hours = record.workingMinutes ? `${Math.floor(record.workingMinutes / 60)}h ${record.workingMinutes % 60}m` : "—";
  return (
    <Card padding={14}>
      <StaffLine staff={record.staff} sub={titleCase(dashToSpace(record.staff?.department)) || undefined} right={<Badge label={s.label} tone={s.tone} />} />
      <Row gap={8} style={{ marginTop: 12 }}>
        {/* The month and year are already chosen above; the full date would be cut on a 360dp phone */}
        <Cell label="Date" value={formatDate(record.date, "dayMonth")} />
        <Cell label="Check-In" value={record.checkInTime || "—"} mono />
        <Cell label="Check-Out" value={record.checkOutTime || "—"} mono />
        <Cell label="Hours" value={hours} right />
      </Row>
    </Card>
  );
});

function Cell({ label, value, mono, right }: { label: string; value: string; mono?: boolean; right?: boolean }) {
  return (
    <View style={{ flex: 1, alignItems: right ? "flex-end" : "flex-start" }}>
      <T variant="caption" color="faint">
        {label}
      </T>
      <T variant={mono ? "mono" : "smallStrong"} numberOfLines={1}>
        {value}
      </T>
    </View>
  );
}

/** Staff Attendance (the website's /staff-management/attendance): a month's attendance records, read-only */
export default function StaffAttendanceScreen() {
  const thisMonth = academyMonthKey();
  const [month, setMonth] = useState(thisMonth);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const { data, loading, error, refreshing, refresh, reload, retry } = useFetch<AttendanceReply>("/api/staff/attendance", { month, page, limit: LIMIT });

  const records = useMemo(() => data?.records ?? [], [data]);
  const total = data?.total ?? 0;
  const totalPages = pageCount(data?.totalPages);

  // As on the website: the tiles count this page's records, and the status tiles and search filter this page
  const summary = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const s of STATUS_OPTIONS) counts[s.value] = records.filter((r) => r.status === s.value).length;
    return counts;
  }, [records]);
  const filtered = useMemo(() => records.filter((r) => (!statusFilter || r.status === statusFilter) && staffMatches(r.staff, search)), [records, statusFilter, search]);

  if (loading && !data) {
    return (
      <Screen>
        <SkeletonTiles count={6} />
        <SkeletonList />
      </Screen>
    );
  }
  if (error && !data) {
    return (
      <Screen>
        <ErrorState message={error} onRetry={retry} />
      </Screen>
    );
  }

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <MonthPicker
        value={month}
        min={shiftMonthKey(thisMonth, -5)}
        max={thisMonth}
        onChange={(m) => {
          setMonth(m);
          setPage(1);
        }}
      />

      <TileGrid columns={3} gap={10}>
        {STATUS_OPTIONS.map((s) => (
          <CountTile
            key={s.value}
            label={s.label}
            value={summary[s.value] || 0}
            tone={s.tone}
            selected={statusFilter === s.value}
            onPress={() => {
              setStatusFilter(statusFilter === s.value ? "" : s.value);
              setPage(1);
            }}
          />
        ))}
      </TileGrid>

      <SearchBar value={search} onChangeText={setSearch} placeholder="Search by staff name or department..." />

      <ListHeading title={`Records — ${formatMonthKey(month)}`} count={filtered.length} page={page} totalPages={totalPages} />

      {error ? <ErrorState compact message={error} onRetry={() => void reload()} /> : null}

      {loading ? (
        <SkeletonList count={4} />
      ) : filtered.length === 0 ? (
        <EmptyState icon="calendar" title="No attendance records for this period." />
      ) : (
        filtered.map((r) => <AttendanceCard key={r._id} record={r} />)
      )}

      <Pagination page={page} totalPages={totalPages} total={total} onChange={setPage} />
    </Screen>
  );
}
