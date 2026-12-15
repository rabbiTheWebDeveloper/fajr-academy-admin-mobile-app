import React, { useCallback, useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { usePermissions } from "@/auth/PermissionContext";
import { useFetch } from "@/lib/hooks";
import { AttemptDetailSheet } from "@/screens/academics/tot/AttemptDetailSheet";
import { exportAttemptsCsv, exportAttemptsPdf, exportQuestionsPdf } from "@/screens/academics/tot/exports";
import { AttemptCard, QuestionCard } from "@/screens/academics/tot/parts";
import { TOT_PATH, bnDateTime, toBanglaDigits, type AttemptItem, type PartFilter, type QuestionItem, type QuizSettings, type StatusFilter, type TotReply } from "@/screens/academics/tot/types";
import { useTheme } from "@/theme/ThemeContext";
import {
  Badge,
  Banner,
  Button,
  ButtonRow,
  Chip,
  EmptyState,
  ErrorState,
  FilterRow,
  Row,
  Screen,
  SearchBar,
  Segmented,
  SkeletonList,
  SkeletonTiles,
  StatTile,
  T,
  TileGrid,
  confirmAsync,
  toast,
} from "@/ui";

type Tab = "participants" | "questions";

const PART_LABELS: Record<PartFilter, string> = { all: "সব", "1": "পর্ব ১", "2": "পর্ব ২", "3": "পর্ব ৩" };
const STATUS_LABELS: Record<StatusFilter, string> = { all: "সব", submitted: "জমা সম্পন্ন", "in-progress": "চলমান" };

function Gap() {
  return <View style={{ height: 12 }} />;
}

/**
 * TOT Quiz Management (the website's /tot-mangment): the final-round candidates and merit list, the question bank
 * with its answer key, and publishing or hiding the results.
 */
export default function TotManagementScreen() {
  const { c } = useTheme();
  const { can } = usePermissions();
  // Read opens this page; publishing or hiding needs Update (the server checks again)
  const canPublish = can("tot-management", "update");

  const [tab, setTab] = useState<Tab>("participants");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [part, setPart] = useState<PartFilter>("all");
  const [questionSearch, setQuestionSearch] = useState("");

  const [selected, setSelected] = useState<AttemptItem | null>(null);
  const [toggling, setToggling] = useState(false);
  const [exporting, setExporting] = useState<"" | "csv" | "pdf">("");

  const { data, loading, error, refreshing, refresh, retry, setData } = useFetch<TotReply>(TOT_PATH);

  const stats = data?.stats ?? null;
  const settings: QuizSettings = data?.settings ?? { isResultPublished: false };
  const attempts = useMemo(() => data?.attempts ?? [], [data]);
  const questions = useMemo(() => data?.questions ?? [], [data]);

  const filteredAttempts = useMemo(() => {
    const query = search.toLowerCase();
    return attempts.filter((att) => {
      const matchSearch = att.name.toLowerCase().includes(query) || att.whatsapp.includes(search);
      if (!matchSearch) return false;
      return statusFilter === "all" || att.status === statusFilter;
    });
  }, [attempts, search, statusFilter]);

  const filteredQuestions = useMemo(() => {
    const query = questionSearch.trim().toLowerCase();
    return questions.filter((q) => {
      if (part !== "all" && q.part !== Number(part)) return false;
      if (query) return q.q.toLowerCase().includes(query) || q.options.some((o) => o.toLowerCase().includes(query));
      return true;
    });
  }, [questions, part, questionSearch]);

  const openAttempt = useCallback((attempt: AttemptItem) => setSelected(attempt), []);

  const togglePublish = async () => {
    if (!canPublish) return;
    const publishing = !settings.isResultPublished;
    const ok = await confirmAsync({
      title: publishing ? "ফলাফল কি পাবলিকলি প্রকাশ করতে চান?" : "ফলাফল কি গোপন করতে চান?",
      message: publishing
        ? "ফলাফল প্রকাশ করলে সমস্ত অংশগ্রহণকারী তাদের WhatsApp নম্বর দিয়ে প্রবেশ করে তাদের অর্জিত স্কোর, শতকরা হার ও ফলাফল দেখতে পারবে।"
        : "ফলাফল প্রত্যাহার করলে পরীক্ষার্থীরা তাদের স্কোর দেখতে পারবে না; পরিবর্তে 'ফলাফল সন্ধ্যা ৬:০০ টায় প্রকাশিত হবে' বার্তাটি দেখতে পাবে।",
      confirmText: publishing ? "হ্যাঁ, প্রকাশ করুন" : "হ্যাঁ, গোপন করুন",
      cancelText: "বাতিল করুন",
      destructive: !publishing,
    });
    if (!ok) return;
    setToggling(true);
    try {
      const reply = await api.post<{ success: boolean; settings: QuizSettings }>(TOT_PATH, { action: "toggle-publish", isPublished: publishing });
      setData((prev) => (prev ? { ...prev, settings: reply.settings } : prev));
      toast.success(publishing ? "ফলাফল সফলভাবে প্রকাশ করা হয়েছে! অংশগ্রহণকারীরা এখন তাদের ফলাফল দেখতে পারবে।" : "ফলাফল অপ্রকাশিত করা হয়েছে।");
    } catch (e) {
      toast.error(errorMessage(e, "সার্ভারে ত্রুটি হয়েছে।"));
    } finally {
      setToggling(false);
    }
  };

  const exportCsv = async () => {
    if (!attempts.length) {
      toast.info("ডাউনলোড করার মতো কোনো তথ্য নেই।");
      return;
    }
    setExporting("csv");
    try {
      await exportAttemptsCsv(attempts);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setExporting("");
    }
  };

  const exportPdf = async () => {
    setExporting("pdf");
    try {
      if (tab === "participants") {
        const notes = [statusFilter !== "all" ? STATUS_LABELS[statusFilter] : "", search ? `খোঁজ: "${search}"` : ""].filter(Boolean);
        await exportAttemptsPdf(filteredAttempts, stats, notes.join(" · "));
      } else {
        const notes = [part !== "all" ? PART_LABELS[part] : "", questionSearch ? `খোঁজ: "${questionSearch}"` : ""].filter(Boolean);
        await exportQuestionsPdf(filteredQuestions, stats, notes.join(" · "));
      }
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setExporting("");
    }
  };

  if (loading && !data) {
    return (
      <Screen>
        <SkeletonTiles count={6} />
        <SkeletonList count={4} />
      </Screen>
    );
  }
  if (error && !data) {
    return (
      <Screen>
        <ErrorState title="ডাটা লোড করতে সমস্যা হয়েছে।" message={error} onRetry={retry} />
      </Screen>
    );
  }

  const published = settings.isResultPublished;

  const header = (
    <View style={{ gap: 14, marginBottom: 12 }}>
      <View style={{ gap: 6 }}>
        <Badge label="Fajr Academy • TOT Final Round" icon="award" tone="warning" />
        <T variant="h2">কুরআন ও তাজবিদ মূল্যায়ন ব্যবস্থাপনা</T>
        <T variant="small" color="muted">
          শিক্ষকদের মৌলিক কুরআনিক জ্ঞান ও তাজবিদ বিষয়ক ৬০টি সৃজনশীল MCQ পরীক্ষার ফলাফল, মেধা তালিকা ও ব্যবস্থাপনা।
        </T>
      </View>

      <ButtonRow>
        <Button title="Excel (CSV)" icon="file" variant="secondary" size="sm" loading={exporting === "csv"} disabled={!!exporting} onPress={() => void exportCsv()} />
        <Button title="PDF রিপোর্ট" icon="printer" variant="secondary" size="sm" loading={exporting === "pdf"} disabled={!!exporting} onPress={() => void exportPdf()} />
        {canPublish ? (
          <Button
            title={published ? "ফলাফল প্রকাশিত (Live)" : "ফলাফল প্রকাশ করুন"}
            icon={published ? "unlock" : "share-2"}
            variant={published ? "gold" : "success"}
            size="sm"
            loading={toggling}
            onPress={() => void togglePublish()}
          />
        ) : null}
      </ButtonRow>

      {stats ? (
        <TileGrid>
          <StatTile label="মোট পরীক্ষার্থী" value={toBanglaDigits(stats.totalCandidates)} sub="নিবন্ধিত সংখ্যা" icon="users" gradient="blue" />
          <StatTile label="খাতা জমা সম্পন্ন" value={toBanglaDigits(stats.submittedCount)} sub="মূল্যায়ন প্রস্তুত" icon="check-circle" gradient="emerald" />
          <StatTile label="পরীক্ষা চলমান" value={toBanglaDigits(stats.inProgressCount)} sub="এখনও জমা দেয়নি" icon="clock" gradient="amber" />
          <StatTile label="সর্বোচ্চ স্কোর" value={`${toBanglaDigits(stats.highestScore)} / ${toBanglaDigits(stats.totalQuestions)}`} sub="টপ পারফর্মার" mIcon="trophy" gradient="gold" />
          <StatTile label="গড় শতকরা" value={`${toBanglaDigits(stats.averagePercentage)}%`} sub={`গড় নম্বর: ${toBanglaDigits(stats.averageScore)}`} icon="award" gradient="violet" />
          <StatTile label="পাস হার (৫০%+)" value={`${toBanglaDigits(stats.passPercentage)}%`} sub={`${toBanglaDigits(stats.passCount)} জন উত্তীর্ণ`} icon="radio" gradient="sky" />
        </TileGrid>
      ) : null}

      <Banner
        tone={published ? "success" : "warning"}
        icon={published ? "unlock" : "lock"}
        title={published ? "ফলাফল বর্তমানে পাবলিকলি উন্মুক্ত রয়েছে" : "ফলাফল বর্তমানে গোপন রয়েছে (পরীক্ষার্থীদের কাছে দেখাচ্ছে: সন্ধ্যা ৬:০০ টায় প্রকাশিত হবে)"}
        message={
          published && settings.publishedAt
            ? `প্রকাশের সময়: ${bnDateTime(settings.publishedAt)} (${settings.publishedBy || "Admin"})`
            : canPublish
              ? "অংশগ্রহণকারীরা এখন পরীক্ষা শেষ করলে শুধু প্রাপ্তি স্বীকার দেখতে পাচ্ছে। আপনি 'ফলাফল প্রকাশ করুন' বাটনে চাপ দিলে তারা নিজ নিজ স্কোর দেখতে পাবে।"
              : "অংশগ্রহণকারীরা এখন পরীক্ষা শেষ করলে শুধু প্রাপ্তি স্বীকার দেখতে পাচ্ছে। অনুমতিপ্রাপ্ত কেউ ফলাফল প্রকাশ করলে তারা নিজ নিজ স্কোর দেখতে পাবে।"
        }
      >
        {canPublish ? (
          <Button title={published ? "ফলাফল প্রত্যাহার করুন" : "এখনই প্রকাশ করুন"} variant={published ? "outline" : "success"} size="sm" loading={toggling} onPress={() => void togglePublish()} />
        ) : null}
      </Banner>

      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: "participants", label: `মেধা তালিকা (${toBanglaDigits(attempts.length)})`, icon: "award" },
          { value: "questions", label: `প্রশ্নব্যাংক (${toBanglaDigits(questions.length)})`, icon: "book-open" },
        ]}
      />

      {tab === "participants" ? (
        <>
          <SearchBar value={search} onChangeText={setSearch} placeholder="নাম বা WhatsApp নম্বর দিয়ে খুঁজুন..." />
          <Segmented<StatusFilter>
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: "all", label: `সব (${toBanglaDigits(attempts.length)})` },
              { value: "submitted", label: `জমা সম্পন্ন (${toBanglaDigits(stats?.submittedCount || 0)})` },
              { value: "in-progress", label: `চলমান (${toBanglaDigits(stats?.inProgressCount || 0)})` },
            ]}
          />
        </>
      ) : (
        <>
          <SearchBar value={questionSearch} onChangeText={setQuestionSearch} placeholder="প্রশ্ন বা বিকল্প লিখে খুঁজুন..." />
          <Row gap={8}>
            <T variant="small" color="muted">
              পর্ব ফিল্টার:
            </T>
            <FilterRow style={{ flex: 1, marginHorizontal: 0 }}>
              {(Object.keys(PART_LABELS) as PartFilter[]).map((key) => (
                <Chip key={key} label={key === "all" ? `${PART_LABELS.all} (${toBanglaDigits(questions.length)})` : PART_LABELS[key]} selected={part === key} onPress={() => setPart(key)} />
              ))}
            </FilterRow>
          </Row>
        </>
      )}
    </View>
  );

  const refreshControl = <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />;

  return (
    <>
      <Screen scroll={false} padded={false}>
        {tab === "participants" ? (
          <FlatList<AttemptItem>
            key="participants"
            data={filteredAttempts}
            keyExtractor={(item) => item._id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
            ItemSeparatorComponent={Gap}
            ListHeaderComponent={header}
            refreshControl={refreshControl}
            initialNumToRender={10}
            renderItem={({ item }) => <AttemptCard attempt={item} onOpen={openAttempt} />}
            ListEmptyComponent={<EmptyState icon="users" title="কোনো পরীক্ষার্থী পাওয়া যায়নি।" message={search || statusFilter !== "all" ? "খোঁজ বা ফিল্টার বদলে দেখুন।" : undefined} />}
          />
        ) : (
          <FlatList<QuestionItem>
            key="questions"
            data={filteredQuestions}
            keyExtractor={(item) => String(item.id)}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
            ItemSeparatorComponent={Gap}
            ListHeaderComponent={header}
            refreshControl={refreshControl}
            initialNumToRender={6}
            renderItem={({ item, index }) => <QuestionCard question={item} index={index} />}
            ListEmptyComponent={<EmptyState icon="help-circle" title="কোনো প্রশ্ন পাওয়া যায়নি।" message={questionSearch || part !== "all" ? "খোঁজ বা পর্ব ফিল্টার বদলে দেখুন।" : undefined} />}
          />
        )}
      </Screen>

      <AttemptDetailSheet attempt={selected} questions={questions} onClose={() => setSelected(null)} />
    </>
  );
}
