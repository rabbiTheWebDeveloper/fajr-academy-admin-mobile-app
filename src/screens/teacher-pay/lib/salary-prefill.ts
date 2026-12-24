/**
 * What the "Generate Salary Record" forms start from: the Salary Calculator's figures for one teacher and month, so a
 * generated salary follows the same rules as the calculator (per-student shares by classes done, a fixed salary in
 * full). The office can still change any number before saving. Mirrors the website's
 * src/components/teachers/salary-prefill.ts.
 */
import { useCallback, useRef, useState, type Dispatch, type SetStateAction } from "react";

import { api, errorMessage } from "@/api/client";
import { RULE_FIELDS, amountOf, manualBasePay, payableOf, type SalaryForm } from "@/screens/teacher-pay/lib/salary-form";
import type { TeacherChoice } from "@/screens/teacher-pay/lib/types";
import type { SalaryCalculatorData } from "@/screens/teachers/lib/teacher-salary-calculator";

const RULE_NOTE = "Worked out from the rule typed above, without the Salary Calculator's class count.";

/** How the salary before bonus and deduction was worked out, shown under the field */
function prefillNote(data: SalaryCalculatorData): string {
  const t = data.totals;
  const pct = t.progress === null ? "no routine" : `${t.progress}%`;
  if (data.salaryType === "monthly") return `Salary Calculator: fixed salary in full (class % ${pct}).`;
  return `Salary Calculator: ${t.countedClasses} of ${t.totalClasses} routine classes done with ${t.students} student${t.students === 1 ? "" : "s"} (${pct}).${
    t.unscheduled > 0 ? ` ${t.unscheduled} without a routine not counted.` : ""
  }`;
}

/**
 * The Generate form's link to the Salary Calculator. `load` fills the rule, students, fees and amounts of a teacher
 * and month; when the calculator can't be read it falls back to the teacher's own rule, without counting classes. A
 * later load wins over an earlier one still running; `cancel` drops a running one.
 */
export function useSalaryPrefill(setForm: Dispatch<SetStateAction<SalaryForm>>, teachers: TeacherChoice[]) {
  const request = useRef(0);
  const teachersRef = useRef(teachers);
  teachersRef.current = teachers;
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState("");

  const load = useCallback(
    async (teacherId: string, month: string) => {
      const ticket = ++request.current;
      setNote("");
      if (!teacherId || !month) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const reply = await api.get<{ success?: boolean; message?: string; data?: SalaryCalculatorData }>(`/api/teachers/${teacherId}/salary-calculator`, { month });
        if (ticket !== request.current) return;
        const data = reply.data;
        if (!data) throw new Error(reply.message || "Could not load the Salary Calculator.");
        const basePay = Math.round(data.totals.earnedSalary);
        setForm((prev) => ({
          ...prev,
          salaryType: data.salaryType,
          baseValue: String(data.rate),
          totalStudents: String(data.totals.students),
          totalStudentFees: String(data.totals.monthlyFee),
          basePay: String(basePay),
          calculatedAmount: String(payableOf(basePay, amountOf(prev.bonus), amountOf(prev.deduction))),
        }));
        setNote(prefillNote(data));
      } catch (e) {
        if (ticket !== request.current) return;
        const teacher = teachersRef.current.find((t) => t._id === teacherId);
        setForm((prev) => {
          const salaryType = teacher?.salaryType || prev.salaryType;
          const rate = teacher ? Number(teacher.salary) || 0 : amountOf(prev.baseValue);
          const basePay = manualBasePay(salaryType, rate, amountOf(prev.totalStudents), amountOf(prev.totalStudentFees));
          return { ...prev, salaryType, baseValue: String(rate), basePay: String(basePay), calculatedAmount: String(payableOf(basePay, amountOf(prev.bonus), amountOf(prev.deduction))) };
        });
        setNote(`${errorMessage(e, "The Salary Calculator could not be loaded.")} Check the salary by hand.`);
      } finally {
        if (ticket === request.current) setLoading(false);
      }
    },
    [setForm]
  );

  const cancel = useCallback(() => {
    request.current++;
    setLoading(false);
    setNote("");
  }, []);

  /** A field was typed by hand: the note then says the salary no longer comes from the calculator */
  const noteChange = useCallback((key: keyof SalaryForm) => {
    if (RULE_FIELDS.includes(key)) setNote(RULE_NOTE);
  }, []);

  return { loading, note, load, cancel, noteChange };
}
