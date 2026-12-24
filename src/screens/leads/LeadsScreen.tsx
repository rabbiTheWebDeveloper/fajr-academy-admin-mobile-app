import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { errorMessage } from "@/api/client";
import { usePermissions } from "@/auth/PermissionContext";
import { successFeedback } from "@/lib/device";
import { shareCsv } from "@/lib/export";
import { academyDateKey } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { assignLead, deleteLead, fetchLead, logFollowUp, setLeadStatus, type CreateLeadReply } from "@/screens/leads/lib/api";
import type { LeadSource, LeadStatus } from "@/screens/leads/lib/lead-config";
import { buildListParams, getPresetLabel, makeDefaultFilters, type LeadFilterState } from "@/screens/leads/lib/lead-filter-state";
import { STATUS_META, TAB_KEYS, canDeleteLeads, leadTitle } from "@/screens/leads/lib/lead-meta";
import type { CrmAgent, DetailsTab, Lead, LeadListReply } from "@/screens/leads/lib/types";
import { AssignSheet } from "@/screens/leads/parts/AgentSheets";
import { LeadCard, type LeadCardActions } from "@/screens/leads/parts/LeadCard";
import { LeadDetailsSheet } from "@/screens/leads/parts/LeadDetailsSheet";
import { LeadFilterBar } from "@/screens/leads/parts/LeadFilterBar";
import { LeadFormSheet } from "@/screens/leads/parts/LeadFormSheet";
import { MetaCapiSheet } from "@/screens/leads/parts/MetaCapiSheet";
import { SourcePie } from "@/screens/leads/parts/SourcePie";
import { StatusSheet } from "@/screens/leads/parts/StatusSheet";
import { useTheme } from "@/theme/ThemeContext";
import { Banner, Button, ButtonRow, Card, EmptyState, ErrorState, Fab, IconButton, Pagination, Row, Screen, SkeletonList, SkeletonTiles, StatTile, T, Tabs, TileGrid, confirmAsync, toast } from "@/ui";

type Tab = LeadStatus | "all";

const EMPTY_AGENTS: CrmAgent[] = [];

/** Opens the next sheet once the one on show has slid away: two sheets moving at once can stick on Android */
const afterSheetCloses = (open: () => void) => setTimeout(open, 250);

/** Lead Management (website /lead): the CRM pipeline of student inquiries, their follow-ups and trials */
export default function LeadsScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = usePermissions();
  const canDelete = canDeleteLeads(user);
  const listRef = useRef<FlatList<Lead>>(null);

  // Everything the filter bar controls; the search text reaches it a moment after typing stops
  const [filters, setFilters] = useState<LeadFilterState>(makeDefaultFilters);
  const [searchText, setSearchText] = useState("");
  // The search the list is asked for: the box's text once typing pauses. "Clear filters" sets it at once, with the
  // other filters, so the cleared list goes out as one request instead of the cleared filters first (with the old
  // search, a reply only thrown away) and the cleared search after the delay.
  const [search, setSearch] = useState("");
  const typed = searchText.trim();
  useEffect(() => {
    const timer = setTimeout(() => setSearch(typed), 350);
    return () => clearTimeout(timer);
  }, [typed]);
  const [activeTab, setActiveTab] = useState<Tab>("all");
  // The page is kept with the search it was chosen under. Any other search, the cleared one included, reads page 1
  // at once (so the new search goes out as one request for page 1) and the paging is reset to match, so going back
  // to an earlier search never brings back the page that was open under it. The website resets to page 1 the same way.
  const [paging, setPaging] = useState({ page: 1, search: "" });
  if (paging.search !== search) setPaging({ page: 1, search });
  const page = paging.search === search ? paging.page : 1;
  const setPage = useCallback((next: number) => setPaging({ page: next, search }), [search]);

  const [statusFor, setStatusFor] = useState<Lead | null>(null);
  const [assignFor, setAssignFor] = useState<Lead | null>(null);
  const [formTarget, setFormTarget] = useState<"add" | Lead | null>(null);
  const [details, setDetails] = useState<{ lead: Lead; tab: DetailsTab } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [metaOpen, setMetaOpen] = useState(false);

  const applied = useMemo(() => ({ ...filters, search }), [filters, search]);
  const { data, loading, refreshing, error, refresh, reload, retry } = useFetch<LeadListReply>("/api/leads", buildListParams(applied, activeTab, page), {
    // A later page comes back empty once its last lead is deleted, moved to another stage or reassigned away
    // from a filter. Step back to the last page that still has leads, so the list is never stranded past the end.
    onData: (reply) => {
      const replyPage = reply.page ?? 1;
      if (replyPage > 1 && (reply.leads?.length ?? 0) === 0) setPage(Math.max(1, Math.min(replyPage - 1, reply.totalPages ?? 1)));
    },
  });

  const leads = data?.leads ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const tabCounts = data?.tabCounts ?? {};
  const sourceCounts = data?.sourceCounts ?? { all: 0 };
  const agents = data?.crmAgents ?? EMPTY_AGENTS;
  const firstLoad = loading && !data;
  // Nothing has ever loaded: the tiles, pie and filters would only draw empty counts as zeros, so the error and its
  // Retry take their place at the top of the screen. useFetch keeps the old error until a reply succeeds, so while
  // Retry (or a tab change) has a request out the skeletons show instead, as on the very first load, and the card
  // with its Retry button only comes back if that request fails too
  const failedFirst = !!error && !data && !loading;
  // From that empty reply until the step back has loaded: not a real "no leads" answer
  const steppingBack = !!data && leads.length === 0 && (data.page ?? 1) > 1;

  const goToPage = (next: number) => {
    setPage(next);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  const changeFilters = useCallback(
    (next: LeadFilterState) => {
      setFilters(next);
      setPage(1);
    },
    [setPage]
  );

  const clearFilters = () => {
    changeFilters({ ...makeDefaultFilters(), sortBy: filters.sortBy, sortOrder: filters.sortOrder });
    setSearchText("");
    setSearch("");
  };

  const changeTab = (tab: Tab) => {
    setActiveTab(tab);
    setPage(1);
  };

  // The one source the list is filtered to (the pie and the source chips both set this), or null for every source
  const sourceCondition = filters.conditions.find((condition) => condition.field === "source");
  const activeSource = sourceCondition?.op === "in" && Array.isArray(sourceCondition.value) && sourceCondition.value.length === 1 ? (sourceCondition.value[0] as LeadSource) : null;
  const pickSource = (source: LeadSource | null) => {
    const others = filters.conditions.filter((condition) => condition.field !== "source");
    changeFilters({ ...filters, conditions: source ? [...others, { field: "source", op: "in", value: [source] }] : others });
  };

  // ── Quick actions ─────────────────────────────────────────────────

  const changeStatus = async (lead: Lead, status: LeadStatus) => {
    setStatusFor(null);
    try {
      await setLeadStatus(lead._id, status);
      successFeedback();
      toast.success(`Status updated to "${STATUS_META[status].label}"`);
      void reload();
    } catch (e) {
      toast.error(errorMessage(e, "Could not update status"));
    }
  };

  const reassign = async (lead: Lead, agentId: string) => {
    setAssignFor(null);
    try {
      await assignLead(lead._id, agentId);
      successFeedback();
      toast.success("CRM representative assigned");
      void reload();
    } catch (e) {
      toast.error(errorMessage(e, "Could not assign CRM agent"));
    }
  };

  const openLeadById = async (id: string, tab: DetailsTab = "history") => {
    try {
      const lead = await fetchLead(id);
      setDetails({ lead, tab });
    } catch (e) {
      toast.error(errorMessage(e, "Could not open that lead"));
    }
  };

  const actions = useMemo<LeadCardActions>(
    () => ({
      onStatus: setStatusFor,
      onAssign: setAssignFor,
      onEdit: setFormTarget,
      onOpen: (lead, tab) => setDetails({ lead, tab }),
      onQuickFollowUp: (lead) => {
        logFollowUp(lead._id)
          .then(() => {
            successFeedback();
            toast.success(`Follow-up logged for ${leadTitle(lead)}!`);
            void reload();
          })
          .catch((e: unknown) => toast.error(errorMessage(e, "Failed to log follow-up")));
      },
      onDelete: canDelete
        ? (lead) => {
            void (async () => {
              const ok = await confirmAsync({ title: "Delete this lead?", message: `Are you sure you want to delete lead ${leadTitle(lead)}? This action cannot be undone.`, confirmText: "Delete Lead", destructive: true });
              if (!ok) return;
              try {
                await deleteLead(lead._id);
                toast.success("Lead deleted successfully");
                void reload();
              } catch (e) {
                toast.error(errorMessage(e, "Failed to delete lead"));
              }
            })();
          }
        : undefined,
    }),
    [canDelete, reload]
  );

  const onCreated = (reply: CreateLeadReply) => {
    setFormTarget(null);
    void reload();
    // A number that is already a lead is not created again: show that lead's history instead
    if (reply.duplicate && reply.lead) {
      const lead = reply.lead;
      afterSheetCloses(() => setDetails({ lead, tab: "history" }));
    }
  };

  // ── Export (the leads on this page, as the website does) ──────────

  const exportCsv = async () => {
    if (leads.length === 0) {
      toast.error("No leads to export.");
      return;
    }
    setExporting(true);
    try {
      const headers = ["Client Name", "Client Number", "Country", "Source", "Status", "CRM In-Charge", "Follow-up Count", "Last Follow-up", "Trial Class Date", "Address", "Fees Negotiation", "Created At"];
      const iso = (value?: string | null) => (value ? new Date(value).toISOString() : "");
      const rows = leads.map((lead) => [
        lead.clientName || "",
        lead.clientNumber,
        lead.country || "",
        lead.leadSource,
        lead.status,
        lead.crmInChargeId?.fullName || "Unassigned",
        lead.followUpCount || 0,
        iso(lead.lastFollowUpAt),
        iso(lead.trialClassDate),
        lead.address || "",
        lead.feesNegotiation || "",
        iso(lead.createdAt),
      ]);
      const fileName = `leads_${activeTab.replace(/\s+/g, "_")}_${filters.datePreset}_${filters.startDate || "all"}_to_${filters.endDate || "all"}_${academyDateKey()}`;
      await shareCsv(headers, rows, fileName);
      toast.success("Leads CSV exported successfully!");
    } catch (e) {
      toast.error(errorMessage(e, "Could not export the leads."));
    } finally {
      setExporting(false);
    }
  };

  // ── Summary ───────────────────────────────────────────────────────

  const totalCount = tabCounts.all || 0;
  const admissionCount = tabCounts["admission done"] || 0;
  const conversionRate = totalCount > 0 ? ((admissionCount / totalCount) * 100).toFixed(1) : "0";
  const isFiltering = applied.search !== "" || filters.conditions.length > 0 || activeTab !== "all" || filters.datePreset !== "all";

  // No counts until a reply has arrived, rather than zeros that read as "no leads" (the pie and the filter bar wait too)
  const tabs = (
    <Tabs<Tab>
      value={activeTab}
      onChange={changeTab}
      options={TAB_KEYS.map((key) => ({ value: key, label: key === "all" ? "All Leads" : STATUS_META[key].label, icon: key === "all" ? "users" : STATUS_META[key].icon, count: data ? tabCounts[key] || 0 : undefined }))}
    />
  );

  const header = (
    <View style={{ gap: 16, paddingBottom: 4 }}>
      <Row justify="space-between" gap={8}>
        <T variant="small" color="muted" style={{ flex: 1 }}>
          Track student inquiries, conversions, trials, and follow-ups.
        </T>
        <IconButton icon="radio" size={40} color={c.primary} accessibilityLabel="Meta CAPI: server-side lead tracking" onPress={() => setMetaOpen(true)} />
        <IconButton icon="refresh-cw" size={40} accessibilityLabel="Refresh leads" disabled={refreshing || loading} onPress={() => void refresh()} />
        <IconButton icon="download" size={40} color={c.success} accessibilityLabel="Export CSV" disabled={exporting || !data} onPress={() => void exportCsv()} />
      </Row>

      {failedFirst ? (
        <Card>
          <ErrorState title="Could not load leads" message={error} onRetry={retry} />
        </Card>
      ) : (
        <>
          {firstLoad ? (
            <SkeletonTiles count={4} />
          ) : (
            <TileGrid>
              <StatTile label="Total Leads" value={totalCount} sub={getPresetLabel(filters.datePreset, filters.startDate, filters.endDate)} icon="users" gradient="blue" />
              <StatTile label="Follow-ups" value={tabCounts["follow up"] || 0} sub="pending" icon="clock" gradient="amber" />
              <StatTile label="Trial Classes" value={tabCounts.trial || 0} sub="scheduled" icon="calendar" gradient="violet" />
              <StatTile label="Admissions" value={admissionCount} sub={`${conversionRate}% conversion`} icon="check-circle" gradient="emerald" />
              <StatTile label="Hot Priority" value={tabCounts.important || 0} sub="priority" icon="star" gradient="rose" />
            </TileGrid>
          )}

          <SourcePie counts={sourceCounts} loading={!data} active={activeSource} onSelect={pickSource} />

          <LeadFilterBar
            value={applied}
            onChange={(next) => changeFilters({ ...next, search: "" })}
            searchText={searchText}
            onSearchText={setSearchText}
            onClear={clearFilters}
            agents={agents}
            countries={data?.countryCounts}
            counts={data ? { sources: sourceCounts, shown: leads.length, total } : null}
          />
        </>
      )}

      {error && data ? (
        <Banner tone="danger" title="Could not load leads" message={error}>
          {/* Busy while a load is out, so repeated taps do not each send another request */}
          <Button title="Retry" icon="refresh-cw" size="sm" variant="outline" loading={loading} onPress={retry} />
        </Banner>
      ) : null}
    </View>
  );

  return (
    <>
      <Screen scroll={false} padded={false} header={tabs}>
        <FlatList
          ref={listRef}
          data={leads}
          keyExtractor={(item) => item._id}
          renderItem={({ item }) => <LeadCard lead={item} actions={actions} />}
          ListHeaderComponent={header}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 96 + insets.bottom }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
          style={{ opacity: loading && !firstLoad ? 0.55 : 1 }}
          initialNumToRender={6}
          ListEmptyComponent={
            firstLoad ? (
              <SkeletonList count={4} lines={4} />
            ) : failedFirst ? (
              // The header already shows the error with Retry
              undefined
            ) : steppingBack ? (
              // If the step back itself failed, the banner above already offers Retry
              error ? undefined : <SkeletonList count={4} lines={4} />
            ) : (
              <Card>
                <EmptyState
                  icon="users"
                  title="No leads found"
                  message={isFiltering ? "No leads match these filters. Try a wider date range or remove a filter." : "No leads in this stage yet. Add your first prospective student lead now!"}
                />
                <ButtonRow style={{ justifyContent: "center" }}>
                  {filters.datePreset !== "all" ? (
                    <Button title="View All Time Leads" icon="calendar" variant="outline" size="sm" onPress={() => changeFilters({ ...filters, datePreset: "all", startDate: "", endDate: "" })} />
                  ) : null}
                  <Button title="Add New Lead" icon="plus" size="sm" onPress={() => setFormTarget("add")} />
                </ButtonRow>
              </Card>
            )
          }
          ListFooterComponent={
            // Shown under an empty page too, as on the website
            data && !steppingBack ? (
              <View style={{ gap: 10 }}>
                <T variant="small" color="muted" center>
                  Showing <T variant="smallStrong">{leads.length}</T> of <T variant="smallStrong">{total}</T> leads
                  {activeTab !== "all" ? <T variant="smallStrong" color="primary">{` (${STATUS_META[activeTab].label})`}</T> : null}
                </T>
                <Pagination page={data.page ?? page} totalPages={totalPages} onChange={goToPage} />
              </View>
            ) : undefined
          }
        />
      </Screen>

      <Fab icon="plus" label="Add Lead" onPress={() => setFormTarget("add")} />

      <StatusSheet leadName={statusFor ? leadTitle(statusFor) : null} current={statusFor?.status ?? null} onClose={() => setStatusFor(null)} onPick={(status) => statusFor && void changeStatus(statusFor, status)} />

      <AssignSheet leadName={assignFor ? leadTitle(assignFor) : null} currentId={assignFor?.crmInChargeId?._id ?? null} agents={agents} onClose={() => setAssignFor(null)} onPick={(agentId) => assignFor && void reassign(assignFor, agentId)} />

      <LeadFormSheet
        target={formTarget}
        defaultStatus={activeTab !== "all" ? activeTab : "new lead"}
        agents={agents}
        onClose={() => setFormTarget(null)}
        onCreated={onCreated}
        onUpdated={() => {
          setFormTarget(null);
          void reload();
        }}
        onOpenLead={(id) => {
          setFormTarget(null);
          void openLeadById(id);
        }}
      />

      <MetaCapiSheet visible={metaOpen} onClose={() => setMetaOpen(false)} />

      <LeadDetailsSheet
        lead={details?.lead ?? null}
        tab={details?.tab ?? "overview"}
        onTab={(tab) => setDetails((current) => (current ? { ...current, tab } : current))}
        onClose={() => setDetails(null)}
        onEdit={(lead) => {
          setDetails(null);
          afterSheetCloses(() => setFormTarget(lead));
        }}
        onChanged={(lead) => {
          // The reply carries only the newest history entry; the history tab keeps its own full copy
          setDetails((current) => (current ? { ...current, lead: { ...current.lead, ...lead } } : current));
          void reload();
        }}
      />
    </>
  );
}
