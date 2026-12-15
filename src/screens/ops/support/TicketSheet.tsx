import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, TextInput, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { copyText, openExternal } from "@/lib/device";
import { formatDate, formatDateTime, titleCase } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Avatar, Badge, Button, ButtonRow, Card, Icon, IconChip, Input, Row, Select, Sheet, StarRating, T, toast } from "@/ui";

import { AssignStaffSheet } from "@/screens/ops/support/AssignStaffSheet";
import { STATUS_CHOICES, displayStatus, isFinal, statusTone, type RawTicketReply, type SupportAssignee, type SupportTicket, type TicketMessage } from "@/screens/ops/support/support-types";

interface TicketSheetProps {
  ticket: SupportTicket | null;
  onClose: () => void;
  users: SupportAssignee[];
  /** Apply a change to the ticket in the list straight away */
  onChange: (id: string, patch: Partial<SupportTicket>) => void;
  /** Quietly reload the list after a change */
  onSaved: () => void;
}

/**
 * The website's ticket modal: assignment, the problem, the admin resolution note, the teacher's rating and the
 * conversation. Its controls are offered to everyone, as on the website (the routes check only the sign-in).
 */
export function TicketSheet({ ticket, onClose, users, onChange, onSaved }: TicketSheetProps) {
  const { c } = useTheme();
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState("");
  const [resolution, setResolution] = useState("");
  const [assignOpen, setAssignOpen] = useState(false);

  const ticketId = ticket?.id;
  const savedNote = ticket?.resolutionNote || "";
  // A new ticket on show starts with its own saved note and an empty reply box
  useEffect(() => {
    setResolution(savedNote);
    setReply("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticketId]);

  if (!ticket) return null;

  const final = isFinal(ticket.status);
  const assigneeName = ticket.assignedToName || ticket.assignedToUser?.fullName || "";
  const messages = ticket.messages || [];

  const patch = async (body: Record<string, unknown>, local: Partial<SupportTicket>, done?: string) => {
    setBusy(true);
    try {
      const res = await api.patch<RawTicketReply>("/api/support", { id: ticket.id, ...body });
      if (body.assignedTo !== undefined) {
        const raw = res.ticket?.assignedTo;
        const populated = raw && typeof raw === "object" ? raw : null;
        local = {
          ...local,
          assignedToName: res.ticket?.assignedToName || "",
          assignedToUser: populated ? { id: String(populated._id ?? ""), fullName: populated.fullName ?? "", email: populated.email ?? "", role: populated.role ?? "" } : null,
        };
      }
      onChange(ticket.id, local);
      if (done) toast.success(done);
      onSaved();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const setStatus = (status: string) => void patch({ status }, { status: displayStatus(status) }, `Ticket marked ${displayStatus(status)}`);
  const assign = (userId: string) => void patch({ assignedTo: userId }, { assignedTo: userId }, userId ? "Coordinator assigned" : "Ticket unassigned");
  const saveNote = () => {
    if (!resolution.trim()) return;
    void patch({ resolutionNote: resolution.trim() }, { resolutionNote: resolution.trim() }, "Feedback note saved successfully!");
  };
  const resolveWithNote = () => void patch({ status: "resolved", resolutionNote: resolution.trim() }, { status: "Resolved", resolutionNote: resolution.trim() }, "Ticket resolved with feedback note!");

  const sendReply = async () => {
    const content = reply.trim();
    if (!content || busy) return;
    setBusy(true);
    try {
      const res = await api.post<RawTicketReply>("/api/support/reply", { ticketId: ticket.id, content });
      const list = res.ticket?.messages || [];
      const newest = list[list.length - 1];
      setReply("");
      // The server moves a ticket to "in progress" whenever someone replies
      onChange(ticket.id, { status: "In Progress", messages: newest ? [...messages, newest] : messages });
      onSaved();
    } catch (e) {
      toast.error(errorMessage(e, "Could not send the message"));
    } finally {
      setBusy(false);
    }
  };

  // The reply box shows while the ticket is not resolved or closed, as on the website
  const composer = !final ? (
    <Row gap={8} align="flex-end">
      <TextInput
        value={reply}
        onChangeText={setReply}
        multiline
        placeholder="Type a message to the user…"
        placeholderTextColor={c.placeholder}
        accessibilityLabel="Send follow-up message"
        style={{ flex: 1, minHeight: 46, maxHeight: 120, paddingHorizontal: 14, paddingVertical: 11, borderRadius: radius.lg, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.inputBg, color: c.text, fontSize: 14, textAlignVertical: "center" }}
      />
      <Pressable
        onPress={() => void sendReply()}
        disabled={!reply.trim() || busy}
        accessibilityRole="button"
        accessibilityLabel="Send message"
        style={{ width: 46, height: 46, borderRadius: radius.lg, alignItems: "center", justifyContent: "center", backgroundColor: c.primary, opacity: !reply.trim() || busy ? 0.4 : 1 }}
      >
        {busy ? <ActivityIndicator size="small" color="#ffffff" /> : <Icon name="send" size={19} color="#ffffff" />}
      </Pressable>
    </Row>
  ) : undefined;

  return (
    <Sheet visible onClose={onClose} full title={ticket.subject} subtitle={`#${ticket.ticketId} · ${titleCase(ticket.category)}`} footer={composer}>
      <Row gap={6} wrap>
        <Badge label={ticket.status} tone={statusTone(ticket.status)} />
        <Badge label={`${ticket.priority} priority`} tone="neutral" />
        <Badge label={titleCase(ticket.category)} tone="neutral" icon="tag" />
      </Row>

      {/* Who raised it and who handles it */}
      <Card padding={14} style={{ gap: 12 }}>
        <View style={{ gap: 2 }}>
          <T variant="label" color="faint">
            Raised by
          </T>
          <T variant="bodyStrong">
            {ticket.student || ticket.raisedByName}
            <T variant="small" color="muted">{`  (${ticket.raisedByModel || "Teacher"})`}</T>
          </T>
          {ticket.raisedByEmail ? (
            <Pressable
              onPress={() => void copyText(ticket.raisedByEmail as string, "Email copied")}
              accessibilityRole="button"
              accessibilityLabel={`Copy ${ticket.raisedByEmail}`}
              style={{ minHeight: 40, justifyContent: "center", alignSelf: "flex-start", maxWidth: "100%" }}
            >
              <Row gap={5}>
                <Icon name="copy" size={11} color={c.textFaint} />
                <T variant="small" color="primary" numberOfLines={1} style={{ flexShrink: 1 }}>
                  {ticket.raisedByEmail}
                </T>
              </Row>
            </Pressable>
          ) : null}
          <T variant="caption" color="faint">
            Opened {formatDateTime(ticket.createdAt)}
          </T>
        </View>
        <View style={{ height: 1, backgroundColor: c.border }} />
        <Row gap={10}>
          {assigneeName ? <Avatar name={assigneeName} size={34} /> : <IconChip icon="user-x" tone="warning" size={34} />}
          <View style={{ flex: 1 }}>
            <T variant="label" color="faint">
              Coordinator / staff
            </T>
            <T variant="bodyStrong" color={assigneeName ? "text" : "warning"} numberOfLines={1}>
              {assigneeName || "Unassigned"}
            </T>
            {ticket.assignedToUser?.role ? (
              <T variant="caption" color="faint" numberOfLines={1}>
                {ticket.assignedToUser.role}
                {ticket.assignedToUser.email ? ` · ${ticket.assignedToUser.email}` : ""}
              </T>
            ) : null}
          </View>
          <Button title={assigneeName ? "Change" : "Assign"} icon="user-check" variant="outline" size="sm" disabled={busy} onPress={() => setAssignOpen(true)} />
        </Row>
      </Card>

      {/* Status: the website's footer controls */}
      <Card padding={14} style={{ gap: 10 }}>
        <Select label="Update status" value={ticket.status} options={STATUS_CHOICES.map((s) => ({ value: s, label: s }))} onChange={setStatus} disabled={busy} />
        <ButtonRow>
          {ticket.status !== "Resolved" ? <Button title="Mark resolved" icon="check-circle" variant="success" size="sm" disabled={busy} onPress={() => setStatus("resolved")} /> : null}
          {ticket.status !== "Closed" ? <Button title="Close ticket" icon="lock" variant="secondary" size="sm" disabled={busy} onPress={() => setStatus("closed")} /> : null}
        </ButtonRow>
      </Card>

      <View style={{ padding: 14, borderRadius: radius.lg, backgroundColor: c.primarySoft, gap: 6 }}>
        <Row gap={6}>
          <Icon name="file-text" size={13} color={c.primaryText} />
          <T variant="label" color="primary">
            Submitted problem / description
          </T>
        </Row>
        <T variant="body" selectable style={{ lineHeight: 21 }}>
          {ticket.description || ticket.notes || "No description provided."}
        </T>
      </View>

      {/* Admin resolution note, shown to the teacher in their helpdesk */}
      <Card tone="success" padding={14} style={{ gap: 10 }}>
        <Row gap={10} align="flex-start">
          <IconChip icon="star" tone="success" size={32} />
          <View style={{ flex: 1 }}>
            <T variant="bodyStrong">Admin resolution note & feedback</T>
            <T variant="small" color="muted">
              Shown to the teacher inside their helpdesk as soon as it is saved.
            </T>
          </View>
          {ticket.resolutionNote ? <Badge label="Feedback active" tone="success" /> : null}
        </Row>
        <Input value={resolution} onChangeText={setResolution} multiline placeholder="Resolution details, explanation, or instructions for the teacher…" accessibilityLabel="Resolution note" />
        <ButtonRow>
          <Button title="Save feedback note" variant="outline" size="sm" disabled={busy || !resolution.trim()} onPress={saveNote} />
          {ticket.status !== "Resolved" ? <Button title="Resolve & send feedback" icon="check-circle" variant="success" size="sm" disabled={busy} onPress={resolveWithNote} /> : null}
        </ButtonRow>
      </Card>

      {ticket.feedback?.rating ? (
        <Card tone="warning" padding={14} style={{ gap: 8 }}>
          <Row justify="space-between" align="flex-start">
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">Teacher satisfaction feedback</T>
              <T variant="caption" color="muted">
                {ticket.feedback.submittedAt ? `Submitted on ${formatDate(ticket.feedback.submittedAt)}` : "Recorded in system"}
              </T>
            </View>
            <T variant="mono" color="warning">
              {ticket.feedback.rating}/5
            </T>
          </Row>
          <StarRating value={ticket.feedback.rating} readOnly size={20} />
          {ticket.feedback.comment ? (
            <T variant="body" color="muted" style={{ fontStyle: "italic" }}>
              “{ticket.feedback.comment}”
            </T>
          ) : null}
        </Card>
      ) : null}

      <View style={{ gap: 10 }}>
        <Row gap={10}>
          <T variant="label" color="faint">
            Conversation ({messages.length})
          </T>
          <View style={{ flex: 1, height: 1, backgroundColor: c.border }} />
        </Row>
        {messages.length === 0 ? (
          <T variant="small" color="faint" center style={{ fontStyle: "italic", paddingVertical: 12 }}>
            No additional chat replies yet.
          </T>
        ) : (
          messages.map((message, index) => <Bubble key={message._id || index} message={message} />)
        )}
        {final ? (
          <T variant="caption" color="faint" center>
            This ticket is {ticket.status.toLowerCase()}, so no more messages can be sent from here.
          </T>
        ) : null}
      </View>

      {/* Rendered inside this sheet so it opens on top of it */}
      <AssignStaffSheet visible={assignOpen} onClose={() => setAssignOpen(false)} users={users} value={ticket.assignedTo || ""} onPick={assign} />
    </Sheet>
  );
}

const Bubble = React.memo(function Bubble({ message }: { message: TicketMessage }) {
  const { c } = useTheme();
  const staff = message.senderModel === "User";
  const fg = staff ? "#ffffff" : c.text;
  const files = (message.attachments || []).filter((file) => !!file.url);
  return (
    <View style={{ flexDirection: staff ? "row-reverse" : "row", alignItems: "flex-end", gap: 8 }}>
      <Avatar name={message.senderName || (staff ? "Admin" : "Teacher")} size={28} />
      <View style={{ maxWidth: "78%", alignItems: staff ? "flex-end" : "flex-start" }}>
        <T variant="caption" color="faint" numberOfLines={1} style={{ marginBottom: 3, paddingHorizontal: 4 }}>
          {message.senderName || "Support Team"} ({message.senderModel || "Staff"})
        </T>
        <View
          style={{
            paddingHorizontal: 14,
            paddingVertical: 9,
            borderRadius: 16,
            borderBottomRightRadius: staff ? 5 : 16,
            borderBottomLeftRadius: staff ? 16 : 5,
            backgroundColor: staff ? c.primary : c.surfaceAlt,
            borderWidth: staff ? 0 : 1,
            borderColor: c.border,
            gap: 6,
          }}
        >
          <T variant="body" color={fg} selectable>
            {message.content}
          </T>
          {files.map((file, index) => (
            <Pressable key={file._id || index} onPress={() => void openExternal(file.url)} accessibilityRole="link" style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4 }}>
              <Icon name="paperclip" size={13} color={fg} />
              <T variant="smallStrong" color={fg} numberOfLines={1} style={{ textDecorationLine: "underline", flexShrink: 1 }}>
                {file.title || "Attachment"}
              </T>
            </Pressable>
          ))}
        </View>
        <T variant="caption" color="faint" style={{ marginTop: 3, paddingHorizontal: 4, fontSize: 10 }}>
          {formatDateTime(message.sentAt, "")}
        </T>
      </View>
    </View>
  );
});
