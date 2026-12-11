export function isValidEmail(value) {
  const email = formatEmail(value);
  return email.length < 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function formatEmail(value) {
  return String(value || '').trim().toLowerCase();
}

export function escapeHtml(value) {
  return String(value || '')
    .replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

export function linkify(escaped) {
  return escaped.replace(
    /(https?:\/\/[^\s<]+)/g,
    '<a href="$1" style="color:#0F766E;text-decoration:underline">$1</a>'
  );
}

export function renderEmail({
  brand = 'SRLeague',
  title = 'SRLeague',
  subtitle = '',
  bodyText = '',
  ctaLabel = 'Open SRLeague',
  ctaUrl = 'https://www.catalyst-smart-classroom.me/',
  name = '',
}) {
  const safeBody = linkify(escapeHtml(bodyText).replaceAll('{{name}}', escapeHtml(name || 'there')));
  const safeTitle = escapeHtml(String(title).replaceAll('{{name}}', name || 'there'));
  const safeSubtitle = escapeHtml(subtitle);
  const safeCta = escapeHtml(ctaLabel);
  const href = /^https?:\/\//.test(ctaUrl) ? ctaUrl : 'https://www.catalyst-smart-classroom.me/';
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F7F4EE;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F7F4EE;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FDFBF7;border-radius:16px;overflow:hidden;border:1px solid #E7E1D6;">
        <tr><td style="background:#0F766E;padding:28px 24px;color:#FDFBF7;font-family:Georgia,serif;">
          <div style="font-size:13px;letter-spacing:.12em;text-transform:uppercase;opacity:.85">${escapeHtml(brand)}</div>
          <div style="font-size:28px;line-height:1.2;margin-top:8px;">${safeTitle}</div>
          ${safeSubtitle ? `<div style="margin-top:8px;font-family:Arial,sans-serif;font-size:14px;opacity:.9">${safeSubtitle}</div>` : ''}
        </td></tr>
        <tr><td style="padding:24px;font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#1F1B16;">
          ${safeBody.replaceAll('\n', '<br>')}
          <div style="margin-top:24px;">
            <a href="${href}" style="display:inline-block;background:#0F766E;color:#FDFBF7;text-decoration:none;padding:12px 18px;border-radius:8px;font-weight:600;">${safeCta}</a>
          </div>
        </td></tr>
        <tr><td style="padding:16px 24px 24px;font-family:Arial,sans-serif;font-size:12px;line-height:1.5;color:#7B7266;">
          SRLeague (SRL) · Bangladesh<br>
          <a href="https://www.catalyst-smart-classroom.me/" style="color:#0F766E;">Website</a>
          · <a href="https://www.youtube.com/@CodeWithPritom-360" style="color:#0F766E;">YouTube</a><br>
          © ${new Date().getFullYear()} SRLeague. All rights reserved.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
