import React from "react";
import { View } from "react-native";

import { Avatar, Card, Row, T } from "@/ui";
import { ActiveBadge, RoleBadge, relativeTime } from "@/screens/hr/parts";
import type { EmployeeRow } from "@/screens/hr/lib/hr-config";

/** One person in the employee list (the website's mobile card: name, status, role, designation, email, phone, last login) */
export const EmployeeCard = React.memo(function EmployeeCard({ employee, onOpen }: { employee: EmployeeRow; onOpen: (employee: EmployeeRow) => void }) {
  return (
    <Card onPress={() => onOpen(employee)} padding={14}>
      <Row align="flex-start" gap={12}>
        <Avatar uri={employee.avatar || null} name={employee.fullName} size={44} />
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Row justify="space-between" align="flex-start" gap={8}>
            <T variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
              {employee.fullName || "Unnamed user"}
            </T>
            <ActiveBadge active={employee.isActive} />
          </Row>
          <Row wrap gap={6}>
            <RoleBadge role={employee.role} />
            {employee.designation ? (
              <T variant="small" color="muted" numberOfLines={1}>
                {employee.designation}
              </T>
            ) : null}
          </Row>
          <T variant="small" color="muted" numberOfLines={1}>
            {employee.email || "No email"}
          </T>
          <T variant="small" color="muted" numberOfLines={1}>
            {employee.phone || "No phone"} · Last login {relativeTime(employee.lastLogin).toLowerCase()}
          </T>
          {employee.employeeId ? (
            <T variant="mono" color="faint" numberOfLines={1}>
              {employee.employeeId}
            </T>
          ) : null}
        </View>
      </Row>
    </Card>
  );
});
