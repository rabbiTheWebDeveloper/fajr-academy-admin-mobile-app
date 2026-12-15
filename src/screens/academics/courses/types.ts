import type { Tone } from "@/theme/palette";
import type { Option } from "@/ui";

/**
 * Records and replies of the website's /courses page (src/app/(dashboard)/courses/page.tsx) and its routes:
 * /api/courses, /api/courses/[id], /api/courses/[id]/curriculum, /api/courses/[id]/enroll.
 */

export type LessonType = "lecture" | "recitation" | "exercise" | "quiz" | "reading";
export type LiveDrillType = "Live Drill" | "Online Teaching Guide";

/** One class inside a phase (CourseCurriculumModal.tsx: Lesson) */
export interface Lesson {
  id: string;
  title: string;
  classNumber?: string;
  duration?: string;
  type?: LessonType;
  topic?: string;
  liveDrillType?: LiveDrillType;
  liveDrill?: string;
  portalTask?: string;
  teacherCheckmark?: string;
  description?: string;
  resourceLink?: string;
  isFreePreview?: boolean;
}

/** One phase of a course's curriculum (CourseCurriculumModal.tsx: CurriculumModule) */
export interface CurriculumModule {
  id: string;
  title: string;
  phaseNumber?: string;
  classRange?: string;
  description?: string;
  duration?: string;
  hasTwoAssessments?: boolean;
  formativeAssessment?: string;
  summativeAssessment?: string;
  assessmentNote?: string;
  lessons: Lesson[];
}

export type CourseStatus = "draft" | "published" | "archived";
export type CourseLevel = "beginner" | "intermediate" | "advanced";

export interface Course {
  _id: string;
  courseId?: string;
  title: string;
  description?: string;
  level?: CourseLevel;
  status?: CourseStatus;
  thumbnail?: string;
  language?: string;
  isActive?: boolean;
  /** Live count of assigned students, worked out by the list route */
  enrolledCount?: number;
  /** The course's phases, attached by the list route from the Curriculum collection */
  curriculum?: CurriculumModule[];
  createdAt?: string;
}

/** GET /api/courses */
export interface CoursesReply {
  success: boolean;
  courses: Course[];
  total: number;
  page: number;
  totalPages: number;
}

export interface EnrolledStudent {
  _id: string;
  fullName?: string;
  studentId?: string;
  avatar?: string | null;
  status?: string;
  phone?: string;
  email?: string;
}

/** One row of course.enrollments in GET /api/courses/[id]: the student sits under `student` */
export interface EnrollmentRow {
  _id: string;
  student?: EnrolledStudent | null;
  enrolledAt?: string;
  status?: string;
}

/** GET /api/courses/[id] */
export interface CourseDetailReply {
  success: boolean;
  course: Course & { enrollments?: EnrollmentRow[] };
}

/** GET /api/courses/[id]/curriculum */
export interface CurriculumReply {
  success: boolean;
  courseTitle: string;
  courseId?: string;
  curriculum: CurriculumModule[];
  totalModules: number;
  totalLessons: number;
}

/** The body of POST /api/courses and PUT /api/courses/[id], exactly the fields the web form sends */
export interface CourseForm {
  title: string;
  description: string;
  level: CourseLevel;
  status: CourseStatus;
  thumbnail: string;
  language: string;
  isActive: boolean;
}

export const EMPTY_FORM: CourseForm = {
  title: "",
  description: "",
  level: "beginner",
  status: "draft",
  thumbnail: "",
  language: "English",
  isActive: true,
};

/** Courses per page, as on the website */
export const PAGE_LIMIT = 12;

export const STATUS_TONES: Record<string, Tone> = {
  published: "success",
  draft: "warning",
  archived: "neutral",
};

export const LEVEL_TONES: Record<string, Tone> = {
  beginner: "primary",
  intermediate: "violet",
  advanced: "danger",
};

export const LEVEL_LABELS: Record<string, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export const LEVEL_OPTIONS: Option<CourseLevel>[] = [
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
];

export const STATUS_OPTIONS: Option<CourseStatus>[] = [
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
  { value: "archived", label: "Archived" },
];

/** The status filter above the list ("" = All Status) */
export const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: "", label: "All Status" },
  { value: "published", label: "Published" },
  { value: "draft", label: "Draft" },
  { value: "archived", label: "Archived" },
];

/** Phases and classes of a course, for the "2 mods • 7 lessons" line */
export function curriculumCounts(course: Course): { modules: number; lessons: number } {
  const modules = course.curriculum ?? [];
  return { modules: modules.length, lessons: modules.reduce((sum, m) => sum + (m.lessons?.length || 0), 0) };
}
