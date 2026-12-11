const SQLI = [
  /\bunion\b[\s\S]{0,40}\bselect\b/i,
  /\bor\b\s+\d+\s*=\s*\d+/i,
  /'\s*or\s*'[^']*'\s*=\s*'/i,
  /\b(drop|alter|truncate)\b\s+(table|database)\b/i,
  /\binformation_schema\b/i,
  /\b(pg_sleep|benchmark|sleep)\s*\(/i,
  /;\s*shutdown\b/i,
];

const XSS = [
  /<script\b/i,
  /javascript\s*:/i,
  /\bon(error|load|click|mouseover)\s*=/i,
  /<iframe\b/i,
  /document\.cookie/i,
];

const TRAVERSAL = [
  /\.\.[/\\]/,
  /\/etc\/passwd/i,
  /\b\.env\b/i,
  /\.git(\/|\\)/i,
  /\b(wp-admin|phpmyadmin|xmlrpc\.php)\b/i,
];

const SCANNERS = /sqlmap|nikto|nmap|dirbuster|masscan|acunetix|nessus|wpscan|gobuster|burpsuite|zgrab|nuclei/i;

const hits = new Map();

export function clientIpFrom(headers) {
  const forwarded = headers['x-forwarded-for'] || headers.get?.('x-forwarded-for') || '';
  const raw = Array.isArray(forwarded) ? forwarded[0] : String(forwarded);
  return raw.split(',')[0].trim() || 'unknown';
}

function push(findings, threatType, severity) {
  findings.push({ threatType, severity });
}

export function inspectInput({ url = '', userAgent = '', body = '', countRate = true, ip = '' }) {
  const findings = [];
  const haystack = `${url}\n${typeof body === 'string' ? body : JSON.stringify(body || '')}`.slice(0, 8000);
  const agent = String(userAgent || '');

  if (SCANNERS.test(agent)) push(findings, 'scanner', 'CRITICAL');
  if (TRAVERSAL.some((pattern) => pattern.test(haystack))) push(findings, 'path-traversal', 'CRITICAL');
  if (SQLI.some((pattern) => pattern.test(haystack))) push(findings, 'sqli', 'HIGH');
  if (XSS.some((pattern) => pattern.test(haystack))) push(findings, 'xss', 'HIGH');

  if (countRate && ip) {
    const now = Date.now();
    const prev = (hits.get(ip) || []).filter((stamp) => now - stamp < 60 * 1000);
    prev.push(now);
    hits.set(ip, prev);
    if (prev.length > 180) push(findings, 'rate-abuse', 'HIGH');
    else if (prev.length > 90) push(findings, 'rate-abuse', 'MEDIUM');
  }

  const rank = { LOW: 1, MEDIUM: 2, HIGH: 3, CRITICAL: 4 };
  findings.sort((a, b) => rank[b.severity] - rank[a.severity]);
  return findings;
}

export function decideAction(findings, { blocked = false, lockdown = false, dataShield = false } = {}) {
  if (blocked) return { action: 'BLOCKED', threatType: 'blacklist', severity: 'HIGH' };
  if (lockdown) return { action: 'BLOCKED', threatType: 'lockdown', severity: 'CRITICAL' };
  if (!findings.length) return { action: 'LOGGED', threatType: '', severity: 'LOW' };
  const top = findings[0];
  const block =
    top.severity === 'CRITICAL' ||
    top.severity === 'HIGH' ||
    (dataShield && top.severity === 'MEDIUM');
  return { action: block ? 'BLOCKED' : 'LOGGED', threatType: top.threatType, severity: top.severity };
}

export function snippet(value) {
  return String(value || '').replace(/\s+/g, ' ').slice(0, 180);
}
