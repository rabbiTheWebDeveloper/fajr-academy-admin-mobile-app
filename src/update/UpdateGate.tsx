import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, BackHandler, Linking, Modal, Platform, ScrollView, View } from "react-native";
import Constants from "expo-constants";

import { ADMIN_APP_VERSION_CODE, API_URL, setUpdateRequiredHandler } from "@/api/client";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Button, Icon, T } from "@/ui";

/** GET /api/public/admin-app on the website (src/lib/admin-app-release.ts there) */
interface ReleaseInfo {
  success: boolean;
  latestVersion: string;
  latestVersionCode: number;
  minVersionCode: number;
  downloadUrl: string;
  pageUrl?: string;
  sizeLabel?: string;
  releaseDate?: string;
  notes?: string[];
}

/** This build's version, from app.json (bundled into the app when it was built) */
const CURRENT_VERSION = Constants.expoConfig?.version ?? "0.0.0";
const CURRENT_CODE = ADMIN_APP_VERSION_CODE;

/** Ask again at most this often when the app comes back to the foreground */
const RECHECK_MS = 5 * 60 * 1000;

async function fetchRelease(): Promise<ReleaseInfo | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(`${API_URL}/api/public/admin-app`, { headers: { Accept: "application/json", "X-Fajr-Admin-App": String(CURRENT_CODE) }, signal: controller.signal });
    if (!res.ok) return null;
    const json = (await res.json()) as ReleaseInfo;
    return json?.success && Number.isFinite(Number(json.latestVersionCode)) ? json : null;
  } catch {
    // Offline or the server is down: never lock anyone out because the check failed
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The update check: on start and whenever the app returns to the foreground it asks the website for the latest
 * version. An app older than minVersionCode gets a popup that cannot be closed (the old version stops working
 * until the new APK is installed); an app that is only behind latestVersionCode gets the same popup with "Later".
 */
export function UpdateGate() {
  const { c } = useTheme();
  const [release, setRelease] = useState<ReleaseInfo | null>(null);
  const [dismissedCode, setDismissedCode] = useState<number | null>(null);
  const lastCheck = useRef(0);

  const check = useCallback(async () => {
    if (Platform.OS !== "android" || CURRENT_CODE <= 0) return;
    lastCheck.current = Date.now();
    const info = await fetchRelease();
    if (info) setRelease(info);
  }, []);

  useEffect(() => {
    void check();
    // The server refused a request as too old: ask for the release now instead of at the next recheck
    setUpdateRequiredHandler(() => {
      if (Date.now() - lastCheck.current > 15000) void check();
    });
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active" && Date.now() - lastCheck.current > RECHECK_MS) void check();
    });
    return () => {
      sub.remove();
      setUpdateRequiredHandler(null);
    };
  }, [check]);

  if (!release) return null;
  const forced = CURRENT_CODE < Number(release.minVersionCode || 0);
  const behind = CURRENT_CODE < Number(release.latestVersionCode);
  if (!behind || (!forced && dismissedCode === release.latestVersionCode)) return null;

  const download = () => void Linking.openURL(release.downloadUrl).catch(() => undefined);
  const help = () => (release.pageUrl ? void Linking.openURL(release.pageUrl).catch(() => undefined) : undefined);

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      // A forced update cannot be closed with the back button
      onRequestClose={() => (forced ? undefined : setDismissedCode(release.latestVersionCode))}
    >
      <View style={{ flex: 1, backgroundColor: "rgba(6,13,32,0.85)", justifyContent: "center", padding: 20 }}>
        <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, padding: 20, gap: 14, maxHeight: "90%" }}>
          <View style={{ alignItems: "center", gap: 10 }}>
            <View style={{ width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", backgroundColor: c.primarySoft }}>
              <Icon name="download-cloud" size={30} color={c.primary} />
            </View>
            <T variant="h2" center>
              নতুন আপডেট এসেছে
            </T>
            <T variant="small" color="muted" center>
              {forced
                ? "এই পুরোনো ভার্সনটি আর ব্যবহার করা যাবে না। নিচের বাটনে চাপ দিয়ে নতুন ভার্সন ডাউনলোড করে ইনস্টল করুন।"
                : "Fajr Admin এর নতুন ভার্সন পাওয়া যাচ্ছে। এখনই আপডেট করে নিন।"}
            </T>
          </View>

          <View style={{ flexDirection: "row", justifyContent: "space-between", padding: 12, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
            <View>
              <T variant="caption" color="faint">
                আপনার ভার্সন
              </T>
              <T variant="bodyStrong">v{CURRENT_VERSION}</T>
            </View>
            <Icon name="arrow-right" size={18} color={c.textFaint} style={{ alignSelf: "center" }} />
            <View style={{ alignItems: "flex-end" }}>
              <T variant="caption" color="faint">
                নতুন ভার্সন
              </T>
              <T variant="bodyStrong" color="primary">
                v{release.latestVersion}
              </T>
            </View>
          </View>

          {release.notes && release.notes.length > 0 ? (
            <ScrollView style={{ maxHeight: 160 }} contentContainerStyle={{ gap: 6 }}>
              {release.notes.map((note) => (
                <View key={note} style={{ flexDirection: "row", gap: 8 }}>
                  <Icon name="check-circle" size={14} color={c.success} style={{ marginTop: 3 }} />
                  <T variant="small" style={{ flex: 1 }}>
                    {note}
                  </T>
                </View>
              ))}
            </ScrollView>
          ) : null}

          <T variant="caption" color="muted" center>
            ডাউনলোড শেষ হলে ফাইলটি খুলে "Update" চাপুন। আপনার লগইন ও ডেটা ঠিক থাকবে।{release.sizeLabel ? ` (${release.sizeLabel})` : ""}
          </T>

          <Button title="এখনই আপডেট করুন" icon="download" block onPress={download} />
          {release.pageUrl ? <Button title="ইনস্টল করার নিয়ম দেখুন" icon="help-circle" variant="ghost" block onPress={help} /> : null}
          {forced ? (
            <Button title="অ্যাপ বন্ধ করুন" variant="secondary" block onPress={() => BackHandler.exitApp()} />
          ) : (
            <Button title="পরে করব" variant="secondary" block onPress={() => setDismissedCode(release.latestVersionCode)} />
          )}
        </View>
      </View>
    </Modal>
  );
}
