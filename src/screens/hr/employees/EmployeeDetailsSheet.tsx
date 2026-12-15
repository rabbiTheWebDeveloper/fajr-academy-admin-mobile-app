import React from "react";
import { View } from "react-native";

import { callPhone, copyText, openExternal, openWhatsApp } from "@/lib/device";
import { useTheme } from "@/theme/ThemeContext";
import { Avatar, IconButton, Row, Sheet, T } from "@/ui";
import { leadPhoneKey } from "@/screens/hr/lib/lead-phone";
import { roleLabel, type EmployeeRow } from "@/screens/hr/lib/hr-config";
import { ActiveBadge, DetailRow, DetailSection, RoleBadge, mediumDate, mediumDateTime, relativeTime } from "@/screens/hr/parts";

interface Props {
  employee: EmployeeRow | null;
  visible: boolean;
  onClose: () => void;
}

function PhoneActions({ number }: { number: string }) {
  const { c } = useTheme();
  const whatsapp = leadPhoneKey(number);
  return (
    <Row gap={4}>
      {whatsapp ? <IconButton icon="message-circle" accessibilityLabel={`WhatsApp ${number}`} color={c.success} onPress={() => void openWhatsApp(whatsapp)} /> : null}
      <IconButton icon="copy" accessibilityLabel={`Copy ${number}`} onPress={() => void copyText(number, "Number copied")} />
    </Row>
  );
}

/** Everything about one account (the website's employee-details side panel), read only as it is there */
export function EmployeeDetailsSheet({ employee, visible, onClose }: Props) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Employee details" full>
      {employee ? (
        <>
          <View style={{ alignItems: "center", gap: 6 }}>
            <Avatar uri={employee.avatar || null} name={employee.fullName} size={84} />
            <T variant="h2" center>
              {employee.fullName || "Unnamed user"}
            </T>
            <T variant="small" color="muted" center>
              {employee.designation || roleLabel(employee.role)}
            </T>
            <Row gap={6} justify="center" wrap>
              <RoleBadge role={employee.role} />
              <ActiveBadge active={employee.isActive} />
            </Row>
          </View>

          <DetailSection title="Job">
            <DetailRow
              icon="credit-card"
              label="Employee ID"
              right={employee.employeeId ? <IconButton icon="copy" accessibilityLabel="Copy employee ID" onPress={() => void copyText(employee.employeeId, "Employee ID copied")} /> : undefined}
            >
              {employee.employeeId || "—"}
            </DetailRow>
            <DetailRow icon="briefcase" label="Designation">
              {employee.designation || "—"}
            </DetailRow>
            <DetailRow icon="layers" label="Department">
              {employee.department || "—"}
            </DetailRow>
            <DetailRow icon="award" label="Role">
              {roleLabel(employee.role)}
            </DetailRow>
          </DetailSection>

          <DetailSection title="Contact">
            <DetailRow
              icon="mail"
              label="Email"
              onPress={employee.email ? () => void openExternal(`mailto:${employee.email}`) : undefined}
              right={employee.email ? <IconButton icon="copy" accessibilityLabel="Copy email" onPress={() => void copyText(employee.email, "Email copied")} /> : undefined}
            >
              {employee.email || "—"}
            </DetailRow>
            <DetailRow icon="phone" label="Phone" onPress={employee.phone ? () => void callPhone(employee.phone) : undefined} right={employee.phone ? <PhoneActions number={employee.phone} /> : undefined}>
              {employee.phone || "—"}
            </DetailRow>
            <DetailRow
              icon="phone-call"
              label="Emergency contact"
              onPress={employee.emergencyContactNumber ? () => void callPhone(employee.emergencyContactNumber) : undefined}
              right={employee.emergencyContactNumber ? <PhoneActions number={employee.emergencyContactNumber} /> : undefined}
            >
              {employee.emergencyContactNumber || "—"}
            </DetailRow>
            <DetailRow icon="droplet" label="Blood group">
              {employee.bloodGroup || "—"}
            </DetailRow>
          </DetailSection>

          <DetailSection title="Account">
            <DetailRow icon="clock" label="Last login">
              {employee.lastLogin ? `${relativeTime(employee.lastLogin)} · ${mediumDateTime(employee.lastLogin)}` : "Never logged in"}
            </DetailRow>
            <DetailRow icon="user" label="Account created">
              {mediumDate(employee.createdAt)}
            </DetailRow>
          </DetailSection>
        </>
      ) : null}
    </Sheet>
  );
}
