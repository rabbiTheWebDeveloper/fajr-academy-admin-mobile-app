import React from "react";
import { View } from "react-native";

import { copyText } from "@/lib/device";
import { formatMoney } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Card, Divider, Icon, IconButton, Row, T } from "@/ui";
import type { PaymentInfoRow } from "@/screens/teacher-pay/lib/types";

function Amount({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <View style={{ flex: 1, minWidth: 0, alignItems: "flex-end" }}>
      <T variant="caption" color="faint" numberOfLines={1}>
        {label}
      </T>
      <T variant={strong ? "bodyStrong" : "smallStrong"} color={strong ? "primary" : "muted"} numberOfLines={1} adjustsFontSizeToFit>
        {formatMoney(value)}
      </T>
    </View>
  );
}

/** One teacher's bank line (the website's payment-info table row) */
function PaymentRowCard({ row }: { row: PaymentInfoRow }) {
  const { c } = useTheme();
  const account = row["Account Number"];
  return (
    <Card style={{ gap: 10 }} padding={14}>
      <Row gap={10}>
        <Badge label={String(row["SL No"])} tone="neutral" />
        <T variant="title" numberOfLines={2} style={{ flex: 1 }}>
          {row["Employee Name"]}
        </T>
      </Row>

      <Row gap={10} style={{ padding: 10, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          {/* The bank name sits with the other bank details, not beside the name, so neither has to be cut short on a narrow phone */}
          <View>
            <T variant="caption" color="faint">
              Bank Name
            </T>
            <Row gap={6} align="flex-start">
              <Icon name="briefcase" size={13} color={c.infoText} style={{ marginTop: 2 }} />
              <T variant="smallStrong" color="info" numberOfLines={2} style={{ flex: 1 }}>
                {row["Bank Name"] || "IBBL"}
              </T>
            </Row>
          </View>
          <View>
            <T variant="caption" color="faint">
              Account Number
            </T>
            {account ? (
              <T variant="mono" selectable>
                {account}
              </T>
            ) : (
              <T variant="small" color="faint">
                Not Provided
              </T>
            )}
          </View>
          <Row gap={12} align="flex-start">
            <View style={{ flex: 1, minWidth: 0 }}>
              <T variant="caption" color="faint">
                Branch Name
              </T>
              <T variant="small" numberOfLines={2}>
                {row["Branch Name"] || "—"}
              </T>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T variant="caption" color="faint">
                Routing Number
              </T>
              <T variant="mono" selectable>
                {row["Routing Number"] || "—"}
              </T>
            </View>
          </Row>
        </View>
        {account ? <IconButton icon="copy" background={c.surface} accessibilityLabel={`Copy account number of ${row["Employee Name"]}`} onPress={() => void copyText(account, "Account number copied")} /> : null}
      </Row>

      <Divider />

      <Row gap={8}>
        <Amount label="Total Gross" value={row["Total Gross"]} />
        <Amount label="Commision" value={row.Commision} />
        <Amount label="Advance" value={row.Advance} />
        <Amount label="Net Amount" value={row["Net Amount"]} strong />
      </Row>
    </Card>
  );
}

export default React.memo(PaymentRowCard);
