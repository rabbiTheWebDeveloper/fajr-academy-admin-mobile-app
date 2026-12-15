import React, { memo, useState } from "react";
import { View } from "react-native";

import { copyText } from "@/lib/device";
import { formatDateTime } from "@/lib/format";
import type { FetchState } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { Badge, Button, Card, EmptyState, ErrorState, IconButton, InfoGrid, Pagination, Row, Sheet, SkeletonList, T } from "@/ui";

import { LOGS_PER_PAGE, type EmailLog, type EmailLogsReply } from "@/screens/comms/emails/types";

function StatusBadge({ status }: { status: EmailLog["status"] }) {
  return status === "success" ? <Badge label="Delivered" tone="success" icon="check-circle" /> : <Badge label="Failed" tone="danger" icon="alert-circle" />;
}

const LogRow = memo(function LogRow({ log, index, onOpen }: { log: EmailLog; index: number; onOpen: (log: EmailLog) => void }) {
  return (
    <Card padding={14} onPress={() => onOpen(log)}>
      <Row align="flex-start" gap={10}>
        <T variant="mono" color="faint" style={{ minWidth: 26 }}>
          {index}
        </T>
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <T variant="mono" numberOfLines={1}>
            {log.to}
          </T>
          <T variant="small" color="muted" numberOfLines={2}>
            {log.subject}
          </T>
          <T variant="caption" color="faint">
            {formatDateTime(log.createdAt)}
          </T>
          {log.status === "failed" && log.error ? (
            <T variant="caption" color="danger" numberOfLines={2}>
              {log.error}
            </T>
          ) : null}
        </View>
        <StatusBadge status={log.status} />
      </Row>
    </Card>
  );
});

/** "Sent Logs": every email the server tried to send, newest first, 15 per page */
export function LogsTab({ logs, page, onPage, onCompose }: { logs: FetchState<EmailLogsReply>; page: number; onPage: (page: number) => void; onCompose: () => void }) {
  const { c } = useTheme();
  const [open, setOpen] = useState<EmailLog | null>(null);
  const items = logs.data?.logs ?? [];
  const total = logs.data?.total ?? 0;

  let body: React.ReactNode;
  if (logs.loading) body = <SkeletonList count={5} lines={3} />;
  else if (logs.error && !logs.data) body = <ErrorState message={logs.error} onRetry={logs.retry} />;
  else if (items.length === 0)
    body = <EmptyState icon="inbox" title="No emails logged yet" message="Send your first email from the Compose tab" actionLabel="Compose Email" onAction={onCompose} />;
  else
    body = (
      <View style={{ gap: 10 }}>
        {items.map((log, i) => (
          <LogRow key={log._id} log={log} index={(page - 1) * LOGS_PER_PAGE + i + 1} onOpen={setOpen} />
        ))}
        <Pagination page={page} totalPages={logs.data?.totalPages ?? 1} total={total} onChange={onPage} style={{ marginTop: 4 }} />
      </View>
    );

  return (
    <View style={{ gap: 12 }}>
      <Row justify="space-between">
        <View style={{ flex: 1 }}>
          <T variant="title">Email Send History</T>
          <T variant="small" color="muted">
            {total} emails logged in the system
          </T>
        </View>
        <IconButton icon="refresh-cw" accessibilityLabel="Refresh" color={c.primary} disabled={logs.loading || logs.refreshing} onPress={() => void logs.refresh()} />
      </Row>
      {body}

      <Sheet
        visible={!!open}
        onClose={() => setOpen(null)}
        title="Email details"
        footer={open ? <Button title="Copy recipient" icon="copy" variant="secondary" block onPress={() => void copyText(open.to, "Email address copied")} /> : null}
      >
        {open ? (
          <>
            <StatusBadge status={open.status} />
            <InfoGrid
              columns={1}
              items={[
                { label: "Recipient", value: open.to, mono: true },
                { label: "Subject", value: open.subject },
                { label: "Date & Time", value: formatDateTime(open.createdAt) },
                { label: "Sent by", value: open.sentBy },
                { label: "Error", value: open.status === "failed" ? open.error || "No reason was recorded." : undefined },
              ]}
            />
          </>
        ) : null}
      </Sheet>
    </View>
  );
}
