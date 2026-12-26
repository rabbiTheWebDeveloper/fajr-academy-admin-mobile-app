import React, { useState } from "react";

import { api, errorMessage } from "@/api/client";
import { usePermissions } from "@/auth/PermissionContext";
import { formatDate, formatMonthKey } from "@/lib/format";
import { RATING_CRITERIA, monthOf, scoreWord, type FeedbackItem } from "@/screens/crm-extras/feedback/student-feedback";
import { Badge, Banner, Button, Card, KeyValue, Row, Sheet, StarRating, T, confirmAsync, toast } from "@/ui";

const COMMENTS = [
  { key: "likeMost", label: "Liked most" },
  { key: "couldImprove", label: "Could be improved" },
  { key: "issuesConcerns", label: "Problems / concerns" },
] as const;

interface Props {
  item: FeedbackItem | null;
  visible: boolean;
  onClose: () => void;
  onDeleted: () => void;
}

/** One evaluation in full: every score and every written answer (the website's FeedbackDetailModal) */
export function FeedbackSheet({ item, visible, onClose, onDeleted }: Props) {
  const { can } = usePermissions();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  if (!item) return null;

  const close = () => {
    setError("");
    onClose();
  };

  const remove = async () => {
    const ok = await confirmAsync({ title: "Delete evaluation", message: "Delete this evaluation for good?", confirmText: "Delete", destructive: true });
    if (!ok) return;
    setDeleting(true);
    setError("");
    try {
      await api.delete(`/api/feedback/${item._id}`);
      toast.success("Evaluation deleted");
      onDeleted();
    } catch (e) {
      setError(errorMessage(e, "Could not delete the evaluation."));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={close}
      title={item.student?.fullName || "Removed student"}
      subtitle={`${formatMonthKey(monthOf(item))} evaluation`}
      footer={can("student-feedback", "delete") ? <Button title="Delete evaluation" icon="trash-2" variant="dangerSoft" block loading={deleting} onPress={() => void remove()} /> : undefined}
    >
      {error ? <Banner tone="danger" message={error} /> : null}
      <T variant="small" color="muted">
        {[item.student?.studentId, item.course?.title, item.teacher?.fullName].filter(Boolean).join(" · ")}
        {` · sent ${formatDate(item.createdAt)}`}
      </T>
      <Card padding={14} style={{ gap: 10 }}>
        <Row justify="space-between" gap={8} wrap>
          <Row gap={8}>
            <StarRating value={item.rating ?? 0} size={20} readOnly />
            <T variant="bodyStrong">{scoreWord(item.rating)}</T>
          </Row>
          <Badge label={item.recommend === false ? "Would not recommend" : "Would recommend"} tone={item.recommend === false ? "danger" : "success"} icon={item.recommend === false ? "thumbs-down" : "thumbs-up"} />
        </Row>
        {RATING_CRITERIA.filter((criterion) => criterion.key !== "rating").map(({ key, label }) => (
          <KeyValue key={key} label={label} value={item[key] ? `${item[key]}/5 ${scoreWord(item[key])}` : "—"} />
        ))}
      </Card>
      {COMMENTS.map(({ key, label }) => (
        <Card key={key} padding={14} style={{ gap: 4 }}>
          <T variant="label" color={key === "issuesConcerns" && item[key] ? "danger" : "faint"}>
            {label}
          </T>
          <T color={item[key] ? undefined : "faint"} selectable>
            {item[key] || "Nothing written"}
          </T>
        </Card>
      ))}
    </Sheet>
  );
}
