import React, { useEffect, useMemo, useState } from "react";

import { api, errorMessage } from "@/api/client";
import type { Role, UserAccount } from "@/screens/system/roles/types";
import { Banner, Button, Input, Row, Select, Sheet, T, Toggle, toast, type Option } from "@/ui";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface UserForm {
  fullName: string;
  email: string;
  password: string;
  role: string;
  phone: string;
  emergencyContactNumber: string;
  designation: string;
  employeeId: string;
  department: string;
  bloodGroup: string;
  isActive: boolean;
}

const BLOOD_GROUPS: Option[] = [{ value: "", label: "Not set" }, ...["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((g) => ({ value: g, label: g }))];

const emptyForm = (role: string): UserForm => ({ fullName: "", email: "", password: "", role, phone: "", emergencyContactNumber: "", designation: "", employeeId: "", department: "Administration", bloodGroup: "", isActive: true });

interface UserFormSheetProps {
  visible: boolean;
  /** The account being edited; null to create one */
  user: UserAccount | null;
  roles: Role[];
  onClose: () => void;
  onSaved: () => void;
}

/** The website's "Create User / Edit User" dialog. Permissions come from the chosen role on the server. */
export function UserFormSheet({ visible, user, roles, onClose, onSaved }: UserFormSheetProps) {
  const [form, setForm] = useState<UserForm>(emptyForm(""));
  const [sendWelcomeEmail, setSendWelcomeEmail] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setForm(
      user
        ? {
            fullName: user.fullName,
            email: user.email,
            password: "",
            role: user.role,
            phone: user.phone || "",
            emergencyContactNumber: user.emergencyContactNumber || "",
            designation: user.designation || "",
            employeeId: user.employeeId || "",
            department: user.department || "Administration",
            bloodGroup: user.bloodGroup || "",
            isActive: user.isActive !== false,
          }
        : emptyForm(roles[0]?.name || "admin")
    );
    setSendWelcomeEmail(true);
    setError("");
    // Only when the sheet opens: a roles reload in the background must not wipe what is being typed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, user]);

  const roleOptions = useMemo<Option[]>(() => {
    const options: Option[] = roles.length === 0 ? [{ value: "admin", label: "Admin" }] : roles.map((r) => ({ value: r.name, label: `${r.name} (${r.permissions?.length || 0} perms)` }));
    // Built-in roles (admin, super-admin, teacher, staff…) have no Role document. Without this entry an account
    // holding one shows an empty Role field, and an admin may "fill it in" with a custom role and demote the account.
    const current = user?.role;
    if (current && !options.some((o) => o.value === current)) {
      options.unshift({ value: current, label: current, description: "Current role of this account" });
    }
    return options;
  }, [roles, user]);

  const set = <K extends keyof UserForm>(key: K, value: UserForm[K]) => setForm((prev) => ({ ...prev, [key]: value }));

  const save = async () => {
    setError("");
    // The website's form checks (required fields, email format, at least 6 characters)
    if (!form.fullName.trim() || !form.email.trim() || !form.role) {
      setError("Full name, email and role are required.");
      return;
    }
    if (!EMAIL_PATTERN.test(form.email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!user && !form.password) {
      setError("A password is required for a new user.");
      return;
    }
    if (form.password && form.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setSaving(true);
    try {
      if (user) {
        const { password, ...rest } = form;
        await api.put(`/api/users/${user._id}`, rest);
        // PUT /api/users/[id] ignores a password, so a new one goes through the reset route
        if (password) await api.put(`/api/users/${user._id}/password`, { newPassword: password });
        toast.success("User updated!");
      } else {
        const d = await api.post<{ success?: boolean; emailSent?: boolean; emailError?: string; user?: { employeeId?: string } }>("/api/users", { ...form, sendWelcomeEmail });
        const empId = d.user?.employeeId || "—";
        if (d.emailSent) toast.success(`User created (${empId}) & welcome email sent!`);
        else if (sendWelcomeEmail && d.emailError) toast.error(`User created (${empId}), but email could not be sent.`);
        else toast.success(`User created! Employee ID: ${empId}`);
      }
      onSaved();
      onClose();
    } catch (e) {
      setError(errorMessage(e, "Failed to save user."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      full
      title={user ? "Edit User" : "Create User"}
      subtitle="Permissions are automatically inherited from the assigned role"
      footer={
        <Row>
          <Button title="Cancel" variant="secondary" block style={{ flex: 1 }} onPress={onClose} />
          <Button title={saving ? "Saving..." : user ? "Update User" : "Create User"} variant="navy" block style={{ flex: 1 }} loading={saving} onPress={save} />
        </Row>
      }
    >
      {error ? <Banner tone="danger" message={error} /> : null}
      <Input label="Full Name" required icon="user" value={form.fullName} onChangeText={(v) => set("fullName", v)} placeholder="e.g. John Doe" />
      <Input label="Email" required icon="mail" value={form.email} onChangeText={(v) => set("email", v)} placeholder="john@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
      <Input label="Employee ID" icon="hash" value={form.employeeId} onChangeText={(v) => set("employeeId", v)} placeholder={user ? "FJRE-…" : "Left blank: the next FJRE number"} autoCapitalize="characters" />
      <Input label="Designation" icon="briefcase" value={form.designation} onChangeText={(v) => set("designation", v)} placeholder="e.g. Sales Executive" />
      <Input label="Department" icon="layers" value={form.department} onChangeText={(v) => set("department", v)} placeholder="Administration" />
      <Input label="Phone" icon="phone" value={form.phone} onChangeText={(v) => set("phone", v)} placeholder="+88017..." keyboardType="phone-pad" />
      <Input label="Emergency Contact" icon="phone-call" value={form.emergencyContactNumber} onChangeText={(v) => set("emergencyContactNumber", v)} placeholder="+88018..." keyboardType="phone-pad" />
      <Select label="Blood Group" icon="droplet" value={form.bloodGroup} options={BLOOD_GROUPS} onChange={(v) => set("bloodGroup", v)} />
      <Select label="Role" required icon="shield" value={form.role} options={roleOptions} onChange={(v) => set("role", v)} />
      <Select
        label="Status"
        icon="activity"
        value={form.isActive ? "active" : "inactive"}
        options={[
          { value: "active", label: "Active" },
          { value: "inactive", label: "Inactive" },
        ]}
        onChange={(v) => set("isActive", v === "active")}
      />
      <Input
        label="Password"
        required={!user}
        hint={user ? "Leave blank to keep the current password" : undefined}
        icon="lock"
        secure
        value={form.password}
        onChangeText={(v) => set("password", v)}
        placeholder="Min 6 characters"
        autoCapitalize="none"
        autoCorrect={false}
      />
      {!user ? <Toggle value={sendWelcomeEmail} onChange={setSendWelcomeEmail} label="Send welcome email" description="Emails the login details and a link to set a new password" /> : null}
    </Sheet>
  );
}

/** The website's "Reset Password" dialog for one account */
export function ResetPasswordSheet({ user, onClose }: { user: UserAccount | null; onClose: () => void }) {
  const [password, setPassword] = useState("");
  const [sendEmail, setSendEmail] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setPassword("");
      setSendEmail(true);
    }
  }, [user]);

  const save = async () => {
    if (!user) return;
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters.");
      return;
    }
    setSaving(true);
    try {
      const d = await api.put<{ emailSent?: boolean; emailError?: string }>(`/api/users/${user._id}/password`, { newPassword: password, sendEmail });
      if (d.emailSent) toast.success(`Password for ${user.fullName} reset & instructions emailed!`);
      else if (sendEmail && d.emailError) toast.error(`Password reset, but email failed: ${d.emailError}`);
      else toast.success(`Password for ${user.fullName} reset!`);
      onClose();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to reset."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={!!user}
      onClose={onClose}
      title="Reset Password"
      subtitle={user ? `For: ${user.fullName}` : undefined}
      footer={
        <Row>
          <Button title="Cancel" variant="secondary" block style={{ flex: 1 }} onPress={onClose} />
          <Button title={saving ? "Updating..." : "Set New Password"} variant="navy" block style={{ flex: 1 }} loading={saving} onPress={save} />
        </Row>
      }
    >
      <Input label="New Password" required icon="lock" secure value={password} onChangeText={setPassword} placeholder="Min 6 characters" autoCapitalize="none" autoCorrect={false} autoFocus />
      <T variant="caption" color="faint">
        The new password also applies to a teacher, student or staff profile with the same email.
      </T>
      <Toggle value={sendEmail} onChange={setSendEmail} label="Email the new password" description={user?.email} />
    </Sheet>
  );
}
