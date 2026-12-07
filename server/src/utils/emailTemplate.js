// A plain, safe HTML email with one button. Every value that comes from a person or
// the database goes through escapeHtml, so a name like <script> cannot inject markup.
export const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Email clients ignore most CSS, so this uses inline styles and a table.
export function buttonEmail({ heading, paragraphs, buttonLabel, buttonUrl, footnote }) {
  const body = paragraphs.map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:#1e293b">${escapeHtml(p)}</p>`).join('');
  return `<!doctype html><html><body style="margin:0;padding:24px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:12px;padding:32px">
<tr><td>
<p style="margin:0 0 20px;font-size:18px;font-weight:700;color:#1d4ed8">VyaparFlow</p>
<h1 style="margin:0 0 16px;font-size:20px;color:#0f172a">${escapeHtml(heading)}</h1>
${body}
<p style="margin:22px 0"><a href="${escapeHtml(buttonUrl)}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:12px 22px;border-radius:8px">${escapeHtml(buttonLabel)}</a></p>
<p style="margin:0;font-size:12px;line-height:1.5;color:#64748b">${escapeHtml(footnote)}</p>
</td></tr></table></td></tr></table></body></html>`;
}
