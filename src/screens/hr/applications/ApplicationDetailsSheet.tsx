// One application in full: who sent it, the letter, and the management's answer, plus the answer form for a reviewer
// (the website's components/application/application-details.tsx).
import React, { useState } from "react";
import { Pressable, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { callPhone, copyText } from "@/lib/device";
import { useTheme } from "@/theme/ThemeContext";
import { radius, toneColors } from "@/theme/palette";
import { Banner, Button, IconButton, Input, Row, Sheet, T } from "@/ui";
import { APPLICATION_LIMITS, APPLICATION_STATUS_LABELS, validateReviewInput, type ApplicationRow, type ApplicationStatus } from "@/screens/hr/lib/application-config";
import { roleLabel } from "@/screens/hr/lib/hr-config";
import { ApplicationStatusBadge, DetailRow, DetailSection, mediumDateTime } from "@/screens/hr/parts";

/** Approve or reject first; "pending" is the way to take an answer back */
const DECISIONS: ApplicationStatus[] = ["approved", "rejected", "pending"];
const DECISION_TONES = { approved: "success", rejected: "danger", pending: "warning" } as const;

/** The decision and the feedback, for someone who may answer applications. */
function ReviewForm({ application, onReviewed }: { application: ApplicationRow; onReviewed: (application: ApplicationRow) => void }) {
  const { c } = useTheme();
  const [status, setStatus] = useState<ApplicationStatus>(application.status);
  const [feedback, setFeedback] = useState(application.feedback);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [saving, setSaving] = useState(false);

  const unchanged = status === application.status && feedback.trim() === application.feedback;

  const save = async () => {
    setError("");
    setSaved("");
    const checked = validateReviewInput({ status, feedback });
    if (!checked.ok) {
      setError(Object.values(checked.errors)[0] ?? "Check the answer and try again.");
      return;
    }
    setSaving(true);
    try {
      const reply = await api.patch<{ message: string; application: ApplicationRow }>(`/api/hr/applications/${application._id}`, checked.value);
      setSaved(reply.message);
      onReviewed(reply.application);
    } catch (e) {
      setError(errorMessage(e, "Could not save the answer."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ gap: 12 }}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Decision" style={{ flexDirection: "row", gap: 8 }}>
        {DECISIONS.map((option) => {
          const on = status === option;
          const colors = toneColors(c, DECISION_TONES[option]);
          return (
            <Pressable
              key={option}
              onPress={() => {
                setStatus(option);
                setError("");
                setSaved("");
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={{ flex: 1, minHeight: 44, borderRadius: radius.md, borderWidth: 1.5, borderColor: on ? colors.solid : c.border, backgroundColor: on ? colors.bg : c.surface, alignItems: "center", justifyContent: "center" }}
            >
              <T variant="bodyStrong" color={on ? colors.fg : "muted"}>
                {option === "approved" ? "Approve" : option === "rejected" ? "Reject" : APPLICATION_STATUS_LABELS[option]}
              </T>
            </Pressable>
          );
        })}
      </View>

      <Input
        label="Feedback to the applicant"
        value={feedback}
        onChangeText={(text) => {
          setFeedback(text);
          setError("");
          setSaved("");
        }}
        multiline
        maxLength={APPLICATION_LIMITS.feedbackMax}
        placeholder={status === "rejected" ? "Say why, so the applicant knows what to do next." : "Optional: a short note for the applicant."}
        hint={status === "rejected" ? "Required when rejecting." : "The applicant sees this in their list."}
      />

      {saved ? <Banner tone="success" message={saved} /> : null}
      {error ? <Banner tone="danger" message={error} /> : null}

      <Button title={saving ? "Saving…" : "Save answer"} icon="check" block loading={saving} disabled={unchanged} onPress={save} />
    </View>
  );
}

interface Props {
  application: ApplicationRow | null;
  visible: boolean;
  /** Whether the viewer may answer this application; without it the letter and the answer are only read */
  canAnswer: boolean;
  /** Shown in place of the answer form when the viewer holds the right but may not use it here (their own application) */
  answerBlockedNote?: string;
  onClose: () => void;
  /** Called with the saved application after an answer; viewers who cannot answer leave it out */
  onReviewed?: (application: ApplicationRow) => void;
}

export function ApplicationDetailsSheet({ application, visible, canAnswer, answerBlockedNote, onClose, onReviewed }: Props) {
  const { c } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title={application?.referenceNumber} subtitle={application?.subject} full>
      {application ? (
        <>
          <Row gap={8}>
            <ApplicationStatusBadge status={application.status} />
            <IconButton icon="copy" size={32} accessibilityLabel="Copy reference number" onPress={() => void copyText(application.referenceNumber, "Reference copied")} />
          </Row>

          <DetailSection title="Applicant">
            <DetailRow icon="user" label="Name">
              {application.applicant.fullName || "—"}
            </DetailRow>
            <DetailRow icon="credit-card" label="Employee ID">
              {application.applicant.employeeId || "—"}
            </DetailRow>
            <DetailRow icon="award" label="Role">
              {roleLabel(application.applicant.role)}
            </DetailRow>
            <DetailRow icon="briefcase" label="Designation">
              {application.applicant.designation || "—"}
            </DetailRow>
            <DetailRow
              icon="phone"
              label="Mobile"
              onPress={() => void callPhone(application.mobile)}
              right={<IconButton icon="copy" accessibilityLabel="Copy mobile number" onPress={() => void copyText(application.mobile, "Number copied")} />}
            >
              {application.mobile}
            </DetailRow>
          </DetailSection>

          <DetailSection title="Application">
            <DetailRow icon="calendar" label="Submitted">
              {mediumDateTime(application.createdAt)}
            </DetailRow>
            <DetailRow icon="file-text" label="Letter">
              <View style={{ marginTop: 4, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceAlt }}>
                <T variant="body" selectable>
                  {application.body}
                </T>
              </View>
            </DetailRow>
          </DetailSection>

          <DetailSection title="Feedback from the management">
            <DetailRow icon="message-square" label={application.reviewedAt ? `${application.reviewedByName || "Management"} · ${mediumDateTime(application.reviewedAt)}` : "Answer"}>
              {application.feedback ? (
                <T variant="body" selectable>
                  {application.feedback}
                </T>
              ) : application.reviewedAt ? (
                "No comment."
              ) : (
                "No answer yet. It will appear here when the management has reviewed this application."
              )}
            </DetailRow>
          </DetailSection>

          {canAnswer && onReviewed ? (
            <DetailSection title="Your answer">
              {/* A different application starts the form afresh */}
              <View style={{ paddingTop: 6 }}>
                <ReviewForm key={application._id} application={application} onReviewed={onReviewed} />
              </View>
            </DetailSection>
          ) : null}
          {!canAnswer && answerBlockedNote ? <Banner tone="info" icon="lock" message={answerBlockedNote} /> : null}
        </>
      ) : null}
    </Sheet>
  );
}
