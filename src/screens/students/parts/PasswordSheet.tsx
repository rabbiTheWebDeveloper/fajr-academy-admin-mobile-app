import React, { useState } from "react";

import { api, errorMessage } from "@/api/client";
import { successFeedback } from "@/lib/device";
import { Banner, Button, Input, Row, Sheet, toast } from "@/ui";
import type { SaveReply, Student } from "@/screens/students/parts/shared";

/** "Change Password" (website PasswordModal): PUT /api/students/[id]/password with { newPassword } */
export function PasswordSheet({ student, onClose }: { student: Student; onClose: () => void }) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (saving) return;
    setError("");
    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setSaving(true);
    try {
      const reply = await api.put<SaveReply>(`/api/students/${student._id}/password`, { newPassword });
      if (!reply.success) {
        setError(reply.message || "Failed to change password.");
        setSaving(false);
        return;
      }
      successFeedback();
      toast.success("Password changed successfully!");
      onClose();
    } catch (e) {
      setError(errorMessage(e, "Network error. Please try again."));
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title="Change Password"
      subtitle={[student.fullName || student.studentNumber || student.studentId, student.email].filter(Boolean).join(" · ")}
      footer={
        <Row>
          <Button title="Cancel" variant="secondary" style={{ flex: 1 }} block onPress={onClose} disabled={saving} />
          <Button title={saving ? "Changing..." : "Change Password"} icon="key" style={{ flex: 1.4 }} block loading={saving} onPress={() => void submit()} />
        </Row>
      }
    >
      {error ? <Banner tone="danger" message={error} /> : null}
      <Input label="New Password" required value={newPassword} onChangeText={setNewPassword} placeholder="Min 6 characters" secure autoCapitalize="none" autoFocus />
      <Input label="Confirm Password" required value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Re-enter password" secure autoCapitalize="none" onSubmitEditing={() => void submit()} />
    </Sheet>
  );
}
