import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";

import { ApiError, api, errorMessage } from "@/api/client";
import { successFeedback } from "@/lib/device";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Banner, Button, Card, Icon, IconChip, Input, Row, SectionHeader, Select, T, confirmAsync, toast, type Option } from "@/ui";

import { EMAIL_TEMPLATES, RECIPIENT_GROUPS, TEMPLATE_TONES, type RecipientType } from "@/screens/comms/emails/templates";
import { looksLikeEmail, type EmailSendReply, type FormMessage } from "@/screens/comms/emails/types";

/** A broadcast is sent one email at a time on the server, so the app waits much longer than for a normal call */
const BROADCAST_TIMEOUT_MS = 5 * 60_000;

const TEMPLATE_OPTIONS: Option<string>[] = [{ value: "", label: "Blank Email" }, ...Object.entries(EMAIL_TEMPLATES).map(([key, template]) => ({ value: key, label: template.label }))];

/**
 * The Compose tab of Email Management: who gets it, an optional ready-made template, subject and body.
 * The body goes to the server as typed, as on the website: the server wraps it in the academy's email
 * design and treats it as HTML. `onSent` runs after every send the server answered, even one where every
 * address failed, so the Sent Logs page and the counts above it show the new rows.
 */
export function ComposeTab({ onSent }: { onSent: () => void }) {
  const { c } = useTheme();
  const [recipientType, setRecipientType] = useState<RecipientType>("custom");
  const [customEmail, setCustomEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [sending, setSending] = useState(false);
  const [sendMsg, setSendMsg] = useState<FormMessage | null>(null);

  const group = useMemo(() => RECIPIENT_GROUPS.find((g) => g.value === recipientType) ?? RECIPIENT_GROUPS[0], [recipientType]);

  const applyTemplate = (key: string) => {
    setSelectedTemplate(key);
    const template = key ? EMAIL_TEMPLATES[key] : null;
    setSubject(template ? template.subject : "");
    setEmailBody(template ? template.body : "");
  };

  const clearAll = () => {
    setSubject("");
    setEmailBody("");
    setCustomEmail("");
    setSelectedTemplate("");
    setSendMsg(null);
  };

  const fail = (text: string) => setSendMsg({ type: "error", text });

  const send = async () => {
    setSendMsg(null);
    if (!subject.trim() || !emailBody.trim()) return fail("Subject and message body are required.");
    if (recipientType === "custom") {
      if (!customEmail.trim()) return fail("Please enter a recipient email address.");
      if (!looksLikeEmail(customEmail)) return fail("Please enter a valid email address.");
    } else {
      // One tap here reaches a whole group, so the phone asks once more
      const ok = await confirmAsync({
        title: `Send to ${group.label.toLowerCase()}?`,
        message: `"${subject.trim()}" will be emailed to every active ${recipientType === "staff" ? "staff member" : recipientType.slice(0, -1)} in the system.`,
        confirmText: "Send",
      });
      if (!ok) return;
    }

    setSending(true);
    try {
      const reply = await api.post<EmailSendReply>(
        "/api/admin/emails",
        { recipientType, customEmail, subject, body: emailBody },
        { timeoutMs: recipientType === "custom" ? undefined : BROADCAST_TIMEOUT_MS }
      );
      const text = reply.message || "Email sent.";
      // The server answers "success" even when every address bounced. Keep the draft in that case, but still
      // reload the log and show it (as the website does for every "success" reply): each failed address is
      // written there with its reason.
      if ((reply.successCount ?? 1) === 0 && (reply.failCount ?? 0) > 0) {
        fail(`${text} Your draft is kept; Sent Logs shows why each address failed.`);
        toast.error(text);
        onSent();
        return;
      }
      successFeedback();
      toast.success(text);
      clearAll();
      setSendMsg({ type: "success", text });
      onSent();
    } catch (e) {
      const text =
        e instanceof ApiError && e.isNetwork && recipientType !== "custom"
          ? "No answer from the server yet. A broadcast to a whole group can take several minutes: check Sent Logs before sending it again."
          : errorMessage(e, "Failed to send email.");
      fail(text);
      toast.error(text);
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={{ gap: 16 }}>
      <Card padding={12}>
        <SectionHeader title="Recipient Group" subtitle="Choose who receives this email" style={{ paddingHorizontal: 4, marginBottom: 8 }} />
        <View style={{ gap: 6 }}>
          {RECIPIENT_GROUPS.map((option) => {
            const active = option.value === recipientType;
            return (
              <Pressable
                key={option.value}
                onPress={() => setRecipientType(option.value)}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                android_ripple={{ color: c.border }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  minHeight: 54,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: radius.md,
                  borderWidth: 1,
                  borderColor: active ? c.primary : "transparent",
                  backgroundColor: active ? c.primarySoft : "transparent",
                }}
              >
                <IconChip icon={option.icon} tone={active ? "primary" : "neutral"} size={34} />
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong" color={active ? "primary" : "text"}>
                    {option.label}
                  </T>
                  <T variant="caption" color="faint" numberOfLines={2}>
                    {option.description}
                  </T>
                </View>
                {active ? <Icon name="check-circle" size={18} color={c.primary} /> : null}
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card>
        <Select
          label="Email Templates"
          hint="Pre-written templates. Choosing one replaces the subject and message below."
          title="Email Templates"
          icon="zap"
          value={selectedTemplate}
          options={TEMPLATE_OPTIONS}
          onChange={applyTemplate}
          searchable={false}
        />
        {selectedTemplate ? (
          <Row gap={6} style={{ marginTop: 10 }}>
            <IconChip icon="zap" tone={TEMPLATE_TONES[selectedTemplate] ?? "primary"} size={26} />
            <T variant="small" color="muted" style={{ flex: 1 }}>
              Replace every [bracketed] part with the real details before sending.
            </T>
          </Row>
        ) : null}
      </Card>

      <Card style={{ gap: 14 }}>
        <Row gap={12}>
          <IconChip icon={group.icon} tone="primary" />
          <View style={{ flex: 1 }}>
            <T variant="title">New Email Composition</T>
            <T variant="small" color="muted">
              To:{" "}
              <T variant="smallStrong" color="primary">
                {group.label}
              </T>
            </T>
          </View>
        </Row>

        {recipientType === "custom" ? (
          <Input
            label="Recipient Email Address"
            required
            icon="mail"
            placeholder="recipient@example.com"
            value={customEmail}
            onChangeText={setCustomEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
        ) : (
          <Banner tone="warning" icon="shield" message={`This will send an email to all active ${recipientType} in the system. Please double-check the content before sending.`} />
        )}

        <Input label="Subject Line" required placeholder="Enter a clear and descriptive subject..." value={subject} onChangeText={setSubject} />

        <Input
          label="Message Body"
          required
          multiline
          placeholder="Write your message here. You can use HTML tags for formatting…"
          value={emailBody}
          onChangeText={setEmailBody}
          autoCapitalize="sentences"
          hint={`${emailBody.length} characters · HTML supported: use <p> or <br> for new lines, plain line breaks are not kept in the email`}
        />

        {sendMsg ? <Banner tone={sendMsg.type === "success" ? "success" : "danger"} message={sendMsg.text} onClose={() => setSendMsg(null)} /> : null}

        <Row justify="space-between">
          <Button title="Clear All" variant="ghost" onPress={clearAll} disabled={sending} />
          <Button title={sending ? "Sending…" : "Send Email"} icon="send" loading={sending} onPress={() => void send()} />
        </Row>
      </Card>
    </View>
  );
}
