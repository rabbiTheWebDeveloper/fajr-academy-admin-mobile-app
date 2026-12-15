import React, { useState } from "react";

import { api, errorMessage } from "@/api/client";
import { Banner, Button, Card, Input, SectionHeader } from "@/ui";

import { looksLikeEmail, type EmailSendReply, type FormMessage } from "@/screens/comms/emails/types";

/** "SMTP Connection Test": sends the server's fixed test email to one address to prove the mail gateway works */
export function SmtpTestCard({ onSent }: { onSent: () => void }) {
  const [testEmail, setTestEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<FormMessage | null>(null);

  const send = async () => {
    setMessage(null);
    if (!testEmail.trim()) {
      setMessage({ type: "error", text: "Enter a test recipient address." });
      return;
    }
    if (!looksLikeEmail(testEmail)) {
      setMessage({ type: "error", text: "Please enter a valid email address." });
      return;
    }
    setSending(true);
    try {
      await api.post<EmailSendReply>("/api/admin/emails", { action: "test", customEmail: testEmail.trim() });
      setMessage({ type: "success", text: "Test email sent! Check your inbox (and spam folder)." });
      setTestEmail("");
      onSent();
    } catch (e) {
      setMessage({ type: "error", text: errorMessage(e, "Test failed.") });
      // A failed test is written to the log too
      onSent();
    } finally {
      setSending(false);
    }
  };

  return (
    <Card style={{ gap: 12 }}>
      <SectionHeader title="SMTP Connection Test" subtitle="Verify the email gateway is working" icon="activity" />
      <Input
        placeholder="Send test to: you@example.com"
        icon="mail"
        value={testEmail}
        onChangeText={setTestEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="send"
        onSubmitEditing={() => void send()}
      />
      <Button title={sending ? "Sending Test..." : "Send Test Email"} icon="activity" block loading={sending} onPress={() => void send()} />
      {message ? <Banner tone={message.type === "success" ? "success" : "danger"} message={message.text} onClose={() => setMessage(null)} /> : null}
    </Card>
  );
}
