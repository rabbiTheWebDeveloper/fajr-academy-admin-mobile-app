import React, { useEffect, useState } from "react";
import { View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { successFeedback } from "@/lib/device";
import { Avatar, Banner, Button, Chip, Input, Row, Segmented, Select, Sheet, T, toast } from "@/ui";

import { PAYMENT_METHOD_OPTIONS, PERCENT_PRESETS, SALARY_MODEL_OPTIONS, photoUrl } from "@/screens/teachers/parts/helpers";
import type { PaymentInfo, Teacher } from "@/screens/teachers/parts/types";
import { PillButton, TintBox } from "@/screens/teachers/parts/ui";

type SalaryTeacher = Pick<Teacher, "_id" | "fullName" | "teacherId" | "avatar" | "salary" | "salaryType">;

/** The rate field plus, for a revenue share, the preset buttons and the live "% Share" badge preview */
function RateFields({ salaryType, salary, setSalary, error }: { salaryType: string; salary: string; setSalary: (value: string) => void; error?: string }) {
  const isPercentage = salaryType === "per-student-percentage";
  return (
    <>
      <Input
        label={isPercentage ? "Revenue Share Rate (%)" : "Salary Amount (৳)"}
        required
        value={salary}
        onChangeText={(text) => setSalary(text.replace(/[^\d.]/g, ""))}
        keyboardType="decimal-pad"
        placeholder={isPercentage ? "e.g. 50" : "e.g. 25000"}
        error={error}
      />
      {isPercentage ? (
        <>
          <T variant="caption" color="muted">
            Quick select
          </T>
          <Row wrap gap={8}>
            {PERCENT_PRESETS.map((preset) => (
              <Chip key={preset} label={`${preset}%`} selected={Number(salary) === preset} onPress={() => setSalary(String(preset))} />
            ))}
          </Row>
          <TintBox tone="violet">
            <Row justify="space-between" gap={10}>
              <View style={{ flex: 1 }}>
                <T variant="label" color="violet">
                  Live badge preview
                </T>
                <T variant="caption" color="muted">
                  How this teacher will appear in the list
                </T>
              </View>
              <PillButton label={`${salary || 0}% Share`} icon="percent" tone="violet" solid />
            </Row>
          </TintBox>
        </>
      ) : null}
    </>
  );
}

/**
 * Update a teacher's salary model and rate (PUT /api/teachers/[id] with salaryType + salary).
 * `full` offers all three salary models in a dropdown (the profile's inline editor); otherwise the two buttons
 * of the list's quick editor.
 */
export function QuickSalarySheet({ teacher, full, onClose, onSaved }: { teacher: SalaryTeacher | null; full?: boolean; onClose: () => void; onSaved: (salaryType: string, salary: number) => void }) {
  const [salaryType, setSalaryType] = useState("per-student-percentage");
  const [salary, setSalary] = useState("50");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!teacher) return;
    setSalaryType(teacher.salaryType || "per-student-percentage");
    setSalary(String(teacher.salary ?? 50));
    setError("");
  }, [teacher]);

  // A rejected rate's message belongs to the value that was rejected: typing, a preset or another salary model
  // replaces that value, so the message goes with it instead of lingering under a valid rate until the next Save
  const changeSalary = (value: string) => {
    setSalary(value);
    setError("");
  };
  const changeSalaryType = (value: string) => {
    setSalaryType(value);
    setError("");
  };

  const save = async () => {
    if (!teacher) return;
    const value = Number(salary);
    if (salary.trim() === "" || !Number.isFinite(value) || value < 0) {
      setError("Enter a rate of 0 or more.");
      return;
    }
    if (salaryType === "per-student-percentage" && value > 100) {
      setError("A percentage cannot be more than 100.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await api.put(`/api/teachers/${teacher._id}`, { salaryType, salary: value || 0 });
      successFeedback();
      toast.success("Percentage updated! The teacher list badge is updated.");
      onSaved(salaryType, value || 0);
      onClose();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to update salary percentage"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={!!teacher}
      onClose={saving ? () => undefined : onClose}
      title="Update Percentage & Salary"
      subtitle={teacher ? `${teacher.fullName}${teacher.teacherId ? ` · ${teacher.teacherId}` : ""}` : undefined}
      footer={
        <Row>
          <Button title="Cancel" variant="secondary" style={{ flex: 1 }} block disabled={saving} onPress={onClose} />
          <Button title="Save Rate" accessibilityLabel="Save and update badge" icon="save" style={{ flex: 1 }} block loading={saving} onPress={() => void save()} />
        </Row>
      }
    >
      {teacher ? (
        <Row gap={12}>
          <Avatar uri={photoUrl(teacher.avatar)} name={teacher.fullName} size={42} square />
          <T variant="small" color="muted" style={{ flex: 1 }}>
            Changes the salary model the teacher list, salary calculator and payouts use.
          </T>
        </Row>
      ) : null}
      {full ? (
        <Select label="Salary Model" value={salaryType} options={SALARY_MODEL_OPTIONS} onChange={changeSalaryType} />
      ) : (
        <Segmented
          value={salaryType}
          onChange={changeSalaryType}
          options={[
            { value: "per-student-percentage", label: "Per-Student %", icon: "percent" },
            { value: "monthly", label: "Monthly Fixed", icon: "dollar-sign" },
          ]}
        />
      )}
      <RateFields salaryType={salaryType} salary={salary} setSalary={changeSalary} error={error} />
    </Sheet>
  );
}

/** Set a new password for a teacher (PUT /api/teachers/[id]/password) */
export function PasswordSheet({ teacher, onClose }: { teacher: Pick<Teacher, "_id" | "fullName" | "email"> | null; onClose: () => void }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setPassword("");
    setConfirm("");
    setError("");
  }, [teacher]);

  const save = async () => {
    if (!teacher) return;
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await api.put(`/api/teachers/${teacher._id}/password`, { newPassword: password });
      successFeedback();
      toast.success("Password changed successfully!");
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={!!teacher}
      onClose={saving ? () => undefined : onClose}
      title="Change Password"
      subtitle={teacher ? `${teacher.fullName}${teacher.email ? ` · ${teacher.email}` : ""}` : undefined}
      footer={
        <Row>
          <Button title="Cancel" variant="secondary" style={{ flex: 1 }} block disabled={saving} onPress={onClose} />
          <Button title="Save" accessibilityLabel="Change password" icon="key" style={{ flex: 1 }} block loading={saving} onPress={() => void save()} />
        </Row>
      }
    >
      {error ? <Banner tone="danger" message={error} /> : null}
      <Input label="New Password" required secure value={password} onChangeText={setPassword} placeholder="Min 6 characters" autoCapitalize="none" />
      <Input label="Confirm Password" required secure value={confirm} onChangeText={setConfirm} placeholder="Re-enter password" autoCapitalize="none" />
    </Sheet>
  );
}

const EMPTY_PAYMENT: Required<PaymentInfo> = { method: "Bank Transfer", accountName: "", accountNumber: "", bankName: "", routingNumber: "" };

/** The teacher's payout account (PUT /api/teachers/[id] with { paymentInfo }) */
export function PaymentInfoSheet({ teacher, onClose, onSaved }: { teacher: Pick<Teacher, "_id" | "fullName" | "paymentInfo"> | null; onClose: () => void; onSaved: (info: PaymentInfo) => void }) {
  const [form, setForm] = useState<Required<PaymentInfo>>(EMPTY_PAYMENT);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const info = teacher?.paymentInfo;
    setForm(
      info
        ? { method: info.method || "Bank Transfer", accountName: info.accountName || "", accountNumber: info.accountNumber || "", bankName: info.bankName || "", routingNumber: info.routingNumber || "" }
        : EMPTY_PAYMENT
    );
  }, [teacher]);

  const set = (key: keyof PaymentInfo) => (value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  const save = async () => {
    if (!teacher) return;
    setSaving(true);
    try {
      await api.put(`/api/teachers/${teacher._id}`, { paymentInfo: form });
      successFeedback();
      toast.success("Payment info saved successfully!");
      onSaved(form);
      onClose();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to update"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={!!teacher}
      onClose={saving ? () => undefined : onClose}
      title="Payment Information"
      subtitle={teacher?.fullName}
      footer={
        <Row>
          <Button title="Cancel" variant="secondary" style={{ flex: 1 }} block disabled={saving} onPress={onClose} />
          <Button title="Save" accessibilityLabel="Save payment info" icon="save" variant="success" style={{ flex: 1 }} block loading={saving} onPress={() => void save()} />
        </Row>
      }
    >
      <Select label="Payment Method" value={form.method} options={PAYMENT_METHOD_OPTIONS} onChange={set("method")} />
      <Input label="Account Name" value={form.accountName} onChangeText={set("accountName")} placeholder="Account Holder Name" />
      <Input label="Account Number" value={form.accountNumber} onChangeText={set("accountNumber")} placeholder="Account or Phone Number" />
      <Input label="Bank / Provider Name" value={form.bankName} onChangeText={set("bankName")} placeholder="e.g. Dutch Bangla Bank" />
      <Input label="Routing Number / Branch" value={form.routingNumber} onChangeText={set("routingNumber")} placeholder="Optional routing or branch info" />
    </Sheet>
  );
}
