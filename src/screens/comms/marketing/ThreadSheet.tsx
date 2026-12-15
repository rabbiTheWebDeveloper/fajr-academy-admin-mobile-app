import React, { useCallback, useEffect, useState } from "react";
import { View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { formatDateTime } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Banner, Button, Col, Input, LoadingView, Row, Sheet, T, toast } from "@/ui";

import { CATEGORY_META, messageText, type ThreadMessage } from "@/screens/comms/marketing/types";

interface Props {
  threadId: string | null;
  fromEmail: string;
  senderName: string;
  canReply: boolean;
  onClose: () => void;
  /** After a reply was sent, or unread replies were opened (the counts change) */
  onChanged: () => void;
}

/** One email conversation (the website's ThreadDrawer and the right side of Replies & Inbox), with a reply box */
export function ThreadSheet({ threadId, fromEmail, senderName, canReply, onClose, onChanged }: Props) {
  const { c } = useTheme();
  const [messages, setMessages] = useState<ThreadMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);

  const load = useCallback(
    async (tid: string) => {
      setLoading(true);
      setError("");
      try {
        const data = await api.get<{ success: boolean; message?: string; messages?: ThreadMessage[] }>(`/api/admin/email-marketing/threads/${encodeURIComponent(tid)}`);
        if (!data.success) throw new Error(data.message || "Failed to load conversation.");
        const list = data.messages || [];
        setMessages(list);
        if (list.some((m) => m.direction === "inbound" && !m.isRead)) onChanged();
      } catch (e) {
        setError(errorMessage(e));
      } finally {
        setLoading(false);
      }
    },
    [onChanged],
  );

  useEffect(() => {
    setReply("");
    setMessages([]);
    if (threadId) void load(threadId);
  }, [threadId, load]);

  const latest = messages[messages.length - 1];
  const first = messages[0];

  const send = async () => {
    if (!threadId || !latest || !reply.trim()) return;
    setSending(true);
    try {
      const subject = latest.subject.toLowerCase().startsWith("re:") ? latest.subject : `Re: ${latest.subject}`;
      const refs = Array.from(new Set(messages.map((m) => m.messageId).filter((id): id is string => Boolean(id))));
      // Reply to whoever wrote last when it was them; otherwise to the original recipient
      const targetEmail = latest.direction === "inbound" ? latest.fromEmail || latest.recipientEmail : latest.recipientEmail;
      const data = await api.post<{ success: boolean; message?: string }>(
        "/api/admin/email-marketing/send",
        {
          recipients: [{ email: targetEmail, name: latest.recipientName, company: latest.companyName, category: latest.recipientCategory }],
          subject,
          body: reply.trim(),
          senderName,
          threadId,
          inReplyTo: latest.messageId || undefined,
          references: refs,
          isReply: true,
          campaignName: latest.campaignName || "",
        },
        { timeoutMs: 90_000 },
      );
      if (!data.success) throw new Error(data.message || "Failed to send reply.");
      toast.success(`Reply sent from ${fromEmail}`);
      setReply("");
      await load(threadId);
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSending(false);
    }
  };

  return (
    <Sheet
      visible={!!threadId}
      onClose={onClose}
      full
      title={first?.subject || "Conversation"}
      subtitle={first ? `${first.recipientName || first.recipientEmail} · ${first.companyName || first.recipientEmail}` : undefined}
      footer={
        canReply && latest ? (
          <Col gap={8}>
            <Input value={reply} onChangeText={setReply} placeholder={`Reply to ${latest.recipientName || latest.recipientEmail}…`} multiline numberOfLines={4} />
            <Button title={sending ? "Sending…" : "Send Reply"} icon="send" loading={sending} disabled={!reply.trim()} onPress={() => void send()} block />
          </Col>
        ) : undefined
      }
    >
      {loading && !messages.length ? <LoadingView label="Loading conversation…" /> : null}
      {error ? <Banner tone="danger" message={error} /> : null}
      {first ? (
        <Row gap={6} wrap style={{ marginBottom: 10 }}>
          <Badge label={CATEGORY_META[first.recipientCategory]?.label || "Contact"} tone={CATEGORY_META[first.recipientCategory]?.tone || "neutral"} />
          {first.campaignName ? <Badge label={first.campaignName} tone="primary" icon="flag" /> : null}
          <Badge label={`${messages.length} message${messages.length === 1 ? "" : "s"}`} tone="neutral" />
        </Row>
      ) : null}
      <Col gap={10}>
        {messages.map((m) => {
          const inbound = m.direction === "inbound";
          return (
            <View
              key={m._id}
              style={{
                alignSelf: inbound ? "flex-start" : "flex-end",
                maxWidth: "92%",
                borderRadius: radius.md,
                padding: 12,
                backgroundColor: inbound ? c.surfaceAlt : c.primarySoft,
                borderWidth: 1,
                borderColor: m.status === "failed" ? c.danger : c.border,
              }}
            >
              <Row gap={6} justify="space-between">
                <T variant="smallStrong" numberOfLines={1} style={{ flex: 1 }}>
                  {inbound ? m.fromName || m.fromEmail : `You · ${m.fromName || fromEmail}`}
                </T>
                {m.status === "failed" ? <Badge label="Failed" tone="danger" /> : null}
              </Row>
              <T variant="caption" color="faint">
                {formatDateTime(m.sentAt)} · {inbound ? `to ${m.toEmail || fromEmail}` : `to ${m.recipientEmail}`}
              </T>
              <T variant="small" style={{ marginTop: 6 }} selectable>
                {messageText(m)}
              </T>
              {m.error ? (
                <T variant="caption" color="danger" style={{ marginTop: 4 }}>
                  {m.error}
                </T>
              ) : null}
            </View>
          );
        })}
      </Col>
    </Sheet>
  );
}
