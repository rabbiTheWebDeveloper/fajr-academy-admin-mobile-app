import React, { useMemo } from "react";
import { View } from "react-native";

import { DateField, Input, Select, T, type Option } from "@/ui";
import { FormSection } from "@/screens/students/parts/bits";
import { PhoneField } from "@/screens/students/parts/PhoneField";
import { GENDER_OPTIONS, STATUS_OPTIONS, byName, type CourseLite, type TeacherLite } from "@/screens/students/parts/shared";

/** The admission / edit form's values. Numbers stay text while typed and become numbers when sent, as on the website. */
export interface StudentForm {
  fullName: string;
  fatherName: string;
  motherName: string;
  age: string;
  phone: string;
  whatsappNumber: string;
  email: string;
  password: string;
  gender: string;
  status: string;
  crmRefId: string;
  admissionDate: string;
  admissionFee: string;
  course: string;
  monthlyFee: string;
  monthlyDue: string;
  teacherId: string;
  classStartingDate: string;
  notes: string;
}

export const EMPTY_FORM: StudentForm = {
  fullName: "",
  fatherName: "",
  motherName: "",
  age: "",
  phone: "",
  whatsappNumber: "",
  email: "",
  password: "",
  gender: "male",
  status: "active",
  crmRefId: "",
  admissionDate: "",
  admissionFee: "0",
  course: "",
  monthlyFee: "0",
  monthlyDue: "0",
  teacherId: "",
  classStartingDate: "",
  notes: "",
};

/** `Number(e.target.value)` of the website's fee inputs: an empty box is 0 */
export const toNumber = (text: string) => {
  const n = Number(String(text).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
};

/** Teachers A to Z, searchable by name, ID, subject and phone, with the "no teacher" choice first */
export function teacherOptions(teachers: TeacherLite[]): Option[] {
  const sorted = [...teachers].sort(byName);
  return [
    { value: "", label: "— Unassigned (No Teacher) —" },
    ...sorted.map((t) => ({
      value: t._id,
      label: t.fullName || "Teacher",
      description: [t.teacherId, t.specialization, t.phone].filter(Boolean).join(" · ") || undefined,
    })),
  ];
}

export function courseOptions(courses: CourseLite[]): Option[] {
  return [...courses]
    .sort((a, b) => (a.title || "").localeCompare(b.title || "", undefined, { sensitivity: "base" }))
    .map((course) => ({ value: course._id, label: course.title || "Course" }));
}

interface Props {
  form: StudentForm;
  set: (patch: Partial<StudentForm>) => void;
  phoneError?: string;
  whatsappError?: string;
  teachers: TeacherLite[];
  courses: CourseLite[];
  /** The "CRM In Charge" choices (the add and edit pages list different people) */
  crmOptions: Option[];
  crmLabel: string;
  crmPlaceholder: string;
  /** The admission form asks for a password and says the email is generated when left empty */
  isNew?: boolean;
  /** Lists still loading: the selects wait */
  fetching?: boolean;
  /** "Teacher History" link in the academic heading (edit only) */
  academicAction?: React.ReactNode;
  /** Shown under the teacher picker (the edit form's "teacher change" block) */
  afterTeacher?: React.ReactNode;
}

/** Personal, contact, academic, fees and notes sections shared by the admission form and the edit sheet */
export function StudentFormFields({ form, set, phoneError, whatsappError, teachers, courses, crmOptions, crmLabel, crmPlaceholder, isNew, fetching, academicAction, afterTeacher }: Props) {
  const teacherChoices = useMemo(() => teacherOptions(teachers), [teachers]);
  const courseChoices = useMemo(() => courseOptions(courses), [courses]);

  return (
    <View style={{ gap: 22 }}>
      <FormSection icon="user" title="Personal Information">
        <Input label="Full Name" required value={form.fullName} onChangeText={(fullName) => set({ fullName })} placeholder={isNew ? "e.g. Salim Mansoor" : "Enter student full name"} autoCapitalize="words" />
        <Select label="Gender" value={form.gender} options={GENDER_OPTIONS} onChange={(gender) => set({ gender })} />
        <Input label="Father's Name" value={form.fatherName} onChangeText={(fatherName) => set({ fatherName })} placeholder={isNew ? "e.g. Abdullah Mansoor" : "Enter father's name"} autoCapitalize="words" />
        <Input label="Mother's Name" value={form.motherName} onChangeText={(motherName) => set({ motherName })} placeholder={isNew ? "e.g. Mariam Begum" : "Enter mother's name"} autoCapitalize="words" />
        <Input label="Age" value={form.age} onChangeText={(age) => set({ age: age.replace(/[^\d]/g, "") })} placeholder="e.g. 18" keyboardType="number-pad" />
        <Select label="Enrollment Status" value={form.status} options={STATUS_OPTIONS} onChange={(status) => set({ status })} />
      </FormSection>

      <FormSection icon="phone" title="Contact Information" tone="success">
        <PhoneField label="Phone Number" required={isNew} value={form.phone} onChange={(phone) => set({ phone })} error={phoneError} />
        <PhoneField label="WhatsApp Number" value={form.whatsappNumber} onChange={(whatsappNumber) => set({ whatsappNumber })} error={whatsappError} />
        <Input
          label="Email Address"
          value={form.email}
          onChangeText={(email) => set({ email })}
          placeholder={isNew ? "student@example.com (Auto-generated if empty)" : "student@example.com"}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />
        {isNew ? <Input label="Account Password" value={form.password} onChangeText={(password) => set({ password })} placeholder="Default: 123456" secure autoCapitalize="none" /> : null}
      </FormSection>

      <FormSection icon="award" title="Academic & Teacher Assignment" tone="violet" right={academicAction}>
        <Select label="Assigned Course" value={form.course} options={courseChoices} onChange={(course) => set({ course })} placeholder={fetching ? "Loading courses…" : "Select a Course"} clearValue="" disabled={fetching} searchable />
        <Select label="Assigned Teacher (searchable A-Z)" value={form.teacherId} options={teacherChoices} onChange={(teacherId) => set({ teacherId })} placeholder="Select a Teacher..." title="Assigned Teacher" disabled={fetching} searchable />
        {afterTeacher}
        <DateField label="Admission Date" value={form.admissionDate} onChange={(admissionDate) => set({ admissionDate })} clearable />
        <DateField label="Class Starting Date" value={form.classStartingDate} onChange={(classStartingDate) => set({ classStartingDate })} clearable />
        <Select label={crmLabel} value={form.crmRefId} options={crmOptions} onChange={(crmRefId) => set({ crmRefId })} placeholder={fetching ? "Loading staff…" : crmPlaceholder} clearValue="" disabled={fetching} searchable />
      </FormSection>

      <FormSection icon="dollar-sign" title="Fees & Billing" tone="warning">
        <Input label="Admission Fee" value={form.admissionFee} onChangeText={(admissionFee) => set({ admissionFee: admissionFee.replace(/[^\d.]/g, "") })} keyboardType="decimal-pad" right={<T color="faint">৳</T>} />
        <Input label="Monthly Fee" value={form.monthlyFee} onChangeText={(monthlyFee) => set({ monthlyFee: monthlyFee.replace(/[^\d.]/g, "") })} keyboardType="decimal-pad" right={<T color="faint">৳</T>} />
        <Input label="Monthly Due" value={form.monthlyDue} onChangeText={(monthlyDue) => set({ monthlyDue: monthlyDue.replace(/[^\d.]/g, "") })} keyboardType="decimal-pad" right={<T color="faint">৳</T>} />
      </FormSection>

      <Input
        label={isNew ? "Additional Notes & Remarks" : "Notes & Internal Remarks"}
        value={form.notes}
        onChangeText={(notes) => set({ notes })}
        placeholder={isNew ? "Any comments, schedule preferences, or requirements..." : "Enter any relevant comments, requirements, or schedule preferences..."}
        multiline
      />
    </View>
  );
}
