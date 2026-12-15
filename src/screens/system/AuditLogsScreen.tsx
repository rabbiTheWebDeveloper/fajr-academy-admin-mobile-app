import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { useFetch } from "@/lib/hooks";
import { academyDateKey, formatDate, formatNumber } from "@/lib/format";
import { shareCsv } from "@/lib/export";
import { FiltersSheet, SEVERITY_OPTIONS, STATUS_OPTIONS } from "@/screens/system/audit/FiltersSheet";
import { LogCard } from "@/screens/system/audit/LogCard";
import { LogDetailSheet } from "@/screens/system/audit/LogDetailSheet";
import { RetentionCard } from "@/screens/system/audit/RetentionCard";
import { EMPTY_FILTERS, type AuditFilters, type AuditLog, type AuditReply, type RetentionReply } from "@/screens/system/audit/types";
import { formatStamp } from "@/screens/system/lib/format";
import { Banner, Button, Chip, EmptyState, ErrorState, FilterRow, IconButton, Pagination, Row, Screen, SearchBar, Select, SkeletonList, SkeletonTiles, StatTile, T, TileGrid, confirmAsync, toast } from "@/ui";

const PAGE_SIZE = 25;

/**
 * The API reads `from` / `to` with new Date(): a bare "YYYY-MM-DD" there means UTC midnight, so the website's
 * "to" day is cut off at its very start. The app sends the whole academy day (UTC+6) instead.
 */
const dayStart = (key: string) => (key ? `${key}T00:00:00.000+06:00` : undefined);
const dayEnd = (key: string) => (key ? `${key}T23:59:59.999+06:00` : undefined);

/** The website's /audit-logs page: the activity trail of every admin and staff action, with retention controls */
export default function AuditLogsScreen() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  // The actor the list is loaded with. It follows the search box 400 ms after typing stops and moves back to page 1
  // in the same step, so no request goes out with the new page but the old name (or the reverse).
  const [actor, setActor] = useState("");
  const term = search.trim();
  useEffect(() => {
    if (!term || term === actor) return;
    const timer = setTimeout(() => {
      setActor(term);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [term, actor]);
  const [filters, setFilters] = useState<AuditFilters>(EMPTY_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selected, setSelected] = useState<AuditLog | null>(null);
  const [purging, setPurging] = useState(false);
  const [purgeMsg, setPurgeMsg] = useState("");
  const [exporting, setExporting] = useState(false);

  const params = useMemo(
    () => ({
      page,
      limit: PAGE_SIZE,
      action: filters.action || undefined,
      resource: filters.resource || undefined,
      status: filters.status || undefined,
      severity: filters.severity || undefined,
      actor: actor || undefined,
      from: dayStart(filters.from),
      to: dayEnd(filters.to),
    }),
    [page, filters, actor]
  );

  const logsFetch = useFetch<AuditReply>("/api/admin/audit-logs", params);
  const retentionFetch = useFetch<RetentionReply>("/api/admin/audit-logs/retention");
  const logs = logsFetch.data?.logs ?? [];
  const summary = logsFetch.data?.summary;
  const pagination = logsFetch.data?.pagination;
  // A purge decides how to reload after its confirmations and the DELETE, while the list stays usable: the page and
  // the filters may have changed meanwhile, so it reads the latest page and reload (tied to the latest filters) here
  const pageRef = useRef(page);
  pageRef.current = page;
  const reloadLogsRef = useRef(logsFetch.reload);
  reloadLogsRef.current = logsFetch.reload;

  // A new filter starts again from the first page
  const applyFilters = (next: AuditFilters) => {
    setFilters(next);
    setPage(1);
  };
  const onSearch = (text: string) => {
    setSearch(text);
    // Clearing the box shows everyone again at once; waiting out the debounce would first reload with the old name
    if (!text.trim() && actor) {
      setActor("");
      setPage(1);
    }
  };
  const hasFilters = !!(search || filters.action || filters.resource || filters.status || filters.severity || filters.from || filters.to);
  const moreCount = [filters.action, filters.resource, filters.from, filters.to].filter(Boolean).length;

  const resetFilters = () => {
    setSearch("");
    setActor("");
    applyFilters(EMPTY_FILTERS);
  };

  const refreshAll = async () => {
    await Promise.all([logsFetch.refresh(), retentionFetch.reload()]);
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      // The website exports the rows on screen (the current page), with these columns
      await shareCsv(
        ["Date", "Actor", "Role", "Action", "Resource", "Description", "Status", "Severity", "Method", "Endpoint", "IP"],
        logs.map((l) => [formatStamp(l.createdAt), l.actor?.name, l.actor?.role, l.action, l.resource, l.description || "", l.status, l.severity, l.method, l.endpoint, l.actor?.ip]),
        `audit-logs-${academyDateKey()}`
      );
    } catch (e) {
      toast.error(errorMessage(e, "Could not export the logs."));
    } finally {
      setExporting(false);
    }
  };

  const purge = async (all: boolean) => {
    const days = retentionFetch.data?.retention?.days ?? 30;
    if (all) {
      if (!(await confirmAsync({ title: "ARE YOU SURE?", message: "This will PERMANENTLY DELETE ALL audit logs in the system!", confirmText: "Delete all", destructive: true }))) return;
      if (!(await confirmAsync({ title: "Final Confirmation", message: "Delete ALL audit logs? This action cannot be undone!", confirmText: "Delete all", destructive: true }))) return;
    } else if (!(await confirmAsync({ title: "Purge expired logs?", message: `Delete all audit logs older than ${days} days? This cannot be undone.`, confirmText: "Delete", destructive: true }))) {
      return;
    }
    setPurging(true);
    setPurgeMsg("");
    try {
      const reply = await api.delete<{ message?: string }>("/api/admin/audit-logs/retention", undefined, all ? { purgeAll: true } : undefined);
      setPurgeMsg(reply.message || (all ? "All logs purged." : "Done."));
      // Back to the first page. A page change loads the list by itself; reloading as well would first ask again for
      // the page that was open, a request whose reply is only thrown away.
      if (pageRef.current === 1) {
        await Promise.all([reloadLogsRef.current(), retentionFetch.reload()]);
      } else {
        setPage(1);
        await retentionFetch.reload();
      }
    } catch (e) {
      setPurgeMsg(`Purge failed: ${errorMessage(e)}`);
    } finally {
      setPurging(false);
    }
  };

  const openLog = useCallback((log: AuditLog) => setSelected(log), []);

  if (logsFetch.loading && !logsFetch.data) {
    return (
      <Screen>
        <SkeletonTiles count={4} />
        <SkeletonList count={5} lines={3} />
      </Screen>
    );
  }
  if (logsFetch.error && !logsFetch.data) {
    return (
      <Screen onRefresh={refreshAll} refreshing={logsFetch.refreshing}>
        <ErrorState title="Could not load the audit logs" message={logsFetch.error} onRetry={logsFetch.retry} />
      </Screen>
    );
  }

  const first = pagination && pagination.total > 0 ? (pagination.page - 1) * pagination.limit + 1 : 0;
  const last = pagination ? Math.min(pagination.page * pagination.limit, pagination.total) : 0;

  return (
    <>
      <Screen onRefresh={refreshAll} refreshing={logsFetch.refreshing}>
        <Row justify="space-between">
          <T variant="small" color="muted" style={{ flex: 1 }}>
            Complete activity trail of all admin & staff actions
          </T>
          <IconButton icon="refresh-cw" accessibilityLabel="Refresh" onPress={() => void refreshAll()} />
          <Button title="Export CSV" icon="download" size="sm" loading={exporting} disabled={logs.length === 0} onPress={exportCsv} />
        </Row>

        {summary ? (
          // Two columns: in three, a 360dp phone leaves too little room and breaks "Success" / "Warning" mid-word.
          // Total spans the full width so the other four sit in an even 2 x 2 grid.
          <View style={{ gap: 12 }}>
            <StatTile label="Total" value={formatNumber(summary.total)} icon="file-text" gradient="violet" />
            <TileGrid>
              <StatTile label="Success" value={formatNumber(summary.success)} icon="check-circle" gradient="emerald" />
              <StatTile label="Failure" value={formatNumber(summary.failure)} icon="x-circle" gradient="rose" />
              <StatTile label="Warning" value={formatNumber(summary.warning)} icon="alert-triangle" gradient="amber" />
              <StatTile label="Critical" value={formatNumber(summary.critical)} icon="alert-octagon" gradient="rose" />
            </TileGrid>
          </View>
        ) : null}

        <SearchBar value={search} onChangeText={onSearch} placeholder="Search actor…" />
        <FilterRow>
          <Select compact icon="check-circle" value={filters.status} options={STATUS_OPTIONS} onChange={(v) => applyFilters({ ...filters, status: v })} title="Status" />
          <Select compact icon="alert-triangle" value={filters.severity} options={SEVERITY_OPTIONS} onChange={(v) => applyFilters({ ...filters, severity: v })} title="Severity" />
          <Chip label="Action, resource & dates" icon="sliders" selected={moreCount > 0} count={moreCount || undefined} onPress={() => setFiltersOpen(true)} />
          {hasFilters ? <Chip label="Reset all" icon="x" onPress={resetFilters} /> : null}
        </FilterRow>
        {filters.from || filters.to ? (
          <T variant="caption" color="faint">
            {`Dates: ${filters.from ? formatDate(filters.from) : "…"} – ${filters.to ? formatDate(filters.to) : "…"}`}
          </T>
        ) : null}

        {logsFetch.error ? <Banner tone="danger" message={logsFetch.error} /> : null}

        {logsFetch.loading ? (
          <SkeletonList count={4} lines={3} />
        ) : logs.length === 0 ? (
          <EmptyState icon="file-text" title="No audit logs found" message="Try adjusting your filters." />
        ) : (
          <View style={{ gap: 10 }}>
            {logs.map((log) => (
              <LogCard key={log._id} log={log} onPress={openLog} />
            ))}
          </View>
        )}

        {pagination && pagination.total > 0 && !logsFetch.loading ? (
          <View style={{ gap: 8 }}>
            <T variant="small" color="muted" center>
              {`Showing ${first} – ${last} of ${formatNumber(pagination.total)} entries`}
            </T>
            <Pagination page={pagination.page} totalPages={pagination.totalPages} onChange={setPage} />
          </View>
        ) : null}

        <RetentionCard
          retention={retentionFetch.data?.retention ?? null}
          loading={retentionFetch.loading}
          purging={purging}
          message={purgeMsg}
          onPurgeExpired={() => void purge(false)}
          onPurgeAll={() => void purge(true)}
        />
      </Screen>

      <FiltersSheet visible={filtersOpen} filters={filters} onApply={applyFilters} onClose={() => setFiltersOpen(false)} />
      <LogDetailSheet log={selected} onClose={() => setSelected(null)} />
    </>
  );
}
