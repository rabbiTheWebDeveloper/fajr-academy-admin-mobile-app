import React, { useMemo, useState } from "react";
import { View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { formatNumber, titleCase } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { HourBars, ShareRow, peakHourOf, type HourDatum } from "@/screens/system/charts";
import { formatClockSeconds, formatUptime, percentOf, shortAgo } from "@/screens/system/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import type { Tone } from "@/theme/palette";
import { Badge, Button, ButtonRow, Card, Divider, EmptyState, ErrorState, IconChip, KeyValue, ProgressBar, Row, Screen, SectionHeader, SkeletonList, SkeletonTiles, StatTile, T, TileGrid, toast, type IconName } from "@/ui";

/** The reply of GET /api/admin/system-health (src/app/api/admin/system-health/route.js) */
interface HealthData {
  dbStatus: "connected" | "disconnected" | "connecting" | "error";
  dbLatencyMs: number | null;
  uptime: number;
  memory: { heapUsed: string; heapTotal: string; rss: string; external: string };
  nodeVersion: string;
  platform: string;
  arch: string;
  env: string;
  requests: {
    inMemory: { total: number; success: number; redirect: number; clientErr: number; serverErr: number; byMethod: Record<string, number>; sessionStartedAt: number; lastResetAt: number };
    db: { total: number; todayTotal: number; successCount: number; failureCount: number; warningCount: number; byMethod: Record<string, number>; byHour: HourDatum[] };
  };
  recentErrors: { _id: string; action: string; resource: string; description: string; severity: string; status: string; actor?: { name?: string; role?: string }; createdAt: string }[];
}

interface HealthReply {
  success?: boolean;
  data?: HealthData;
  message?: string;
}

const DB_STATUS: Record<HealthData["dbStatus"], { label: string; tone: Tone; icon: IconName }> = {
  connected: { label: "Connected", tone: "success", icon: "wifi" },
  disconnected: { label: "Disconnected", tone: "danger", icon: "wifi-off" },
  connecting: { label: "Connecting…", tone: "warning", icon: "loader" },
  error: { label: "Error", tone: "danger", icon: "x-circle" },
};

const SEVERITY_TONE: Record<string, Tone> = { info: "info", warning: "warning", critical: "danger" };

/** The website's /system-health page: server and database status, request counts and recent warnings */
export default function SystemHealthScreen() {
  const { c } = useTheme();
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [resetting, setResetting] = useState(false);
  // The website reloads every 30 seconds while the page is open
  const { data: reply, loading, error, refreshing, refresh, reload, retry } = useFetch<HealthReply>("/api/admin/system-health", undefined, { pollMs: 30000, onData: () => setLastRefresh(new Date()) });
  const data = reply?.data;

  const methodColor = useMemo<Record<string, string>>(() => ({ GET: c.primary, POST: c.success, PATCH: c.violet, PUT: c.warning, DELETE: c.danger }), [c]);

  const resetCounter = async () => {
    setResetting(true);
    try {
      await api.post("/api/admin/system-health");
      toast.success("Counter reset");
      await reload();
    } catch (e) {
      toast.error(errorMessage(e, "Could not reset the counter."));
    } finally {
      setResetting(false);
    }
  };

  if (loading && !reply) {
    return (
      <Screen>
        <SkeletonTiles count={4} />
        <SkeletonList count={3} />
      </Screen>
    );
  }
  if ((error && !reply) || !data) {
    return (
      <Screen onRefresh={refresh} refreshing={refreshing}>
        <ErrorState title="Failed to load health data" message={error || reply?.message} onRetry={retry} />
      </Screen>
    );
  }

  const db = data.requests.db;
  const mem = data.requests.inMemory;
  const successRate = percentOf(db.successCount, db.total);
  const errorRate = percentOf(db.failureCount, db.total);
  const peak = peakHourOf(db.byHour ?? []);
  const dbStatus = DB_STATUS[data.dbStatus] ?? DB_STATUS.disconnected;
  const heapPct = Math.min(100, percentOf(parseFloat(data.memory.heapUsed), parseFloat(data.memory.heapTotal)));
  const rssPct = Math.min(100, percentOf(parseFloat(data.memory.rss), parseFloat(data.memory.heapTotal)));
  const memoryTone = (pct: number): Tone => (pct > 85 ? "danger" : pct > 65 ? "warning" : "success");

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <SectionHeader
        title="Live diagnostics & request monitoring"
        subtitle={`Auto-refreshes every 30 s · Last: ${formatClockSeconds(lastRefresh)}`}
        icon="server"
      />
      <ButtonRow>
        <Button title="Reset Counter" icon="rotate-ccw" variant="outline" size="sm" loading={resetting} onPress={resetCounter} />
        <Button title="Refresh" icon="refresh-cw" variant="primary" size="sm" loading={refreshing} onPress={() => void refresh()} />
      </ButtonRow>

      {/* Top metric cards */}
      <TileGrid>
        <StatTile label="Database" value={titleCase(data.dbStatus)} sub={data.dbLatencyMs !== null ? `Latency: ${data.dbLatencyMs} ms` : undefined} icon="database" gradient={data.dbStatus === "connected" ? "emerald" : "rose"} />
        <StatTile label="Server Uptime" value={formatUptime(data.uptime)} sub="Since last restart" icon="clock" gradient="blue" />
        <StatTile label="Heap Memory" value={`${data.memory.heapUsed} MB`} sub={`of ${data.memory.heapTotal} MB heap`} icon="cpu" gradient="violet" />
        <StatTile label="Environment" value={data.env.toUpperCase()} sub={`${data.nodeVersion} · ${data.platform}/${data.arch}`} icon="activity" gradient="amber" />
      </TileGrid>

      {/* Request totals from the audit log */}
      <TileGrid>
        <StatTile label="Total Requests" value={formatNumber(db.total)} icon="bar-chart-2" gradient="violet" />
        <StatTile label="Today's Requests" value={formatNumber(db.todayTotal)} icon="zap" gradient="sky" />
        <StatTile label="Success" value={formatNumber(db.successCount)} icon="check-circle" gradient="emerald" />
        <StatTile label="Failures" value={formatNumber(db.failureCount)} icon="x-circle" gradient="rose" />
        <StatTile label="Success Rate" value={`${successRate}%`} icon="trending-up" gradient="emerald" />
        <StatTile label="Error Rate" value={`${errorRate}%`} icon="alert-triangle" gradient="amber" />
      </TileGrid>

      <Card style={{ gap: 12 }}>
        <SectionHeader title="Requests — Last 24 Hours" icon="activity" />
        {peak ? <Badge label={`Peak: ${peak.label} (${formatNumber(peak.count)} req)`} tone="violet" /> : null}
        {(db.byHour?.length ?? 0) === 0 ? (
          <EmptyState compact icon="bar-chart-2" title="No data recorded yet" />
        ) : (
          <HourBars data={db.byHour} describe={(n) => `${formatNumber(n)} request${n === 1 ? "" : "s"}`} />
        )}
      </Card>

      <Card style={{ gap: 4 }}>
        <SectionHeader title="Database" icon="database" style={{ marginBottom: 6 }} />
        <KeyValue label="Status" value={<Badge label={dbStatus.label} tone={dbStatus.tone} icon={dbStatus.icon} />} />
        <Divider />
        <KeyValue label="Latency" value={data.dbLatencyMs !== null ? `${data.dbLatencyMs} ms` : "—"} />
        <Divider />
        <KeyValue label="Node.js" value={data.nodeVersion} />
        <Divider />
        <KeyValue label="Platform" value={`${data.platform} / ${data.arch}`} />
      </Card>

      <Card style={{ gap: 2 }}>
        <SectionHeader title="Request Status (DB)" icon="bar-chart-2" style={{ marginBottom: 6 }} />
        <ShareRow label="Success" value={db.successCount} total={db.total || 1} color={c.success} />
        <ShareRow label="Failure" value={db.failureCount} total={db.total || 1} color={c.danger} />
        <ShareRow label="Warning" value={db.warningCount} total={db.total || 1} color={c.warning} />
        <T variant="caption" color="faint" style={{ textAlign: "right", marginTop: 4 }}>
          {formatNumber(db.total)} total recorded actions
        </T>
      </Card>

      <Card style={{ gap: 2 }}>
        <SectionHeader title="By HTTP Method (DB)" icon="zap" style={{ marginBottom: 6 }} />
        {Object.entries(db.byMethod ?? {}).map(([method, count]) => (
          <ShareRow key={method} label={method} value={count} total={db.total || 1} color={methodColor[method] ?? c.textMuted} />
        ))}
      </Card>

      <Card style={{ gap: 12 }}>
        <SectionHeader title="In-Memory Session Counter" subtitle={`Resets on server restart · Session started: ${formatClockSeconds(mem.sessionStartedAt)}`} icon="trending-up" />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {[
            { label: "Total", value: formatNumber(mem.total), tone: "violet" as Tone },
            { label: "2xx Success", value: formatNumber(mem.success), tone: "success" as Tone },
            { label: "3xx Redirect", value: formatNumber(mem.redirect), tone: "primary" as Tone },
            { label: "4xx Client", value: formatNumber(mem.clientErr), tone: "warning" as Tone },
            { label: "5xx Server", value: formatNumber(mem.serverErr), tone: "danger" as Tone },
            { label: "Last Reset", value: formatClockSeconds(mem.lastResetAt), tone: "neutral" as Tone },
          ].map((item) => (
            <CounterBox key={item.label} {...item} />
          ))}
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {Object.entries(mem.byMethod ?? {}).map(([method, count]) => (
            <View key={method} style={{ flexBasis: "30%", flexGrow: 1, backgroundColor: c.surfaceAlt, borderRadius: 10, paddingVertical: 8, alignItems: "center" }}>
              <T variant="label" color="muted">
                {method}
              </T>
              <T variant="title">{formatNumber(count)}</T>
            </View>
          ))}
        </View>
      </Card>

      <Card style={{ gap: 14 }}>
        <SectionHeader title="Memory Usage" icon="cpu" />
        <MemoryBar label="Heap Used" used={data.memory.heapUsed} total={data.memory.heapTotal} pct={heapPct} tone={memoryTone(heapPct)} />
        <MemoryBar label="RSS" used={data.memory.rss} total={data.memory.heapTotal} pct={rssPct} tone={memoryTone(rssPct)} />
        <Row justify="space-between">
          <T variant="caption" color="faint">
            External: {data.memory.external} MB
          </T>
          <T variant="caption" color="faint">
            RSS: {data.memory.rss} MB
          </T>
        </Row>
      </Card>

      <Card padding={0}>
        <Row style={{ padding: 16 }}>
          <IconChip icon="alert-triangle" tone="warning" size={32} />
          <T variant="title" style={{ flex: 1 }}>
            Recent Warnings & Critical Logs
          </T>
          {data.recentErrors.length > 0 ? <Badge label={String(data.recentErrors.length)} tone="danger" /> : null}
        </Row>
        <Divider />
        {data.recentErrors.length === 0 ? (
          <EmptyState compact icon="check-circle" tone="success" title="All clear — no warnings or errors" message="The system is running smoothly." />
        ) : (
          data.recentErrors.map((log, index) => (
            <View key={log._id}>
              {index > 0 ? <Divider /> : null}
              <Row align="flex-start" gap={10} style={{ paddingHorizontal: 16, paddingVertical: 12 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 6, backgroundColor: log.severity === "critical" ? c.danger : c.warning }} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T variant="bodyStrong" numberOfLines={2}>
                    {log.description}
                  </T>
                  <T variant="small" color="muted" numberOfLines={1}>
                    {log.action} · {log.resource} · {log.actor?.name || "System"}
                  </T>
                </View>
                <View style={{ alignItems: "flex-end", gap: 4 }}>
                  <Badge label={titleCase(log.severity)} tone={SEVERITY_TONE[log.severity] ?? "neutral"} />
                  <T variant="caption" color="faint">
                    {shortAgo(log.createdAt)}
                  </T>
                </View>
              </Row>
            </View>
          ))
        )}
      </Card>
    </Screen>
  );
}

/** One coloured counter of the in-memory session panel */
function CounterBox({ label, value, tone }: { label: string; value: string; tone: Tone }) {
  return (
    <Card tone={tone} padding={12} style={{ flexBasis: "47%", flexGrow: 1 }}>
      <T variant="h2">{value}</T>
      <T variant="caption" color="muted">
        {label}
      </T>
    </Card>
  );
}

function MemoryBar({ label, used, total, pct, tone }: { label: string; used: string; total: string; pct: number; tone: Tone }) {
  return (
    <View style={{ gap: 6 }}>
      <Row justify="space-between">
        <T variant="smallStrong" color="muted">
          {label}
        </T>
        <T variant="small" color="muted">
          {used} MB / {total} MB ({pct}%)
        </T>
      </Row>
      <ProgressBar value={pct} tone={tone} />
    </View>
  );
}
