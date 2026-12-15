import React from "react";
import { View } from "react-native";

import { timeAgo, titleCase } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Card, Icon, IconButton, Row, T } from "@/ui";

import { isFinal, statusTone, type SupportTicket } from "@/screens/ops/support/support-types";

/** One ticket: the website's table row (ID, subject, raised by, category, assignee, status, resolution, opened) */
export const TicketCard = React.memo(function TicketCard({ ticket, onOpen, onMenu }: { ticket: SupportTicket; onOpen: (t: SupportTicket) => void; onMenu: (t: SupportTicket) => void }) {
  const { c } = useTheme();
  const assignee = ticket.assignedToName || ticket.assignedToUser?.fullName || "";

  return (
    <Card onPress={() => onOpen(ticket)} padding={14} style={{ gap: 9 }}>
      <Row justify="space-between" align="center">
        <Row gap={6} wrap style={{ flex: 1 }}>
          <View style={{ paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: c.surfaceAlt, borderWidth: 1, borderColor: c.border }}>
            <T variant="mono" color="primary">
              #{ticket.ticketId}
            </T>
          </View>
          <Badge label={ticket.status} tone={statusTone(ticket.status)} />
        </Row>
        <IconButton icon="more-vertical" size={34} accessibilityLabel={`Actions for ticket ${ticket.ticketId}`} onPress={() => onMenu(ticket)} />
      </Row>

      <View style={{ gap: 2 }}>
        <T variant="bodyStrong" numberOfLines={1}>
          {ticket.subject}
        </T>
        <T variant="small" color="muted" numberOfLines={1}>
          {ticket.description || ticket.notes}
        </T>
      </View>

      <Row gap={6} wrap>
        <Icon name="user" size={12} color={c.textFaint} />
        <T variant="caption" weight="700" numberOfLines={1} style={{ flexShrink: 1 }}>
          {ticket.student || ticket.raisedByName || "User"}
        </T>
        <Badge label={ticket.raisedByModel || "Teacher"} tone="violet" />
        <Badge label={titleCase(ticket.category)} tone="neutral" icon="tag" />
      </Row>

      <Row gap={6}>
        <Icon name={assignee ? "user-check" : "user-x"} size={13} color={assignee ? c.primary : c.warning} />
        <T variant="caption" color={assignee ? "primary" : "warning"} weight="600" numberOfLines={1} style={{ flex: 1 }}>
          {assignee || "Unassigned"}
        </T>
        <T variant="caption" color="faint">
          {timeAgo(ticket.createdAt) || "recently"}
        </T>
      </Row>

      {ticket.resolutionNote ? (
        <View style={{ flexDirection: "row", gap: 6, padding: 8, borderRadius: radius.sm, backgroundColor: c.successSoft }}>
          <Icon name="check-circle" size={13} color={c.successText} style={{ marginTop: 1 }} />
          <T variant="caption" color="success" numberOfLines={2} style={{ flex: 1 }}>
            Admin: {ticket.resolutionNote}
          </T>
        </View>
      ) : isFinal(ticket.status) ? (
        <Badge label="Resolved" tone="success" icon="check-circle" />
      ) : (
        <T variant="caption" color="faint" style={{ fontStyle: "italic" }}>
          No feedback note
        </T>
      )}
    </Card>
  );
});
