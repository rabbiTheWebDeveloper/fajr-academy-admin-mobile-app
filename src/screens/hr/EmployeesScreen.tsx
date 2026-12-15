import React, { useCallback, useMemo, useState } from "react";

import { useFetch } from "@/lib/hooks";
import { useRouteParams } from "@/navigation/nav";
import { Banner, Button, Card, EmptyState, ErrorState, FilterRow, Screen, SearchBar, Select, SkeletonList, SkeletonTiles, TileGrid } from "@/ui";
import { EmployeeCard } from "@/screens/hr/employees/EmployeeCard";
import { EmployeeDetailsSheet } from "@/screens/hr/employees/EmployeeDetailsSheet";
import { EMPLOYEE_PAGE_SIZE, roleLabel, type EmployeeListData, type EmployeeRow, type EmployeeSort, type EmployeeStatusFilter } from "@/screens/hr/lib/hr-config";
import { useSearchQuery } from "@/screens/hr/lib/useSearchQuery";
import { BusyBlock, FilterTile, ListHeading, ListPager } from "@/screens/hr/parts";

const STATUS_OPTIONS: { value: EmployeeStatusFilter; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

const SORT_OPTIONS: { value: EmployeeSort; label: string }[] = [
  { value: "name", label: "Sort: Name A–Z" },
  { value: "newest", label: "Sort: Newest first" },
];

/**
 * HR Employee List (the website's /hr/employee-list): every account in the User collection, whatever its role, with
 * search, role / status filters, sort, the totals, and each person's details. Read only, like the website.
 * Another screen can open it on one person by passing { search: their e-mail or name } as the route params.
 */
export default function EmployeesScreen() {
  const params = useRouteParams<{ search?: string }>();
  const linkSearch = typeof params.search === "string" ? params.search.trim() : "";

  // Opened on one person: start with that search so the first request already asks for them
  const { search, setSearch, q, setSearchNow } = useSearchQuery(linkSearch);
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState<EmployeeStatusFilter>("all");
  const [sort, setSort] = useState<EmployeeSort>("name");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<EmployeeRow | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  // The list can already be open (as a bottom tab, or lower in the stack) when another link to one person arrives.
  // Every opening brings a fresh params object, so each is applied once: the role / status filters left from before
  // could hide that person, so they go too (the sort stays, as with Clear filters), and the search box stays the
  // user's to change afterwards. The search goes to the server at once, with the cleared filters, instead of after
  // the typing delay (which would first load the cleared filters with the old search).
  const [appliedLink, setAppliedLink] = useState<object | null>(linkSearch ? params : null);
  if (linkSearch && params !== appliedLink) {
    setAppliedLink(params);
    setSearchNow(linkSearch);
    setRole("all");
    setStatus("all");
    setPage(1);
    setDetailOpen(false);
  }

  // Typing starts again from page 1, like every other filter
  const [lastQ, setLastQ] = useState(q);
  if (q !== lastQ) {
    setLastQ(q);
    setPage(1);
  }

  const { data, loading, error, refreshing, refresh, retry } = useFetch<EmployeeListData>("/api/hr/employees", {
    page,
    limit: EMPLOYEE_PAGE_SIZE,
    sort,
    search: q || undefined,
    role: role !== "all" ? role : undefined,
    status: status !== "all" ? status : undefined,
  });

  const overview = data?.overview;
  const items = data?.items ?? [];
  const pagination = data?.pagination;
  const hasFilters = q !== "" || role !== "all" || status !== "all";
  // A new page or filter is loading while the last answer stays on screen
  const busy = loading && !!data;

  const roleOptions = useMemo(
    () => [{ value: "all", label: "All roles" }, ...(overview?.roles ?? []).filter((entry) => entry.role).map((entry) => ({ value: entry.role, label: `${roleLabel(entry.role)} (${entry.count})` }))],
    [overview?.roles]
  );

  const clearFilters = () => {
    // The sort is kept, as on the website. The search is cleared at once, in the same request as the other filters.
    setSearchNow("");
    setRole("all");
    setStatus("all");
    setPage(1);
  };
  const filterStatus = (next: EmployeeStatusFilter) => () => {
    setStatus((current) => (current === next ? "all" : next));
    setPage(1);
  };

  const openEmployee = useCallback((employee: EmployeeRow) => {
    setDetail(employee);
    setDetailOpen(true);
  }, []);

  if (loading && !data) {
    return (
      <Screen>
        <SkeletonTiles count={4} />
        <SkeletonList count={6} />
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

  return (
    <>
      <Screen onRefresh={refresh} refreshing={refreshing}>
        <TileGrid>
          <FilterTile label="Total employees" value={overview?.total} icon="users" gradient="blue" active={status === "all"} onPress={filterStatus("all")} />
          <FilterTile label="Active" value={overview?.active} icon="user-check" gradient="emerald" active={status === "active"} onPress={filterStatus("active")} />
          <FilterTile label="Inactive" value={overview?.inactive} icon="user-x" gradient="rose" active={status === "inactive"} onPress={filterStatus("inactive")} />
          <FilterTile label="Roles in use" value={overview?.roles.length} icon="shield" gradient="violet" />
        </TileGrid>

        <SearchBar value={search} onChangeText={setSearch} placeholder="Search name, email, phone, employee ID, role…" />
        <FilterRow>
          <Select
            compact
            title="Role"
            icon="award"
            value={role}
            options={roleOptions}
            onChange={(next) => {
              setRole(next);
              setPage(1);
            }}
            containerStyle={{ minWidth: 150 }}
          />
          <Select
            compact
            title="Status"
            value={status}
            options={STATUS_OPTIONS}
            onChange={(next) => {
              setStatus(next);
              setPage(1);
            }}
            containerStyle={{ minWidth: 130 }}
          />
          <Select
            compact
            title="Sort by"
            icon="bar-chart-2"
            value={sort}
            options={SORT_OPTIONS}
            onChange={(next) => {
              setSort(next);
              setPage(1);
            }}
            containerStyle={{ minWidth: 170 }}
          />
          {hasFilters ? <Button title="Clear filters" icon="x" variant="ghost" size="sm" onPress={clearFilters} /> : null}
        </FilterRow>

        {error ? (
          <Banner tone="danger" message={`${error} The list below may be out of date.`}>
            <Button title="Retry" size="sm" variant="outline" onPress={retry} />
          </Banner>
        ) : null}

        <ListHeading title="Employees" pagination={pagination} overallTotal={hasFilters ? overview?.total : undefined} busy={busy} />
        <BusyBlock busy={busy}>
          {items.length === 0 ? (
            <Card>
              {hasFilters ? (
                <EmptyState compact icon="users" title="No employees match these filters" message="Try a different search, or clear the filters to see everyone." actionLabel="Clear filters" onAction={clearFilters} />
              ) : (
                <EmptyState compact icon="users" title="No employees yet" message="Accounts added in Role & Permission will show up here." />
              )}
            </Card>
          ) : (
            items.map((employee) => <EmployeeCard key={employee._id} employee={employee} onOpen={openEmployee} />)
          )}
        </BusyBlock>
        {pagination ? <ListPager pagination={pagination} onChange={setPage} busy={busy} /> : null}
      </Screen>

      <EmployeeDetailsSheet employee={detail} visible={detailOpen} onClose={() => setDetailOpen(false)} />
    </>
  );
}
