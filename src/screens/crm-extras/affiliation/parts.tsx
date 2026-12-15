import React, { useState } from "react";
import { ActivityIndicator, FlatList, Image, Pressable, Share, View } from "react-native";

import { absoluteUrl } from "@/api/client";
import { callPhone, copyText } from "@/lib/device";
import { formatDate, titleCase } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Avatar, Badge, Button, Card, EmptyState, Icon, IconButton, Row, Sheet, T, toast } from "@/ui";

import { qrImageUrl, shareMessage, taka, type AffiliateUser, type AffiliatedStudent } from "@/screens/crm-extras/affiliation/types";

/** Opens the phone's share sheet with the website's invitation text */
export async function shareLink(link: string): Promise<void> {
  try {
    await Share.share({ message: shareMessage(link) });
  } catch {
    toast.error("Could not open the share sheet.");
  }
}

function photo(uri?: string): string | undefined {
  if (!uri) return undefined;
  return uri.startsWith("/") ? absoluteUrl(uri) : uri;
}

/** The link in a mono box with a copy button, as on the website's directory rows */
export function LinkBox({ link, onCopy }: { link: string; onCopy: () => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceAlt, paddingLeft: 10 }}>
      <T variant="mono" color="muted" numberOfLines={1} style={{ flex: 1, fontSize: 11.5 }}>
        {link}
      </T>
      <IconButton icon="copy" accessibilityLabel="Copy link" onPress={onCopy} />
    </View>
  );
}

/** One CRM in-charge (or campaign tag): who, their link, registrations, status split and revenue */
export const AffiliateCard = React.memo(function AffiliateCard({ aff, onMenu, onStudents }: { aff: AffiliateUser; onMenu: (a: AffiliateUser) => void; onStudents: (a: AffiliateUser) => void }) {
  return (
    <Card padding={14} onPress={() => onMenu(aff)}>
      <Row gap={12} align="flex-start">
        <Avatar uri={photo(aff.avatar)} name={aff.fullName} size={42} />
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <T variant="bodyStrong" numberOfLines={1}>
            {aff.fullName}
          </T>
          <Row gap={6} wrap>
            <Badge label={titleCase(aff.role)} tone="neutral" />
            {aff.phone ? (
              <T variant="mono" color="muted" style={{ fontSize: 11.5 }}>
                {aff.phone}
              </T>
            ) : null}
          </Row>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <T variant="caption" color="faint">
            Revenue
          </T>
          <T variant="bodyStrong" color={aff.totalRevenue > 0 ? "success" : "faint"}>
            {aff.totalRevenue > 0 ? taka(aff.totalRevenue) : "৳0"}
          </T>
        </View>
      </Row>
      <View style={{ marginTop: 10 }}>
        <LinkBox link={aff.affiliateLink} onCopy={() => void copyText(aff.affiliateLink, "Link copied")} />
      </View>
      <Row gap={6} wrap style={{ marginTop: 10 }}>
        <Pressable onPress={() => onStudents(aff)} accessibilityRole="button" accessibilityLabel="View students" hitSlop={6}>
          <Badge label={`${aff.totalStudents} ${aff.totalStudents === 1 ? "Student" : "Students"}`} tone="primary" icon="users" />
        </Pressable>
        {aff.totalStudents > 0 ? (
          <>
            <Badge label={`${aff.activeStudents} Active`} tone="success" />
            <Badge label={`${aff.inactiveStudents} Inactive`} tone="warning" />
          </>
        ) : null}
      </Row>
    </Card>
  );
});

const StudentRow = React.memo(function StudentRow({ student }: { student: AffiliatedStudent }) {
  const { c } = useTheme();
  return (
    <Card padding={12}>
      <Row align="flex-start" gap={10}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T variant="mono" color="gold" selectable>
            {student.studentId}
          </T>
          <T variant="bodyStrong" numberOfLines={1}>
            {student.fullName}
          </T>
          <T variant="small" numberOfLines={1}>
            {student.courseTitle}
          </T>
        </View>
        <Badge label={titleCase(student.status)} tone={student.status === "active" ? "success" : "warning"} />
      </Row>
      <Row gap={6} style={{ marginTop: 8 }}>
        <Icon name="phone" size={12} color={c.textFaint} />
        <T variant="small" color="muted" style={{ flex: 1 }} numberOfLines={1}>
          {student.phone || "—"}
        </T>
        {student.phone ? <IconButton icon="phone-call" size={30} accessibilityLabel={`Call ${student.fullName}`} onPress={() => void callPhone(student.phone)} /> : null}
      </Row>
      {student.email ? (
        <T variant="caption" color="faint" numberOfLines={1}>
          {student.email}
        </T>
      ) : null}
      <Row justify="space-between" style={{ marginTop: 8 }}>
        <T variant="caption" color="faint">
          Registered {student.registeredAt ? formatDate(student.registeredAt) : "—"}
        </T>
        <View style={{ alignItems: "flex-end" }}>
          <T variant="smallStrong">৳{student.monthlyFee} / mo</T>
          <T variant="caption" color="success">
            Paid: {taka(student.totalPaid)}
          </T>
        </View>
      </Row>
    </Card>
  );
});

/** The website's "Affiliated Students for …" modal */
export function AffiliateStudentsSheet({ aff, onClose }: { aff: AffiliateUser | null; onClose: () => void }) {
  return (
    <Sheet
      visible={!!aff}
      onClose={onClose}
      title={aff ? `Affiliated Students for ${aff.fullName}` : ""}
      subtitle={aff ? `Total: ${aff.students.length} registered students through this link` : undefined}
      scroll={false}
      full
      footer={<Button title="Close" variant="secondary" block onPress={onClose} />}
    >
      <FlatList
        data={aff?.students ?? []}
        keyExtractor={(s) => s._id}
        renderItem={({ item }) => <StudentRow student={item} />}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        contentContainerStyle={{ padding: 16 }}
        ListEmptyComponent={<EmptyState compact icon="users" title="No students have registered using this CRM link yet." />}
      />
    </Sheet>
  );
}

/** The website's QR modal: the link drawn by the same public QR image service the website uses */
export function QrSheet({ data, onClose }: { data: { name: string; url: string } | null; onClose: () => void }) {
  const { c } = useTheme();
  const [state, setState] = useState<"loading" | "ok" | "failed">("loading");

  return (
    <Sheet
      visible={!!data}
      onClose={onClose}
      title="Affiliation QR Code"
      footer={
        data ? (
          <Row>
            <Button title="Copy Link" icon="copy" variant="gold" style={{ flex: 1 }} block onPress={() => void copyText(data.url, "Link copied")} />
            <Button title="Share" icon="share-2" variant="secondary" style={{ flex: 1 }} block onPress={() => void shareLink(data.url)} />
          </Row>
        ) : undefined
      }
    >
      {data ? (
        <>
          <T color="muted" center>
            Scan to register under <T variant="bodyStrong">{data.name}</T>
          </T>
          <View style={{ alignSelf: "center", padding: 16, borderRadius: radius.lg, backgroundColor: "#ffffff", borderWidth: 1, borderColor: c.border }}>
            <View style={{ width: 200, height: 200, alignItems: "center", justifyContent: "center" }}>
              <Image source={{ uri: qrImageUrl(data.url) }} style={{ width: 200, height: 200 }} onLoad={() => setState("ok")} onError={() => setState("failed")} accessibilityLabel="Affiliate QR Code" />
              {state === "loading" ? <ActivityIndicator color={c.primary} style={{ position: "absolute" }} /> : null}
              {state === "failed" ? (
                <View style={{ position: "absolute", alignItems: "center", gap: 6, padding: 12 }}>
                  <Icon name="wifi-off" size={22} color={c.danger} />
                  <T variant="small" center color={c.danger}>
                    Could not load the QR code. Check the internet connection.
                  </T>
                </View>
              ) : null}
            </View>
          </View>
          <Card tone="neutral" padding={10}>
            <T variant="mono" color="muted" selectable style={{ fontSize: 11.5 }}>
              {data.url}
            </T>
          </Card>
        </>
      ) : null}
    </Sheet>
  );
}
