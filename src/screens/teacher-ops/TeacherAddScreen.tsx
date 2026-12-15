import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { useAuth } from "@/auth/AuthContext";
import { usePermissions } from "@/auth/PermissionContext";
import { successFeedback } from "@/lib/device";
import { pickImage, uploadFile } from "@/lib/files";
import { useFetch } from "@/lib/hooks";
import { useNav, useRouteParams, useSetTitle } from "@/navigation/nav";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Banner, Button, Chip, DateField, ErrorState, Field, Icon, Input, Row, Screen, Select, SkeletonCard, SkeletonList, StarRating, T, toast, type Option, type ScrollViewRef } from "@/ui";
import { CompletionCard } from "@/screens/teacher-ops/add/CompletionCard";
import {
  BLOOD_GROUPS,
  GENDER_OPTIONS,
  ID_CARD_OPTIONS,
  SALARY_PRESETS,
  SALARY_TYPE_OPTIONS,
  STATUS_OPTIONS,
  VERSIONS,
  addPayload,
  blankAchievement,
  blankExperience,
  blankQualification,
  editPayload,
  emptyForm,
  formFromTeacher,
  validateTeacherForm,
  type Achievement,
  type Experience,
  type FieldErrors,
  type Qualification,
  type TeacherCategory,
  type TeacherForm,
  type TeacherRecord,
} from "@/screens/teacher-ops/add/form";
import { AvatarPicker, DocumentPicker } from "@/screens/teacher-ops/add/PhotoPicker";
import { PortfolioSection } from "@/screens/teacher-ops/add/PortfolioSection";
import { AchievementsSection, ExperiencesSection, FormSection, QualificationsSection } from "@/screens/teacher-ops/add/sections";
import { isIdCardAuthorized } from "@/screens/teacher-ops/lib/contact";
import { calcTeacherProfileCompletion } from "@/screens/teacher-ops/lib/teacher-profile-helper";

const BLOOD_OPTIONS: Option[] = BLOOD_GROUPS.map((bg) => ({ value: bg, label: bg }));

/**
 * Add Teacher (website /teachers/add). Opened with { id } it edits that teacher instead, the way the website's
 * edit dialog on the teacher list does. After a successful add it opens the Teacher List, as the website goes to
 * /teachers; after an edit it goes back to where it was opened from.
 */
export default function TeacherAddScreen() {
  const { id } = useRouteParams<{ id: string }>();
  const teacherId = typeof id === "string" ? id : "";
  const isEdit = !!teacherId;

  const nav = useNav();
  const setTitle = useSetTitle();
  const { c } = useTheme();
  const { can } = usePermissions();
  const { user } = useAuth();
  const canSave = isEdit ? can("teacher-management", "update") : can("teacher-management", "create");
  const canSetIdCard = isEdit && isIdCardAuthorized(user);

  const scrollRef = useRef<ScrollViewRef>(null);
  const [form, setForm] = useState<TeacherForm>(emptyForm);
  const [keyExpertise, setKeyExpertise] = useState<string[]>([]);
  const [qualifications, setQualifications] = useState<Qualification[]>(() => [blankQualification()]);
  const [experiences, setExperiences] = useState<Experience[]>(() => [blankExperience()]);
  const [achievements, setAchievements] = useState<Achievement[]>(() => [blankAchievement()]);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState({ avatar: false, nid: false });
  const originalJoinDate = useRef("");
  const filled = useRef(false);

  useEffect(() => {
    if (isEdit) setTitle("Edit Teacher");
  }, [isEdit, setTitle]);

  const categoriesFetch = useFetch<{ success: boolean; categories?: TeacherCategory[] }>("/api/teachers/category", undefined, { refetchOnFocus: false });
  const record = useFetch<{ success: boolean; teacher: TeacherRecord }>(isEdit ? `/api/teachers/${teacherId}` : null, undefined, { refetchOnFocus: false });

  // Fill the form once from the loaded teacher; later quiet reloads must not wipe what is being typed
  useEffect(() => {
    const teacher = record.data?.teacher;
    if (!teacher || filled.current) return;
    filled.current = true;
    const loaded = formFromTeacher(teacher);
    setForm(loaded.form);
    originalJoinDate.current = loaded.form.joinDate;
    setKeyExpertise(loaded.lists.keyExpertise);
    setQualifications(loaded.lists.qualifications);
    setExperiences(loaded.lists.experiences);
    setAchievements(loaded.lists.achievements);
  }, [record.data]);

  const categoryOptions = useMemo<Option[]>(() => (categoriesFetch.data?.categories ?? []).map((cat) => ({ value: cat._id, label: cat.name })), [categoriesFetch.data]);

  const set = useCallback(<K extends keyof TeacherForm>(key: K, value: TeacherForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
  }, []);

  const stats = useMemo(
    () =>
      calcTeacherProfileCompletion({
        ...form,
        salary: Number(form.salary || 0),
        keyExpertise,
        qualifications: qualifications.filter((q) => q.degree.trim() || q.institute.trim()),
        experiences: experiences.filter((e) => e.institute.trim() || e.position.trim()),
        achievements: achievements.filter((a) => a.title.trim()),
        paymentInfo: isEdit ? record.data?.teacher?.paymentInfo : undefined,
      }),
    [form, keyExpertise, qualifications, experiences, achievements, isEdit, record.data]
  );

  const scrollTop = () => scrollRef.current?.scrollTo({ y: 0, animated: true });

  const upload = async (field: "avatar" | "nidOrBirthCertificatePicture") => {
    const flag = field === "avatar" ? "avatar" : "nid";
    try {
      const file = await pickImage({ square: field === "avatar" });
      if (!file) return;
      setUploading((prev) => ({ ...prev, [flag]: true }));
      const url = await uploadFile(file);
      set(field, url);
    } catch (e) {
      toast.error(errorMessage(e, "Error uploading file. Please try again."));
    } finally {
      setUploading((prev) => ({ ...prev, [flag]: false }));
    }
  };

  const save = async () => {
    setError("");
    const check = validateTeacherForm(form, isEdit);
    setFieldErrors(check.errors);
    if (check.message) {
      setError(check.message);
      scrollTop();
      return;
    }
    setSaving(true);
    const lists = { keyExpertise, qualifications, experiences, achievements };
    try {
      if (isEdit) {
        await api.put(`/api/teachers/${teacherId}`, editPayload(form, lists, originalJoinDate.current));
        toast.success("Teacher updated successfully!");
      } else {
        await api.post("/api/teachers", addPayload(form, lists));
        toast.success("Teacher added successfully");
      }
      successFeedback();
      // The website always lands on /teachers after an add, wherever the form was opened from (the dashboard's
      // Quick Launchpad too); an edit returns to the list or detail it came from
      if (isEdit) nav.back();
      else nav.go("Teachers");
    } catch (e) {
      const message = errorMessage(e, isEdit ? "Update failed" : "Failed to add teacher");
      setError(message);
      toast.error(message);
      setSaving(false);
      scrollTop();
    }
  };

  if (isEdit && record.loading && !record.data) {
    return (
      <Screen>
        <SkeletonCard lines={4} />
        <SkeletonList count={3} lines={3} />
      </Screen>
    );
  }
  if (isEdit && record.error && !record.data) {
    return (
      <Screen>
        <ErrorState title="Could not load this teacher" message={record.error} onRetry={record.retry} />
      </Screen>
    );
  }

  const busy = saving || uploading.avatar || uploading.nid;
  const isPercentage = form.salaryType === "per-student-percentage";
  // Website edit dialog: a female teacher's NID picture shows only to "*" holders and super admins. The add form
  // shows the picture the admin just chose, as the website's add page does. The gender is the saved one, not the
  // editable Gender select, so switching the select to Male cannot reveal the document; a replacement picked in
  // this session differs from the saved address and may still be previewed.
  const stored = record.data?.teacher;
  const storedFemale = (stored?.gender ?? "").toLowerCase() === "female";
  const replacedNid = !!form.nidOrBirthCertificatePicture && form.nidOrBirthCertificatePicture !== (stored?.nidOrBirthCertificatePicture || "");
  const canSeeNid = !isEdit || !storedFemale || replacedNid || (Array.isArray(user?.permissions) && user.permissions.includes("*")) || user?.role === "super-admin";

  return (
    <Screen
      scrollRef={scrollRef}
      footer={
        <Row gap={10}>
          <Button title="Cancel" variant="secondary" onPress={nav.back} style={{ flex: 1 }} block disabled={saving} />
          {canSave ? (
            <Button
              title={isEdit ? (saving ? "Saving..." : "Save Changes") : saving ? "Adding Teacher..." : "Save Teacher"}
              icon="save"
              onPress={() => void save()}
              loading={saving}
              disabled={busy}
              style={{ flex: 2 }}
              block
            />
          ) : null}
        </Row>
      }
    >
      <T variant="small" color="muted">
        {isEdit ? "Update this instructor's personal, professional, experience, and portfolio credentials." : "Register a new instructor with personal, professional, experience, and full portfolio credentials."}
      </T>

      {!canSave ? <Banner tone="info" icon="eye" title="View only" message={`Your role cannot ${isEdit ? "update" : "add"} teachers, so this form cannot be saved.`} /> : null}
      {error ? <Banner tone="danger" message={error} onClose={() => setError("")} /> : null}

      <CompletionCard stats={stats} />

      <FormSection title="Personal Details" icon="user">
        <Input label="Full Name" required value={form.fullName} onChangeText={(v) => set("fullName", v)} error={fieldErrors.fullName} placeholder="e.g. Sheikh Abdullah Khan" autoCapitalize="words" />
        <Input
          label="Email Address"
          required={isEdit}
          value={form.email}
          onChangeText={(v) => set("email", v)}
          error={fieldErrors.email}
          placeholder={isEdit ? "teacher@fajracademy.com" : "teacher@fajracademy.com (optional)"}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />
        {!isEdit ? <Input label="Password" required secure value={form.password} onChangeText={(v) => set("password", v)} error={fieldErrors.password} placeholder="Min 6 characters" autoCapitalize="none" /> : null}
        <Select label="Gender" required value={form.gender} options={GENDER_OPTIONS} onChange={(v) => set("gender", v)} />
        <Input label="Contact Number" value={form.phone} onChangeText={(v) => set("phone", v)} error={fieldErrors.phone} placeholder="e.g. +8801712345678" keyboardType="phone-pad" />
        <Input
          label="Emergency Contact Number"
          required
          value={form.emergencyContactNumber}
          onChangeText={(v) => set("emergencyContactNumber", v)}
          error={fieldErrors.emergencyContactNumber}
          placeholder="e.g. +8801812345678"
          keyboardType="phone-pad"
        />
        <Select label="Blood Group" required value={form.bloodGroup} options={BLOOD_OPTIONS} onChange={(v) => set("bloodGroup", v)} />
        <AvatarPicker uri={form.avatar} name={form.fullName} uploading={uploading.avatar} onPick={() => void upload("avatar")} />
      </FormSection>

      <FormSection title="Address Details" icon="map-pin" tone="danger">
        <Input label="Present Address" required multiline value={form.presentAddress} onChangeText={(v) => set("presentAddress", v)} error={fieldErrors.presentAddress} placeholder="Enter present residential address..." />
        <Input label="Permanent Address" required multiline value={form.permanentAddress} onChangeText={(v) => set("permanentAddress", v)} error={fieldErrors.permanentAddress} placeholder="Enter permanent address as in NID..." />
      </FormSection>

      <FormSection title="Professional Details" icon="file-text" tone="success">
        <Select
          label="Designation / Teacher Category"
          required
          value={form.category || null}
          options={categoryOptions}
          placeholder={categoriesFetch.loading ? "Loading categories..." : "Select Category..."}
          error={fieldErrors.category}
          onChange={(catId) => {
            const name = categoryOptions.find((o) => o.value === catId)?.label ?? "";
            set("category", catId);
            set("designation", name);
          }}
        />
        {categoriesFetch.error && !categoriesFetch.data ? (
          <Banner tone="warning" message={`Could not load the categories: ${categoriesFetch.error}`}>
            <Button title="Retry" icon="refresh-cw" size="sm" variant="outline" onPress={categoriesFetch.retry} />
          </Banner>
        ) : null}
        <DateField label="Joining Date" required={!isEdit} value={form.joinDate} onChange={(v) => set("joinDate", v)} error={fieldErrors.joinDate} />
        <Select label="Status" value={form.status} options={STATUS_OPTIONS} onChange={(v) => set("status", v)} />
        {canSetIdCard ? <Select label="ID Card Status" value={form.idCardStatus} options={ID_CARD_OPTIONS} onChange={(v) => set("idCardStatus", v)} /> : null}
        <Select label="Salary Type" value={form.salaryType} options={SALARY_TYPE_OPTIONS} onChange={(v) => set("salaryType", v)} />
        <Input
          label={isPercentage ? "Percentage Share (%)" : "Salary Amount"}
          value={form.salary}
          onChangeText={(v) => set("salary", v.replace(/[^\d.]/g, ""))}
          error={fieldErrors.salary}
          placeholder={isPercentage ? "e.g. 50" : "0"}
          keyboardType="decimal-pad"
          right={
            <T variant="smallStrong" color="faint">
              {isPercentage ? "%" : "৳"}
            </T>
          }
        />
        {isPercentage ? (
          <View style={{ gap: 8 }}>
            <Row gap={6} wrap>
              <T variant="caption" color="faint">
                Presets:
              </T>
              {SALARY_PRESETS.map((preset) => (
                <Chip key={preset} label={`${preset}%`} selected={Number(form.salary) === preset} onPress={() => set("salary", String(preset))} />
              ))}
            </Row>
            <Row gap={8} style={{ padding: 10, borderRadius: radius.md, backgroundColor: c.violetSoft }}>
              <T variant="caption" color="violet" weight="700">
                Teacher List Badge:
              </T>
              <Badge label={`${form.salary || 0}% Share`} tone="violet" icon="percent" solid />
            </Row>
          </View>
        ) : null}
        <Field label="Medium / Version" required>
          <Row gap={8} wrap>
            {VERSIONS.map((ver) => {
              const on = form.version.includes(ver);
              return <Chip key={ver} label={ver} icon={on ? "check-square" : "square"} selected={on} onPress={() => set("version", on ? form.version.filter((v) => v !== ver) : [...form.version, ver])} />;
            })}
          </Row>
        </Field>
        <Field label="Admin Rating (Out of 5)">
          <Row gap={10}>
            <StarRating value={form.rating} onChange={(v) => set("rating", v)} size={28} />
            <T variant="smallStrong" color="muted">
              {form.rating} / 5
            </T>
          </Row>
        </Field>
        <Input label="Bio / Profile Summary" multiline value={form.bio} onChangeText={(v) => set("bio", v)} placeholder="Brief professional background, teaching style, or intro..." />
      </FormSection>

      <PortfolioSection
        headline={form.portfolioHeadline}
        url={form.portfolioUrl}
        urlError={fieldErrors.portfolioUrl}
        impact={form.impact}
        expertise={keyExpertise}
        progress={stats.byCategory.portfolio}
        onHeadline={(v) => set("portfolioHeadline", v)}
        onUrl={(v) => set("portfolioUrl", v)}
        onImpact={(v) => set("impact", v)}
        onExpertise={setKeyExpertise}
      />

      <QualificationsSection items={qualifications} onChange={setQualifications} onAdd={() => setQualifications((prev) => [...prev, blankQualification()])} />
      <ExperiencesSection items={experiences} onChange={setExperiences} onAdd={() => setExperiences((prev) => [...prev, blankExperience()])} />
      <AchievementsSection items={achievements} onChange={setAchievements} onAdd={() => setAchievements((prev) => [...prev, blankAchievement()])} />

      <FormSection title="Verification Document" icon="image" tone="warning">
        <DocumentPicker
          uri={form.nidOrBirthCertificatePicture}
          uploading={uploading.nid}
          error={fieldErrors.nidOrBirthCertificatePicture}
          showPreview={canSeeNid}
          onPick={() => void upload("nidOrBirthCertificatePicture")}
        />
      </FormSection>

      {isEdit && record.data?.teacher ? (
        <Row gap={6}>
          <Icon name="info" size={13} color={c.textFaint} />
          <T variant="caption" color="faint" style={{ flex: 1 }}>
            The password is changed from the teacher list, not here.
          </T>
        </Row>
      ) : null}
    </Screen>
  );
}
