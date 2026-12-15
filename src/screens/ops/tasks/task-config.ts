/**
 * Task records, labels and the "who may assign" rule.
 * Mirrors the website's src/app/(dashboard)/tasks/page.tsx (STATUS_CONFIG, PRIORITY_CONFIG, CATEGORIES)
 * and canUserAssignTask() in src/queries/task-queries.js, so the app and the server agree on who is a manager.
 */
import type { IconName } from "@/ui";
import type { Tone } from "@/theme/palette";

export type TaskStatus = "todo" | "in_progress" | "under_review" | "completed" | "cancelled";
export type TaskPriority = "low" | "medium" | "high" | "urgent";

export interface Subtask {
  _id?: string;
  title: string;
  isCompleted: boolean;
  completedAt?: string;
  completedBy?: string;
}

export interface TaskComment {
  _id?: string;
  userId?: string;
  userName: string;
  userRole?: string;
  userAvatar?: string;
  message: string;
  type?: "comment" | "status_change" | "assignment_change" | "system";
  createdAt?: string;
}

export interface TaskPerson {
  userId: string;
  name: string;
  email: string;
  role?: string;
  avatar?: string;
  department?: string;
}

export interface Task {
  _id: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  category: string;
  assignedTo: TaskPerson;
  assignedBy: TaskPerson;
  startDate?: string;
  dueDate?: string | null;
  completedAt?: string | null;
  estimatedHours?: number;
  actualHours?: number;
  subtasks: Subtask[];
  comments: TaskComment[];
  tags: string[];
  emailNotificationSent?: boolean;
  emailSentAt?: string;
  emailRecipient?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AssignableUser {
  _id: string;
  name: string;
  email: string;
  role: string;
  department?: string;
  designation?: string;
  avatar?: string;
}

export interface TaskStats {
  total: number;
  todo: number;
  inProgress: number;
  underReview: number;
  completed: number;
  cancelled: number;
  overdue: number;
  urgent: number;
  myPending: number;
  isAssigner: boolean;
}

/** GET /api/tasks */
export interface TasksReply {
  success: boolean;
  tasks: Task[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  isAssigner: boolean;
  stats?: TaskStats;
}

/** GET/PATCH /api/tasks/[id], POST comments, PATCH subtasks */
export interface TaskReply {
  success: boolean;
  task: Task;
  message?: string;
}

export const STATUS_ORDER: TaskStatus[] = ["todo", "in_progress", "under_review", "completed", "cancelled"];

export const STATUS_CONFIG: Record<TaskStatus, { label: string; short: string; tone: Tone; icon: IconName }> = {
  todo: { label: "To Do", short: "To Do", tone: "neutral", icon: "circle" },
  in_progress: { label: "In Progress", short: "Progress", tone: "primary", icon: "clock" },
  under_review: { label: "Under Review", short: "Review", tone: "warning", icon: "alert-circle" },
  completed: { label: "Completed", short: "Done", tone: "success", icon: "check-circle" },
  cancelled: { label: "Cancelled", short: "Cancelled", tone: "danger", icon: "x" },
};

export const PRIORITY_ORDER: TaskPriority[] = ["low", "medium", "high", "urgent"];

export const PRIORITY_CONFIG: Record<TaskPriority, { label: string; tone: Tone }> = {
  urgent: { label: "Urgent", tone: "danger" },
  high: { label: "High", tone: "warning" },
  medium: { label: "Medium", tone: "primary" },
  low: { label: "Low", tone: "neutral" },
};

/** The filter list ("all" first); the create form uses the same ids with "General Administration" for general */
export const CATEGORIES: { id: string; label: string }[] = [
  { id: "all", label: "All Departments" },
  { id: "operations", label: "Operations" },
  { id: "sales", label: "Sales & Marketing" },
  { id: "academic", label: "Academics" },
  { id: "support", label: "Support & CRM" },
  { id: "finance", label: "Finance & Accounts" },
  { id: "technical", label: "IT & Technical" },
  { id: "general", label: "General Admin" },
];

export const FORM_CATEGORIES: { value: string; label: string }[] = CATEGORIES.filter((cat) => cat.id !== "all").map((cat) => ({
  value: cat.id,
  label: cat.id === "general" ? "General Administration" : cat.label,
}));

export function statusConfig(status: string) {
  return STATUS_CONFIG[status as TaskStatus] ?? STATUS_CONFIG.todo;
}

export function priorityConfig(priority: string) {
  return PRIORITY_CONFIG[priority as TaskPriority] ?? PRIORITY_CONFIG.medium;
}

/**
 * Only Admin, Super Admin, Operation and Head of Sales roles create, assign and delete tasks and see every task.
 * Same test as the server (canUserAssignTask), so the buttons shown are the ones the server accepts.
 */
export function canUserAssignTask(role: string | null | undefined): boolean {
  const normalized = (role || "").toLowerCase().trim().replace(/[-_\s]/g, "");
  if (!normalized) return false;
  return (
    normalized === "admin" ||
    normalized === "superadmin" ||
    normalized === "operation" ||
    normalized === "opration" ||
    normalized === "operations" ||
    normalized === "headofsales" ||
    normalized === "headsales" ||
    normalized.includes("headofsales") ||
    normalized.includes("operation") ||
    normalized.includes("opration") ||
    normalized.includes("superadmin")
  );
}

/** Past its due date and still open (the website's isOverdue) */
export function isOverdue(task: Pick<Task, "dueDate" | "status">, now: Date = new Date()): boolean {
  if (!task.dueDate || task.status === "completed" || task.status === "cancelled") return false;
  return new Date(task.dueDate).getTime() < now.getTime();
}

export function subtaskProgress(task: Pick<Task, "subtasks">): { done: number; total: number } {
  const list = task.subtasks || [];
  return { done: list.filter((s) => s.isCompleted).length, total: list.length };
}
