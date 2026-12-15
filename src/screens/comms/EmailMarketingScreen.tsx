import React, { useCallback, useState } from "react";
import { View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { usePermissions } from "@/auth/PermissionContext";
import { timeAgo } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { Badge, Banner, Button, Card, Col, GradientCard, Row, Screen, SkeletonTiles, StatTile, T, Tabs, TileGrid, toast } from "@/ui";

import { ComposeTab, draftFromTemplate, type ComposeDraft } from "@/screens/comms/marketing/ComposeTab";
import { ContactsTab } from "@/screens/comms/marketing/ContactsTab";
import { RepliesTab, SentHistoryTab } from "@/screens/comms/marketing/ListTabs";
import { MARKETING_TEMPLATES } from "@/screens/comms/marketing/templates";
import { ThreadSheet } from "@/screens/comms/marketing/ThreadSheet";
import type { ComposeRecipient, MarketingContact, OverviewData } from "@/screens/comms/marketing/types";

type TabId = "compose" | "sent" | "replies" | "contacts" | "templates";

/** Email Marketing & B2B Outreach (website /email-markating): personalized outreach from the business mailbox, sent history, IMAP replies, contacts and templates */
export default function EmailMarketingScreen() {
  const { can } = usePermissions();
  const canCreate = can("email-marketing", "create");
  const canUpdate = can("email-marketing", "update");
  const canDelete = can("email-marketing", "delete");

  const [tab, setTab] = useState<TabId>(canCreate ? "compose" : "sent");
  const [verify, setVerify] = useState(false);
  const overview = useFetch<OverviewData>("/api/admin/email-marketing/overview", verify ? { verify: 1 } : undefined);
  const contactsFetch = useFetch<{ success: boolean; contacts?: MarketingContact[] }>("/api/admin/email-marketing/contacts", { limit: 200 });
  const [refreshKey, setRefreshKey] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [threadId, setThreadId] = useState<string | null>(null);

  const [recipients, setRecipients] = useState<ComposeRecipient[]>([]);
  const [draft, setDraft] = useState<ComposeDraft>(() => draftFromTemplate(MARKETING_TEMPLATES[0]));

  const o = overview.data;
  const stats = o?.stats;
  const fromEmail = o?.mailbox?.user || "info@fajracademy.io";
  const senderName = o?.actor?.fullName || "Fajr Academy Team";
  const contacts = contactsFetch.data?.contacts ?? [];

  const { reload: reloadOverview } = overview;
  const { reload: reloadContacts } = contactsFetch;
  const refreshAll = useCallback(() => {
    setRefreshKey((k) => k + 1);
    void reloadOverview();
    void reloadContacts();
  }, [reloadOverview, reloadContacts]);

  const sync = async () => {
    setSyncing(true);
    try {
      const data = await api.post<{ success: boolean; message?: string }>("/api/admin/email-marketing/sync", { maxMessages: 60, lookbackDays: 60 }, { timeoutMs: 120_000 });
      if (!data.success) throw new Error(data.message || "Failed to sync replies from the inbox.");
      toast.success(data.message || "Inbox synced.");
      refreshAll();
    } catch (e) {
      toast.error(errorMessage(e, "Network error while syncing inbox."));
    } finally {
      setSyncing(false);
    }
  };

  const tabs: { value: TabId; label: string; icon: "send" | "clock" | "inbox" | "users" | "file-text"; count?: number }[] = [
    ...(canCreate ? [{ value: "compose" as TabId, label: "Compose", icon: "send" as const }] : []),
    { value: "sent", label: "Sent", icon: "clock", count: stats?.totalSent || undefined },
    { value: "replies", label: "Replies", icon: "inbox", count: stats?.unreadReplies || undefined },
    { value: "contacts", label: "Contacts", icon: "users", count: stats?.totalContacts || undefined },
    { value: "templates", label: "Templates", icon: "file-text" },
  ];

  const smtpLabel = o?.mailbox?.smtpVerified === true ? "SMTP Connected" : o?.mailbox?.smtpVerified === false ? "SMTP Error" : "Test Mailbox";

  return (
    <Screen
      onRefresh={async () => {
        refreshAll();
      }}
      refreshing={overview.refreshing}
      header={<Tabs<TabId> value={tab} onChange={setTab} options={tabs} />}
    >
      <GradientCard gradient="navy">
        <Col gap={6}>
          <Badge label={`Mailbox: ${fromEmail}`} tone="neutral" icon="mail" style={{ alignSelf: "flex-start" }} />
          <T variant="title" color="onDark">
            Email Marketing & B2B Outreach
          </T>
          <T variant="small" color="onDarkMuted">
            Send personalized business emails to companies, founders and partners, and read & reply to their responses here.
          </T>
          <Row gap={8} style={{ marginTop: 6 }}>
            <Button
              title={smtpLabel}
              icon={o?.mailbox?.smtpVerified === true ? "shield" : "wifi"}
              size="sm"
              variant="secondary"
              onPress={() => {
                if (verify) void overview.reload();
                else setVerify(true);
              }}
              style={{ flex: 1 }}
            />
            <Button title={syncing ? "Syncing…" : "Sync Replies"} icon="refresh-cw" size="sm" variant="success" loading={syncing} onPress={() => void sync()} style={{ flex: 1 }} />
          </Row>
        </Col>
      </GradientCard>
      {o?.mailbox?.smtpError ? <Banner tone="danger" title="SMTP check" message={o.mailbox.smtpError} /> : null}
      {overview.error && !o ? <Banner tone="danger" message={overview.error} /> : null}

      {overview.loading && !o ? (
        <SkeletonTiles count={4} />
      ) : (
        <TileGrid>
          <StatTile label="Emails Sent" value={stats?.totalSent ?? 0} sub={stats?.totalFailed ? `${stats.totalFailed} failed` : "100% clean delivery"} icon="send" gradient="blue" />
          <StatTile label="Replies" value={stats?.matchedReplies ?? 0} sub={`${stats?.totalInbound ?? 0} inbox msgs`} icon="inbox" gradient="emerald" />
          <StatTile label="Unread Replies" value={stats?.unreadReplies ?? 0} sub={`Synced ${stats?.lastSyncedAt ? timeAgo(stats.lastSyncedAt) : "never"}`} icon="bell" gradient="amber" onPress={() => setTab("replies")} />
          <StatTile label="Reply Rate" value={`${stats?.replyRate ?? 0}%`} sub={`${stats?.repliedThreadsCount ?? 0} of ${stats?.totalOutboundThreads ?? 0} threads`} icon="trending-up" gradient="violet" />
        </TileGrid>
      )}

      <View style={{ display: tab === "compose" && canCreate ? "flex" : "none" }}>
        {canCreate ? (
          <ComposeTab
            fromEmail={fromEmail}
            defaultSenderName={senderName}
            contacts={contacts}
            recipients={recipients}
            setRecipients={setRecipients}
            draft={draft}
            setDraft={setDraft}
            onSent={() => {
              refreshAll();
            }}
          />
        ) : null}
      </View>

      {tab === "sent" ? <SentHistoryTab campaigns={o?.campaigns ?? []} refreshKey={refreshKey} onOpenThread={setThreadId} /> : null}
      {tab === "replies" ? <RepliesTab refreshKey={refreshKey} syncing={syncing} onSync={() => void sync()} onOpenThread={setThreadId} /> : null}
      {tab === "contacts" ? (
        <ContactsTab
          contacts={contacts}
          loading={contactsFetch.loading}
          canCreate={canCreate}
          canUpdate={canUpdate}
          canDelete={canDelete}
          onRefresh={refreshAll}
          onEmailSelected={(picked) => {
            setRecipients((prev) => {
              const seen = new Set(prev.map((r) => r.email));
              return [...prev, ...picked.filter((p) => !seen.has(p.email))];
            });
            setTab("compose");
          }}
        />
      ) : null}
      {tab === "templates" ? (
        <Col gap={12}>
          {MARKETING_TEMPLATES.map((tpl) => (
            <Card key={tpl.key}>
              <Row gap={8} justify="space-between">
                <Badge label={tpl.badge} tone="info" />
                <T variant="caption" color="faint" numberOfLines={1} style={{ flex: 1, textAlign: "right" }}>
                  {tpl.audience}
                </T>
              </Row>
              <T variant="bodyStrong" style={{ marginTop: 8 }}>
                {tpl.name}
              </T>
              <T variant="small" color="muted">
                {tpl.description}
              </T>
              <T variant="caption" color="faint" style={{ marginTop: 6 }} numberOfLines={1}>
                Subject: {tpl.subject}
              </T>
              <T variant="caption" color="muted" numberOfLines={3}>
                {tpl.body.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&")}
              </T>
              {canCreate ? (
                <Button
                  title="Use This Template"
                  icon="zap"
                  size="sm"
                  variant="navy"
                  style={{ marginTop: 10 }}
                  onPress={() => {
                    setDraft((d) => draftFromTemplate(tpl, d));
                    setTab("compose");
                  }}
                  block
                />
              ) : null}
            </Card>
          ))}
        </Col>
      ) : null}

      <ThreadSheet threadId={threadId} fromEmail={fromEmail} senderName={senderName} canReply={canCreate} onClose={() => setThreadId(null)} onChanged={refreshAll} />
    </Screen>
  );
}
