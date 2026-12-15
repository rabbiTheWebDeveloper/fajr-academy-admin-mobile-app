import React, { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, View } from "react-native";

import { api } from "@/api/client";
import { usePermissions } from "@/auth/PermissionContext";
import { formatDateTime } from "@/lib/format";
import { useDebounced } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { Avatar, Badge, Card, EmptyState, ErrorState, Icon, Pagination, Row, Screen, SearchBar, SkeletonList, SkeletonTiles, StatTile, T, Tabs, TileGrid } from "@/ui";

import { CeoRequestSheet } from "@/screens/ops/ceo/CeoRequestSheet";
import { ANSWERING_ROLES, DENIED_MESSAGE, STATUS_OPTIONS, statusMeta, teacherAvatar, typeMeta, type CeoListReply, type CeoRequest } from "@/screens/ops/ceo/ceo-types";
import { useKeepSessionFetch } from "@/screens/ops/lib/useKeepSessionFetch";

const PAGE_SIZE = 50;

type Filter = "all" | (typeof STATUS_OPTIONS)[number];

/** CEO Requests (website /ceo-requests): teachers' meeting requests and problem reports, answered by management */
export default function CeoRequestsScreen() {
  const { c } = useTheme();
  const { user } = usePermissions();
  // The route answers, changes and deletes for its own role list and ignores the ceo-requests module actions,
  // so the change controls follow the signed-in role, as the server does
  const canAnswer = !!user && ANSWERING_ROLES.includes(user.role);

  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim());
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<CeoRequest | null>(null);

  // A new tab or search starts again from the first page. The page is reset while this render runs (React renders
  // again at once, before any effect), so the request for the new choice already asks for page 1; an effect would
  // reset it only after the old page had been requested with the new choice.
  const pageFilters = JSON.stringify([filter, q]);
  const [pageFor, setPageFor] = useState(pageFilters);
  if (pageFor !== pageFilters) {
    setPageFor(pageFilters);
    setPage(1);
  }

  const { data, setData, loading, refreshing, error, refresh, reload, retry } = useKeepSessionFetch<CeoListReply>(
    "/api/admin/ceo-requests",
    { limit: PAGE_SIZE, page, status: filter !== "all" ? filter : undefined, search: q || undefined },
    DENIED_MESSAGE
  );

  // After the first load, a tab, search or page change keeps the previous requests on screen until the new ones
  // arrive (or fail): those rows are dimmed so they are not read as the result of the new choice. The tiles and
  // tab counts need no dimming: the server counts them over every request, whatever the filter.
  const stale = !!data && (loading || !!error);

  const requests = useMemo(() => data?.requests ?? [], [data]);
  const stats = data?.stats;
  const totalAll = stats ? Object.values(stats).reduce((sum, n) => sum + (n || 0), 0) : 0;

  // The row keeps its own teacher: the list reply has the female-photo rule applied, but the save (PATCH) reply
  // carries the teacher's photo unfiltered, so its teacherId must never replace the one already on screen
  const replaceLocal = useCallback(
    (updated: CeoRequest) =>
      setData((prev) => (prev ? { ...prev, requests: prev.requests.map((r) => (r._id === updated._id ? { ...r, ...updated, teacherId: r.teacherId } : r)) } : prev)),
    [setData]
  );

  // Opening a pending request marks it seen, as on the website (only for roles the server lets change requests)
  const open = useCallback(
    (request: CeoRequest) => {
      setSelected(request);
      if (request.status !== "pending" || !canAnswer) return;
      api
        .patch("/api/admin/ceo-requests", { id: request._id, status: "seen" }, { keepSessionOn401: true })
        .then(() => {
          const seen = { ...request, status: "seen" };
          replaceLocal(seen);
          setSelected((current) => (current && current._id === request._id ? { ...current, status: "seen" } : current));
          void reload();
        })
        .catch(() => {
          // Marking as seen is a courtesy; the request still opens
        });
    },
    [canAnswer, replaceLocal, reload]
  );

  const tabs = useMemo(
    () => [
      { value: "all" as Filter, label: "All", count: stats ? totalAll : undefined },
      ...STATUS_OPTIONS.map((s) => ({ value: s as Filter, label: statusMeta(s).label, count: stats ? stats[s] : undefined })),
    ],
    [stats, totalAll]
  );
  const header = <Tabs value={filter} onChange={setFilter} options={tabs} />;

  if (loading && !data) {
    return (
      <Screen header={header}>
        <SkeletonTiles count={4} />
        <SkeletonList count={4} lines={3} />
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

  const listHeader = (
    <View style={{ gap: 14, paddingBottom: 4 }}>
      <TileGrid>
        <StatTile label="Total" value={totalAll} icon="award" gradient="navy" sub={stats?.pending ? `${stats.pending} new` : undefined} />
        <StatTile label="Pending" value={stats?.pending ?? 0} icon="clock" gradient="amber" onPress={() => setFilter("pending")} />
        <StatTile label="Meeting Req." value={data?.typeStats?.meeting_request ?? 0} icon="calendar" gradient="sky" />
        <StatTile label="Problems" value={data?.typeStats?.problem_report ?? 0} icon="alert-triangle" gradient="rose" />
      </TileGrid>
      <SearchBar value={search} onChangeText={setSearch} placeholder="Search requests" />
      {loading && data ? (
        <Row gap={8} justify="center" style={{ minHeight: 40 }} accessibilityLabel="Loading requests">
          <ActivityIndicator size="small" color={c.primary} />
          <T variant="small" color="muted">
            Loading requests…
          </T>
        </Row>
      ) : error && data ? (
        <View>
          <ErrorState compact title="Could not refresh" message={error} onRetry={retry} />
          {requests.length > 0 ? (
            <T variant="caption" color="faint" center>
              The dimmed requests below are from the last successful load.
            </T>
          ) : null}
        </View>
      ) : null}
    </View>
  );

  return (
    <>
      <Screen header={header} scroll={false} padded={false}>
        <FlatList
          data={requests}
          keyExtractor={(item) => item._id}
          renderItem={({ item }) => (
            <View style={stale ? { opacity: 0.45 } : undefined}>
              <RequestCard request={item} onOpen={open} />
            </View>
          )}
          extraData={stale}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={
            // An empty list from before a change still loading (or failed) is not this choice's result
            stale ? undefined : <EmptyState icon="inbox" title="No requests found" message={q || filter !== "all" ? "Nothing matches this filter or search." : "Teachers have not sent any requests yet."} />
          }
          ListFooterComponent={
            <View style={{ gap: 10, marginTop: 4 }}>
              {data && data.totalPages > 1 ? <Pagination page={page} totalPages={data.totalPages} onChange={setPage} /> : null}
              <T variant="caption" color="faint" center style={stale ? { opacity: 0.45 } : undefined}>
                {data?.total ?? 0} total request{data?.total === 1 ? "" : "s"}
              </T>
            </View>
          }
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
        />
      </Screen>
      <CeoRequestSheet
        request={selected}
        onClose={() => setSelected(null)}
        canUpdate={canAnswer}
        canDelete={canAnswer}
        onSaved={(updated) => {
          // Keep the photo-safe teacher of the request on show (see replaceLocal); a sheet closed mid-save stays closed
          setSelected((current) => (current && current._id === updated._id ? { ...updated, teacherId: current.teacherId } : current));
          replaceLocal(updated);
          void reload();
        }}
        onDeleted={(id) => {
          setSelected(null);
          setData((prev) => (prev ? { ...prev, requests: prev.requests.filter((r) => r._id !== id) } : prev));
          void reload();
        }}
      />
    </>
  );
}

const RequestCard = React.memo(function RequestCard({ request, onOpen }: { request: CeoRequest; onOpen: (r: CeoRequest) => void }) {
  const { c } = useTheme();
  const type = typeMeta(request.type);
  const st = statusMeta(request.status);
  return (
    <Card onPress={() => onOpen(request)} padding={14} style={{ gap: 8 }}>
      <Row justify="space-between">
        <Row gap={6} wrap style={{ flex: 1 }}>
          <Badge label={type.label} tone={type.tone} icon={type.icon} />
          <Badge label={st.label} tone={st.tone} icon={st.icon} />
        </Row>
        <Icon name="chevron-right" size={18} color={c.textFaint} />
      </Row>
      <T variant="bodyStrong" numberOfLines={2}>
        {request.subject}
      </T>
      <Row gap={8}>
        <Avatar uri={teacherAvatar(request)} name={request.teacherName} size={22} />
        <T variant="small" color="muted" numberOfLines={1} style={{ flex: 1 }}>
          {request.teacherName}
        </T>
        <T variant="caption" color="faint">
          {formatDateTime(request.createdAt)}
        </T>
      </Row>
    </Card>
  );
});
