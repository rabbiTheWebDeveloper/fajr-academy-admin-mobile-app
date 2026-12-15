// Executive, reply-friendly HTML email templates & builder for Fajr Academy Outreach (info@fajracademy.io)

export interface MarketingTemplate {
  key: string;
  name: string;
  audience: string;
  badge: string;
  description: string;
  subject: string;
  preheader: string;
  greeting: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
}

export const MARKETING_TEMPLATES: MarketingTemplate[] = [
  {
    key: "corporate_partnership",
    name: "Corporate Partnership Proposal",
    audience: "Companies & Organizations",
    badge: "B2B Outreach",
    description: "Structured partnership pitch for companies, corporate teams, and strategic collaborators.",
    subject: "Strategic Partnership Opportunity — Fajr Academy × {{company}}",
    preheader: "Exploring a mutually valuable collaboration between Fajr Academy and {{company}}.",
    greeting: "Dear {{name}},",
    body: `I hope this email finds you well.

I am reaching out from <strong>Fajr Academy</strong>, an international online Islamic &amp; academic education institution serving students globally with structured live classes, certified instructors, and modern learning operations.

We have been following the inspiring work at <strong>{{company}}</strong> and see a strong alignment between our organizations. We would love to explore how we can collaborate on:

• <strong>Corporate &amp; Community Learning Programs</strong> — tailored live sessions for your team or community
• <strong>Co-Branded Educational Initiatives</strong> — joint workshops, seminars, and scholarship drives
• <strong>Strategic Referral &amp; Affiliation Partnerships</strong> — mutually rewarding long-term growth

Would you be open to a brief 15-minute call next week to discuss how we might work together? Feel free to reply directly to this email with a time that works best for you.`,
    ctaLabel: "Visit Fajr Academy",
    ctaUrl: "https://www.fajracademy.io",
  },
  {
    key: "business_owner_intro",
    name: "Business Owner Introduction",
    audience: "Founders, CEOs & Business Owners",
    badge: "Executive",
    description: "Warm, concise founder-to-founder introduction designed for high reply rates.",
    subject: "Quick Introduction from Fajr Academy — Collaboration with {{company}}",
    preheader: "A brief note from Fajr Academy regarding a potential collaboration.",
    greeting: "Assalamu Alaikum {{name}},",
    body: `I hope your week at <strong>{{company}}</strong> is going wonderfully.

I am writing to introduce <strong>Fajr Academy</strong> — we deliver high-quality, structured online education to thousands of families and professionals across Bangladesh, the UK, USA, Canada, and the Middle East.

As a fellow business leader, I deeply respect what you have built with <strong>{{company}}</strong>. We are currently expanding our partner network and would be honored to connect with you to explore potential synergies, cross-promotions, or exclusive value for your audience.

No pressure at all — if this sounds interesting, simply reply to this email and I would be glad to share a short overview or hop on a quick call.`,
    ctaLabel: "Explore Our Programs",
    ctaUrl: "https://www.fajracademy.io",
  },
  {
    key: "institutional_collab",
    name: "Institutional & Academy Collaboration",
    audience: "Schools, Madrasas & Training Centers",
    badge: "Education",
    description: "Ideal for schools, academies, and educational institutions seeking curriculum or teacher partnerships.",
    subject: "Academic Collaboration Proposal — Fajr Academy & {{company}}",
    preheader: "Partnering to elevate online learning and instructor excellence.",
    greeting: "Dear {{name}},",
    body: `Greetings from <strong>Fajr Academy</strong>.

We are reaching out to connect with the leadership team at <strong>{{company}}</strong> regarding an academic and digital learning collaboration.

At Fajr Academy, we combine structured curricula, rigorous teacher training (TOT), and a dedicated live-class ERP platform to deliver measurable student outcomes. We partner with forward-thinking institutions for:

• <strong>Teacher Training &amp; Certification Workshops</strong>
• <strong>Joint Student Programs &amp; Competitions</strong>
• <strong>Online Curriculum &amp; Digital Classroom Support</strong>

We would welcome the opportunity to share our institutional profile and discuss how we can support <strong>{{company}}</strong>. Please reply directly to this email if you would like us to send over the brochure or schedule a meeting.`,
    ctaLabel: "Learn More About Us",
    ctaUrl: "https://www.fajracademy.io",
  },
  {
    key: "executive_followup",
    name: "Polite Executive Follow-Up",
    audience: "Previous Prospects & Leads",
    badge: "Follow-Up",
    description: "Gentle, high-converting follow-up email to revive unanswered outreach conversations.",
    subject: "Following up — Fajr Academy × {{company}}",
    preheader: "Just checking in on my previous note from Fajr Academy.",
    greeting: "Dear {{name}},",
    body: `I hope you are doing well.

I wanted to gently follow up on my earlier email regarding a potential collaboration between <strong>Fajr Academy</strong> and <strong>{{company}}</strong>. I completely understand how busy schedules can get!

If now is not the right time, please let me know and I will be happy to check back later. Otherwise, if you have 10 minutes this week, I would love to share how we can create real value together.

Looking forward to hearing from you.`,
    ctaLabel: "Schedule a Conversation",
    ctaUrl: "https://www.fajracademy.io",
  },
  {
    key: "custom_letter",
    name: "Custom Business Email",
    audience: "Any Recipient",
    badge: "Blank",
    description: "Clean, executive Fajr Academy letterhead for writing a completely custom message.",
    subject: "Message from Fajr Academy",
    preheader: "Official communication from Fajr Academy.",
    greeting: "Dear {{name}},",
    body: `I hope this message finds you well.

Write your personalized business message here. You can use merge variables like {{name}}, {{company}}, and {{designation}} — they will automatically be replaced for each recipient.

Please feel free to reply directly to this email if you have any questions.`,
    ctaLabel: "",
    ctaUrl: "",
  },
];

export interface MergeContext {
  name?: string;
  company?: string;
  designation?: string;
  senderName?: string;
}

export function applyMergeTags(template: string, ctx: MergeContext): string {
  const safeName = ctx.name?.trim() || "Valued Partner";
  const safeCompany = ctx.company?.trim() || "your organization";
  const safeDesignation = ctx.designation?.trim() || "Team";
  const safeSender = ctx.senderName?.trim() || "Fajr Academy Team";

  return template
    .replace(/\{\{\s*name\s*\}\}/gi, safeName)
    .replace(/\{\{\s*company\s*\}\}/gi, safeCompany)
    .replace(/\{\{\s*designation\s*\}\}/gi, safeDesignation)
    .replace(/\{\{\s*sender_name\s*\}\}/gi, safeSender);
}

/** Converts plain-text newlines into clean HTML paragraphs while preserving inline HTML tags like <strong>, <a>, <ul>. */
export function formatBodyToHtml(rawBody: string): string {
  const trimmed = rawBody.trim();
  if (!trimmed) return "";

  // If the user already wrote block-level HTML (<p>, <div>, <table>, <ul>), keep it as-is
  if (/<(p|div|table|ul|ol|h[1-6])\b/i.test(trimmed)) {
    return trimmed;
  }

  return trimmed
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);

      // Bullet list block starting with • or - or *
      if (lines.length > 0 && lines.every((l) => /^[•\-*]\s+/.test(l))) {
        const items = lines
          .map(
            (l) =>
              `<li style="margin:0 0 8px;color:#27344b;line-height:1.65;">${l.replace(/^[•\-*]\s+/, "")}</li>`
          )
          .join("");
        return `<ul style="margin:0 0 18px;padding-left:20px;">${items}</ul>`;
      }

      return `<p style="margin:0 0 16px;color:#27344b;line-height:1.75;">${lines.join("<br />")}</p>`;
    })
    .join("\n");
}

export interface BuildEmailOptions {
  subject: string;
  preheader?: string;
  greeting?: string;
  body: string;
  ctaLabel?: string;
  ctaUrl?: string;
  senderName?: string;
  senderTitle?: string;
  fromEmail?: string;
  isReply?: boolean;
}

/**
 * Wraps outreach content in a refined, executive B2B HTML layout for Fajr Academy.
 * Designed to look authoritative, clean in Gmail/Outlook/Apple Mail, and invite direct replies.
 */
export function buildMarketingEmailHtml(opts: BuildEmailOptions): string {
  const year = new Date().getFullYear();
  const fromEmail = opts.fromEmail || "info@fajracademy.io";
  const senderName = opts.senderName?.trim() || "Fajr Academy Team";
  const senderTitle = opts.senderTitle?.trim() || "Partnerships & Business Development";
  const greetingHtml = opts.greeting?.trim()
    ? `<p style="margin:0 0 16px;font-size:15px;font-weight:600;color:#0f172a;">${opts.greeting.trim()}</p>`
    : "";
  const formattedBody = formatBodyToHtml(opts.body);

  const ctaBlock =
    opts.ctaLabel?.trim() && opts.ctaUrl?.trim()
      ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 22px;">
          <tr>
            <td align="left" style="border-radius:8px;background:#0A1931;">
              <a href="${opts.ctaUrl.trim()}" target="_blank" rel="noopener noreferrer"
                 style="display:inline-block;padding:13px 28px;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:8px;letter-spacing:0.2px;">
                ${opts.ctaLabel.trim()} &rarr;
              </a>
            </td>
          </tr>
        </table>`
      : "";

  // Compact conversational layout for direct thread replies
  if (opts.isReply) {
    return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1e293b;">
  <div style="max-width:620px;padding:8px 0;font-size:14.5px;line-height:1.7;">
    ${greetingHtml}
    ${formattedBody}
    <div style="margin-top:24px;padding-top:16px;border-top:1px solid #e2e8f0;">
      <p style="margin:0;font-size:14px;font-weight:700;color:#0A1931;">${senderName}</p>
      <p style="margin:2px 0 0;font-size:12.5px;color:#475569;">${senderTitle} &bull; Fajr Academy</p>
      <p style="margin:6px 0 0;font-size:12px;color:#64748b;">
        <a href="mailto:${fromEmail}" style="color:#0A1931;text-decoration:none;">${fromEmail}</a>
        &nbsp;|&nbsp;
        <a href="https://www.fajracademy.io" style="color:#0A1931;text-decoration:none;">www.fajracademy.io</a>
        &nbsp;|&nbsp; +880 1857-381244
      </p>
    </div>
  </div>
</body>
</html>`;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${opts.subject}</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,Helvetica,sans-serif;-webkit-font-smoothing:antialiased;">
  ${
    opts.preheader
      ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${opts.preheader}</div>`
      : ""
  }
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f3f5f9;padding:32px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
               style="max-width:620px;background-color:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 8px 28px rgba(10,25,49,0.06);">

          <!-- Top Accent Bar -->
          <tr>
            <td style="height:4px;background:linear-gradient(90deg,#0A1931 0%,#1d4ed8 55%,#d97706 100%);font-size:0;line-height:0;">&nbsp;</td>
          </tr>

          <!-- Executive Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#0A1931 0%,#142d55 100%);padding:26px 36px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="left" valign="middle">
                    <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:700;color:#ffffff;letter-spacing:0.4px;">
                      Fajr Academy
                    </p>
                    <p style="margin:4px 0 0;font-size:11px;color:#93c5fd;text-transform:uppercase;letter-spacing:2px;font-weight:600;">
                      Global Online Education &amp; Partnerships
                    </p>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;padding:5px 11px;border-radius:999px;background:rgba(255,255,255,0.12);border:1px solid rgba(255,255,255,0.2);color:#e2e8f0;font-size:11px;font-weight:600;">
                      Official Business Mail
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding:34px 36px 26px;font-size:15px;color:#27344b;line-height:1.75;">
              ${greetingHtml}
              ${formattedBody}
              ${ctaBlock}

              <!-- Executive Signature Block -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
                     style="margin-top:28px;padding-top:20px;border-top:1px solid #e5e9f2;">
                <tr>
                  <td>
                    <p style="margin:0 0 2px;font-size:13px;color:#64748b;">Warm regards,</p>
                    <p style="margin:4px 0 0;font-size:15px;font-weight:700;color:#0A1931;">${senderName}</p>
                    <p style="margin:2px 0 0;font-size:13px;color:#475569;">${senderTitle}</p>
                    <p style="margin:8px 0 0;font-size:12.5px;color:#64748b;">
                      <strong>Fajr Academy</strong> &bull;
                      <a href="mailto:${fromEmail}" style="color:#1d4ed8;text-decoration:none;">${fromEmail}</a> &bull;
                      <a href="https://www.fajracademy.io" style="color:#1d4ed8;text-decoration:none;">www.fajracademy.io</a>
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#f8fafc;padding:18px 36px 22px;border-top:1px solid #e2e8f0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="font-size:11.5px;color:#64748b;line-height:1.6;">
                    You can reply directly to this email (<a href="mailto:${fromEmail}" style="color:#0A1931;text-decoration:none;font-weight:600;">${fromEmail}</a>) — our team reads and responds personally.<br />
                    Phone: <a href="tel:+8801857381244" style="color:#475569;text-decoration:none;">+880 1857-381244</a>
                    &nbsp;&bull;&nbsp;
                    &copy; ${year} Fajr Academy. All rights reserved.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildMarketingEmailText(opts: BuildEmailOptions): string {
  const lines: string[] = [];
  if (opts.greeting?.trim()) lines.push(opts.greeting.trim(), "");
  const plainBody = opts.body
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .trim();
  lines.push(plainBody);
  if (opts.ctaLabel?.trim() && opts.ctaUrl?.trim()) {
    lines.push("", `${opts.ctaLabel.trim()}: ${opts.ctaUrl.trim()}`);
  }
  lines.push(
    "",
    "Warm regards,",
    opts.senderName?.trim() || "Fajr Academy Team",
    `${opts.senderTitle?.trim() || "Partnerships & Business Development"} — Fajr Academy`,
    `${opts.fromEmail || "info@fajracademy.io"} | https://www.fajracademy.io`
  );
  return lines.join("\n");
}
