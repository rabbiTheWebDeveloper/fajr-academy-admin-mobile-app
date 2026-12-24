import React, { useState } from "react";
import { Image, Text, View } from "react-native";
import Feather from "@expo/vector-icons/Feather";

import { absoluteUrl } from "@/api/client";
import { CARD_ACCENT_COLOR, CARD_DESIGNATION_COLOR, CARD_TEXT_BOTTOM, CARD_TEXT_PADDING, CARD_TEXT_TOP, idCardPhotoUrl } from "@/lib/id-card-photo";
import { cardText, type CardProfile } from "@/screens/system/settings/types";
import { lightPalette } from "@/theme/palette";

/** The website draws the card at 320 × 520 px on top of these two artwork files from its public folder */
export const CARD_WIDTH = 320;
export const CARD_HEIGHT = 520;
export const FRONT_TEMPLATE = "/teacher-id-template.png";
export const BACK_TEMPLATE = "/teacher-id-back.png";

const shadow = { textShadowColor: "rgba(0,0,0,0.45)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 };

/**
 * The official Fajr Academy ID card (front or back), laid out like the website's OfficialIDCard at any width.
 * The card is printed artwork, so it keeps its own colours in light and dark mode.
 */
export function IdCard({ profile, side, width }: { profile: CardProfile; side: "front" | "back"; width: number }) {
  const s = width / CARD_WIDTH;
  // The face-centred crop first, then the original photo, then the person outline
  const [failed, setFailed] = useState<readonly string[]>([]);
  const photo = profile.avatar ? [idCardPhotoUrl(profile.avatar), profile.avatar].find((url) => !failed.includes(url)) : undefined;
  const text = cardText(profile);
  const frame = { width, height: CARD_HEIGHT * s, borderRadius: 24 * s, overflow: "hidden" as const, backgroundColor: lightPalette.navy };

  if (side === "back") {
    return (
      <View style={frame} accessibilityLabel="ID card, back side">
        <Image source={{ uri: absoluteUrl(BACK_TEMPLATE) }} resizeMode="cover" style={{ width: "100%", height: "100%" }} />
      </View>
    );
  }

  return (
    <View style={frame} accessibilityLabel={`ID card, front side: ${text.fullName}, ${text.designation}, ID ${text.id}, blood group ${text.bloodGroup}`}>
      <Image source={{ uri: absoluteUrl(FRONT_TEMPLATE) }} resizeMode="cover" style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }} />
      <View style={{ position: "absolute", top: 0, left: 0, right: 0, height: 250 * s, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: lightPalette.surfaceAlt }}>
        {photo ? (
          <Image key={photo} source={{ uri: photo }} resizeMode="cover" onError={() => setFailed((prev) => [...prev, photo])} style={{ width: "100%", height: "100%" }} />
        ) : (
          <Feather name="user" size={112 * s} color={lightPalette.textFaint} />
        )}
      </View>
      <View style={{ position: "absolute", top: CARD_TEXT_TOP * s, left: 0, right: 0, bottom: CARD_TEXT_BOTTOM * s, paddingHorizontal: CARD_TEXT_PADDING * s, alignItems: "center" }}>
        <Text allowFontScaling={false} style={[{ color: "#ffffff", fontSize: text.nameSize * s, lineHeight: text.nameSize * 1.15 * s, fontWeight: "900", letterSpacing: 0.5 * s, textAlign: "center" }, shadow]}>
          {text.fullName}
        </Text>
        <View style={{ width: 40 * s, height: 3 * s, borderRadius: 2 * s, marginTop: 10 * s, backgroundColor: CARD_ACCENT_COLOR }} />
        <Text
          allowFontScaling={false}
          style={[
            {
              color: CARD_DESIGNATION_COLOR,
              fontSize: text.designationSize * s,
              lineHeight: text.designationSize * 1.35 * s,
              fontWeight: "700",
              letterSpacing: text.designationSize * text.designationSpacing * s,
              marginTop: 10 * s,
              textAlign: "center",
            },
            shadow,
          ]}
        >
          {text.designation}
        </Text>
        <Text style={[{ color: "#ffffff", fontSize: 15 * s, fontWeight: "700", letterSpacing: 0.8 * s, marginTop: 16 * s }, shadow]}>ID: {text.id}</Text>
        <Text style={[{ color: "#ffffff", fontSize: 15 * s, fontWeight: "700", letterSpacing: 0.8 * s, marginTop: 4 * s }, shadow]}>Blood Group: {text.bloodGroup}</Text>
      </View>
    </View>
  );
}
