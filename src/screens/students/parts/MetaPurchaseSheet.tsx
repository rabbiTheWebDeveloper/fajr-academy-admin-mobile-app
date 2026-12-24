import React, { useState } from "react";

import { api, errorMessage } from "@/api/client";
import { formatDateTime, formatMoney, formatNumber } from "@/lib/format";
import { useDebounced, useFetch } from "@/lib/hooks";
import { EmqScorecard, MetaLogBadge, type EmqSummary, type MetaConfig, type MetaLog } from "@/screens/shared/MetaEmq";
import type { Tone } from "@/theme/palette";
import { Badge, Banner, Button, Card, Chip, EmptyState, ErrorState, FilterRow, Row, SearchBar, Segmented, Sheet, SkeletonList, SkeletonTiles, StatTile, T, TileGrid, confirmAsync } from "@/ui";

/** One student with the lead their phone number came from (GET /api/students/meta-purchase) */
interface AttributionRow {
  studentObjectId: string;
  studentId: string;
  fullName: string;
  phone: string;
  whatsappNumber: string;
  purchaseValue: number;
  leadSource: string;
  leadNumber: string;
  leadCreatedAt: string | null;
  metaPurchaseSent: boolean;
}

interface PurchaseReply {
  success: boolean;
  config?: MetaConfig;
  stats?: {
    totalPurchasedStudents: number;
    serverPurchasesSent: number;
    todayPurchasesSent: number;
    failedPurchases: number;
    matchedLeadTotal: number;
    unsyncedCount: number;
    sourceBreakdown?: Record<string, number>;
  };
  emqSummary?: EmqSummary;
  attributions?: AttributionRow[];
  logs?: MetaLog[];
}

const SOURCES: { id: string; label: string; badge: string; tone: Tone }[] = [
  { id: "facebook", label: "Facebook", badge: "Facebook Lead", tone: "primary" },
  { id: "whatsapp", label: "WhatsApp", badge: "WhatsApp Lead", tone: "success" },
  { id: "website", label: "Website", badge: "Website Lead", tone: "violet" },
  { id: "other", label: "Other Lead", badge: "Other Lead", tone: "warning" },
  { id: "direct", label: "Direct / No Lead", badge: "Direct / No Lead", tone: "neutral" },
];
const DIRECT = SOURCES[SOURCES.length - 1];

const BATCH = 25;

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Only roles that may add students can send events (the server checks the same) */
  canSend: boolean;
  /** An event was sent: the student list's "Purchase" badges changed */
  onSynced: () => void;
}

/**
 * The website's "Purchase CAPI" window (students/_components/MetaPurchaseCapiModal.tsx): every enrolled student counts
 * as a Purchase for Meta, matched to the lead they came from by phone number.
 */
export function MetaPurchaseSheet({ visible, onClose, canSend, onSynced }: Props) {
  const [tab, setTab] = useState<"attribution" | "logs">("attribution");
  const [source, setSource] = useState("all");
  const [query, setQuery] = useState("");
  const search = useDebounced(query.trim(), 350);
  const { data, loading, error, reload, retry } = useFetch<PurchaseReply>("/api/students/meta-purchase", { source: source === "all" ? "" : source, search }, { enabled: visible, refetchOnFocus: false });
  // The student whose event is being sent, or "batch"
  const [sending, setSending] = useState("");
  const [result, setResult] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const send = async (key: string, body: Record<string, unknown>, failText: string) => {
    setSending(key);
    setResult(null);
    try {
      const reply = await api.post<{ success: boolean; message?: string }>("/api/students/meta-purchase", body, { timeoutMs: 120000 });
      setResult({ tone: reply.success ? "success" : "danger", text: reply.message || (reply.success ? "Sent." : failText) });
      if (reply.success) {
        void reload();
        onSynced();
      }
    } catch (e) {
      setResult({ tone: "danger", text: errorMessage(e, failText) });
    } finally {
      setSending("");
    }
  };

  const stats = data?.stats;
  const by = stats?.sourceBreakdown ?? {};
  const unsynced = stats?.unsyncedCount ?? 0;
  const rows = data?.attributions ?? [];
  const logs = data?.logs ?? [];

  const sendBatch = async () => {
    const ok = await confirmAsync({ title: "Send Purchase events?", message: `This sends a Purchase event to Meta for up to ${BATCH} students who have none yet, newest first. It cannot be undone.`, confirmText: "Send" });
    if (ok) await send("batch", { action: "sync_batch", limit: BATCH }, "Batch sync failed.");
  };

  return (
    <Sheet visible={visible} onClose={onClose} full title="Purchase CAPI & Lead Attribution" subtitle="Every enrolled student counts as a server-side Purchase">
      {loading && !data ? (
        <>
          <SkeletonTiles count={4} />
          <SkeletonList count={3} />
        </>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={retry} />
      ) : (
        <>
          {result ? <Banner tone={result.tone} message={result.text} onClose={() => setResult(null)} /> : null}
          {error ? <Banner tone="danger" message={error} /> : null}
          <Row wrap gap={6}>
            <Badge label={`Server CAPI: ${data?.config?.configured ? "Connected" : "Not Configured"}`} tone={data?.config?.configured ? "success" : "warning"} icon="server" />
            {data?.config?.pixelId ? <Badge label={`Pixel ${data.config.pixelId}`} tone="neutral" /> : null}
          </Row>

          <TileGrid>
            <StatTile label="Purchased Students" value={formatNumber(stats?.totalPurchasedStudents ?? 0)} sub="All students in list" icon="users" gradient="navy" />
            <StatTile label="Server Purchases Sent" value={formatNumber(stats?.serverPurchasesSent ?? 0)} sub={`+${stats?.todayPurchasesSent ?? 0} today`} icon="send" gradient="blue" />
            <StatTile label="Matched to a Lead" value={formatNumber(stats?.matchedLeadTotal ?? 0)} sub={`FB ${by.facebook ?? 0} · WA ${by.whatsapp ?? 0} · Web ${by.website ?? 0}`} icon="link-2" gradient="emerald" />
            <StatTile label="Pending CAPI Sync" value={formatNumber(unsynced)} sub={stats?.failedPurchases ? `${stats.failedPurchases} failed` : "Ready to sync"} icon="upload-cloud" gradient="amber" />
          </TileGrid>
          {canSend ? <Button title={`Sync Unsynced Students (up to ${BATCH})`} icon="upload-cloud" block loading={sending === "batch"} disabled={!!sending || unsynced === 0} onPress={() => void sendBatch()} /> : null}

          {data?.emqSummary ? <EmqScorecard title="Purchase EMQ Parameter Coverage" eventName="Purchase" summary={data.emqSummary} /> : null}

          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: "attribution", label: "Attribution", icon: "link-2", count: rows.length },
              { value: "logs", label: "Purchase Logs", icon: "server", count: logs.length },
            ]}
          />

          {tab === "attribution" ? (
            <>
              <FilterRow>
                <Chip label="All" count={stats?.totalPurchasedStudents ?? 0} selected={source === "all"} onPress={() => setSource("all")} />
                {SOURCES.map((s) => (
                  <Chip key={s.id} label={s.label} count={by[s.id] ?? 0} selected={source === s.id} onPress={() => setSource(s.id)} />
                ))}
              </FilterRow>
              <SearchBar value={query} onChangeText={setQuery} placeholder="Search student or lead phone..." />
              {loading ? (
                <SkeletonList count={3} />
              ) : rows.length === 0 ? (
                <EmptyState compact icon="users" title="No students match this filter." />
              ) : (
                rows.map((row) => {
                  const style = SOURCES.find((s) => s.id === row.leadSource) ?? DIRECT;
                  return (
                    <Card key={row.studentObjectId} padding={12} style={{ gap: 6 }}>
                      <Row gap={8} justify="space-between">
                        <T variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                          {row.fullName || "—"}
                        </T>
                        <T variant="bodyStrong">{formatMoney(row.purchaseValue)}</T>
                      </Row>
                      <T variant="small" color="muted">
                        {[row.studentId, row.phone || row.whatsappNumber || "No phone"].filter(Boolean).join(" · ")}
                      </T>
                      <Row wrap gap={6}>
                        <Badge label={row.leadNumber ? `${style.badge}: ${row.leadNumber}` : style.badge} tone={style.tone} icon="link-2" />
                        {row.metaPurchaseSent ? <Badge label="Purchase Sent" tone="success" icon="check-circle" /> : null}
                      </Row>
                      {row.leadCreatedAt ? (
                        <T variant="caption" color="faint">
                          Lead captured: {formatDateTime(row.leadCreatedAt)}
                        </T>
                      ) : null}
                      {!row.metaPurchaseSent && canSend ? (
                        <Button
                          title="Send Purchase"
                          icon="send"
                          size="sm"
                          variant="outline"
                          loading={sending === row.studentObjectId}
                          disabled={!!sending && sending !== row.studentObjectId}
                          onPress={() => void send(row.studentObjectId, { action: "sync_student", studentId: row.studentObjectId }, "Failed to sync student Purchase.")}
                        />
                      ) : null}
                    </Card>
                  );
                })
              )}
            </>
          ) : logs.length === 0 ? (
            <EmptyState compact icon="server" title="No Purchase CAPI events logged yet." />
          ) : (
            logs.map((log) => (
              <Card key={log._id} padding={12} style={{ gap: 5 }}>
                <Row gap={8} justify="space-between">
                  <T variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                    {log.leadName || "—"}
                  </T>
                  <MetaLogBadge log={log} />
                </Row>
                <T variant="small" color="muted">
                  {[log.leadPhone, log.leadSource || "direct", `${formatMoney(log.value ?? 0)} ${log.currency ?? ""}`.trim()].filter(Boolean).join(" · ")}
                </T>
                <T variant="caption" color="faint">
                  {formatDateTime(log.createdAt)}
                </T>
                {log.status === "failed" && log.error ? (
                  <T variant="caption" color="danger">
                    {log.error}
                  </T>
                ) : null}
              </Card>
            ))
          )}
        </>
      )}
    </Sheet>
  );
}
