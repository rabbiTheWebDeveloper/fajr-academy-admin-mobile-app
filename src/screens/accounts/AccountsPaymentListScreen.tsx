import React, { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { useRoute } from "@react-navigation/native";

import { useRouteParams } from "@/navigation/nav";
import { AccountsProvider, linkPeriod, useAccounts } from "@/screens/accounts/AccountsContext";
import { formatBDT, type Direction, type LedgerData } from "@/screens/accounts/lib/shared";
import { AccountsHeader } from "@/screens/accounts/parts/AccountsHeader";
import { LedgerList } from "@/screens/accounts/parts/LedgerList";
import { SetupBanner } from "@/screens/accounts/parts/Overview";
import { useAccountsData } from "@/screens/accounts/useAccountsData";
import { Card, Chip, Fab, FilterRow, Row, Screen, SearchBar, Segmented, Select, Skeleton, T, type Option } from "@/ui";

/** The website's /accounts/payment-list (PaymentList.tsx): every cash in and cash out, searchable and filtered. */
export default function AccountsPaymentListScreen() {
  return (
    <AccountsProvider>
      <FreshList />
    </AccountsProvider>
  );
}

/**
 * On the website every link into the Payment list loads a fresh page, so all filters start from the URL. Here a
 * link can return to a Payment list already in the stack with new params (nav.go pops back to it), so each new
 * params object starts the list over: type and category from the link, source, search and sort cleared.
 */
function FreshList() {
  const route = useRoute();
  const [opening, setOpening] = useState({ params: route.params, key: 0 });
  if (opening.params !== route.params) setOpening({ params: route.params, key: opening.key + 1 });
  return <List key={opening.key} />;
}

type Source = "" | "manual" | "sales";
type DirectionFilter = "" | Direction;
const PAGE_SIZE = 25;

const SOURCE_OPTIONS: Option<Source>[] = [
  { value: "", label: "All sources" },
  { value: "sales", label: "Sales from Finance" },
  { value: "manual", label: "Added in cash book" },
];

const SORT_OPTIONS: Option<"desc" | "asc">[] = [
  { value: "desc", label: "Newest first" },
  { value: "asc", label: "Oldest first" },
];

const readDirection = (value: unknown): DirectionFilter => (value === "in" || value === "out" ? value : "");

function List() {
  const { period, version, categories, can, openEntry, reloadShared } = useAccounts();
  // The cash book links here with ?category=… or ?direction=…; FreshList remounts this for every new link
  const params = useRouteParams<{ direction?: string; category?: string; from?: string; to?: string }>();

  // A link that names a period becomes the shared period in AccountsProvider's effect, which runs only after this
  // list (remounted by FreshList for the new link) has sent its first request. Until the shared period moves, the
  // list asks for the link's period itself, so it loads once instead of first with the period the old link left.
  const [opened] = useState(() => ({ link: linkPeriod(params), period }));
  const listPeriod = opened.link && period === opened.period ? opened.link : period;

  const [direction, setDirection] = useState<DirectionFilter>(() => readDirection(params.direction));
  const [category, setCategory] = useState(() => (typeof params.category === "string" ? params.category : ""));
  const [source, setSource] = useState<Source>("");
  const [sort, setSort] = useState<"desc" | "asc">("desc");
  const [search, setSearch] = useState("");
  // The search the list is asked for: the box's text 300 ms after typing stops. "Clear filters" sets it at once,
  // with the other filters, so the cleared list is one request, not the cleared filters with the old search first.
  const [query, setQuery] = useState("");
  const typed = search.trim();
  useEffect(() => {
    const timer = setTimeout(() => setQuery(typed), 300);
    return () => clearTimeout(timer);
  }, [typed]);

  const filterParams = { direction: direction || undefined, category: category || undefined, source: source || undefined, search: query || undefined };
  const filterKey = JSON.stringify({ ...filterParams, from: listPeriod.from, to: listPeriod.to, sort });
  // The page is kept with the filters it was chosen under. Any other filters read page 1 at once (one request) and the
  // paging is reset to match during the render, so going back to earlier filters never brings back their old page.
  const [paging, setPaging] = useState({ key: filterKey, page: 1 });
  if (paging.key !== filterKey) setPaging({ key: filterKey, page: 1 });
  const page = paging.key === filterKey ? paging.page : 1;
  const ledger = useAccountsData<LedgerData>("/entries", { from: listPeriod.from, to: listPeriod.to, ...filterParams, sort, limit: PAGE_SIZE, page }, version);

  const data = ledger.data;
  const hasFilters = !!(direction || category || source || query);

  const categoryOptions = useMemo<Option[]>(
    () => [
      { value: "", label: "All categories" },
      ...(categories ?? [])
        .filter((c) => !direction || c.direction === direction)
        .map((c) => ({ value: c._id, label: c.name, description: c.direction === "in" ? "Cash in" : "Cash out" })),
    ],
    [categories, direction]
  );

  const clear = () => {
    setDirection("");
    setCategory("");
    setSource("");
    setSearch("");
    setQuery("");
  };

  const net = data ? data.totals.cashIn - data.totals.cashOut : 0;
  const stats: { label: string; value: string | null; color: "text" | "primary" | "warning" | "danger" }[] = [
    { label: "Transactions", value: data ? data.totals.count.toLocaleString() : null, color: "text" },
    { label: "Cash in", value: data ? formatBDT(data.totals.cashIn) : null, color: "primary" },
    { label: "Cash out", value: data ? formatBDT(data.totals.cashOut) : null, color: "warning" },
    { label: "Net", value: data ? formatBDT(net) : null, color: net < 0 ? "danger" : "text" },
  ];

  return (
    <>
      <Screen
        onRefresh={async () => {
          await Promise.all([ledger.refresh(), reloadShared()]);
        }}
        refreshing={ledger.refreshing}
      >
        <AccountsHeader current="AccountsPaymentList" subtitle="Every cash in and cash out, including sales recorded on the Finance page." exportParams={filterParams} />
        <SetupBanner />

        <View style={{ gap: 10, opacity: ledger.loading && data ? 0.6 : 1 }}>
          {[stats.slice(0, 2), stats.slice(2)].map((pair) => (
            <Row key={pair[0].label} gap={10} align="stretch">
              {pair.map((s) => (
                <Card key={s.label} padding={12} style={{ flex: 1, gap: 4 }}>
                  <T variant="label" color="muted" numberOfLines={1}>
                    {s.label}
                    {hasFilters ? " · filtered" : ""}
                  </T>
                  {s.value === null ? (
                    <Skeleton width="70%" height={20} />
                  ) : (
                    <T variant="title" color={s.color} numberOfLines={1} adjustsFontSizeToFit>
                      {s.value}
                    </T>
                  )}
                </Card>
              ))}
            </Row>
          ))}
        </View>

        <SearchBar value={search} onChangeText={setSearch} placeholder="Search description, reference, student or category" />
        <Segmented
          value={direction === "" ? "all" : direction}
          onChange={(value) => {
            const next: DirectionFilter = value === "all" ? "" : value;
            setDirection(next);
            if (next && categories?.find((c) => c._id === category)?.direction !== next) setCategory("");
          }}
          options={[
            { value: "all", label: "All" },
            { value: "in", label: "Cash in" },
            { value: "out", label: "Cash out" },
          ]}
        />
        <FilterRow>
          <Select compact value={category} options={categoryOptions} onChange={setCategory} title="Category" icon="tag" containerStyle={{ width: 180 }} />
          <Select compact value={source} options={SOURCE_OPTIONS} onChange={setSource} title="Source" icon="filter" containerStyle={{ width: 180 }} />
          <Select compact value={sort} options={SORT_OPTIONS} onChange={setSort} title="Sort" icon="bar-chart" containerStyle={{ width: 150 }} />
          {hasFilters ? <Chip label="Clear filters" icon="x" onPress={clear} /> : null}
        </FilterRow>

        <LedgerList
          full
          rows={data?.rows ?? null}
          loading={ledger.loading}
          error={ledger.error}
          onRetry={ledger.retry}
          pagination={ledger.pagination}
          onPage={(p) => setPaging({ key: filterKey, page: p })}
          emptyText={hasFilters ? "No transactions match these filters. Try clearing them." : "Nothing was received or paid in this period."}
        />
        {can.create ? <View style={{ height: 56 }} /> : null}
      </Screen>
      {can.create ? <Fab label="Record transaction" onPress={() => openEntry()} /> : null}
    </>
  );
}
