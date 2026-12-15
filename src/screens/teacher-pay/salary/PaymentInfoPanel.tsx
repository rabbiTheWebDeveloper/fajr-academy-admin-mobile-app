import React, { useEffect, useMemo, useState } from "react";
import { View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { Button, Card, Icon, Input, Row, Select, T, type Option } from "@/ui";
import { ACCOUNT_TYPE_OPTIONS, KNOWN_PROVIDERS, withProvider, type HubEmployee, type PaymentForm } from "@/screens/teacher-pay/salary/hub";
import { EmployeePicker, describeBank } from "@/screens/teacher-pay/salary/parts";

interface PaymentInfoPanelProps {
  isAdmin: boolean;
  employees: HubEmployee[];
  selectedEmpId: string;
  selectedEmployee: HubEmployee | null;
  onSelect: (emp: HubEmployee) => void;
  form: PaymentForm;
  onChange: (next: PaymentForm) => void;
  saving: boolean;
  onSave: () => void;
}

const PROVIDER_OPTIONS: Option[] = KNOWN_PROVIDERS.map((p) => ({ value: p, label: p }));

type Errors = Partial<Record<"customBankName" | "accountName" | "accountNumber", string>>;

/**
 * "Insert / Update Payment Info": the bank or mobile-wallet details payroll pays into.
 * Everyone on the page may save, as on the website: admins for the chosen person, others for themselves
 * (the server forces a non-admin's save onto their own record).
 */
export default function PaymentInfoPanel({ isAdmin, employees, selectedEmpId, selectedEmployee, onSelect, form, onChange, saving, onSave }: PaymentInfoPanelProps) {
  const { c } = useTheme();
  const [errors, setErrors] = useState<Errors>({});
  const other = form.bankName === "Other";

  // A different person's form starts without the previous person's warnings
  useEffect(() => setErrors({}), [selectedEmpId]);

  const accountTypeOptions = useMemo<Option[]>(() => {
    // Keep a saved type the list does not know, so it is shown and saved back unchanged
    if (!form.accountType || ACCOUNT_TYPE_OPTIONS.some((o) => o.value === form.accountType)) return ACCOUNT_TYPE_OPTIONS;
    return [...ACCOUNT_TYPE_OPTIONS, { value: form.accountType, label: form.accountType }];
  }, [form.accountType]);

  const set = (patch: Partial<PaymentForm>) => {
    onChange({ ...form, ...patch });
    const keys = Object.keys(patch) as (keyof Errors)[];
    if (keys.some((k) => errors[k])) setErrors((prev) => ({ ...prev, ...Object.fromEntries(keys.map((k) => [k, undefined])) }));
  };

  // The website's required fields: holder name, account number, and the bank name when "Other" is chosen
  const save = () => {
    const found: Errors = {};
    if (other && !form.customBankName.trim()) found.customBankName = "Enter the bank name.";
    if (!form.accountName.trim()) found.accountName = "Enter the account holder's name.";
    if (!form.accountNumber.trim()) found.accountNumber = "Enter the account or wallet number.";
    setErrors(found);
    if (Object.keys(found).length) return;
    onSave();
  };

  return (
    <>
      {isAdmin ? <EmployeePicker employees={employees} value={selectedEmpId} onChange={onSelect} label="Select Staff / Teacher" describe={describeBank} /> : null}

      <Card style={{ gap: 14 }}>
        <Row gap={10} align="flex-start">
          <Icon name="credit-card" size={18} color={c.primary} />
          <View style={{ flex: 1 }}>
            <T variant="title">{isAdmin ? `Submit Payment Details for: ${selectedEmployee?.fullName || "Employee"}` : "My Bank & Mobile Money Information"}</T>
            <T variant="small" color="muted">
              Department: {selectedEmployee?.department || "After Sales"} · Secure banking verification for automated payroll.
            </T>
          </View>
        </Row>

        <Select label="Bank or Mobile Money Provider" required icon="briefcase" value={form.bankName} options={PROVIDER_OPTIONS} onChange={(p) => onChange(withProvider(form, p))} searchable />

        {other ? <Input label="Custom Bank Name" required placeholder="Enter custom bank name..." value={form.customBankName} onChangeText={(t) => set({ customBankName: t })} error={errors.customBankName} /> : null}

        <Input label="Account Holder Name" required placeholder="e.g. Sadia Sultana" value={form.accountName} onChangeText={(t) => set({ accountName: t })} error={errors.accountName} />
        <Input
          label="Account / Mobile Wallet Number"
          required
          placeholder="e.g. 20501234567890 or 017XXXXXXXX"
          value={form.accountNumber}
          onChangeText={(t) => set({ accountNumber: t })}
          autoCapitalize="none"
          autoCorrect={false}
          error={errors.accountNumber}
        />
        <Input label="Branch Name (If Bank)" placeholder="e.g. Principal Branch, Dhaka" value={form.branchName} onChangeText={(t) => set({ branchName: t })} />
        <Row gap={12} align="flex-start">
          <Input containerStyle={{ flex: 1 }} label="Routing Number" placeholder="e.g. 125271234" value={form.routingNumber} onChangeText={(t) => set({ routingNumber: t })} keyboardType="number-pad" />
          <Select containerStyle={{ flex: 1 }} label="Account Type" value={form.accountType} options={accountTypeOptions} onChange={(t) => set({ accountType: t })} searchable={false} />
        </Row>

        <Button title="Save Payment Information" icon="save" variant="navy" block loading={saving} onPress={save} />
      </Card>
    </>
  );
}
