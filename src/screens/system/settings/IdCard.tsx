import React, { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";
import Feather from "@expo/vector-icons/Feather";

import { absoluteUrl } from "@/api/client";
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
  const [photoFailed, setPhotoFailed] = useState(false);
  useEffect(() => setPhotoFailed(false), [profile.avatar]);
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
        {profile.avatar && !photoFailed ? (
          <Image source={{ uri: profile.avatar }} resizeMode="cover" onError={() => setPhotoFailed(true)} style={{ width: "100%", height: "100%" }} />
        ) : (
          <Feather name="user" size={112 * s} color={lightPalette.textFaint} />
        )}
      </View>
      <View style={{ position: "absolute", top: 258 * s, left: 0, right: 0, bottom: 0, paddingHorizontal: 16 * s, alignItems: "center" }}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[{ color: "#ffffff", fontSize: text.nameSize * s, fontWeight: "900", letterSpacing: 0.5 * s, textAlign: "center" }, shadow]}>
          {text.fullName}
        </Text>
        <Text numberOfLines={1} style={[{ color: "#ffffff", fontSize: 13 * s, fontWeight: "700", letterSpacing: 2 * s, marginTop: 12 * s, textAlign: "center" }, shadow]}>
          {text.designation}
        </Text>
        <Text style={[{ color: "#ffffff", fontSize: 15 * s, fontWeight: "700", letterSpacing: 0.8 * s, marginTop: 16 * s }, shadow]}>ID: {text.id}</Text>
        <Text style={[{ color: "#ffffff", fontSize: 15 * s, fontWeight: "700", letterSpacing: 0.8 * s, marginTop: 4 * s }, shadow]}>Blood Group: {text.bloodGroup}</Text>
      </View>
    </View>
  );
}
