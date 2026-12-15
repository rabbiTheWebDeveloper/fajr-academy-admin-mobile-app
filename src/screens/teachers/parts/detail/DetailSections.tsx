import React from "react";
import { Image, Pressable, View } from "react-native";

import { copyText, openExternal } from "@/lib/device";
import { formatDate } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Button, ButtonRow, Card, Icon, InfoGrid, Row, T } from "@/ui";

import { capitalize, categoryName, formatCustomDateTime, photoUrl, salaryTypeText, stampUpdatedAt, taka } from "@/screens/teachers/parts/helpers";
import type { Teacher } from "@/screens/teachers/parts/types";
import { EmptyNote, PillButton, SectionTitle, TintBox, UserStamp } from "@/screens/teachers/parts/ui";

const fullUrl = (url: string) => (url.startsWith("http") ? url : `https://${url}`);

/** Public portfolio & credentials: headline, expertise, philosophy, portfolio link, and the PDF dossier banner */
export function PortfolioSection({ teacher, pdfBusy, onPdf }: { teacher: Teacher; pdfBusy: boolean; onPdf: () => void }) {
  const { c } = useTheme();
  const expertise = teacher.keyExpertise ?? [];
  return (
    <Card style={{ gap: 14 }}>
      <SectionTitle icon="star" tone="violet" title="Public Portfolio & Credentials" subtitle="Live portfolio credentials, areas of expertise, teaching achievements & Sanads" />
      <ButtonRow>
        <Button title="Download Portfolio PDF" icon="download" size="sm" loading={pdfBusy} onPress={onPdf} />
        {teacher.portfolioUrl ? <Button title="External Portfolio" iconRight="external-link" variant="outline" size="sm" onPress={() => void openExternal(fullUrl(teacher.portfolioUrl as string))} /> : null}
      </ButtonRow>

      <T variant="label" color="muted">
        Portfolio headline / tagline
      </T>
      {teacher.portfolioHeadline ? (
        <View style={{ borderLeftWidth: 4, borderLeftColor: c.primary, paddingLeft: 12, paddingVertical: 4 }}>
          <T variant="bodyStrong" style={{ fontStyle: "italic" }}>
            “{teacher.portfolioHeadline}”
          </T>
        </View>
      ) : (
        <EmptyNote text="No portfolio headline provided yet." />
      )}

      <Row justify="space-between">
        <T variant="label" color="muted">
          Key areas of expertise
        </T>
        {expertise.length > 0 ? <Badge label={`${expertise.length} specialties`} tone="violet" /> : null}
      </Row>
      {expertise.length > 0 ? (
        <Row wrap gap={6}>
          {expertise.map((exp, idx) => (
            <Badge key={`${exp}-${idx}`} label={exp} icon="tag" tone="violet" />
          ))}
        </Row>
      ) : (
        <EmptyNote text="No expertise tags added yet." />
      )}

      <T variant="label" color="muted">
        Teaching philosophy & impact
      </T>
      {teacher.impact ? <T variant="small">{teacher.impact}</T> : <EmptyNote text="No teaching philosophy or impact statement recorded yet." />}

      <T variant="label" color="muted">
        Portfolio & Sanad link
      </T>
      {teacher.portfolioUrl ? (
        <View style={{ gap: 8 }}>
          <Row gap={8}>
            <Icon name="globe" size={16} color={c.primary} />
            <T variant="mono" numberOfLines={2} style={{ flex: 1 }} selectable>
              {teacher.portfolioUrl}
            </T>
          </Row>
          <ButtonRow>
            <Button title="Copy Link" icon="copy" variant="secondary" size="sm" onPress={() => void copyText(teacher.portfolioUrl as string, "Link copied")} />
            <Button title="Open Link" iconRight="external-link" variant="outline" size="sm" onPress={() => void openExternal(fullUrl(teacher.portfolioUrl as string))} />
          </ButtonRow>
        </View>
      ) : (
        <EmptyNote text="No external portfolio or Sanad website URL submitted." />
      )}

      <TintBox tone="primary">
        <T variant="label" color="primary">
          Official Faculty CV & Credentials PDF
        </T>
        <T variant="small" color="muted">
          Export a PDF transcript containing verified Sanads, experience, philosophy & academy verification stamp.
        </T>
        <Button title={pdfBusy ? "Generating..." : "Download PDF Dossier"} icon="download" variant="navy" size="sm" loading={pdfBusy} onPress={onPdf} />
      </TintBox>
    </Card>
  );
}

/** Qualifications, teaching experience and achievements */
export function CredentialSections({ teacher }: { teacher: Teacher }) {
  const quals = teacher.qualifications ?? [];
  const exps = teacher.experiences ?? [];
  const achs = teacher.achievements ?? [];
  return (
    <>
      <Card style={{ gap: 12 }}>
        <SectionTitle icon="award" title="Academic Qualifications & Sanad" count={quals.length ? `${quals.length} records` : undefined} />
        {quals.length ? (
          quals.map((q, i) => (
            <TintBox key={i} tone="neutral">
              <Row justify="space-between" align="flex-start" gap={8}>
                <T variant="bodyStrong" style={{ flex: 1 }}>
                  {q.degree}
                </T>
                {q.passingYear ? <Badge label={String(q.passingYear)} tone="violet" /> : null}
              </Row>
              <T variant="small" color="muted">
                {q.institute}
              </T>
            </TintBox>
          ))
        ) : (
          <EmptyNote text="No academic qualifications or Sanads recorded yet." />
        )}
      </Card>

      <Card style={{ gap: 12 }}>
        <SectionTitle icon="briefcase" tone="info" title="Teaching Experience & Positions" count={exps.length ? `${exps.length} positions` : undefined} />
        {exps.length ? (
          exps.map((x, i) => (
            <TintBox key={i} tone="neutral">
              <Row justify="space-between" align="flex-start" gap={8}>
                <T variant="bodyStrong" style={{ flex: 1 }}>
                  {x.position || "Instructor"}
                </T>
                {x.time ? <Badge label={x.time} tone="info" /> : null}
              </Row>
              <T variant="small">🏛️ {x.institute}</T>
              {x.description ? (
                <T variant="small" color="muted">
                  {x.description}
                </T>
              ) : null}
            </TintBox>
          ))
        ) : (
          <EmptyNote text="No previous teaching experiences recorded yet." />
        )}
      </Card>

      <Card style={{ gap: 12 }}>
        <SectionTitle icon="award" tone="warning" title="Key Achievements, Honors & Awards" count={achs.length ? `${achs.length} honors` : undefined} />
        {achs.length ? (
          achs.map((a, i) => (
            <TintBox key={i} tone="warning">
              <Row justify="space-between" align="flex-start" gap={8}>
                <T variant="bodyStrong" style={{ flex: 1 }}>
                  {a.title}
                </T>
                {a.year ? <Badge label={a.year} tone="warning" /> : null}
              </Row>
              {a.description ? (
                <T variant="small" color="muted">
                  {a.description}
                </T>
              ) : null}
            </TintBox>
          ))
        ) : (
          <EmptyNote text="No achievements, honors, or awards recorded yet." />
        )}
      </Card>
    </>
  );
}

/** Personal & official records grid, the created / updated stamps, and the two addresses */
export function RecordsSection({ teacher }: { teacher: Teacher }) {
  const category = categoryName(teacher) || "—";
  return (
    <>
      <Card style={{ gap: 14 }}>
        <SectionTitle icon="user" title="Personal & Official Records" />
        <InfoGrid
          showEmpty
          items={[
            { label: "Teacher ID", value: teacher.teacherId || "—", mono: true },
            { label: "Designation", value: teacher.designation || "—" },
            { label: "Department / Category", value: category },
            { label: "Mediums / Versions", value: teacher.version?.length ? teacher.version.join(", ") : "—" },
            { label: "Primary Contact", value: teacher.phone || "—" },
            { label: "Emergency Contact", value: teacher.emergencyContactNumber || "—" },
            { label: "Gender", value: teacher.gender ? capitalize(teacher.gender) : "—" },
            { label: "Blood Group", value: teacher.bloodGroup || "—" },
            { label: "Joined Date", value: formatDate(teacher.joinDate || teacher.createdAt) },
            { label: "Current Service", value: teacher.currentService || "Active Faculty" },
            { label: "System Registration", value: formatCustomDateTime(teacher.createdAt) },
            { label: "Last Profile Update", value: formatCustomDateTime(teacher.updatedAt) },
          ]}
        />
        <View style={{ gap: 12 }}>
          <T variant="caption" color="faint">
            Created By
          </T>
          <UserStamp label="Created" user={teacher.createdBy} when={formatCustomDateTime(teacher.createdAt)} large />
          <T variant="caption" color="faint">
            Last Updated By
          </T>
          <UserStamp label="Updated" user={teacher.lastUpdatedBy} when={formatCustomDateTime(stampUpdatedAt(teacher))} large />
        </View>
      </Card>

      <Card style={{ gap: 12 }}>
        <SectionTitle icon="map-pin" tone="danger" title="Residential & Permanent Address" />
        <TintBox tone="neutral">
          <T variant="label" color="faint">
            Present Address
          </T>
          <T variant="small" selectable>
            {teacher.presentAddress || "—"}
          </T>
        </TintBox>
        <TintBox tone="neutral">
          <T variant="label" color="faint">
            Permanent Address
          </T>
          <T variant="small" selectable>
            {teacher.permanentAddress || "—"}
          </T>
        </TintBox>
      </Card>
    </>
  );
}

/**
 * Compensation & revenue share card, with the "Update Rate / %" editor. `studentCountText` is the assigned-student
 * count the screen loads itself, since the single-teacher reply has no studentCount. Without `onEdit` (a role that
 * may not update teachers) the editor button is not shown.
 */
export function CompensationSection({ teacher, studentCountText, onEdit }: { teacher: Teacher; studentCountText: string; onEdit?: () => void }) {
  const isShare = teacher.salaryType === "per-student-percentage";
  const salary = teacher.salary || 0;
  return (
    <Card style={{ gap: 12 }}>
      <SectionTitle icon="percent" tone="violet" title="Compensation & Revenue Share Structure" subtitle="Live badge for teacher table, student commission & salary disbursements" />
      <Row wrap gap={8}>
        {isShare ? (
          <PillButton label={`${salary}% Revenue Share`} icon="percent" tone="violet" solid />
        ) : salary > 0 ? (
          <PillButton label={`${taka(salary)} / ${salaryTypeText(teacher.salaryType)}`} icon="dollar-sign" tone="success" />
        ) : (
          <Badge label="Rate Not Set" tone="neutral" />
        )}
        {onEdit ? <PillButton label="Update Rate / %" icon="edit-2" tone="violet" onPress={onEdit} /> : null}
      </Row>
      <InfoGrid
        showEmpty
        items={[
          { label: "Salary Model", value: titleSalaryModel(teacher.salaryType) },
          { label: "Rate / Amount", value: isShare ? `${salary}% Per Student` : taka(salary) },
          { label: "Assigned Students", value: `${studentCountText} Students` },
        ]}
      />
    </Card>
  );
}

function titleSalaryModel(type?: string): string {
  const text = salaryTypeText(type);
  return text ? text.replace(/\b\w/g, (ch) => ch.toUpperCase()) : "Not set";
}

/** Disbursement & bank account, with a link to the salary history */
export function PaymentSection({ teacher, onSalaryHistory }: { teacher: Teacher; onSalaryHistory: () => void }) {
  const p = teacher.paymentInfo;
  return (
    <Card style={{ gap: 12 }}>
      <SectionTitle icon="credit-card" tone="success" title="Disbursement & Bank Account" />
      <Button title="View Salary History" icon="file-text" variant="success" size="sm" onPress={onSalaryHistory} />
      {p ? (
        <InfoGrid
          showEmpty
          items={[
            { label: "Method", value: p.method || "—" },
            { label: "Account Name", value: p.accountName || "—" },
            { label: "Account Number", value: p.accountNumber || "—", mono: true },
            ...(p.bankName ? [{ label: "Bank Name", value: p.bankName }] : []),
            ...(p.routingNumber ? [{ label: "Routing / Branch Details", value: p.routingNumber, full: true }] : []),
          ]}
        />
      ) : (
        <EmptyNote text="No payment details submitted yet." />
      )}
    </Card>
  );
}

/** Faculty bio, courses the teacher instructs, and the NID / birth certificate (female documents only for full admins) */
export function ExtrasSection({ teacher, showNid }: { teacher: Teacher; showNid: boolean }) {
  const { c } = useTheme();
  const courses = teacher.courses ?? [];
  const nid = teacher.nidOrBirthCertificatePicture ? photoUrl(teacher.nidOrBirthCertificatePicture) : "";
  return (
    <>
      {teacher.bio ? (
        <Card style={{ gap: 8 }}>
          <T variant="label" color="muted">
            Faculty Bio
          </T>
          <T variant="small">{teacher.bio}</T>
        </Card>
      ) : null}

      {courses.length > 0 ? (
        <Card style={{ gap: 10 }}>
          <T variant="label" color="muted">
            Assigned Academy Courses ({courses.length})
          </T>
          {courses.map((course) => (
            <Row key={course._id} justify="space-between" gap={8}>
              <T variant="smallStrong" numberOfLines={1} style={{ flex: 1 }}>
                {course.title}
              </T>
              <Badge label={course.status || "—"} tone={course.status === "published" ? "success" : "warning"} />
            </Row>
          ))}
        </Card>
      ) : null}

      {nid && showNid ? (
        <Card style={{ gap: 12 }}>
          <SectionTitle icon="shield" tone="success" title="Identity Verification (NID / Birth Certificate)" />
          <Pressable onPress={() => void openExternal(nid)} accessibilityRole="button" accessibilityLabel="Open the full document">
            <Image source={{ uri: nid }} resizeMode="cover" style={{ width: "100%", height: 180, borderRadius: radius.md, backgroundColor: c.surfaceAlt }} />
          </Pressable>
          <T variant="small" color="muted">
            Official legal identification verified and securely archived.
          </T>
          <Button title="Open Full Document" iconRight="external-link" variant="outline" size="sm" onPress={() => void openExternal(nid)} />
        </Card>
      ) : null}
    </>
  );
}
