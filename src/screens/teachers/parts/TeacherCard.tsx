import React, { useMemo } from "react";
import { Pressable, View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { Avatar, Badge, Card, Divider, Icon, IconButton, Row, T } from "@/ui";

import { calcTeacherProfileCompletion } from "@/screens/teachers/lib/teacher-profile-helper";
import { categoryName, formatCustomDateTime, idCardTone, photoUrl, salaryTypeText, stampUpdatedAt, statusTone, taka, wasUpdatedByOffice } from "@/screens/teachers/parts/helpers";
import type { Teacher } from "@/screens/teachers/parts/types";
import { PillButton, UserStamp, listCompletionTone } from "@/screens/teachers/parts/ui";

export interface TeacherCardActions {
  onOpen: (teacher: Teacher) => void;
  onMenu: (teacher: Teacher) => void;
  /** The salary badge: a % share opens the rate editor (only for accounts with teacher-management:update; the website leaves its badge ungated but gates the same editor everywhere else), a fixed salary opens the salary history (as on the website) */
  onQuickSalary: (teacher: Teacher) => void;
  onSalaryHistory: (teacher: Teacher) => void;
  onStudents: (teacher: Teacher, tab: "assigned" | "history") => void;
  onIdCard: (teacher: Teacher) => void;
}

interface Props extends TeacherCardActions {
  teacher: Teacher;
  /** Serial number across pages (the website's "Sl" column) */
  serial: number;
  canUpdate: boolean;
  canIdCard: boolean;
  /** The fee cards show the students newly assigned in their month, so the count is of those */
  newOnly?: boolean;
}

/** One row of the teacher table as a card: who, designation, versions, rating, salary, students, status, ID card, stamps */
function TeacherCardInner({ teacher: t, serial, canUpdate, canIdCard, newOnly, onOpen, onMenu, onQuickSalary, onSalaryHistory, onStudents, onIdCard }: Props) {
  const { c } = useTheme();
  const completion = useMemo(() => calcTeacherProfileCompletion(t), [t]);
  const category = categoryName(t);
  const isShare = t.salaryType === "per-student-percentage";
  const salary = t.salary || 0;
  // The students of the month picked in the fee cards, like the fees beside them; the students assigned right now when
  // the month's figures are not loaded
  const now = Number(t.studentCount) || 0;
  const monthCount = typeof t.monthStudentCount === "number" ? t.monthStudentCount : null;
  const nowText = `${now} assigned now${typeof t.activeStudentCount === "number" ? ` (${t.activeStudentCount} active)` : ""}`;

  return (
    <Card padding={0} onPress={() => onOpen(t)}>
      <Row gap={12} align="flex-start" style={{ padding: 14, paddingBottom: 10 }}>
        <Avatar uri={photoUrl(t.avatar)} name={t.fullName} size={46} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Row gap={6}>
            <T variant="caption" color="faint">
              #{serial}
            </T>
            <T variant="title" numberOfLines={1} style={{ flex: 1 }}>
              {t.fullName}
            </T>
          </Row>
          {t.email ? (
            <T variant="small" color="muted" numberOfLines={1}>
              {t.email}
            </T>
          ) : null}
          <T variant="mono" color="muted" numberOfLines={1}>
            ID: {t.teacherId || "—"}
          </T>
        </View>
        <IconButton icon="more-vertical" accessibilityLabel={`Actions for ${t.fullName}`} onPress={() => onMenu(t)} />
      </Row>

      <View style={{ paddingHorizontal: 14, gap: 10, paddingBottom: 12 }}>
        <Row wrap gap={6}>
          <Badge label={t.status || "—"} tone={statusTone(t.status)} />
          <PillButton label={`Profile ${completion.pct}%`} tone={listCompletionTone(completion.pct)} icon="user-check" onPress={() => onOpen(t)} accessibilityLabel={`Profile is ${completion.pct}% complete. Open teacher details`} />
          <Row gap={3}>
            <Icon name="star" size={13} color={c.warning} />
            <T variant="smallStrong">{t.rating ? t.rating.toFixed(1) : "N/A"}</T>
          </Row>
        </Row>

        <View style={{ gap: 4 }}>
          <T variant="bodyStrong" numberOfLines={1}>
            {t.designation || "—"}
          </T>
          <Row wrap gap={6}>
            {category ? <Badge label={category} tone="info" /> : null}
            {t.version?.length ? t.version.map((v) => <Badge key={v} label={v} tone="neutral" />) : null}
          </Row>
        </View>

        <Divider />

        <Row wrap gap={8}>
          {isShare ? (
            canUpdate ? (
              <PillButton label={`${salary}% Share`} icon="percent" tone="violet" solid onPress={() => onQuickSalary(t)} accessibilityLabel="Update percentage rate" />
            ) : (
              <PillButton label={`${salary}% Share`} icon="percent" tone="violet" solid />
            )
          ) : salary > 0 ? (
            <PillButton label={`${taka(salary)} · ${salaryTypeText(t.salaryType) || "monthly"}`} icon="dollar-sign" tone="success" onPress={() => onSalaryHistory(t)} accessibilityLabel="View salary history and vouchers" />
          ) : canUpdate ? (
            <PillButton label="Set %" icon="plus" tone="violet" onPress={() => onQuickSalary(t)} />
          ) : (
            <Badge label="Salary not set" tone="neutral" />
          )}
          {!isShare && salary > 0 && canUpdate ? <PillButton label="Edit rate" icon="edit-2" tone="neutral" onPress={() => onQuickSalary(t)} /> : null}
        </Row>

        <Row wrap gap={8}>
          <PillButton
            label={`${monthCount ?? now} ${newOnly && monthCount !== null ? "New" : "Students"}${monthCount !== null && monthCount !== now ? ` · now ${now}` : ""}`}
            icon="users"
            tone="primary"
            onPress={() => onStudents(t, "assigned")}
            accessibilityLabel={`Assigned students: ${monthCount !== null ? `${monthCount} in the month, ` : ""}${nowText}`}
          />
          <PillButton label="History" icon="clock" tone="violet" onPress={() => onStudents(t, "history")} accessibilityLabel="Student assignment history" />
          {canIdCard ? <PillButton label={`ID: ${t.idCardStatus || "pending"}`} icon="credit-card" tone={idCardTone(t.idCardStatus)} onPress={() => onIdCard(t)} accessibilityLabel="View and approve the ID card" /> : null}
        </Row>

        <Pressable onPress={() => onOpen(t)} style={{ gap: 8, paddingTop: 2 }}>
          <UserStamp label="Created" user={t.createdBy} when={formatCustomDateTime(t.createdAt)} />
          {wasUpdatedByOffice(t) ? <UserStamp label="Updated" user={t.lastUpdatedBy} when={formatCustomDateTime(stampUpdatedAt(t))} /> : null}
        </Pressable>
      </View>
    </Card>
  );
}

export const TeacherCard = React.memo(TeacherCardInner);
