import React, { useCallback, useState } from "react";

import { useFetch } from "@/lib/hooks";
import { Banner, Button, Card, EmptyState, ErrorState, Row, Screen, SearchBar, SkeletonList, SkeletonTiles, TileGrid } from "@/ui";
import { ReviewCard } from "@/screens/hr/applications/ApplicationCards";
import { ApplicationDetailsSheet } from "@/screens/hr/applications/ApplicationDetailsSheet";
import { REVIEWER_PAGE_SIZE, type ApplicationRow, type ApplicationStatusFilter, type ManagedApplicationsData } from "@/screens/hr/lib/application-config";
import { useSearchQuery } from "@/screens/hr/lib/useSearchQuery";
import { BusyBlock, FilterTile, ListHeading, ListPager } from "@/screens/hr/parts";

/**
 * E-Application Management (the website's /hr/e-application): everyone's applications. The e-application Read right
 * shows them all; the Update right, reported by the server as `viewer.canAnswer`, approves or rejects them, and
 * nobody answers their own application.
 */
export default function HrApplicationsScreen() {
  const [status, setStatus] = useState<ApplicationStatusFilter>("all");
  const { search, setSearch, q, setSearchNow } = useSearchQuery();
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<ApplicationRow | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  // Typing starts again from page 1, like every other filter
  const [lastQ, setLastQ] = useState(q);
  if (q !== lastQ) {
    setLastQ(q);
    setPage(1);
  }

  const { data, loading, error, refreshing, refresh, reload, retry } = useFetch<ManagedApplicationsData>("/api/hr/applications", {
    page,
    limit: REVIEWER_PAGE_SIZE,
    status: status !== "all" ? status : undefined,
    search: q || undefined,
  });

  // The answer says whether this viewer may answer applications or only read them
  const viewer = data?.viewer;
  const items = data?.items ?? [];
  const overview = data?.overview;
  const pagination = data?.pagination;
  const hasFilters = status !== "all" || q !== "";
  // A new page or filter is loading while the last answer stays on screen
  const busy = loading && !!data;

  const clearFilters = () => {
    setStatus("all");
    // The search is cleared at once, in the same request as the status
    setSearchNow("");
    setPage(1);
  };
  const filterStatus = (next: ApplicationStatusFilter) => () => {
    setStatus((current) => (current === next ? "all" : next));
    setPage(1);
  };

  /** Nobody answers their own application, even with the right to answer */
  const canReview = useCallback((application: ApplicationRow) => Boolean(viewer?.canAnswer) && application.applicant._id !== viewer?.userId, [viewer]);
  const isOwn = (application: ApplicationRow) => application.applicant._id === viewer?.userId;

  const openApplication = useCallback((application: ApplicationRow) => {
    setDetail(application);
    setDetailOpen(true);
  }, []);

  const reviewed = (application: ApplicationRow) => {
    // Show the saved answer in the sheet, but only if it is still the one on screen
    setDetail((current) => (current && current._id === application._id ? application : current));
    // Answering the last row of a filtered page takes it off that page: step back instead of showing an empty one
    if (page > 1 && status !== "all" && application.status !== status && items.length === 1) setPage(page - 1);
    else void reload();
  };

  if (loading && !data) {
    return (
      <Screen>
        <SkeletonTiles count={4} />
        <SkeletonList count={5} lines={3} />
      </Screen>
    );
  }
  if (error && !data) {
    return (
      <Screen onRefresh={refresh} refreshing={refreshing}>
        <ErrorState message={error} onRetry={retry} />
      </Screen>
    );
  }

  const offset = pagination ? (pagination.page - 1) * pagination.limit : 0;

  return (
    <>
      <Screen onRefresh={refresh} refreshing={refreshing}>
        {viewer && !viewer.canAnswer ? <Banner tone="info" icon="eye" message="Applications sent to the management (read only)." /> : null}

        <TileGrid>
          <FilterTile label="All applications" value={overview?.total} icon="inbox" gradient="blue" active={status === "all"} onPress={filterStatus("all")} />
          <FilterTile label="Pending" value={overview?.pending} icon="clock" gradient="amber" active={status === "pending"} onPress={filterStatus("pending")} />
          <FilterTile label="Approved" value={overview?.approved} icon="check-circle" gradient="emerald" active={status === "approved"} onPress={filterStatus("approved")} />
          <FilterTile label="Rejected" value={overview?.rejected} icon="x-circle" gradient="rose" active={status === "rejected"} onPress={filterStatus("rejected")} />
        </TileGrid>

        <SearchBar value={search} onChangeText={setSearch} placeholder="Search name, employee ID, reference or subject…" />
        {hasFilters ? (
          <Row justify="flex-end">
            <Button title="Clear filters" icon="x" variant="ghost" size="sm" onPress={clearFilters} />
          </Row>
        ) : null}

        {error ? (
          <Banner tone="danger" message={`${error} The list below may be out of date.`}>
            <Button title="Retry" size="sm" variant="outline" onPress={retry} />
          </Banner>
        ) : null}

        <ListHeading title="Applications" pagination={pagination} overallTotal={hasFilters ? overview?.total : undefined} busy={busy} />
        <BusyBlock busy={busy}>
          {items.length === 0 ? (
            <Card>
              {hasFilters ? (
                <EmptyState compact icon="file-text" title="No applications match these filters" message="Try a different search, or clear the filters to see everything." actionLabel="Clear filters" onAction={clearFilters} />
              ) : (
                <EmptyState compact icon="file-text" title="No applications yet" message="When someone sends an application to the management, it will appear here." />
              )}
            </Card>
          ) : (
            items.map((application, index) => (
              <ReviewCard key={application._id} application={application} serial={offset + index + 1} review={application.status === "pending" && canReview(application)} onOpen={openApplication} />
            ))
          )}
        </BusyBlock>
        {pagination ? <ListPager pagination={pagination} onChange={setPage} busy={busy} /> : null}
      </Screen>

      <ApplicationDetailsSheet
        application={detail}
        visible={detailOpen}
        canAnswer={detail ? canReview(detail) : false}
        answerBlockedNote={detail && viewer?.canAnswer && isOwn(detail) ? "You cannot answer your own application. Another reviewer has to." : undefined}
        onClose={() => setDetailOpen(false)}
        onReviewed={reviewed}
      />
    </>
  );
}
