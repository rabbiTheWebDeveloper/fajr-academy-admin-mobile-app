import React, { useMemo, useState } from "react";
import { View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { callPhone, copyText, openExternal } from "@/lib/device";
import { timeAgo } from "@/lib/format";
import { ActionMenu, Badge, Banner, Button, Card, Checkbox, Col, EmptyState, Input, Row, SearchBar, Select, Sheet, SkeletonList, T, confirmAsync, toast, type ActionItem } from "@/ui";

import { CATEGORY_META, CATEGORY_OPTIONS, STATUS_TONE, isEmail, type ComposeRecipient, type ContactCategory, type ContactStatus, type MarketingContact } from "@/screens/comms/marketing/types";

interface Props {
  contacts: MarketingContact[];
  loading: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  onRefresh: () => void;
  onEmailSelected: (picked: ComposeRecipient[]) => void;
}

const EMPTY_FORM = { name: "", email: "", company: "", designation: "", category: "company" as ContactCategory, status: "active" as ContactStatus, phone: "", website: "", location: "", notes: "" };

/** Contacts & Companies: the outreach address book (add, bulk paste import, edit, delete, email the selected) */
export function ContactsTab({ contacts, loading, canCreate, canUpdate, canDelete, onRefresh, onEmailSelected }: Props) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [menuFor, setMenuFor] = useState<MarketingContact | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<MarketingContact | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkCategory, setBulkCategory] = useState<ContactCategory>("company");
  const [importing, setImporting] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return contacts.filter((ct) => {
      if (category !== "all" && ct.category !== category) return false;
      if (status !== "all" && ct.status !== status) return false;
      if (!q) return true;
      return [ct.name, ct.email, ct.company, ct.designation, ct.location].some((v) => (v || "").toLowerCase().includes(q));
    });
  }, [contacts, query, category, status]);

  const allSelected = filtered.length > 0 && filtered.every((ct) => selected.has(ct._id));
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const emailSelected = () => {
    const picked = contacts
      .filter((ct) => selected.has(ct._id))
      .map((ct) => ({ contactId: ct._id, email: ct.email, name: ct.name, company: ct.company, designation: ct.designation, category: ct.category }));
    if (picked.length) {
      onEmailSelected(picked);
      setSelected(new Set());
    }
  };

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };
  const openEdit = (ct: MarketingContact) => {
    setEditing(ct);
    setForm({ name: ct.name, email: ct.email, company: ct.company, designation: ct.designation, category: ct.category, status: ct.status, phone: ct.phone, website: ct.website, location: ct.location, notes: ct.notes });
    setFormOpen(true);
  };

  const save = async () => {
    if (!form.name.trim() || !isEmail(form.email)) {
      toast.error("Name and a valid email are required.");
      return;
    }
    setSaving(true);
    try {
      const res = editing
        ? await api.patch<{ success: boolean; message?: string }>("/api/admin/email-marketing/contacts", { id: editing._id, ...form })
        : await api.post<{ success: boolean; message?: string }>("/api/admin/email-marketing/contacts", form);
      if (!res.success) throw new Error(res.message || "Failed to save contact.");
      toast.success(editing ? "Contact updated." : `Added ${form.name} (${form.email}).`);
      setFormOpen(false);
      onRefresh();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const runImport = async () => {
    const parsed = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split(/[,\t|]+/).map((p) => p.trim());
        const idx = parts.findIndex((p) => isEmail(p));
        if (idx === -1) return null;
        const email = parts[idx].toLowerCase();
        const others = parts.filter((_, i) => i !== idx);
        return { email, name: others[0] || email.split("@")[0], company: others[1] || "", designation: others[2] || "", category: bulkCategory };
      })
      .filter(Boolean);
    if (!parsed.length) {
      toast.error("No valid email addresses found in the pasted text.");
      return;
    }
    setImporting(true);
    try {
      const res = await api.post<{ success: boolean; message?: string }>("/api/admin/email-marketing/contacts", { contacts: parsed }, { timeoutMs: 90_000 });
      if (!res.success) throw new Error(res.message || "Import failed.");
      toast.success(res.message || "Contacts imported.");
      setBulkText("");
      setImportOpen(false);
      onRefresh();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setImporting(false);
    }
  };

  const remove = async (ct: MarketingContact) => {
    const ok = await confirmAsync({ title: "Remove contact?", message: `Remove ${ct.name} from your marketing contacts?`, confirmText: "Remove", destructive: true });
    if (!ok) return;
    try {
      await api.delete("/api/admin/email-marketing/contacts", { id: ct._id });
      toast.success("Contact removed.");
      setSelected((prev) => {
        const next = new Set(prev);
        next.delete(ct._id);
        return next;
      });
      onRefresh();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const actions = (ct: MarketingContact): ActionItem[] => [
    { key: "email", label: "Email this contact", icon: "send", hidden: !canCreate, onPress: () => onEmailSelected([{ contactId: ct._id, email: ct.email, name: ct.name, company: ct.company, designation: ct.designation, category: ct.category }]) },
    { key: "copy", label: "Copy email", icon: "copy", onPress: () => void copyText(ct.email, "Email copied") },
    { key: "call", label: `Call ${ct.phone}`, icon: "phone", hidden: !ct.phone, onPress: () => void callPhone(ct.phone) },
    { key: "web", label: "Open website", icon: "globe", hidden: !ct.website, onPress: () => void openExternal(/^https?:/i.test(ct.website) ? ct.website : `https://${ct.website}`) },
    { key: "edit", label: "Edit contact", icon: "edit-2", hidden: !canUpdate, onPress: () => openEdit(ct) },
    { key: "del", label: "Delete contact", icon: "trash-2", destructive: true, hidden: !canDelete, onPress: () => void remove(ct) },
  ];

  return (
    <Col gap={12}>
      {canCreate ? (
        <Row gap={8}>
          <Button title="Add Contact" icon="user-plus" size="sm" onPress={openAdd} style={{ flex: 1 }} />
          <Button title="Bulk Import" icon="upload" size="sm" variant="outline" onPress={() => setImportOpen(true)} style={{ flex: 1 }} />
        </Row>
      ) : null}
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search name, email, company" />
      <Row gap={10} align="flex-start">
        <View style={{ flex: 1 }}>
          <Select<string> compact value={category} onChange={setCategory} options={[{ value: "all", label: "All categories" }, ...CATEGORY_OPTIONS]} />
        </View>
        <View style={{ flex: 1 }}>
          <Select<string>
            compact
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: "All status" },
              { value: "active", label: "Active" },
              { value: "replied", label: "Replied" },
              { value: "unsubscribed", label: "Unsubscribed" },
              { value: "bounced", label: "Bounced" },
            ]}
          />
        </View>
      </Row>
      <Row gap={8} justify="space-between">
        <Checkbox checked={allSelected} onChange={() => setSelected(allSelected ? new Set() : new Set(filtered.map((ct) => ct._id)))} label={`Select all (${filtered.length})`} />
        {canCreate && selected.size > 0 ? <Button title={`Email ${selected.size}`} icon="send" size="sm" onPress={emailSelected} /> : null}
      </Row>

      {loading && !contacts.length ? (
        <SkeletonList />
      ) : filtered.length === 0 ? (
        <EmptyState icon="users" title="No contacts" message={contacts.length ? "No contacts match these filters." : "Add companies, founders and partners you want to reach."} compact />
      ) : (
        <Col gap={10}>
          {filtered.map((ct) => (
            <Card key={ct._id} padding={14} onPress={() => setMenuFor(ct)}>
              <Row gap={10} align="flex-start">
                <Checkbox checked={selected.has(ct._id)} onChange={() => toggle(ct._id)} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Row gap={8} justify="space-between">
                    <T variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                      {ct.name}
                    </T>
                    <Badge label={ct.status} tone={STATUS_TONE[ct.status] ?? "neutral"} />
                  </Row>
                  <T variant="caption" color="faint" numberOfLines={1}>
                    {ct.email}
                  </T>
                  {ct.company || ct.designation ? (
                    <T variant="small" color="muted" numberOfLines={1}>
                      {[ct.designation, ct.company].filter(Boolean).join(" · ")}
                    </T>
                  ) : null}
                  <Row gap={6} wrap style={{ marginTop: 4 }}>
                    <Badge label={CATEGORY_META[ct.category]?.label ?? "Other"} tone={CATEGORY_META[ct.category]?.tone ?? "neutral"} />
                    <Badge label={`${ct.totalSent} sent`} tone="neutral" icon="send" />
                    {ct.totalReplies ? <Badge label={`${ct.totalReplies} replies`} tone="success" icon="corner-up-left" /> : null}
                  </Row>
                  <T variant="caption" color="faint">
                    Last emailed: {ct.lastEmailedAt ? timeAgo(ct.lastEmailedAt) : "Never"}
                  </T>
                </View>
              </Row>
            </Card>
          ))}
        </Col>
      )}

      <ActionMenu visible={!!menuFor} onClose={() => setMenuFor(null)} title={menuFor?.name} subtitle={menuFor?.email} actions={menuFor ? actions(menuFor) : []} />

      <Sheet
        visible={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Edit contact" : "Add contact"}
        full
        footer={<Button title={editing ? "Save Changes" : "Add Contact"} icon="check" loading={saving} onPress={() => void save()} block />}
      >
        <Col gap={10}>
          <Input label="Name" required value={form.name} onChangeText={(v) => setForm((f) => ({ ...f, name: v }))} />
          <Input label="Email" required value={form.email} onChangeText={(v) => setForm((f) => ({ ...f, email: v }))} keyboardType="email-address" autoCapitalize="none" />
          <Input label="Company" value={form.company} onChangeText={(v) => setForm((f) => ({ ...f, company: v }))} />
          <Input label="Designation" value={form.designation} onChangeText={(v) => setForm((f) => ({ ...f, designation: v }))} />
          <Select<ContactCategory> label="Category" value={form.category} onChange={(v) => setForm((f) => ({ ...f, category: v }))} options={CATEGORY_OPTIONS} />
          {editing ? (
            <Select<ContactStatus>
              label="Status"
              value={form.status}
              onChange={(v) => setForm((f) => ({ ...f, status: v }))}
              options={[
                { value: "active", label: "Active" },
                { value: "replied", label: "Replied" },
                { value: "unsubscribed", label: "Unsubscribed" },
                { value: "bounced", label: "Bounced" },
              ]}
            />
          ) : null}
          <Input label="Phone" value={form.phone} onChangeText={(v) => setForm((f) => ({ ...f, phone: v }))} keyboardType="phone-pad" />
          <Input label="Website" value={form.website} onChangeText={(v) => setForm((f) => ({ ...f, website: v }))} autoCapitalize="none" keyboardType="url" />
          <Input label="Location" value={form.location} onChangeText={(v) => setForm((f) => ({ ...f, location: v }))} />
          <Input label="Notes" value={form.notes} onChangeText={(v) => setForm((f) => ({ ...f, notes: v }))} multiline numberOfLines={3} />
        </Col>
      </Sheet>

      <Sheet visible={importOpen} onClose={() => setImportOpen(false)} title="Bulk import contacts" full footer={<Button title="Import" icon="upload" loading={importing} onPress={() => void runImport()} block />}>
        <Col gap={10}>
          <Banner tone="info" message={'One contact per line: just an email, or "name, email, company, designation". Commas, tabs or | work as separators.'} />
          <Select<ContactCategory> label="Category for all" value={bulkCategory} onChange={setBulkCategory} options={CATEGORY_OPTIONS} />
          <Input label="Paste contacts" value={bulkText} onChangeText={setBulkText} multiline numberOfLines={12} autoCapitalize="none" placeholder={"Rahim Uddin, rahim@acme.com, Acme Ltd, CEO\ninfo@company.com"} />
        </Col>
      </Sheet>
    </Col>
  );
}
