import React, { useMemo, useRef, useState } from "react";

import { api, errorMessage } from "@/api/client";
import { AccessDenied, usePermissions } from "@/auth/PermissionContext";
import { successFeedback } from "@/lib/device";
import { academyDateKey } from "@/lib/format";
import { useNav } from "@/navigation/nav";
import { Banner, Button, Row, Screen, T, toast, type Option, type ScrollViewRef } from "@/ui";
import { isValidPhoneNumber } from "@/screens/students/parts/phone";
import { byName, useStudentLookups, type SaveReply } from "@/screens/students/parts/shared";
import { EMPTY_FORM, StudentFormFields, toNumber, type StudentForm } from "@/screens/students/parts/StudentFormFields";

/**
 * "Add New Student" (website /students/add): the admission form, saved with POST /api/students.
 * The navigator checks the route's student-crm read; the form itself needs student-crm create. POST /api/students
 * checks nothing, and the website gates its Add Student button with create on the list page while its dashboard
 * links here with the bare student-crm grant. Create is the website's evident intent, so a role without it gets
 * the access message instead of the form, wherever it came from (the list's Add button, a dashboard link).
 */
export default function StudentAddScreen() {
  const { can } = usePermissions();
  if (!can("student-crm", "create")) {
    return (
      <Screen>
        <AccessDenied featureName="the Add Student form" style={{ marginTop: 40 }} />
      </Screen>
    );
  }
  return <StudentAddForm />;
}

/** The admission form itself, mounted only for roles that may create students */
function StudentAddForm() {
  const { can } = usePermissions();
  const nav = useNav();
  const scrollRef = useRef<ScrollViewRef>(null);
  const lookups = useStudentLookups("add");

  const [form, setForm] = useState<StudentForm>(() => ({ ...EMPTY_FORM, admissionDate: academyDateKey() }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [whatsappError, setWhatsappError] = useState("");

  // The admission form offers every staff account A to Z (the edit form narrows it to CRM and sales staff)
  const crmOptions = useMemo<Option[]>(() => [...lookups.users].sort(byName).map((user) => ({ value: user._id, label: user.fullName || "User" })), [lookups.users]);

  const set = (patch: Partial<StudentForm>) => {
    setForm((current) => ({ ...current, ...patch }));
    if ("phone" in patch && phoneError) setPhoneError("");
    if ("whatsappNumber" in patch && whatsappError) setWhatsappError("");
  };

  const fail = (message: string) => {
    setError(message);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const submit = async () => {
    if (saving) return;
    setError("");
    setPhoneError("");
    setWhatsappError("");
    // Belt and braces: the outer gate already swaps the form out when the role loses create, but never post without it
    if (!can("student-crm", "create")) {
      fail("You do not have permission to add students.");
      return;
    }
    if (!form.fullName.trim()) {
      fail("Full Name is required");
      return;
    }
    if (form.phone.trim() && !isValidPhoneNumber(form.phone.trim())) {
      setPhoneError("Please enter a valid international phone number.");
      fail("Please enter a valid phone number.");
      return;
    }
    if (form.whatsappNumber.trim() && !isValidPhoneNumber(form.whatsappNumber.trim())) {
      setWhatsappError("Please enter a valid international WhatsApp number.");
      fail("Please enter a valid WhatsApp number.");
      return;
    }

    setSaving(true);
    try {
      const reply = await api.post<SaveReply>("/api/students", {
        ...form,
        admissionFee: toNumber(form.admissionFee),
        monthlyFee: toNumber(form.monthlyFee),
        monthlyDue: toNumber(form.monthlyDue),
      });
      if (!reply.success) {
        fail(reply.message || "Failed to create student.");
        setSaving(false);
        return;
      }
      successFeedback();
      toast.success("Student created successfully");
      nav.back();
    } catch (e) {
      fail(errorMessage(e, "Network error. Please try again."));
      setSaving(false);
    }
  };

  return (
    <Screen
      scrollRef={scrollRef}
      footer={
        <Row>
          <Button title="Cancel" variant="secondary" style={{ flex: 1 }} block onPress={nav.back} disabled={saving} />
          <Button title={saving ? "Saving Student..." : "Save Student"} icon="save" style={{ flex: 1.4 }} block loading={saving} onPress={() => void submit()} />
        </Row>
      }
    >
      <T variant="small" color="muted">
        Fill in the details below to enroll a new student into the system.
      </T>
      {error ? <Banner tone="danger" message={error} onClose={() => setError("")} /> : null}
      <StudentFormFields
        form={form}
        set={set}
        phoneError={phoneError}
        whatsappError={whatsappError}
        teachers={lookups.teachers}
        courses={lookups.courses}
        crmOptions={crmOptions}
        crmLabel="CRM Ref. ID (Admin / Manager)"
        crmPlaceholder="Select an Admin / CRM"
        isNew
        fetching={lookups.loading}
      />
    </Screen>
  );
}
