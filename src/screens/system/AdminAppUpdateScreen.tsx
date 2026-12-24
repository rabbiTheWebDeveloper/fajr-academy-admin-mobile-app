import React, { useState } from "react";
import { Pressable, View } from "react-native";
import Constants from "expo-constants";

import { ADMIN_APP_VERSION_CODE } from "@/api/client";
import { copyText, openExternal } from "@/lib/device";
import { useFetch } from "@/lib/hooks";
import { Badge, Banner, Button, Card, ErrorState, GradientCard, Icon, InfoGrid, Row, Screen, SectionHeader, SkeletonList, T, type IconName } from "@/ui";

/** GET /api/public/admin-app (the website's src/lib/admin-app-release.ts) */
interface AppRelease {
  success: boolean;
  latestVersion: string;
  latestVersionCode: number;
  downloadUrl: string;
  sizeLabel?: string;
  releaseDate?: string;
  notes?: string[];
}

const INSTALLED = Constants.expoConfig?.version ?? "—";

const STEPS: { title: string; bangla: string; icon: IconName; text: string; tip: string }[] = [
  {
    title: "Download the APK File",
    bangla: "অ্যাপটি ডাউনলোড করুন",
    icon: "download",
    text: "Tap the Download button above on your Android phone. To install it on another phone, send that phone the share link.",
    tip: "If your browser says 'File might be harmful', tap 'Download anyway'. This is normal for official company APKs distributed outside Google Play.",
  },
  {
    title: "Allow 'Install Unknown Apps'",
    bangla: "Unknown Apps পারমিশন অন করুন",
    icon: "settings",
    text: "Open the downloaded APK from your notification bar or Files app. If Android prompts you, tap Settings and enable 'Allow from this source' for Chrome or My Files.",
    tip: "You only need to allow this once on your phone.",
  },
  {
    title: "Install or Update Over Existing App",
    bangla: "ইনস্টল বা আপডেট করুন",
    icon: "refresh-cw",
    text: "Tap 'Install' (or 'Update' if you already have an older version of Fajr Admin). Wait a few seconds until installation finishes, then tap 'Open'.",
    tip: "Updating keeps your data safe, so there is no need to uninstall first. It also installs alongside the Student/Teacher app.",
  },
  {
    title: "Sign In with Your ERP Account",
    bangla: "আপনার ERP ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন",
    icon: "log-in",
    text: "Log in using your regular Fajr Academy ERP email and password. When prompted for Attendance Check-In/Check-Out, select 'While using the app' for location access.",
    tip: "Your modules and buttons automatically match your ERP Role & Permissions.",
  },
];

const HIGHLIGHTS: { icon: IconName; title: string; text: string }[] = [
  { icon: "layers", title: "Full ERP Modules & Role Sync", text: "Access Dashboard, Student CRM, Leads, Teachers, Classes, Finance, Accounts (PIN protected), HR, Tasks, Support and Communications based on your role." },
  { icon: "map-pin", title: "GPS Attendance Check-In / Out", text: "Check in and out from the Home tab. Location is only read when you press Check In/Out; background tracking is blocked." },
  { icon: "lock", title: "Encrypted Session & Privacy", text: "Your 7-day login session is stored encrypted on the phone. Camera, microphone and background location permissions are disabled at build time." },
  { icon: "share-2", title: "Native PDF & Excel Sharing", text: "Export reports, ID cards and sheets straight to WhatsApp, Files or Google Sheets using Android's share sheet." },
  { icon: "clock", title: "Bangladesh Time (UTC+6) Synced", text: "Class schedules, attendance logs and monthly reports stay on academy time whatever your phone's time zone." },
  { icon: "shield", title: "Official Release Signed", text: "Signed with the official Fajr Academy release key (io.fajracademy.admin) for in-place upgrades and HTTPS-only communication." },
];

const FAQS = [
  {
    q: "Google Play Protect shows 'Unsafe app blocked' or 'Unknown developer'. What should I do?",
    a: "Fajr Admin is a private internal ERP app distributed directly by Fajr Academy (not listed on the public Play Store), so Play Protect may show a generic warning. Tap 'More details' → 'Install anyway' to complete the installation.",
  },
  {
    q: "Who can log in to Fajr Admin? Can students or teachers use this app?",
    a: "Fajr Admin is only for office and management accounts (Super Admin, Admin, Sales, After-Sales, HR, Accounts, Marketing, Operations, etc.). Students and teachers should continue using the separate Student/Teacher app.",
  },
  {
    q: "I already have an older version installed. Do I need to uninstall it first?",
    a: "No. Every Fajr Admin version is signed with the same release key, so Android updates your existing installation. Only uninstall first if Android ever shows an 'App not installed as package conflicts' error.",
  },
  { q: "Why does the app ask for Location permission?", a: "Location is requested only when you press Check In or Check Out for HR attendance, just like the web ERP. Background location tracking is blocked." },
  { q: "Does the app work on iPhone (iOS)?", a: "This release is an Android APK (.apk). iPhone and iPad users can use the web ERP at app.fajracademy.io and add it to their Home Screen." },
];

/** Admin Mobile App (the website's /admin-app-update): the latest release, how to install it, and this phone's version */
export default function AdminAppUpdateScreen() {
  const { data, loading, error, refreshing, refresh, retry } = useFetch<AppRelease>("/api/public/admin-app");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  if (!data) {
    return <Screen>{error && !loading ? <ErrorState message={error} onRetry={retry} /> : <SkeletonList />}</Screen>;
  }

  const behind = ADMIN_APP_VERSION_CODE > 0 && ADMIN_APP_VERSION_CODE < Number(data.latestVersionCode);
  const fileName = data.downloadUrl.split("/").pop() || "FajrAdmin.apk";

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <GradientCard gradient="navy">
        <View style={{ gap: 10 }}>
          <Row wrap gap={6}>
            <Badge label="Latest Official Release" tone="warning" icon="award" />
            <Badge label={`Version ${data.latestVersion} (Build ${data.latestVersionCode})`} tone="info" />
          </Row>
          <T variant="h1" color="onDark">
            Fajr Admin Mobile App
          </T>
          <T color="onDarkMuted">Official Android app for Fajr Academy ERP admins and office staff, synced live with app.fajracademy.io.</T>
          <Button title={`Download ${fileName}`} icon="download" variant="gold" block onPress={() => void openExternal(data.downloadUrl)} />
          <Button title="Copy Share Link" icon="copy" variant="secondary" block onPress={() => void copyText(data.downloadUrl, "Download link copied")} />
        </View>
      </GradientCard>

      <Banner
        tone={behind ? "warning" : "success"}
        title={behind ? "An update is available" : "This phone is up to date"}
        message={behind ? `This phone has v${INSTALLED}. Download v${data.latestVersion} and install it over this app.` : `This phone has v${INSTALLED} (Build ${ADMIN_APP_VERSION_CODE}).`}
      />

      <Card>
        <InfoGrid
          items={[
            { label: "File name", value: fileName },
            { label: "Package ID", value: "io.fajracademy.admin" },
            { label: "Released", value: data.releaseDate || "—" },
            { label: "Size", value: data.sizeLabel || "—" },
          ]}
        />
      </Card>

      {data.notes?.length ? (
        <Card style={{ gap: 8 }}>
          <SectionHeader title={`What's new in v${data.latestVersion}`} icon="star" />
          {data.notes.map((note) => (
            <T key={note} color="muted">
              • {note}
            </T>
          ))}
        </Card>
      ) : null}

      <Banner
        tone="info"
        title="Important for Office Staff & Admins"
        message={`This app is for ERP Admin & Office Staff accounts only. It installs separately from the Student/Teacher app, and existing Fajr Admin users can install v${data.latestVersion} directly on top of their current app.`}
      />

      <SectionHeader title="Installation & Update Guideline" subtitle="4 quick steps on any Android device" icon="list" />
      {STEPS.map((step, index) => (
        <Card key={step.title} style={{ gap: 6 }}>
          <Row gap={10}>
            <Icon name={step.icon} size={20} />
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">
                {index + 1}. {step.title}
              </T>
              <T variant="small" color="primary">
                {step.bangla}
              </T>
            </View>
          </Row>
          <T color="muted">{step.text}</T>
          <T variant="small" color="faint">
            Tip: {step.tip}
          </T>
        </Card>
      ))}

      <SectionHeader title="What's Included" icon="layers" />
      <Card style={{ gap: 14 }}>
        {HIGHLIGHTS.map((highlight) => (
          <Row key={highlight.title} gap={12} align="flex-start">
            <Icon name={highlight.icon} size={18} />
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="bodyStrong">{highlight.title}</T>
              <T variant="small" color="muted">
                {highlight.text}
              </T>
            </View>
          </Row>
        ))}
      </Card>

      <SectionHeader title="Troubleshooting & FAQ" icon="help-circle" />
      {FAQS.map((faq, index) => {
        const open = openFaq === index;
        return (
          <Card key={faq.q} padding={14}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpenFaq(open ? null : index)} style={{ gap: 8 }}>
              <Row gap={10}>
                <T variant="bodyStrong" style={{ flex: 1 }}>
                  {faq.q}
                </T>
                <Icon name={open ? "chevron-up" : "chevron-down"} size={18} />
              </Row>
              {open ? <T color="muted">{faq.a}</T> : null}
            </Pressable>
          </Card>
        );
      })}
    </Screen>
  );
}
