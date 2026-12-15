import React, { useState } from "react";

import { errorMessage } from "@/api/client";
import { useAccounts } from "@/screens/accounts/AccountsContext";
import { useAccountsCall } from "@/screens/accounts/AccountsLock";
import { EntryFields, draftProblem, firstCategory, newDraft, saveDraft, type EntryDraft } from "@/screens/accounts/parts/EntryForm";
import { Button, Card, T, toast } from "@/ui";

/** Mirrors the website's QuickEntry.tsx: a short form beside the ledger for adding a transaction without a dialog. */
export function QuickEntry() {
  const { categories, settings, can, refresh, openCategories } = useAccounts();
  const call = useAccountsCall();
  const [draft, setDraft] = useState<EntryDraft>(() => newDraft("in", null));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (!can.create) return null;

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
      toast.success(await saveDraft(call, toSave));
      setDraft({ ...newDraft(draft.direction, categories), date: draft.date });
      refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card style={{ gap: 12 }}>
      <T variant="title">Quick entry</T>
      <EntryFields compact draft={draft} onChange={setDraft} categories={categories} minDay={settings?.startDay} onManageCategories={openCategories} />
      {error ? (
        <T variant="small" color="danger" accessibilityRole="alert">
          {error}
        </T>
      ) : null}
      <Button title="Add to ledger" block loading={saving} onPress={() => void submit()} />
    </Card>
  );
}
