import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { usePermissions } from "@/auth/PermissionContext";
import { useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { AsyncSelect, Badge, Banner, Button, Checkbox, Chip, DateField, Icon, IconButton, Input, MultiSelect, Row, Segmented, Select, Sheet, T, toast, type Option } from "@/ui";
import {
  METHOD_LABELS,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  PAYMENT_TYPES,
  STATUS_LABELS,
  STUDENT_STATUS_CHOICES,
  STUDENT_STATUS_CHOICE_LABELS,
  TYPE_LABELS,
  academyDay,
  billingMonthOrder,
  currentMonth,
  formatTaka,
  humanize,
  isDormantStudent,
  monthOptions,
  splitAcrossMonths,
  studentStatusChoice,
  type BilledMonthInfo,
  type Payment,
  type PaymentMethodOption,
  type PaymentStudent,
  type StudentStatusChoice,
} from "@/screens/finance/lib/finance-shared";
import { updatePayment } from "@/screens/finance/lib/payment-api";
import PaymentMethodsSheet from "@/screens/finance/finance/PaymentMethodsSheet";

interface Props {
  visible: boolean;
  /** The payment being edited; null to record a new one */
  payment: Payment | null;
  onClose: () => void;
  /** Called with the saved payment, whether it is new, and how many records were saved (one per month) */
  onSaved: (payment: Payment | undefined, created: boolean, count?: number) => void;
}

interface FormState {
  student: PaymentStudent | null;
  amount: string;
  /** False while the amount still follows the monthly fee and the number of months */
  amountTouched: boolean;
  /** "ref:<id>" for a named method, "kind:<key>" for a general kind */
  method: string;
  trxId: string;
  /** Billing months ("November 2026"), in calendar order */
  months: string[];
  customSplit: boolean;
  monthAmounts: Record<string, string>;
  paymentDate: string;
  notes: string;
  remarks: string;
  studentStatus: StudentStatusChoice | "";
  studentStatusTouched: boolean;
  type: string;
  status: string;
  course: string;
  dueDate: string;
  mrNumber: string;
  paymentMethodDetails: string;
  print: boolean;
}

interface CoursesReply {
  courses?: { _id: string; title?: string }[];
}

const NONE = "none";
const REF = "ref:";
const KIND = "kind:";

const courseIdOf = (course: PaymentStudent["course"] | Payment["course"]) => (course && typeof course === "object" ? course._id : (course ?? ""));
const sortMonths = (list: string[]) => [...list].sort((a, b) => billingMonthOrder(a) - billingMonthOrder(b));

function initialState(payment: Payment | null): FormState {
  if (!payment) {
    return {
      student: null,
      amount: "",
      amountTouched: false,
      method: `${KIND}other`,
      trxId: "",
      months: [currentMonth()],
      customSplit: false,
      monthAmounts: {},
      paymentDate: academyDay(),
      notes: "",
      remarks: "",
      studentStatus: "",
      studentStatusTouched: false,
      type: "monthly-fee",
      status: "pending",
      course: "",
      dueDate: "",
      mrNumber: "",
      paymentMethodDetails: "",
      print: false,
    };
  }
  const paidOn = payment.paymentDate || payment.paidAt;
  return {
    student: payment.student ?? null,
    amount: String(payment.amount ?? ""),
    amountTouched: true,
    method: payment.paymentMethodRef ? `${REF}${payment.paymentMethodRef}` : `${KIND}${payment.paymentMethod || "other"}`,
    trxId: payment.trxId || "",
    months: payment.month ? [payment.month] : [],
    customSplit: false,
    monthAmounts: {},
    paymentDate: paidOn ? academyDay(paidOn) : "",
    notes: payment.notes || "",
    remarks: payment.remarks || "",
    studentStatus: "",
    studentStatusTouched: false,
    type: payment.type || "installment",
    status: payment.status || "pending",
    course: courseIdOf(payment.course),
    // The website reads the stored date's UTC calendar day; due dates are saved as UTC midnight
    dueDate: payment.dueDate ? new Date(payment.dueDate).toISOString().split("T")[0] : "",
    mrNumber: payment.mrNumber || "",
    paymentMethodDetails: payment.paymentMethodDetails || "",
    print: Boolean(payment.print),
  };
}

const studentOption = (student: PaymentStudent): Option => ({
  value: student._id,
  label: student.fullName || "Unnamed",
  description: `${[student.studentId, student.administrativeId].filter(Boolean).join(" + ") || "No ID"} · ${student.phone || student.email || "No contact info"}`,
});

/**
 * The Payment Record Entry Form, for recording a new payment and for editing a saved one (the website's newer form).
 * A new payment can cover several months: it is saved as one record per month, the amount divided as shown.
 */
export default function PaymentFormSheet({ visible, payment, onClose, onSaved }: Props) {
  const { c } = useTheme();
  const { can, isSuperAdmin } = usePermissions();
  const canSetStudentStatus = can("student-crm", "update");
  const editing = Boolean(payment);
  const initial = useRef<FormState>(initialState(payment));
  const [form, setForm] = useState<FormState>(() => initialState(payment));
  const [showMore, setShowMore] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [managing, setManaging] = useState(false);
  const [billedMonths, setBilledMonths] = useState<BilledMonthInfo[]>([]);
  const found = useRef(new Map<string, PaymentStudent>());

  useEffect(() => {
    if (!visible) return;
    const start = initialState(payment);
    initial.current = start;
    setForm(start);
    setShowMore(Boolean(payment));
    setError("");
    setBilledMonths([]);
  }, [visible, payment]);

  const courses = useFetch<CoursesReply>(visible ? "/api/courses" : null, { limit: 500 }, { refetchOnFocus: false });
  const methods = useFetch<{ data?: PaymentMethodOption[] }>(visible ? "/api/finance/payment-methods" : null, undefined, { refetchOnFocus: false });
  const methodList = useMemo(() => methods.data?.data ?? [], [methods.data]);

  const courseOptions = useMemo<Option[]>(
    () => [{ value: NONE, label: "No course" }, ...(courses.data?.courses ?? []).map((course) => ({ value: course._id, label: course.title || "Untitled course" }))],
    [courses.data]
  );

  const start = initial.current;
  const methodOptions = useMemo<Option[]>(() => {
    const named: Option[] = methodList
      .filter((m) => m.isActive || `${REF}${m._id}` === start.method)
      .map((m) => ({ value: `${REF}${m._id}`, label: m.name, description: `${METHOD_LABELS[m.category] ?? m.category}${m.accountNumber ? ` · ${m.accountNumber}` : ""}` }));
    if (start.method.startsWith(REF) && !named.some((o) => o.value === start.method)) named.unshift({ value: start.method, label: payment?.paymentMethodName || "Removed method" });
    return [...named, ...PAYMENT_METHODS.map((key) => ({ value: `${KIND}${key}`, label: METHOD_LABELS[key], description: "General" }))];
  }, [methodList, start.method, payment?.paymentMethodName]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((current) => ({ ...current, [key]: value }));

  const student = form.student;
  const studentId = !editing ? student?._id : undefined;
  const monthlyFee = Number(student?.monthlyFee) || 0;

  // Months this student already has a payment for (a hint on the month picker)
  useEffect(() => {
    if (!studentId) return;
    let aborted = false;
    api
      .get<{ billedMonths?: BilledMonthInfo[] }>("/api/payments", { monthsOnly: "true", studentId })
      .then((data) => {
        if (!aborted && Array.isArray(data?.billedMonths)) setBilledMonths(data.billedMonths);
      })
      .catch(() => undefined);
    return () => {
      aborted = true;
    };
  }, [studentId]);
  const billedMap = useMemo(() => new Map((studentId ? billedMonths : []).map((b) => [b.month, b])), [billedMonths, studentId]);

  const monthChoices = useMemo<Option[]>(
    () =>
      monthOptions(form.months[0] || "").map((m) => {
        const billed = billedMap.get(m);
        return { value: m, label: m, description: billed ? `Already billed: ${humanize(billed.status || "")} ${billed.amount ? formatTaka(billed.amount) : ""}`.trim() : undefined };
      }),
    [form.months, billedMap]
  );

  const monthLabels = form.months;
  const isMultiMonth = !editing && monthLabels.length > 1;
  const autoAmount = !editing && form.type === "monthly-fee" && monthlyFee > 0 ? String(monthlyFee * Math.max(1, monthLabels.length)) : "";
  const amountText = form.amountTouched ? form.amount : autoAmount;
  const baseAmount = Number(amountText);
  const autoParts = isMultiMonth && baseAmount > 0 ? splitAcrossMonths(baseAmount, monthLabels.length, monthlyFee) : null;
  const parts = isMultiMonth
    ? form.customSplit
      ? monthLabels.map((m) => {
          const v = Number(form.monthAmounts[m]);
          return Number.isFinite(v) ? v : 0;
        })
      : autoParts
    : null;
  const amount = isMultiMonth && form.customSplit && parts ? parts.reduce((sum, p) => sum + (p > 0 ? p : 0), 0) : baseAmount;
  const shownAmountText = isMultiMonth && form.customSplit ? (amount > 0 ? String(amount) : "") : amountText;
  const firstEmptyPart = parts ? parts.findIndex((p) => !Number.isFinite(p) || p <= 0) : -1;

  const willActivate = form.status === "completed" && payment?.status !== "completed" && isDormantStudent(student);
  const currentChoice = studentStatusChoice(student?.status);
  const shownStudentStatus = form.studentStatusTouched ? form.studentStatus : willActivate ? "active" : currentChoice;
  const studentStatusHint = !student
    ? "Choose a student first."
    : !canSetStudentStatus
      ? "Your role cannot change a student's status."
      : form.studentStatusTouched
        ? form.studentStatus === currentChoice
          ? "Stays as it is."
          : `Changes from ${humanize(student.status || "unknown")} when you save.`
        : willActivate
          ? `Now ${humanize(student.status || "inactive")}. A completed payment makes this student Active.`
          : currentChoice
            ? ""
            : `Now ${humanize(student.status || "unknown")}. Choose one to change it.`;

  const searchStudents = useCallback(async (query: string): Promise<Option[]> => {
    const reply = await api.get<{ data?: PaymentStudent[] }>("/api/payments/students", { limit: 20, search: query.slice(0, 80) });
    const list = reply.data ?? [];
    for (const s of list) found.current.set(s._id, s);
    return list.map(studentOption);
  }, []);

  const pickStudent = (option: Option | null) => {
    const picked = option ? (found.current.get(option.value) ?? null) : null;
    setBilledMonths([]);
    setForm((current) => ({
      ...current,
      student: picked,
      course: picked ? courseIdOf(picked.course) || current.course : current.course,
      studentStatus: "",
      studentStatusTouched: false,
    }));
  };

  const changeMonths = (next: string[]) => {
    const sorted = editing ? next.slice(-1) : sortMonths(next);
    setForm((current) => {
      const customSplit = sorted.length > 1 ? current.customSplit : false;
      const monthAmounts = { ...current.monthAmounts };
      if (customSplit) for (const m of sorted) if (monthAmounts[m] === undefined) monthAmounts[m] = monthlyFee > 0 ? String(monthlyFee) : "";
      return { ...current, months: sorted, customSplit, monthAmounts };
    });
  };

  const toggleCustomSplit = () => {
    setForm((current) => {
      if (!current.customSplit) {
        const seeded: Record<string, string> = {};
        const fallback = autoParts ?? monthLabels.map(() => (monthlyFee > 0 ? monthlyFee : 0));
        monthLabels.forEach((m, i) => {
          seeded[m] = fallback[i] > 0 ? String(fallback[i]) : "";
        });
        return { ...current, customSplit: true, monthAmounts: seeded };
      }
      return { ...current, customSplit: false, amount: amount > 0 ? String(amount) : current.amount, amountTouched: amount > 0 ? true : current.amountTouched };
    });
  };

  const submit = async () => {
    if (!student) return setError("Please choose a student: search by student ID or ERP ID.");
    if (!monthLabels.length) return setError("Please choose the payable month.");
    if (!shownAmountText || !Number.isFinite(amount) || amount <= 0) return setError("Please enter a payable amount above 0.");
    if (firstEmptyPart >= 0) {
      return setError(
        form.customSplit
          ? `Please enter an amount above 0 for ${monthLabels[firstEmptyPart]} (or remove that month).`
          : `${formatTaka(amount)} does not reach ${monthLabels.slice(firstEmptyPart).join(", ")}. Remove ${firstEmptyPart === monthLabels.length - 1 ? "that month" : "those months"} or raise the amount.`
      );
    }

    setError("");
    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        student: student._id,
        amount,
        type: form.type,
        status: form.status,
        trxId: form.trxId.trim(),
        notes: form.notes.trim(),
        remarks: form.remarks.trim(),
        mrNumber: form.mrNumber.trim(),
        paymentMethodDetails: form.paymentMethodDetails.trim(),
        print: form.print,
      };
      if (editing || form.course) body.course = form.course;
      if (editing || form.dueDate) body.dueDate = form.dueDate;
      // The method is only sent when it was chosen here, so a record keeps a method that has since been removed
      if (!editing || form.method !== start.method) {
        if (form.method.startsWith(REF)) body.paymentMethodRef = form.method.slice(REF.length);
        else {
          body.paymentMethodRef = "";
          body.paymentMethod = form.method.slice(KIND.length);
        }
      }
      if (!editing || form.paymentDate !== start.paymentDate) body.paymentDate = form.paymentDate;
      if (form.studentStatusTouched && form.studentStatus && canSetStudentStatus) body.studentStatus = form.studentStatus;

      if (payment) {
        const unchanged = form.months[0] === start.months[0];
        body.month = unchanged ? (payment.month ?? "") : (monthLabels[0] ?? "");
        onSaved(await updatePayment(payment._id, body, "Could not update the payment."), false, 1);
        return;
      }
      if (isMultiMonth && parts) body.entries = monthLabels.map((month, i) => ({ month, amount: parts[i] }));
      body.months = monthLabels;
      body.month = monthLabels[0] ?? "";
      const data = await api.post<{ success?: boolean; payment?: Payment; payments?: Payment[]; message?: string }>("/api/payments", body);
      if (!data?.success) {
        const message = data?.message || "Could not record the payment.";
        setError(message);
        toast.error(message);
        return;
      }
      onSaved(data.payment, true, Array.isArray(data.payments) ? data.payments.length : 1);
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
    <>
      <Sheet
        visible={visible && !managing}
        onClose={close}
        title={editing ? "Edit payment" : "Record payment"}
        subtitle={payment ? `${payment.transactionId ?? ""} · ${payment.invoiceId ?? ""}` : "The transaction and invoice numbers are created for you."}
        full
        footer={
          <Row gap={10}>
            <Button title="Cancel" variant="secondary" style={{ flex: 1 }} block disabled={saving} onPress={close} />
            <Button title={editing ? "Save changes" : monthLabels.length > 1 ? `Record ${monthLabels.length} months` : "Record payment"} icon="save" style={{ flex: 1.4 }} block loading={saving} onPress={() => void submit()} />
          </Row>
        }
      >
        {error ? <Banner tone="danger" message={error} /> : null}

        <AsyncSelect
          label="Student"
          required
          value={student ? studentOption(student) : null}
          onChange={pickStudent}
          search={searchStudents}
          title="Choose a student"
          placeholder="Search by student ID, ERP ID, name or phone"
          searchPlaceholder="Student ID, ERP ID, name, phone"
          error={error && !student ? "Choose a student to continue." : undefined}
          clearable
          disabled={editing}
        />
        {student ? (
          <Row gap={6} wrap>
            {monthlyFee ? <Badge label={`Monthly ${formatTaka(monthlyFee)}`} tone="primary" /> : null}
            {student.monthlyDue ? <Badge label={`Due ${formatTaka(student.monthlyDue)}`} tone="danger" /> : null}
            {student.status ? <Badge label={humanize(student.status)} tone={student.status === "active" ? "success" : "warning"} /> : null}
          </Row>
        ) : null}

        {editing ? (
          <Select label="Payable month" required value={monthLabels[0] || NONE} options={[{ value: NONE, label: "No month" }, ...monthChoices]} onChange={(v) => changeMonths(v === NONE ? [] : [v])} searchable />
        ) : (
          <MultiSelect<string> label="Payable months" required values={monthLabels} options={monthChoices} onChange={changeMonths} title="Payable months" searchable hint="Pick one or more months: each is saved as its own record" />
        )}
        {!editing && billedMap.size && monthLabels.some((m) => billedMap.has(m)) ? (
          <Banner tone="warning" message={`Already billed: ${monthLabels.filter((m) => billedMap.has(m)).join(", ")}`} />
        ) : null}

        <Input
          label={isMultiMonth ? "Total amount (BDT)" : "Amount (BDT)"}
          required
          value={shownAmountText}
          editable={!(isMultiMonth && form.customSplit)}
          onChangeText={(text) => setForm((current) => ({ ...current, amount: text, amountTouched: true }))}
          keyboardType="decimal-pad"
          placeholder="0"
          hint={!form.amountTouched && autoAmount ? "Follows the monthly fee × months until you type an amount" : undefined}
        />

        {isMultiMonth ? (
          <View style={{ gap: 8, padding: 10, borderRadius: 12, backgroundColor: c.surfaceAlt }}>
            <Row justify="space-between">
              <T variant="smallStrong">Split across {monthLabels.length} months</T>
              <Chip label={form.customSplit ? "Custom" : "Auto"} icon="sliders" selected={form.customSplit} onPress={toggleCustomSplit} />
            </Row>
            {monthLabels.map((m, i) =>
              form.customSplit ? (
                <Input key={m} label={m} value={form.monthAmounts[m] ?? ""} onChangeText={(v) => set("monthAmounts", { ...form.monthAmounts, [m]: v })} keyboardType="decimal-pad" />
              ) : (
                <Row key={m} justify="space-between">
                  <T variant="small" color="muted">
                    {m}
                  </T>
                  <T variant="smallStrong" color={parts && parts[i] > 0 ? undefined : "danger"}>
                    {parts ? formatTaka(parts[i]) : "—"}
                  </T>
                </Row>
              )
            )}
          </View>
        ) : null}

        <Row gap={8} align="flex-end">
          <View style={{ flex: 1 }}>
            <Select label="Payment method" value={form.method} options={methodOptions} onChange={(value) => set("method", value)} searchable={methodOptions.length > 8} />
          </View>
          {isSuperAdmin ? <IconButton icon="settings" accessibilityLabel="Manage payment methods" onPress={() => setManaging(true)} /> : null}
        </Row>
        <Input label="TRX ID" value={form.trxId} maxLength={80} onChangeText={(text) => set("trxId", text)} placeholder="e.g. BK123456789" autoCapitalize="characters" />
        <DateField label="Payment date" value={form.paymentDate} onChange={(v) => set("paymentDate", v)} max={academyDay()} clearable />
        <Select label="Status" value={form.status} options={PAYMENT_STATUSES.map((key) => ({ value: key, label: STATUS_LABELS[key] }))} onChange={(value) => set("status", value)} />
        <Select label="Type" value={form.type} options={PAYMENT_TYPES.map((key) => ({ value: key, label: TYPE_LABELS[key] }))} onChange={(value) => set("type", value)} />

        <View style={{ gap: 6 }}>
          <T variant="label" color="muted">
            Student status
          </T>
          <Segmented<StudentStatusChoice>
            value={(shownStudentStatus || "") as StudentStatusChoice}
            onChange={(choice) => (canSetStudentStatus && student ? setForm((current) => ({ ...current, studentStatus: choice, studentStatusTouched: true })) : undefined)}
            options={STUDENT_STATUS_CHOICES.map((choice) => ({ value: choice, label: STUDENT_STATUS_CHOICE_LABELS[choice] }))}
          />
          {studentStatusHint ? (
            <T variant="caption" color="faint">
              {studentStatusHint}
            </T>
          ) : null}
        </View>

        <Input label="Notes" value={form.notes} onChangeText={(text) => set("notes", text)} placeholder="Add notes…" multiline />

        <Pressable onPress={() => setShowMore((shown) => !shown)} accessibilityRole="button" accessibilityState={{ expanded: showMore }} hitSlop={6} style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 40 }}>
          <Icon name={showMore ? "chevron-up" : "chevron-down"} size={16} color={c.primaryText} />
          <T variant="smallStrong" color="primary">
            {showMore ? "Fewer details" : "More details (course, due date, MR, remarks)"}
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
            <Input label="MR number" value={form.mrNumber} onChangeText={(text) => set("mrNumber", text)} placeholder="e.g. MR-2026-001" autoCapitalize="characters" />
            <Input label="Method details" value={form.paymentMethodDetails} onChangeText={(text) => set("paymentMethodDetails", text)} placeholder="e.g. card ending in 4242" />
            <Input label="Remarks" value={form.remarks} onChangeText={(text) => set("remarks", text)} placeholder="Internal remarks…" multiline />
            {editing ? <Checkbox checked={form.print} onChange={(next) => set("print", next)} label="Receipt has been printed" /> : null}
          </View>
        ) : null}
      </Sheet>

      {isSuperAdmin ? (
        <PaymentMethodsSheet visible={visible && managing} methods={methodList} loading={methods.loading} error={methods.error} onRetry={methods.retry} onChanged={() => void methods.reload()} onClose={() => setManaging(false)} />
      ) : null}
    </>
  );
}
