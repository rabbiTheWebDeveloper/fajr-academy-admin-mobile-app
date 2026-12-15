// The application as a letter to the management: subject, the body, a mobile number, and the applicant's own details
// as the signature (the website's application/e-application/_components/application-form.tsx).
import React, { useState } from "react";
import { View } from "react-native";

import { ApiError, api, errorMessage } from "@/api/client";
import { Banner, Button, Card, Input, T, toast } from "@/ui";
import { APPLICATION_LIMITS, validateApplicationInput, type ApplicationErrors, type ApplicationProfile, type ApplicationRow } from "@/screens/hr/lib/application-config";
import { dhakaDate, longDay } from "@/screens/hr/lib/attendance-config";
import { roleLabel } from "@/screens/hr/lib/hr-config";

interface Props {
  profile: ApplicationProfile;
  onSubmitted: (application: ApplicationRow) => void;
}

function Signature({ label, value }: { label: string; value: string }) {
  return (
    <T variant="small">
      <T variant="small" color="muted">
        {label}:{" "}
      </T>
      <T variant="smallStrong">{value}</T>
    </T>
  );
}

export function ApplicationForm({ profile, onSubmitted }: Props) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [mobile, setMobile] = useState(profile.phone);
  const [errors, setErrors] = useState<ApplicationErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [sent, setSent] = useState("");

  /** Typing in a field clears what was said about it */
  const clear = (field: keyof ApplicationErrors) => setErrors((current) => ({ ...current, [field]: undefined }));

  const submit = async () => {
    setSent("");
    setServerError("");
    const checked = validateApplicationInput({ subject, body, mobile });
    if (!checked.ok) {
      setErrors(checked.errors);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const reply = await api.post<{ message: string; application: ApplicationRow }>("/api/applications", checked.value);
      setSent(reply.message);
      toast.success(reply.message);
      setSubject("");
      setBody("");
      // Keep the number for next time, the way it was saved
      setMobile(checked.value.mobile);
      onSubmitted(reply.application);
    } catch (e) {
      const fieldErrors = e instanceof ApiError ? (e.data as { errors?: ApplicationErrors } | null)?.errors : undefined;
      if (fieldErrors) setErrors(fieldErrors);
      setServerError(errorMessage(e, "Could not submit the application."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card style={{ gap: 14 }}>
      <T variant="h2" color="primary" center>
        E-Application to the Management
      </T>

      <View>
        <T variant="small">{longDay(dhakaDate())}</T>
        <T variant="smallStrong">The Management,</T>
        <T variant="small">Fajr Academy</T>
      </View>

      <Input
        value={subject}
        onChangeText={(text) => {
          setSubject(text);
          clear("subject");
        }}
        placeholder="Subject"
        accessibilityLabel="Subject"
        maxLength={APPLICATION_LIMITS.subjectMax}
        error={errors.subject}
      />

      <T variant="smallStrong">Respected Sir/Madam,</T>

      <View style={{ gap: 4 }}>
        <Input
          value={body}
          onChangeText={(text) => {
            setBody(text);
            clear("body");
          }}
          placeholder="Write your application here…"
          accessibilityLabel="Application"
          multiline
          maxLength={APPLICATION_LIMITS.bodyMax}
          numberOfLines={8}
          error={errors.body}
        />
        <T variant="caption" color="muted" style={{ textAlign: "right" }}>
          {body.length} / {APPLICATION_LIMITS.bodyMax}
        </T>
      </View>

      <Input
        label="Mobile Number"
        value={mobile}
        onChangeText={(text) => {
          setMobile(text);
          clear("mobile");
        }}
        placeholder="Mobile Number"
        keyboardType="phone-pad"
        autoComplete="tel"
        maxLength={APPLICATION_LIMITS.mobileMax}
        error={errors.mobile}
      />

      <View style={{ gap: 2 }}>
        <T variant="small">Yours faithfully,</T>
        <Signature label="Name" value={profile.fullName || "—"} />
        <Signature label="Employee ID" value={profile.employeeId || "Not assigned yet"} />
        <Signature label="Designation" value={profile.designation || "—"} />
        <Signature label="Role" value={roleLabel(profile.role)} />
      </View>

      {sent ? <Banner tone="success" message={sent} /> : null}
      {serverError ? <Banner tone="danger" message={serverError} /> : null}

      <Button title={submitting ? "Submitting…" : "Submit"} icon="send" size="lg" block loading={submitting} onPress={submit} />
    </Card>
  );
}
