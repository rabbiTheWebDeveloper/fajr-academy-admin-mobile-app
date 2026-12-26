import React, { useState } from "react";
import { Pressable, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { openExternal, successFeedback } from "@/lib/device";
import { useFetch } from "@/lib/hooks";
import { LocationError, getCheckInPosition, openAppSettings } from "@/lib/location";
import { useOnPullRefresh } from "@/screens/dashboard/parts/refresh";
import { replyError } from "@/screens/dashboard/parts/shared";
import type { AttendanceReply } from "@/screens/dashboard/parts/types";
import { Button, Card, Icon, IconChip, Row, Skeleton, T, confirmAsync, toast } from "@/ui";

type Action = "check-in" | "check-out";

/**
 * The signed-in person's own attendance for today, with the Check In / Check Out button.
 *
 * As on the website, each check-in and check-out carries the phone's GPS position, and without one the button
 * refuses with the website's message. The server turns the coordinates into the street address and map link.
 */
export const AttendanceCard = React.memo(function AttendanceCard() {
  const { data, loading, error, reload, retry } = useFetch<AttendanceReply>("/api/attendance", { scope: "my" });
  useOnPullRefresh(reload);
  const [submitting, setSubmitting] = useState(false);
  const [locating, setLocating] = useState(false);

  const failed = replyError(data, data ? "" : error, "Could not load your attendance.");
  const today = data?.success ? (data.todayRecord ?? null) : null;
  const isCheckedIn = Boolean(today?.checkIn?.timeString && !today?.checkOut?.timeString);
  const isCompleted = Boolean(today?.checkIn?.timeString && today?.checkOut?.timeString);
  const last = isCompleted ? today?.checkOut : today?.checkIn;

  const minutes = today?.workingMinutes || 0;
  const worked = minutes ? ` · ${Math.floor(minutes / 60)}h ${minutes % 60}m` : "";
  const statusText = isCompleted ? `In ${today?.checkIn?.timeString} · Out ${today?.checkOut?.timeString}${worked}` : isCheckedIn ? `Checked in at ${today?.checkIn?.timeString}` : "Not checked in today";

  const submit = async () => {
    const action: Action = isCheckedIn ? "check-out" : "check-in";
    // Checking out closes the day for good, and a phone button is easy to press by accident
    if (action === "check-out") {
      const sure = await confirmAsync({ title: "Check out now?", message: "This ends today's attendance. You cannot check in again today.", confirmText: "Check Out", destructive: true });
      if (!sure) return;
    }
    setSubmitting(true);
    setLocating(true);
    try {
      const position = await getCheckInPosition();
      setLocating(false);
      const reply = await api.post<{ success?: boolean; message?: string }>("/api/attendance", { action, ...position });
      if (!reply.success) throw new Error(reply.message || `Failed to ${action}`);
      successFeedback();
      toast.success(reply.message || (action === "check-in" ? "Check-in recorded." : "Check-out recorded."));
      await reload();
    } catch (e) {
      if (e instanceof LocationError && e.openSettings) {
        // Android will not ask again after "Don't allow" twice: only the app's Settings page can turn it back on
        const open = await confirmAsync({ title: "Allow location", message: `${e.message}\n\nLocation is blocked for Fajr Admin. Open Settings > Permissions > Location and choose "Allow only while using the app".`, confirmText: "Open Settings" });
        if (open) openAppSettings();
      } else {
        toast.error(errorMessage(e, `Failed to ${action}`));
      }
    } finally {
      setSubmitting(false);
      setLocating(false);
    }
  };

  return (
    <Card style={{ gap: 12 }}>
      <Row gap={12} align="flex-start">
        <IconChip icon={isCompleted ? "check-circle" : "clock"} tone={isCheckedIn ? "success" : isCompleted ? "primary" : "neutral"} size={40} />
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="title">Attendance</T>
          {loading ? (
            <Skeleton width="70%" height={12} style={{ marginTop: 4 }} />
          ) : (
            <T variant="small" color={failed ? "danger" : "muted"}>
              {failed || statusText}
            </T>
          )}
          {!failed && last?.address ? (
            <Pressable
              disabled={!last.mapUrl}
              onPress={() => void openExternal(last.mapUrl)}
              accessibilityRole={last.mapUrl ? "link" : undefined}
              accessibilityLabel={last.mapUrl ? `Open ${last.address} in maps` : last.address}
              // A tappable map link gets a full 40 dp touch target; a plain address keeps its one-line height
              style={{ flexDirection: "row", gap: 4, alignItems: last.mapUrl ? "center" : "flex-start", minHeight: last.mapUrl ? 40 : undefined, paddingVertical: 2 }}
            >
              <Icon name="map-pin" size={12} color={undefined} style={{ marginTop: last.mapUrl ? 0 : 2, opacity: 0.6 }} />
              <T variant="caption" color={last.mapUrl ? "primary" : "faint"} numberOfLines={2} style={{ flex: 1 }}>
                {last.address}
              </T>
            </Pressable>
          ) : null}
        </View>
      </Row>

      {failed ? (
        <Button title="Retry" icon="refresh-cw" variant="secondary" size="sm" onPress={retry} />
      ) : !loading && !isCompleted ? (
        <View style={{ gap: 6 }}>
          <Button
            title={locating ? "Getting your location…" : submitting ? "Please wait…" : isCheckedIn ? "Check Out" : "Check In"}
            icon={isCheckedIn ? "log-out" : "log-in"}
            variant={isCheckedIn ? "danger" : "success"}
            loading={submitting}
            block
            onPress={() => void submit()}
          />
          <T variant="caption" color="faint" center>
            Your GPS location is saved with the {isCheckedIn ? "check-out" : "check-in"}, and HR can see it.
          </T>
        </View>
      ) : null}
    </Card>
  );
});
