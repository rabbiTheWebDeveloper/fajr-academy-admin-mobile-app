import React, { useCallback, useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { useAuth } from "@/auth/AuthContext";
import { callPhone, copyText, openExternal } from "@/lib/device";
import { useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { ActionMenu, Badge, Button, Card, EmptyState, ErrorState, FilterRow, GradientCard, Icon, Input, Row, Screen, SearchBar, SectionHeader, Select, SkeletonList, SkeletonTiles, StatTile, T, TileGrid } from "@/ui";

import { AffiliateCard, AffiliateStudentsSheet, QrSheet, shareLink } from "@/screens/crm-extras/affiliation/parts";
import { CONVERSION_FILTERS, ROLE_FILTERS, customLink, filterAffiliates, shareMessage, taka, type AffiliateUser, type AffiliationReply } from "@/screens/crm-extras/affiliation/types";

/** CRM Affiliation & Referral Links (the website's /affiliation): super admins only */
export default function AffiliationScreen() {
  const { c } = useTheme();
  const { user } = useAuth();
  // GET /api/admin/affiliation answers role "super-admin" only (403 for everyone else, admins
  // with "*" included), so the screen follows the server's role list rather than the website
  // page's looser role-or-"*" check.
  const isSuperAdmin = user?.role === "super-admin";

  const { data, loading, error, refreshing, refresh, retry } = useFetch<AffiliationReply>("/api/admin/affiliation", undefined, { enabled: isSuperAdmin });

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [conversion, setConversion] = useState("all");
  const [customTag, setCustomTag] = useState("");
  const [menuFor, setMenuFor] = useState<AffiliateUser | null>(null);
  const [studentsFor, setStudentsFor] = useState<AffiliateUser | null>(null);
  const [qr, setQr] = useState<{ name: string; url: string } | null>(null);
  const [qrSeq, setQrSeq] = useState(0);

  const affiliates = useMemo(() => data?.affiliates ?? [], [data]);
  const filtered = useMemo(() => filterAffiliates(affiliates, search, roleFilter, conversion), [affiliates, search, roleFilter, conversion]);
  const stats = data?.stats;

  const onMenu = useCallback((a: AffiliateUser) => setMenuFor(a), []);
  const onStudents = useCallback((a: AffiliateUser) => setStudentsFor(a), []);

  if (!isSuperAdmin) {
    return (
      <Screen>
        <EmptyState
          icon="shield"
          tone="danger"
          title="Super Admin Access Only"
          message="The CRM Affiliation and Referral Links management section is strictly restricted to Super Administrators. Please contact your system administrator if you require access."
        />
      </Screen>
    );
  }
  if (loading && !data) {
    return (
      <Screen>
        <SkeletonTiles />
        <SkeletonList />
      </Screen>
    );
  }
  if (error && !data) {
    return (
      <Screen>
        <ErrorState message={error} onRetry={retry} />
      </Screen>
    );
  }

  const header = (
    <View style={{ gap: 16, marginBottom: 12 }}>
      <View style={{ gap: 6 }}>
        <Badge label="Super Admin Portal" tone="warning" icon="star" />
        <T color="muted">Generate and track dedicated student registration links with automated CRM in-charge tagging.</T>
      </View>

      {stats ? (
        <>
          <TileGrid>
            <StatTile label="Affiliated Registrations" value={stats.totalAffiliatedStudents} sub={`${stats.totalActiveAffiliated} Active • ${stats.totalInactiveAffiliated} Inactive`} icon="users" gradient="blue" />
            <StatTile label="Active CRM In-Charges" value={`${stats.activeAffiliatesCount} / ${stats.totalAffiliatesCount} Total`} sub="Team members with ≥ 1 registration" icon="trending-up" gradient="violet" />
          </TileGrid>
          <StatTile label="Affiliate Revenue" value={taka(stats.totalRevenue)} sub="Completed student payments" icon="dollar-sign" gradient="emerald" />
          <Card tone="warning">
            <Row justify="space-between">
              <T variant="label" color="warning">
                Affiliation URL Structure
              </T>
              <Icon name="link-2" size={15} color={c.warningText} />
            </Row>
            <T variant="mono" selectable style={{ marginTop: 8 }}>
              https://app.fajracademy.io/student-registration?crm=<T variant="mono" weight="800">ID</T>
            </T>
            <T variant="caption" color="muted" style={{ marginTop: 6 }}>
              Pass CRM user ID or campaign tag to auto-link student accounts.
            </T>
          </Card>
        </>
      ) : null}

      <GradientCard gradient="navyDeep" padding={16} style={{ gap: 12 }}>
        <Row gap={8}>
          <Icon name="star" size={17} color={c.gold} />
          <T variant="title" color="onDark" style={{ flex: 1 }}>
            Generate Custom Campaign / Partner Link
          </T>
        </Row>
        <T variant="small" color="onDarkMuted">
          Create tracking links for social media ads, partner agencies, or promotional campaigns. When a student registers using this custom tag, it is automatically assigned as their CRM In-Charge.
        </T>
        <Input
          value={customTag}
          onChangeText={setCustomTag}
          placeholder="e.g. facebook-ad-2026 or partner-agency-01"
          autoCapitalize="none"
          autoCorrect={false}
          icon="hash"
          right={
            <T variant="mono" color="faint">
              ?crm=
            </T>
          }
        />
        <Row>
          <Button title="Copy Custom Link" icon="copy" variant="gold" style={{ flex: 1 }} block disabled={!customTag.trim()} onPress={() => void copyText(customLink(customTag), "Link copied")} />
          <Button title="Share" icon="share-2" variant="secondary" disabled={!customTag.trim()} onPress={() => void shareLink(customLink(customTag))} />
        </Row>
      </GradientCard>

      <SectionHeader title={`CRM In-Charges & Affiliation Directory (${filtered.length})`} subtitle="Personal registration links for each admin, staff member, and campaign." />
      <SearchBar value={search} onChangeText={setSearch} placeholder="Search CRM name, email, role..." />
      <FilterRow>
        <Select compact value={roleFilter} options={ROLE_FILTERS} onChange={setRoleFilter} title="Role" containerStyle={{ minWidth: 150 }} />
        <Select compact value={conversion} options={CONVERSION_FILTERS} onChange={setConversion} title="Conversion state" containerStyle={{ minWidth: 190 }} />
      </FilterRow>
    </View>
  );

  const menuPhone = menuFor?.phone && menuFor.phone !== "N/A" ? menuFor.phone : "";

  return (
    <>
      <Screen scroll={false} padded={false}>
        <FlatList
          data={filtered}
          keyExtractor={(a) => a._id}
          renderItem={({ item }) => <AffiliateCard aff={item} onMenu={onMenu} onStudents={onStudents} />}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          ListHeaderComponent={header}
          ListEmptyComponent={<EmptyState icon="link-2" title="No CRM affiliates found matching your filters." />}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={8}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
        />
      </Screen>

      <ActionMenu
        visible={!!menuFor}
        onClose={() => setMenuFor(null)}
        title={menuFor?.fullName}
        subtitle={menuFor?.affiliateLink}
        actions={[
          { key: "copy", label: "Copy link", icon: "copy", onPress: () => menuFor && void copyText(menuFor.affiliateLink, "Link copied") },
          { key: "wa", label: "Share via WhatsApp", icon: "message-circle", onPress: () => menuFor && void openExternal(`https://wa.me/?text=${encodeURIComponent(shareMessage(menuFor.affiliateLink))}`) },
          { key: "share", label: "Share…", icon: "share-2", description: "Send the link with any app on this phone", onPress: () => menuFor && void shareLink(menuFor.affiliateLink) },
          {
            key: "qr",
            label: "Show QR Code",
            icon: "maximize",
            onPress: () => {
              if (!menuFor) return;
              setQr({ name: menuFor.fullName, url: menuFor.affiliateLink });
              setQrSeq((n) => n + 1);
            },
          },
          { key: "open", label: "Open registration page", icon: "external-link", onPress: () => menuFor && void openExternal(menuFor.affiliateLink) },
          { key: "students", label: "Details", icon: "eye", description: `${menuFor?.totalStudents ?? 0} registered students`, onPress: () => setStudentsFor(menuFor) },
          { key: "call", label: "Call", icon: "phone", hidden: !menuPhone, onPress: () => void callPhone(menuPhone) },
        ]}
      />

      <AffiliateStudentsSheet aff={studentsFor} onClose={() => setStudentsFor(null)} />
      <QrSheet key={`qr-${qrSeq}`} data={qr} onClose={() => setQr(null)} />
    </>
  );
}
