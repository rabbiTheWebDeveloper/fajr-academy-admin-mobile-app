import React, { useState } from "react";
import { Pressable } from "react-native";

import { Badge, Col, Sheet, T } from "@/ui";
import { SALARY_LOCK_RULES, SALARY_LOCK_RULES_TITLE, SALARY_LOCK_THRESHOLD, salaryLockReason, type SalaryLockState } from "@/screens/teacher-pay/lib/salary-lock";

const META: Record<SalaryLockState, { label: string; tone: "danger" | "success" | "info" | "neutral" | "warning"; icon: "lock" | "unlock" | "check-circle" | "clock" | "minus-circle" }> = {
  locked: { label: "Locked", tone: "danger", icon: "lock" },
  unlocked: { label: "Unlocked", tone: "success", icon: "unlock" },
  released: { label: "Released", tone: "info", icon: "unlock" },
  paid: { label: "Paid", tone: "success", icon: "check-circle" },
  running: { label: "Running", tone: "warning", icon: "clock" },
  "no-routine": { label: "No routine", tone: "neutral", icon: "minus-circle" },
};

export const salaryLockLabel = (state: SalaryLockState) => META[state]?.label ?? state;

/** The state of a salary month's class-percentage lock; tap it for the reason and the rules (the website's tooltip) */
export function SalaryLockBadge({ state, classPercentage }: { state: SalaryLockState; classPercentage: number | null }) {
  const [open, setOpen] = useState(false);
  const meta = META[state] ?? META["no-routine"];
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`Salary lock: ${meta.label}`}>
        <Badge label={meta.label} tone={meta.tone} icon={meta.icon} solid={state === "locked"} />
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title={SALARY_LOCK_RULES_TITLE} subtitle={`Threshold: ${SALARY_LOCK_THRESHOLD}% classes`}>
        <Col gap={10}>
          <Badge label={meta.label} tone={meta.tone} icon={meta.icon} style={{ alignSelf: "flex-start" }} />
          <T variant="bodyStrong">{salaryLockReason(state, classPercentage)}</T>
          {SALARY_LOCK_RULES.map((rule, i) => (
            <T key={i} variant="small" color="muted">
              {i + 1}. {rule}
            </T>
          ))}
        </Col>
      </Sheet>
    </>
  );
}

/** The lock state of one salary record, as the website's salary page works it out */
export function lockStateOf(salary: { status?: string; month: string; classPercentage?: number | null; locked?: boolean; lockReleased?: boolean }, currentMonth: string): SalaryLockState {
  if (salary.status === "paid") return "paid";
  if (salary.classPercentage === null || salary.classPercentage === undefined) return "no-routine";
  if (salary.locked) return "locked";
  if (salary.lockReleased) return "released";
  if (salary.month >= currentMonth) return "running";
  return "unlocked";
}
