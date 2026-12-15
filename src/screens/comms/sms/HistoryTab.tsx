import React, { memo, useCallback, useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";

import { errorMessage } from "@/api/client";
import { timeAgo } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { Badge, Button, ButtonRow, Card, EmptyState, ErrorState, Icon, Pagination, Row, SkeletonList, T, confirmAsync, toast } from "@/ui";

import { smsApi } from "@/screens/comms/sms/api";
import { CampaignMessagesSheet } from "@/screens/comms/sms/CampaignMessagesSheet";
import { StatusBar } from "@/screens/comms/sms/StatusBar";
import { STATE_META, type CampaignRow, type Pagination as PageInfo } from "@/screens/comms/sms/types";

interface CardProps {
  campaign: CampaignRow;
  highlighted: boolean;
  canUpdate: boolean;
  busy: string | null;
  onOpen: (id: string) => void;
  onAct: (campaign: CampaignRow, action: "cancel" | "retry") => void;
}

const CampaignCard = memo(function CampaignCard({ campaign: cmp, highlighted, canUpdate, busy, onOpen, onAct }: CardProps) {
  const { c } = useTheme();
  const state = STATE_META[cmp.state];
  const people = `${cmp.total} ${cmp.total === 1 ? "person" : "people"}${
    cmp.teacherCount > 0 && cmp.customCount > 0 ? ` (${cmp.teacherCount} teachers, ${cmp.customCount} others)` : cmp.teacherCount > 0 ? " (teachers)" : ""
  }`;
  return (
    <Card style={[{ gap: 12 }, highlighted ? { borderColor: c.primary, borderWidth: 2 } : null]}>
      <Row gap={8} wrap>
        <Row gap={6}>
          {cmp.state === "sending" ? <ActivityIndicator size="small" color={c.primary} /> : null}
          <Badge label={state.label} tone={state.tone} />
        </Row>
        <T variant="caption" color="muted">
          {timeAgo(cmp.createdAt)} by {cmp.createdBy?.name || "Admin"}
        </T>
      </Row>
      <Row gap={14} wrap>
        <Row gap={5}>
          <Icon name="users" size={13} color={c.textMuted} />
          <T variant="caption" color="muted">
            {people}
          </T>
        </Row>
        <Row gap={5}>
          <Icon name="smartphone" size={13} color={c.textMuted} />
          <T variant="caption" color="muted">
            {cmp.preferredDevice?.name ?? "Any phone"}
          </T>
        </Row>
      </Row>

      <T numberOfLines={2}>{cmp.message}</T>

      <StatusBar counts={cmp.counts} total={cmp.total} />

      <ButtonRow>
        <Button title="Show recipients" icon="list" size="sm" variant="ghost" onPress={() => onOpen(cmp._id)} />
        {canUpdate && cmp.counts.queued > 0 ? (
          <Button title={`Cancel waiting (${cmp.counts.queued})`} icon="slash" size="sm" variant="outline" loading={busy === `${cmp._id}:cancel`} disabled={busy !== null} onPress={() => onAct(cmp, "cancel")} />
        ) : null}
        {canUpdate && cmp.counts.failed > 0 ? (
          <Button title={`Retry failed (${cmp.counts.failed})`} icon="rotate-ccw" size="sm" variant="dangerSoft" loading={busy === `${cmp._id}:retry`} disabled={busy !== null} onPress={() => onAct(cmp, "retry")} />
        ) : null}
      </ButtonRow>
    </Card>
  );
});

interface Props {
  campaigns: CampaignRow[] | null;
  pagination: PageInfo | null;
  loading: boolean;
  error: string;
  page: number;
  onPage: (page: number) => void;
  onRetry: () => void;
  onReload: () => void;
  /** Outlined: the send queued last from this screen */
  highlightId: string | null;
  /** Open this send's recipients as soon as the tab shows (once, right after it was queued) */
  autoOpenId: string | null;
  onAutoOpened: () => void;
  canUpdate: boolean;
  onCompose: () => void;
}

/** "History": every bulk send with live progress, and its per-recipient results in a sheet */
export function HistoryTab({ campaigns, pagination, loading, error, page, onPage, onRetry, onReload, highlightId, autoOpenId, onAutoOpened, canUpdate, onCompose }: Props) {
  // The send just queued opens straight away, as the website expands it
  const [openId, setOpenId] = useState<string | null>(autoOpenId);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (autoOpenId) onAutoOpened();
  }, [autoOpenId, onAutoOpened]);

  const act = useCallback(async (campaign: CampaignRow, action: "cancel" | "retry") => {
    const ok = await confirmAsync({
      title: action === "cancel" ? "Cancel waiting SMS?" : "Retry failed SMS?",
      message: action === "cancel" ? `Cancel ${campaign.counts.queued} SMS that have not been sent yet?` : `Send the ${campaign.counts.failed} failed SMS again?`,
      confirmText: action === "cancel" ? "Cancel them" : "Send again",
      cancelText: "Back",
      destructive: action === "cancel",
    });
    if (!ok) return;
    setBusy(`${campaign._id}:${action}`);
    try {
      const reply = await smsApi.patch<{ changed: number }>(`/campaigns/${campaign._id}`, { action });
      toast.success(reply.message || "Done.");
      onReload();
    } catch (e) {
      toast.error(errorMessage(e, "Could not update this campaign."));
    } finally {
      setBusy(null);
    }
  }, [onReload]);
  const onAct = useCallback((campaign: CampaignRow, action: "cancel" | "retry") => void act(campaign, action), [act]);

  let body: React.ReactNode;
  if (error && !campaigns) body = <ErrorState title="Could not load SMS history" message={error} onRetry={onRetry} />;
  else if (!campaigns || loading) body = <SkeletonList count={3} lines={3} />;
  else if (campaigns.length === 0)
    body = <EmptyState icon="inbox" title="No SMS sent yet" message="Every bulk SMS you send appears here with live delivery status." actionLabel="Send your first SMS" onAction={onCompose} />;
  else
    body = (
      <>
        {campaigns.map((cmp) => (
          <CampaignCard key={cmp._id} campaign={cmp} highlighted={highlightId === cmp._id} canUpdate={canUpdate} busy={busy} onOpen={setOpenId} onAct={onAct} />
        ))}
        {pagination ? <Pagination page={page} totalPages={pagination.totalPages} total={pagination.total} onChange={onPage} /> : null}
      </>
    );

  return (
    <View style={{ gap: 12 }}>
      {body}
      <CampaignMessagesSheet campaignId={openId} onClose={() => setOpenId(null)} />
    </View>
  );
}
