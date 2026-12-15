import React, { memo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { callPhone, copyText, openWhatsApp } from "@/lib/device";
import { formatDateTime } from "@/lib/format";
import { useDebounced, useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { ActionMenu, Badge, Card, Chip, ErrorState, FilterRow, Pagination, Row, SearchBar, Sheet, SkeletonList, T } from "@/ui";

import { whatsAppNumber } from "@/screens/comms/sms/api";
import { StatusBar } from "@/screens/comms/sms/StatusBar";
import { STATE_META, STATUS_META, type CampaignDetailReply, type MessageRow, type SmsStatus } from "@/screens/comms/sms/types";
import { usePoll } from "@/screens/comms/sms/usePoll";

const FILTERS: ("all" | SmsStatus)[] = ["all", "queued", "sending", "sent", "delivered", "failed", "cancelled"];
const PAGE_SIZE = 50;

const MessageItem = memo(function MessageItem({ message, onOpen }: { message: MessageRow; onOpen: (m: MessageRow) => void }) {
  const meta = STATUS_META[message.status];
  return (
    <Card padding={12} onPress={() => onOpen(message)}>
      <Row align="flex-start" gap={10}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T variant="bodyStrong" numberOfLines={1}>
            {message.recipientName || "No name"}
          </T>
          <T variant="mono" color="muted">
            {message.to}
          </T>
          <T variant="caption" color="faint">
            {[message.device?.name, formatDateTime(message.deliveredAt || message.sentAt || message.failedAt || message.createdAt, "")].filter(Boolean).join(" · ")}
          </T>
          {message.error ? (
            <T variant="caption" color="danger">
              {message.error}
            </T>
          ) : null}
        </View>
        <Badge label={meta.label} tone={meta.tone} solid={meta.solid} />
      </Row>
    </Card>
  );
});

/** The inside of the sheet, keyed by campaign so its filters start fresh for each campaign */
function MessagesBody({ campaignId }: { campaignId: string }) {
  const { c } = useTheme();
  const [status, setStatus] = useState<"all" | SmsStatus>("all");
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounced(searchInput.trim(), 300);
  const [page, setPage] = useState(1);
  const [live, setLive] = useState(false);
  const [menuFor, setMenuFor] = useState<MessageRow | null>(null);

  // A new search starts again on page 1. The page is reset while this render runs (React renders again at once,
  // before any effect), so the request for the new search already asks for page 1; an effect would reset it only
  // after the old page had been requested for the new search.
  const [pageSearch, setPageSearch] = useState(search);
  if (pageSearch !== search) {
    setPageSearch(search);
    setPage(1);
  }

  const { data, loading, error, refreshing, refresh, reload, retry } = useFetch<CampaignDetailReply>(
    `/api/admin/sms/campaigns/${campaignId}`,
    { status, search, page, limit: PAGE_SIZE },
    { onData: (reply) => setLive(reply.data.campaign.state === "queued" || reply.data.campaign.state === "sending") }
  );
  // While messages are still going out the list refreshes itself, like the website's
  usePoll(reload, live ? 4000 : undefined);

  const campaign = data?.data.campaign ?? null;
  const messages = data?.data.messages ?? [];
  const totalPages = data?.pagination.totalPages ?? 1;

  const header = (
    <View style={{ gap: 12, paddingBottom: 4 }}>
      {campaign ? (
        <Card padding={12} style={{ gap: 10 }}>
          <Row gap={8} wrap>
            <Badge label={STATE_META[campaign.state].label} tone={STATE_META[campaign.state].tone} />
            <T variant="caption" color="faint">
              {formatDateTime(campaign.createdAt)} · {campaign.encoding}
            </T>
          </Row>
          <T variant="small" selectable>
            {campaign.message}
          </T>
          <StatusBar counts={campaign.counts} total={campaign.total} />
        </Card>
      ) : null}
      <SearchBar value={searchInput} onChangeText={setSearchInput} placeholder="Find name or number" />
      {campaign ? (
        <FilterRow style={{ marginHorizontal: -14 }}>
          {FILTERS.map((f) => {
            const count = f === "all" ? campaign.total : campaign.counts[f];
            if (f !== "all" && count === 0) return null;
            return (
              <Chip
                key={f}
                label={f === "all" ? "All" : STATUS_META[f].label}
                count={count}
                selected={status === f}
                onPress={() => {
                  setStatus(f);
                  setPage(1);
                }}
              />
            );
          })}
        </FilterRow>
      ) : null}
      {live ? (
        <T variant="caption" color="faint">
          This list refreshes automatically while messages are going out.
        </T>
      ) : null}
    </View>
  );

  if (loading && !data) {
    return (
      <View style={{ padding: 14 }}>
        <SkeletonList count={5} />
      </View>
    );
  }
  if (error && !data) return <ErrorState message={error} onRetry={retry} />;

  // useFetch keeps the last good reply when a filter, search or page change fails, so on an error
  // the rows are hidden: they belong to another filter than the chip now selected
  let empty: React.ReactElement;
  if (loading) empty = <SkeletonList count={4} />;
  else if (error) empty = <ErrorState title="Could not load these messages" message={error} onRetry={retry} compact />;
  else
    empty = (
      <T color="muted" center style={{ padding: 24 }}>
        No messages match.
      </T>
    );

  return (
    <>
      <FlatList
        data={loading || error ? [] : messages}
        keyExtractor={(m) => m._id}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 14, gap: 8 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={error && !loading ? undefined : <Pagination page={page} totalPages={totalPages} total={data?.pagination.total} onChange={setPage} style={{ marginTop: 8 }} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
        renderItem={({ item }) => <MessageItem message={item} onOpen={setMenuFor} />}
      />
      <ActionMenu
        visible={!!menuFor}
        onClose={() => setMenuFor(null)}
        title={menuFor?.recipientName || menuFor?.to}
        subtitle={menuFor ? `${menuFor.to} · ${menuFor.segments} SMS part${menuFor.segments === 1 ? "" : "s"}${menuFor.attempts > 1 ? ` · ${menuFor.attempts} attempts` : ""}` : undefined}
        actions={
          menuFor
            ? [
                { key: "call", label: "Call", icon: "phone", onPress: () => void callPhone(menuFor.to) },
                { key: "whatsapp", label: "WhatsApp", icon: "message-circle", onPress: () => void openWhatsApp(whatsAppNumber(menuFor.to)) },
                { key: "copy", label: "Copy number", icon: "copy", onPress: () => void copyText(menuFor.to, "Number copied") },
                { key: "copy-text", label: "Copy the SMS text", icon: "file-text", description: menuFor.body, onPress: () => void copyText(menuFor.body, "SMS text copied") },
              ]
            : []
        }
      />
    </>
  );
}

/** "Show recipients" of one campaign: every message with its status, filterable and searchable */
export function CampaignMessagesSheet({ campaignId, onClose }: { campaignId: string | null; onClose: () => void }) {
  return (
    <Sheet visible={!!campaignId} onClose={onClose} title="Recipients" scroll={false} full>
      {campaignId ? <MessagesBody key={campaignId} campaignId={campaignId} /> : null}
    </Sheet>
  );
}
