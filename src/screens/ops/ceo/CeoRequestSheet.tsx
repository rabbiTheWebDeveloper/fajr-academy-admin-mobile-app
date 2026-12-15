import React, { useEffect, useState } from "react";
import { View } from "react-native";

import { api } from "@/api/client";
import { callPhone, copyText, openExternal, openWhatsApp } from "@/lib/device";
import { formatDateTime } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Avatar, Badge, Button, ButtonRow, Card, Icon, Input, Row, Select, Sheet, T, confirmAsync, toast } from "@/ui";

import { DENIED_MESSAGE, STATUS_OPTIONS, statusMeta, teacherAvatar, typeMeta, type CeoRequest, type CeoRequestReply } from "@/screens/ops/ceo/ceo-types";
import { deniedText } from "@/screens/ops/lib/useKeepSessionFetch";
import { whatsAppNumber } from "@/screens/ops/lib/phone";

interface CeoRequestSheetProps {
  request: CeoRequest | null;
  onClose: () => void;
  canUpdate: boolean;
  canDelete: boolean;
  onSaved: (request: CeoRequest) => void;
  onDeleted: (id: string) => void;
}

/** The website's detail panel: teacher, message, earlier response, and the response / status form */
export function CeoRequestSheet({ request, onClose, canUpdate, canDelete, onSaved, onDeleted }: CeoRequestSheetProps) {
  const { c } = useTheme();
  const [response, setResponse] = useState("");
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const requestKey = request?._id;
  // Each request opens with its own saved response. The status field stays empty ("unchanged") until a status
  // is picked, so it follows the request's live status: opening a pending request marks it seen after the sheet
  // is already open, and saving must then send "seen" for the server to mark the answered request responded.
  useEffect(() => {
    setResponse(request?.adminResponse || "");
    setStatus("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  if (!request) return null;

  const type = typeMeta(request.type);
  const st = statusMeta(request.status);

  const save = async () => {
    setSaving(true);
    try {
      const reply = await api.patch<CeoRequestReply>("/api/admin/ceo-requests", { id: request._id, status: status || request.status, adminResponse: response }, { keepSessionOn401: true });
      // The saved request becomes the one on show, so the field goes back to following its status
      onSaved(reply.request);
      setStatus("");
      toast.success("Response saved successfully!");
    } catch (e) {
      toast.error(deniedText(e, DENIED_MESSAGE));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    const ok = await confirmAsync({ title: "Delete this request?", message: `${request.requestId} · ${request.subject}`, confirmText: "Delete", destructive: true });
    if (!ok) return;
    setDeleting(true);
    try {
      await api.delete("/api/admin/ceo-requests", { id: request._id }, undefined, { keepSessionOn401: true });
      toast.success("Request deleted");
      onDeleted(request._id);
    } catch (e) {
      toast.error(deniedText(e, "Failed to delete request"));
    } finally {
      setDeleting(false);
    }
  };

  const footer =
    canUpdate || canDelete ? (
      <Row>
        {canDelete ? <Button title="Delete" icon="trash-2" variant="dangerSoft" loading={deleting} disabled={saving} onPress={() => void remove()} style={{ flex: canUpdate ? 0 : 1 }} block={!canUpdate} /> : null}
        {canUpdate ? <Button title="Save response & status" icon="send" block loading={saving} disabled={deleting} onPress={() => void save()} style={{ flex: 1 }} /> : null}
      </Row>
    ) : undefined;

  return (
    <Sheet visible onClose={onClose} full title={request.subject} subtitle={`${request.requestId} · ${formatDateTime(request.createdAt)}`} footer={footer}>
      <Row gap={6} wrap>
        <Badge label={type.label} tone={type.tone} icon={type.icon} />
        <Badge label={st.label} tone={st.tone} icon={st.icon} />
      </Row>

      <Card padding={14} style={{ gap: 12 }}>
        <Row gap={12}>
          <Avatar uri={teacherAvatar(request)} name={request.teacherName} size={46} />
          <View style={{ flex: 1 }}>
            <T variant="label" color="faint">
              Teacher information
            </T>
            <T variant="bodyStrong">{request.teacherName}</T>
            {request.teacherDesignation ? (
              <T variant="small" color="muted">
                {request.teacherDesignation}
              </T>
            ) : null}
          </View>
        </Row>
        {request.teacherEmail ? (
          <Row gap={8}>
            <Icon name="mail" size={14} color={c.textFaint} />
            <T variant="small" color="primary" numberOfLines={1} style={{ flex: 1 }} onPress={() => void openExternal(`mailto:${request.teacherEmail}`)}>
              {request.teacherEmail}
            </T>
            <Button title="Copy" variant="ghost" size="sm" onPress={() => void copyText(request.teacherEmail, "Email copied")} />
          </Row>
        ) : null}
        {request.teacherPhone ? (
          <Row gap={8}>
            <Icon name="phone" size={14} color={c.textFaint} />
            <T variant="small" style={{ flex: 1 }} selectable>
              {request.teacherPhone}
            </T>
            <ButtonRow>
              <Button title="Call" icon="phone" variant="outline" size="sm" onPress={() => void callPhone(request.teacherPhone)} />
              <Button title="WhatsApp" icon="message-circle" variant="outline" size="sm" onPress={() => void openWhatsApp(whatsAppNumber(request.teacherPhone))} />
            </ButtonRow>
          </Row>
        ) : null}
      </Card>

      <View style={{ gap: 8 }}>
        <T variant="label" color="faint">
          Message
        </T>
        <View style={{ padding: 14, borderRadius: radius.lg, backgroundColor: c.surfaceAlt, borderWidth: 1, borderColor: c.border }}>
          <T variant="body" selectable style={{ lineHeight: 21 }}>
            {request.message}
          </T>
        </View>
      </View>

      {request.adminResponse ? (
        <Card tone="success" padding={14} style={{ gap: 6 }}>
          <T variant="label" color="success">
            Previous response{request.respondedBy ? ` — ${request.respondedBy}` : ""}
          </T>
          <T variant="body" color="success" selectable>
            {request.adminResponse}
          </T>
          {request.respondedAt ? (
            <T variant="caption" color="success">
              {formatDateTime(request.respondedAt)}
            </T>
          ) : null}
        </Card>
      ) : null}

      {canUpdate ? (
        <>
          <Select label="Update status" value={status || request.status} options={STATUS_OPTIONS.map((s) => ({ value: s, label: statusMeta(s).label }))} onChange={setStatus} />
          <Input label="Write response" value={response} onChangeText={setResponse} multiline placeholder="Type your response to the teacher here…" hint="Saving a response marks a seen or in-review request as responded." />
        </>
      ) : null}
    </Sheet>
  );
}
