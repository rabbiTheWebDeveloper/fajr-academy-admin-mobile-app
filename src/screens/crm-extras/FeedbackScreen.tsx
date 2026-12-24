import React, { useMemo, useState } from "react";
import { View } from "react-native";

import { errorMessage } from "@/api/client";
import { academyMonthKey, formatDate, formatMonthKey, formatNumber } from "@/lib/format";
import { useDebounced, useFetch } from "@/lib/hooks";
import { FeedbackCharts, FeedbackRanking } from "@/screens/crm-extras/feedback/FeedbackInsights";
import { FeedbackSheet } from "@/screens/crm-extras/feedback/FeedbackSheet";
import { RANGE_PRESETS, defaultFilters, monthOf, rangeLabel, resolveRange, type FeedbackItem, type FeedbackReply, type Filters } from "@/screens/crm-extras/feedback/student-feedback";
import { shareTeacherPdf } from "@/screens/crm-extras/feedback/teacher-pdf";
import { Badge, Banner, Button, Card, Chip, EmptyState, ErrorState, FilterRow, MonthPicker, Pagination, Row, Screen, SearchBar, SectionHeader, Select, SkeletonList, SkeletonTiles, StarRating, T } from "@/ui";

const PAGE_SIZE = 20;

const RATING_OPTIONS = [{ value: "", label: "Any score" }, ...[5, 4, 3, 2, 1].map((s) => ({ value: String(s), label: `${s} star${s === 1 ? "" : "s"}` }))];
const RECOMMEND_OPTIONS: { value: Filters["recommend"]; label: string }[] = [
  { value: "", label: "Recommend: any" },
  { value: "yes", label: "Would recommend" },
  { value: "no", label: "Would not recommend" },
];
const SORT_OPTIONS: { value: Filters["sort"]; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "highest", label: "Highest score" },
  { value: "lowest", label: "Lowest score" },
];

const EvaluationCard = React.memo(function EvaluationCard({ item, onOpen }: { item: FeedbackItem; onOpen: (item: FeedbackItem) => void }) {
  const comment = item.likeMost || item.couldImprove || item.issuesConcerns;
  return (
    <Card padding={14} onPress={() => onOpen(item)} style={{ gap: 6 }}>
      <Row gap={8} justify="space-between" align="flex-start">
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="bodyStrong" numberOfLines={1}>
            {item.student?.fullName || "Removed student"}
          </T>
          <T variant="small" color="muted" numberOfLines={2}>
            {[item.student?.studentId, item.course?.title, item.teacher?.fullName].filter(Boolean).join(" · ") || "—"}
          </T>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <T variant="caption">{formatMonthKey(monthOf(item), true)}</T>
          <T variant="caption" color="faint">
            Sent {formatDate(item.createdAt)}
          </T>
        </View>
      </Row>
      <Row gap={8} wrap>
        <StarRating value={item.rating ?? 0} size={14} readOnly />
        <Badge label={item.recommend === false ? "No" : "Recommends"} tone={item.recommend === false ? "danger" : "success"} icon={item.recommend === false ? "thumbs-down" : "thumbs-up"} />
        {item.issuesConcerns ? <Badge label="Concern" tone="danger" icon="alert-triangle" /> : null}
      </Row>
      <T variant="small" color={comment ? "muted" : "faint"} numberOfLines={2}>
        {comment || "No comment"}
      </T>
    </Card>
  );
});

/** Student Feedback (the website's /feedback): students' monthly teacher evaluations as numbers, charts, rankings and a list */
export default function FeedbackScreen() {
  const [filters, setFilters] = useState<Filters>(defaultFilters);
  const [query, setQuery] = useState("");
  const search = useDebounced(query.trim(), 400);
  const [paging, setPaging] = useState({ page: 1, search: "" });
  // A new search starts on its first page again
  const page = paging.search === search ? paging.page : 1;
  const range = useMemo(() => resolveRange(filters), [filters]);

  const { data: reply, loading, error, refreshing, refresh, reload, retry } = useFetch<FeedbackReply>("/api/feedback", {
    from: range.from ?? "",
    to: range.to ?? "",
    teacher: filters.teacher,
    course: filters.course,
    rating: filters.rating,
    recommend: filters.recommend,
    issues: filters.issues ? "1" : "",
    search,
    sort: filters.sort,
    page,
    limit: PAGE_SIZE,
  });

  const [selected, setSelected] = useState<FeedbackItem | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pdfBusy, setPdfBusy] = useState("");
  const [pdfError, setPdfError] = useState("");

  const setPage = (next: number) => setPaging({ page: next, search });
  const change = (next: Partial<Filters>) => {
    setFilters((prev) => ({ ...prev, ...next }));
    setPage(1);
  };
  const reset = () => {
    setQuery("");
    setFilters(defaultFilters());
    setPage(1);
  };

  const makePdf = async (teacherId: string) => {
    if (pdfBusy) return;
    setPdfBusy(teacherId);
    setPdfError("");
    try {
      await shareTeacherPdf(teacherId, range);
    } catch (e) {
      setPdfError(errorMessage(e, "Could not build the report."));
    } finally {
      setPdfBusy("");
    }
  };

  const open = React.useCallback((item: FeedbackItem) => {
    setSelected(item);
    setSheetOpen(true);
  }, []);

  const data = reply?.data;
  if (!data) {
    return (
      <Screen>
        {error && !loading ? (
          <ErrorState message={error} onRetry={retry} />
        ) : (
          <>
            <SkeletonTiles count={4} />
            <SkeletonList />
          </>
        )}
      </Screen>
    );
  }

  const { analytics, options, pagination, items } = data;
  const active = [filters.teacher, filters.course, filters.rating, filters.recommend, filters.issues, search].filter(Boolean).length;
  const thisMonth = academyMonthKey();

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <T color="muted">Monthly teacher evaluations from students · {rangeLabel(range)}</T>
      {error ? <Banner tone="danger" title="Could not refresh" message={error} /> : null}
      {pdfError ? <Banner tone="danger" message={pdfError} onClose={() => setPdfError("")} /> : null}

      <SearchBar value={query} onChangeText={setQuery} placeholder="Search student name or ID…" />
      <FilterRow>
        <Select compact title="Period" icon="calendar" value={filters.preset} options={RANGE_PRESETS} onChange={(preset) => change({ preset })} />
        <Select compact title="Teacher" icon="user" searchable value={filters.teacher} options={[{ value: "", label: "All teachers" }, ...options.teachers.map((t) => ({ value: t.id, label: t.name }))]} onChange={(teacher) => change({ teacher })} containerStyle={{ maxWidth: 220 }} />
        <Select compact title="Course" icon="book-open" searchable value={filters.course} options={[{ value: "", label: "All courses" }, ...options.courses.map((x) => ({ value: x.id, label: x.name }))]} onChange={(course) => change({ course })} containerStyle={{ maxWidth: 220 }} />
        <Select compact title="Overall score" icon="star" value={filters.rating} options={RATING_OPTIONS} onChange={(rating) => change({ rating })} />
        <Select compact title="Would recommend" icon="thumbs-up" value={filters.recommend} options={RECOMMEND_OPTIONS} onChange={(recommend) => change({ recommend })} />
        <Chip label="With concerns" icon="alert-triangle" selected={filters.issues} onPress={() => change({ issues: !filters.issues })} />
        <Select compact title="Sort" icon="bar-chart" value={filters.sort} options={SORT_OPTIONS} onChange={(sort) => change({ sort })} />
      </FilterRow>
      {filters.preset === "custom" ? (
        <Card padding={12} style={{ gap: 8 }}>
          <T variant="label" color="faint">
            From
          </T>
          <MonthPicker value={filters.from} max={filters.to} onChange={(from) => change({ from })} />
          <T variant="label" color="faint">
            To
          </T>
          <MonthPicker value={filters.to} min={filters.from} max={thisMonth} onChange={(to) => change({ to })} />
        </Card>
      ) : null}
      {active > 0 || filters.preset !== "all" ? <Button title={active ? `Reset filters (${active})` : "Reset filters"} icon="rotate-ccw" variant="ghost" size="sm" onPress={reset} /> : null}
      {filters.teacher ? <Button title="Teacher summary PDF" icon="file-text" variant="outline" loading={pdfBusy === filters.teacher} disabled={!!pdfBusy} onPress={() => void makePdf(filters.teacher)} /> : null}

      <FeedbackCharts analytics={analytics} />
      <FeedbackRanking kind="teacher" rows={analytics.teachers} onSelect={(teacher) => change({ teacher })} onPdf={(id) => void makePdf(id)} pdfBusy={pdfBusy} />
      <FeedbackRanking kind="course" rows={analytics.courses} onSelect={(course) => change({ course })} />
      <Banner
        tone="info"
        message="Students rate their teacher once a month per course. The teacher PDF covers the chosen period and leaves student names out, so it can be shared with the teacher. Teachers see their own anonymous summary in the teacher portal once they have at least 3 evaluations."
      />

      <SectionHeader title="All evaluations" subtitle={`${formatNumber(pagination.total)} matching · tap one to read everything the student wrote`} icon="message-square" />
      {loading ? <SkeletonList count={3} /> : null}
      {!loading && items.length === 0 ? <EmptyState icon="message-square" title="No evaluations match these filters" message="Try a longer period or reset the filters." /> : null}
      {loading ? null : items.map((item) => <EvaluationCard key={item._id} item={item} onOpen={open} />)}
      {pagination.totalPages > 1 ? <Pagination page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} onChange={setPage} /> : null}

      <FeedbackSheet
        item={selected}
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onDeleted={() => {
          setSheetOpen(false);
          void reload();
        }}
      />
    </Screen>
  );
}
