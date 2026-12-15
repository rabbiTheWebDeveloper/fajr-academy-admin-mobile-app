import React, { useMemo, useState } from "react";
import { View, type ViewStyle } from "react-native";

import { api, errorMessage } from "@/api/client";
import { useAuth } from "@/auth/AuthContext";
import { usePermissions } from "@/auth/PermissionContext";
import { successFeedback } from "@/lib/device";
import { academyDateKey } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Banner, Button, DateField, Icon, Input, Row, Sheet, T, TimeField, toast, type Option } from "@/ui";
import { isValidPhoneNumber } from "@/screens/students/parts/phone";
import { byName, dateTimeLocal, formatRoleLabel, idOf, isCrmOrSalesUser, isoDay, type SaveReply, type Student, type TeacherLite, type CourseLite, type UserLite } from "@/screens/students/parts/shared";
import { StudentFormFields, toNumber, type StudentForm } from "@/screens/students/parts/StudentFormFields";

// The timestamp date and time sit side by side only when each has room for its whole value ("Wed, 11 Nov 2026",
// "10:30 AM"); on a narrow phone (360 px) the row wraps and each takes the full width instead of being cut off.
const DATE_BOX: ViewStyle = { flexGrow: 1, flexBasis: 185 };
const TIME_BOX: ViewStyle = { flexGrow: 1, flexBasis: 145 };

interface Props {
  student: Student;
  teachers: TeacherLite[];
  courses: CourseLite[];
  users: UserLite[];
  onClose: () => void;
  onSaved: () => void;
  onOpenTeacherHistory: (student: Student) => void;
}

function formOf(student: Student): StudentForm {
  return {
    fullName: student.fullName || "",
    fatherName: student.fatherName || "",
    motherName: student.motherName || "",
    age: student.age !== null && student.age !== undefined ? String(student.age) : "",
    whatsappNumber: student.whatsappNumber || "",
    email: student.email || "",
    password: "",
    gender: student.gender || "male",
    status: student.status || "active",
    phone: student.phone || "",
    crmRefId: student.crmRefId || "",
    admissionDate: isoDay(student.admissionDate),
    admissionFee: String(student.admissionFee || 0),
    course: idOf(student.course as string | { _id: string } | null | undefined),
    monthlyFee: String(student.monthlyFee || 0),
    monthlyDue: String(student.monthlyDue || 0),
    teacherId: idOf(student.teacherId),
    classStartingDate: isoDay(student.classStartingDate),
    notes: student.notes || "",
  };
}

/** "YYYY-MM-DDTHH:MM" split for the date and time pickers, and joined back */
const datePart = (value: string) => value.slice(0, 10);
const timePart = (value: string) => value.slice(11, 16);
const joinDateTime = (date: string, time: string) => (date ? `${date}T${time || "00:00"}` : "");

/** "Edit Student" (website EditStudentModal): every field, the teacher-change note, and the super admin's timestamps */
export function EditStudentSheet({ student, teachers, courses, users, onClose, onSaved, onOpenTeacherHistory }: Props) {
  const { c } = useTheme();
  const { user } = useAuth();
  const { isSuperAdmin: contextSuperAdmin } = usePermissions();
  const isSuperAdmin = user?.role === "super-admin" || user?.role === "admin" || !!user?.permissions?.includes("*") || contextSuperAdmin;

  const [form, setForm] = useState<StudentForm>(() => formOf(student));
  const [createdAt, setCreatedAt] = useState(() => dateTimeLocal(student.createdAt));
  const [updatedAt, setUpdatedAt] = useState(() => dateTimeLocal(student.updatedAt));
  const [changeDate, setChangeDate] = useState(() => academyDateKey());
  const [changeNote, setChangeNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [whatsappError, setWhatsappError] = useState("");

  const originalTeacherId = idOf(student.teacherId);
  const teacherChanged = form.teacherId !== originalTeacherId;

  // Only the CRM and sales staff, A to Z, with their role
  const crmOptions = useMemo<Option[]>(
    () =>
      users
        .filter(isCrmOrSalesUser)
        .sort(byName)
        .map((u) => ({ value: u._id, label: `${u.fullName || "User"} (${formatRoleLabel(u.role)})` })),
    [users]
  );

  const set = (patch: Partial<StudentForm>) => {
    setForm((current) => ({ ...current, ...patch }));
    if ("phone" in patch && phoneError) setPhoneError("");
    if ("whatsappNumber" in patch && whatsappError) setWhatsappError("");
  };

  const submit = async () => {
    if (saving) return;
    setError("");
    setPhoneError("");
    setWhatsappError("");
    if (!form.fullName.trim()) {
      setError("Full Name is required.");
      return;
    }
    // A number left as it was on the record is not re-checked: the app's validator is simpler than the website's
    // libphonenumber, and an untouched number must never stop the other fields from being saved
    const phone = form.phone.trim();
    const whatsapp = form.whatsappNumber.trim();
    if (phone && phone !== (student.phone || "").trim() && !isValidPhoneNumber(phone)) {
      setPhoneError("Please enter a valid international phone number.");
      setError("Please enter a valid phone number.");
      return;
    }
    if (whatsapp && whatsapp !== (student.whatsappNumber || "").trim() && !isValidPhoneNumber(whatsapp)) {
      setWhatsappError("Please enter a valid international WhatsApp number.");
      setError("Please enter a valid WhatsApp number.");
      return;
    }

    // The edit route never takes a password; the rest goes as the website sends it
    const { password: _password, ...fields } = form;
    const payload: Record<string, unknown> = {
      ...fields,
      admissionFee: toNumber(form.admissionFee),
      monthlyFee: toNumber(form.monthlyFee),
      monthlyDue: toNumber(form.monthlyDue),
    };
    if (teacherChanged) {
      payload.assignedAt = changeDate;
      payload.unassignedAt = changeDate;
      payload.assignNote = changeNote;
      payload.unassignNote = changeNote;
    }
    if (isSuperAdmin) {
      if (createdAt.trim()) payload.createdAt = createdAt;
      if (updatedAt.trim()) payload.updatedAt = updatedAt;
    }

    setSaving(true);
    try {
      const reply = await api.put<SaveReply>(`/api/students/${student._id}`, payload);
      if (!reply.success) {
        setError(reply.message || "Failed to update student.");
        setSaving(false);
        return;
      }
      successFeedback();
      toast.success("Student updated successfully!");
      onSaved();
      onClose();
    } catch (e) {
      setError(errorMessage(e, "Network error. Please try again."));
      setSaving(false);
    }
  };

  const historyLink = (
    <Button title="Teacher History" icon="clock" variant="ghost" size="sm" onPress={() => onOpenTeacherHistory(student)} />
  );

  const teacherChangeBlock = teacherChanged ? (
    <View style={{ gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: c.violetSoft }}>
      <Row gap={6}>
        <Icon name="zap" size={14} color={c.violetText} />
        <T variant="smallStrong" color="violet">
          Teacher Assignment Change Detected
        </T>
      </Row>
      <T variant="caption" color="violet">
        This change will be recorded in the student&apos;s teacher assignment history.
      </T>
      <DateField label="Effective Date" value={changeDate} onChange={setChangeDate} />
      <Input label="Reason / Note (Optional)" value={changeNote} onChangeText={setChangeNote} placeholder="e.g. Schedule transfer, course progress..." />
    </View>
  ) : null;

  return (
    <Sheet
      visible
      full
      onClose={onClose}
      title="Edit Student"
      subtitle={[student.studentId, student.email || student.fullName].filter(Boolean).join(" · ") || "Update student record and details"}
      footer={
        <>
          {/* Pinned next to Save (as the website pins it outside the scrolling form), so it shows wherever the person is in the form */}
          {error ? <Banner tone="danger" message={error} onClose={() => setError("")} /> : null}
          <Row>
            <Button title="Cancel" variant="secondary" style={{ flex: 1 }} block onPress={onClose} disabled={saving} />
            <Button title={saving ? "Saving..." : "Save Changes"} icon="save" style={{ flex: 1.4 }} block loading={saving} onPress={() => void submit()} />
          </Row>
        </>
      }
    >
      <StudentFormFields
        form={form}
        set={set}
        phoneError={phoneError}
        whatsappError={whatsappError}
        teachers={teachers}
        courses={courses}
        crmOptions={crmOptions}
        crmLabel="CRM In Charge (After Sales / New Sales / CRM)"
        crmPlaceholder="Select CRM In Charge"
        academicAction={historyLink}
        afterTeacher={teacherChangeBlock}
      />

      {isSuperAdmin ? (
        <View style={{ gap: 12, padding: 14, borderRadius: radius.md, backgroundColor: c.warningSoft }}>
          <Row justify="space-between">
            <Row gap={6} style={{ flex: 1 }}>
              <Icon name="shield" size={15} color={c.warningText} />
              <T variant="label" color="warning" style={{ flex: 1 }}>
                System Timestamps
              </T>
            </Row>
            <Badge label="Super Admin" tone="warning" />
          </Row>
          <T variant="caption" color="warning">
            Override the student registration created date (createdAt) and last updated date (updatedAt). Times are Bangladesh time.
          </T>

          <Row justify="space-between">
            <T variant="smallStrong" color="muted">
              Created Date (Registration)
            </T>
            {student.createdAt ? <Button title="Reset original" variant="ghost" size="sm" onPress={() => setCreatedAt(dateTimeLocal(student.createdAt))} /> : null}
          </Row>
          <Row align="flex-start" wrap>
            <DateField value={datePart(createdAt)} onChange={(d) => setCreatedAt(joinDateTime(d, timePart(createdAt)))} clearable containerStyle={DATE_BOX} />
            <TimeField value={timePart(createdAt)} onChange={(t) => setCreatedAt(joinDateTime(datePart(createdAt) || academyDateKey(), t))} minuteStep={1} containerStyle={TIME_BOX} />
          </Row>

          <Row justify="space-between">
            <T variant="smallStrong" color="muted">
              Updated Date (Last Modified)
            </T>
            <Row gap={0}>
              <Button title="Set now" variant="ghost" size="sm" onPress={() => setUpdatedAt(dateTimeLocal(new Date()))} />
              {student.updatedAt ? <Button title="Reset" variant="ghost" size="sm" onPress={() => setUpdatedAt(dateTimeLocal(student.updatedAt))} /> : null}
            </Row>
          </Row>
          <Row align="flex-start" wrap>
            <DateField value={datePart(updatedAt)} onChange={(d) => setUpdatedAt(joinDateTime(d, timePart(updatedAt)))} clearable containerStyle={DATE_BOX} />
            <TimeField value={timePart(updatedAt)} onChange={(t) => setUpdatedAt(joinDateTime(datePart(updatedAt) || academyDateKey(), t))} minuteStep={1} containerStyle={TIME_BOX} />
          </Row>
        </View>
      ) : null}
    </Sheet>
  );
}
