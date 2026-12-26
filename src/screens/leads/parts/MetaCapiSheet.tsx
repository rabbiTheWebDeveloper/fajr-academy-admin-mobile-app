import React, { useState } from "react";
import { View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { formatDateTime, formatNumber } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { EmqScorecard, MetaLogBadge, type EmqSummary, type MetaConfig, type MetaLog } from "@/screens/shared/MetaEmq";
import { Badge, Banner, Button, ButtonRow, Card, EmptyState, ErrorState, Row, Sheet, SkeletonList, SkeletonTiles, StatTile, T, TileGrid } from "@/ui";

interface DatasetQuality {
  ok: boolean;
  datasetId: string;
  web?: Record<string, unknown>[];
  error?: string;
}

interface MetaCapiReply {
  success: boolean;
  config?: MetaConfig;
  stats?: { totalLeadsSent: number; totalConversionsSent: number; todayLeadsSent: number; totalFailed: number };
  emqSummary?: EmqSummary;
  logs?: MetaLog[];
  datasetQuality?: DatasetQuality | null;
}

/** The website's "Meta CAPI" panel (lead/_components/MetaCapiPanel.tsx): the Lead events the server sent to Meta */
export function MetaCapiSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { data, loading, error, reload, retry } = useFetch<MetaCapiReply>("/api/leads/meta-capi", undefined, { enabled: visible, refetchOnFocus: false });
  const [quality, setQuality] = useState<DatasetQuality | null>(null);
  const [checking, setChecking] = useState(false);

  const checkQuality = async () => {
    setChecking(true);
    try {
      const reply = await api.get<MetaCapiReply>("/api/leads/meta-capi", { quality: "1" }, { timeoutMs: 60000 });
      setQuality(reply.datasetQuality ?? null);
    } catch (e) {
      setQuality({ ok: false, datasetId: data?.config?.pixelId ?? "", error: errorMessage(e, "Unable to fetch Dataset Quality metrics.") });
    } finally {
      setChecking(false);
    }
  };

  const cfg = data?.config;
  const stats = data?.stats;
  const logs = data?.logs ?? [];

  return (
    <Sheet visible={visible} onClose={onClose} full title="Meta Pixel & Conversions API" subtitle="Server-side lead tracking">
      {loading && !data ? (
        <>
          <SkeletonTiles count={4} />
          <SkeletonList count={3} />
        </>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={retry} />
      ) : (
        <>
          {error ? <Banner tone="danger" message={error} /> : null}
          <Row wrap gap={6}>
            <Badge label={`Server CAPI: ${cfg?.configured ? "Connected" : "Not Configured"}`} tone={cfg?.configured ? "success" : "warning"} icon="server" />
            {cfg?.pixelId ? <Badge label={`Pixel ${cfg.pixelId}`} tone="neutral" /> : null}
            {cfg?.websiteUrl ? <Badge label={cfg.websiteUrl.replace(/^https?:\/\/|\/$/g, "")} tone="neutral" icon="globe" /> : null}
          </Row>
          <ButtonRow>
            <Button title="Refresh" icon="refresh-cw" size="sm" variant="outline" loading={loading} onPress={() => void reload()} />
            <Button title="Dataset Quality API" icon="bar-chart-2" size="sm" variant="secondary" loading={checking} onPress={() => void checkQuality()} />
          </ButtonRow>

          <TileGrid>
            <StatTile label="Server Leads Sent" value={formatNumber(stats?.totalLeadsSent ?? 0)} sub={`+${stats?.todayLeadsSent ?? 0} today`} icon="send" gradient="blue" />
            <StatTile label="Admissions Sent" value={formatNumber(stats?.totalConversionsSent ?? 0)} sub="CompleteRegistration" icon="check-circle" gradient="emerald" />
            <StatTile label="Failed Events" value={formatNumber(stats?.totalFailed ?? 0)} icon="alert-circle" gradient="rose" />
          </TileGrid>

          {data?.emqSummary ? <EmqScorecard title="Live EMQ Parameter Coverage" eventName="Lead" summary={data.emqSummary} /> : null}

          {quality ? (
            <Card padding={14} style={{ gap: 8 }}>
              <T variant="bodyStrong">Meta Dataset Quality API Diagnostics</T>
              <T variant="caption" color="faint">
                dataset_id: {quality.datasetId || "—"}
              </T>
              {!quality.ok ? (
                <T variant="small" color="danger">
                  {quality.error || "Unable to fetch Dataset Quality metrics."}
                </T>
              ) : quality.web?.length ? (
                quality.web.map((event, index) => (
                  <View key={index} style={{ gap: 4 }}>
                    <T variant="smallStrong">Event: {String(event.event_name || "Unknown")}</T>
                    <T variant="mono" color="muted" selectable>
                      {JSON.stringify(event, null, 2)}
                    </T>
                  </View>
                ))
              ) : (
                <T variant="small" color="muted">
                  Connected to Meta Dataset Quality API. No web quality scores reported yet (Meta populates Event Match Quality after sufficient live traffic).
                </T>
              )}
            </Card>
          ) : null}

          <T variant="title">Recent Server-Side Events ({logs.length})</T>
          {logs.length === 0 ? (
            <EmptyState compact icon="radio" title="No events logged yet" message="Add a new lead to trigger tracking automatically." />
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
                  {[log.eventName, log.leadPhone].filter(Boolean).join(" · ")}
                </T>
                <T variant="caption" color="faint" selectable numberOfLines={1}>
                  Event ID: {log.eventId}
                </T>
                <T variant="caption" color="faint">
                  {formatDateTime(log.createdAt)}
                  {log.triggeredBy ? ` · ${log.triggeredBy}` : ""}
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
