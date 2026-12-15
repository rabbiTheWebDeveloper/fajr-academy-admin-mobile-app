import React, { useCallback, useState } from "react";

import { api, errorMessage } from "@/api/client";
import { successFeedback } from "@/lib/device";
import { confirmAsync, toast } from "@/ui";
import { EditStudentSheet } from "@/screens/students/parts/EditStudentSheet";
import { PasswordSheet } from "@/screens/students/parts/PasswordSheet";
import { PaymentHistorySheet } from "@/screens/students/parts/PaymentHistorySheet";
import { ScheduleSheet } from "@/screens/students/parts/ScheduleSheet";
import { TeacherHistorySheet } from "@/screens/students/parts/TeacherHistorySheet";
import type { Lookups, SaveReply, Student } from "@/screens/students/parts/shared";

export type StudentSheet = "edit" | "schedule" | "password" | "payments" | "history";

/**
 * The website's per-student dialogs (edit, schedule, password, payment history, teacher history), shared by the
 * list and the detail screen. `onChanged` reloads the screen after a save.
 */
export function useStudentSheets(lookups: Lookups, onChanged: () => void) {
  const [edit, setEdit] = useState<Student | null>(null);
  const [schedule, setSchedule] = useState<Student | null>(null);
  const [password, setPassword] = useState<Student | null>(null);
  const [payments, setPayments] = useState<Student | null>(null);
  const [history, setHistory] = useState<Student | null>(null);

  const open = useCallback((sheet: StudentSheet, student: Student) => {
    if (sheet === "edit") setEdit(student);
    else if (sheet === "schedule") setSchedule(student);
    else if (sheet === "password") setPassword(student);
    else if (sheet === "payments") setPayments(student);
    else setHistory(student);
  }, []);

  const element = (
    <>
      {edit ? (
        <EditStudentSheet
          student={edit}
          teachers={lookups.teachers}
          courses={lookups.courses}
          users={lookups.users}
          onClose={() => setEdit(null)}
          onSaved={onChanged}
          onOpenTeacherHistory={setHistory}
        />
      ) : null}
      {schedule ? <ScheduleSheet student={schedule} teachers={lookups.teachers} courses={lookups.courses} onClose={() => setSchedule(null)} onSaved={onChanged} /> : null}
      {password ? <PasswordSheet student={password} onClose={() => setPassword(null)} /> : null}
      {payments ? <PaymentHistorySheet student={payments} onClose={() => setPayments(null)} /> : null}
      {history ? <TeacherHistorySheet student={history} teachers={lookups.teachers} onClose={() => setHistory(null)} onUpdated={onChanged} /> : null}
    </>
  );

  return { open, element };
}

/**
 * The website's delete: confirm, DELETE /api/students/[id] (admins only on the server). Resolves true when deleted.
 * `onConfirmed` runs once the person has said yes, just before the request, so the caller can show it is busy.
 */
export async function deleteStudent(student: Student, onConfirmed?: () => void): Promise<boolean> {
  const name = student.fullName || student.studentId || "this student";
  const ok = await confirmAsync({ title: "Delete student?", message: `Are you sure you want to delete "${name}"? This action cannot be undone.`, confirmText: "Delete", destructive: true });
  if (!ok) return false;
  onConfirmed?.();
  try {
    const reply = await api.delete<SaveReply>(`/api/students/${student._id}`);
    if (!reply.success) {
      toast.error(reply.message || "Failed to delete student.");
      return false;
    }
    successFeedback();
    toast.success("Student deleted successfully");
    return true;
  } catch (e) {
    toast.error(errorMessage(e, "Network error while deleting student. Please try again."));
    return false;
  }
}
