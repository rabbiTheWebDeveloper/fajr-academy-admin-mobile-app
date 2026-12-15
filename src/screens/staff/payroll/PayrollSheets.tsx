import React, { useMemo, useState } from "react";
import { View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { dashToSpace, taka } from "@/screens/staff/shared";
import { Button, Card, Divider, GradientCard, Input, Row, Select, Sheet, T, toast } from "@/ui";

import { sharePaySlipPdf, slipLines } from "@/screens/staff/payroll/exports";
import { STATUS_OPTIONS, monthLabel, monthOptions, type Payroll } from "@/screens/staff/payroll/types";

/** A staff member as /api/staff?limit=1000 lists them (the payroll form's picker) */
export interface PickableStaff {
  _id: string;
  fullName: string;
  staffId?: string;
  basicSalary?: number;
}

interface PayrollForm {
  staff: string;
  month: string;
  basicSalary: string;
  performanceBonus: string;
  totalDeductions: string;
  status: string;
}

type Errors = Partial<Record<keyof PayrollForm, string>>;

interface FormProps {
  visible: boolean;
  onClose: () => void;
  /** null = add a new payroll for `defaultMonth` */
  editing: Payroll | null;
  defaultMonth: string;
  staffList: PickableStaff[];
  onSaved: () => void;
}

/** The website's "Add Staff Payroll" / "Edit Payroll" modal. Remounted (key) each time it opens. */
export function PayrollFormSheet({ visible, onClose, editing, defaultMonth, staffList, onSaved }: FormProps) {
  const isEdit = !!editing;
  const [form, setForm] = useState<PayrollForm>(() =>
    editing
      ? {
          staff: editing.staff?._id || "",
          month: editing.month || defaultMonth,
          basicSalary: editing.basicSalary?.toString() || "",
          performanceBonus: editing.performanceBonus?.toString() || "0",
          totalDeductions: editing.totalDeductions?.toString() || "0",
          status: editing.status || "pending",
        }
      : { staff: staffList[0]?._id || "", month: defaultMonth, basicSalary: "", performanceBonus: "0", totalDeductions: "0", status: "pending" }
  );
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const months = useMemo(() => monthOptions(), []);

  const staffOptions = useMemo(() => {
    const options = staffList.map((s) => ({ value: s._id, label: `${s.fullName} (${s.staffId ?? ""})` }));
    // The record being edited may belong to someone the picker list no longer returns
    if (editing?.staff?._id && !options.some((o) => o.value === editing.staff?._id)) {
      options.unshift({ value: editing.staff._id, label: `${editing.staff.fullName ?? "—"} (${editing.staff.staffId ?? ""})` });
    }
    return options;
  }, [staffList, editing]);

  const set = (field: keyof PayrollForm) => (value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  // Picking a staff member fills in their basic salary, as on the website
  const changeStaff = (id: string) => {
    const s = staffList.find((x) => x._id === id);
    setForm((prev) => ({ ...prev, staff: id, basicSalary: s?.basicSalary?.toString() || "" }));
    setErrors((prev) => ({ ...prev, staff: undefined, basicSalary: undefined }));
  };

  // The staff member cannot be changed on an edit, and a payroll made from the picker often comes back with its
  // staff reference unpopulated (null): only a new payroll needs one
  const validate = (): Errors => {
    const next: Errors = {};
    const nonNegative = (value: string) => value.trim() === "" || (Number.isFinite(Number(value)) && Number(value) >= 0);
    if (!isEdit && !form.staff) next.staff = "Select a staff member.";
    if (!form.month) next.month = "Choose a month.";
    if (form.basicSalary.trim() === "") next.basicSalary = "Basic salary is required.";
    else if (!nonNegative(form.basicSalary)) next.basicSalary = "Enter 0 or more.";
    if (!nonNegative(form.performanceBonus)) next.performanceBonus = "Enter 0 or more.";
    if (!nonNegative(form.totalDeductions)) next.totalDeductions = "Enter 0 or more.";
    return next;
  };

  const save = async () => {
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      const fields = { month: form.month, status: form.status, basicSalary: Number(form.basicSalary), performanceBonus: Number(form.performanceBonus), totalDeductions: Number(form.totalDeductions) };
      // An edit leaves `staff` out: updatePayroll only $sets what it is sent, so a null staff is never written
      if (editing) await api.put(`/api/staff/payroll/${editing._id}`, fields);
      else await api.post("/api/staff/payroll", { ...fields, staff: form.staff });
      toast.success(isEdit ? "Payroll updated successfully!" : "Payroll created successfully!");
      onClose();
      onSaved();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to save payroll."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={isEdit ? "Edit Payroll" : "Add Staff Payroll"}
      footer={
        <Row>
          <Button title="Cancel" variant="secondary" style={{ flex: 1 }} block onPress={onClose} />
          <Button title="Save Payroll" style={{ flex: 1 }} block loading={saving} onPress={() => void save()} />
        </Row>
      }
    >
      <Select
        label="Staff Member"
        required={!isEdit}
        value={form.staff}
        options={staffOptions}
        onChange={changeStaff}
        placeholder={isEdit ? "Staff record not found" : "Select Staff..."}
        hint={isEdit && !form.staff ? "This payroll's staff record could not be loaded. Month, status and amounts can still be saved." : undefined}
        disabled={isEdit}
        error={errors.staff}
      />
      <Row align="flex-start" gap={12}>
        <Select label="Month" required value={form.month} options={months} onChange={set("month")} containerStyle={{ flex: 1 }} error={errors.month} />
        <Select label="Status" required value={form.status} options={STATUS_OPTIONS} onChange={set("status")} containerStyle={{ flex: 1 }} />
      </Row>
      <Input label="Basic Salary" required value={form.basicSalary} onChangeText={set("basicSalary")} keyboardType="numeric" error={errors.basicSalary} />
      <Row align="flex-start" gap={12}>
        <Input label="Bonus" value={form.performanceBonus} onChangeText={set("performanceBonus")} keyboardType="numeric" containerStyle={{ flex: 1 }} error={errors.performanceBonus} />
        <Input label="Deductions" value={form.totalDeductions} onChangeText={set("totalDeductions")} keyboardType="numeric" containerStyle={{ flex: 1 }} error={errors.totalDeductions} />
      </Row>
    </Sheet>
  );
}

/** The website's "Pay Slip" modal, plus a PDF of the same slip for the share sheet */
export function PaySlipSheet({ payroll, month, onClose }: { payroll: Payroll | null; month: string; onClose: () => void }) {
  const [sharing, setSharing] = useState(false);
  const share = async () => {
    if (!payroll) return;
    setSharing(true);
    try {
      await sharePaySlipPdf(payroll, month);
    } catch (e) {
      toast.error(errorMessage(e, "Could not create the PDF."));
    } finally {
      setSharing(false);
    }
  };

  return (
    <Sheet
      visible={!!payroll}
      onClose={onClose}
      title={`Pay Slip — ${monthLabel(month)}`}
      footer={<Button title="Share as PDF" icon="share-2" variant="secondary" block loading={sharing} onPress={() => void share()} />}
    >
      {payroll ? (
        <>
          <Card tone="primary">
            <T variant="bodyStrong">{payroll.staff?.fullName || "—"}</T>
            {payroll.staff?.designation ? (
              <T variant="small" color="muted" style={{ textTransform: "capitalize" }}>
                {payroll.staff.designation}
              </T>
            ) : null}
            <T variant="small" color="primary" style={{ marginTop: 4, textTransform: "capitalize" }}>
              {dashToSpace(payroll.staff?.department)}
            </T>
          </Card>
          <View>
            {slipLines(payroll).map((line, index) => (
              <View key={line.label}>
                {index > 0 ? <Divider /> : null}
                <Row justify="space-between" style={{ paddingVertical: 9 }}>
                  <T color="muted">{line.label}</T>
                  <T variant="bodyStrong" color={line.tone ?? "text"}>
                    {line.value}
                  </T>
                </Row>
              </View>
            ))}
          </View>
          <GradientCard gradient="blue" padding={14}>
            <Row justify="space-between">
              <T variant="title" color="#ffffff">
                Net Salary
              </T>
              <T variant="title" color="#ffffff">
                {taka(payroll.netSalary)}
              </T>
            </Row>
          </GradientCard>
        </>
      ) : null}
    </Sheet>
  );
}
