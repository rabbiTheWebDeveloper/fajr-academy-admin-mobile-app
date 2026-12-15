import React from "react";
import { FlatList, RefreshControl, View } from "react-native";
import Feather from "@expo/vector-icons/Feather";

import { formatDate } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { toneColors, type Tone } from "@/theme/palette";
import { Badge, Card, EmptyState, ErrorState, Icon, IconChip, Row, Screen, SectionHeader, SkeletonList, SkeletonTiles, T } from "@/ui";

interface FeedbackItem {
  _id: string;
  student?: { fullName?: string } | null;
  course?: { title?: string } | null;
  teacher?: { fullName?: string; email?: string } | null;
  rating: number;
  comments?: string;
  createdAt: string;
}

interface TeacherRank {
  id: string;
  name: string;
  reviewCount: number;
  avgRating: number;
}

interface CourseRank {
  id: string;
  title: string;
  reviewCount: number;
  avgRating: number;
}

interface FeedbackReply {
  success: boolean;
  feedbacks: FeedbackItem[];
  teacherLeaderboard: TeacherRank[];
  courseLeaderboard: CourseRank[];
}

/** The website's rank badges: gold, silver and bronze for the first three, "#n" after */
function RankBadge({ index }: { index: number }) {
  if (index === 0) return <Badge label="1st 🏆" tone="warning" />;
  if (index === 1) return <Badge label="2nd 🥈" tone="neutral" />;
  if (index === 2) return <Badge label="3rd 🥉" tone="warning" />;
  return <Badge label={`#${index + 1}`} tone="primary" />;
}

function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  const { c } = useTheme();
  return (
    <Row gap={2} accessibilityLabel={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Feather key={star} name="star" size={size} color={star <= rating ? c.warning : c.borderStrong} />
      ))}
    </Row>
  );
}

function Initial({ letter, tone, square }: { letter: string; tone: Tone; square?: boolean }) {
  const { c } = useTheme();
  const t = toneColors(c, tone);
  return (
    <View style={{ width: 40, height: 40, borderRadius: square ? 12 : 20, backgroundColor: t.bg, alignItems: "center", justifyContent: "center" }}>
      <T variant="bodyStrong" color={t.fg}>
        {letter}
      </T>
    </View>
  );
}

function RankRow({ index, title, reviews, rating, left }: { index: number; title: string; reviews: number; rating: number; left: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <Row gap={12} style={{ paddingVertical: 10 }}>
      {left}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T variant="bodyStrong" numberOfLines={1}>
          {title}
        </T>
        <T variant="small" color="muted">
          {reviews} reviews
        </T>
      </View>
      <View style={{ alignItems: "flex-end", gap: 4 }}>
        <RankBadge index={index} />
        <Row gap={4}>
          <Icon name="star" size={13} color={c.warning} />
          <T variant="bodyStrong">{rating.toFixed(1)}</T>
        </Row>
      </View>
    </Row>
  );
}

const FeedbackCard = React.memo(function FeedbackCard({ item }: { item: FeedbackItem }) {
  const { c } = useTheme();
  return (
    <Card padding={14}>
      <Row gap={10} align="flex-start">
        <Initial letter={item.student?.fullName?.charAt(0) || "U"} tone="neutral" />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="bodyStrong" numberOfLines={1}>
            {item.student?.fullName || "Unknown"}
          </T>
          {item.course?.title ? (
            <T variant="small" numberOfLines={1}>
              {item.course.title}
            </T>
          ) : null}
          {item.teacher?.fullName ? (
            <Row gap={4}>
              <Icon name="user" size={12} color={c.textFaint} />
              <T variant="small" color="muted" numberOfLines={1}>
                {item.teacher.fullName}
              </T>
            </Row>
          ) : null}
        </View>
        <T variant="caption" color="faint">
          {formatDate(item.createdAt)}
        </T>
      </Row>
      <View style={{ marginTop: 10, gap: 6 }}>
        <Stars rating={item.rating} />
        {item.comments ? (
          <T color="muted" numberOfLines={4}>
            {item.comments}
          </T>
        ) : (
          <T color="faint" style={{ fontStyle: "italic" }}>
            No comment provided
          </T>
        )}
      </View>
    </Card>
  );
});

/** Feedback & Leaderboard (the website's /feedback): top teachers and courses by student rating, then every feedback entry */
export default function FeedbackScreen() {
  const { c } = useTheme();
  const { data, loading, error, refreshing, refresh, retry } = useFetch<FeedbackReply>("/api/feedback");

  if (loading && !data) {
    return (
      <Screen>
        <SkeletonTiles count={2} />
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

  const teachers = data?.teacherLeaderboard ?? [];
  const courses = data?.courseLeaderboard ?? [];
  const feedbacks = data?.feedbacks ?? [];

  const header = (
    <View style={{ gap: 16, marginBottom: 12 }}>
      <T color="muted">Course and teacher performance based on student ratings.</T>

      <Card>
        <SectionHeader title="Top Teachers" icon="award" />
        {teachers.length === 0 ? (
          <EmptyState compact icon="award" title="No teacher feedback yet." />
        ) : (
          teachers.slice(0, 5).map((t, idx) => <RankRow key={t.id} index={idx} title={t.name} reviews={t.reviewCount} rating={t.avgRating} left={<Initial letter={t.name.charAt(0)} tone="primary" />} />)
        )}
      </Card>

      <Card>
        <SectionHeader title="Top Courses" icon="book-open" />
        {courses.length === 0 ? (
          <EmptyState compact icon="book-open" title="No course feedback yet." tone="success" />
        ) : (
          courses.slice(0, 5).map((course, idx) => <RankRow key={course.id} index={idx} title={course.title} reviews={course.reviewCount} rating={course.avgRating} left={<IconChip icon="book-open" tone="success" size={40} />} />)
        )}
      </Card>

      <SectionHeader title="Recent Student Feedback" subtitle={`${feedbacks.length} entries`} icon="message-square" action={<Badge label="Live" tone="success" icon="trending-up" />} />
    </View>
  );

  return (
    <Screen scroll={false} padded={false}>
      <FlatList
        data={feedbacks}
        keyExtractor={(f) => f._id}
        renderItem={({ item }) => <FeedbackCard item={item} />}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        ListHeaderComponent={header}
        ListEmptyComponent={<EmptyState icon="message-square" title="No feedback available yet." />}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        initialNumToRender={10}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
      />
    </Screen>
  );
}
