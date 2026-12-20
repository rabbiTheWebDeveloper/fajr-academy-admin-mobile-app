import React from "react";
import { View } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider } from "@/auth/AuthContext";
import RootNavigator from "@/navigation/RootNavigator";
import { ThemeProvider } from "@/theme/ThemeContext";
import { ToastHost } from "@/ui";
import { UpdateGate } from "@/update/UpdateGate";

export default function App() {
  // Load both icon fonts before the first screen, so icons never appear blank for a moment
  const [fontsLoaded, fontError] = useFonts({ ...Feather.font, ...MaterialCommunityIcons.font });
  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: "#060d20" }} />;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          {/* The app bar and the login page are navy in both themes, so the status bar text is always light */}
          <StatusBar style="light" />
          <RootNavigator />
          <ToastHost />
          {/* Over everything, logged in or not: a newer version blocks this one until it is installed */}
          <UpdateGate />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
