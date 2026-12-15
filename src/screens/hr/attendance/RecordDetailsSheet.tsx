// Everything known about one day's record (the website's record-details.tsx side panel).
import React from "react";
import { View } from "react-native";

import { openExternal } from "@/lib/device";
import { Avatar, Banner, Row, Sheet, T } from "@/ui";
import { dayLabel, dhakaClock, dhakaDate, longDay, type AttendanceEvent, type AttendanceRow } from "@/screens/hr/lib/attendance-config";
import { hoursOf } from "@/screens/hr/attendance/DailyCard";
import { DetailRow, DetailSection, HrBadge, RoleBadge, SOURCE_LABELS, StateBadge } from "@/screens/hr/parts";

/** "October 29, 2026, 04:15 PM" in Dhaka time, or a dash when HR left no time. */
function whenText(iso: string | null): string {
  const time = iso ? new Date(iso) : null;
  return time && !Number.isNaN(time.getTime()) ? `${longDay(dhakaDate(time))}, ${dhakaClock(time)}` : "—";
}

/** Everything known about one check-in or check-out. */
function EventRows({ event }: { event: AttendanceEvent }) {
  return (
    <>
      <DetailRow icon="clock" label="Time">
        {event.timeString}
      </DetailRow>
      <DetailRow icon="map-pin" label="Area">
        {event.area || "—"}
      </DetailRow>
      <DetailRow icon="navigation" label="Address">
        {event.address || "—"}
      </DetailRow>
      <DetailRow icon="crosshair" label="GPS accuracy">
        {event.accuracy === null ? "—" : `within ${Math.round(event.accuracy)} m`}
      </DetailRow>
      <DetailRow icon="external-link" label="Map" onPress={event.mapUrl ? () => void openExternal(event.mapUrl) : undefined}>
        {event.mapUrl ? "Open in Google Maps" : "—"}
      </DetailRow>
    </>
  );
}

/** The check-in, check-out, HR change and summary of one record: shared by this sheet and the month page's read-only day view */
export function RecordSections({ record }: { record: AttendanceRow }) {
  return (
    <>
      {record.state === "missing-checkout" ? <Banner tone="warning" message="No check-out was recorded for this day, so no hours were counted." /> : null}

      <DetailSection title="Check-in">
        {record.checkIn ? (
          <EventRows event={record.checkIn} />
        ) : (
          <DetailRow icon="clock" label="Check-in">
            Not recorded
          </DetailRow>
        )}
      </DetailSection>

      <DetailSection title="Check-out">
        {record.checkOut ? (
          <EventRows event={record.checkOut} />
        ) : (
          <DetailRow icon="log-out" label="Check-out">
            {record.state === "working" ? "Not yet, still working" : "Not recorded"}
          </DetailRow>
        )}
      </DetailSection>

      {record.source !== "employee" ? (
        <DetailSection title={SOURCE_LABELS[record.source]}>
          <DetailRow icon="user-check" label="By">
            {record.editedByName || "—"}
          </DetailRow>
          <DetailRow icon="calendar" label="When">
            {whenText(record.editedAt)}
          </DetailRow>
          <DetailRow icon="message-square" label="Reason">
            {record.editReason || "—"}
          </DetailRow>
        </DetailSection>
      ) : null}

      <DetailSection title="Summary">
        <DetailRow icon="watch" label="Hours worked">
          {hoursOf(record)}
        </DetailRow>
        <DetailRow icon="file-text" label="Notes">
          {record.notes || "—"}
        </DetailRow>
      </DetailSection>
    </>
  );
}

export function RecordDetailsSheet({ record, visible, onClose }: { record: AttendanceRow | null; visible: boolean; onClose: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Attendance record" full>
      {record ? (
        <>
          <View style={{ alignItems: "center", gap: 6 }}>
            {record.employee ? <Avatar uri={record.employee.avatar || null} name={record.employee.fullName} size={80} /> : null}
            <T variant="h2" center>
              {record.employee ? record.employee.fullName || "Unnamed user" : "Deleted account"}
            </T>
            <T variant="small" color="muted" center>
              {dayLabel(record.dateString)}, {record.dateString.slice(0, 4)}
            </T>
            <Row gap={6} wrap justify="center">
              {record.employee ? <RoleBadge role={record.employee.role} /> : null}
              <StateBadge state={record.state} />
              <HrBadge source={record.source} />
            </Row>
          </View>

          <RecordSections record={record} />
        </>
      ) : null}
    </Sheet>
  );
}
