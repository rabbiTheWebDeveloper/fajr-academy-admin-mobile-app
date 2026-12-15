import React, { useEffect, useMemo, useState } from "react";
import { View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Banner, Button, Card, Field, Input, MonthPicker, Row, Segmented, Select, Sheet, T, type Option } from "@/ui";
import { SALARY_TYPE_OPTIONS, applyFormChange, cleanAmount, validateSalaryForm, type SalaryForm, type SalaryFormErrors } from "@/screens/teacher-pay/lib/salary-form";
import type { TeacherChoice } from "@/screens/teacher-pay/lib/types";

interface SalaryFormSheetProps {
  visible: boolean;
  onClose: () => void;
  /** "create" lets the teacher be chosen; "edit" shows the record's teacher read-only */
  mode: "create" | "edit";
  /** The form the sheet opens with (read each time the sheet opens) */
  initial: SalaryForm;
  /** "Name (ID)" of the record being edited */
  editTeacherLabel?: string;
  teachers: TeacherChoice[];
  teachersLoading: boolean;
  teachersError?: string;
  onRetryTeachers?: () => void;
  /** Pick the first teacher when the form opens without one (both web pages do) */
  preselectFirstTeacher?: boolean;
  /** Label of the payout field: the two web pages word it differently */
  amountLabel: string;
  notesPlaceholder: string;
  submitting: boolean;
  /** The server's last error for this form, shown inside the sheet as on the reports page */
  serverError?: string;
  onSubmit: (form: SalaryForm) => void;
}

/** The website's "Generate Salary Record" / "Edit Salary Record" modal */
export default function SalaryFormSheet({
  visible,
  onClose,
  mode,
  initial,
  editTeacherLabel,
  teachers,
  teachersLoading,
  teachersError,
  onRetryTeachers,
  preselectFirstTeacher,
  amountLabel,
  notesPlaceholder,
  submitting,
  serverError,
  onSubmit,
}: SalaryFormSheetProps) {
  const { c } = useTheme();
  const [form, setForm] = useState<SalaryForm>(initial);
  const [errors, setErrors] = useState<SalaryFormErrors>({});

  // Start from the caller's form every time the sheet opens
  useEffect(() => {
    if (!visible) return;
    setForm(initial);
    setErrors({});
  }, [visible, initial]);

  // The teacher list may arrive after the sheet opened: then the first teacher is picked, as on the website
  useEffect(() => {
    if (!visible || !preselectFirstTeacher || mode !== "create" || teachers.length === 0) return;
    setForm((prev) => (prev.teacherId ? prev : { ...prev, teacherId: teachers[0]._id }));
  }, [visible, preselectFirstTeacher, mode, teachers]);

  const teacherOptions = useMemo<Option[]>(() => teachers.map((t) => ({ value: t._id, label: `${t.fullName || "Teacher"} (${t.teacherId || "No ID"})`, description: t.phone || t.email || undefined })), [teachers]);

  const change = (key: keyof SalaryForm, value: string) => {
    setForm((prev) => applyFormChange(prev, key, value));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const submit = () => {
    const found = validateSalaryForm(form, mode);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    onSubmit(form);
  };

  const monthly = form.salaryType === "monthly";
  const knownType = SALARY_TYPE_OPTIONS.some((o) => o.value === form.salaryType);
  const isCreate = mode === "create";

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={isCreate ? "Generate Salary Record" : "Edit Salary Record"}
      full
      footer={
        <Row>
          <Button title="Cancel" variant="secondary" block style={{ flex: 1 }} onPress={onClose} disabled={submitting} />
          <Button title={isCreate ? "Generate Record" : "Save Changes"} icon="check" block style={{ flex: 1 }} loading={submitting} onPress={submit} />
        </Row>
      }
    >
      {serverError ? <Banner tone="danger" message={serverError} /> : null}

      {isCreate ? (
        <View style={{ gap: 6 }}>
          <Select
            label="Select Teacher"
            required
            value={form.teacherId || null}
            options={teacherOptions}
            onChange={(id) => change("teacherId", id)}
            placeholder={teachersLoading ? "Loading teachers..." : "Choose a teacher..."}
            disabled={teachersLoading}
            searchable
            icon="user"
            error={errors.teacherId}
          />
          {teachersError && !teachersLoading ? (
            <Row gap={8}>
              <T variant="caption" color="danger" style={{ flex: 1 }}>
                {teachersError}
              </T>
              {onRetryTeachers ? <Button title="Retry" variant="ghost" size="sm" icon="refresh-cw" onPress={onRetryTeachers} /> : null}
            </Row>
          ) : null}
        </View>
      ) : (
        <Field label="Teacher" error={errors.teacherId}>
          <View style={{ padding: 12, borderRadius: radius.md, backgroundColor: c.surfaceAlt, borderWidth: 1, borderColor: c.border }}>
            <T variant="bodyStrong">{editTeacherLabel || "—"}</T>
          </View>
        </Field>
      )}

      <Field label="Salary Month" required error={errors.month}>
        <MonthPicker value={/^\d{4}-\d{2}$/.test(form.month) ? form.month : initial.month} onChange={(m) => change("month", m)} />
      </Field>

      <Field label="Calculation Type">
        <Segmented value={form.salaryType} onChange={(type) => change("salaryType", type)} options={SALARY_TYPE_OPTIONS} />
        {!knownType ? (
          <T variant="caption" color="warning">
            This teacher's rate type is "{form.salaryType.replace(/-/g, " ")}", which a salary record cannot store. Choose one of the two types above.
          </T>
        ) : null}
      </Field>

      <Input
        label={monthly ? "Monthly Basic (BDT)" : "Percentage Rate (%)"}
        required
        value={form.baseValue}
        onChangeText={(t) => change("baseValue", cleanAmount(t))}
        keyboardType="decimal-pad"
        placeholder={monthly ? "e.g. 30000" : "e.g. 60"}
        error={errors.baseValue}
      />

      {form.salaryType === "per-student-percentage" ? (
        <Card style={{ gap: 12, backgroundColor: c.surfaceAlt }} padding={12}>
          <Row align="flex-start" gap={12}>
            <Input containerStyle={{ flex: 1 }} label="Total Students" value={form.totalStudents} onChangeText={(t) => change("totalStudents", cleanAmount(t))} keyboardType="number-pad" error={errors.totalStudents} />
            <Input containerStyle={{ flex: 1 }} label="Total Student Fees (BDT)" value={form.totalStudentFees} onChangeText={(t) => change("totalStudentFees", cleanAmount(t))} keyboardType="decimal-pad" error={errors.totalStudentFees} />
          </Row>
        </Card>
      ) : null}

      <Card tone="success" padding={12}>
        <Row align="flex-start" gap={12}>
          <Input containerStyle={{ flex: 1 }} label="Bonus / Extra (BDT)" value={form.bonus} onChangeText={(t) => change("bonus", cleanAmount(t))} keyboardType="decimal-pad" placeholder="0" error={errors.bonus} />
          <Input containerStyle={{ flex: 1 }} label="Deduction / Fine (BDT)" value={form.deduction} onChangeText={(t) => change("deduction", cleanAmount(t))} keyboardType="decimal-pad" placeholder="0" error={errors.deduction} />
        </Row>
      </Card>

      <Input
        label={amountLabel}
        required
        icon="dollar-sign"
        value={form.calculatedAmount}
        onChangeText={(t) => change("calculatedAmount", cleanAmount(t))}
        keyboardType="decimal-pad"
        placeholder="Calculated payout amount"
        hint="Worked out from the fields above; you can type a different amount."
        error={errors.calculatedAmount}
      />

      <Field label="Status">
        <Segmented
          value={form.status}
          onChange={(status) => change("status", status)}
          options={[
            { value: "pending", label: "Pending", icon: "clock" },
            { value: "paid", label: "Paid", icon: "check-circle" },
          ]}
        />
      </Field>

      <Input label="Notes" value={form.notes} onChangeText={(t) => change("notes", t)} placeholder={notesPlaceholder} multiline />
    </Sheet>
  );
}
