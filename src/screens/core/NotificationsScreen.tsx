import React, { useMemo } from "react";
import { View } from "react-native";

import { useAuth } from "@/auth/AuthContext";
import { timeAgo } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useNav } from "@/navigation/nav";
import type { Tone } from "@/theme/palette";
import { Badge, Card, EmptyState, ErrorState, IconChip, Row, Screen, SkeletonList, T, type IconName } from "@/ui";

interface AdminNotification {
  _id: string;
  title: string;
  body: string;
  type?: "info" | "warning" | "success" | "alert" | "announcement";
  category?: string;
  link?: string;
  createdAt?: string;
  /** User ids the notification is addressed to (ObjectIds, arrive as strings) */
  recipients?: string[];
  /** Broadcast to everyone */
  isGlobal?: boolean;
}

const TYPE_LOOK: Record<NonNullable<AdminNotification["type"]>, { icon: IconName; tone: Tone }> = {
  info: { icon: "info", tone: "info" },
  warning: { icon: "alert-triangle", tone: "warning" },
  success: { icon: "check-circle", tone: "success" },
  alert: { icon: "alert-octagon", tone: "danger" },
  announcement: { icon: "volume-2", tone: "violet" },
};

/**
 * The signed-in user's notifications. GET /api/notifications returns the newest 50 system notifications
 * for everyone, so keep only the broadcasts and the ones addressed to this account, the same rule as the
 * website's per-user query (src/queries/notification-queries.js: isGlobal or recipients contains the user).
 */
export default function NotificationsScreen() {
  const nav = useNav();
  const { user } = useAuth();
  const myId = user?._id ? String(user._id) : "";
  const { data, loading, error, refreshing, refresh, retry } = useFetch<{ success: boolean; notifications: AdminNotification[] }>("/api/notifications");
  const items = useMemo(
    () =>
      (data?.notifications ?? []).filter(
        (n) => n.isGlobal === true || (myId !== "" && (n.recipients ?? []).map(String).includes(myId)),
      ),
    [data, myId],
  );

  if (loading) {
    return (
      <Screen>
        <SkeletonList count={6} />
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

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      {items.length === 0 ? (
        <EmptyState icon="bell-off" title="No notifications" message="System alerts and reminders will appear here." />
      ) : (
        items.map((item) => {
          const look = TYPE_LOOK[item.type ?? "info"] ?? TYPE_LOOK.info;
          return (
            <Card key={item._id} padding={14} onPress={item.link ? () => void nav.openPath(item.link) : undefined}>
              <Row gap={12} align="flex-start">
                <IconChip icon={look.icon} tone={look.tone} />
                <View style={{ flex: 1, gap: 3 }}>
                  <T variant="bodyStrong">{item.title}</T>
                  <T variant="small" color="muted">
                    {item.body}
                  </T>
                  <Row gap={8} style={{ marginTop: 4 }}>
                    {item.category ? <Badge label={item.category} tone="neutral" /> : null}
                    <T variant="caption" color="faint">
                      {timeAgo(item.createdAt)}
                    </T>
                  </Row>
                </View>
              </Row>
            </Card>
          );
        })
      )}
    </Screen>
  );
}
