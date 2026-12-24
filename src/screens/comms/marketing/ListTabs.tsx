import React, { useEffect, useMemo, useState } from "react";
import { View } from "react-native";

import { useAuth } from "@/auth/AuthContext";
import { timeAgo, formatDateTime } from "@/lib/format";
import { useDebounced, useFetch } from "@/lib/hooks";
import { Badge, Button, Card, Col, EmptyState, ErrorState, Pagination, Row, SearchBar, Segmented, Select, SkeletonList, T } from "@/ui";

import { CATEGORY_META, CATEGORY_OPTIONS, STATUS_TONE, type InboxThreadItem, type SentMessageItem } from "@/screens/comms/marketing/types";

/** Sent History: every outreach email with its status, reply count and filters */
export function SentHistoryTab({ campaigns, refreshKey, onOpenThread }: { campaigns: string[]; refreshKey: number; onOpenThread: (threadId: string) => void }) {
  const [query, setQuery] = useState("");
  const search = useDebounced(query.trim(), 350);
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const [campaign, setCampaign] = useState("all");
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [search, status, category, campaign]);

  const params = useMemo(() => {
    const p: Record<string, string> = { view: "sent", page: String(page), limit: "20", _k: String(refreshKey) };
    if (search) p.search = search;
    if (status !== "all") p.status = status;
    if (category !== "all") p.category = category;
    if (campaign !== "all") p.campaign = campaign;
    return p;
  }, [page, search, status, category, campaign, refreshKey]);

  const { data, loading, error, retry } = useFetch<{ success: boolean; message?: string; items?: SentMessageItem[]; pagination?: { totalPages: number; total: number } }>("/api/admin/email-marketing/messages", params);
  const items = data?.items ?? [];

  return (
    <Col gap={12}>
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search recipient, company or subject" />
      <Row gap={10} align="flex-start">
        <View style={{ flex: 1 }}>
          <Select<string> compact value={status} onChange={setStatus} options={[{ value: "all", label: "All status" }, { value: "sent", label: "Sent" }, { value: "failed", label: "Failed" }]} />
        </View>
        <View style={{ flex: 1 }}>
          <Select<string> compact value={category} onChange={setCategory} options={[{ value: "all", label: "All categories" }, ...CATEGORY_OPTIONS]} />
        </View>
      </Row>
      {campaigns.length ? <Select<string> compact value={campaign} onChange={setCampaign} options={[{ value: "all", label: "All campaigns" }, ...campaigns.map((cName) => ({ value: cName, label: cName }))]} /> : null}

      {loading && !data ? (
        <SkeletonList />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={retry} compact />
      ) : items.length === 0 ? (
        <EmptyState icon="send" title="No emails sent yet" message="Emails you send from Compose appear here with their delivery status." compact />
      ) : (
        <Col gap={10}>
          {items.map((m) => (
            <Card key={m._id} padding={14} onPress={() => onOpenThread(m.threadId)}>
              <Row gap={8} justify="space-between">
                <T variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                  {m.recipientName || m.recipientEmail}
                </T>
                <Badge label={m.status === "failed" ? "Failed" : "Sent"} tone={STATUS_TONE[m.status] ?? "neutral"} />
              </Row>
              <T variant="caption" color="faint" numberOfLines={1}>
                {m.recipientEmail}
                {m.companyName ? ` · ${m.companyName}` : ""}
              </T>
              <T variant="smallStrong" numberOfLines={1} style={{ marginTop: 4 }}>
                {m.subject}
              </T>
              <T variant="small" color="muted" numberOfLines={2}>
                {m.snippet}
              </T>
              <Row gap={6} wrap style={{ marginTop: 6 }}>
                <Badge label={CATEGORY_META[m.recipientCategory]?.label ?? "Other"} tone={CATEGORY_META[m.recipientCategory]?.tone ?? "neutral"} />
                {m.campaignName ? <Badge label={m.campaignName} tone="primary" icon="flag" /> : null}
                {m.replyCount > 0 ? <Badge label={`${m.replyCount} repl${m.replyCount === 1 ? "y" : "ies"}`} tone="success" icon="corner-up-left" /> : null}
                {m.unreadReplies > 0 ? <Badge label={`${m.unreadReplies} unread`} tone="warning" solid /> : null}
              </Row>
              <T variant="caption" color="faint" style={{ marginTop: 4 }}>
                Sent {formatDateTime(m.sentAt)} · by {m.sentBy || "—"}
              </T>
              {m.error ? (
                <T variant="caption" color="danger" numberOfLines={2}>
                  {m.error}
                </T>
              ) : null}
            </Card>
          ))}
          <Pagination page={page} totalPages={data?.pagination?.totalPages ?? 1} total={data?.pagination?.total} onChange={setPage} />
        </Col>
      )}
    </Col>
  );
}

/** Replies & Inbox: conversations pulled from the mailbox over IMAP; tap one to read and reply */
export function RepliesTab({ refreshKey, syncing, onSync, onOpenThread }: { refreshKey: number; syncing: boolean; onSync: () => void; onOpenThread: (threadId: string) => void }) {
  // The whole mailbox is for super admins only: the server answers any other role with the outreach replies
  const canSeeAllInbox = useAuth().user?.role === "super-admin";
  const [scope, setScope] = useState<"replies" | "all_inbox">("replies");
  const [query, setQuery] = useState("");
  const search = useDebounced(query.trim(), 350);
  const params = useMemo(() => {
    const p: Record<string, string> = { view: scope, limit: "50", _k: String(refreshKey) };
    if (search) p.search = search;
    return p;
  }, [scope, search, refreshKey]);
  const { data, loading, error, retry } = useFetch<{ success: boolean; threads?: InboxThreadItem[] }>("/api/admin/email-marketing/messages", params);
  const threads = data?.threads ?? [];

  return (
    <Col gap={12}>
      {canSeeAllInbox ? (
        <Segmented<"replies" | "all_inbox">
          value={scope}
          onChange={setScope}
          options={[
            { value: "replies", label: "Outreach Replies", icon: "corner-up-left" },
            { value: "all_inbox", label: "All Inbox", icon: "inbox" },
          ]}
        />
      ) : null}
      <Row gap={8}>
        <SearchBar value={query} onChangeText={setQuery} placeholder="Search conversations" style={{ flex: 1 }} />
        <Button title={syncing ? "Syncing…" : "Sync"} icon="refresh-cw" size="sm" variant="success" loading={syncing} onPress={onSync} />
      </Row>
      {loading && !data ? (
        <SkeletonList />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={retry} compact />
      ) : threads.length === 0 ? (
        <EmptyState icon="inbox" title="No replies yet" message="Tap Sync to fetch new replies directly from the mailbox." compact />
      ) : (
        <Col gap={10}>
          {threads.map((th) => (
            <Card key={th.threadId} padding={14} onPress={() => onOpenThread(th.threadId)} tone={th.unreadCount > 0 ? "success" : undefined}>
              <Row gap={8} justify="space-between">
                <T variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                  {th.recipientName || th.recipientEmail}
                </T>
                <T variant="caption" color="faint">
                  {timeAgo(th.lastMessageAt)}
                </T>
              </Row>
              <T variant="caption" color="faint" numberOfLines={1}>
                {th.recipientEmail}
                {th.companyName ? ` · ${th.companyName}` : ""}
              </T>
              <T variant="smallStrong" numberOfLines={1} style={{ marginTop: 4 }}>
                {th.subject}
              </T>
              <T variant="small" color="muted" numberOfLines={2}>
                {th.latestSnippet}
              </T>
              <Row gap={6} wrap style={{ marginTop: 6 }}>
                {th.unreadCount > 0 ? <Badge label={`${th.unreadCount} new`} tone="success" solid /> : null}
                <Badge label={`${th.inboundCount} received`} tone="info" />
                {th.matchedOutreach ? <Badge label="Outreach reply" tone="primary" icon="link" /> : null}
                {th.campaignName ? <Badge label={th.campaignName} tone="neutral" icon="flag" /> : null}
              </Row>
            </Card>
          ))}
        </Col>
      )}
    </Col>
  );
}
