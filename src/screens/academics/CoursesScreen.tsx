import React, { useCallback, useMemo, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, errorMessage } from "@/api/client";
import { ReadOnlyNotice, usePermissions } from "@/auth/PermissionContext";
import { useDebounced, useFetch } from "@/lib/hooks";
import { useNav } from "@/navigation/nav";
import { CourseCard } from "@/screens/academics/courses/CourseCard";
import { CourseFormSheet } from "@/screens/academics/courses/CourseFormSheet";
import { CourseStudentsSheet } from "@/screens/academics/courses/CourseStudentsSheet";
import { EnrollSheet } from "@/screens/academics/courses/EnrollSheet";
import { PAGE_LIMIT, STATUS_FILTERS, type Course, type CoursesReply } from "@/screens/academics/courses/types";
import { ActionMenu, Chip, EmptyState, ErrorState, Fab, FilterRow, Pagination, Screen, SearchBar, SkeletonList, SkeletonTiles, StatTile, TileGrid, confirmAsync, toast, useInTabs } from "@/ui";

/** Course Management (the website's /courses): the course list, create / edit / delete, enrolment and curriculum */
export default function CoursesScreen() {
  const { can } = usePermissions();
  const nav = useNav();
  const canCreate = can("course-management", "create");
  const canUpdate = can("course-management", "update");
  const canDelete = can("course-management", "delete");
  // Room under the last row for the Create Course button, which floats above the phone's navigation bar
  const safe = useSafeAreaInsets();
  const inTabs = useInTabs();
  const fabClearance = 96 + (inTabs ? 0 : safe.bottom);

  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim());
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  // A new search starts again at page 1. The reset follows the debounced search and happens while rendering (React's
  // pattern for state that tracks a changing value), so the search and page 1 reach useFetch together as one request.
  // Resetting on each keystroke reached useFetch a render before the search did and sent an extra unfiltered page 1.
  const [pageSearch, setPageSearch] = useState(q);
  if (pageSearch !== q) {
    setPageSearch(q);
    setPage(1);
  }

  const [formOpen, setFormOpen] = useState(false);
  const [editCourse, setEditCourse] = useState<Course | null>(null);
  const [menuFor, setMenuFor] = useState<Course | null>(null);
  const [enrollCourse, setEnrollCourse] = useState<Course | null>(null);
  const [studentsCourse, setStudentsCourse] = useState<Course | null>(null);

  const { data, loading, error, refreshing, refresh, reload, retry } = useFetch<CoursesReply>("/api/courses", { page, limit: PAGE_LIMIT, search: q, status });

  const courses = useMemo(() => data?.courses ?? [], [data]);
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages || 1;
  // The website's header sums the enrolled counts of the courses on the page in view
  const enrolledOnPage = useMemo(() => courses.reduce((sum, course) => sum + (Number(course.enrolledCount) || 0), 0), [courses]);

  const openCurriculum = useCallback((course: Course) => nav.go("AcademicsCurriculum", { id: course._id, title: course.title }), [nav]);

  const openCreate = () => {
    setEditCourse(null);
    setFormOpen(true);
  };

  const deleteCourse = async (course: Course) => {
    const ok = await confirmAsync({
      title: "Delete Course?",
      message: `You are about to delete:\n"${course.title}"\n\nThis will also remove all enrollments linked to this course. This action cannot be undone.`,
      confirmText: "Delete",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/api/courses/${course._id}`);
      toast.success("Course deleted successfully");
      // The last course of the last page is gone: step back a page
      if (courses.length === 1 && page > 1) setPage(page - 1);
      else void reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const changeStatus = (next: string) => {
    setStatus(next);
    setPage(1);
  };

  // useFetch keeps the last reply while a new page, search or status loads (and when that load fails), so the
  // skeleton and the error must not wait for `data` to be empty, or the old page would sit under the new page number
  const list = (() => {
    if (loading) return <SkeletonList count={4} lines={4} />;
    if (error) return <ErrorState title="Could not load courses" message={error} onRetry={retry} />;
    if (courses.length === 0) {
      return (
        <EmptyState
          icon="book-open"
          title="No courses found"
          message={q || status ? "No course matches these filters." : canCreate ? "Create your first course to get started" : "No courses currently available."}
          actionLabel={canCreate && !q && !status ? "Create Course" : undefined}
          onAction={canCreate && !q && !status ? openCreate : undefined}
        />
      );
    }
    return (
      <View style={{ gap: 14 }}>
        {courses.map((course) => (
          <CourseCard key={course._id} course={course} onMenu={setMenuFor} onCurriculum={openCurriculum} onStudents={setStudentsCourse} />
        ))}
      </View>
    );
  })();

  return (
    <>
      <Screen onRefresh={refresh} refreshing={refreshing} contentStyle={canCreate ? { paddingBottom: fabClearance } : undefined}>
        {loading && !data ? (
          <SkeletonTiles count={2} />
        ) : (
          <TileGrid>
            <StatTile label="Courses" value={total} sub={status ? `${STATUS_FILTERS.find((f) => f.value === status)?.label ?? status} only` : "All courses"} icon="book-open" gradient="blue" />
            <StatTile label="Students enrolled" value={enrolledOnPage} sub="On this page" icon="users" gradient="emerald" />
          </TileGrid>
        )}

        <ReadOnlyNotice module="course-management" featureName="Course Management" />

        <SearchBar value={search} onChangeText={setSearch} placeholder="Search by title, ID, or description..." />
        <FilterRow>
          {STATUS_FILTERS.map((filter) => (
            <Chip key={filter.value || "all"} label={filter.label} selected={status === filter.value} onPress={() => changeStatus(filter.value)} />
          ))}
        </FilterRow>

        {list}

        <Pagination page={page} totalPages={totalPages} total={total} onChange={setPage} />
      </Screen>

      {canCreate ? <Fab label="Create Course" onPress={openCreate} /> : null}

      <ActionMenu
        visible={!!menuFor}
        onClose={() => setMenuFor(null)}
        title={menuFor?.title}
        subtitle={menuFor?.courseId}
        actions={[
          { key: "curriculum", label: "Manage Course Curriculum", icon: "layers", onPress: () => menuFor && openCurriculum(menuFor) },
          { key: "students", label: "View Assigned Students", icon: "users", onPress: () => setStudentsCourse(menuFor) },
          { key: "enroll", label: "Enroll Student", icon: "user-plus", hidden: !canUpdate, onPress: () => setEnrollCourse(menuFor) },
          {
            key: "edit",
            label: "Edit Course",
            icon: "edit-2",
            hidden: !canUpdate,
            onPress: () => {
              setEditCourse(menuFor);
              setFormOpen(true);
            },
          },
          { key: "delete", label: "Delete Course", icon: "trash-2", destructive: true, hidden: !canDelete, onPress: () => menuFor && void deleteCourse(menuFor) },
        ]}
      />

      <CourseFormSheet
        visible={formOpen}
        course={editCourse}
        onClose={() => {
          setFormOpen(false);
          setEditCourse(null);
        }}
        onSaved={() => void reload()}
      />

      <EnrollSheet course={enrollCourse} onClose={() => setEnrollCourse(null)} onEnrolled={() => void reload()} />

      <CourseStudentsSheet
        course={studentsCourse}
        onClose={() => setStudentsCourse(null)}
        onEnroll={canUpdate ? (course) => setTimeout(() => setEnrollCourse(course), 300) : undefined}
        onOpenDirectory={(course) => nav.go("Students", { courseId: course._id })}
        onOpenStudent={(target) => nav.go("Students", { search: target })}
      />
    </>
  );
}
