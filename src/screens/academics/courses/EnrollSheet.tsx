import React, { useCallback, useEffect, useState } from "react";

import { api, errorMessage } from "@/api/client";
import type { Course } from "@/screens/academics/courses/types";
import { successAfterClose } from "@/screens/academics/lib/toastAfterClose";
import { AsyncSelect, Banner, Button, Input, Row, Sheet, toast, type Option } from "@/ui";

interface StudentsReply {
  success: boolean;
  students?: { _id: string; fullName?: string; studentId?: string }[];
}

interface EnrollSheetProps {
  /** The course to enrol into; null keeps the sheet closed */
  course: Course | null;
  onClose: () => void;
  onEnrolled: () => void;
}

/** Enrol one student in a course (the website's EnrollStudentModal) */
export function EnrollSheet({ course, onClose, onEnrolled }: EnrollSheetProps) {
  const [student, setStudent] = useState<Option<string> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!course) return;
    setStudent(null);
    setError("");
    setSaving(false);
  }, [course]);

  // The website lists the first 100 students in a dropdown; here the same route is searched as the person types
  const searchStudents = useCallback(async (query: string): Promise<Option<string>[]> => {
    const reply = await api.get<StudentsReply>("/api/students", { limit: query ? 30 : 100, search: query });
    return (reply.students ?? []).map((s) => ({ value: s._id, label: s.fullName || "Unnamed student", description: s.studentId }));
  }, []);

  const submit = async () => {
    if (!course || !student) return;
    setError("");
    setSaving(true);
    try {
      await api.post(`/api/courses/${course._id}/enroll`, { studentId: student.value });
      onEnrolled();
      onClose();
      successAfterClose("Student enrolled successfully");
    } catch (e) {
      const message = errorMessage(e);
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={!!course}
      onClose={onClose}
      title="Enroll Student"
      footer={
        <Row>
          <Button title="Cancel" variant="secondary" block style={{ flex: 1 }} onPress={onClose} disabled={saving} />
          <Button title="Enroll Student" icon="user-plus" variant="success" block style={{ flex: 1 }} loading={saving} disabled={!student} onPress={submit} />
        </Row>
      }
    >
      {error ? <Banner tone="danger" message={error} onClose={() => setError("")} /> : null}
      <Input label="Course" value={course?.title ?? ""} disabled />
      <AsyncSelect
        label="Select Student"
        required
        value={student}
        onChange={setStudent}
        search={searchStudents}
        placeholder="Select a student..."
        searchPlaceholder="Search by name, ID or phone"
        title="Select Student"
        icon="user"
        clearable
      />
    </Sheet>
  );
}
