import React, { useMemo, useState } from "react";
import { FlatList, Pressable, View } from "react-native";

import { callPhone, copyText, openWhatsApp } from "@/lib/device";
import { titleCase } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import type { Course, CourseDetailReply, EnrolledStudent } from "@/screens/academics/courses/types";
import { whatsappNumber } from "@/screens/academics/lib/contact";
import { useTheme } from "@/theme/ThemeContext";
import { ActionMenu, Avatar, Badge, Button, ButtonRow, EmptyState, ErrorState, Icon, Row, SearchBar, Sheet, SkeletonList, T } from "@/ui";

const StudentRow = React.memo(function StudentRow({ student, onPress }: { student: EnrolledStudent; onPress: (student: EnrolledStudent) => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={() => onPress(student)} android_ripple={{ color: c.border }} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingHorizontal: 18 }}>
      <Avatar uri={student.avatar} name={student.fullName} size={38} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T variant="bodyStrong" numberOfLines={1}>
          {student.fullName || "Unnamed student"}
        </T>
        <T variant="small" color="muted" numberOfLines={1}>
          <T variant="mono" color="primary">
            {student.studentId || "—"}
          </T>
          {student.phone ? ` · ${student.phone}` : ""}
        </T>
      </View>
      <Badge label={titleCase(student.status || "active")} tone={student.status === "active" ? "success" : "neutral"} />
      <Icon name="chevron-right" size={16} color={c.textFaint} />
    </Pressable>
  );
});

interface CourseStudentsSheetProps {
  /** The course whose students are on show; null keeps the sheet closed */
  course: Course | null;
  onClose: () => void;
  /** Opens the enrol form for this course (left out when the role may not enrol) */
  onEnroll?: (course: Course) => void;
  /** Opens the student list filtered to this course */
  onOpenDirectory: (course: Course) => void;
  /** Opens the student list searched for one student */
  onOpenStudent: (search: string) => void;
}

/** The students assigned to a course (the website's CourseStudentsModal) */
export function CourseStudentsSheet({ course, onClose, onEnroll, onOpenDirectory, onOpenStudent }: CourseStudentsSheetProps) {
  const [search, setSearch] = useState("");
  const [menuFor, setMenuFor] = useState<EnrolledStudent | null>(null);
  const { data, loading, error, retry } = useFetch<CourseDetailReply>(course ? `/api/courses/${course._id}` : null, undefined, { refetchOnFocus: false });

  // The reply for the course on show (the previous course's list must not flash while the next one loads)
  const students = useMemo<EnrolledStudent[]>(() => {
    if (!course || !data?.course || data.course._id !== course._id) return [];
    return (data.course.enrollments ?? []).map((row) => row.student ?? { _id: row._id });
  }, [course, data]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return students;
    return students.filter((s) => s.fullName?.toLowerCase().includes(q) || s.studentId?.toLowerCase().includes(q) || s.phone?.toLowerCase().includes(q) || s.email?.toLowerCase().includes(q));
  }, [students, search]);

  const close = () => {
    setSearch("");
    setMenuFor(null);
    onClose();
  };

  // Also true for the moment between opening and the request starting, so the empty state never flashes
  const stillLoading = !!course && (loading || (!error && (!data?.course || data.course._id !== course._id)));
  // `students` is empty until this course's reply is in, so the counts wait for it rather than print a false 0
  const countsReady = !stillLoading && !error;

  return (
    <>
      <Sheet
        visible={!!course}
        onClose={close}
        full
        scroll={false}
        title={course?.title}
        subtitle={course ? `Course ID: ${course.courseId || course._id}` : undefined}
        footer={
          countsReady ? (
            <T variant="small" color="muted" center>
              Showing {filtered.length} of {students.length} assigned students
            </T>
          ) : stillLoading ? (
            <T variant="small" color="muted" center>
              Loading assigned students...
            </T>
          ) : undefined
        }
      >
        <View style={{ paddingHorizontal: 18, paddingTop: 12, paddingBottom: 8, gap: 10 }}>
          <Row gap={6} wrap>
            <Badge label={course?.level?.toUpperCase() || "COURSE"} tone="primary" />
            {countsReady ? <Badge label={`${students.length} Enrolled Students`} tone="success" icon="users" /> : null}
          </Row>
          <SearchBar value={search} onChangeText={setSearch} placeholder="Search by student name or ID..." />
          <ButtonRow>
            <Button
              title="Open in Student Directory"
              icon="users"
              variant="outline"
              size="sm"
              onPress={() => {
                if (!course) return;
                close();
                onOpenDirectory(course);
              }}
            />
            {onEnroll ? (
              <Button
                title="Enroll Student"
                icon="user-plus"
                variant="success"
                size="sm"
                onPress={() => {
                  if (!course) return;
                  close();
                  onEnroll(course);
                }}
              />
            ) : null}
          </ButtonRow>
        </View>

        {stillLoading ? (
          <SkeletonList count={5} style={{ paddingHorizontal: 18, paddingTop: 4 }} />
        ) : error ? (
          <ErrorState compact title="Failed to load assigned students" message={error} onRetry={retry} />
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(item) => item._id}
            keyboardShouldPersistTaps="handled"
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingBottom: 12 }}
            initialNumToRender={14}
            renderItem={({ item }) => <StudentRow student={item} onPress={setMenuFor} />}
            ListEmptyComponent={
              <EmptyState
                compact
                icon="users"
                title="No students found"
                message={search ? "No matching students for your search query." : "No students currently assigned to this course."}
              />
            }
          />
        )}
      </Sheet>

      <ActionMenu
        visible={!!menuFor}
        onClose={() => setMenuFor(null)}
        title={menuFor?.fullName || "Student"}
        subtitle={menuFor?.studentId}
        actions={[
          {
            key: "directory",
            label: "View student in directory",
            icon: "external-link",
            onPress: () => {
              const target = menuFor?.studentId || menuFor?.fullName || "";
              close();
              onOpenStudent(target);
            },
          },
          { key: "call", label: "Call", icon: "phone", description: menuFor?.phone, hidden: !menuFor?.phone, onPress: () => void callPhone(menuFor?.phone ?? "") },
          { key: "whatsapp", label: "WhatsApp", icon: "message-circle", description: menuFor?.phone, hidden: !menuFor?.phone, onPress: () => void openWhatsApp(whatsappNumber(menuFor?.phone ?? "")) },
          { key: "copy-id", label: "Copy student ID", icon: "copy", hidden: !menuFor?.studentId, onPress: () => void copyText(menuFor?.studentId ?? "", "Student ID copied") },
          { key: "copy-email", label: "Copy email", icon: "mail", description: menuFor?.email, hidden: !menuFor?.email, onPress: () => void copyText(menuFor?.email ?? "", "Email copied") },
        ]}
      />
    </>
  );
}
