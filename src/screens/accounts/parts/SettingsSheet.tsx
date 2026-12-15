import React, { useState } from "react";

import { errorMessage } from "@/api/client";
import { useAccountsCall } from "@/screens/accounts/AccountsLock";
import { todayBD, type SettingsView } from "@/screens/accounts/lib/shared";
import { Banner, Button, DateField, Row, Sheet, T } from "@/ui";

/** Mirrors the SettingsDialog in the website's Dialogs.tsx: the day the books start. */
export function SettingsSheet({ settings, canUpdate, onClose, onSaved }: { settings: SettingsView; canUpdate: boolean; onClose: () => void; onSaved: (message: string) => void }) {
  const call = useAccountsCall();
  const [startDay, setStartDay] = useState(settings.startDay);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setSaving(true);
    setError("");
    try {
      const res = await call("/settings", { method: "PUT", body: { startDay } });
      onSaved(res.message || "Saved.");
    } catch (e) {
      setError(errorMessage(e));
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible
      onClose={saving ? () => undefined : onClose}
      title="Cash book settings"
      footer={
        <Row>
          <Button title={canUpdate ? "Cancel" : "Close"} variant="secondary" style={{ flex: 1 }} block disabled={saving} onPress={onClose} />
          {canUpdate ? <Button title="Save" style={{ flex: 1 }} block loading={saving} onPress={() => void submit()} /> : null}
        </Row>
      }
    >
      <T variant="small" color="muted">
        The balance counts every movement from the start date on, beginning at ৳0. Finance payments from before that day are left out.
      </T>
      <DateField label="Books start on" value={startDay} onChange={setStartDay} max={todayBD()} disabled={!canUpdate} />
      {error ? <Banner tone="danger" message={error} /> : null}
    </Sheet>
  );
}
