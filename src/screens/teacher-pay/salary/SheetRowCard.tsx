import React from "react";
import { View } from "react-native";

import { copyText } from "@/lib/device";
import { useTheme } from "@/theme/ThemeContext";
import { Avatar, Badge, Button, Card, Icon, IconButton, Row, T } from "@/ui";
import type { HubSalary } from "@/screens/teacher-pay/salary/hub";
import { SalaryFigures } from "@/screens/teacher-pay/salary/parts";

interface SheetRowCardProps {
  row: HubSalary;
  index: number;
  /** This row's status change is running */
  toggling: boolean;
  onToggle: (row: HubSalary) => void;
  onHistory: (row: HubSalary) => void;
  onDelete: (row: HubSalary) => void;
}

/** One line of the monthly salary sheet (admins only, as on the website): employee, bank account, figures, status and actions */
function SheetRowCard({ row, index, toggling, onToggle, onHistory, onDelete }: SheetRowCardProps) {
  const { c } = useTheme();
  const emp = row.employee;
  const pInfo = row.paymentInfo;
  const paid = row.status === "paid";

  return (
    <Card style={{ gap: 12 }} padding={14}>
      <Row gap={10} align="flex-start">
        <Avatar uri={emp?.avatar} name={emp?.fullName || "E"} size={40} />
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <T variant="title" numberOfLines={2}>
            {emp?.fullName || "Employee"}
          </T>
          <Row gap={6} wrap>
            <T variant="caption" color="faint">
              {String(index + 1).padStart(2, "0")} · {emp?.code || "ID: N/A"}
            </T>
            <Badge label={emp?.department || emp?.designation || "Staff"} tone="violet" style={{ maxWidth: 180 }} />
          </Row>
        </View>
        <Badge label={(row.status || "pending").toUpperCase()} tone={paid ? "success" : "warning"} icon={paid ? "check-circle" : "clock"} />
      </Row>

      <Row gap={8}>
        <Icon name="briefcase" size={14} color={c.textFaint} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="smallStrong" numberOfLines={1}>
            {pInfo?.bankName || "Islami Bank PLC."}
          </T>
          <T variant="mono" color="muted" numberOfLines={1}>
            {pInfo?.accountNumber ? `A/C: ${pInfo.accountNumber}` : "No A/C Added"}
          </T>
        </View>
        {pInfo?.accountNumber ? <IconButton icon="copy" size={34} accessibilityLabel="Copy account number" onPress={() => void copyText(pInfo.accountNumber || "", "Account number copied")} /> : null}
      </Row>

      <SalaryFigures base={row.baseValue} bonus={row.bonus} deduction={row.deduction} net={row.netAmount} />

      <Row gap={8} justify="flex-end">
        <Button title={paid ? "Undo Pay" : "Mark as Paid"} icon={paid ? "rotate-ccw" : "check"} variant={paid ? "secondary" : "success"} size="sm" loading={toggling} style={{ flex: 1 }} onPress={() => onToggle(row)} />
        <IconButton icon="clock" background={c.surfaceAlt} accessibilityLabel="View past history" onPress={() => onHistory(row)} />
        <IconButton icon="trash-2" color={c.danger} background={c.dangerSoft} accessibilityLabel="Delete record" onPress={() => onDelete(row)} />
      </Row>
    </Card>
  );
}

export default React.memo(SheetRowCard);
