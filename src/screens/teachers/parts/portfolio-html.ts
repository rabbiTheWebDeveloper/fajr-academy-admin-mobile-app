/**
 * The website's faculty portfolio PDFs (src/lib/teacher-portfolio-pdf.ts, drawn there with jsPDF) rebuilt as HTML
 * for the phone's PDF printer: the same sections, wording, fallbacks and data for one teacher's dossier, the
 * booklet's executive cover page and its faculty directory table.
 */
import { absoluteUrl } from "@/api/client";
import { escapeHtml, formatClock, formatDate } from "@/lib/format";

import { calcTeacherProfileCompletion } from "@/screens/teachers/lib/teacher-profile-helper";
import { categoryName, displayName, photoUrl, shortMonthYear, yearOf } from "@/screens/teachers/parts/helpers";
import type { Teacher } from "@/screens/teachers/parts/types";

const e = escapeHtml;

/** The academy's logo from the website's public folder; the brand text stands in when it cannot load */
const LOGO_URL = absoluteUrl("/mainlogo.png");

function logo(height: number, onDark = false): string {
  return `<img src="${LOGO_URL}" alt="" style="height:${height}mm;max-width:45mm;object-fit:contain;" onerror="this.style.display='none';this.nextElementSibling.style.display='block';" /><b class="brandtext" style="display:none;${onDark ? "color:#fff;" : ""}">FAJR ACADEMY</b>`;
}

function stampText(): string {
  const now = new Date();
  return `${formatDate(now, "medium")}, ${formatClock(now)}`;
}

const STYLES = `
  @page { size: A4; margin: 12mm 14mm 16mm; @bottom-left { content: "Fajr Academy — Quranic & Islamic Excellence  |  Customer Care: +880 1410-764581  |  hellofajracademy@gmail.com"; font: 6.5pt Helvetica, Arial, sans-serif; color: #64748b; } @bottom-right { content: "Page " counter(page) " of " counter(pages); font: bold 7pt Helvetica, Arial, sans-serif; color: #061536; } }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; font-family: Helvetica, Arial, "Noto Sans Bengali", "Noto Naskh Arabic", sans-serif; color: #1e293b; font-size: 8pt; }
  .brandtext { font-size: 18pt; color: #061536; letter-spacing: 0.5px; }
  .dossier { page-break-before: always; }
  .dossier.first { page-break-before: auto; }
  .bar { height: 5px; background: #061536; margin: 0 0 1px; }
  .accent { display: flex; height: 3px; margin-bottom: 10px; } .accent i { display: block; } .accent .g { width: 40%; background: #059669; } .accent .b { width: 60%; background: #1d4ed8; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-bottom: 8px; }
  .head .r { text-align: right; } .head h1 { margin: 0; font-size: 13pt; color: #061536; } .head p { margin: 2px 0 0; color: #64748b; font-size: 7.5pt; } .head .ref { color: #1d4ed8; font-weight: bold; font-size: 7pt; }
  .card { display: flex; gap: 10px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; margin-bottom: 10px; page-break-inside: avoid; }
  .avatar { width: 28mm; height: 28mm; border: 1.5px solid #c7d2fe; object-fit: cover; flex-shrink: 0; }
  .emblem { width: 28mm; height: 28mm; border-radius: 6px; flex-shrink: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; font-weight: bold; }
  .emblem b { font-size: 16pt; } .emblem span { font-size: 6pt; margin-top: 4px; }
  .info { flex: 1; min-width: 0; } .info h2 { margin: 2px 0 4px; font-size: 14pt; color: #061536; } .info .desig { color: #1d4ed8; font-weight: bold; font-size: 8.5pt; margin-bottom: 4px; } .info p { margin: 0 0 3px; color: #64748b; font-size: 7.5pt; } .info .svc { color: #059669; font-weight: bold; font-size: 7pt; }
  .score { width: 54mm; flex-shrink: 0; background: #fff; border: 1px solid #c7d2fe; border-radius: 6px; padding: 6px; text-align: center; }
  .score .t { font-size: 7pt; font-weight: bold; color: #64748b; } .score .pct { font-size: 16pt; font-weight: bold; margin: 2px 0; } .score .lbl { font-size: 7pt; font-weight: bold; } .score .meter { height: 4px; background: #f1f5f9; border-radius: 2px; margin: 5px 6px; overflow: hidden; } .score .meter i { display: block; height: 100%; } .score .small { font-size: 6.5pt; color: #64748b; } .score .rate { font-size: 7pt; font-weight: bold; color: #d97706; margin-top: 3px; }
  .quote { background: #f0f4ff; border-left: 4px solid #1d4ed8; border-radius: 4px; padding: 7px 10px; font-weight: bold; font-style: italic; color: #061536; font-size: 8.5pt; margin-bottom: 8px; page-break-inside: avoid; }
  h3 { margin: 10px 0 5px; font-size: 8.5pt; color: #061536; letter-spacing: 0.3px; } h3.blue { color: #1d4ed8; font-size: 8pt; }
  .impact { white-space: pre-line; line-height: 1.5; font-size: 7.5pt; margin: 0 0 6px; }
  .chips { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 6px; } .chips span { background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 4px; padding: 2px 8px; font-weight: bold; font-size: 7pt; color: #061536; }
  table { width: 100%; border-collapse: collapse; font-size: 7.5pt; margin-bottom: 6px; } thead { display: table-header-group; }
  th { color: #fff; text-align: left; padding: 5px 6px; font-weight: bold; } td { padding: 5px 6px; vertical-align: top; border-bottom: 1px solid #f1f5f9; } tr { page-break-inside: avoid; }
  .navy th { background: #061536; } .blue th { background: #1d4ed8; } .amber th { background: #d97706; }
  .navy tbody tr:nth-child(even) td, .blue tbody tr:nth-child(even) td { background: #f8fafc; } .amber tbody tr:nth-child(even) td { background: #fffbeb; }
  .c { text-align: center; } .b { font-weight: bold; } .ok { color: #059669; font-weight: bold; text-align: center; }
  .link { background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 6px; padding: 7px 10px; color: #1d4ed8; margin: 6px 0 8px; page-break-inside: avoid; } .link b { display: block; font-size: 7.5pt; margin-bottom: 2px; } .link a { color: #1d4ed8; font-size: 7.5pt; word-break: break-all; }
  .seal { display: flex; justify-content: space-between; gap: 10px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 10px; margin-top: 8px; page-break-inside: avoid; }
  .seal b { color: #061536; font-size: 7.5pt; } .seal p { margin: 3px 0 0; color: #64748b; font-size: 6.8pt; }
  .stamp { width: 42mm; flex-shrink: 0; border: 1.5px solid #059669; border-radius: 6px; padding: 4px; text-align: center; color: #059669; } .stamp .a { font-size: 7pt; font-weight: bold; } .stamp .bb { font-size: 9pt; font-weight: bold; margin: 2px 0; } .stamp .m { font-size: 6pt; color: #64748b; }
  .cover { page-break-after: always; margin: -12mm -14mm 0; }
  .cover .banner { background: #061536; color: #fff; padding: 14mm 14mm 10mm; display: flex; justify-content: space-between; height: 68mm; }
  .cover .banner .r { text-align: right; } .cover .banner .r b { font-size: 9pt; color: #cbd5e1; display: block; } .cover .banner .r span { display: block; font-size: 7.5pt; color: #94a3b8; margin-top: 3px; }
  .cover .accent { height: 2mm; margin: 0; } .cover .accent .g { width: 45%; } .cover .accent .b { width: 55%; }
  .cover .body { padding: 10mm 14mm; } .cover .kicker { color: #1d4ed8; font-weight: bold; font-size: 10pt; } .cover h1 { font-size: 24pt; color: #061536; margin: 6px 0; line-height: 1.15; } .cover .lead { color: #64748b; font-size: 9.5pt; line-height: 1.5; }
  .metrics { display: flex; flex-wrap: wrap; gap: 6mm 6mm; margin: 10mm 0; } .metric { width: calc(50% - 3mm); background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 10px 8px 14px; position: relative; } .metric i { position: absolute; left: 0; top: 0; bottom: 0; width: 2.5mm; border-radius: 6px 0 0 6px; } .metric span { display: block; font-size: 7pt; font-weight: bold; color: #64748b; } .metric b { display: block; font-size: 12pt; margin-top: 4px; }
  .registry { display: flex; gap: 10px; background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 8px; padding: 10px 12px; } .registry b { color: #061536; font-size: 8.5pt; } .registry p { margin: 4px 0 0; font-size: 7.5pt; color: #1e293b; line-height: 1.5; } .registry .gen { color: #059669; font-weight: bold; font-size: 7pt; margin-top: 6px; }
  .directory { page-break-after: always; } .directory h2 { font-size: 13pt; color: #061536; margin: 6px 0 2px; } .directory .sub { color: #64748b; font-size: 7.5pt; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-bottom: 6px; }
`;

function profileCard(teacher: Teacher): string {
  const comp = calcTeacherProfileCompletion(teacher);
  const isFemale = teacher.gender === "female";
  const good = comp.pct >= 80;
  const avatar = !isFemale && teacher.avatar ? photoUrl(teacher.avatar) : "";
  const initial = e((teacher.fullName || "T").charAt(0).toUpperCase());
  const emblem = `<div class="emblem" style="background:${isFemale ? "#eef2ff" : "#ecfdf5"};border:1px solid ${isFemale ? "#c7d2fe" : "#a7f3d0"};color:${isFemale ? "#1d4ed8" : "#059669"};"><b>${initial}</b><span>${isFemale ? "Purdah Observed" : "Verified Scholar"}</span></div>`;
  const photo = avatar
    ? `<img class="avatar" src="${e(avatar)}" alt="" onerror="this.outerHTML=this.nextElementSibling.innerHTML;" /><template>${emblem}</template>`
    : emblem;
  const designation = teacher.designation || "Islamic Studies & Quran Faculty";
  const category = categoryName(teacher) || "Quran & Islamic Department";
  const mediums = teacher.version?.length ? teacher.version.join(", ") : "Bangla, English";
  const joined = shortMonthYear(teacher.joinDate) || "Active Faculty";
  const phone = teacher.phone ? `Phone: ${teacher.phone}` : "Contact: Via Fajr Academy Desk";
  const email = teacher.email ? ` | Email: ${teacher.email}` : "";
  const rating = (teacher.rating ?? 0) > 0 ? `<div class="rate">Rating: ${e((teacher.rating ?? 0).toFixed(1))} / 5.0 (${e(teacher.totalRatings || 0)} reviews)</div>` : "";

  return `<div class="card">
    ${photo}
    <div class="info">
      <h2>${e(displayName(teacher, "Honorable Teacher"))}</h2>
      <div class="desig">${e(designation)}  •  ${e(category)}</div>
      <p>ID: ${e(teacher.teacherId || "—")}  |  Medium: ${e(mediums)}  |  Joined: ${e(joined)}</p>
      <p>${e(phone)}${e(email)}</p>
      ${teacher.currentService ? `<div class="svc">Current Service: ${e(teacher.currentService)}</div>` : ""}
    </div>
    <div class="score">
      <div class="t">CREDENTIAL STATUS</div>
      <div class="pct" style="color:${good ? "#059669" : "#1d4ed8"}">${comp.pct}%</div>
      <div class="lbl">${e(comp.status.label)}</div>
      <div class="meter"><i style="width:${Math.max(4, comp.pct)}%;background:${good ? "#059669" : "#1d4ed8"}"></i></div>
      <div class="small">${comp.done}/${comp.total} Verified Data Points</div>
      ${rating}
    </div>
  </div>`;
}

function table(theme: "navy" | "blue" | "amber", head: string[], rows: string[][], classes: string[]): string {
  return `<table class="${theme}"><thead><tr>${head.map((h) => `<th>${e(h)}</th>`).join("")}</tr></thead><tbody>${rows
    .map((row) => `<tr>${row.map((cell, i) => `<td class="${classes[i] ?? ""}">${e(cell)}</td>`).join("")}</tr>`)
    .join("")}</tbody></table>`;
}

/** One teacher's official Faculty Portfolio & Credentials dossier */
export function dossierHtml(teacher: Teacher, first: boolean): string {
  const ref = `FA-PORT-${teacher.teacherId || "TCH"}-${new Date().getFullYear()}`;
  const year = yearOf();

  const qualRows = teacher.qualifications?.length
    ? teacher.qualifications.map((q, i) => [String(i + 1), q.degree || "Certificate / Sanad", q.institute || "Jamia / Academy", q.passingYear ? String(q.passingYear) : "—", "Verified Record"])
    : [["—", "Standard Islamic Academy Induction Criteria Met", "Fajr Academy Verified Faculty", "—", "Verified"]];

  const expRows = teacher.experiences?.length
    ? teacher.experiences.map((x, i) => [String(i + 1), x.position || "Instructor / Teacher", x.institute || "Madrasah / Academy", x.time || "—", x.description || "Quran recitation, Tajweed rules coaching, and syllabus evaluation."])
    : [["1", teacher.designation || "Faculty Member", "Fajr Academy Online", "Active Service", "Online Quranic pedagogy, individualized recitation guidance, and student progress mentorship."]];

  const achRows = (teacher.achievements ?? []).map((a, i) => [String(i + 1), a.title || "Honor of Excellence", a.year || "—", a.description || "Recognized for exemplary dedication and high-quality teaching standards."]);

  const url = teacher.portfolioUrl ? (teacher.portfolioUrl.startsWith("http") ? teacher.portfolioUrl : `https://${teacher.portfolioUrl}`) : "";

  return `<section class="dossier${first ? " first" : ""}">
    <div class="bar"></div><div class="accent"><i class="g"></i><i class="b"></i></div>
    <div class="head">
      <div>${logo(12)}</div>
      <div class="r"><h1>FACULTY PORTFOLIO &amp; CREDENTIALS</h1><p>Official Academic Dossier &amp; Teacher Verification Record</p><p class="ref">REF: ${e(ref)} | VERIFIED ERP DOSSIER</p></div>
    </div>
    ${profileCard(teacher)}
    ${teacher.portfolioHeadline ? `<div class="quote">“${e(teacher.portfolioHeadline)}”</div>` : ""}
    ${teacher.impact ? `<h3 class="blue">TEACHING PHILOSOPHY &amp; EDUCATIONAL IMPACT</h3><p class="impact">${e(teacher.impact)}</p>` : ""}
    ${teacher.keyExpertise?.length ? `<h3>CORE EXPERTISE &amp; SPECIALIZATIONS</h3><div class="chips">${teacher.keyExpertise.map((s) => `<span>${e(String(s).trim())}</span>`).join("")}</div>` : ""}
    <h3>ACADEMIC QUALIFICATIONS &amp; SANADS</h3>
    ${table("navy", ["#", "Degree / Sanad / Certificate", "Institution / Jamia / Board", "Passing Year", "Verification"], qualRows, ["c", "b", "", "c", "ok"])}
    <h3>TEACHING EXPERIENCE &amp; CAREER RECORD</h3>
    ${table("blue", ["#", "Position / Designation", "Institution / Organization", "Duration", "Key Responsibilities & Scope"], expRows, ["c", "b", "", "c", ""])}
    ${achRows.length ? `<h3>KEY ACHIEVEMENTS, HONORS &amp; AWARDS</h3>${table("amber", ["#", "Award / Honor / Recognition", "Year", "Details & Significance"], achRows, ["c", "b", "c", ""])}` : ""}
    ${url ? `<div class="link"><b>VERIFIED EXTERNAL PORTFOLIO &amp; SANAD WEB LINK:</b><a href="${e(url)}">${e(url)}</a></div>` : ""}
    <div class="seal">
      <div><b>FAJR ACADEMY VERIFIED FACULTY CREDENTIAL</b>
        <p>This document is an authentic transcript of teacher portfolio and credential data maintained in the</p>
        <p>Fajr Academy ERP Enterprise System. Verified for educational, institutional, and student allocation purposes.</p>
        <p>Official Record Timestamp: ${e(stampText())}</p></div>
      <div class="stamp"><div class="a">FAJR ACADEMY</div><div class="bb">OFFICIALLY VERIFIED</div><div class="m">ACADEMIC REGISTRAR DESK</div><div class="m">CODE: FA-REG-${year}</div></div>
    </div>
  </section>`;
}

function coverHtml(teachers: Teacher[]): string {
  const year = new Date().getFullYear();
  const total = teachers.length;
  const avgRating = total > 0 ? (teachers.reduce((sum, t) => sum + (t.rating || 0), 0) / total).toFixed(1) : "5.0";
  const departments = new Set(teachers.map((t) => categoryName(t) || "Islamic Faculty").filter(Boolean));
  const active = teachers.filter((t) => t.status === "active" || t.status === "approved" || !t.status).length;
  const cards: [string, string, string][] = [
    ["TOTAL FACULTY MEMBERS", `${total} Registered`, "#061536"],
    ["ACADEMIC DEPARTMENTS", `${departments.size || 1} Disciplines`, "#1d4ed8"],
    ["VERIFIED FACULTY STATUS", `${active} / ${total} Active`, "#059669"],
    ["STUDENT RATING AVERAGE", `${avgRating} ★ / 5.0`, "#d97706"],
  ];
  const generated = `${formatDate(new Date(), "weekday")}, ${formatClock(new Date())}`;
  return `<section class="cover">
    <div class="banner"><div>${logo(16, true)}</div>
      <div class="r"><b>OFFICIAL INSTITUTIONAL DOSSIER ARCHIVE</b><span>Fajr Academy Quranic &amp; Islamic Excellence ERP</span><span>Official Academic Cycle: ${year} – ${year + 1}</span></div></div>
    <div class="accent"><i class="g"></i><i class="b"></i></div>
    <div class="body">
      <div class="kicker">COMPREHENSIVE FACULTY COMPENDIUM</div>
      <h1>FACULTY PORTFOLIOS &amp;<br/>CREDENTIALS DIRECTORY</h1>
      <p class="lead">Official transcripts of academic qualifications, sanads, verified teaching backgrounds,<br/>instructional philosophies, and professional accreditations across all departments.</p>
      <div class="metrics">${cards.map(([label, value, color]) => `<div class="metric"><i style="background:${color}"></i><span>${label}</span><b style="color:${color}">${e(value)}</b></div>`).join("")}</div>
      <div class="registry">
        <div style="flex:1"><b>INSTITUTIONAL REGISTRATION &amp; CERTIFICATION AUTHENTICITY</b>
          <p>This compendium represents the certified master portfolio directory of Fajr Academy faculty members. All credentials, academic certificates, and teaching experiences have been submitted and digitally verified through the academic management registry. Suitable for board presentations, audit, and quality inspections.</p>
          <p class="gen">Official Archive Generated: ${e(generated)}</p></div>
        <div class="stamp" style="width:44mm"><div class="a">FAJR ACADEMY</div><div class="bb">MASTER ARCHIVE</div><div class="m">OFFICIAL REGISTRAR DESK</div><div class="m">REF: FA-MASTER-${year}</div></div>
      </div>
    </div>
  </section>`;
}

function directoryHtml(teachers: Teacher[]): string {
  const rows = teachers.map((t, i) => {
    const quals = t.qualifications?.[0]?.degree || "Sanad Certified";
    return [
      String(i + 1),
      t.teacherId || "—",
      `${displayName(t, "—")}\n${t.designation || "Faculty Member"}`,
      categoryName(t) || "Islamic Studies",
      t.version?.length ? t.version.join(", ") : "Bangla, English",
      quals,
      `${calcTeacherProfileCompletion(t).pct}%`,
    ];
  });
  return `<section class="directory">
    <div class="bar"></div>
    <h2>FACULTY DIRECTORY &amp; SUMMARY INDEX</h2>
    <div class="sub">Master roster of all ${teachers.length} verified faculty members in this compendium.</div>
    ${table("navy", ["#", "Faculty ID", "Faculty Member & Designation", "Department", "Medium", "Highest Qualification / Sanad", "Score"], rows, ["c", "b", "", "", "", "", "ok"]).replace(/\n/g, "<br/>")}
  </section>`;
}

function wrapDocument(body: string, skipFirstFooter: boolean): string {
  const firstPage = skipFirstFooter ? "@page :first { margin: 0 0 16mm; @bottom-left { content: none; } @bottom-right { content: none; } }" : "";
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><style>${STYLES}${firstPage}</style></head><body>${body}</body></html>`;
}

/** One teacher's portfolio PDF */
export function portfolioHtml(teacher: Teacher): string {
  return wrapDocument(dossierHtml(teacher, true), false);
}

/** The consolidated booklet: optional cover + directory, then every teacher's dossier */
export function bookletHtml(teachers: Teacher[], includeCover: boolean): string {
  const front = includeCover ? coverHtml(teachers) + directoryHtml(teachers) : "";
  const dossiers = teachers.map((t, i) => dossierHtml(t, !includeCover && i === 0)).join("");
  return wrapDocument(front + dossiers, includeCover);
}

/** "Teacher-Portfolio-FJRT…-Name" (the website's file name, without the extension) */
export function portfolioFileName(teacher: Pick<Teacher, "teacherId" | "fullName">, index?: number): string {
  const name = (teacher.fullName || "Teacher").replace(/[^a-zA-Z0-9_-]/g, "_");
  return `Teacher-Portfolio-${teacher.teacherId || (index !== undefined ? `TCH${index + 1}` : "TCH")}-${name}`;
}
