import React from "react";
import { View } from "react-native";

import { copyText } from "@/lib/device";
import { useNow } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Button, IconButton, Row, T } from "@/ui";

import { SERVER_ADDRESS } from "@/screens/comms/sms/api";

export interface IssuedCode {
  deviceId: string;
  name: string;
  code: string;
  expiresAt: string;
}

/** The 6-digit pairing code just issued for a phone, with the server address and a live countdown */
export function PairingCodeCard({ issued, onHide }: { issued: IssuedCode; onHide: () => void }) {
  const { c } = useTheme();
  const now = useNow(1000);
  const secondsLeft = Math.max(0, Math.round((new Date(issued.expiresAt).getTime() - now.getTime()) / 1000));

  return (
    <View style={{ borderRadius: radius.lg, borderWidth: 2, borderColor: c.primary, backgroundColor: c.primarySoft, padding: 18, gap: 10 }}>
      <T variant="label" color="primary">
        Pairing code for {issued.name}
      </T>
      <Row gap={10}>
        <T selectable style={{ fontFamily: "monospace", fontSize: 38, lineHeight: 46, fontWeight: "800", letterSpacing: 8 }}>
          {issued.code}
        </T>
        <IconButton icon="copy" accessibilityLabel="Copy code" color={c.primary} background={c.surface} onPress={() => void copyText(issued.code, "Pairing code copied")} />
      </Row>
      <T variant="small" color="muted">
        Server address in the app:{" "}
        <T variant="mono" selectable>
          {SERVER_ADDRESS}
        </T>
      </T>
      {secondsLeft > 0 ? (
        <T variant="small" color="muted">
          Expires in{" "}
          <T variant="mono">
            {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
          </T>
        </T>
      ) : (
        <T variant="smallStrong" color="danger">
          Code expired. Use “New code” on the phone card.
        </T>
      )}
      <Row gap={8}>
        <Button title="Copy address" icon="link" size="sm" variant="secondary" onPress={() => void copyText(SERVER_ADDRESS, "Server address copied")} />
        <Button title="Hide code" icon="x" size="sm" variant="ghost" onPress={onHide} />
      </Row>
    </View>
  );
}
