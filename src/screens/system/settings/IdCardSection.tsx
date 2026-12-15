import React, { useState } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";

import { errorMessage } from "@/api/client";
import { tapFeedback } from "@/lib/device";
import { IdCard } from "@/screens/system/settings/IdCard";
import { shareIdCard, type CardSide } from "@/screens/system/settings/idcard-export";
import type { CardProfile } from "@/screens/system/settings/types";
import { useTheme } from "@/theme/ThemeContext";
import { Badge, Button, ButtonRow, GradientCard, Icon, Row, Segmented, Sheet, T, toast } from "@/ui";

type Side = "front" | "back";

const sideName = (side: CardSide) => (side === "front" ? "Front" : side === "back" ? "Back" : "Both");

/**
 * The website's "Official Digital ID Card" banner and its full-size preview dialog: the card drawn from the
 * profile, front / back flip, and the print-file downloads.
 */
export function IdCardSection({ profile }: { profile: CardProfile }) {
  const { c } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const [side, setSide] = useState<Side>("front");
  const [overlay, setOverlay] = useState(false);
  // Which download is running ("front-pdf", "both-ai"…), so only that button spins
  const [busy, setBusy] = useState("");

  const flip = () => {
    tapFeedback();
    setSide((s) => (s === "front" ? "back" : "front"));
  };

  const download = async (which: CardSide, format: "pdf" | "ai") => {
    setBusy(`${which}-${format}`);
    try {
      await shareIdCard(profile, which, format);
    } catch (e) {
      toast.error(errorMessage(e, "Could not export the ID card."));
    } finally {
      setBusy("");
    }
  };

  const button = (which: CardSide, format: "pdf" | "ai", variant: "primary" | "gold" | "secondary" | "success" = "primary", label?: string) => (
    <Button
      key={`${which}-${format}`}
      title={label ?? `${sideName(which)} (${format === "pdf" ? "PDF" : ".AI"})`}
      icon="download"
      size="sm"
      variant={variant}
      loading={busy === `${which}-${format}`}
      disabled={!!busy && busy !== `${which}-${format}`}
      onPress={() => void download(which, format)}
    />
  );

  const previewWidth = Math.min(240, windowWidth - 96);
  const overlayWidth = Math.min(320, windowWidth - 72);

  return (
    <>
      <GradientCard gradient="navyDeep" padding={18} style={{ gap: 14 }}>
        <Badge label="Official Digital ID Card" tone="success" icon="check-circle" />
        <T variant="h2" color="onDark">
          Official Fajr Academy ID Card
        </T>
        <T variant="small" color="onDarkMuted">
          Your official Fajr Academy ID card is rendered from your photo, full name, designation, employee code, and blood group. Flip between Front & Back sides or export print-ready copies.
        </T>

        <Pressable onPress={flip} accessibilityRole="button" accessibilityHint="Flips the card" style={{ alignItems: "center", gap: 8, paddingVertical: 4 }}>
          <IdCard profile={profile} side={side} width={previewWidth} />
          <Row gap={6}>
            <Icon name="rotate-cw" size={13} color={c.gold} />
            <T variant="caption" color="onDarkMuted">
              Tap to flip
            </T>
          </Row>
        </Pressable>

        <Segmented
          value={side}
          onChange={setSide}
          options={[
            { value: "front", label: "Front Side" },
            { value: "back", label: "Back Side" },
          ]}
        />
        <ButtonRow>
          <Button title="View Overlay" icon="eye" size="sm" variant="secondary" onPress={() => setOverlay(true)} />
          {button(side, "pdf", "primary", `Download ${sideName(side)} (PDF)`)}
          {button(side, "ai", "gold", `Download ${sideName(side)} (.AI)`)}
        </ButtonRow>
      </GradientCard>

      <Sheet visible={overlay} onClose={() => setOverlay(false)} full title="Official ID Card Preview" subtitle={`Viewing ${side === "front" ? "Front Side" : "Back Side"}`}>
        <Pressable onPress={flip} accessibilityRole="button" accessibilityHint="Flips the card" style={{ alignItems: "center" }}>
          <IdCard profile={profile} side={side} width={overlayWidth} />
        </Pressable>
        <Button title={`Flip to ${side === "front" ? "Back" : "Front"}`} icon="rotate-cw" variant="secondary" block onPress={flip} />
        <View style={{ gap: 8 }}>
          <ButtonRow>
            {button("front", "pdf")}
            {button("front", "ai", "gold")}
          </ButtonRow>
          <ButtonRow>
            {button("back", "pdf", "secondary")}
            {button("back", "ai", "gold")}
          </ButtonRow>
          {button("both", "ai", "success", "Download Both (.AI Print File)")}
        </View>
        <T variant="caption" color="faint">
          The downloads are print files at the standard card size (54 × 87.5 mm). The .AI file opens in Adobe Illustrator; the PDF opens anywhere.
        </T>
      </Sheet>
    </>
  );
}
