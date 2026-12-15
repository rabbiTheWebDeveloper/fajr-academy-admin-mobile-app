import React, { useEffect, useState } from "react";
import { View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { successFeedback } from "@/lib/device";
import { academyDateKey, academyMonthKey } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import type { SalesTargetData, SalesUser } from "@/screens/dashboard/parts/types";
import { Button, ButtonRow, DateField, Input, Row, Segmented, Select, Sheet, T, toast } from "@/ui";

type Scope = "organization" | "user";

interface FormState {
  scope: Scope;
  userId: string;
  daily: string;
  custom: string;
  monthly: string;
  fromDate: string;
  toDate: string;
  notes: string;
}

type Errors = Partial<Record<keyof FormState, string>>;

/**
 * "2026-11-01" from a stored date, read as the academy's calendar day, the same day the card above shows.
 * The server keeps its own default window (and the seed) at Dhaka midnight, e.g. 2026-10-31T18:00Z for 1 Nov;
 * reading the UTC day there showed 31 Oct and saved the window a day early.
 */
function toDateKey(value: string | null | undefined): string {
  if (!value) return "";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "" : academyDateKey(d);
}

/** The last day of a "YYYY-MM" month */
function lastDayOf(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  return `${monthKey}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`;
}

/** The website's form, filled the way it fills it when it opens (its own defaults where nothing is set yet) */
function initialState(target: SalesTargetData): FormState {
  const month = academyMonthKey();
  const isUserScope = target.targetType === "user" && !!target.userId && target.userId !== "all";
  const custom = target.custom || target.fifteenDays;
  return {
    scope: isUserScope ? "user" : "organization",
    userId: target.userId || "all",
    daily: target.daily ? String(target.daily) : "5000",
    custom: custom ? String(custom) : "75000",
    monthly: target.monthly ? String(target.monthly) : "150000",
    fromDate: toDateKey(target.from_date) || `${month}-01`,
    toDate: toDateKey(target.to_date) || `${month}-15`,
    notes: target.notes || "",
  };
}

function validate(form: FormState): Errors {
  const errors: Errors = {};
  const amount = (value: string) => (value.trim() === "" ? "Required" : !/^\d+(\.\d+)?$/.test(value.trim()) ? "Enter an amount of 0 or more" : "");
  for (const key of ["daily", "custom", "monthly"] as const) {
    const problem = amount(form[key]);
    if (problem) errors[key] = problem;
  }
  if (!form.fromDate) errors.fromDate = "Required";
  if (!form.toDate) errors.toDate = "Required";
  // Without a rep the server quietly saves the team's target instead, so the app asks for one
  if (form.scope === "user" && (!form.userId || form.userId === "all")) errors.userId = "Choose a sales rep";
  return errors;
}

/**
 * "2026-11-01" -> the same instant the website's `new Date("2026-11-01").toISOString()` sends. UTC midnight is
 * 06:00 in Dhaka, so it is that same day both in academy time (the card, toDateKey) and in a server running on
 * UTC or on Dhaka time (the server counts the window from the local day of the stored instant).
 */
function toIso(dateKey: string): string | null {
  return dateKey ? `${dateKey}T00:00:00.000Z` : null;
}

interface SalesTargetFormProps {
  visible: boolean;
  onClose: () => void;
  salesTarget: SalesTargetData;
  salesUsers: SalesUser[];
  onSaved: () => void;
}

/** The website's "Set Sales Target in BDT" modal (POST /api/admin/sales-target) */
export function SalesTargetForm({ visible, onClose, salesTarget, salesUsers, onSaved }: SalesTargetFormProps) {
  const { c } = useTheme();
  const [form, setForm] = useState<FormState>(() => initialState(salesTarget));
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  // Start from the target on screen each time the sheet opens
  useEffect(() => {
    if (visible) {
      setForm(initialState(salesTarget));
      setErrors({});
    }
  }, [visible, salesTarget]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  };

  const autoMultiply = () => {
    const daily = parseInt(form.daily, 10);
    if (!Number.isNaN(daily) && daily > 0) {
      setForm((prev) => ({ ...prev, custom: String(daily * 15), monthly: String(daily * 30) }));
      setErrors((prev) => ({ ...prev, custom: undefined, monthly: undefined }));
    }
  };

  const preset = (which: "first15" | "second15") => {
    const month = academyMonthKey();
    if (which === "first15") {
      set("fromDate", `${month}-01`);
      set("toDate", `${month}-15`);
    } else {
      set("fromDate", `${month}-16`);
      set("toDate", lastDayOf(month));
    }
  };

  const save = async () => {
    const found = validate(form);
    if (Object.values(found).some(Boolean)) {
      setErrors(found);
      toast.error("Please fix the highlighted fields.");
      return;
    }
    setSaving(true);
    try {
      const custom = parseInt(form.custom, 10) || 0;
      const reply = await api.post<{ success?: boolean; message?: string }>("/api/admin/sales-target", {
        targetType: form.scope,
        userId: form.scope === "user" ? form.userId : null,
        daily: parseInt(form.daily, 10) || 0,
        custom,
        fifteenDays: custom,
        monthly: parseInt(form.monthly, 10) || 0,
        from_date: toIso(form.fromDate),
        to_date: toIso(form.toDate),
        notes: form.notes,
      });
      if (!reply.success) throw new Error(reply.message || "Failed to update target");
      successFeedback();
      toast.success("Sales target updated successfully in BDT!");
      onSaved();
      onClose();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to update target"));
    } finally {
      setSaving(false);
    }
  };

  const userOptions = [{ value: "all", label: "-- Select New Sales Executive --" }, ...salesUsers.map((u) => ({ value: u._id, label: u.fullName, description: u.designation || "New Sales" }))];

  return (
    <Sheet
      visible={visible}
      onClose={saving ? () => undefined : onClose}
      title="Set Sales Target in BDT (৳)"
      subtitle="Daily, 15-Day / Custom, and Monthly Revenue Goals"
      full
      footer={
        // Two half-width buttons leave about 100 dp for a label on a 360 dp phone, so the website's longer
        // "Save Sales Target" / "Saving Changes..." are shortened here (the sheet's title already names the target)
        <Row gap={10}>
          <Button title="Cancel" variant="secondary" style={{ flex: 1 }} block disabled={saving} onPress={onClose} />
          <Button title={saving ? "Saving…" : "Save Target"} icon="check" style={{ flex: 1 }} block loading={saving} accessibilityLabel="Save Sales Target" onPress={() => void save()} />
        </Row>
      }
    >
      <View style={{ gap: 8 }}>
        <T variant="label" color="faint">
          Target Assignment Scope
        </T>
        <Segmented
          value={form.scope}
          options={[
            { value: "organization", label: "All New Sales Team", icon: "users" },
            { value: "user", label: "Individual Rep", icon: "user-check" },
          ]}
          onChange={(next) => {
            set("scope", next);
            if (next === "organization") set("userId", "all");
          }}
        />
        {form.scope === "user" ? <Select value={form.userId} options={userOptions} onChange={(value) => set("userId", value)} title="New Sales Executive" icon="user" error={errors.userId} /> : null}
      </View>

      <View style={{ gap: 6 }}>
        <Input label="Daily Sales Target" required keyboardType="number-pad" value={form.daily} onChangeText={(text) => set("daily", text)} placeholder="5000" right={<T color="faint">৳</T>} hint="Expected daily revenue target" error={errors.daily} />
        <Button title="Auto Multiply (15-day = ×15, monthly = ×30)" icon="percent" variant="ghost" size="sm" onPress={autoMultiply} />
      </View>
      <Input label="15 Days / Custom Target" required keyboardType="number-pad" value={form.custom} onChangeText={(text) => set("custom", text)} placeholder="75000" right={<T color="faint">৳</T>} hint="Mid-month / 15-day milestone" error={errors.custom} />
      <Input label="Monthly Sales Target" required keyboardType="number-pad" value={form.monthly} onChangeText={(text) => set("monthly", text)} placeholder="150000" right={<T color="faint">৳</T>} hint="Full monthly quota for BDT collection" error={errors.monthly} />

      <View style={{ gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
        <T variant="smallStrong">Custom Targeting Date Range (15 Days / Custom)</T>
        <ButtonRow>
          <Button title="Day 1-15" variant="outline" size="sm" onPress={() => preset("first15")} />
          <Button title="Day 16-End" variant="outline" size="sm" onPress={() => preset("second15")} />
        </ButtonRow>
        <DateField label="From Date" required value={form.fromDate} onChange={(value) => set("fromDate", value)} error={errors.fromDate} />
        <DateField label="To Date" required value={form.toDate} onChange={(value) => set("toDate", value)} error={errors.toDate} />
      </View>

      <Input label="Strategic Notes & Campaign Name (Optional)" value={form.notes} onChangeText={(text) => set("notes", text)} placeholder="e.g. Q4 Admission Campaign, Hifz Batch Sales Sprint" />
    </Sheet>
  );
}
