// Record leave for a person (the website's "Record Employee Leave" dialog in employee-modal.tsx).
import React, { useEffect, useState } from "react";
import type { ViewStyle } from "react-native";

import { api, errorMessage } from "@/api/client";
import { Button, DateField, Input, Row, Select, Sheet, toast } from "@/ui";
import { HR_LIMITS, LEAVE_TYPES, LEAVE_TYPE_LABELS, type LeaveType } from "@/screens/hr/lib/attendance-config";

const TYPE_OPTIONS = LEAVE_TYPES.map((type) => ({ value: type, label: `${LEAVE_TYPE_LABELS[type]} Leave` }));

/** Each date box grows to fill its line and wraps below the other when two of them would not fit */
const DATE_BOX: ViewStyle = { flexGrow: 1, flexShrink: 1, flexBasis: 220 };

interface Props {
  visible: boolean;
  userId: string;
  personName: string;
  /** The month on screen: the dates start on its first day, as on the website */
  month: string;
  onClose: () => void;
  onSaved: () => void;
}

export function LeaveSheet({ visible, userId, personName, month, onClose, onSaved }: Props) {
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [leaveType, setLeaveType] = useState<LeaveType>("casual");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<{ fromDate?: string; toDate?: string }>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setFromDate(`${month}-01`);
    setToDate(`${month}-01`);
    setLeaveType("casual");
    setReason("");
    setErrors({});
  }, [visible, month]);

  const save = async () => {
    const problems: typeof errors = {};
    if (!fromDate) problems.fromDate = "Choose the first day.";
    if (!toDate) problems.toDate = "Choose the last day.";
    setErrors(problems);
    if (Object.keys(problems).length) return;

    setSaving(true);
    try {
      const reply = await api.post<{ message?: string }>(`/api/hr/attendance/employee/${userId}/leave`, { fromDate, toDate, leaveType, reason });
      toast.success(reply.message || "Leave recorded successfully.");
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
      title="Record Employee Leave"
      subtitle={`Record an approved leave for ${personName}.`}
      footer={
        <Row>
          <Button title="Cancel" variant="secondary" style={{ flex: 1 }} block onPress={onClose} disabled={saving} />
          <Button title="Save Leave" icon="check" style={{ flex: 1 }} block onPress={save} loading={saving} />
        </Row>
      }
    >
      {/* A whole date ("Wed, 30 Sep 2026") needs about 200 px, so the two boxes sit side by side only where both fit
          (a tablet) and stack on a phone instead of hiding the year */}
      <Row gap={14} align="flex-start" wrap>
        <DateField
          label="From Date"
          required
          value={fromDate}
          onChange={(next) => {
            setFromDate(next);
            // Keep the range in order when the first day moves past the last
            if (next && toDate && next > toDate) setToDate(next);
            setErrors((current) => ({ ...current, fromDate: undefined }));
          }}
          error={errors.fromDate}
          containerStyle={DATE_BOX}
        />
        <DateField
          label="To Date"
          required
          value={toDate}
          min={fromDate || undefined}
          onChange={(next) => {
            setToDate(next);
            setErrors((current) => ({ ...current, toDate: undefined }));
          }}
          error={errors.toDate}
          containerStyle={DATE_BOX}
        />
      </Row>
      <Select label="Leave Type" value={leaveType} options={TYPE_OPTIONS} onChange={setLeaveType} />
      <Input label="Reason (Optional)" value={reason} onChangeText={setReason} placeholder="Reason or medical certificate details..." multiline maxLength={HR_LIMITS.reasonMax} />
    </Sheet>
  );
}
