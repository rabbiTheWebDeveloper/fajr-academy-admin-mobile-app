import React, { useEffect, useState } from "react";

import type { AuditFilters } from "@/screens/system/audit/types";
import { EMPTY_FILTERS } from "@/screens/system/audit/types";
import { Button, DateField, Input, Row, Select, Sheet } from "@/ui";

export const STATUS_OPTIONS = [
  { value: "", label: "All Status" },
  { value: "success", label: "Success" },
  { value: "failure", label: "Failure" },
  { value: "warning", label: "Warning" },
];

export const SEVERITY_OPTIONS = [
  { value: "", label: "All Severity" },
  { value: "info", label: "Info" },
  { value: "warning", label: "Warning" },
  { value: "critical", label: "Critical" },
];

/** All of the website's filter boxes except the actor search, which stays on the page */
export function FiltersSheet({ visible, filters, onApply, onClose }: { visible: boolean; filters: AuditFilters; onApply: (next: AuditFilters) => void; onClose: () => void }) {
  const [draft, setDraft] = useState<AuditFilters>(filters);

  useEffect(() => {
    if (visible) setDraft(filters);
  }, [visible, filters]);

  const set = (key: keyof AuditFilters, value: string) => setDraft((prev) => ({ ...prev, [key]: value }));

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Filters"
      footer={
        <Row>
          <Button title="Clear" variant="secondary" block style={{ flex: 1 }} onPress={() => setDraft(EMPTY_FILTERS)} />
          <Button
            title="Apply"
            block
            style={{ flex: 1 }}
            onPress={() => {
              onApply({ ...draft, action: draft.action.trim(), resource: draft.resource.trim() });
              onClose();
            }}
          />
        </Row>
      }
    >
      <Input label="Action" icon="zap" value={draft.action} onChangeText={(v) => set("action", v)} placeholder="Action (e.g. CREATE)" autoCapitalize="characters" autoCorrect={false} />
      <Input label="Resource" icon="box" value={draft.resource} onChangeText={(v) => set("resource", v)} placeholder="Resource (e.g. Student)" autoCorrect={false} />
      <Select label="Status" value={draft.status} options={STATUS_OPTIONS} onChange={(v) => set("status", v)} />
      <Select label="Severity" value={draft.severity} options={SEVERITY_OPTIONS} onChange={(v) => set("severity", v)} />
      <Row align="flex-start">
        <DateField label="From" value={draft.from} onChange={(v) => set("from", v)} max={draft.to || undefined} clearable containerStyle={{ flex: 1 }} />
        <DateField label="To" value={draft.to} onChange={(v) => set("to", v)} min={draft.from || undefined} clearable containerStyle={{ flex: 1 }} />
      </Row>
    </Sheet>
  );
}
