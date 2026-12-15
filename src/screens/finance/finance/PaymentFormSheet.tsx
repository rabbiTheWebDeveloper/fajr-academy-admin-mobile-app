import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { AsyncSelect, Banner, Button, Checkbox, DateField, Icon, Input, Row, Select, Sheet, T, toast, type Option } from "@/ui";
import {
  METHOD_LABELS,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  PAYMENT_TYPES,
  STATUS_LABELS,
  TYPE_LABELS,
  currentMonth,
  monthOptions,
  type Payment,
  type PaymentStudent,
} from "@/screens/finance/lib/finance-shared";
import { updatePayment } from "@/screens/finance/lib/payment-api";

interface Props {
  visible: boolean;
  /** The payment being edited; null to record a new one */
  payment: Payment | null;
  onClose: () => void;
  /** Called with the saved payment: an edit read back through the photo rule, a new one as the server returned it */
  onSaved: (payment: Payment | undefined, created: boolean) => void;
}

interface FormState {
  student: PaymentStudent | null;
  course: string;
  amount: string;
  type: string;
  status: string;
  paymentMethod: string;
  paymentMethodDetails: string;
  mrNumber: string;
  notes: string;
  month: string;
  dueDate: string;
  print: boolean;
}

interface CoursesReply {
  courses?: { _id: string; title?: string }[];
}

const NONE = "none";

const courseIdOf = (course: PaymentStudent["course"] | Payment["course"]) => (course && typeof course === "object" ? course._id : (course ?? ""));

function initialState(payment: Payment | null): FormState {
  if (!payment) {
    return {
      student: null,
      course: "",
      amount: "",
      type: "monthly-fee",
      status: "pending",
      paymentMethod: "other",
      paymentMethodDetails: "",
      mrNumber: "",
      notes: "",
      month: currentMonth(),
      dueDate: "",
      print: false,
    };
  }
  return {
    student: payment.student ?? null,
    course: courseIdOf(payment.course),
    amount: String(payment.amount ?? ""),
    type: payment.type || "installment",
    status: payment.status || "pending",
    paymentMethod: payment.paymentMethod || "other",
    paymentMethodDetails: payment.paymentMethodDetails || "",
    mrNumber: payment.mrNumber || "",
    notes: payment.notes || "",
    month: payment.month || "",
    // The website reads the stored date's UTC calendar day; due dates are saved as UTC midnight
    dueDate: payment.dueDate ? new Date(payment.dueDate).toISOString().split("T")[0] : "",
    print: Boolean(payment.print),
  };
}

const studentOption = (student: PaymentStudent): Option => ({
  value: student._id,
  label: student.fullName || "Unnamed",
  description: `${student.studentId || "No ID"} · ${student.phone || student.email || "No contact info"}`,
});

/** One form for both recording a new payment and editing an existing one. The less-used fields sit under "More details". */
export default function PaymentFormSheet({ visible, payment, onClose, onSaved }: Props) {
  const { c } = useTheme();
  const editing = Boolean(payment);
  const [form, setForm] = useState<FormState>(() => initialState(payment));
  const [showMore, setShowMore] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // The full rows behind the picker's options, so picking one can fill the course and monthly fee
  const found = useRef(new Map<string, PaymentStudent>());

  // Every opening starts from the payment being edited, or from a blank form
  useEffect(() => {
    if (!visible) return;
    setForm(initialState(payment));
    setShowMore(Boolean(payment));
    setError("");
  }, [visible, payment]);

  const courses = useFetch<CoursesReply>(visible ? "/api/courses" : null, { limit: 500 }, { refetchOnFocus: false });
  const courseOptions = useMemo<Option[]>(
    () => [{ value: NONE, label: "No course" }, ...(courses.data?.courses ?? []).map((course) => ({ value: course._id, label: course.title || "Untitled course" }))],
    [courses.data]
  );
  const months = useMemo<Option[]>(() => [{ value: NONE, label: "No month" }, ...monthOptions(form.month).map((month) => ({ value: month, label: month }))], [form.month]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((current) => ({ ...current, [key]: value }));

  const searchStudents = useCallback(async (query: string): Promise<Option[]> => {
    const reply = await api.get<{ data?: PaymentStudent[] }>("/api/payments/students", { limit: 20, search: query.slice(0, 80) });
    const list = reply.data ?? [];
    for (const student of list) found.current.set(student._id, student);
    return list.map(studentOption);
  }, []);

  const pickStudent = (option: Option | null) => {
    const student = option ? (found.current.get(option.value) ?? null) : null;
    setForm((current) => ({
      ...current,
      student,
      // A new payment starts from the student's own course and monthly fee; anything already typed is kept
      course: student ? courseIdOf(student.course) || current.course : current.course,
      amount: student && !editing && !current.amount && current.type === "monthly-fee" && student.monthlyFee ? String(student.monthlyFee) : current.amount,
    }));
  };

  const submit = async () => {
    if (!form.student) return setError("Please choose a student.");
    const amount = Number(form.amount);
    if (!form.amount || !Number.isFinite(amount) || amount <= 0) return setError("Please enter an amount above 0.");

    setError("");
    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        student: form.student._id,
        amount,
        type: form.type,
        status: form.status,
        paymentMethod: form.paymentMethod,
        paymentMethodDetails: form.paymentMethodDetails.trim(),
        mrNumber: form.mrNumber.trim(),
        notes: form.notes.trim(),
        month: form.month,
        print: form.print,
      };
      // An edit can clear the course and due date; a new record simply leaves them out
      if (editing || form.course) body.course = form.course;
      if (editing || form.dueDate) body.dueDate = form.dueDate;

      if (payment) {
        // The details sheet reopens with the edited payment, so it is read back through the photo rule: the PUT reply
        // skips it (see payment-api.ts)
        onSaved(await updatePayment(payment._id, body, "Could not update the payment."), false);
        return;
      }
      const data = await api.post<{ success?: boolean; payment?: Payment; message?: string }>("/api/payments", body);
      if (!data?.success) {
        const message = data?.message || "Could not record the payment.";
        setError(message);
        toast.error(message);
        return;
      }
      onSaved(data.payment, true);
    } catch (e) {
      const message = errorMessage(e, editing ? "Could not update the payment." : "Could not record the payment.");
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const close = () => {
    if (!saving) onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={close}
      title={editing ? "Edit payment" : "Record payment"}
      subtitle={payment ? `${payment.transactionId ?? ""} · ${payment.invoiceId ?? ""}` : "The transaction and invoice numbers are created for you."}
      full
      footer={
        <Row gap={10}>
          <Button title="Cancel" variant="secondary" style={{ flex: 1 }} block disabled={saving} onPress={close} />
          <Button title={editing ? "Save changes" : "Record payment"} icon="save" style={{ flex: 1.4 }} block loading={saving} onPress={() => void submit()} />
        </Row>
      }
    >
      {error ? <Banner tone="danger" message={error} /> : null}

      <AsyncSelect
        label="Student"
        required
        value={form.student ? studentOption(form.student) : null}
        onChange={pickStudent}
        search={searchStudents}
        title="Choose a student"
        placeholder="Search by name, student ID, phone or email"
        searchPlaceholder="Name, student ID, phone or email"
        error={error && !form.student ? "Choose a student to continue." : undefined}
        clearable
      />

      <Input label="Amount (BDT)" required value={form.amount} onChangeText={(text) => set("amount", text)} keyboardType="decimal-pad" placeholder="0" />
      <Select label="Billing month" value={form.month || NONE} options={months} onChange={(value) => set("month", value === NONE ? "" : value)} searchable />
      <Select label="Type" value={form.type} options={PAYMENT_TYPES.map((key) => ({ value: key, label: TYPE_LABELS[key] }))} onChange={(value) => set("type", value)} />
      <Select label="Status" value={form.status} options={PAYMENT_STATUSES.map((key) => ({ value: key, label: STATUS_LABELS[key] }))} onChange={(value) => set("status", value)} />
      <Select label="Payment method" value={form.paymentMethod} options={PAYMENT_METHODS.map((key) => ({ value: key, label: METHOD_LABELS[key] }))} onChange={(value) => set("paymentMethod", value)} />
      <Input label="MR number" value={form.mrNumber} onChangeText={(text) => set("mrNumber", text)} placeholder="e.g. MR-2026-001" autoCapitalize="characters" />

      <Pressable onPress={() => setShowMore((shown) => !shown)} accessibilityRole="button" accessibilityState={{ expanded: showMore }} hitSlop={6} style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 40 }}>
        <Icon name={showMore ? "chevron-up" : "chevron-down"} size={16} color={c.primaryText} />
        <T variant="smallStrong" color="primary">
          {showMore ? "Fewer details" : "More details (course, due date, notes)"}
        </T>
      </Pressable>

      {showMore ? (
        <View style={{ gap: 14 }}>
          <Select
            label="Course"
            value={form.course || NONE}
            options={courseOptions}
            onChange={(value) => set("course", value === NONE ? "" : value)}
            searchable
            hint={courses.loading ? "Loading the courses…" : courses.error ? "Could not load the courses." : undefined}
          />
          <DateField label="Due date" value={form.dueDate} onChange={(value) => set("dueDate", value)} clearable placeholder="No due date" />
          <Input label="Method details" value={form.paymentMethodDetails} onChangeText={(text) => set("paymentMethodDetails", text)} placeholder="e.g. bKash TrxID, card ending in 4242" />
          <Input label="Notes" value={form.notes} onChangeText={(text) => set("notes", text)} placeholder="Add remarks…" multiline />
          {editing ? <Checkbox checked={form.print} onChange={(next) => set("print", next)} label="Receipt has been printed" /> : null}
        </View>
      ) : null}
    </Sheet>
  );
}
