import React, { useCallback, useEffect, useState } from "react";
import { View } from "react-native";

import { errorMessage } from "@/api/client";
import { copyText, openExternal, successFeedback } from "@/lib/device";
import { useTheme } from "@/theme/ThemeContext";
import { Button, ButtonRow, Card, EmptyState, ErrorState, Input, Row, Sheet, SkeletonList, T, confirmAsync, toast } from "@/ui";

import { SERVER_ADDRESS, SMS_PAGE_URL, smsApi } from "@/screens/comms/sms/api";
import { DeviceCard, type DeviceAction } from "@/screens/comms/sms/DeviceCard";
import { PairingCodeCard, type IssuedCode } from "@/screens/comms/sms/PairingCodeCard";
import type { DeviceRow, PairingReply } from "@/screens/comms/sms/types";

const STEPS: [string, string][] = [
  ["Install the app", "Install the Fajr SMS Gateway app on an Android phone that has a SIM with SMS balance."],
  ["Add the phone here", "Give it a name. You get a 6-digit code that works for 10 minutes."],
  ["Pair and start", `In the app, enter ${SERVER_ADDRESS} and the code, then tap Start.`],
];

interface LimitsDraft {
  device: DeviceRow;
  interval: string;
  limit: string;
}

interface Props {
  devices: DeviceRow[] | null;
  error: string;
  onRetry: () => void;
  onReload: () => void;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  /** Open the "Add phone" form as soon as the tab shows (from Send SMS or the Guide) */
  startAdding: boolean;
  onStartHandled: () => void;
  issued: IssuedCode | null;
  onIssued: (code: IssuedCode | null) => void;
  onOpenGuide: () => void;
}

/** "Phones": the paired Android gateway phones that send the SMS, and adding / pairing new ones */
export function PhonesTab({ devices, error, onRetry, onReload, canCreate, canUpdate, canDelete, startAdding, onStartHandled, issued, onIssued, onOpenGuide }: Props) {
  const { c } = useTheme();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [limits, setLimits] = useState<LimitsDraft | null>(null);

  useEffect(() => {
    if (!startAdding) return;
    if (canCreate) setAdding(true);
    onStartHandled();
  }, [startAdding, canCreate, onStartHandled]);

  const closeAdd = () => {
    setAdding(false);
    setName("");
  };

  const addPhone = async () => {
    if (!name.trim()) return;
    setBusy("add");
    try {
      const reply = await smsApi.post<PairingReply>("/devices", { name });
      const data = reply.data;
      if (data?.device && data.pairingCode && data.expiresAt) onIssued({ deviceId: data.device._id, name: data.device.name, code: data.pairingCode, expiresAt: data.expiresAt });
      successFeedback();
      closeAdd();
      onReload();
    } catch (e) {
      toast.error(errorMessage(e, "Could not add the phone."));
    } finally {
      setBusy(null);
    }
  };

  const patch = useCallback(
    async (device: DeviceRow, body: Record<string, unknown>) => {
      setBusy(`${device._id}:${String(body.action)}`);
      try {
        const reply = await smsApi.patch<PairingReply>(`/devices/${device._id}`, body);
        if (reply.data?.pairingCode && reply.data.expiresAt) {
          onIssued({ deviceId: device._id, name: device.name, code: reply.data.pairingCode, expiresAt: reply.data.expiresAt });
        } else {
          toast.success(reply.message || "Saved.");
        }
        setLimits(null);
        onReload();
      } catch (e) {
        toast.error(errorMessage(e, "Could not update the phone."));
      } finally {
        setBusy(null);
      }
    },
    [onIssued, onReload]
  );

  const remove = useCallback(
    async (device: DeviceRow) => {
      const ok = await confirmAsync({ title: `Remove "${device.name}"?`, message: "The app on that phone will stop sending.", confirmText: "Remove", destructive: true });
      if (!ok) return;
      setBusy(`${device._id}:remove`);
      try {
        const reply = await smsApi.delete(`/devices/${device._id}`);
        toast.success(reply.message || "Removed.");
        if (issued?.deviceId === device._id) onIssued(null);
        onReload();
      } catch (e) {
        toast.error(errorMessage(e, "Could not remove the phone."));
      } finally {
        setBusy(null);
      }
    },
    [issued, onIssued, onReload]
  );

  const onAction = useCallback(
    async (device: DeviceRow, action: DeviceAction) => {
      if (action === "limits") {
        setLimits({ device, interval: String(device.sendIntervalSeconds), limit: String(device.dailyLimit) });
      } else if (action === "remove") {
        await remove(device);
      } else if (action === "new_code") {
        const ok =
          device.status === "pending" ||
          (await confirmAsync({ title: `Get a new code for "${device.name}"?`, message: "The phone will be signed out until you pair it again.", confirmText: "New code" }));
        if (ok) await patch(device, { action: "new_code" });
      } else {
        await patch(device, { action });
      }
    },
    [patch, remove]
  );
  const handleAction = useCallback((device: DeviceRow, action: DeviceAction) => void onAction(device, action), [onAction]);

  // The server keeps these within 2–120 seconds and 1–5000 SMS; the app asks for whole numbers in that range first
  const intervalNum = limits ? Number(limits.interval) : NaN;
  const limitNum = limits ? Number(limits.limit) : NaN;
  const intervalError = limits && !(Number.isInteger(intervalNum) && intervalNum >= 2 && intervalNum <= 120) ? "Enter 2 to 120 seconds." : undefined;
  const limitError = limits && !(Number.isInteger(limitNum) && limitNum >= 1 && limitNum <= 5000) ? "Enter 1 to 5000." : undefined;

  let list: React.ReactNode;
  if (error && !devices) list = <ErrorState title="Could not load phones" message={error} onRetry={onRetry} />;
  else if (!devices) list = <SkeletonList count={2} lines={4} />;
  else if (devices.length === 0)
    list = (
      <EmptyState
        icon="smartphone"
        title="No phone paired yet"
        message="SMS are sent from an Android phone running the Fajr SMS Gateway app. Add one to start sending."
        actionLabel={canCreate ? "Add phone" : undefined}
        onAction={canCreate ? () => setAdding(true) : undefined}
      />
    );
  else list = devices.map((d) => <DeviceCard key={d._id} device={d} canUpdate={canUpdate} canDelete={canDelete} busy={busy} onAction={handleAction} />);

  return (
    <View style={{ gap: 14 }}>
      <Card style={{ gap: 14 }}>
        {STEPS.map(([title, text], i) => (
          <Row key={title} align="flex-start" gap={12}>
            <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: c.primary, alignItems: "center", justifyContent: "center" }}>
              <T variant="caption" color="onDark" weight="800">
                {i + 1}
              </T>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="bodyStrong">{title}</T>
              <T variant="small" color="muted">
                {text}
              </T>
              {i === 0 ? (
                <ButtonRow style={{ marginTop: 6 }}>
                  <Button title="Get it on the website" icon="external-link" size="sm" variant="outline" onPress={() => void openExternal(SMS_PAGE_URL)} />
                  <Button title="Copy link" icon="copy" size="sm" variant="secondary" onPress={() => void copyText(SMS_PAGE_URL, "Link copied")} />
                  <Button title="Setup guide" icon="book-open" size="sm" variant="ghost" onPress={onOpenGuide} />
                </ButtonRow>
              ) : null}
            </View>
          </Row>
        ))}
        {canCreate ? <Button title="Add phone" icon="plus" block onPress={() => setAdding(true)} /> : null}
      </Card>

      {issued ? <PairingCodeCard issued={issued} onHide={() => onIssued(null)} /> : null}

      {list}

      <Sheet
        visible={adding}
        onClose={closeAdd}
        title="Add phone"
        subtitle="You get a 6-digit code that works for 10 minutes"
        footer={
          <Row>
            <Button title="Cancel" variant="secondary" onPress={closeAdd} style={{ flex: 1 }} block />
            <Button title="Get pairing code" icon="key" loading={busy === "add"} disabled={!name.trim()} onPress={() => void addPhone()} style={{ flex: 1 }} block />
          </Row>
        }
      >
        <Input label="Phone name" autoFocus value={name} onChangeText={setName} maxLength={60} placeholder="Phone name, e.g. Office Samsung (GP)" returnKeyType="done" onSubmitEditing={() => void addPhone()} />
      </Sheet>

      <Sheet
        visible={!!limits}
        onClose={() => setLimits(null)}
        title="Limits"
        subtitle={limits?.device.name}
        footer={
          <Row>
            <Button title="Cancel" variant="secondary" onPress={() => setLimits(null)} style={{ flex: 1 }} block />
            <Button
              title="Save"
              loading={!!limits && busy === `${limits.device._id}:update`}
              disabled={!!intervalError || !!limitError || busy !== null}
              onPress={() => (limits ? void patch(limits.device, { action: "update", sendIntervalSeconds: intervalNum, dailyLimit: limitNum }) : undefined)}
              style={{ flex: 1 }}
              block
            />
          </Row>
        }
      >
        {limits ? (
          <>
            <Input label="Seconds between SMS" keyboardType="number-pad" value={limits.interval} onChangeText={(interval) => setLimits({ ...limits, interval })} error={intervalError} />
            <Input label="Daily limit" keyboardType="number-pad" value={limits.limit} onChangeText={(limit) => setLimits({ ...limits, limit })} error={limitError} />
            <T variant="small" color="faint">
              Mobile operators may block a SIM that sends too fast. 5 seconds or more is safest.
            </T>
          </>
        ) : null}
      </Sheet>
    </View>
  );
}
