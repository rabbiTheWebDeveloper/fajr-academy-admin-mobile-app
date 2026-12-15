import React, { useState } from "react";

import { api, errorMessage } from "@/api/client";
import { Banner, Button, Card, Col, EmptyState, IconButton, Input, Row, Select, Sheet, SkeletonList, Toggle, confirmAsync } from "@/ui";
import { METHOD_LABELS, PAYMENT_METHODS, type PaymentMethod, type PaymentMethodOption } from "@/screens/finance/lib/finance-shared";

interface Props {
  visible: boolean;
  methods: PaymentMethodOption[];
  loading: boolean;
  error?: string;
  onRetry: () => void;
  /** After a method was created, changed or deleted */
  onChanged: () => void;
  onClose: () => void;
}

/**
 * Where a super admin keeps the named payment methods ("FAJR Bkash") the payment form offers: add one, switch one off
 * so it is no longer offered, or delete it. Payments already recorded keep the name they were saved with.
 */
export default function PaymentMethodsSheet({ visible, methods, loading, error, onRetry, onChanged, onClose }: Props) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<PaymentMethod>("mobile-banking");
  const [accountNumber, setAccountNumber] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState("");

  const run = async (key: string, call: () => Promise<{ success?: boolean; message?: string }>) => {
    setBusy(key);
    setProblem("");
    try {
      const d = await call();
      if (d && d.success === false) throw new Error(d.message || "That did not work. Please try again.");
      onChanged();
      return true;
    } catch (e) {
      setProblem(errorMessage(e, "That did not work. Please try again."));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const add = async () => {
    if (!name.trim()) return setProblem("Give the payment method a name.");
    if (await run("add", () => api.post("/api/finance/payment-methods", { name: name.trim(), category, accountNumber: accountNumber.trim() }))) {
      setName("");
      setAccountNumber("");
    }
  };

  const remove = async (method: PaymentMethodOption) => {
    const ok = await confirmAsync({ title: `Delete "${method.name}"?`, message: "Payments already recorded keep this name.", confirmText: "Delete", destructive: true });
    if (ok) await run(method._id, () => api.delete(`/api/finance/payment-methods/${method._id}`));
  };

  return (
    <Sheet visible={visible} onClose={() => busy === null && onClose()} title="Payment methods" subtitle="The methods the payment form offers. Only a super admin can change this list." full>
      <Col gap={12}>
        {problem || error ? (
          <Banner tone="danger" message={problem || error}>
            {!problem ? <Button title="Retry" size="sm" variant="danger" onPress={onRetry} /> : null}
          </Banner>
        ) : null}
        <Card>
          <Col gap={10}>
            <Input label="Name" required value={name} onChangeText={setName} placeholder="e.g. FAJR Bkash" />
            <Select<PaymentMethod> label="Kind" value={category} onChange={setCategory} options={PAYMENT_METHODS.map((key) => ({ value: key, label: METHOD_LABELS[key] }))} />
            <Input label="Account number (optional)" value={accountNumber} onChangeText={setAccountNumber} placeholder="01XXXXXXXXX" keyboardType="phone-pad" />
            <Button title="Add method" icon="plus" loading={busy === "add"} disabled={busy !== null} onPress={() => void add()} block />
          </Col>
        </Card>
        {loading && methods.length === 0 ? (
          <SkeletonList count={3} lines={1} />
        ) : methods.length === 0 ? (
          <EmptyState icon="credit-card" title="No named methods yet" message="Add one above; the general kinds are always offered." compact />
        ) : (
          methods.map((method) => (
            <Card key={method._id} padding={12}>
              <Row gap={10}>
                <Toggle
                  style={{ flex: 1 }}
                  value={method.isActive}
                  disabled={busy !== null}
                  label={method.name}
                  description={`${METHOD_LABELS[method.category] ?? method.category}${method.accountNumber ? ` · ${method.accountNumber}` : ""}${method.isActive ? "" : " · switched off"}`}
                  onChange={(next) => void run(method._id, () => api.patch(`/api/finance/payment-methods/${method._id}`, { isActive: next }))}
                />
                <IconButton icon="trash-2" disabled={busy !== null} accessibilityLabel={`Delete ${method.name}`} onPress={() => void remove(method)} />
              </Row>
            </Card>
          ))
        )}
      </Col>
    </Sheet>
  );
}
