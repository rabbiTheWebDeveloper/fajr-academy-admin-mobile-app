import React, { useMemo } from "react";
import { View } from "react-native";

import { formatMoney } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Card, Icon, Row, Select, T, type Option } from "@/ui";
import { paymentWindowStatus, type HubEmployee } from "@/screens/teacher-pay/salary/hub";

const pad2 = (n: number) => String(n).padStart(2, "0");

/** "Payment Window Active / Closed" with a live countdown (it re-renders itself every second, not the page) */
export function PaymentWindowBanner() {
  const { c } = useTheme();
  const info = paymentWindowStatus(useNow(1000));
  const open = info.isOpen;
  const units: [number, string][] = [
    [info.days, "d"],
    [info.hours, "h"],
    [info.minutes, "m"],
    [info.seconds, "s"],
  ];

  return (
    <Card tone={open ? "success" : "warning"} style={{ gap: 12 }}>
      <Row gap={12} align="flex-start">
        <View style={{ width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: open ? c.success : c.warning }}>
          <Icon name={open ? "unlock" : "lock"} size={19} color="#ffffff" />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Row gap={6} wrap>
            <Badge label={open ? "Payment Window Active" : "Payment Window Closed"} tone={open ? "success" : "warning"} />
            <T variant="caption" color="muted">
              15th to 28th Monthly Window
            </T>
          </Row>
          <T variant="small" color="muted">
            {open ? "Payment information can be updated directly. Monthly statements are always accessible." : "Payment window closed for the month. Historical receipts are accessible."}
          </T>
        </View>
      </Row>
      <Row gap={6} justify="flex-end" accessibilityLabel={`Time left: ${info.days} days ${info.hours} hours ${info.minutes} minutes`}>
        <T variant="smallStrong" color="muted" style={{ marginRight: 2 }}>
          Time Left:
        </T>
        {units.map(([value, unit]) => (
          <View key={unit} style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }}>
            <T variant="mono">
              {pad2(value)}
              {unit}
            </T>
          </View>
        ))}
      </Row>
    </Card>
  );
}

/** The admin's employee chooser on the History and Payment Info tabs (the website's left-hand list) */
export function EmployeePicker({
  employees,
  value,
  onChange,
  label,
  describe,
}: {
  employees: HubEmployee[];
  value: string;
  onChange: (emp: HubEmployee) => void;
  label: string;
  describe: (emp: HubEmployee) => string;
}) {
  const options = useMemo<Option[]>(() => employees.map((e) => ({ value: e._id, label: e.fullName, description: describe(e) })), [employees, describe]);
  return (
    <Select
      label={`${label} (${employees.length})`}
      icon="users"
      value={value || null}
      options={options}
      searchable
      placeholder="Choose an employee"
      onChange={(id) => {
        const emp = employees.find((e) => e._id === id);
        if (emp) onChange(emp);
      }}
    />
  );
}

export const describeBase = (e: HubEmployee) => `${e.department} · Base: ${formatMoney(e.salary || 0)}`;
export const describeBank = (e: HubEmployee) => `${e.department} · ${e.paymentInfo?.bankName || "No Bank Info"}`;

/** "Base / +Bonus / −Deductions / Net" figures used on sheet rows and history rows */
export function SalaryFigures({ base, bonus, deduction, net, baseLabel = "Base Gross" }: { base: number; bonus: number; deduction: number; net: number; baseLabel?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <Row gap={8}>
        <View style={{ flex: 1 }}>
          <T variant="caption" color="faint">
            {baseLabel}
          </T>
          <T variant="smallStrong" numberOfLines={1} adjustsFontSizeToFit>
            {formatMoney(base)}
          </T>
        </View>
        <View style={{ flex: 1 }}>
          <T variant="caption" color="faint">
            Bonus (+)
          </T>
          <T variant="smallStrong" color="success" numberOfLines={1} adjustsFontSizeToFit>
            +{formatMoney(bonus)}
          </T>
        </View>
        <View style={{ flex: 1 }}>
          <T variant="caption" color="faint">
            Deductions (-)
          </T>
          <T variant="smallStrong" color="danger" numberOfLines={1} adjustsFontSizeToFit>
            -{formatMoney(deduction)}
          </T>
        </View>
      </Row>
      <Row justify="space-between" style={{ padding: 10, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
        <T variant="label" color="faint">
          Net Payout
        </T>
        <T variant="title" color="primary">
          {formatMoney(net)}
        </T>
      </Row>
    </View>
  );
}
