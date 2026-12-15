import React, { memo, useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { copyText, successFeedback } from "@/lib/device";
import { formatNumber } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Avatar, Banner, Button, Card, EmptyState, ErrorState, Icon, Input, MIcon, Row, Screen, SearchBar, Segmented, Sheet, SkeletonList, T, toast } from "@/ui";

interface Tier {
  name: string;
  label: string;
  emoji: string;
  minGems: number;
  progressToNext: number;
}

/** GET /api/admin/teacher-gems → one row per active teacher */
interface GemsTeacher {
  _id: string;
  teacherId?: string;
  fullName: string;
  totalGems: number;
  monthlyGems: number;
  streak: number;
  tier: Tier;
}

interface Reply {
  success: boolean;
  teachers?: GemsTeacher[];
}

const GemsCard = memo(function GemsCard({ teacher, onAdjust }: { teacher: GemsTeacher; onAdjust: (t: GemsTeacher) => void }) {
  const { c } = useTheme();
  return (
    <Card onPress={() => onAdjust(teacher)} style={{ gap: 12 }}>
      <Row gap={12}>
        <Avatar name={teacher.fullName} size={42} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="bodyStrong" numberOfLines={1}>
            {teacher.fullName}
          </T>
          {teacher.teacherId ? (
            <T variant="caption" color="muted" onPress={() => void copyText(teacher.teacherId ?? "", "Teacher ID copied")}>
              ID: {teacher.teacherId}
            </T>
          ) : null}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.md, backgroundColor: c.violetSoft }}>
          <MIcon name="diamond-stone" size={16} color={c.violetText} />
          <T variant="bodyStrong" color="violet" weight="800">
            {formatNumber(teacher.totalGems)}
          </T>
        </View>
      </Row>
      <Row gap={8} wrap>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: c.surfaceAlt, borderWidth: 1, borderColor: c.border }}>
          <T variant="caption">{teacher.tier?.emoji}</T>
          <T variant="caption" weight="700">
            {teacher.tier?.label}
          </T>
        </View>
        <Row gap={4}>
          <Icon name="star" size={13} color={c.warning} />
          <T variant="caption" color="warning" weight="700">
            {teacher.streak} Days
          </T>
        </Row>
        <View style={{ flex: 1 }} />
        <T variant="caption" color="muted">
          This month{" "}
          <T variant="caption" weight="800">
            {formatNumber(teacher.monthlyGems)}
          </T>
        </T>
      </Row>
      <Button title="Adjust Gems" variant="outline" size="sm" icon="sliders" onPress={() => onAdjust(teacher)} />
    </Card>
  );
});

/** Teacher Gems Management (website /teachers/gems): every active teacher's gems, and manual award / deduct */
export default function TeacherGemsScreen() {
  const { c } = useTheme();
  // Adjust Gems is not gated: the website offers it on every row, and POST /api/admin/teacher-gems only needs a login
  const { data, loading, error, refreshing, refresh, reload, retry } = useFetch<Reply>("/api/admin/teacher-gems");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<GemsTeacher | null>(null);
  const [direction, setDirection] = useState<"add" | "deduct">("add");
  const [amountText, setAmountText] = useState("");
  const [note, setNote] = useState("Admin adjustment");
  const [submitting, setSubmitting] = useState(false);

  const teachers = useMemo(() => data?.teachers ?? [], [data]);
  const filtered = useMemo(() => {
    const s = search.toLowerCase();
    return teachers.filter((t) => t.fullName.toLowerCase().includes(s) || (t.teacherId ?? "").toLowerCase().includes(s));
  }, [teachers, search]);

  // The website takes one signed number; a phone's number pad has no minus key, so the sign is chosen apart
  const magnitude = Math.floor(Number(amountText) || 0);
  const amount = direction === "deduct" ? -magnitude : magnitude;

  const openAdjust = (teacher: GemsTeacher) => {
    setSelected(teacher);
    setDirection("add");
    setAmountText("");
    setNote("Admin adjustment");
  };

  const close = () => {
    if (!submitting) setSelected(null);
  };

  const submit = async () => {
    if (!selected || amount === 0) return;
    if (!note.trim()) {
      toast.error("Add a reason / note for this adjustment.");
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/api/admin/teacher-gems", { teacherId: selected._id, amount, note });
      toast.success(`Successfully ${amount > 0 ? "awarded" : "deducted"} ${Math.abs(amount)} gems.`);
      successFeedback();
      setSelected(null);
      void reload();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to update gems"));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !data) {
    return (
      <Screen>
        <SkeletonList count={6} lines={3} />
      </Screen>
    );
  }
  if (error && !data) {
    return (
      <Screen>
        <ErrorState title="Failed to load gems data" message={error} onRetry={retry} />
      </Screen>
    );
  }

  return (
    <>
      <Screen scroll={false} padded={false}>
        <FlatList
          data={filtered}
          keyExtractor={(item) => item._id}
          renderItem={({ item }) => <GemsCard teacher={item} onAdjust={openAdjust} />}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={10}
          windowSize={7}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
          ListHeaderComponent={
            <View style={{ gap: 12 }}>
              <T variant="small" color="muted">
                View teacher points and manually award or deduct gems · {teachers.length} active {teachers.length === 1 ? "teacher" : "teachers"}
              </T>
              <SearchBar value={search} onChangeText={setSearch} placeholder="Search by name or ID..." />
            </View>
          }
          ListEmptyComponent={
            <Card padding={0}>
              <EmptyState mIcon="diamond-stone" title="No teachers found." message={search ? "Try another name or teacher ID." : "There are no active teachers yet."} actionLabel={search ? "Clear search" : undefined} onAction={search ? () => setSearch("") : undefined} />
            </Card>
          }
        />
      </Screen>

      <Sheet
        visible={!!selected}
        onClose={close}
        title="Adjust Gems"
        footer={
          <Row gap={10}>
            <Button title="Cancel" variant="secondary" onPress={close} disabled={submitting} style={{ flex: 1 }} block />
            <Button title={submitting ? "Saving..." : "Confirm"} icon="check-circle" onPress={() => void submit()} loading={submitting} disabled={amount === 0} style={{ flex: 1 }} block />
          </Row>
        }
      >
        {selected ? (
          <Banner tone="violet" icon="info" title={selected.fullName} message={`Currently has ${formatNumber(selected.totalGems)} total gems.`} />
        ) : null}
        <Segmented
          value={direction}
          onChange={setDirection}
          options={[
            { value: "add", label: "Award (+)", icon: "plus-circle" },
            { value: "deduct", label: "Deduct (−)", icon: "minus-circle" },
          ]}
        />
        <Input
          label={direction === "add" ? "Gems to give" : "Gems to deduct"}
          required
          value={amountText}
          onChangeText={(v) => setAmountText(v.replace(/[^\d]/g, ""))}
          keyboardType="number-pad"
          placeholder="0"
          hint={amount === 0 ? "Example: 50 to give 50 gems, or choose Deduct and 20 to deduct 20 gems." : `${amount > 0 ? "+" : ""}${amount} gems will be ${amount > 0 ? "added" : "deducted"}.`}
          right={<MIcon name="diamond-stone" size={16} color={c.textFaint} />}
        />
        <Input label="Reason / Note" required value={note} onChangeText={setNote} placeholder="e.g. Excellent performance bonus" />
      </Sheet>
    </>
  );
}
