import React, { useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";

import { absoluteUrl, api, errorMessage } from "@/api/client";
import { usePermissions } from "@/auth/PermissionContext";
import { copyText, successFeedback } from "@/lib/device";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useNav, useRouteParams, useSetTitle } from "@/navigation/nav";
import { Avatar, Badge, Button, ButtonRow, Card, ErrorState, IconButton, InfoGrid, Row, Screen, SectionHeader, SkeletonCard, SkeletonList, T, confirmAsync, toast } from "@/ui";
import { PhoneLine, StudentAvatar, UserStamp } from "@/screens/students/parts/bits";
import { IdCardSheet } from "@/screens/students/parts/IdCardSheet";
import { idCardModel } from "@/screens/students/parts/id-card";
import { canDeleteStudents, courseTitleOf, formatCustomDateTime, stampUpdatedAt, statusTone, useStudentLookups, type PersonInfo, type StudentReply } from "@/screens/students/parts/shared";
import { deleteStudent, useStudentSheets } from "@/screens/students/parts/useStudentSheets";

const money = (value?: number) => (value !== undefined && value !== null ? formatMoney(value) : "—");

function StaffRow({ label, role, person }: { label: string; role: string; person?: PersonInfo | null }) {
  return (
    <View style={{ gap: 6 }}>
      <T variant="caption" color="faint">
        {label}
      </T>
      {person ? (
        <Row gap={10}>
          <Avatar uri={person.avatar ? absoluteUrl(person.avatar) : null} name={person.name} size={36} />
          <View style={{ flex: 1 }}>
            <T variant="bodyStrong">{person.name}</T>
            <T variant="label" color="faint">
              {role}
            </T>
          </View>
        </Row>
      ) : (
        <T color="faint">—</T>
      )}
    </View>
  );
}

/** "Student Details" (the website's View Student dialog), with the row actions, the ID card and certificate approval */
export default function StudentsDetailScreen() {
  const nav = useNav();
  const setTitle = useSetTitle();
  const { can, user } = usePermissions();
  const { id } = useRouteParams<{ id: string }>();
  const lookups = useStudentLookups("list");
  const { data, loading, error, refreshing, refresh, reload, retry } = useFetch<StudentReply>(id ? `/api/students/${id}` : null);
  const [showCard, setShowCard] = useState(false);
  const [certBusy, setCertBusy] = useState(false);
  // The DELETE is running (the button spins); the ref also blocks a second confirm while the first is open
  const [deleting, setDeleting] = useState(false);
  const deletingRef = useRef(false);

  const student = data?.success ? data.student : undefined;
  const sheets = useStudentSheets(lookups, reload);
  const course = student ? courseTitleOf(student, lookups.courses) : "";
  const canFemale = can("female-photos");
  const cardModel = useMemo(
    () =>
      student
        ? idCardModel(
            {
              _id: student._id,
              fullName: student.fullName,
              studentId: student.studentId,
              fatherName: student.fatherName,
              motherName: student.motherName,
              course,
              teacherName: student.teacherInfo?.name,
              gender: student.gender,
              avatar: student.avatar,
              bloodGroup: student.bloodGroup,
            },
            canFemale
          )
        : null,
    [student, course, canFemale]
  );

  useEffect(() => {
    const name = student?.fullName || student?.studentNumber || student?.studentId;
    if (name) setTitle(name);
  }, [student, setTitle]);

  if (!id) {
    return (
      <Screen>
        <ErrorState title="No student chosen" message="Open a student from the student list." />
      </Screen>
    );
  }
  if (loading && !data) {
    return (
      <Screen>
        <SkeletonCard lines={3} />
        <SkeletonList count={3} lines={4} />
      </Screen>
    );
  }
  if (!student) {
    return (
      <Screen onRefresh={refresh} refreshing={refreshing}>
        <ErrorState message={error || data?.message || "Student not found"} onRetry={retry} />
      </Screen>
    );
  }

  const canUpdate = can("student-crm", "update");

  const toggleCertificate = async () => {
    const approve = !student.certificateApproved;
    const ok = await confirmAsync({
      title: approve ? "Approve certificate?" : "Revoke certificate approval?",
      message: approve ? "The student will be able to see and download the course certificate in the student portal." : "The student will no longer be able to see or download the certificate.",
      confirmText: approve ? "Approve" : "Revoke",
      destructive: !approve,
    });
    if (!ok) return;
    setCertBusy(true);
    try {
      const reply = await api.patch<{ success: boolean; message?: string }>(`/api/students/${student._id}/certificate`, { approved: approve });
      if (!reply.success) {
        toast.error(reply.message || "Could not update the certificate approval.");
        return;
      }
      successFeedback();
      toast.success(reply.message || (approve ? "Certificate approved successfully" : "Certificate approval revoked"));
      await reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setCertBusy(false);
    }
  };

  const remove = async () => {
    if (deletingRef.current) return;
    deletingRef.current = true;
    if (await deleteStudent(student, () => setDeleting(true))) {
      // Stays busy until the page has gone
      nav.back();
      return;
    }
    deletingRef.current = false;
    setDeleting(false);
  };

  const details = [
    { label: "Student Name", value: student.fullName || "—" },
    { label: "Father's Name", value: student.fatherName || "—" },
    { label: "Mother's Name", value: student.motherName || "—" },
    { label: "Age", value: student.age ? String(student.age) : "—" },
    { label: "Student Number", value: student.studentNumber || "—" },
    { label: "STU- ID", value: student.studentId || "—", mono: true },
    { label: "Admission Date", value: student.admissionDate ? formatDate(student.admissionDate) : "—" },
    { label: "Admission Fee", value: money(student.admissionFee) },
    { label: "Course", value: course || "—" },
    { label: "Monthly Fee", value: money(student.monthlyFee) },
    { label: "Monthly Due", value: money(student.monthlyDue) },
    { label: "Class Starting Date", value: student.classStartingDate ? formatDate(student.classStartingDate) : "—" },
    { label: "Email", value: student.email || "—", full: true },
    { label: "Gender", value: student.gender || "—" },
    { label: "Status", value: student.status || "—" },
    { label: "Note", value: student.notes || "—", full: true },
  ];

  return (
    <>
      <Screen onRefresh={refresh} refreshing={refreshing}>
        <Card style={{ gap: 12 }}>
          <Row gap={14}>
            <StudentAvatar student={student} size={60} />
            <View style={{ flex: 1, gap: 4 }}>
              <T variant="h2">{student.fullName || student.studentNumber || student.studentId}</T>
              {student.email ? (
                <Row gap={4}>
                  <T variant="small" color="muted" numberOfLines={1} style={{ flex: 1 }}>
                    {student.email}
                  </T>
                  <IconButton icon="copy" size={30} accessibilityLabel="Copy email" onPress={() => void copyText(student.email || "", "Email copied")} />
                </Row>
              ) : null}
              <Row gap={6} wrap>
                {student.studentId ? <Badge label={student.studentId} tone="primary" /> : null}
                {student.status ? <Badge label={student.status} tone={statusTone(student.status)} /> : null}
              </Row>
            </View>
          </Row>
          {student.studentId ? <Button title="Copy Student ID" icon="copy" variant="ghost" size="sm" onPress={() => void copyText(student.studentId || "", "Student ID copied")} /> : null}
        </Card>

        {student.phone || student.whatsappNumber ? (
          <Card style={{ gap: 4 }}>
            <SectionHeader title="Contact" icon="phone" />
            {student.phone ? (
              <View>
                <T variant="caption" color="faint">
                  Phone Number
                </T>
                <PhoneLine phone={student.phone} />
              </View>
            ) : null}
            {student.whatsappNumber ? (
              <View>
                <T variant="caption" color="faint">
                  WhatsApp Number
                </T>
                <PhoneLine phone={student.whatsappNumber} whatsapp />
              </View>
            ) : null}
          </Card>
        ) : null}

        <Card style={{ gap: 12 }}>
          <SectionHeader title="Student Details" icon="user" />
          <InfoGrid items={details} />
        </Card>

        <Card style={{ gap: 14 }}>
          <SectionHeader title="Assigned Staff" icon="users" />
          <StaffRow label="Teacher" role="Faculty Member" person={student.teacherInfo} />
          <Button
            title={student.teacherInfo ? `View Teacher History (${student.teacherHistory?.length || 1})` : "Teacher History"}
            icon="clock"
            variant="secondary"
            size="sm"
            onPress={() => sheets.open("history", student)}
          />
          <StaffRow label="CRM In Charge" role="Admin Staff" person={student.crmInfo} />
        </Card>

        <Card style={{ gap: 14 }}>
          <SectionHeader title="Record" icon="file-text" />
          <View style={{ gap: 4 }}>
            <T variant="caption" color="faint">
              Created By
            </T>
            <UserStamp large label="Created" icon="user-plus" user={student.createdBy} when={formatCustomDateTime(student.createdAt)} />
          </View>
          <View style={{ gap: 4 }}>
            <T variant="caption" color="faint">
              Last Updated By
            </T>
            <UserStamp large label="Updated" icon="edit-3" user={student.lastUpdatedBy} when={formatCustomDateTime(stampUpdatedAt(student))} />
          </View>
        </Card>

        <Card style={{ gap: 12 }}>
          <SectionHeader title="ID Card & Certificate" icon="credit-card" />
          <Button title="Official Student ID Card" icon="credit-card" variant="navy" block onPress={() => setShowCard(true)} />
          <Row justify="space-between" align="flex-start">
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="bodyStrong">Course certificate</T>
              <T variant="small" color="muted">
                {student.certificateApproved
                  ? `Approved${student.certificateApprovedAt ? ` on ${formatDateTime(student.certificateApprovedAt)}` : ""}. The student can download it in the portal.`
                  : "Not approved yet. The student's certificate stays locked until it is approved."}
              </T>
            </View>
            <Badge label={student.certificateApproved ? "Approved" : "Locked"} tone={student.certificateApproved ? "success" : "neutral"} />
          </Row>
          {canUpdate ? (
            <Button
              title={student.certificateApproved ? "Revoke Certificate" : "Approve Certificate"}
              icon={student.certificateApproved ? "x-circle" : "award"}
              variant={student.certificateApproved ? "dangerSoft" : "success"}
              block
              loading={certBusy}
              onPress={() => void toggleCertificate()}
            />
          ) : null}
        </Card>

        <Card style={{ gap: 12 }}>
          <SectionHeader title="Actions" icon="sliders" />
          <ButtonRow>
            {canUpdate ? <Button title="Edit" icon="edit-2" size="sm" onPress={() => sheets.open("edit", student)} /> : null}
            {canUpdate ? <Button title="Schedule" icon="calendar" size="sm" variant="secondary" onPress={() => sheets.open("schedule", student)} /> : null}
            {canUpdate ? <Button title="Password" icon="key" size="sm" variant="secondary" onPress={() => sheets.open("password", student)} /> : null}
            <Button title="Payments" icon="dollar-sign" size="sm" variant="secondary" onPress={() => sheets.open("payments", student)} />
            <Button title="Teacher History" icon="clock" size="sm" variant="secondary" onPress={() => sheets.open("history", student)} />
            {canDeleteStudents(user) ? <Button title={deleting ? "Deleting..." : "Delete"} icon="trash-2" size="sm" variant="dangerSoft" loading={deleting} onPress={() => void remove()} /> : null}
          </ButtonRow>
        </Card>
      </Screen>

      {showCard && cardModel ? <IdCardSheet model={cardModel} onClose={() => setShowCard(false)} /> : null}
      {sheets.element}
    </>
  );
}
