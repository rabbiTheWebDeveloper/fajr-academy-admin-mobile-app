import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { ActionMenu, Button, EmptyState, ErrorState, FilterRow, Row, Screen, SearchBar, Select, SkeletonList, SkeletonTiles, StatTile, T, TileGrid, toast, type ActionItem, type Option } from "@/ui";

import { AssignStaffSheet } from "@/screens/ops/support/AssignStaffSheet";
import { CATEGORY_FILTERS, STATUS_FILTERS, isFinal, type RawTicketReply, type SupportReply, type SupportTicket } from "@/screens/ops/support/support-types";
import { TicketCard } from "@/screens/ops/support/TicketCard";
import { TicketSheet } from "@/screens/ops/support/TicketSheet";

/** How long the search box waits after the last keystroke (useDebounced's delay) */
const SEARCH_DELAY_MS = 350;

/**
 * Support Helpdesk & Dispatch (website /support): assign coordinators, change status, give resolution feedback, read ratings.
 * Everyone who can open the page may change tickets, as on the website: /api/support and /api/support/reply check
 * nothing beyond being signed in, and the website page gates none of these controls.
 */
export default function SupportScreen() {
  const { c } = useTheme();

  const [search, setSearch] = useState("");
  // The search sent to the server: the box's text once the person stops typing. Reset clears both at once, so the
  // list is not loaded a second time (the new filters with the old text, then the empty text once the delay runs out).
  const [q, setQ] = useState("");
  const term = search.trim();
  useEffect(() => {
    const timer = setTimeout(() => setQ(term), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [term]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [assignedFilter, setAssignedFilter] = useState("all");
  const [openTicket, setOpenTicket] = useState<SupportTicket | null>(null);
  const [menuFor, setMenuFor] = useState<SupportTicket | null>(null);
  const [assignFor, setAssignFor] = useState<SupportTicket | null>(null);

  const { data, loading, error, refreshing, refresh, reload, retry, setData } = useFetch<SupportReply>("/api/support", {
    status: statusFilter !== "all" ? statusFilter : undefined,
    category: categoryFilter !== "all" ? categoryFilter : undefined,
    search: q || undefined,
  });

  // After the first load, a filter or search change (or a Retry) keeps the previous tickets on screen until the new
  // ones arrive (or fail): those rows, and the tiles counted from them, are dimmed so they are not read as the
  // result of the new choice
  const stale = !!data && (loading || !!error);

  const tickets = useMemo(() => data?.tickets ?? [], [data]);
  const users = useMemo(() => data?.assignableUsers ?? [], [data]);

  // The open ticket is its own state, as on the website: a change can move it out of the filtered list (a reply
  // under "Open" makes it in progress), and the sheet must keep showing every later reply and status change.
  // A reloaded list refreshes it only while its row is still there.
  useEffect(() => {
    setOpenTicket((current) => (current ? (tickets.find((t) => t.id === current.id) ?? current) : current));
  }, [tickets]);

  // The assignment filter works on the loaded list, as on the website
  const shown = useMemo(
    () =>
      tickets.filter((t) => {
        if (assignedFilter === "all") return true;
        if (assignedFilter === "unassigned") return !t.assignedTo;
        if (assignedFilter === "assigned") return !!t.assignedTo;
        return t.assignedTo === assignedFilter;
      }),
    [tickets, assignedFilter]
  );

  const kpis = useMemo(() => {
    const rated = tickets.filter((t) => t.feedback?.rating);
    const avg = rated.length ? (rated.reduce((sum, t) => sum + (t.feedback?.rating || 0), 0) / rated.length).toFixed(1) : null;
    return {
      open: tickets.filter((t) => t.status === "Open" || t.status === "open").length,
      unassigned: tickets.filter((t) => !t.assignedTo && t.status !== "Resolved" && t.status !== "Closed").length,
      resolved: tickets.filter((t) => t.status === "Resolved" || t.status === "resolved").length,
      avg,
      reviews: rated.length,
    };
  }, [tickets]);

  const assignOptions = useMemo<Option<string>[]>(
    () => [
      { value: "all", label: "All Assignments" },
      { value: "unassigned", label: "Unassigned Only" },
      { value: "assigned", label: "Assigned Only" },
      ...users.map((u) => ({ value: u.id, label: `Assigned to: ${u.fullName}` })),
    ],
    [users]
  );

  // A change shows at once in the list row and in the open sheet, whether or not the row is still listed
  const patchLocal = useCallback(
    (id: string, patch: Partial<SupportTicket>) => {
      setData((prev) => (prev ? { ...prev, tickets: prev.tickets.map((t) => (t.id === id ? { ...t, ...patch } : t)) } : prev));
      setOpenTicket((current) => (current && current.id === id ? { ...current, ...patch } : current));
    },
    [setData]
  );

  const resolve = async (ticket: SupportTicket) => {
    try {
      await api.patch("/api/support", { id: ticket.id, status: "resolved" });
      patchLocal(ticket.id, { status: "Resolved" });
      toast.success(`Ticket #${ticket.ticketId} marked resolved`);
      void reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const assign = async (ticket: SupportTicket, userId: string) => {
    try {
      const res = await api.patch<RawTicketReply>("/api/support", { id: ticket.id, assignedTo: userId });
      const raw = res.ticket?.assignedTo;
      const populated = raw && typeof raw === "object" ? raw : null;
      patchLocal(ticket.id, {
        assignedTo: userId,
        assignedToName: res.ticket?.assignedToName || "",
        assignedToUser: populated ? { id: String(populated._id ?? ""), fullName: populated.fullName ?? "", email: populated.email ?? "", role: populated.role ?? "" } : null,
      });
      toast.success(userId ? "Coordinator assigned" : "Ticket unassigned");
      void reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const onOpen = useCallback((t: SupportTicket) => setOpenTicket(t), []);
  const onMenu = useCallback((t: SupportTicket) => setMenuFor(t), []);

  const menuActions: ActionItem[] = menuFor
    ? [
        { key: "open", label: "Open ticket", icon: "maximize-2", description: "Conversation, feedback and status", onPress: () => setOpenTicket(tickets.find((t) => t.id === menuFor.id) ?? menuFor) },
        { key: "assign", label: menuFor.assignedTo ? "Change coordinator" : "Assign coordinator", icon: "user-check", onPress: () => setAssignFor(menuFor) },
        { key: "resolve", label: "Mark resolved", icon: "check-circle", hidden: isFinal(menuFor.status), onPress: () => void resolve(menuFor) },
      ]
    : [];

  const filtersActive = statusFilter !== "all" || categoryFilter !== "all" || assignedFilter !== "all" || !!search;

  if (loading && !data) {
    return (
      <Screen>
        <SkeletonTiles count={4} />
        <SkeletonList count={4} lines={3} />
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

  const header = (
    <View style={{ gap: 14, paddingBottom: 4 }}>
      <TileGrid style={stale ? { opacity: 0.45 } : undefined}>
        <StatTile label="Open Tickets" value={kpis.open} icon="message-square" gradient="sky" onPress={() => setStatusFilter("open")} />
        <StatTile label="Unassigned" value={kpis.unassigned} icon="user" gradient="amber" onPress={() => setAssignedFilter("unassigned")} />
        <StatTile label="Resolved" value={kpis.resolved} icon="check-circle" gradient="emerald" onPress={() => setStatusFilter("resolved")} />
        <StatTile label="Satisfaction" value={kpis.avg ? `★ ${kpis.avg}` : "N/A"} sub={`${kpis.reviews} reviews received`} icon="star" gradient="violet" />
      </TileGrid>
      <SearchBar value={search} onChangeText={setSearch} placeholder="Ticket ID, subject, name or email" />
      <FilterRow>
        <Select compact value={assignedFilter} options={assignOptions} onChange={setAssignedFilter} title="Assignment" icon="user-check" searchable />
        <Select compact value={statusFilter} options={STATUS_FILTERS} onChange={setStatusFilter} title="Status" icon="activity" />
        <Select compact value={categoryFilter} options={CATEGORY_FILTERS} onChange={setCategoryFilter} title="Category" icon="tag" />
        {filtersActive ? (
          <Button
            title="Reset"
            variant="ghost"
            size="sm"
            icon="rotate-ccw"
            onPress={() => {
              setSearch("");
              setQ("");
              setStatusFilter("all");
              setCategoryFilter("all");
              setAssignedFilter("all");
            }}
          />
        ) : null}
      </FilterRow>
      {loading && data ? (
        <Row gap={8} justify="center" style={{ minHeight: 40 }} accessibilityLabel="Loading tickets">
          <ActivityIndicator size="small" color={c.primary} />
          <T variant="small" color="muted">
            Loading tickets…
          </T>
        </Row>
      ) : error && data ? (
        <View>
          <ErrorState compact title="Could not refresh" message={error} onRetry={retry} />
          {/* The tiles are always dimmed here, so the note shows even when the last load had no tickets */}
          <T variant="caption" color="faint" center>
            The dimmed counts and tickets are from the last successful load.
          </T>
        </View>
      ) : null}
    </View>
  );

  return (
    <>
      <Screen scroll={false} padded={false}>
        <FlatList
          data={shown}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <View style={stale ? { opacity: 0.45 } : undefined}>
              <TicketCard ticket={item} onOpen={onOpen} onMenu={onMenu} />
            </View>
          )}
          extraData={stale}
          ListHeaderComponent={header}
          ListEmptyComponent={
            // An empty list from before a change still loading (or failed) is not this choice's result
            stale ? undefined : <EmptyState icon="message-square" title="No support tickets found" message="There are no tickets matching your current filters." />
          }
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
        />
      </Screen>
      <ActionMenu visible={!!menuFor} onClose={() => setMenuFor(null)} title={menuFor ? `#${menuFor.ticketId}` : undefined} subtitle={menuFor?.subject} actions={menuActions} />
      <AssignStaffSheet visible={!!assignFor} onClose={() => setAssignFor(null)} users={users} value={assignFor?.assignedTo || ""} onPick={(userId) => assignFor && void assign(assignFor, userId)} />
      <TicketSheet ticket={openTicket} onClose={() => setOpenTicket(null)} users={users} onChange={patchLocal} onSaved={() => void reload()} />
    </>
  );
}
