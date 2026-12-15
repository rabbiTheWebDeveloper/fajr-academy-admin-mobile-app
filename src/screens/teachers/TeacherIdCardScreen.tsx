import React, { useEffect, useState } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { useAuth } from "@/auth/AuthContext";
import { AccessDenied } from "@/auth/PermissionContext";
import { downloadAndShare } from "@/lib/files";
import { useFetch } from "@/lib/hooks";
import { successFeedback, tapFeedback } from "@/lib/device";
import { useRouteParams, useSetTitle } from "@/navigation/nav";
import { Badge, Button, ButtonRow, Card, ErrorState, GradientCard, InfoGrid, Row, Screen, SectionHeader, Segmented, SkeletonCard, T, toast } from "@/ui";

import { idCardLabel, idCardTone, isIdCardAuthorized } from "@/screens/teachers/parts/helpers";
import { CARD_WIDTH, MASTER_TEMPLATE_PATH, shareIdCardAi, shareIdCardSide, type CardSide } from "@/screens/teachers/parts/id-card";
import { IdCardView } from "@/screens/teachers/parts/IdCardView";
import type { TeacherReply } from "@/screens/teachers/parts/types";

type CardStatus = "approved" | "pending" | "rejected";

const SIDES: { value: CardSide; label: string }[] = [
  { value: "front", label: "Front Side" },
  { value: "back", label: "Back Side" },
];

/** Digital ID card of one teacher: data check, approve / pending / reject, preview and print files (admins, HR, Operations Lead) */
export default function TeacherIdCardScreen() {
  const { id } = useRouteParams<{ id: string }>();
  const { user } = useAuth();
  const setTitle = useSetTitle();
  const { width: windowWidth } = useWindowDimensions();
  const allowed = isIdCardAuthorized(user);
  const { data, loading, error, refreshing, refresh, retry, setData } = useFetch<TeacherReply>(id && allowed ? `/api/teachers/${id}` : null);
  const teacher = data?.teacher ?? null;

  const [side, setSide] = useState<CardSide>("front");
  const [updating, setUpdating] = useState<CardStatus | null>(null);
  const [busy, setBusy] = useState<"front" | "back" | "ai" | "master" | null>(null);

  useEffect(() => {
    if (teacher) setTitle(`ID Card · ${teacher.fullName}`);
  }, [teacher, setTitle]);

  if (!allowed) return <AccessDenied featureName="the teacher ID card section" style={{ marginTop: 40 }} />;
  if (loading && !data) {
    return (
      <Screen>
        <SkeletonCard lines={3} />
        <SkeletonCard lines={6} />
      </Screen>
    );
  }
  if (!teacher) {
    return (
      <Screen>
        <ErrorState message={error || "Teacher not found"} onRetry={retry} />
      </Screen>
    );
  }

  const current: CardStatus = teacher.idCardStatus === "approved" || teacher.idCardStatus === "rejected" ? teacher.idCardStatus : "pending";

  const setStatus = async (next: CardStatus) => {
    setUpdating(next);
    try {
      await api.put(`/api/teachers/${teacher._id}`, { idCardStatus: next });
      setData((prev) => (prev ? { ...prev, teacher: { ...prev.teacher, idCardStatus: next } } : prev));
      successFeedback();
      toast.success(`ID Card marked as ${next.toUpperCase()} successfully!`);
    } catch (e) {
      toast.error(errorMessage(e, "Failed to update ID card status."));
    } finally {
      setUpdating(null);
    }
  };

  const run = async (kind: "front" | "back" | "ai" | "master") => {
    setBusy(kind);
    try {
      if (kind === "ai") await shareIdCardAi(teacher);
      else if (kind === "master") await downloadAndShare(MASTER_TEMPLATE_PATH, "fajr-teacher-id-master-template.ai", "application/illustrator");
      else await shareIdCardSide(teacher, kind);
    } catch (e) {
      toast.error(errorMessage(e, "Download failed. Please try again."));
    } finally {
      setBusy(null);
    }
  };

  const cardWidth = Math.min(CARD_WIDTH, windowWidth - 64);

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <GradientCard gradient="navy" style={{ gap: 10 }}>
        <Row wrap gap={6}>
          <Badge label="Digital Identity Card" tone="violet" />
          <Badge label={current === "approved" ? "Approved" : current === "rejected" ? "Rejected" : "Pending Approval"} tone={idCardTone(current)} solid />
        </Row>
        <T variant="h1" color="onDark">
          {teacher.fullName}
        </T>
        <T variant="small" color="onDarkMuted">
          Teacher ID: {teacher.teacherId || "Not assigned"} · Designation: {teacher.designation || "—"}
        </T>
        <ButtonRow>
          <Button title="Approve ID Card" icon="check-circle" variant="success" size="sm" loading={updating === "approved"} disabled={updating !== null || current === "approved"} onPress={() => void setStatus("approved")} />
          <Button title="Set Pending" variant="gold" size="sm" loading={updating === "pending"} disabled={updating !== null || current === "pending"} onPress={() => void setStatus("pending")} />
          <Button title="Reject" variant="danger" size="sm" loading={updating === "rejected"} disabled={updating !== null || current === "rejected"} onPress={() => void setStatus("rejected")} />
        </ButtonRow>
      </GradientCard>

      <Card style={{ gap: 12 }}>
        <SectionHeader title="ID Card Data Verification" icon="check-square" />
        <InfoGrid
          showEmpty
          items={[
            { label: "Full Name", value: teacher.fullName },
            { label: "Designation", value: teacher.designation || "—" },
            { label: "Teacher ID", value: teacher.teacherId || "—", mono: true },
            { label: "Blood Group", value: teacher.bloodGroup || "—" },
            { label: "Emergency Phone", value: teacher.emergencyContactNumber || "—", mono: true },
            {
              label: "Card Status in Teacher Portal",
              value: (
                <T variant="bodyStrong" color={current === "approved" ? "success" : current === "rejected" ? "danger" : "warning"}>
                  {current === "approved" ? "Unlocked (Visible & Downloadable)" : "Locked (Hidden from Teacher)"}
                </T>
              ),
            },
          ]}
        />
        <T variant="caption" color="muted">
          Status: {idCardLabel(current)}
        </T>
      </Card>

      <Card style={{ gap: 14 }}>
        <SectionHeader title="Preview & Export" icon="credit-card" />
        <Segmented value={side} onChange={setSide} options={SIDES} />
        <Pressable
          onPress={() => {
            tapFeedback();
            setSide((s) => (s === "front" ? "back" : "front"));
          }}
          accessibilityRole="button"
          accessibilityLabel={`ID card, ${side} side. Tap to flip`}
          style={{ alignSelf: "center" }}
        >
          <IdCardView teacher={teacher} side={side} width={cardWidth} />
        </Pressable>
        <T variant="caption" color="muted" center>
          Viewing {side === "front" ? "Front Side" : "Back Side"} · Official Digital Card · tap to flip
        </T>
        <View style={{ gap: 10 }}>
          {/* Short labels so both fit side by side on a 360dp phone; the download icon and the label say what they do */}
          <Row gap={10}>
            <Button title="Front PDF" accessibilityLabel="Download front side" icon="download" style={{ flex: 1 }} block loading={busy === "front"} disabled={busy !== null} onPress={() => void run("front")} />
            <Button title="Back PDF" accessibilityLabel="Download back side" icon="download" variant="navy" style={{ flex: 1 }} block loading={busy === "back"} disabled={busy !== null} onPress={() => void run("back")} />
          </Row>
          <Button title="Download .AI File (Illustrator)" icon="file" variant="gold" block loading={busy === "ai"} disabled={busy !== null} onPress={() => void run("ai")} />
          <T variant="caption" color="muted">
            The website saves each side as a PNG; the app shares each side as a print-ready PDF. The .AI file holds the Front &amp; Back artboards at CR80 card size.
          </T>
          <Button title="Blank Master .AI Template" icon="download-cloud" variant="outline" size="sm" loading={busy === "master"} disabled={busy !== null} onPress={() => void run("master")} />
        </View>
      </Card>
    </Screen>
  );
}
