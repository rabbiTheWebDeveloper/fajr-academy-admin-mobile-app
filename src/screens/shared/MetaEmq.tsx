import React from "react";
import { View } from "react-native";

import type { Tone } from "@/theme/palette";
import { Badge, Card, ProgressBar, Row, T } from "@/ui";

/**
 * What the two Meta Conversions API panels share: Lead Management (website lead/_components/MetaCapiPanel.tsx) and
 * Student Management (students/_components/MetaPurchaseCapiModal.tsx). The server sends every event itself; the
 * app only shows what was sent.
 */

export interface MetaConfig {
  pixelId: string;
  websiteUrl: string;
  apiVersion: string;
  configured: boolean;
}

/** How much of what Meta matches people by was sent with the latest events */
export interface EmqSummary {
  avgEmqScore: number;
  sampleSize: number;
  parameters: { key: string; label: string; hashed: boolean; percent: number }[];
}

/** One event the server sent to Meta, or failed to */
export interface MetaLog {
  _id: string;
  eventName: string;
  eventId: string;
  leadName?: string;
  leadPhone?: string;
  leadSource?: string;
  value?: number;
  currency?: string;
  isTestEvent?: boolean;
  status: "sent" | "failed";
  eventsReceived?: number;
  fbtraceId?: string;
  error?: string;
  triggeredBy?: string;
  createdAt: string;
}

const percentTone = (percent: number): Tone => (percent >= 80 ? "success" : percent >= 40 ? "warning" : "danger");
const scoreTone = (score: number): Tone => (score >= 8 ? "success" : score >= 6 ? "warning" : "primary");

/** "Event Match Quality" out of 10, and the share of events that carried each parameter */
export function EmqScorecard({ title, eventName, summary }: { title: string; eventName: string; summary: EmqSummary }) {
  return (
    <Card padding={14} style={{ gap: 12 }}>
      <Row gap={10} justify="space-between" align="flex-start">
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="bodyStrong">{title}</T>
          <T variant="caption" color="muted">
            Based on last {summary.sampleSize} sent {eventName} event{summary.sampleSize === 1 ? "" : "s"}
          </T>
        </View>
        <Badge label={`${(summary.avgEmqScore ?? 0).toFixed(1)} / 10`} tone={scoreTone(summary.avgEmqScore ?? 0)} solid />
      </Row>
      {(summary.parameters ?? []).map((param) => {
        const tone = percentTone(param.percent);
        return (
          <View key={param.key} style={{ gap: 5 }}>
            <Row justify="space-between" gap={8}>
              <T variant="small" color="muted" style={{ flex: 1 }}>
                {param.label}
              </T>
              <T variant="smallStrong" color={tone === "success" ? "success" : tone === "warning" ? "warning" : "danger"}>
                {param.percent}%
              </T>
            </Row>
            <ProgressBar value={Math.min(100, param.percent)} max={100} tone={tone} height={6} />
          </View>
        );
      })}
    </Card>
  );
}

/** "Sent (1)" or "Failed" */
export function MetaLogBadge({ log }: { log: MetaLog }) {
  return log.status === "sent" ? <Badge label={`Sent (${log.eventsReceived ?? 0})`} tone="success" icon="check-circle" /> : <Badge label="Failed" tone="danger" icon="alert-circle" />;
}
