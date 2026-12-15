/**
 * The ready-made emails of the website's Email Management page, copied unchanged from
 * src/app/(dashboard)/emails/page.tsx (EMAIL_TEMPLATES). `color` is the website's Tailwind class and is
 * not used by the app; the app's own tones are in TEMPLATE_TONES below.
 */
import type { Tone } from "@/theme/palette";
import type { IconName } from "@/ui";

export const EMAIL_TEMPLATES: Record<string, { subject: string; body: string; label: string; color: string }> = {
  urgent_notice: {
    label: "Urgent Notice",
    color: "text-red-600",
    subject: "Fajr Academy — Urgent Notice",
    body: `<h3 style="color:#0A1931; font-size:18px; margin-bottom:12px;">Important Announcement</h3>
<p>Dear [Recipient Name],</p>
<p>We would like to inform you that <strong>[describe the important event or change]</strong>.</p>
<p>Please take note of the following details:</p>
<ul>
  <li><strong>Date:</strong> [Date]</li>
  <li><strong>Time:</strong> [Time]</li>
  <li><strong>Venue / Platform:</strong> [Location / Online Link]</li>
</ul>
<p>For any queries, please contact the Fajr Academy administration team at <a href="tel:01857381244">01857-381244</a> or visit <a href="https://www.fajracademy.io/">www.fajracademy.io</a>.</p>`,
  },
  holiday_notice: {
    label: "Holiday Notice",
    color: "text-amber-600",
    subject: "Fajr Academy — Holiday Announcement",
    body: `<h3 style="color:#0A1931; font-size:18px; margin-bottom:12px;">Holiday Notice</h3>
<p>Dear All,</p>
<p>This is to inform you that Fajr Academy will remain <strong>closed</strong> from <strong>[Start Date]</strong> to <strong>[End Date]</strong> in observance of <strong>[Holiday Name]</strong>.</p>
<p>Regular classes and all administrative services will resume from <strong>[Re-open Date]</strong>.</p>
<p>We wish everyone a wonderful holiday. Thank you for your continued support.</p>`,
  },
  maintenance: {
    label: "System Maintenance",
    color: "text-blue-600",
    subject: "Fajr Academy ERP — Scheduled Maintenance Window",
    body: `<h3 style="color:#0A1931; font-size:18px; margin-bottom:12px;">Scheduled System Maintenance</h3>
<p>Dear User,</p>
<p>Please be advised that the <strong>Fajr Academy ERP portal</strong> will be undergoing scheduled maintenance on:</p>
<ul>
  <li><strong>Date:</strong> [Date]</li>
  <li><strong>Time:</strong> [Start Time] &ndash; [End Time] (BST)</li>
</ul>
<p>During this window, the platform and all related services may be temporarily unavailable. We sincerely apologize for the inconvenience and appreciate your patience.</p>
<p>If you have any urgent concerns, please call us at <a href="tel:01857381244">01857-381244</a>.</p>`,
  },
  fee_reminder: {
    label: "Fee Reminder",
    color: "text-emerald-600",
    subject: "Fajr Academy — Course Fee Payment Reminder",
    body: `<h3 style="color:#0A1931; font-size:18px; margin-bottom:12px;">Course Fee Payment Reminder</h3>
<p>Dear Student / Guardian,</p>
<p>This is a friendly reminder that the course fee for <strong>[Month / Period]</strong> is due on <strong>[Due Date]</strong>.</p>
<p>Please clear the outstanding amount by logging into your student portal or by contacting our finance team to avoid any interruption to your services.</p>
<p>If you have already made the payment, kindly disregard this message. Thank you!</p>`,
  },
  exam_schedule: {
    label: "Exam Schedule",
    color: "text-purple-600",
    subject: "Fajr Academy — Upcoming Examination Schedule",
    body: `<h3 style="color:#0A1931; font-size:18px; margin-bottom:12px;">Examination Schedule &mdash; [Month / Term]</h3>
<p>Dear Students,</p>
<p>Please find below the examination schedule for the upcoming term. We encourage you to prepare well and be at the exam venue on time.</p>
<ul>
  <li><strong>Exam Date:</strong> [Date]</li>
  <li><strong>Time:</strong> [Time]</li>
  <li><strong>Subject / Course:</strong> [Subject Name]</li>
  <li><strong>Venue:</strong> [Location / Online Link]</li>
</ul>
<p>We wish all students the very best of luck! For further information, please contact your class teacher.</p>`,
  },
  teacher_performance: {
    label: "Teacher Performance",
    color: "text-indigo-600",
    subject: "Fajr Academy — Teacher Performance Review Notice",
    body: `<h3 style="color:#0A1931; font-size:18px; margin-bottom:12px;">Teacher Performance Review</h3>
<p>Dear [Teacher Name],</p>
<p>We hope this message finds you well. As part of our ongoing academic quality assurance process at <strong>Fajr Academy</strong>, we have conducted a review of your recent performance for the period <strong>[Review Period]</strong>.</p>
<p><strong>Performance Summary:</strong></p>
<ul>
  <li><strong>Classes Conducted:</strong> [X] out of [Y] scheduled</li>
  <li><strong>Student Attendance Rate:</strong> [X]%</li>
  <li><strong>Assignment Completion Rate:</strong> [X]%</li>
  <li><strong>Student Feedback Score:</strong> [X] / 5</li>
  <li><strong>Overall Rating:</strong> [Excellent / Good / Needs Improvement]</li>
</ul>
<p>We appreciate your dedication to our students. We encourage you to continue maintaining high standards of teaching and punctuality. Should you have any questions regarding this review, please do not hesitate to contact the administration.</p>`,
  },
  late_class: {
    label: "Late Class Notice",
    color: "text-orange-500",
    subject: "Fajr Academy — Late Class Conduct Notice",
    body: `<h3 style="color:#0A1931; font-size:18px; margin-bottom:12px;">Late Class Conduct Notice</h3>
<p>Dear [Teacher Name],</p>
<p>We would like to bring to your attention that our records indicate you arrived <strong>late</strong> to the following class session:</p>
<ul>
  <li><strong>Course / Class:</strong> [Course Name]</li>
  <li><strong>Scheduled Time:</strong> [Scheduled Start Time]</li>
  <li><strong>Actual Start Time:</strong> [Actual Start Time]</li>
  <li><strong>Date:</strong> [Date]</li>
  <li><strong>Delay Duration:</strong> [X] minutes</li>
</ul>
<p>Punctuality is a cornerstone of academic excellence at Fajr Academy and directly impacts our students' learning experience. We kindly request that you ensure all future sessions begin on time as per the published schedule.</p>
<p>Please treat this as an official reminder. A repeated occurrence may result in a formal note on your performance record. If there were any extenuating circumstances, please inform the administration at your earliest convenience.</p>`,
  },
  class_not_conducted: {
    label: "Class Not Conducted",
    color: "text-rose-600",
    subject: "Fajr Academy — Class Not Conducted — Action Required",
    body: `<h3 style="color:#0A1931; font-size:18px; margin-bottom:12px;">Unattended Class — Action Required</h3>
<p>Dear [Teacher Name],</p>
<p>Our records show that you were absent and <strong>did not conduct</strong> the following scheduled class without any prior notification:</p>
<ul>
  <li><strong>Course / Class:</strong> [Course Name]</li>
  <li><strong>Scheduled Date:</strong> [Date]</li>
  <li><strong>Scheduled Time:</strong> [Time]</li>
  <li><strong>Number of Students Affected:</strong> [X]</li>
</ul>
<p>Failing to conduct a scheduled class without prior notice is a serious matter that disrupts the learning progress of our students. We request you to:</p>
<ol>
  <li>Contact the administration <strong>immediately</strong> to explain the reason for absence.</li>
  <li>Arrange a make-up session for the affected students within <strong>[X] working days</strong>.</li>
</ol>
<p>Please note that repeated occurrences without valid justification will be escalated to the management and may impact your performance assessment. Your cooperation is expected.</p>`,
  },
  activity_report: {
    label: "Teacher Activity Report",
    color: "text-teal-600",
    subject: "Fajr Academy — Monthly Teacher Activity Report — [Month Year]",
    body: `<h3 style="color:#0A1931; font-size:18px; margin-bottom:12px;">Monthly Teacher Activity Report</h3>
<p>Dear [Teacher Name],</p>
<p>Please find below your activity summary for the month of <strong>[Month Year]</strong> as recorded in the Fajr Academy ERP system:</p>
<table style="width:100%; border-collapse:collapse; font-size:14px; margin:16px 0;">
  <thead>
    <tr style="background:#0A1931; color:#fff;">
      <th style="padding:10px 14px; text-align:left;">Metric</th>
      <th style="padding:10px 14px; text-align:center;">Value</th>
    </tr>
  </thead>
  <tbody>
    <tr style="background:#f8f9fc;">
      <td style="padding:9px 14px; border-bottom:1px solid #e5e7eb;">Total Scheduled Classes</td>
      <td style="padding:9px 14px; border-bottom:1px solid #e5e7eb; text-align:center;">[X]</td>
    </tr>
    <tr>
      <td style="padding:9px 14px; border-bottom:1px solid #e5e7eb;">Classes Conducted</td>
      <td style="padding:9px 14px; border-bottom:1px solid #e5e7eb; text-align:center;">[X]</td>
    </tr>
    <tr style="background:#f8f9fc;">
      <td style="padding:9px 14px; border-bottom:1px solid #e5e7eb;">Classes Missed / Not Conducted</td>
      <td style="padding:9px 14px; border-bottom:1px solid #e5e7eb; text-align:center;">[X]</td>
    </tr>
    <tr>
      <td style="padding:9px 14px; border-bottom:1px solid #e5e7eb;">Late Sessions</td>
      <td style="padding:9px 14px; border-bottom:1px solid #e5e7eb; text-align:center;">[X]</td>
    </tr>
    <tr style="background:#f8f9fc;">
      <td style="padding:9px 14px; border-bottom:1px solid #e5e7eb;">Assignments Given</td>
      <td style="padding:9px 14px; border-bottom:1px solid #e5e7eb; text-align:center;">[X]</td>
    </tr>
    <tr>
      <td style="padding:9px 14px; border-bottom:1px solid #e5e7eb;">Average Student Attendance</td>
      <td style="padding:9px 14px; border-bottom:1px solid #e5e7eb; text-align:center;">[X]%</td>
    </tr>
    <tr style="background:#f8f9fc;">
      <td style="padding:9px 14px;">Overall Performance Rating</td>
      <td style="padding:9px 14px; text-align:center; font-weight:bold; color:#0A1931;">[Excellent / Good / Average]</td>
    </tr>
  </tbody>
</table>
<p>This report is generated from the Fajr Academy ERP system for the reference period. Please review and contact the administration if you believe any data is inaccurate.</p>`,
  },
};

/** The app's colour for each template, matching the website's icon colours */
export const TEMPLATE_TONES: Record<string, Tone> = {
  urgent_notice: "danger",
  holiday_notice: "warning",
  maintenance: "primary",
  fee_reminder: "success",
  exam_schedule: "violet",
  teacher_performance: "violet",
  late_class: "warning",
  class_not_conducted: "danger",
  activity_report: "info",
};

export type RecipientType = "custom" | "teachers" | "students" | "staff";

/** Who an email can go to (RECIPIENT_GROUPS on the website) */
export const RECIPIENT_GROUPS: { value: RecipientType; label: string; icon: IconName; description: string }[] = [
  { value: "custom", label: "Custom Email Address", icon: "mail", description: "Send to a specific email address" },
  { value: "teachers", label: "All Active Teachers", icon: "award", description: "Reach all teachers currently active in the system" },
  { value: "students", label: "All Active Students", icon: "users", description: "Reach all enrolled and active students" },
  { value: "staff", label: "All Active Staff", icon: "user-check", description: "Reach all administrative and support staff" },
];
