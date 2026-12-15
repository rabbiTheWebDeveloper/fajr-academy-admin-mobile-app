// The application rows of both E-Application lists (the website's review-list.tsx and my-applications.tsx).
import React from "react";
import { View } from "react-native";

import { Avatar, Button, Card, Row, T } from "@/ui";
import type { ApplicationRow } from "@/screens/hr/lib/application-config";
import { roleLabel } from "@/screens/hr/lib/hr-config";
import { ApplicationStatusBadge, mediumDate } from "@/screens/hr/parts";

const excerpt = (text: string, length: number) => (text.length > length ? `${text.slice(0, length).trimEnd()}…` : text);

/** What the management said, in a few words: the answer's first lines, or a pointer to the details. */
function feedbackText(application: ApplicationRow) {
  if (application.feedback) return excerpt(application.feedback, 70);
  return application.status === "pending" ? "Awaiting review" : "Please check Details";
}

interface ReviewCardProps {
  application: ApplicationRow;
  /** The serial number, carried on across pages */
  serial: number;
  /** Pending applications this viewer can answer are the work to do; everything else is just opened to read */
  review: boolean;
  onOpen: (application: ApplicationRow) => void;
}

/** One application in the HR inbox */
export const ReviewCard = React.memo(function ReviewCard({ application, serial, review, onOpen }: ReviewCardProps) {
  const { applicant } = application;
  return (
    <Card padding={14} onPress={() => onOpen(application)} style={{ gap: 10 }}>
      <Row justify="space-between" align="flex-start" gap={8}>
        <Row gap={10} style={{ flex: 1, minWidth: 0 }}>
          {/* The list carries no photo, as on the website: initials only */}
          <Avatar name={applicant.fullName} size={38} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T variant="bodyStrong" numberOfLines={1}>
              {applicant.fullName || "Unnamed user"}
            </T>
            <T variant="caption" color="muted" numberOfLines={1}>
              {roleLabel(applicant.role)}
              {applicant.employeeId ? ` · ${applicant.employeeId}` : ""}
            </T>
          </View>
        </Row>
        <ApplicationStatusBadge status={application.status} />
      </Row>
      <View style={{ gap: 2 }}>
        <T variant="mono">
          #{serial} · {application.referenceNumber}
        </T>
        <T variant="body" numberOfLines={2}>
          {application.subject}
        </T>
        <T variant="caption" color="muted">
          {mediumDate(application.createdAt)}
        </T>
      </View>
      <Button
        title={review ? "Review" : "Details"}
        size="sm"
        variant={review ? "primary" : "outline"}
        onPress={() => onOpen(application)}
        accessibilityLabel={`${review ? "Review" : "Details of"} ${application.referenceNumber}`}
      />
    </Card>
  );
});

/** One of the signed-in person's own applications */
export const MyApplicationCard = React.memo(function MyApplicationCard({ application, onOpen }: { application: ApplicationRow; onOpen: (application: ApplicationRow) => void }) {
  return (
    <Card padding={14} onPress={() => onOpen(application)} style={{ gap: 8 }}>
      <Row justify="space-between" align="flex-start" gap={8}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="mono">
            #{application.sequence} · {application.referenceNumber}
          </T>
          <T variant="bodyStrong" numberOfLines={2}>
            {application.subject}
          </T>
        </View>
        <ApplicationStatusBadge status={application.status} />
      </Row>
      <T variant="small" color="muted" numberOfLines={2}>
        {feedbackText(application)}
      </T>
      <T variant="caption" color="faint">
        {application.applicant.employeeId || "—"} · {application.applicant.fullName} · {roleLabel(application.applicant.role)}
      </T>
      <Button title="Details" size="sm" variant="outline" onPress={() => onOpen(application)} accessibilityLabel={`Details of ${application.referenceNumber}`} />
    </Card>
  );
});
