// Add or correct one day of a person's attendance (the website's "Edit Attendance" dialog in employee-modal.tsx).
// Without the Update right the same sheet only shows the day's record, with the Delete button when the Delete right allows it.
import React, { useEffect, useState } from "react";

import { api, errorMessage } from "@/api/client";
import { minutesToTime24, timeToMinutes } from "@/lib/format";
import { Button, Input, Row, Select, Sheet, TimeField, confirmAsync, toast } from "@/ui";
import { RecordSections } from "@/screens/hr/attendance/RecordDetailsSheet";
import { HR_LIMITS, dayLabel, type MonthDay } from "@/screens/hr/lib/attendance-config";
import { HrBadge, StateBadge } from "@/screens/hr/parts";

type DayStatus = "completed" | "checked-in";

// The website's "Present & Completed (Check-in & Check-out)" and "Still Working (Check-in only)": the part in brackets
// is the second line, so the one-line box on a phone shows the whole status and the hint under it the rest
const STATUS_OPTIONS: { value: DayStatus; label: string; description: string }[] = [
  { value: "completed", label: "Present & Completed", description: "Check-in & Check-out" },
  { value: "checked-in", label: "Still Working", description: "Check-in only" },
];

/** "09:15 AM" (as stored) to the 24-hour "09:15" the time picker and the route both take; the fallback when it cannot be read */
function to24(time: string | undefined, fallback: string): string {
  if (!time) return fallback;
  const minutes = timeToMinutes(time);
  return minutes === null ? fallback : minutesToTime24(minutes);
}

interface Props {
  visible: boolean;
  day: MonthDay | null;
  /** The person whose day it is */
  userId: string;
  /** Saving a day (PUT) needs the hr-attendance Update right; without it the sheet is read only */
  canSave: boolean;
  /** The Delete button needs the hr-attendance Delete right */
  canDelete: boolean;
  onClose: () => void;
  /** Something was saved or deleted */
  onChanged: () => void;
}

export function EditDaySheet({ visible, day, userId, canSave, canDelete, onClose, onChanged }: Props) {
  const [status, setStatus] = useState<DayStatus>("completed");
  const [checkIn, setCheckIn] = useState("09:00");
  const [checkOut, setCheckOut] = useState("17:00");
  const [notes, setNotes] = useState("");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<{ checkIn?: string; reason?: string }>({});
  const [busy, setBusy] = useState<"save" | "delete" | null>(null);

  // The website's starting values: the record's own times, or 9 to 5 for a day without one
  useEffect(() => {
    if (!visible || !day) return;
    const existing = day.record;
    setCheckIn(to24(existing?.checkIn?.timeString, "09:00"));
    setCheckOut(existing?.checkOut?.timeString ? to24(existing.checkOut.timeString, "17:00") : existing?.state === "working" ? "" : "17:00");
    setStatus(existing?.state === "working" ? "checked-in" : "completed");
    setNotes(existing?.notes || "");
    setReason(existing?.editReason || "HR Attendance Entry");
    setErrors({});
  }, [visible, day]);

  const save = async () => {
    if (!day) return;
    const problems: typeof errors = {};
    if (!checkIn) problems.checkIn = "Enter the check-in time.";
    if (!reason.trim()) problems.reason = "Say why you are making this change.";
    setErrors(problems);
    if (Object.keys(problems).length) return;

    setBusy("save");
    try {
      const reply = await api.put<{ message?: string }>(`/api/hr/attendance/employee/${userId}`, {
        dateString: day.date,
        checkInTime: checkIn,
        checkOutTime: status === "completed" ? checkOut : "",
        status,
        notes,
        editReason: reason,
      });
      toast.success(reply.message || "Attendance record saved successfully.");
      onClose();
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!day) return;
    const ok = await confirmAsync({ title: "Delete this day?", message: `Are you sure you want to delete the attendance record for ${day.date}?`, confirmText: "Delete", destructive: true });
    if (!ok) return;
    setBusy("delete");
    try {
      const reply = await api.delete<{ message?: string }>(`/api/hr/attendance/employee/${userId}`, { date: day.date });
      toast.success(reply.message || "Attendance record deleted successfully.");
      onClose();
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const record = day?.record ?? null;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={canSave ? "Edit Attendance" : "Attendance Record"}
      subtitle={day ? `${dayLabel(day.date)}, ${day.date}` : undefined}
      footer={
        <Row>
          {record && canDelete ? <Button title="Delete" icon="trash-2" variant="dangerSoft" onPress={remove} loading={busy === "delete"} disabled={busy !== null} /> : null}
          <Button title={canSave ? "Cancel" : "Close"} variant="secondary" style={{ flex: 1 }} block onPress={onClose} disabled={busy !== null} />
          {canSave ? <Button title="Save" icon="check" style={{ flex: 1 }} block onPress={save} loading={busy === "save"} disabled={busy !== null} /> : null}
        </Row>
      }
    >
      {canSave ? (
        <>
          <Select label="Attendance Status" value={status} options={STATUS_OPTIONS} onChange={setStatus} hint={STATUS_OPTIONS.find((option) => option.value === status)?.description} />
          {/* Every minute can be chosen: the route takes any time and works the hours out from it */}
          <Row gap={10} align="flex-start">
            <TimeField label="Check-in Time" required value={checkIn} onChange={setCheckIn} error={errors.checkIn} minuteStep={1} containerStyle={{ flex: 1 }} />
            <TimeField
              label="Check-out Time"
              value={status === "completed" ? checkOut : ""}
              onChange={setCheckOut}
              disabled={status === "checked-in"}
              placeholder={status === "checked-in" ? "Still working" : "Choose a time"}
              minuteStep={1}
              containerStyle={{ flex: 1 }}
            />
          </Row>
          <Input
            label="Reason for Change / Entry"
            required
            value={reason}
            onChangeText={(text) => {
              setReason(text);
              setErrors((current) => ({ ...current, reason: undefined }));
            }}
            placeholder="e.g. Forgot device, Manual verification, Network issue"
            maxLength={HR_LIMITS.reasonMax}
            error={errors.reason}
          />
          <Input label="Notes (Optional)" value={notes} onChangeText={setNotes} placeholder="Any special remarks..." multiline maxLength={HR_LIMITS.noteMax} />
        </>
      ) : record ? (
        <>
          <Row gap={6} wrap>
            <StateBadge state={record.state} />
            <HrBadge source={record.source} />
          </Row>
          <RecordSections record={record} />
        </>
      ) : null}
    </Sheet>
  );
}
