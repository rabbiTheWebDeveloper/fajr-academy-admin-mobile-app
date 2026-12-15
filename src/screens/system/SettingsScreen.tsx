import React, { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { useAuth } from "@/auth/AuthContext";
import { pickImage, uploadFile } from "@/lib/files";
import { useFetch } from "@/lib/hooks";
import { formatRoleName } from "@/screens/system/lib/format";
import { IdCardSection } from "@/screens/system/settings/IdCardSection";
import { SessionsCard } from "@/screens/system/settings/SessionsCard";
import { BLOOD_GROUPS, type MeReply, type MeUser, type ProfileForm, type SessionsReply } from "@/screens/system/settings/types";
import { useTheme, type ThemeMode } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Avatar, Badge, Banner, Button, Card, ErrorState, Icon, Input, Row, Screen, SectionHeader, Select, Sheet, SkeletonCard, SkeletonList, T, toast, type IconName } from "@/ui";

/** The website fills empty card fields with these before showing the form */
function formFromUser(user: MeUser): ProfileForm {
  return {
    fullName: user.fullName || "",
    phone: user.phone || "",
    emergencyContactNumber: user.emergencyContactNumber || "",
    designation: user.designation || formatRoleName(user.role),
    employeeId: user.employeeId || (user._id ? `FJRA-${user._id.slice(-4).toUpperCase()}` : "FJRA-001"),
    bloodGroup: user.bloodGroup || "",
    department: user.department || "Administration",
    avatar: user.avatar || "",
  };
}

const THEMES: { value: ThemeMode; label: string; icon: IconName }[] = [
  { value: "light", label: "Light Mode", icon: "sun" },
  { value: "dark", label: "Dark Mode", icon: "moon" },
  { value: "system", label: "System Mode", icon: "monitor" },
];

/** The website's /settings page: own profile and ID card details, password, theme, and login history */
export default function SettingsScreen() {
  const { c, mode, setMode } = useTheme();
  const { updateUser } = useAuth();
  const [account, setAccount] = useState<MeUser | null>(null);
  const [form, setForm] = useState<ProfileForm | null>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [uploading, setUploading] = useState(false);
  const [photoPending, setPhotoPending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [photoGuide, setPhotoGuide] = useState(false);

  // Read once (and on pull-to-refresh) so a quiet reload never overwrites what is being typed.
  // The form is filled in the same update as the reply, so the screen never shows a loaded reply without a form
  // (which would flash the "could not load" error for a moment).
  const me = useFetch<MeReply>("/api/auth/me", undefined, {
    refetchOnFocus: false,
    onData: (reply) => {
      const user = reply.success ? reply.user : undefined;
      if (!user) return;
      setAccount(user);
      setForm(formFromUser(user));
      setPhotoPending(false);
    },
  });
  const history = useFetch<SessionsReply>("/api/auth/sessions");

  const cardProfile = useMemo(() => (form && account ? { ...form, _id: account._id, role: account.role } : null), [form, account]);

  const set = (key: keyof ProfileForm, value: string) => setForm((prev) => (prev ? { ...prev, [key]: value } : prev));

  const changePhoto = async () => {
    try {
      const picked = await pickImage({ quality: 0.85 });
      if (!picked) return;
      setUploading(true);
      setMessage("");
      const url = await uploadFile(picked);
      set("avatar", url);
      setPhotoPending(true);
      toast.info("Profile photo uploaded! Tap Save to apply changes.");
    } catch (e) {
      toast.error(errorMessage(e, "Failed to upload image."));
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (!form || !account) return;
    // The save button is pinned at the bottom, so a problem is also raised as a pop-up, not only in the page
    const fail = (text: string) => {
      setMessage(text);
      toast.error(text);
    };
    setMessage("");
    if (!form.fullName.trim()) return fail("Full name is required.");
    if (password) {
      if (password !== confirmPassword) return fail("Passwords do not match.");
      if (password.length < 6) return fail("Password must be at least 6 characters.");
    }
    setSaving(true);
    try {
      // Same order as the website: the password first, then the profile
      if (password) await api.put(`/api/users/${account._id}/password`, { newPassword: password });
      const reply = await api.put<{ success?: boolean; user?: MeUser }>(`/api/users/${account._id}`, form);
      const saved = { ...account, ...form, ...(reply.user ?? {}) };
      setAccount(saved);
      setForm(formFromUser(saved));
      setPassword("");
      setConfirmPassword("");
      setPhotoPending(false);
      // The app bar and menu show the name and photo from the session
      updateUser({
        fullName: saved.fullName || "",
        avatar: saved.avatar || "",
        phone: saved.phone,
        designation: saved.designation,
        employeeId: saved.employeeId,
        bloodGroup: saved.bloodGroup,
        department: saved.department,
        emergencyContactNumber: saved.emergencyContactNumber,
      });
      toast.success("Profile and ID Card updated successfully!");
    } catch (e) {
      fail(errorMessage(e, "Failed to update profile."));
    } finally {
      setSaving(false);
    }
  };

  const onRefresh = async () => {
    await Promise.all([me.refresh(), history.refresh()]);
  };

  if (me.loading && !me.data) {
    return (
      <Screen>
        <SkeletonCard lines={4} />
        <SkeletonList count={3} />
      </Screen>
    );
  }
  if (!form || !account || !cardProfile) {
    return (
      <Screen onRefresh={onRefresh} refreshing={me.refreshing}>
        <ErrorState title="Could not load your profile" message={me.error || me.data?.message} onRetry={me.retry} />
      </Screen>
    );
  }

  return (
    <>
      <Screen
        onRefresh={onRefresh}
        refreshing={me.refreshing || history.refreshing}
        footer={<Button title="Save Profile Changes" icon="save" block loading={saving} disabled={uploading} onPress={save} />}
      >
        <T variant="small" color="muted">
          Manage your administrative profile, official digital credential ID card, and account preferences.
        </T>

        <IdCardSection profile={cardProfile} />

        {/* Profile header */}
        <Card style={{ alignItems: "center", gap: 10 }}>
          <View>
            <Avatar uri={form.avatar || null} name={form.fullName} size={96} />
            {uploading ? (
              <View style={{ position: "absolute", top: 0, left: 0, width: 96, height: 96, borderRadius: 48, backgroundColor: c.overlay, alignItems: "center", justifyContent: "center" }}>
                <ActivityIndicator color="#ffffff" />
              </View>
            ) : null}
          </View>
          <T variant="h2" center>
            {form.fullName || "Administrator"}
          </T>
          <T variant="small" color="muted" center>
            {account.email}
          </T>
          <Row gap={8} wrap justify="center">
            <Badge label={(account.role || "admin").replace("-", " ").toUpperCase()} tone="violet" />
            <Badge label={`ID: ${form.employeeId || "FJRA-001"}`} tone="success" />
          </Row>
          <Row gap={8} wrap justify="center">
            <Button title={uploading ? "Uploading..." : "Change Photo"} icon="camera" size="sm" variant="outline" disabled={uploading} onPress={changePhoto} />
            <Button title="ID Card Photo Guide" icon="info" size="sm" variant="ghost" onPress={() => setPhotoGuide(true)} />
          </Row>
          {photoPending ? <Banner tone="info" message="Profile photo uploaded! Tap Save Profile Changes to apply it." style={{ alignSelf: "stretch" }} /> : null}
        </Card>

        {/* Identity & ID card information */}
        <Card style={{ gap: 14 }}>
          <SectionHeader title="Identity & ID Card Information" icon="credit-card" />
          <Input label="Full Name (Printed on Card)" required icon="user" value={form.fullName} onChangeText={(v) => set("fullName", v)} placeholder="e.g. John Doe" />
          <View style={{ gap: 6 }}>
            <Input label="Designation (Printed on Card)" icon="briefcase" value={form.designation} onChangeText={(v) => set("designation", v)} placeholder={`e.g. ${formatRoleName(account.role)}`} />
            {account.role ? (
              <Pressable onPress={() => set("designation", formatRoleName(account.role))} hitSlop={8} accessibilityRole="button" style={{ alignSelf: "flex-start", paddingVertical: 4 }}>
                <T variant="smallStrong" color="primary">
                  Use Role Name ({formatRoleName(account.role)})
                </T>
              </Pressable>
            ) : null}
          </View>
          <Input label="Official / Employee ID" icon="shield" value={form.employeeId} onChangeText={(v) => set("employeeId", v)} placeholder="e.g. FJRA-001" autoCapitalize="characters" />
          <Select
            label="Blood Group (Printed on Card)"
            icon="heart"
            value={form.bloodGroup}
            placeholder="Select Blood Group"
            options={BLOOD_GROUPS.map((bg) => ({ value: bg, label: bg }))}
            clearValue=""
            onChange={(v) => set("bloodGroup", v)}
          />
          <Input label="Department" icon="home" value={form.department} onChangeText={(v) => set("department", v)} placeholder="e.g. Administration, IT, Operations" />
          <Input label="Email Address (System Login)" icon="mail" value={account.email || ""} disabled />
        </Card>

        {/* Contact numbers */}
        <Card style={{ gap: 14 }}>
          <SectionHeader title="Contact Information" icon="phone" />
          <Input label="Primary Phone Number" icon="phone" value={form.phone} onChangeText={(v) => set("phone", v)} placeholder="+8801..." keyboardType="phone-pad" />
          <Input label="Emergency Contact Number" icon="phone-call" value={form.emergencyContactNumber} onChangeText={(v) => set("emergencyContactNumber", v)} placeholder="+8801..." keyboardType="phone-pad" />
        </Card>

        {/* Change password */}
        <Card style={{ gap: 14 }}>
          <SectionHeader title="Security (Change Password)" icon="key" />
          <Input label="New Password" icon="lock" secure value={password} onChangeText={setPassword} placeholder="Enter new password (min. 6 characters)" autoCapitalize="none" autoCorrect={false} />
          <Input label="Confirm New Password" icon="lock" secure value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Confirm new password" autoCapitalize="none" autoCorrect={false} />
          <T variant="caption" color="faint">
            Leave both empty to keep your current password.
          </T>
        </Card>

        {/* Theme: on the phone it changes this app's look */}
        <Card style={{ gap: 12 }}>
          <SectionHeader title="Appearance Theme" icon="sun" />
          <Row gap={10}>
            {THEMES.map((theme) => {
              const active = mode === theme.value;
              return (
                <Pressable
                  key={theme.value}
                  onPress={() => setMode(theme.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  style={{ flex: 1, alignItems: "center", gap: 6, paddingVertical: 14, borderRadius: radius.md, borderWidth: 1.5, borderColor: active ? c.primary : c.border, backgroundColor: active ? c.primarySoft : c.surface }}
                >
                  <Icon name={theme.icon} size={20} color={theme.value === "light" ? c.warning : theme.value === "dark" ? c.violet : c.textMuted} />
                  <T variant="smallStrong" color={active ? "primary" : "muted"}>
                    {theme.label}
                  </T>
                </Pressable>
              );
            })}
          </Row>
        </Card>

        {message ? <Banner tone="danger" message={message} onClose={() => setMessage("")} /> : null}

        <SessionsCard history={history} />
      </Screen>

      <Sheet visible={photoGuide} onClose={() => setPhotoGuide(false)} title="ID Card Photo Specifications">
        {[
          { label: "Aspect Ratio", value: "3:4 or 4:5 (Vertical Portrait)" },
          { label: "Recommended Size", value: "516 px × 527 px" },
          { label: "Framing", value: "Centered bust-up portrait with clear background" },
        ].map((item) => (
          <Row key={item.label} align="flex-start" gap={10}>
            <Icon name="check-circle" size={16} color={c.primary} style={{ marginTop: 2 }} />
            <T style={{ flex: 1 }}>
              <T variant="bodyStrong">{item.label}: </T>
              {item.value}
            </T>
          </Row>
        ))}
      </Sheet>
    </>
  );
}
