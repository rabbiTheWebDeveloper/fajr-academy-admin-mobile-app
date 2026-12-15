import React, { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";

import { copyText, openExternal } from "@/lib/device";
import { formatDate } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Banner, Button, ButtonRow, Card, GradientCard, Icon, IconChip, IconButton, Row, SectionHeader, Skeleton, T, type IconName } from "@/ui";

import { APK_URL, SERVER_ADDRESS, shareApkLink } from "@/screens/comms/sms/api";
import { GATEWAY_APK, STATUS_META, type SmsStatus } from "@/screens/comms/sms/types";

const ADB_COMMAND = "adb shell settings put global sms_outgoing_check_max_count 10000";

const STATUS_HELP: Record<SmsStatus, string> = {
  queued: "In the queue. It goes out as soon as a phone is online and has daily limit left.",
  sending: "A phone has picked it up and is sending it now.",
  sent: "The phone sent it from its SIM.",
  delivered: "The operator confirmed it reached the recipient. Some operators never report this, so those SMS stay at Sent.",
  failed: "Not sent: no SMS balance, a wrong number, no signal, or the phone stopped responding. Use Retry failed in History.",
  cancelled: "Stopped with Cancel waiting before a phone sent it.",
};

const FAQ: { q: string; a: string }[] = [
  { q: "The phone shows Offline", a: "Open the app and check the gateway is started; it shows a notification while it runs. Check the phone has internet. If it keeps going offline, turn battery optimisation off and allow Autostart for the app." },
  { q: "SMS stay in Waiting", a: "No phone is online, the phone is paused (press Resume on the Phones tab), or it has used its daily limit for today. Waiting SMS go out by themselves once a phone can send." },
  { q: "Many SMS failed", a: "Check the SIM has SMS balance and signal, and that nobody tapped Don't allow on Android's SMS-limit dialog. Then open History and press Retry failed on that campaign." },
  { q: "The pairing code expired", a: "Codes work for 10 minutes. On the Phones tab press New code on the phone's card and type the new code in the app." },
  { q: "The phone was lost or replaced", a: "Press Remove on its card so the old phone can no longer send, then add the new phone as a new one." },
  { q: "Android says “App not installed”", a: "An older copy of the app may be installed. Uninstall it and install again. Also check the phone has free storage." },
  { q: "The SMS cost more than expected", a: "Long messages are split into parts and each part costs one SMS. Bangla and emoji fit 70 characters per part instead of 160. The Send step shows the total parts before you confirm." },
];

/** Bold words inside a help sentence */
function B({ children }: { children: React.ReactNode }) {
  return <T variant="smallStrong">{children}</T>;
}

function NumberedStep({ index, title, children, soft }: { index: number; title: string; children: React.ReactNode; soft?: boolean }) {
  const { c } = useTheme();
  return (
    <Row align="flex-start" gap={12}>
      <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: soft ? c.violetSoft : c.primary, alignItems: "center", justifyContent: "center" }}>
        <T variant="caption" color={soft ? "violet" : "onDark"} weight="800">
          {index}
        </T>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="bodyStrong">{title}</T>
        {children}
      </View>
    </Row>
  );
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <Pressable
      onPress={() => setOpen((v) => !v)}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      style={{ borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: open ? c.surfaceAlt : "transparent", paddingHorizontal: 14, paddingVertical: 12, gap: 8 }}
    >
      <Row justify="space-between" gap={10}>
        <T variant="bodyStrong" style={{ flex: 1 }}>
          {q}
        </T>
        <Icon name={open ? "chevron-up" : "chevron-down"} size={16} color={c.textFaint} />
      </Row>
      {open ? (
        <T variant="small" color="muted">
          {a}
        </T>
      ) : null}
    </Pressable>
  );
}

type FileInfo = { size: number | null; updatedAt: string | null };

interface Props {
  canAddPhone: boolean;
  onAddPhone: () => void;
  onCompose: () => void;
}

/** "Guide": how to install, pair and keep the gateway phone running, how to send, what the statuses mean, troubleshooting */
export function GuideTab({ canAddPhone, onAddPhone, onCompose }: Props) {
  const { c } = useTheme();
  const [file, setFile] = useState<FileInfo | null>(null);
  const [fileError, setFileError] = useState("");

  // Ask the server about the app file (HEAD) so the card can show its size and date, or say it is missing
  const checkFile = useCallback(() => {
    let alive = true;
    setFile(null);
    setFileError("");
    fetch(APK_URL, { method: "HEAD" })
      .then((res) => {
        if (!res.ok) {
          throw new Error(res.status === 404 ? `The app file is not on the server. It must be uploaded to public${GATEWAY_APK.path}.` : `Could not check the app file (${res.status}).`);
        }
        const size = Number(res.headers.get("content-length"));
        if (alive) setFile({ size: size > 0 ? size : null, updatedAt: res.headers.get("last-modified") });
      })
      .catch((e: unknown) => {
        if (alive) setFileError(e instanceof Error && e.message && !/network request failed/i.test(e.message) ? e.message : "Could not reach the server to check the app file.");
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => checkFile(), [checkFile]);

  const fileMeta = file ? ["Android APK", file.size ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : "", file.updatedAt ? `updated ${formatDate(file.updatedAt)}` : ""].filter(Boolean).join(" · ") : "";

  const tips: { icon: IconName; title: string; body: React.ReactNode }[] = [
    { icon: "battery-charging", title: "Keep it on charge", body: "Leave the phone plugged in with Wi-Fi or mobile data on. The app keeps sending with the screen off and starts again after a restart." },
    { icon: "shield", title: "Let it run in the background", body: "Keep battery optimisation off for the app. On Xiaomi, Oppo, Vivo, Realme and Samsung also allow Autostart or set battery use to Unrestricted." },
    {
      icon: "activity",
      title: "Android's SMS limit",
      body: (
        <>
          After about 30 SMS in 30 minutes Android asks before sending more. When the “sending a large number of SMS messages” dialog appears, tick <B>Always allow</B>. If there is no such option, connect the phone to a
          computer by USB and run this once:
        </>
      ),
    },
    {
      icon: "clock",
      title: "Operator limits",
      body: (
        <>
          Operators may block a SIM that sends too fast. On the Phones tab, use <B>Limits</B> to keep 5 seconds or more between SMS and set a daily limit.
        </>
      ),
    },
  ];

  return (
    <View style={{ gap: 14 }}>
      {/* ── Download ── */}
      <Card style={{ gap: 12 }}>
        <Row gap={12}>
          <GradientCard gradient="blue" padding={0} style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}>
            <Icon name="smartphone" size={22} color="#ffffff" />
          </GradientCard>
          <View style={{ flex: 1, gap: 4 }}>
            <T variant="title">Fajr SMS Gateway app</T>
            {fileMeta ? (
              <T variant="small" color="muted">
                {fileMeta}
              </T>
            ) : !fileError ? (
              <Skeleton width={170} height={11} />
            ) : null}
          </View>
        </Row>
        <T variant="small" color="muted">
          Install this on the Android phone that will send the SMS. It is not on the Play Store, so download it from here.
        </T>
        {fileError ? (
          <Banner tone="danger" message={fileError}>
            <Button title="Retry" icon="refresh-cw" size="sm" variant="outline" onPress={checkFile} />
          </Banner>
        ) : (
          <ButtonRow>
            <Button title="Download APK" icon="download" onPress={() => void openExternal(APK_URL)} />
            <Button title="Copy link" icon="copy" variant="secondary" onPress={() => void copyText(APK_URL, "Link copied")} />
            <Button title="Share link" icon="share-2" variant="secondary" onPress={() => void shareApkLink()} />
          </ButtonRow>
        )}
        <T variant="caption" color="faint" selectable>
          {APK_URL}
        </T>
      </Card>

      {/* ── Setup ── */}
      <Card style={{ gap: 14 }}>
        <SectionHeader title="Set up a phone" icon="list" />
        <NumberedStep index={1} title="Pick a phone">
          <T variant="small" color="muted">
            An Android phone that can stay on charge, with a SIM that has an SMS package. A spare phone works well.
          </T>
        </NumberedStep>
        <NumberedStep index={2} title="Install the app">
          <T variant="small" color="muted">
            Open the download link on that phone: send it there with <B>Share link</B>, or type it in its browser. Open the downloaded file and tap <B>Install</B>. If Android asks, allow your browser to install unknown
            apps. If Play Protect warns, tap <B>More details → Install anyway</B>; it warns because the app is not from the Play Store and can send SMS.
          </T>
        </NumberedStep>
        <NumberedStep index={3} title="Add the phone here">
          <T variant="small" color="muted">
            On the Phones tab tap <B>Add phone</B> and give it a name, e.g. Office Samsung (GP). A 6-digit code appears. It works for 10 minutes.
          </T>
          <Button title={canAddPhone ? "Add phone" : "Open Phones"} icon={canAddPhone ? "plus" : "smartphone"} size="sm" onPress={onAddPhone} style={{ marginTop: 6 }} />
        </NumberedStep>
        <NumberedStep index={4} title="Pair the app">
          <T variant="small" color="muted">
            In the app, check the server address is{" "}
            <T variant="mono" selectable>
              {SERVER_ADDRESS}
            </T>
            , type the code and tap <B>Pair this phone</B>.
          </T>
        </NumberedStep>
        <NumberedStep index={5} title="Start the gateway">
          <T variant="small" color="muted">
            Tap <B>Start gateway</B> and allow every permission it asks for: SMS, phone and notifications.
          </T>
        </NumberedStep>
        <NumberedStep index={6} title="Finish the checklist">
          <T variant="small" color="muted">
            The app's home screen shows a checklist. Turn <B>Battery optimisation off</B>, otherwise Android may stop the app in the background.
          </T>
        </NumberedStep>
        <NumberedStep index={7} title="Send a test">
          <T variant="small" color="muted">
            Tap <B>Send a test SMS</B> in the app and send one to your own number. The phone now shows Online on the Phones tab and is ready.
          </T>
        </NumberedStep>
      </Card>

      {/* ── Keep it sending ── */}
      <Card style={{ gap: 14 }}>
        <SectionHeader title="Keep it sending" icon="battery-charging" />
        {tips.map((tip) => (
          <Row key={tip.title} align="flex-start" gap={12}>
            <IconChip icon={tip.icon} tone="neutral" size={34} />
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="bodyStrong">{tip.title}</T>
              <T variant="small" color="muted">
                {tip.body}
              </T>
              {tip.title === "Android's SMS limit" ? (
                <Row align="flex-start" gap={6} style={{ marginTop: 6, backgroundColor: c.navyDeep, borderRadius: radius.sm, paddingLeft: 10, paddingVertical: 4 }}>
                  <T variant="mono" color={c.gold} selectable style={{ flex: 1, paddingVertical: 6 }}>
                    {ADB_COMMAND}
                  </T>
                  <IconButton icon="copy" size={34} color={c.onDarkMuted} accessibilityLabel="Copy command" onPress={() => void copyText(ADB_COMMAND, "Command copied")} />
                </Row>
              ) : null}
            </View>
          </Row>
        ))}
      </Card>

      {/* ── Sending ── */}
      <Card style={{ gap: 14 }}>
        <SectionHeader title="Send SMS" icon="message-square" />
        <NumberedStep index={1} title="Choose who gets it" soft>
          <T variant="small" color="muted">
            Tick teachers from the list, or type numbers yourself, one per line. Add a name after a number to use {"{name}"} for it.
          </T>
        </NumberedStep>
        <NumberedStep index={2} title="Write the message" soft>
          <T variant="small" color="muted">
            Type it or start from a template. {"{name}"} is replaced with each person's name. English fits 160 characters per SMS part, Bangla and emoji fit 70.
          </T>
        </NumberedStep>
        <NumberedStep index={3} title="Send" soft>
          <T variant="small" color="muted">
            Pick a phone or leave Any available phone, check the SMS parts and confirm. Follow progress in History.
          </T>
        </NumberedStep>
        <View style={{ backgroundColor: c.surfaceAlt, borderRadius: radius.md, padding: 12 }}>
          <T variant="small" color="muted">
            You can send even when no phone is online. The SMS wait in the queue and go out as soon as a phone connects.
          </T>
        </View>
        <Button title="Write an SMS" icon="send" onPress={onCompose} />
      </Card>

      {/* ── Statuses ── */}
      <Card style={{ gap: 12 }}>
        <SectionHeader title="What the statuses mean" icon="book-open" />
        {(Object.keys(STATUS_HELP) as SmsStatus[]).map((status) => (
          <Row key={status} align="flex-start" gap={12}>
            <View style={{ width: 84 }}>
              <Badge label={STATUS_META[status].label} tone={STATUS_META[status].tone} solid={STATUS_META[status].solid} />
            </View>
            <T variant="small" color="muted" style={{ flex: 1 }}>
              {STATUS_HELP[status]}
            </T>
          </Row>
        ))}
      </Card>

      {/* ── Troubleshooting ── */}
      <Card style={{ gap: 10 }}>
        <SectionHeader title="Troubleshooting" icon="help-circle" />
        {FAQ.map((item) => (
          <FaqItem key={item.q} q={item.q} a={item.a} />
        ))}
      </Card>
    </View>
  );
}
