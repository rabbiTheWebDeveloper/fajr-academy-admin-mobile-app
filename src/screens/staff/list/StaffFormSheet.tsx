import React, { useState } from "react";

import { api, errorMessage } from "@/api/client";
import { Button, Checkbox, Input, Row, Select, Sheet, toast } from "@/ui";

import { DEPARTMENTS, EMPLOYMENT_OPTIONS, GENDER_OPTIONS, type StaffForm } from "@/screens/staff/list/types";

type Errors = Partial<Record<keyof StaffForm, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Props {
  visible: boolean;
  onClose: () => void;
  /** "add" shows the password field and posts; "edit" puts to /api/staff/{id} */
  mode: "add" | "edit";
  initial: StaffForm;
  staffId?: string;
  title: string;
  onSaved: () => void;
}

/**
 * The website's StaffFormModal. The parent remounts it (key) each time it opens, so the fields always start
 * from `initial`.
 */
export function StaffFormSheet({ visible, onClose, mode, initial, staffId, title, onSaved }: Props) {
  const [form, setForm] = useState<StaffForm>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const isAdd = mode === "add";

  const set = (field: keyof StaffForm) => (value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  // The fields the website marks `required` (and the browser's own e-mail check)
  const validate = (): Errors => {
    const next: Errors = {};
    if (!form.fullName.trim()) next.fullName = "Full name is required.";
    if (!form.email.trim()) next.email = "Email is required.";
    else if (!EMAIL_RE.test(form.email.trim())) next.email = "Enter a valid email address.";
    if (isAdd && !form.password) next.password = "Password is required.";
    if (!form.designation.trim()) next.designation = "Designation is required.";
    if (!form.gender) next.gender = "Choose a gender.";
    if (!form.department) next.department = "Choose a department.";
    return next;
  };

  const save = async () => {
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      // The form's own "use default password" switch is not a staff field, and edits never send a password
      const body = {
        fullName: form.fullName,
        email: form.email,
        phone: form.phone,
        gender: form.gender,
        department: form.department,
        designation: form.designation,
        employmentType: form.employmentType,
        basicSalary: Number(form.basicSalary) || 0,
        presentAddress: form.presentAddress,
        permanentAddress: form.permanentAddress,
        bio: form.bio,
      };
      if (isAdd) {
        await api.post("/api/staff", { ...body, password: form.password });
        toast.success("Staff member added successfully!");
      } else {
        await api.put(`/api/staff/${staffId}`, body);
        toast.success("Staff member updated!");
      }
      onClose();
      onSaved();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      full
      footer={
        <Row>
          <Button title="Cancel" variant="secondary" style={{ flex: 1 }} block onPress={onClose} />
          <Button title={saving ? "Saving..." : isAdd ? "Add Staff Member" : "Save Changes"} variant="navy" style={{ flex: 1 }} block loading={saving} onPress={() => void save()} />
        </Row>
      }
    >
      <Input label="Full Name" required value={form.fullName} onChangeText={set("fullName")} placeholder="e.g. Fatima Zahra" error={errors.fullName} />
      <Input label="Email" required value={form.email} onChangeText={set("email")} placeholder="staff@company.com" keyboardType="email-address" autoCapitalize="none" error={errors.email} />
      <Input label="Phone" value={form.phone} onChangeText={set("phone")} placeholder="+880..." keyboardType="phone-pad" />

      {isAdd ? (
        <>
          <Input
            label="Password"
            required
            secure
            value={form.password}
            onChangeText={set("password")}
            placeholder="Min. 6 characters"
            disabled={form.useDefaultPassword}
            autoCapitalize="none"
            error={errors.password}
          />
          <Checkbox
            checked={form.useDefaultPassword}
            onChange={(checked) => {
              setForm((prev) => ({ ...prev, useDefaultPassword: checked, password: checked ? "123456" : "" }));
              setErrors((prev) => ({ ...prev, password: undefined }));
            }}
            label="Use default password (123456)"
          />
        </>
      ) : null}

      <Input label="Designation" required value={form.designation} onChangeText={set("designation")} placeholder="e.g. Sales Executive" error={errors.designation} />
      <Input label="Basic Salary (৳)" value={form.basicSalary} onChangeText={set("basicSalary")} placeholder="0" keyboardType="numeric" />
      <Input label="Present Address" value={form.presentAddress} onChangeText={set("presentAddress")} placeholder="Current address" />
      <Input label="Permanent Address" value={form.permanentAddress} onChangeText={set("permanentAddress")} placeholder="Permanent address" />
      <Select label="Gender" required value={form.gender} options={GENDER_OPTIONS} onChange={set("gender")} placeholder="Select..." error={errors.gender} />
      <Select label="Department" required value={form.department} options={DEPARTMENTS} onChange={set("department")} placeholder="Select..." error={errors.department} />
      <Select label="Employment Type" value={form.employmentType} options={EMPLOYMENT_OPTIONS} onChange={set("employmentType")} />
      <Input label="Bio / Notes" value={form.bio} onChangeText={set("bio")} placeholder="Optional notes about this staff member..." multiline />
    </Sheet>
  );
}
