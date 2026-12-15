import React, { useState } from "react";
import { View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { callPhone, copyText } from "@/lib/device";
import { formatDate, titleCase } from "@/lib/format";
import { Avatar, Badge, Button, Card, Checkbox, IconButton, InfoGrid, Input, Row, Sheet, T, toast } from "@/ui";

import { capFirst, photoUrl, taka } from "@/screens/staff/shared";
import { deptLabel, type StaffMember } from "@/screens/staff/list/types";

/** The website's "Staff Details" modal */
export function StaffDetailSheet({ staff, visible, onClose }: { staff: StaffMember | null; visible: boolean; onClose: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Staff Details">
      {staff ? (
        <>
          <Row gap={14}>
            <Avatar uri={photoUrl(staff.avatar)} name={staff.fullName} size={64} />
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <T variant="h2" numberOfLines={2}>
                {staff.fullName}
              </T>
              {staff.designation ? (
                <T variant="small" color="muted">
                  {staff.designation}
                </T>
              ) : null}
              {staff.staffId ? <Badge label={staff.staffId} tone="primary" /> : null}
            </View>
          </Row>
          <Card>
            <InfoGrid
              showEmpty
              items={[
                { label: "Email", value: staff.email || "—" },
                { label: "Phone", value: staff.phone || "—" },
                { label: "Department", value: titleCase(deptLabel(staff.department)) || "—" },
                { label: "Employment", value: titleCase(staff.employmentType) || "—" },
                { label: "Gender", value: titleCase(staff.gender) || "—" },
                { label: "Basic Salary", value: taka(staff.basicSalary) },
                { label: "Status", value: capFirst(staff.status) || "—" },
                { label: "Joined", value: staff.joiningDate ? formatDate(staff.joiningDate, "long") : "—" },
              ]}
            />
          </Card>
          {staff.presentAddress ? (
            <Card>
              <T variant="caption" color="faint">
                Present Address
              </T>
              <T selectable>{staff.presentAddress}</T>
            </Card>
          ) : null}
          <Row wrap>
            {staff.email ? <Button title="Copy email" icon="copy" variant="secondary" size="sm" onPress={() => void copyText(staff.email ?? "", "Email copied")} /> : null}
            {staff.phone ? <Button title="Call" icon="phone" variant="secondary" size="sm" onPress={() => void callPhone(staff.phone ?? "")} /> : null}
          </Row>
        </>
      ) : null}
    </Sheet>
  );
}

/** The website's ResetPasswordModal: PUT /api/staff/{id}/password. Remounted (key) each time it opens. */
export function ResetPasswordSheet({ staff, visible, onClose }: { staff: StaffMember | null; visible: boolean; onClose: () => void }) {
  const [password, setPassword] = useState("");
  const [useDefault, setUseDefault] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!staff) return;
    if (!password || password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await api.put(`/api/staff/${staff._id}/password`, { newPassword: password });
      toast.success(`Password for ${staff.fullName} reset successfully!`);
      onClose();
    } catch (e) {
      setError(errorMessage(e, "Failed to update password."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Reset Password"
      footer={
        <Row>
          <Button title="Cancel" variant="secondary" style={{ flex: 1 }} block onPress={onClose} />
          <Button title={saving ? "Resetting..." : "Reset Password"} style={{ flex: 1 }} block loading={saving} onPress={() => void submit()} />
        </Row>
      }
    >
      {staff ? (
        <T color="muted">
          Set a new password for staff member: <T variant="bodyStrong">{staff.fullName}</T>
          {staff.email ? ` (${staff.email})` : ""}
        </T>
      ) : null}
      <Input
        label="New Password"
        required
        secure
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          setError("");
        }}
        placeholder="Min. 6 characters"
        disabled={useDefault}
        autoCapitalize="none"
        error={error}
      />
      <Checkbox
        checked={useDefault}
        onChange={(checked) => {
          setUseDefault(checked);
          setPassword(checked ? "123456" : "");
          setError("");
        }}
        label="Use default password (123456)"
      />
    </Sheet>
  );
}

/** Copy button used on the staff card for IDs */
export function CopyIdButton({ value }: { value: string }) {
  return <IconButton icon="copy" size={30} accessibilityLabel="Copy staff ID" onPress={() => void copyText(value, "Staff ID copied")} />;
}
