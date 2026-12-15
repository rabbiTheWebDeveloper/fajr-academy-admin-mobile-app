import React, { memo } from "react";
import { View } from "react-native";

import { timeAgo } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { Banner, Button, ButtonRow, Card, Divider, Icon, IconChip, InfoGrid, ProgressBar, Row, T } from "@/ui";

import type { DeviceRow } from "@/screens/comms/sms/types";

function Battery({ level, charging }: { level: number | null; charging: boolean | null }) {
  const { c } = useTheme();
  if (level === null) return <T color="faint">—</T>;
  const color = charging ? c.successText : level > 20 ? c.text : c.dangerText;
  return (
    <Row gap={4}>
      <Icon name={charging ? "battery-charging" : "battery"} size={15} color={color} />
      <T variant="bodyStrong" color={color}>
        {level}%
      </T>
    </Row>
  );
}

export type DeviceAction = "pause" | "resume" | "limits" | "new_code" | "remove";

interface Props {
  device: DeviceRow;
  canUpdate: boolean;
  canDelete: boolean;
  /** "device id:action" of the request in flight */
  busy: string | null;
  onAction: (device: DeviceRow, action: DeviceAction) => void;
}

/** One gateway phone: status, SIM, battery, today's sending against its daily limit, and its buttons */
export const DeviceCard = memo(function DeviceCard({ device: d, canUpdate, canDelete, busy, onAction }: Props) {
  const { c } = useTheme();
  const statusLabel = d.status === "pending" ? "Waiting for pairing" : d.status === "paused" ? "Paused" : d.online ? "Online" : "Offline";
  const dot = d.status === "pending" ? c.warning : d.status === "paused" ? c.textFaint : d.online ? c.success : c.danger;
  const usedPct = Math.min(100, (d.sentToday / Math.max(1, d.dailyLimit)) * 100);
  const details = [d.model, d.osVersion && `Android ${d.osVersion}`, d.appVersion && `app ${d.appVersion}`].filter(Boolean).join(" · ") || "Not paired yet";
  const codeLive = !!d.pairingExpiresAt && new Date(d.pairingExpiresAt).getTime() > Date.now();
  const isBusy = (action: string) => busy === `${d._id}:${action}`;

  return (
    <Card style={{ gap: 14 }}>
      <Row align="flex-start" gap={12}>
        <IconChip icon="smartphone" tone="neutral" size={42} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="title" numberOfLines={1}>
            {d.name}
          </T>
          <T variant="small" color="muted" numberOfLines={2}>
            {details}
          </T>
        </View>
        <Row gap={6}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot }} />
          <T variant="smallStrong">{statusLabel}</T>
        </Row>
      </Row>

      {d.status === "pending" ? (
        <Banner tone="warning" message={codeLive ? "Enter the pairing code in the phone app." : "The pairing code expired. Get a new code to pair this phone."} />
      ) : (
        <InfoGrid
          showEmpty
          items={[
            { label: "Last seen", value: d.lastSeenAt ? timeAgo(d.lastSeenAt) : "never" },
            { label: "SIM", value: d.sim ?? "Default" },
            { label: "Battery", value: <Battery level={d.battery} charging={d.charging} /> },
          ]}
        />
      )}

      <View style={{ gap: 6 }}>
        <Row justify="space-between" align="flex-start" gap={8}>
          <T variant="small" color="muted" style={{ flex: 1 }}>
            Sent today{" "}
            <T variant="smallStrong">{d.sentToday}</T> of {d.dailyLimit}
            {d.failedToday > 0 ? <T variant="small" color="danger">{` · ${d.failedToday} failed`}</T> : null}
            {d.sending > 0 ? <T variant="small" color="primary">{` · ${d.sending} sending now`}</T> : null}
          </T>
          <T variant="caption" color="faint">
            1 SMS every {d.sendIntervalSeconds}s
          </T>
        </Row>
        <ProgressBar value={usedPct} tone={usedPct >= 90 ? "danger" : "primary"} height={6} />
      </View>

      {canUpdate || canDelete ? (
        <>
          <Divider />
          <ButtonRow>
            {canUpdate && d.status === "active" ? <Button title="Pause" icon="pause" size="sm" variant="outline" loading={isBusy("pause")} disabled={busy !== null} onPress={() => onAction(d, "pause")} /> : null}
            {canUpdate && d.status === "paused" ? <Button title="Resume" icon="play" size="sm" variant="outline" loading={isBusy("resume")} disabled={busy !== null} onPress={() => onAction(d, "resume")} /> : null}
            {canUpdate && d.status !== "pending" ? <Button title="Limits" icon="sliders" size="sm" variant="outline" disabled={busy !== null} onPress={() => onAction(d, "limits")} /> : null}
            {canUpdate ? <Button title="New code" icon="key" size="sm" variant="outline" loading={isBusy("new_code")} disabled={busy !== null} onPress={() => onAction(d, "new_code")} /> : null}
            {canDelete ? <Button title="Remove" icon="trash-2" size="sm" variant="dangerSoft" loading={isBusy("remove")} disabled={busy !== null} onPress={() => onAction(d, "remove")} /> : null}
          </ButtonRow>
        </>
      ) : null}
    </Card>
  );
});
