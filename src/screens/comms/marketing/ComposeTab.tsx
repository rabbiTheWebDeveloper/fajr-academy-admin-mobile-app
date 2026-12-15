import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { successFeedback } from "@/lib/device";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Banner, Button, Card, Checkbox, Chip, Col, FilterRow, Icon, Input, Row, SearchBar, SectionHeader, Select, Sheet, T, Toggle, confirmAsync } from "@/ui";

import { MARKETING_TEMPLATES, applyMergeTags, type MarketingTemplate } from "@/screens/comms/marketing/templates";
import { CATEGORY_META, CATEGORY_OPTIONS, isEmail, messageText, type ComposeRecipient, type ContactCategory, type MarketingContact } from "@/screens/comms/marketing/types";

export interface ComposeDraft {
  templateKey: string;
  subject: string;
  preheader: string;
  greeting: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  campaignName: string;
  senderName: string;
  senderTitle: string;
}

export function draftFromTemplate(tpl: MarketingTemplate, keep?: Partial<ComposeDraft>): ComposeDraft {
  return {
    templateKey: tpl.key,
    subject: tpl.subject,
    preheader: tpl.preheader,
    greeting: tpl.greeting,
    body: tpl.body,
    ctaLabel: tpl.ctaLabel,
    ctaUrl: tpl.ctaUrl,
    campaignName: keep?.campaignName ?? "",
    senderName: keep?.senderName ?? "",
    senderTitle: keep?.senderTitle ?? "Partnerships & Business Development",
  };
}

interface Props {
  fromEmail: string;
  defaultSenderName: string;
  contacts: MarketingContact[];
  recipients: ComposeRecipient[];
  setRecipients: React.Dispatch<React.SetStateAction<ComposeRecipient[]>>;
  draft: ComposeDraft;
  setDraft: React.Dispatch<React.SetStateAction<ComposeDraft>>;
  onSent: () => void;
}

const MERGE_TAGS = ["{{name}}", "{{company}}", "{{designation}}", "{{sender_name}}"];

/** The Compose & Send tab of Email Marketing: recipients (saved contacts or typed in), template, the letter and the send */
export function ComposeTab({ fromEmail, defaultSenderName, contacts, recipients, setRecipients, draft, setDraft, onSent }: Props) {
  const { c } = useTheme();
  const [manualEmail, setManualEmail] = useState("");
  const [manualName, setManualName] = useState("");
  const [manualCompany, setManualCompany] = useState("");
  const [manualDesignation, setManualDesignation] = useState("");
  const [manualCategory, setManualCategory] = useState<ContactCategory>("company");
  const [cc, setCc] = useState("");
  const [saveToContacts, setSaveToContacts] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [contactSearch, setContactSearch] = useState("");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "danger"; text: string; details?: string[] } | null>(null);

  const set = <K extends keyof ComposeDraft>(key: K, value: ComposeDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const filteredContacts = useMemo(() => {
    const q = contactSearch.trim().toLowerCase();
    const list = q ? contacts.filter((ct) => ct.name.toLowerCase().includes(q) || ct.email.toLowerCase().includes(q) || ct.company.toLowerCase().includes(q)) : contacts;
    return list.slice(0, 80);
  }, [contacts, contactSearch]);

  const selectedEmails = useMemo(() => new Set(recipients.map((r) => r.email)), [recipients]);

  const toggleContact = (ct: MarketingContact) => {
    setRecipients((prev) =>
      prev.some((r) => r.email === ct.email)
        ? prev.filter((r) => r.email !== ct.email)
        : [...prev, { contactId: ct._id, email: ct.email, name: ct.name, company: ct.company, designation: ct.designation, category: ct.category }],
    );
  };

  const addManual = (): ComposeRecipient | null => {
    const email = manualEmail.trim().toLowerCase();
    if (!isEmail(email)) {
      setFeedback({ tone: "danger", text: "Please enter a valid email address." });
      return null;
    }
    const rec: ComposeRecipient = { email, name: manualName.trim() || email.split("@")[0], company: manualCompany.trim(), designation: manualDesignation.trim(), category: manualCategory };
    setRecipients((prev) => (prev.some((r) => r.email === email) ? prev : [...prev, rec]));
    setManualEmail("");
    setManualName("");
    setManualCompany("");
    setManualDesignation("");
    setFeedback(null);
    return rec;
  };

  const sample = recipients[0] || { name: "Tariq Rahman", company: "Apex Global Ventures", designation: "Managing Director" };
  const ctx = { name: sample.name, company: sample.company, designation: sample.designation, senderName: draft.senderName || defaultSenderName || "Fajr Academy Team" };
  const preview = {
    subject: applyMergeTags(draft.subject || "Subject preview", ctx),
    greeting: applyMergeTags(draft.greeting, ctx),
    body: messageText({ textBody: "", htmlBody: applyMergeTags(draft.body || "Start writing your message...", ctx).replace(/\n/g, "<br/>"), snippet: "" }),
  };

  const send = async () => {
    setFeedback(null);
    const finalRecipients = [...recipients];
    const pending = manualEmail.trim().toLowerCase();
    if (pending && isEmail(pending) && !finalRecipients.some((r) => r.email === pending)) {
      finalRecipients.push({ email: pending, name: manualName.trim() || pending.split("@")[0], company: manualCompany.trim(), designation: manualDesignation.trim(), category: manualCategory });
    }
    if (!finalRecipients.length) return setFeedback({ tone: "danger", text: "Please add at least one recipient email address." });
    if (!draft.subject.trim()) return setFeedback({ tone: "danger", text: "Please enter an email subject." });
    if (!draft.body.trim()) return setFeedback({ tone: "danger", text: "Please write your email message." });

    const ok = await confirmAsync({
      title: "Send email?",
      message: `This will send ${finalRecipients.length} personalized email${finalRecipients.length === 1 ? "" : "s"} from ${fromEmail}.`,
      confirmText: "Send",
    });
    if (!ok) return;

    setSending(true);
    try {
      const data = await api.post<{ success: boolean; message?: string; results?: { email: string; status: string; error?: string }[] }>(
        "/api/admin/email-marketing/send",
        {
          recipients: finalRecipients,
          cc: cc.split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean),
          subject: draft.subject,
          preheader: draft.preheader,
          greeting: draft.greeting,
          body: draft.body,
          ctaLabel: draft.ctaLabel,
          ctaUrl: draft.ctaUrl,
          templateKey: draft.templateKey,
          campaignName: draft.campaignName,
          senderName: draft.senderName || defaultSenderName,
          senderTitle: draft.senderTitle,
          saveToContacts,
        },
        { timeoutMs: 5 * 60_000 },
      );
      if (!data.success) {
        setFeedback({
          tone: "danger",
          text: data.message || "Failed to send email.",
          details: (data.results || []).filter((r) => r.status === "failed").map((r) => `${r.email}: ${r.error}`),
        });
        return;
      }
      successFeedback();
      setFeedback({ tone: "success", text: data.message || "Email sent successfully!" });
      setRecipients([]);
      setManualEmail("");
      setManualName("");
      setManualCompany("");
      setManualDesignation("");
      onSent();
    } catch (e) {
      const details = (e as { data?: { results?: { email: string; status: string; error?: string }[] } })?.data?.results;
      setFeedback({ tone: "danger", text: errorMessage(e, "Failed to send email."), details: details?.filter((r) => r.status === "failed").map((r) => `${r.email}: ${r.error}`) });
    } finally {
      setSending(false);
    }
  };

  return (
    <Col gap={16}>
      <Card>
        <SectionHeader title="Recipients" subtitle={`${recipients.length} selected · sent one by one from ${fromEmail}`} icon="users" />
        {recipients.length ? (
          <Row gap={6} wrap style={{ marginBottom: 10 }}>
            {recipients.map((r) => (
              <Pressable key={r.email} onPress={() => setRecipients((prev) => prev.filter((x) => x.email !== r.email))} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: c.primarySoft }}>
                <T variant="caption" color="primary" numberOfLines={1} style={{ maxWidth: 200 }}>
                  {r.name || r.email}
                  {r.company ? ` · ${r.company}` : ""}
                </T>
                <Icon name="x" size={13} color={c.primary} />
              </Pressable>
            ))}
          </Row>
        ) : (
          <T variant="small" color="muted" style={{ marginBottom: 10 }}>
            No recipients yet. Pick saved contacts or type an address below.
          </T>
        )}
        <Row gap={8}>
          <Button title="Pick Contacts" icon="user-plus" variant="outline" size="sm" onPress={() => setPickerOpen(true)} style={{ flex: 1 }} />
          {recipients.length ? <Button title="Clear" icon="x" variant="ghost" size="sm" onPress={() => setRecipients([])} /> : null}
        </Row>
        <Col gap={10} style={{ marginTop: 14 }}>
          <Input label="Email address" value={manualEmail} onChangeText={setManualEmail} placeholder="ceo@company.com" keyboardType="email-address" autoCapitalize="none" icon="mail" />
          <Row gap={10} align="flex-start">
            <View style={{ flex: 1 }}>
              <Input label="Name" value={manualName} onChangeText={setManualName} placeholder="Contact name" />
            </View>
            <View style={{ flex: 1 }}>
              <Input label="Company" value={manualCompany} onChangeText={setManualCompany} placeholder="Company" />
            </View>
          </Row>
          <Row gap={10} align="flex-start">
            <View style={{ flex: 1 }}>
              <Input label="Designation" value={manualDesignation} onChangeText={setManualDesignation} placeholder="CEO, Founder…" />
            </View>
            <View style={{ flex: 1 }}>
              <Select<ContactCategory> label="Category" value={manualCategory} onChange={setManualCategory} options={CATEGORY_OPTIONS} />
            </View>
          </Row>
          <Button title="Add Recipient" icon="plus" variant="secondary" size="sm" onPress={() => void addManual()} disabled={!manualEmail.trim()} />
          <Input label="CC (optional)" value={cc} onChangeText={setCc} placeholder="a@x.com, b@y.com" autoCapitalize="none" keyboardType="email-address" />
          <Toggle value={saveToContacts} onChange={setSaveToContacts} label="Save new recipients to contacts" />
        </Col>
      </Card>

      <Card>
        <SectionHeader title="Template" subtitle="Ready-made executive letters; edit freely below" icon="file-text" />
        <FilterRow>
          {MARKETING_TEMPLATES.map((tpl) => (
            <Chip key={tpl.key} label={tpl.name} selected={draft.templateKey === tpl.key} onPress={() => setDraft((d) => draftFromTemplate(tpl, d))} />
          ))}
        </FilterRow>
      </Card>

      <Card>
        <SectionHeader title="Message" subtitle="Merge tags are filled in for each recipient" icon="edit-3" />
        <Col gap={10}>
          <Input label="Subject" required value={draft.subject} onChangeText={(v) => set("subject", v)} />
          <Input label="Preheader" value={draft.preheader} onChangeText={(v) => set("preheader", v)} hint="The grey preview line shown in the inbox" />
          <Input label="Greeting" value={draft.greeting} onChangeText={(v) => set("greeting", v)} />
          <Input label="Body" required value={draft.body} onChangeText={(v) => set("body", v)} multiline numberOfLines={10} hint="Blank lines start a new paragraph; lines starting with • become a list. Simple HTML like <strong> works." />
          <FilterRow>
            {MERGE_TAGS.map((tag) => (
              <Chip key={tag} label={tag} icon="plus" onPress={() => set("body", draft.body ? `${draft.body}${draft.body.endsWith(" ") ? "" : " "}${tag}` : tag)} />
            ))}
          </FilterRow>
          <Row gap={10} align="flex-start">
            <View style={{ flex: 1 }}>
              <Input label="Button label" value={draft.ctaLabel} onChangeText={(v) => set("ctaLabel", v)} placeholder="Optional" />
            </View>
            <View style={{ flex: 1 }}>
              <Input label="Button link" value={draft.ctaUrl} onChangeText={(v) => set("ctaUrl", v)} placeholder="https://" autoCapitalize="none" keyboardType="url" />
            </View>
          </Row>
          <Input label="Campaign name" value={draft.campaignName} onChangeText={(v) => set("campaignName", v)} placeholder="e.g. Q1 Corporate Outreach" icon="flag" />
          <Row gap={10} align="flex-start">
            <View style={{ flex: 1 }}>
              <Input label="Sender name" value={draft.senderName} onChangeText={(v) => set("senderName", v)} placeholder={defaultSenderName} />
            </View>
            <View style={{ flex: 1 }}>
              <Input label="Sender title" value={draft.senderTitle} onChangeText={(v) => set("senderTitle", v)} />
            </View>
          </Row>
        </Col>
      </Card>

      <Card>
        <SectionHeader title="Preview" subtitle={`As ${sample.name} would read it`} icon="eye" />
        <View style={{ borderRadius: radius.md, borderWidth: 1, borderColor: c.border, padding: 14, backgroundColor: c.surfaceAlt, gap: 8 }}>
          <T variant="caption" color="faint">
            From: {draft.senderName || defaultSenderName} &lt;{fromEmail}&gt;
          </T>
          <T variant="bodyStrong">{preview.subject}</T>
          {preview.greeting ? <T variant="smallStrong">{preview.greeting}</T> : null}
          <T variant="small">{preview.body}</T>
          {draft.ctaLabel && draft.ctaUrl ? <Badge label={`${draft.ctaLabel} →`} tone="primary" solid style={{ alignSelf: "flex-start" }} /> : null}
          <T variant="caption" color="muted">
            {ctx.senderName} · {draft.senderTitle} · Fajr Academy
          </T>
        </View>
      </Card>

      {feedback ? (
        <Banner tone={feedback.tone} message={feedback.text} onClose={() => setFeedback(null)}>
          {feedback.details?.length ? (
            <Col gap={2}>
              {feedback.details.map((d) => (
                <T key={d} variant="caption" color="danger">
                  {d}
                </T>
              ))}
            </Col>
          ) : null}
        </Banner>
      ) : null}

      <Button title={sending ? "Sending…" : `Send ${recipients.length > 1 ? `${recipients.length} Emails` : "Email"}`} icon="send" loading={sending} onPress={() => void send()} block size="lg" />

      <Sheet visible={pickerOpen} onClose={() => setPickerOpen(false)} title="Pick contacts" subtitle={`${recipients.length} selected`} full footer={<Button title="Done" onPress={() => setPickerOpen(false)} block />}>
        <SearchBar value={contactSearch} onChangeText={setContactSearch} placeholder="Search name, email or company" style={{ marginBottom: 10 }} />
        {filteredContacts.length === 0 ? (
          <T variant="small" color="muted">
            No saved contacts match.
          </T>
        ) : (
          <Col gap={4}>
            {filteredContacts.map((ct) => (
              <Checkbox
                key={ct._id}
                checked={selectedEmails.has(ct.email)}
                onChange={() => toggleContact(ct)}
                label={`${ct.name}${ct.company ? ` · ${ct.company}` : ""}`}
                description={`${ct.email} · ${CATEGORY_META[ct.category]?.label ?? "Other"}${ct.status === "unsubscribed" ? " · unsubscribed" : ""}`}
              />
            ))}
          </Col>
        )}
      </Sheet>
    </Col>
  );
}
