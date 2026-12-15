import React, { useEffect, useMemo, useState } from "react";

import { formatMoney } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Button, Input, Row, Select, Sheet, T, type Option } from "@/ui";
import { cleanAmount } from "@/screens/teacher-pay/lib/salary-form";
import type { HubEmployee } from "@/screens/teacher-pay/salary/hub";

export interface GeneratePayload {
  action: "generate_salary";
  employeeId: string;
  month: string;
  baseValue: number;
  bonus: number;
  deduction: number;
  calculatedAmount: number;
  notes: string;
  status: "pending";
}

interface GenerateSalarySheetProps {
  visible: boolean;
  onClose: () => void;
  employees: HubEmployee[];
  /** "YYYY-MM": the month chosen at the top of the page */
  month: string;
  generating: boolean;
  onSubmit: (payload: GeneratePayload) => void;
}

/** The website's "Generate / Calculate Salary" modal: base + bonus − deduction for one employee and the page's month */
export default function GenerateSalarySheet({ visible, onClose, employees, month, generating, onSubmit }: GenerateSalarySheetProps) {
  const { c } = useTheme();
  const [genEmpId, setGenEmpId] = useState("");
  const [genBaseSalary, setGenBaseSalary] = useState("0");
  const [genBonus, setGenBonus] = useState("0");
  const [genDeduction, setGenDeduction] = useState("0");
  const [genNotes, setGenNotes] = useState("");
  const [error, setError] = useState("");

  // Opening starts from the first employee and their base salary, as the website's handleOpenGenerateModal does
  useEffect(() => {
    if (!visible) return;
    const first = employees[0];
    setGenEmpId(first?._id || "");
    setGenBaseSalary(String(first?.salary || 0));
    setGenBonus("0");
    setGenDeduction("0");
    setGenNotes("");
    setError("");
    // Only on opening: a background reload of the employee list must not wipe what is being typed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const options = useMemo<Option[]>(() => employees.map((e) => ({ value: e._id, label: e.fullName, description: `${e.department} - Base: ${formatMoney(e.salary || 0)}` })), [employees]);

  // The website's number inputs turn an empty or unfinished entry (a lone ".") into 0; do the same so the payout is never NaN
  const baseNum = Number(genBaseSalary) || 0;
  const bonusNum = Number(genBonus) || 0;
  const deductionNum = Number(genDeduction) || 0;
  const net = Math.max(0, baseNum + bonusNum - deductionNum);

  const submit = () => {
    if (!genEmpId) {
      setError("Choose an employee.");
      return;
    }
    if (genBaseSalary.trim() === "" || !Number.isFinite(Number(genBaseSalary))) {
      setError("Enter the base salary.");
      return;
    }
    setError("");
    onSubmit({
      action: "generate_salary",
      employeeId: genEmpId,
      month,
      baseValue: baseNum,
      bonus: bonusNum,
      deduction: deductionNum,
      calculatedAmount: net,
      notes: genNotes,
      status: "pending",
    });
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Generate / Calculate Salary"
      subtitle={`For ${month}`}
      footer={
        <Row>
          <Button title="Cancel" variant="secondary" block style={{ flex: 1 }} onPress={onClose} disabled={generating} />
          <Button title="Save & Generate" icon="save" variant="navy" block style={{ flex: 1 }} loading={generating} onPress={submit} />
        </Row>
      }
    >
      <Select
        label="Employee / Role"
        required
        icon="user"
        value={genEmpId || null}
        options={options}
        searchable
        error={error === "Choose an employee." ? error : undefined}
        onChange={(id) => {
          setGenEmpId(id);
          const selected = employees.find((x) => x._id === id);
          if (selected) setGenBaseSalary(String(selected.salary || 0));
        }}
      />

      <Input label="Base Salary (৳)" required value={genBaseSalary} onChangeText={(t) => setGenBaseSalary(cleanAmount(t))} keyboardType="decimal-pad" error={error === "Enter the base salary." ? error : undefined} />
      <Row gap={12} align="flex-start">
        <Input containerStyle={{ flex: 1 }} label="Bonus (+ ৳)" value={genBonus} onChangeText={(t) => setGenBonus(cleanAmount(t))} keyboardType="decimal-pad" />
        <Input containerStyle={{ flex: 1 }} label="Deduction (- ৳)" value={genDeduction} onChangeText={(t) => setGenDeduction(cleanAmount(t))} keyboardType="decimal-pad" />
      </Row>

      <Row justify="space-between" style={{ padding: 12, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
        <T variant="smallStrong" color="muted">
          Net Calculated Payout:
        </T>
        <T variant="h2" color="primary">
          {formatMoney(net)}
        </T>
      </Row>

      <Input label="Notes / Remarks" placeholder="e.g. Monthly salary + performance bonus" value={genNotes} onChangeText={setGenNotes} />
    </Sheet>
  );
}
