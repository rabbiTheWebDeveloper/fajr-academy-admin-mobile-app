import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, View } from "react-native";

import { errorMessage } from "@/api/client";
import { successFeedback } from "@/lib/device";
import { formatNumber } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Banner, Button, Card, Icon, Input, Row, Select, Sheet, T, toast, type Option } from "@/ui";

import { smsApi } from "@/screens/comms/sms/api";
import { parseNumberList, personalize } from "@/screens/comms/sms/lib/phone";
import { MAX_MESSAGE_CHARS, MAX_SEGMENTS, segmentInfo } from "@/screens/comms/sms/lib/segments";
import { TeacherPickerSheet } from "@/screens/comms/sms/TeacherPickerSheet";
import type { DeviceRow, QueueResult, RecipientsReply } from "@/screens/comms/sms/types";

/** The website's ready-made SMS texts (ComposeTab TEMPLATES), unchanged */
const TEMPLATES: { label: string; text: string }[] = [
  { label: "Class reminder", text: "Assalamu alaikum {name}, a reminder that your class starts today at [time]. Please join on time. - Fajr Academy" },
  { label: "Teachers' meeting", text: "Assalamu alaikum {name}, there is a teachers' meeting on [date] at [time]. Your presence is important. - Fajr Academy" },
  { label: "Salary sent", text: "Assalamu alaikum {name}, your salary for [month] has been sent. Please check your account. - Fajr Academy" },
  { label: "Holiday", text: "Assalamu alaikum {name}, Fajr Academy will be closed on [date] for [reason]. Classes resume on [date]. - Fajr Academy" },
  { label: "ক্লাস রিমাইন্ডার", text: "আসসালামু আলাইকুম {name}, আজ [সময়] আপনার ক্লাস আছে। অনুগ্রহ করে সময়মতো যোগ দিন। - ফজর একাডেমি" },
  { label: "শিক্ষক মিটিং", text: "আসসালামু আলাইকুম {name}, [তারিখ] [সময়] শিক্ষকদের মিটিং হবে। আপনার উপস্থিতি একান্ত কাম্য। - ফজর একাডেমি" },
];

const MAX_RECIPIENTS = 2000;
const NUMBERS_PLACEHOLDER = "One number per line, or separated by commas.\nAdd a name after the number to use {name}:\n\n01712345678 Rahim\n01812345678\n+8801912345678 Karim";

function StepTitle({ step, title, extra, right }: { step: number; title: string; extra?: string; right?: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <Row justify="space-between" gap={8}>
      <Row gap={8} style={{ flex: 1 }}>
        <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: c.primary, alignItems: "center", justifyContent: "center" }}>
          <T variant="caption" color="onDark" weight="800">
            {step}
          </T>
        </View>
        <T variant="title">{title}</T>
        {extra ? (
          <T variant="small" color="faint">
            {extra}
          </T>
        ) : null}
      </Row>
      {right}
    </Row>
  );
}

function Figure({ label, value, icon }: { label: string; value: string; icon: React.ComponentProps<typeof Icon>["name"] }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: c.surfaceAlt, borderRadius: radius.md, padding: 12, gap: 2 }}>
      <Row gap={4}>
        <Icon name={icon} size={12} color={c.textFaint} />
        <T variant="label" color="faint">
          {label}
        </T>
      </Row>
      <T variant="h2">{value}</T>
    </View>
  );
}

interface Props {
  devices: DeviceRow[];
  canSend: boolean;
  onQueued: (campaignId: string) => void;
  onAddPhone: () => void;
  /** Bumped by the screen's pull-to-refresh so the teacher list reloads too */
  refreshTick: number;
}

/** "Send SMS": recipients (teachers and pasted numbers), the message with live part counts, the phone, and a confirm step */
export function ComposeTab({ devices, canSend, onQueued, onAddPhone, refreshTick }: Props) {
  const { c } = useTheme();
  const recipientsFetch = useFetch<RecipientsReply>("/api/admin/sms/recipients");
  const { reload: reloadRecipients } = recipientsFetch;
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [customText, setCustomText] = useState("");
  const [message, setMessage] = useState("");
  const [deviceId, setDeviceId] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [lastResult, setLastResult] = useState<QueueResult | null>(null);
  // Where the cursor is in the message box; null means "at the end"
  const cursor = useRef<{ start: number; end: number } | null>(null);

  useEffect(() => {
    if (refreshTick > 0) void reloadRecipients();
  }, [refreshTick, reloadRecipients]);

  const teachers = useMemo(() => recipientsFetch.data?.data?.teachers ?? [], [recipientsFetch.data]);
  const categories = useMemo(() => recipientsFetch.data?.data?.categories ?? [], [recipientsFetch.data]);

  const parsedCustom = useMemo(() => parseNumberList(customText), [customText]);

  // Unique recipients exactly as the server will build them: teachers first, then pasted numbers
  const recipients = useMemo(() => {
    const list: { to: string; name: string; international: boolean }[] = [];
    const seen = new Set<string>();
    for (const t of teachers) {
      if (!selected.has(t._id) || !t.phone || seen.has(t.phone)) continue;
      seen.add(t.phone);
      list.push({ to: t.phone, name: t.fullName, international: t.international });
    }
    for (const e of parsedCustom.valid) {
      if (seen.has(e.number)) continue;
      seen.add(e.number);
      list.push({ to: e.number, name: e.name, international: e.international });
    }
    return list;
  }, [teachers, selected, parsedCustom]);

  const info = useMemo(() => segmentInfo(message), [message]);
  const sizing = useMemo(() => {
    let parts = 0;
    let max = 0;
    for (const r of recipients) {
      const s = segmentInfo(personalize(message, r.name)).segments;
      parts += s;
      max = Math.max(max, s);
    }
    return { parts, max };
  }, [recipients, message]);

  const selectedNames = useMemo(() => teachers.filter((t) => selected.has(t._id)).map((t) => t.fullName), [teachers, selected]);
  const internationalCount = recipients.filter((r) => r.international).length;
  const previewName = recipients[0]?.name || "Abdur Rahim";
  const preview = message.trim() ? personalize(message, previewName) : "";
  const pairedDevices = useMemo(() => devices.filter((d) => d.status !== "pending"), [devices]);
  const onlineDevices = devices.filter((d) => d.online);
  const selectedDevice = devices.find((d) => d._id === deviceId) ?? null;

  const deviceOptions = useMemo<Option<string>[]>(
    () => [
      { value: "", label: "Any available phone" },
      ...pairedDevices.map((d) => ({ value: d._id, label: `${d.name} ${d.online ? "(online)" : d.status === "paused" ? "(paused)" : "(offline)"}` })),
    ],
    [pairedDevices]
  );

  const problems: string[] = [];
  if (!message.trim()) problems.push("Write a message.");
  if (recipients.length === 0) problems.push("Choose at least one teacher or add a number.");
  if (message.length > MAX_MESSAGE_CHARS) problems.push(`Keep the message under ${MAX_MESSAGE_CHARS} characters.`);
  if (sizing.max > MAX_SEGMENTS) problems.push(`The message needs ${sizing.max} SMS parts; the limit is ${MAX_SEGMENTS}.`);
  if (recipients.length > MAX_RECIPIENTS) problems.push("Send to at most 2,000 people at a time.");

  const insertName = () => {
    const at = cursor.current;
    const start = Math.min(at?.start ?? message.length, message.length);
    const end = Math.min(at?.end ?? message.length, message.length);
    setMessage(message.slice(0, start) + "{name}" + message.slice(end));
    cursor.current = { start: start + 6, end: start + 6 };
  };

  const applyTemplate = (text: string) => {
    setMessage(text);
    cursor.current = null;
  };

  const send = async () => {
    setSending(true);
    try {
      const reply = await smsApi.post<QueueResult>("/campaigns", { message, teacherIds: Array.from(selected), customNumbers: customText, deviceId: deviceId || null });
      const data = reply.data;
      successFeedback();
      toast.success(reply.message || `${data?.queued ?? 0} SMS queued.`);
      setLastResult(data ?? null);
      setConfirming(false);
      setSelected(new Set());
      setCustomText("");
      setMessage("");
      cursor.current = null;
      if (data?.campaignId) onQueued(data.campaignId);
    } catch (e) {
      toast.error(errorMessage(e, "Could not queue the SMS. Try again."));
      setConfirming(false);
    } finally {
      setSending(false);
    }
  };

  const skipped = lastResult && (lastResult.skippedTeachers.length > 0 || lastResult.invalidNumbers.length > 0) ? lastResult : null;

  return (
    <View style={{ gap: 16 }}>
      {skipped ? (
        <Banner tone="warning" title={`Last send queued ${skipped.queued} SMS, but some recipients were skipped.`} onClose={() => setLastResult(null)}>
          {skipped.skippedTeachers.length > 0 ? (
            <T variant="small" color={c.warningText}>
              No valid phone: {skipped.skippedTeachers.join(", ")}
            </T>
          ) : null}
          {skipped.invalidNumbers.length > 0 ? (
            <T variant="small" color={c.warningText}>
              Invalid numbers: {skipped.invalidNumbers.map((n) => n.raw).join(", ")}
            </T>
          ) : null}
        </Banner>
      ) : null}

      {/* ── Step 1: recipients ── */}
      <Card style={{ gap: 12 }}>
        <StepTitle step={1} title="Teachers" extra={`${selected.size} selected`} />
        {recipientsFetch.error && !recipientsFetch.data ? (
          <Banner tone="danger" title="Could not load teachers" message={recipientsFetch.error}>
            <Button title="Retry" icon="refresh-cw" size="sm" onPress={recipientsFetch.retry} />
          </Banner>
        ) : selectedNames.length > 0 ? (
          <T variant="small" color="muted" numberOfLines={3}>
            {selectedNames.slice(0, 6).join(", ")}
            {selectedNames.length > 6 ? ` and ${selectedNames.length - 6} more` : ""}
          </T>
        ) : (
          <T variant="small" color="faint">
            Tick teachers from the list. Teachers without a valid phone cannot be chosen.
          </T>
        )}
        <Row gap={8}>
          <Button
            title={recipientsFetch.loading && !recipientsFetch.data ? "Loading teachers…" : "Choose teachers"}
            icon="users"
            variant="outline"
            loading={recipientsFetch.loading && !recipientsFetch.data}
            onPress={() => setPickerOpen(true)}
            style={{ flex: 1 }}
            block
          />
          {selected.size > 0 ? <Button title="Clear" variant="secondary" onPress={() => setSelected(new Set())} /> : null}
        </Row>
      </Card>

      <Card style={{ gap: 12 }}>
        <StepTitle step={1} title="Other numbers" extra="optional" />
        <Input multiline value={customText} onChangeText={setCustomText} placeholder={NUMBERS_PLACEHOLDER} keyboardType="default" autoCapitalize="words" autoCorrect={false} />
        {customText.trim() ? (
          <View style={{ gap: 8 }}>
            <Row gap={6} wrap>
              <Badge label={`${parsedCustom.valid.length} valid`} tone="success" />
              {parsedCustom.invalid.length > 0 ? <Badge label={`${parsedCustom.invalid.length} invalid`} tone="danger" /> : null}
              {parsedCustom.duplicates > 0 ? <Badge label={`${parsedCustom.duplicates} duplicate`} tone="neutral" /> : null}
            </Row>
            {parsedCustom.invalid.length > 0 ? (
              <Row gap={6} wrap>
                {parsedCustom.invalid.slice(0, 12).map((n, i) => (
                  <Pressable key={`${n.raw}-${i}`} onPress={() => toast.info(`${n.raw}: ${n.reason}`)} hitSlop={4} style={{ paddingHorizontal: 6, paddingVertical: 3, borderRadius: radius.sm, borderWidth: 1, borderColor: c.danger }}>
                    <T variant="mono" color="danger">
                      {n.raw}
                    </T>
                  </Pressable>
                ))}
                {parsedCustom.invalid.length > 12 ? (
                  <T variant="small" color="faint">
                    +{parsedCustom.invalid.length - 12} more
                  </T>
                ) : null}
              </Row>
            ) : null}
          </View>
        ) : null}
      </Card>

      {/* ── Step 2: message ── */}
      <Card style={{ gap: 12 }}>
        <StepTitle step={2} title="Message" right={<Button title="+ Insert {name}" size="sm" variant="secondary" onPress={insertName} />} />
        <View style={{ gap: 6 }}>
          <Row gap={4}>
            <Icon name="star" size={13} color={c.warning} />
            <T variant="smallStrong" color="faint">
              Templates
            </T>
          </Row>
          <Row gap={6} wrap>
            {TEMPLATES.map((t) => (
              <Button key={t.label} title={t.label} size="sm" variant="outline" onPress={() => applyTemplate(t.text)} />
            ))}
          </Row>
        </View>
        <Input
          multiline
          value={message}
          onChangeText={setMessage}
          onSelectionChange={(e) => {
            cursor.current = e.nativeEvent.selection;
          }}
          maxLength={MAX_MESSAGE_CHARS + 50}
          placeholder="Type your SMS here. {name} is replaced with each person's name."
        />
        <Row gap={12} wrap>
          <T variant="small" color="muted">
            <T variant="smallStrong">{message.length}</T> characters
          </T>
          <T variant="small" color="muted">
            <T variant="smallStrong">{info.segments || 0}</T> SMS part{info.segments === 1 ? "" : "s"} per person
          </T>
          {info.segments > 0 ? (
            <T variant="small" color="muted">
              {info.remaining} characters left in this part
            </T>
          ) : null}
        </Row>
        <Badge label={info.encoding === "UCS-2" ? "Bangla / Unicode: 70 per SMS" : "English: 160 per SMS"} tone={info.encoding === "UCS-2" ? "warning" : "neutral"} />

        <T variant="label" color="faint">
          Preview{recipients[0] ? ` for ${previewName}` : ""}
        </T>
        <View style={{ backgroundColor: c.surfaceAlt, borderRadius: radius.lg, padding: 14, minHeight: 90 }}>
          {preview ? (
            <View style={{ maxWidth: "90%", alignSelf: "flex-start", backgroundColor: c.surface, borderRadius: 16, borderTopLeftRadius: 4, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: c.border }}>
              <T selectable>{preview}</T>
            </View>
          ) : (
            <Row gap={6}>
              <Icon name="message-square" size={15} color={c.textFaint} />
              <T variant="small" color="faint">
                Your message will appear here.
              </T>
            </Row>
          )}
        </View>
      </Card>

      {/* ── Step 3: send ── */}
      <Card style={{ gap: 12 }}>
        <StepTitle step={3} title="Send" />
        {pairedDevices.length === 0 ? (
          <Banner tone="warning" icon="smartphone" message="No phone is paired yet. You can still queue SMS; they go out as soon as a phone connects.">
            <Button title="Add a phone" size="sm" variant="outline" onPress={onAddPhone} />
          </Banner>
        ) : onlineDevices.length === 0 ? (
          <Banner tone="warning" message="No phone is online right now. SMS will wait in the queue until the gateway app is running." />
        ) : null}

        <Row gap={10}>
          <Figure label="People" value={formatNumber(recipients.length)} icon="users" />
          <Figure label="SMS parts" value={formatNumber(sizing.parts)} icon="message-square" />
        </Row>
        <Select label="Send from" icon="smartphone" value={deviceId} options={deviceOptions} onChange={setDeviceId} title="Send from" searchable={false} />

        <Button
          title={`Send to ${formatNumber(recipients.length)} ${recipients.length === 1 ? "person" : "people"}`}
          icon="send"
          size="lg"
          block
          disabled={!canSend || problems.length > 0}
          onPress={() => setConfirming(true)}
        />

        {!canSend ? (
          <T variant="small" color="danger">
            Your role can view Bulk SMS but cannot send.
          </T>
        ) : null}
        {canSend && problems.length > 0 && (recipients.length > 0 || message.trim()) ? (
          <Row gap={6} align="flex-start">
            <Icon name="info" size={14} color={c.textMuted} style={{ marginTop: 2 }} />
            <T variant="small" color="muted" style={{ flex: 1 }}>
              {problems.join(" ")}
            </T>
          </Row>
        ) : null}
        {internationalCount > 0 ? (
          <Row gap={6} align="flex-start">
            <Icon name="globe" size={14} color={c.warningText} style={{ marginTop: 2 }} />
            <T variant="small" color="warning" style={{ flex: 1 }}>
              {internationalCount} number{internationalCount === 1 ? " is" : "s are"} outside Bangladesh and will be charged international SMS rates.
            </T>
          </Row>
        ) : null}
      </Card>

      <TeacherPickerSheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        teachers={teachers}
        categories={categories}
        loading={recipientsFetch.loading && !recipientsFetch.data}
        error={recipientsFetch.data ? "" : recipientsFetch.error}
        onRetry={recipientsFetch.retry}
        selected={selected}
        onChange={setSelected}
      />

      <Sheet
        visible={confirming}
        onClose={() => (sending ? undefined : setConfirming(false))}
        title={`Send ${formatNumber(recipients.length)} SMS?`}
        subtitle={`${formatNumber(sizing.parts)} SMS parts from ${selectedDevice ? selectedDevice.name : "any available phone"}`}
        footer={
          <Row>
            <Button title="Back" variant="secondary" disabled={sending} onPress={() => setConfirming(false)} style={{ flex: 1 }} block />
            <Button title="Yes, send" icon="send" loading={sending} onPress={() => void send()} style={{ flex: 1 }} block />
          </Row>
        }
      >
        <View style={{ backgroundColor: c.surfaceAlt, borderRadius: radius.md, padding: 12 }}>
          <T selectable>{preview}</T>
        </View>
        <Row gap={6} align="flex-start">
          <Icon name="check-circle" size={15} color={c.success} style={{ marginTop: 2 }} />
          <T variant="small" color="muted" style={{ flex: 1 }}>
            You can follow each message in History and cancel the ones still waiting.
          </T>
        </Row>
      </Sheet>
    </View>
  );
}
