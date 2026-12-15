import React, { useMemo, useState } from "react";
import { View } from "react-native";

import { copyText } from "@/lib/device";
import { formatDate, titleCase } from "@/lib/format";
import type { FetchState } from "@/lib/hooks";
import { formatClockSeconds, relativeTime } from "@/screens/system/lib/format";
import type { SessionItem, SessionsReply } from "@/screens/system/settings/types";
import { darkPalette } from "@/theme/palette";
import { useTheme } from "@/theme/ThemeContext";
import { Badge, Banner, Button, Card, Divider, EmptyState, ErrorState, GradientCard, Icon, IconButton, IconChip, Row, SearchBar, Segmented, Skeleton, T, type IconName } from "@/ui";

type EventFilter = "all" | "login" | "logout";

// The current-session card is navy in both themes, so its greens come from the dark palette
// (the light theme's greens are too dark to read on navy)
const ON_NAVY_SUCCESS = darkPalette.success;
const ON_NAVY_SUCCESS_TEXT = darkPalette.successText;

const deviceIcon = (type?: string): IconName => (type === "mobile" ? "smartphone" : type === "tablet" ? "tablet" : "monitor");

/** "Nov 5, 2026, 2:30:05 PM" */
const exactDate = (value?: string) => (value ? `${formatDate(value, "medium")}, ${formatClockSeconds(value)}` : "N/A");

const SessionRow = React.memo(function SessionRow({ item }: { item: SessionItem }) {
  const { c } = useTheme();
  const isLogin = item.action === "LOGIN";
  const ip = item.ip || "127.0.0.1";
  return (
    <View style={{ paddingVertical: 12, gap: 8, backgroundColor: item.isCurrent ? c.primarySoft : "transparent", marginHorizontal: -16, paddingHorizontal: 16 }}>
      <Row gap={10} align="flex-start">
        <IconChip icon={deviceIcon(item.deviceType)} tone={item.isCurrent ? "primary" : "neutral"} size={34} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Row gap={6} wrap>
            <T variant="bodyStrong">{item.os || "Unknown OS"}</T>
            {item.isCurrent ? <Badge label="Current" tone="primary" /> : null}
          </Row>
          <T variant="small" color="muted">
            {titleCase(item.deviceType) || "Desktop"} Device · {item.browser || "Web Browser"}
          </T>
        </View>
        <Badge label={isLogin ? "Successful Login" : "Signed Out"} tone={isLogin ? "success" : "neutral"} icon={isLogin ? "check-circle" : "clock"} />
      </Row>
      <Row gap={8} style={{ paddingLeft: 44 }}>
        <Icon name="globe" size={13} color={c.textFaint} />
        <T variant="mono" selectable style={{ flex: 1 }}>
          {ip}
        </T>
        <IconButton icon="copy" size={32} accessibilityLabel="Copy IP" onPress={() => void copyText(ip, "IP copied")} />
      </Row>
      <Row gap={8} style={{ paddingLeft: 44 }}>
        <Icon name="clock" size={13} color={c.textFaint} />
        <T variant="small" style={{ flex: 1 }}>
          {exactDate(item.createdAt)}
        </T>
        <T variant="caption" color="faint">
          {relativeTime(item.createdAt)}
        </T>
      </Row>
    </View>
  );
});

/** The website's "Active Sessions & Login History" section for the signed-in account */
export function SessionsCard({ history }: { history: FetchState<SessionsReply> }) {
  const { data, loading, error, refreshing, refresh, retry } = history;
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<EventFilter>("all");

  const sessions = useMemo(() => data?.sessions ?? [], [data]);
  const current = data?.currentSession ?? null;

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sessions.filter((s) => {
      if (filter === "login" && s.action !== "LOGIN") return false;
      if (filter === "logout" && s.action !== "LOGOUT") return false;
      if (!q) return true;
      return !!(s.ip?.toLowerCase().includes(q) || s.os?.toLowerCase().includes(q) || s.browser?.toLowerCase().includes(q) || s.deviceLabel?.toLowerCase().includes(q));
    });
  }, [sessions, filter, search]);

  return (
    <Card style={{ gap: 14 }}>
      <Row align="flex-start" gap={12}>
        <IconChip icon="clock" tone="violet" />
        <View style={{ flex: 1 }}>
          <Row gap={6} wrap>
            <T variant="title">Active Sessions & Login History</T>
            <Badge label="Live Auditing" tone="success" />
          </Row>
          <T variant="small" color="muted">
            Real-time security log of device connections, IP addresses, and login sessions for this account.
          </T>
        </View>
      </Row>
      <Button title={refreshing ? "Refreshing..." : "Refresh History"} icon="refresh-cw" variant="secondary" size="sm" loading={refreshing} onPress={() => void refresh()} />

      {current ? (
        <GradientCard gradient="navy" style={{ gap: 10 }}>
          <Row gap={12}>
            <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" }}>
              <Icon name={deviceIcon(current.deviceType)} size={22} color={ON_NAVY_SUCCESS} />
            </View>
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong" color="onDark" numberOfLines={2}>
                {current.deviceLabel || "Current Device"}
              </T>
              <T variant="caption" color={ON_NAVY_SUCCESS_TEXT}>
                This Device · Active Now
              </T>
            </View>
          </Row>
          <T variant="small" color="onDarkMuted">
            IP: <T variant="mono" color="onDark">{current.ip || "—"}</T> · Status: Online (Logged In)
          </T>
          {current.ip ? <Button title="Copy IP" icon="copy" size="sm" variant="gold" onPress={() => void copyText(current.ip as string, "IP copied")} /> : null}
        </GradientCard>
      ) : null}

      <SearchBar value={search} onChangeText={setSearch} placeholder="Search by IP, OS, or browser..." />
      <Segmented
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: `All (${sessions.length})` },
          { value: "login", label: "Logins" },
          { value: "logout", label: "Logouts" },
        ]}
      />

      {loading && !data ? (
        <View style={{ gap: 10 }}>
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} height={64} rounded={12} />
          ))}
        </View>
      ) : error && !data ? (
        <ErrorState compact title="Could not load the login history" message={error} onRetry={retry} />
      ) : sessions.length === 0 ? (
        <EmptyState compact icon="shield" title="No recent login activity recorded" message="Login events and device connections will appear here automatically when you sign in." />
      ) : shown.length === 0 ? (
        <T color="muted" center style={{ paddingVertical: 16 }}>
          No entries match your search.
        </T>
      ) : (
        <View>
          {shown.map((item, index) => (
            <View key={item._id || String(index)}>
              {index > 0 ? <Divider /> : null}
              <SessionRow item={item} />
            </View>
          ))}
        </View>
      )}

      <Banner
        tone="warning"
        icon="alert-octagon"
        title="Security Tip & Unauthorized Access Alert"
        message="If you recognize any suspicious IP address, unfamiliar browser, or unexpected login timestamp in the history above, your credentials may have been compromised. Change your password immediately in the Security section above."
      />
    </Card>
  );
}
