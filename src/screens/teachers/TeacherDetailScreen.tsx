import React, { useEffect, useMemo, useState } from "react";
import { View } from "react-native";

import { errorMessage } from "@/api/client";
import { useAuth } from "@/auth/AuthContext";
import { usePermissions } from "@/auth/PermissionContext";
import { callPhone, copyText, openWhatsApp } from "@/lib/device";
import { useFetch } from "@/lib/hooks";
import { useNav, useRouteParams, useSetTitle } from "@/navigation/nav";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Avatar, Badge, Button, ButtonRow, Card, ErrorState, GradientCard, Icon, IconButton, Row, Screen, SkeletonCard, SkeletonTiles, T, toast } from "@/ui";

import { calcTeacherProfileCompletion } from "@/screens/teachers/lib/teacher-profile-helper";
import { CompensationSection, CredentialSections, ExtrasSection, PaymentSection, PortfolioSection, RecordsSection } from "@/screens/teachers/parts/detail/DetailSections";
import { MODULE, categoryName, displayName, idCardTone, isIdCardAuthorized, photoUrl, rateText, seesFemalePhotos, statusTone, whatsAppNumber, yearOf } from "@/screens/teachers/parts/helpers";
import { shareTeacherPortfolio } from "@/screens/teachers/parts/portfolio-share";
import { PasswordSheet, QuickSalarySheet } from "@/screens/teachers/parts/TeacherSheets";
import type { StudentsReply, Teacher, TeacherReply } from "@/screens/teachers/parts/types";
import { Meter, SectionTitle, completionTone } from "@/screens/teachers/parts/ui";

function Metric({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: "primary" | "violet" | "success" }) {
  const { c } = useTheme();
  return (
    <View style={{ width: "48%", flexGrow: 1, padding: 12, borderRadius: radius.md, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, gap: 2 }}>
      <T variant="caption" color="faint">
        {label}
      </T>
      <T variant="bodyStrong" weight="800" color={tone} numberOfLines={1}>
        {value}
      </T>
      {note ? (
        <T variant="caption" color="muted" numberOfLines={1}>
          {note}
        </T>
      ) : null}
    </View>
  );
}

/** Teacher dossier & credentials: everything the website's "View Details" dialog shows, with its actions */
export default function TeacherDetailScreen() {
  const { id } = useRouteParams<{ id: string }>();
  const nav = useNav();
  const setTitle = useSetTitle();
  const { user } = useAuth();
  const { c } = useTheme();
  const { data, loading, error, refreshing, refresh, retry, setData } = useFetch<TeacherReply>(id ? `/api/teachers/${id}` : null);
  const teacher = data?.teacher ?? null;
  // GET /api/teachers/[id] never sends studentCount (only the list route adds it), so the count comes from the
  // teacher's own students route: the same "students whose teacher is this one" the list counts
  const assigned = useFetch<StudentsReply>(id ? `/api/teachers/${id}/students` : null);
  const assignedList = assigned.data?.assigned;
  const studentCount = Array.isArray(assignedList) ? assignedList.length : null;
  const activeStudentCount = Array.isArray(assignedList) ? assignedList.filter((s) => s.status === "active").length : null;
  const studentCountText = studentCount !== null ? String(studentCount) : assigned.error ? "—" : "…";

  const [pdfBusy, setPdfBusy] = useState(false);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [salaryFor, setSalaryFor] = useState<Teacher | null>(null);
  const [passwordFor, setPasswordFor] = useState<Teacher | null>(null);
  const { can } = usePermissions();
  // Edit profile, rate and password need the same right the list asks for before offering "Edit Teacher",
  // "Update Salary Rate / %" and "Change Password", so a read-only role sees none of them here either
  const canUpdate = can(MODULE, "update");

  const completion = useMemo(() => (teacher ? calcTeacherProfileCompletion(teacher) : null), [teacher]);

  useEffect(() => {
    if (teacher) setTitle(teacher.fullName);
  }, [teacher, setTitle]);

  if (loading && !data) {
    return (
      <Screen>
        <SkeletonCard lines={4} />
        <SkeletonTiles count={4} />
        <SkeletonCard lines={6} />
      </Screen>
    );
  }
  if (!teacher || !completion) {
    return (
      <Screen>
        <ErrorState message={error || "Failed to load"} onRetry={retry} />
      </Screen>
    );
  }

  const isFemale = teacher.gender === "female";
  const fullAdmin = seesFemalePhotos(user);
  const showPhoto = !!teacher.avatar && (!isFemale || fullAdmin);
  const canIdCard = isIdCardAuthorized(user);
  const category = categoryName(teacher);
  const isShare = teacher.salaryType === "per-student-percentage";

  const downloadPdf = async () => {
    setPdfBusy(true);
    try {
      await shareTeacherPortfolio(teacher);
      toast.success("Teacher Portfolio & Credentials PDF is ready.");
    } catch (e) {
      toast.error(errorMessage(e, "Failed to generate the teacher portfolio PDF."));
    } finally {
      setPdfBusy(false);
    }
  };

  const refreshAll = async () => {
    await Promise.all([refresh(), assigned.reload()]);
  };

  const openSalaryHistory = () => nav.go("TeachersSalaryHistory", { id: teacher._id });
  const openNotes = () => nav.go("TeachersNotes", { id: teacher._id });
  // The edit form lives on the Add Teacher screen (teacher-ops area), which edits when given the teacher's id
  const openEdit = () => nav.go("TeacherAdd", { id: teacher._id });
  const openStudents = () => nav.go("TeachersStudents", { id: teacher._id, name: teacher.fullName, teacherId: teacher.teacherId ?? "", tab: "assigned" });

  return (
    <>
      <Screen onRefresh={refreshAll} refreshing={refreshing}>
        {/* 1. Profile hero */}
        <Card style={{ gap: 12 }}>
          <Row gap={14} align="flex-start">
            {showPhoto ? (
              <Avatar uri={photoUrl(teacher.avatar)} name={teacher.fullName} size={76} square />
            ) : (
              <View style={{ width: 76, height: 76, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: isFemale ? c.violetSoft : c.successSoft }}>
                <T variant="h1" color={isFemale ? "violet" : "success"}>
                  {teacher.fullName?.charAt(0)?.toUpperCase()}
                </T>
                <T variant="caption" color="muted">
                  {isFemale ? "Purdah" : "Faculty"}
                </T>
              </View>
            )}
            <View style={{ flex: 1, gap: 6 }}>
              <T variant="h2">{displayName(teacher)}</T>
              <Row wrap gap={6}>
                {teacher.designation ? <Badge label={teacher.designation} tone="primary" /> : null}
                {category ? <Badge label={category} tone="violet" /> : null}
                {isFemale ? <Badge label="Islamic Modesty Observed" tone="violet" /> : null}
              </Row>
            </View>
          </Row>
          <Row wrap gap={6}>
            <Badge label={teacher.status || "—"} tone={statusTone(teacher.status)} />
            {(teacher.version ?? []).map((v) => (
              <Badge key={v} label={v} tone="neutral" />
            ))}
            {(teacher.rating ?? 0) > 0 ? <Badge label={`${(teacher.rating ?? 0).toFixed(1)} (${teacher.totalRatings || 0} reviews)`} icon="star" tone="warning" /> : null}
          </Row>
          <View style={{ gap: 4 }}>
            {teacher.teacherId ? (
              <Row gap={8}>
                <Icon name="hash" size={14} color={c.textFaint} />
                <T variant="mono" style={{ flex: 1 }}>
                  {teacher.teacherId}
                </T>
                <IconButton icon="copy" accessibilityLabel="Copy Teacher ID" onPress={() => void copyText(teacher.teacherId as string, "Teacher ID copied")} />
              </Row>
            ) : null}
            <Row gap={8}>
              <Icon name="mail" size={14} color={c.textFaint} />
              <T variant="small" color={teacher.email ? "text" : "faint"} numberOfLines={1} style={{ flex: 1 }}>
                {teacher.email || "No email registered"}
              </T>
              {teacher.email ? <IconButton icon="copy" accessibilityLabel="Copy email" onPress={() => void copyText(teacher.email as string, "Email copied")} /> : null}
            </Row>
            {teacher.phone ? (
              <Row gap={8}>
                <Icon name="phone" size={14} color={c.textFaint} />
                <T variant="mono" style={{ flex: 1 }}>
                  {teacher.phone}
                </T>
                <IconButton icon="copy" accessibilityLabel="Copy phone" onPress={() => void copyText(teacher.phone as string, "Phone copied")} />
                <IconButton icon="phone-call" accessibilityLabel="Call" color={c.primary} onPress={() => void callPhone(teacher.phone as string)} />
                <IconButton icon="message-circle" accessibilityLabel="WhatsApp" color={c.success} onPress={() => void openWhatsApp(whatsAppNumber(teacher.phone as string))} />
              </Row>
            ) : null}
          </View>
          <ButtonRow>
            <Button title={pdfBusy ? "Exporting PDF..." : "Export Portfolio PDF"} icon="download" size="sm" loading={pdfBusy} onPress={() => void downloadPdf()} />
            {canUpdate ? <Button title="Edit Profile" icon="edit-2" variant="outline" size="sm" onPress={openEdit} /> : null}
          </ButtonRow>
        </Card>

        {/* 2. Key metrics */}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          <Metric label="Profile Completion" value={`${completion.pct}%`} note={completion.status.label} tone={completion.pct >= 80 ? "success" : "primary"} />
          <Metric label="Revenue Model / Share" value={rateText(teacher)} note={isShare ? "Per Student" : "Fixed Rate"} tone="violet" />
          <Metric label="Assigned Students" value={`${studentCountText} Students`} note={activeStudentCount !== null ? `${activeStudentCount} active` : assigned.error ? "Could not load the count" : undefined} tone="primary" />
          <Metric label="Faculty Service" value={teacher.currentService || "Active Faculty"} note={`Since ${yearOf(teacher.joinDate)}`} />
        </View>

        {/* 3. Credential score */}
        <Card style={{ gap: 12 }}>
          <SectionTitle icon="star" tone={completionTone(completion.pct)} title="Credential Score" subtitle={`${completion.done} / ${completion.total} Verified Data Points · ${completion.status.label}`} count={`${completion.pct}% Completed`} />
          <Meter pct={completion.pct} tone={completionTone(completion.pct)} height={10} />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {(["personal", "professional", "portfolio", "verification"] as const).map((key) => {
              const cat = completion.byCategory[key];
              return (
                <View key={key} style={{ width: "48%", flexGrow: 1, padding: 10, borderRadius: radius.md, backgroundColor: c.surfaceAlt, gap: 5 }}>
                  <Row justify="space-between" gap={6}>
                    <T variant="caption" weight="700" numberOfLines={1} style={{ flex: 1 }}>
                      {cat.label}
                    </T>
                    <T variant="caption" weight="800" color="primary">
                      {cat.pct}%
                    </T>
                  </Row>
                  <Meter pct={cat.pct} tone={cat.pct >= 80 ? "success" : cat.pct >= 50 ? "warning" : "danger"} height={6} min={0} />
                  <T variant="caption" color="faint">
                    {cat.done}/{cat.total} completed
                  </T>
                </View>
              );
            })}
          </View>
          <Button title={showBreakdown ? "Hide Details" : "View Breakdown"} variant="ghost" size="sm" onPress={() => setShowBreakdown((v) => !v)} />
          {showBreakdown ? (
            <View style={{ gap: 10 }}>
              {completion.missing.length > 0 ? (
                <>
                  <T variant="label" color="danger">
                    Missing or incomplete credentials ({completion.missing.length})
                  </T>
                  <Row wrap gap={6}>
                    {completion.missing.map((m) => (
                      <Badge key={m} label={`✕ ${m}`} tone="danger" />
                    ))}
                  </Row>
                </>
              ) : (
                <T variant="smallStrong" color="success">
                  All {completion.total} required teacher credentials, profile items, and portfolio details are 100% complete!
                </T>
              )}
              {completion.completed.length > 0 ? (
                <>
                  <T variant="label" color="success">
                    Completed & verified data ({completion.completed.length})
                  </T>
                  <Row wrap gap={6}>
                    {completion.completed.map((m) => (
                      <Badge key={m} label={`✓ ${m}`} tone="success" />
                    ))}
                  </Row>
                </>
              ) : null}
            </View>
          ) : null}
        </Card>

        {/* 4. Digital ID card */}
        {canIdCard ? (
          <GradientCard gradient="navy" style={{ gap: 10 }}>
            <Row wrap gap={6}>
              <T variant="label" color="onDark">
                Digital Teacher ID Card
              </T>
              <Badge label={teacher.idCardStatus === "approved" ? "Approved" : teacher.idCardStatus === "rejected" ? "Rejected" : "Pending Approval"} tone={idCardTone(teacher.idCardStatus)} solid />
            </Row>
            <T variant="small" color="onDarkMuted">
              {teacher.idCardStatus === "approved" ? "Official ID Card is approved, active, and accessible in the faculty portal." : "Official ID Card is currently awaiting review and locked from faculty access."}
            </T>
            <Button title="View & Approve ID Card" icon="eye" variant="gold" size="sm" onPress={() => nav.go("TeachersIdCard", { id: teacher._id })} />
          </GradientCard>
        ) : null}

        <PortfolioSection teacher={teacher} pdfBusy={pdfBusy} onPdf={() => void downloadPdf()} />
        <CredentialSections teacher={teacher} />
        <RecordsSection teacher={teacher} />
        <CompensationSection teacher={teacher} studentCountText={studentCountText} onEdit={canUpdate ? () => setSalaryFor(teacher) : undefined} />
        <PaymentSection teacher={teacher} onSalaryHistory={openSalaryHistory} />
        <ExtrasSection teacher={teacher} showNid={!isFemale || fullAdmin} />

        <Card style={{ gap: 10 }}>
          <ButtonRow>
            <Button title="Download Portfolio PDF" icon="download" size="sm" loading={pdfBusy} onPress={() => void downloadPdf()} />
            <Button title="Salary History" icon="file-text" variant="secondary" size="sm" onPress={openSalaryHistory} />
            <Button title="Notes & Timeline" icon="file" variant="secondary" size="sm" onPress={openNotes} />
            <Button title="Assigned Students & History" icon="users" variant="secondary" size="sm" onPress={openStudents} />
            {canUpdate ? <Button title="Edit Full Profile" icon="edit-2" variant="outline" size="sm" onPress={openEdit} /> : null}
            {canUpdate ? <Button title="Change Password" icon="key" variant="outline" size="sm" onPress={() => setPasswordFor(teacher)} /> : null}
          </ButtonRow>
        </Card>
      </Screen>

      <PasswordSheet teacher={passwordFor} onClose={() => setPasswordFor(null)} />
      <QuickSalarySheet
        teacher={salaryFor}
        full
        onClose={() => setSalaryFor(null)}
        onSaved={(salaryType, salary) => setData((prev) => (prev ? { ...prev, teacher: { ...prev.teacher, salaryType, salary } } : prev))}
      />
    </>
  );
}
