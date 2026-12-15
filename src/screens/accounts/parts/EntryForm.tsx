import React, { useState } from "react";
import { Pressable, View } from "react-native";

import { errorMessage } from "@/api/client";
import type { AccountsCall } from "@/screens/accounts/api";
import { useAccountsCall } from "@/screens/accounts/AccountsLock";
import { PAYMENT_METHODS, todayBD, type CategoryView, type Direction, type LedgerRow, type PaymentMethod } from "@/screens/accounts/lib/shared";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Banner, Button, DateField, Icon, Input, Row, Select, Sheet, T, toast } from "@/ui";

/** Mirrors the website's EntryForm.tsx and the TransactionDialog in Dialogs.tsx */

export interface EntryDraft {
  direction: Direction;
  date: string;
  amount: string;
  category: string;
  description: string;
  party: string;
  method: PaymentMethod;
  notes: string;
}

export function firstCategory(categories: CategoryView[] | null, direction: Direction): string {
  return categories?.find((c) => c.direction === direction)?._id ?? "";
}

export function newDraft(direction: Direction, categories: CategoryView[] | null): EntryDraft {
  return { direction, date: todayBD(), amount: "", category: firstCategory(categories, direction), description: "", party: "", method: "cash", notes: "" };
}

export function draftFromRow(row: LedgerRow): EntryDraft {
  return {
    direction: row.direction,
    date: row.date,
    amount: String(row.amount),
    category: row.categoryId ?? "",
    description: row.description,
    party: row.party,
    method: (PAYMENT_METHODS.find((m) => m.id === row.method)?.id ?? "other") as PaymentMethod,
    notes: row.notes,
  };
}

/** Client-side check before sending; the server checks again. */
export function draftProblem(draft: EntryDraft): string | null {
  const amount = Number(draft.amount);
  if (!draft.amount || !Number.isFinite(amount) || amount <= 0) return "Enter an amount greater than ৳0.";
  if (!draft.category) return "Pick a category.";
  if (!draft.description.trim()) return "Add a short description.";
  return null;
}

/** Creates a new entry, or saves an existing one when entryId is given. Returns the server message. */
export async function saveDraft(call: AccountsCall, draft: EntryDraft, entryId?: string): Promise<string> {
  const res = await call<{ reference: string }>(entryId ? `/entries/${entryId}` : "/entries", {
    method: entryId ? "PATCH" : "POST",
    body: { ...draft, amount: Number(draft.amount) },
  });
  return res.message || "Saved.";
}

/** Keeps digits and one decimal point: what a money field may hold */
function cleanAmount(text: string): string {
  const digits = text.replace(/[^\d.]/g, "");
  const dot = digits.indexOf(".");
  return dot === -1 ? digits : `${digits.slice(0, dot + 1)}${digits.slice(dot + 1).replace(/\./g, "")}`;
}

export function DirectionToggle({ value, onChange }: { value: Direction; onChange: (d: Direction) => void }) {
  const { c } = useTheme();
  return (
    <Row gap={8} accessibilityLabel="Type">
      {(["in", "out"] as const).map((d) => {
        const active = value === d;
        const tint = d === "in" ? { fg: c.primaryText, bg: c.primarySoft, solid: c.primary } : { fg: c.warningText, bg: c.warningSoft, solid: c.warning };
        return (
          <Pressable
            key={d}
            onPress={() => onChange(d)}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            style={{ flex: 1, height: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: radius.md, borderWidth: 1.5, borderColor: active ? tint.solid : c.borderStrong, backgroundColor: active ? tint.bg : "transparent" }}
          >
            <Icon name={d === "in" ? "arrow-down-left" : "arrow-up-right"} size={16} color={active ? tint.fg : c.textMuted} />
            <T variant="bodyStrong" color={active ? tint.fg : "muted"}>
              {d === "in" ? "Cash in" : "Cash out"}
            </T>
          </Pressable>
        );
      })}
    </Row>
  );
}

/** A field that shares a wrapping row: it moves to its own full-width line when the row is too narrow */
const HALF_FIELD = { flexGrow: 1, flexBasis: 200 } as const;

interface EntryFieldsProps {
  draft: EntryDraft;
  onChange: (draft: EntryDraft) => void;
  categories: CategoryView[] | null;
  /** Cash book start day; earlier dates can't be picked. */
  minDay?: string;
  compact?: boolean;
  onManageCategories?: () => void;
}

export function EntryFields({ draft, onChange, categories, minDay, compact, onManageCategories }: EntryFieldsProps) {
  const set = <K extends keyof EntryDraft>(key: K, value: EntryDraft[K]) => onChange({ ...draft, [key]: value });
  const options = (categories ?? []).filter((c) => c.direction === draft.direction).map((c) => ({ value: c._id, label: c.name }));

  return (
    <View style={{ gap: 12 }}>
      <DirectionToggle
        value={draft.direction}
        onChange={(direction) => {
          if (direction !== draft.direction) onChange({ ...draft, direction, category: firstCategory(categories, direction) });
        }}
      />

      <Input
        label="Description"
        value={draft.description}
        onChangeText={(text) => set("description", text)}
        maxLength={200}
        placeholder={draft.direction === "in" ? "e.g. Corporate training – Meghna Textiles" : "e.g. Office rent – October"}
      />

      {/* Side by side only when each half fits the whole date ("Thu, 5 Nov 2026"); on a phone the date gets its own line */}
      <Row align="flex-start" gap={12} wrap>
        <Input
          label="Amount (৳)"
          value={draft.amount}
          onChangeText={(text) => set("amount", cleanAmount(text))}
          keyboardType="decimal-pad"
          placeholder="0.00"
          containerStyle={HALF_FIELD}
        />
        <DateField label="Date" value={draft.date} onChange={(day) => set("date", day)} min={minDay} max={todayBD()} containerStyle={HALF_FIELD} />
      </Row>

      <View style={{ gap: 6 }}>
        <Row justify="space-between">
          <T variant="smallStrong" color="muted">
            Category
          </T>
          {onManageCategories ? (
            <Pressable onPress={onManageCategories} hitSlop={10} accessibilityRole="button">
              <T variant="smallStrong" color="primary">
                Manage
              </T>
            </Pressable>
          ) : null}
        </Row>
        <Select
          value={draft.category || options[0]?.value || ""}
          options={options}
          onChange={(value) => set("category", value)}
          title="Category"
          placeholder={categories ? "No categories yet" : "Loading…"}
        />
      </View>

      {!compact ? (
        <>
          <Input label={draft.direction === "in" ? "Received from (optional)" : "Paid to (optional)"} value={draft.party} onChangeText={(text) => set("party", text)} maxLength={100} />
          <Select label="Method" value={draft.method} options={PAYMENT_METHODS.map((m) => ({ value: m.id as PaymentMethod, label: m.label }))} onChange={(value) => set("method", value)} />
          <Input label="Notes (optional)" value={draft.notes} onChangeText={(text) => set("notes", text)} maxLength={1000} multiline />
        </>
      ) : null}
    </View>
  );
}

/** Record a new transaction or edit a cash book entry. Mount it fresh for every opening. */
export function TransactionSheet({
  initial,
  entryId,
  reference,
  categories,
  minDay,
  onClose,
  onSaved,
  onManageCategories,
}: {
  initial: EntryDraft;
  entryId?: string;
  reference?: string;
  categories: CategoryView[] | null;
  minDay?: string;
  onClose: () => void;
  onSaved: (message: string) => void;
  onManageCategories: () => void;
}) {
  const call = useAccountsCall();
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    const toSave = { ...draft, category: draft.category || firstCategory(categories, draft.direction) };
    const problem = draftProblem(toSave);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError("");
    try {
      onSaved(await saveDraft(call, toSave, entryId));
    } catch (e) {
      const message = errorMessage(e);
      setError(message);
      toast.error(message);
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible
      onClose={saving ? () => undefined : onClose}
      title={entryId ? `Edit ${reference ?? "transaction"}` : "Record transaction"}
      subtitle={entryId ? "Changes are saved to the cash book and the audit log." : "Add money received or paid out. Sales from Finance are added automatically."}
      full
      footer={
        <Row>
          <Button title="Cancel" variant="secondary" style={{ flex: 1 }} block disabled={saving} onPress={onClose} />
          <Button title={entryId ? "Save changes" : "Add to ledger"} style={{ flex: 1 }} block loading={saving} onPress={() => void submit()} />
        </Row>
      }
    >
      <EntryFields draft={draft} onChange={setDraft} categories={categories} minDay={minDay} onManageCategories={onManageCategories} />
      {error ? <Banner tone="danger" message={error} /> : null}
    </Sheet>
  );
}
