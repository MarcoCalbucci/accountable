// Shared sample data for the three mockups. Today is Sunday, Dec 6, 2026.
// The figures add up: open stage totals make the open pipeline, the six
// months of wins make the Won column, and late deals match the cards.

const STAGES = [
  { key: "new", name: "New", prob: 10 },
  { key: "qualified", name: "Qualified", prob: 25 },
  { key: "proposal", name: "Proposal", prob: 50 },
  { key: "negotiation", name: "Negotiation", prob: 75 },
  { key: "won", name: "Won", prob: 100 },
  { key: "lost", name: "Lost", prob: 0 },
];

const DEALS = {
  new: [
    { name: "Fleet telematics pilot", org: "Northwind Logistics", value: 24000, prob: 10, date: "Jan 28, 2027" },
    { name: "Clinic scheduling suite", org: "Brightwater Health", value: 32000, prob: 10, date: "Mar 3, 2027" },
    { name: "Warehouse sensors", org: "Harbor Cold Storage", value: 18000, prob: 10, date: "Feb 12, 2027" },
    { name: "Training licences", org: "Oakridge Academy", value: 14500, prob: 10, date: "Feb 20, 2027" },
    { name: "Till upgrade", org: "Juniper Market", value: 9500, prob: 10, date: "Jan 15, 2027" },
  ],
  qualified: [
    { name: "Patient portal", org: "Brightwater Health", value: 52000, prob: 25, date: "Feb 26, 2027" },
    { name: "Kiln monitoring", org: "Redstone Ceramics", value: 46000, prob: 25, date: "Jan 20, 2027" },
    { name: "Route optimisation", org: "Swiftline Couriers", value: 38000, prob: 25, date: "Dec 1, 2026", late: 5 },
    { name: "Inventory sync", org: "Juniper Market", value: 18000, prob: 25, date: "Jan 9, 2027" },
  ],
  proposal: [
    { name: "ERP connector", org: "Atlas Machining", value: 64000, prob: 50, date: "Dec 18, 2026" },
    { name: "Payroll module", org: "Pinecrest Builders", value: 45000, prob: 60, date: "Jan 30, 2027", byHand: true },
    { name: "Cold chain alerts", org: "Harbor Cold Storage", value: 42000, prob: 50, date: "Nov 27, 2026", late: 9 },
    { name: "Campus Wi-Fi analytics", org: "Oakridge Academy", value: 35000, prob: 50, date: "Jan 22, 2027" },
  ],
  negotiation: [
    { name: "Annual renewal", org: "Acme Freight", value: 78000, prob: 75, date: "Dec 22, 2026" },
    { name: "Booking analytics", org: "Meridian Hotels", value: 56000, prob: 75, date: "Nov 30, 2026", late: 6 },
    { name: "Lab data platform", org: "Vela Biotech", value: 40000, prob: 75, date: "Nov 20, 2026", late: 16 },
  ],
  won: [
    { name: "Booking engine", org: "Meridian Hotels", value: 48000, date: "Dec 2, 2026" },
    { name: "Warehouse WMS", org: "Atlas Machining", value: 41500, date: "Nov 24, 2026" },
    { name: "Site survey tool", org: "Pinecrest Builders", value: 33000, date: "Nov 10, 2026" },
    { name: "Fleet tracking", org: "Acme Freight", value: 39000, date: "Oct 28, 2026" },
  ],
  lost: [
    { name: "Fleet GPS", org: "Swiftline Couriers", value: 30000, date: "Dec 3, 2026" },
    { name: "Analytics add-on", org: "Redstone Ceramics", value: 22000, date: "Oct 14, 2026" },
  ],
};

// Columns show every open deal; Won and Lost cover the last 6 months.
const COLUMN_TOTALS = {
  won: { count: 10, value: 321000 },
  lost: { count: 4, value: 118000 },
};

const MONTHS = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const REVENUE_WON = [38000, 52500, 41000, 67000, 74500, 48000];
const DEALS_WON = [1, 2, 1, 2, 3, 1];
const DEALS_LOST = [1, 0, 1, 1, 0, 1];

const FUNNEL = [
  { key: "new", name: "New", count: 26, value: 940000 },
  { key: "qualified", name: "Qualified", count: 22, value: 812000 },
  { key: "proposal", name: "Proposal", count: 17, value: 655000 },
  { key: "negotiation", name: "Negotiation", count: 13, value: 498500 },
  { key: "won", name: "Won", count: 10, value: 321000 },
];

const FOLLOW_UPS = {
  overdue: [
    { text: "Send the revised quote", link: "Cold chain alerts", days: 9 },
    { text: "Call back about the legal review", link: "Lab data platform", days: 4 },
    { text: "Email the onboarding plan", link: "Jane Park", days: 1 },
  ],
  soon: [
    { text: "Confirm the pilot scope", link: "Fleet telematics pilot", when: "Today" },
    { text: "Prepare the demo for their finance team", link: "Patient portal", when: "Dec 8" },
    { text: "Check the budget sign-off", link: "Annual renewal", when: "Dec 10" },
    { text: "Send the case study", link: "Sam Ortega", when: "Dec 15" },
  ],
};

const RECENT = [
  { type: "move", text: "Moved from Proposal to Negotiation", link: "Annual renewal", when: "Dec 6, 11:20 AM" },
  { type: "call", text: "Talked through the rollout dates", link: "Maria Chen", when: "Dec 5, 4:10 PM" },
  { type: "email", text: "Sent the pricing summary", link: "Kiln monitoring", when: "Dec 5, 9:45 AM" },
  { type: "move", text: "Moved from Negotiation to Lost", link: "Fleet GPS", when: "Dec 3, 2:00 PM" },
  { type: "move", text: "Moved from Negotiation to Won", link: "Booking engine", when: "Dec 2, 10:30 AM" },
  { type: "note", text: "Budget approved for Q1", link: "Payroll module", when: "Dec 1, 3:15 PM" },
];

const fmt = (n) => "$" + Math.round(n).toLocaleString("en-US");
const fmtK = (n) => "$" + Math.round(n / 1000) + "k";

function stageTotals(key) {
  if (COLUMN_TOTALS[key]) return { ...COLUMN_TOTALS[key], expected: null };
  const deals = DEALS[key];
  return {
    count: deals.length,
    value: deals.reduce((s, d) => s + d.value, 0),
    expected: deals.reduce((s, d) => s + (d.value * d.prob) / 100, 0),
  };
}

const OPEN = ["new", "qualified", "proposal", "negotiation"];
const OPEN_TOTALS = OPEN.map(stageTotals).reduce(
  (a, t) => ({ count: a.count + t.count, value: a.value + t.value, expected: a.expected + t.expected }),
  { count: 0, value: 0, expected: 0 }
);
const LATE = OPEN.flatMap((k) => DEALS[k]).filter((d) => d.late);
const LATE_VALUE = LATE.reduce((s, d) => s + d.value, 0);

// Simple SVG charts, so the mockups need nothing but a browser.
function lineChart({ w = 640, h = 220, stroke, fill, dot = stroke, grid = "#E3EAEC", label = "#4F6D77" }) {
  const pad = { l: 52, r: 16, t: 16, b: 30 };
  const max = 80000;
  const x = (i) => pad.l + (i * (w - pad.l - pad.r)) / (MONTHS.length - 1);
  const y = (v) => pad.t + (1 - v / max) * (h - pad.t - pad.b);
  let s = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" preserveAspectRatio="none" style="overflow:visible">`;
  [0, 20000, 40000, 60000, 80000].forEach((v) => {
    s += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke="${grid}"/>`;
    s += `<text x="${pad.l - 10}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="${label}" font-family="JetBrains Mono">${v ? fmtK(v) : "$0"}</text>`;
  });
  const pts = REVENUE_WON.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  if (fill) s += `<polygon points="${x(0)},${y(0)} ${pts} ${x(5)},${y(0)}" fill="${fill}"/>`;
  s += `<polyline points="${pts}" fill="none" stroke="${stroke}" stroke-width="2.5" stroke-linejoin="round"/>`;
  REVENUE_WON.forEach((v, i) => {
    s += `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="#fff" stroke="${dot}" stroke-width="2.5"/>`;
    s += `<text x="${x(i)}" y="${h - 8}" text-anchor="middle" font-size="12" fill="${label}" font-family="Instrument Sans">${MONTHS[i]}</text>`;
  });
  return s + "</svg>";
}

function barChart({ w = 640, h = 200, won, lost, grid = "#E3EAEC", label = "#4F6D77" }) {
  const pad = { l: 52, r: 16, t: 12, b: 30 };
  const max = 3;
  const slot = (w - pad.l - pad.r) / MONTHS.length;
  const bw = Math.min(26, slot / 3.2);
  const y = (v) => pad.t + (1 - v / max) * (h - pad.t - pad.b);
  let s = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" preserveAspectRatio="none">`;
  [0, 1, 2, 3].forEach((v) => {
    s += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke="${grid}"/>`;
    s += `<text x="${pad.l - 10}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="${label}" font-family="JetBrains Mono">${v}</text>`;
  });
  MONTHS.forEach((m, i) => {
    const cx = pad.l + slot * i + slot / 2;
    const r = (vx, v, c) => (v ? `<rect x="${vx}" y="${y(v)}" width="${bw}" height="${y(0) - y(v)}" rx="4" fill="${c}"/>` : "");
    s += r(cx - bw - 2, DEALS_WON[i], won) + r(cx + 2, DEALS_LOST[i], lost);
    s += `<text x="${cx}" y="${h - 8}" text-anchor="middle" font-size="12" fill="${label}" font-family="Instrument Sans">${m}</text>`;
  });
  return s + "</svg>";
}

// A few lucide icons, drawn inline.
const ICON_PATHS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  pipeline: '<path d="M6 5v11M12 5v6M18 5v14"/>',
  deals: '<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8M12 18V6"/>',
  contacts: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  orgs: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18ZM6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2M10 6h4M10 10h4M10 14h4M10 18h4"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
  call: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 5L2 7"/>',
  note: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8"/>',
  move: '<path d="M5 12h14M12 5l7 7-7 7"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  pencil: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
};
const icon = (name, style = "") => `<svg class="ico" viewBox="0 0 24 24" style="${style}">${ICON_PATHS[name]}</svg>`;

const NAV = [
  ["dashboard", "Dashboard", "Dashboard"],
  ["pipeline", "Pipeline", "Pipeline"],
  ["deals", "Deals", "Deals"],
  ["contacts", "Contacts", "Contacts"],
  ["orgs", "Organizations", "Orgs"],
];

function greeting() {
  return { date: "SUNDAY, DEC 6, 2026", hello: "Good evening" };
}
