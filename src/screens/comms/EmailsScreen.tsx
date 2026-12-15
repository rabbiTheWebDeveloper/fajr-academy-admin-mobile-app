import React, { useCallback, useMemo, useRef, useState } from "react";
import { View } from "react-native";

import { useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { Card, Row, Screen, Segmented, SkeletonTiles, StatTile, T, TileGrid, type ScrollViewRef } from "@/ui";

import { ComposeTab } from "@/screens/comms/emails/ComposeTab";
import { LogsTab } from "@/screens/comms/emails/LogsTab";
import { PreviewCard } from "@/screens/comms/emails/PreviewCard";
import { SmtpTestCard } from "@/screens/comms/emails/SmtpTestCard";
import { LOGS_PER_PAGE, type EmailLogsReply } from "@/screens/comms/emails/types";

type Tab = "compose" | "logs";

/** Email Management (website /emails): compose and broadcast emails, test the mail gateway, read the send log */
export default function EmailsScreen() {
  const { c } = useTheme();
  const [tab, setTab] = useState<Tab>("compose");
  const scrollRef = useRef<ScrollViewRef>(null);
  const [page, setPage] = useState(1);
  const logs = useFetch<EmailLogsReply>("/api/admin/emails", { page, limit: LOGS_PER_PAGE });
  const { reload } = logs;

  const totalLogs = logs.data?.total ?? 0;
  // Like the website, these two count the log page on show, not every email ever sent
  const pageCounts = useMemo(() => {
    const rows = logs.data?.logs ?? [];
    const delivered = rows.filter((log) => log.status === "success").length;
    return { delivered, failed: rows.length - delivered };
  }, [logs.data]);

  /** After a send, show the newest page of the log (the website's fetchLogs(1)) */
  const showLatest = useCallback(() => {
    if (page === 1) void reload();
    else setPage(1);
  }, [page, reload]);

  const afterSend = useCallback(() => {
    showLatest();
    setTab("logs");
    // The Send button sits at the end of a long form: open the log at the top of the page, where the counts and the
    // new rows are, not at the form's scroll position
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [showLatest]);

  return (
    <Screen onRefresh={logs.refresh} refreshing={logs.refreshing} scrollRef={scrollRef}>
      <Card padding={12}>
        <Row gap={10}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.success }} />
          <View style={{ flex: 1 }}>
            <T variant="bodyStrong">SMTP Connected</T>
            <T variant="caption" color="faint" numberOfLines={1}>
              rabbi.fajracademy@gmail.com
            </T>
          </View>
        </Row>
      </Card>

      {logs.loading && !logs.data ? (
        <SkeletonTiles count={4} />
      ) : (
        <TileGrid>
          <StatTile label="Total Sent" value={logs.data ? totalLogs : "—"} icon="bar-chart-2" gradient="blue" />
          <StatTile label="Delivered" value={logs.data ? pageCounts.delivered : "—"} sub="on the log page shown" icon="check-circle" gradient="emerald" />
          <StatTile label="Failed" value={logs.data ? pageCounts.failed : "—"} sub="on the log page shown" icon="alert-circle" gradient="rose" />
          <StatTile label="Gmail Gateway" value="Active" icon="wifi" gradient="violet" />
        </TileGrid>
      )}

      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: "compose", label: "Compose Email", icon: "send" },
          { value: "logs", label: "Sent Logs", icon: "clock", count: totalLogs > 0 ? totalLogs : undefined },
        ]}
      />

      {/* Compose stays mounted on the logs tab so a half-written email is kept, as on the website */}
      <View style={{ gap: 16, display: tab === "compose" ? "flex" : "none" }}>
        <ComposeTab onSent={afterSend} />
        <PreviewCard />
        <SmtpTestCard onSent={showLatest} />
      </View>

      {tab === "logs" ? <LogsTab logs={logs} page={page} onPage={setPage} onCompose={() => setTab("compose")} /> : null}
    </Screen>
  );
}
