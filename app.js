/* ============================================================================
   PT SURYA PACKAGING SENTOSA — PRODUCTION & COST WEB SYSTEM (FULL APP.JS)
============================================================================ */

const firebaseConfig = {
  apiKey: "AIzaSyAkl6UqQCxlh4PidFkBeHLhVDA1JWZA9uM",
  authDomain: "gerry-d4486.firebaseapp.com",
  databaseURL: "https://gerry-d4486-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "gerry-d4486",
  storageBucket: "gerry-d4486.firebasestorage.app",
  messagingSenderId: "1038156132962",
  appId: "1:1038156132962:web:c10bc689894abd1304573b",
  measurementId: "G-EBD30SKPT6"
};

const STORAGE_KEYS = {
  lang: "sps_lang",
  dailyReports: "sps_daily_reports_v2",
  catalog: "sps_catalog_v2",
  config: "sps_config_v2"
};

let db = null;
let isApplyingRemote = false;
let saveConfigTimer = null;

if (typeof firebase !== "undefined") {
  if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
  db = firebase.firestore();
}

const I18N = {
  en: {
    brandSub: "Stretch Film MES",
    menuHomeAccess: "Home & Access",
    subHome: "Home",
    menuProductionDept: "Production Dept",
    subExecSim: "Executive & Simulation",
    subFormCost: "Formulation & Costing",
    subOpsSpecs: "Operations & Specs",
    menuPpicDept: "PPIC Dept",
    menuQcDept: "QC Dept",
    deptEmptyNote: "No sub-menus configured yet.",
    pageHome: ["PT. Surya Packaging Sentosa", ""],
    pageDashboard: "Dashboard",
    pageDashboardMeta: ["Master Executive Dashboard", "Production Monitoring, Efficiency, OEE & Live Cost"],
    pageSimulation: "Simulation Calculator",
    pageSimulationMeta: ["What-If Simulation Calculator", "Price Simulation, QC Targets & Financial Projection"],
    pageForm3L: "Formulation 3L (ABC)",
    pageForm3LMeta: ["Formulation 3L (ABC)", "3-Layer Structure Setup, Create Product & Layer Modification"],
    pageForm5L: "Formulation 5L (CABAC)",
    pageForm5LMeta: ["Formulation 5L (CABAC)", "5-Layer Structure Setup, Create Product & Layer Modification"],
    pageCost: "Production Cost",
    pageCostMeta: ["Production Cost Calculator", "Raw Material Prices, Conversion/FOH & Price Recommendations"],
    pageCatalog: "Formula Catalog",
    pageCatalogMeta: ["Formula Catalog", "Saved Outputs from Formulation 3L (ABC) & 5L (CABAC) + QC"],
    pageDailyReport: "Daily Report",
    pageDailyReportMeta: ["Daily Production & Capacity Report", "Multi-Product Shift Logs, Lost Time, DT & Power"],
    pageCapacity: "Capacity & Specs",
    pageCapacityMeta: ["Capacity & Specifications", "L1–L4 Line Database, 1.730 kVA Projection & XHD-65/90/65-1850 Specs"],
    sidebarActiveFormLabel: "Daily Capacity",
    costPrefix: "Cost",
    active3L: "Active: 3 Layer (ABC)",
    active5L: "Active: 5 Layer (CABAC)",
    layer3L: "3 Layer (ABC)",
    layer5L: "5 Layer (CABAC)",
    syncActive: "Formula Sync Active",
    syncSaving: "Saving...",
    syncSynced: "Firestore Synced",
    syncError: "Saved Locally (Cloud Error)",
    syncLocal: "Local Storage Mode",
    syncRules: "Local Storage (Check Rules)",
    btnOpenDash: "🔒 Open Dashboard",
    btnOpenSim: "🔒 Simulation Calculator",
    lockedBadge: "🔒 Locked",
    unlockedBadge: "🔓 Unlocked",
    lblEnterPw: "Enter Password"
  },
  id: {
    brandSub: "MES Stretch Film",
    menuHomeAccess: "Beranda & Akses",
    subHome: "Beranda",
    menuProductionDept: "Dept Produksi",
    subExecSim: "Eksekutif & Simulasi",
    subFormCost: "Formulasi & Biaya",
    subOpsSpecs: "Operasional & Spesifikasi",
    menuPpicDept: "Dept PPIC",
    menuQcDept: "Dept QC",
    deptEmptyNote: "Sub-menu belum diatur.",
    pageHome: ["PT. Surya Packaging Sentosa", ""],
    pageDashboard: "Dasbor",
    pageDashboardMeta: ["Dasbor Eksekutif Utama", "Monitoring Produksi, Efisiensi, OEE & Biaya Live"],
    pageSimulation: "Kalkulator Simulasi",
    pageSimulationMeta: ["Kalkulator Simulasi What-If", "Simulasi Harga, Target QC & Proyeksi Finansial"],
    pageForm3L: "Formulasi 3L (ABC)",
    pageForm3LMeta: ["Formulasi 3L (ABC)", "Pengaturan Struktur 3-Layer, Buat Produk & Modifikasi Layer"],
    pageForm5L: "Formulasi 5L (CABAC)",
    pageForm5LMeta: ["Formulasi 5L (CABAC)", "Pengaturan Struktur 5-Layer, Buat Produk & Modifikasi Layer"],
    pageCost: "Biaya Produksi",
    pageCostMeta: ["Kalkulator Biaya Produksi", "Harga Bahan Baku, Konversi/FOH & Rekomendasi Harga"],
    pageCatalog: "Katalog Formulasi",
    pageCatalogMeta: ["Katalog Formulasi", "Output Tersimpan dari Formulasi 3L (ABC) & 5L (CABAC) + QC"],
    pageDailyReport: "Laporan Harian",
    pageDailyReportMeta: ["Laporan Produksi & Kapasitas Harian", "Log Shift Multi-Produk, Lost Time, DT & Daya"],
    pageCapacity: "Kapasitas & Spek",
    pageCapacityMeta: ["Kapasitas & Spesifikasi", "Database Line L1–L4, Proyeksi 1.730 kVA & Spek XHD-65/90/65-1850"],
    sidebarActiveFormLabel: "Kapasitas Harian",
    costPrefix: "Biaya",
    active3L: "Aktif: 3 Layer (ABC)",
    active5L: "Aktif: 5 Layer (CABAC)",
    layer3L: "3 Layer (ABC)",
    layer5L: "5 Layer (CABAC)",
    syncActive: "Sinkronisasi Formulasi Aktif",
    syncSaving: "Menyimpan...",
    syncSynced: "Tersinkron Firestore",
    syncError: "Tersimpan Lokal (Error Cloud)",
    syncLocal: "Mode Penyimpanan Lokal",
    syncRules: "Mode Lokal (Cek Rules)",
    btnOpenDash: "🔒 Buka Dasbor",
    btnOpenSim: "🔒 Kalkulator Simulasi",
    lockedBadge: "🔒 Terkunci",
    unlockedBadge: "🔓 Terbuka",
    lblEnterPw: "Masukkan Kata Sandi"
  }
};

let currentLang = localStorage.getItem(STORAGE_KEYS.lang) || "en";
const t = (key) => I18N[currentLang]?.[key] ?? I18N.en[key] ?? key;

function getPageMeta(pageId) {
  if (pageId === "page-home") return t("pageHome");
  const map = {
    "page-dashboard": "pageDashboardMeta",
    "page-simulasi": "pageSimulationMeta",
    "page-formulasi-3l": "pageForm3LMeta",
    "page-formulasi-5l": "pageForm5LMeta",
    "page-hpp": "pageCostMeta",
    "page-database-qc": "pageCatalogMeta",
    "page-daily-report": "pageDailyReportMeta",
    "page-kapasitas": "pageCapacityMeta"
  };
  return t(map[pageId] || "pageHome");
}

function hideHomeSections() {
  const hideEl = (el) => {
    if (el) el.style.display = "none";
  };

  document.querySelectorAll("#page-home [data-i18n='homeLockedCount']").forEach((el) => {
    const bubble = el.closest(".hero-pill, .hero-stat, .stat-pill, .mini-card, .kpi-pill, .badge-card, div");
    if (bubble && bubble.id !== "page-home") hideEl(bubble);
  });

  const pwTitle = document.querySelector("#page-home [data-i18n='homePwTitle']");
  if (pwTitle) {
    const block = pwTitle.closest(".card, .section, .panel, .grid-col") || pwTitle.parentElement;
    hideEl(block);
    let next = block?.nextElementSibling;
    while (next) {
      hideEl(next);
      next = next.nextElementSibling;
    }
  }

  const openTitle = document.querySelector("#page-home [data-i18n='homeOpenTitle']");
  if (openTitle) {
    const block = openTitle.closest(".card, .section, .panel, .grid-col") || openTitle.parentElement;
    hideEl(block);
    let next = block?.nextElementSibling;
    while (next) {
      hideEl(next);
      next = next.nextElementSibling;
    }
  }
}

const PROTECTED_PAGES = ["page-dashboard", "page-simulasi", "page-hpp"];
const MENU_PASSWORD = "Spsfilm123";
let unlockedPages = {};
let pendingProtectedPage = null;

const PRE_RUN_SIMULATION_SHIFTS = [
  { shift: 1, operator: "ANDI PRATAMA", helper: "RIKI SAPUTRA", product: "Hand Roll Stretch Film (17µm)", gross: 2.5, core: 0.5, qty: 620, runtime: 450, mode: "SIMULATION" },
  { shift: 2, operator: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", product: "Machine Roll Stretch Film (23µm)", gross: 16.2, core: 1.2, qty: 118, runtime: 465, mode: "SIMULATION" },
  { shift: 3, operator: "EKO SUSANTO", helper: "WAHYU HIDAYAT", product: "Baby Roll Stretch Film (15µm)", gross: 1.2, core: 0.25, qty: 1180, runtime: 450, mode: "SIMULATION" }
];

const BASE_RECIPES = [
  "0. RnD Custom",
  "1. Standard Hand (15-20 µm)",
  "2. Stiff Holding (15-23 µm)",
  "3. Thin Down-Gauge (10-12 µm)",
  "4. Super Pre-Stretch (17-25 µm)",
  "5. Economy / Filler (17-25 µm)"
];

const RESIN_LIST = [
  { key: "c4", name: "LLDPE C4 (Butene) — Base Resin", price: 17500 },
  { key: "c6", name: "LLDPE C6 (Hexene) — High Toughness", price: 18800 },
  { key: "mlldpe", name: "mLLDPE (Metallocene) — Elastic & Puncture", price: 21500 },
  { key: "cling", name: "Cling Masterbatch / PIB — Tack Agent", price: 24500 },
  { key: "filler", name: "Filler CaCO3 / Oxo-Bio — Core Layer B", price: 9500 }
];

const RECIPE_PRESETS = {
  "1. Standard Hand (15-20 µm)": { c4: [0.75, 0.65, 0.75], c6: [0.20, 0.30, 0.25], mlldpe: [0.00, 0.05, 0.00], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.00, 0.00] },
  "2. Stiff Holding (15-23 µm)": { c4: [0.80, 0.75, 0.80], c6: [0.15, 0.25, 0.20], mlldpe: [0.00, 0.00, 0.00], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.00, 0.00] },
  "3. Thin Down-Gauge (10-12 µm)": { c4: [0.45, 0.00, 0.45], c6: [0.35, 0.55, 0.35], mlldpe: [0.15, 0.45, 0.20], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.00, 0.00] },
  "4. Super Pre-Stretch (17-25 µm)": { c4: [0.35, 0.00, 0.35], c6: [0.00, 0.30, 0.00], mlldpe: [0.60, 0.70, 0.65], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.00, 0.00] },
  "5. Economy / Filler (17-25 µm)": { c4: [0.75, 0.60, 0.75], c6: [0.20, 0.25, 0.25], mlldpe: [0.00, 0.00, 0.00], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.15, 0.00] }
};

const LINES_DB = [
  { name: "Line 1", status: "ACTIVE", model: "XHD-65/90/65-1850", layer: "CBA / CABAC", width: 1500, maxCap: 350, activeOut: 250, kw: 145, hours: 572, waste: 0.02, operators: 12, indirect: 31000000, maint: 12500000, depr: 45000000, overhead: 8500000, pack: 4200 },
  { name: "Line 2", status: "PLANNED", model: "XHD-65/90/65-1850 (Plan)", layer: "CBA / CABAC", width: 1500, maxCap: 350, activeOut: 340, kw: 145, hours: 572, waste: 0.018, operators: 12, indirect: 31000000, maint: 11000000, depr: 48000000, overhead: 8500000, pack: 4200 },
  { name: "Line 3", status: "PLANNED", model: "CABAC 5-Layer (Plan)", layer: "CABAC (5-Layer)", width: 1500, maxCap: 350, activeOut: 340, kw: 145, hours: 572, waste: 0.015, operators: 9, indirect: 25000000, maint: 9500000, depr: 52000000, overhead: 7500000, pack: 4000 },
  { name: "Line 4", status: "PLANNED", model: "CABAC 2000mm (Plan)", layer: "CABAC (5-Layer)", width: 2000, maxCap: 450, activeOut: 430, kw: 180, hours: 572, waste: 0.012, operators: 9, indirect: 28000000, maint: 14000000, depr: 65000000, overhead: 9500000, pack: 3900 }
];

const PRODUCT_CATALOG = [
  "Hand Roll Stretch Film (17µm)",
  "Machine Roll Stretch Film (23µm)",
  "Down-Gauge Film (12µm)",
  "Super Pre-Stretch Film (20µm)",
  "Economy / Filler Film (18µm)",
  "Baby Roll Stretch Film (15µm)"
];

function cloneMatrix(src) {
  const out = {};
  RESIN_LIST.forEach((r) => {
    const arr = Array.isArray(src?.[r.key]) ? src[r.key] : [0, 0, 0];
    out[r.key] = [Number(arr[0]) || 0, Number(arr[1]) || 0, Number(arr[2]) || 0];
  });
  return out;
}

function makeReportUid(r) {
  return r._uid || r._id || `${r.date || ""}|${r.line || ""}|${r.shift || 0}|${r.spk || ""}|${r.createdAt || Math.random()}`;
}

const DEFAULT_REPORTS = [
  { _uid: "seed-1215-1", date: "2026-12-15", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1215-01", product: "Hand Roll Stretch Film (17µm)", gross: 2.5, core: 0.5, qty: 620, waste: 32, runtime: 450, procLt: 15, coLt: 15, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.42, problem: "Startup & roll tension adjustment", createdAt: 1 },
  { _uid: "seed-1215-2", date: "2026-12-15", line: "Line 1", shift: 2, coord: "HENDRI WIJAYA", op: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", spk: "SPK-1215-02", product: "Machine Roll Stretch Film (23µm)", gross: 16.2, core: 1.2, qty: 118, waste: 38, runtime: 465, procLt: 5, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Normal, gauge change to 23µm", createdAt: 2 },
  { _uid: "seed-1215-3", date: "2026-12-15", line: "Line 1", shift: 3, coord: "RAYA KUSUMA", op: "EKO SUSANTO", helper: "WAHYU HIDAYAT", spk: "SPK-1215-03", product: "Hand Roll Stretch Film (17µm)", gross: 2.5, core: 0.5, qty: 650, waste: 30, runtime: 470, procLt: 10, coLt: 0, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.40, problem: "Smooth operation", createdAt: 3 },
  { _uid: "seed-1216-1", date: "2026-12-16", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1216-01", product: "Down-Gauge Film (12µm)", gross: 2.1, core: 0.5, qty: 690, waste: 48, runtime: 420, procLt: 20, coLt: 20, maintDt: 20, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.45, problem: "Die lip cleaning & screen change", createdAt: 4 },
  { _uid: "seed-1216-2", date: "2026-12-16", line: "Line 1", shift: 2, coord: "HENDRI WIJAYA", op: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", spk: "SPK-1216-02", product: "Super Pre-Stretch Film (20µm)", gross: 15.8, core: 1.2, qty: 122, waste: 29, runtime: 460, procLt: 10, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.42, problem: "Stable operation", createdAt: 5 },
  { _uid: "seed-1216-3", date: "2026-12-16", line: "Line 1", shift: 3, coord: "RAYA KUSUMA", op: "EKO SUSANTO", helper: "WAHYU HIDAYAT", spk: "SPK-1216-03", product: "Economy / Filler Film (18µm)", gross: 2.6, core: 0.5, qty: 610, waste: 52, runtime: 435, procLt: 25, coLt: 20, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.43, problem: "Edge trim tear at high speed", createdAt: 6 },
  { _uid: "seed-1217-1", date: "2026-12-17", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1217-01", product: "Hand Roll Stretch Film (17µm)", gross: 2.5, core: 0.5, qty: 660, waste: 30, runtime: 465, procLt: 5, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Normal operation", createdAt: 7 },
  { _uid: "seed-1217-2", date: "2026-12-17", line: "Line 1", shift: 2, coord: "HENDRI WIJAYA", op: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", spk: "SPK-1217-02", product: "Machine Roll Stretch Film (23µm)", gross: 16.2, core: 1.2, qty: 125, waste: 34, runtime: 460, procLt: 5, coLt: 0, maintDt: 15, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.40, problem: "Chill roll temp check", createdAt: 8 },
  { _uid: "seed-1217-3", date: "2026-12-17", line: "Line 1", shift: 3, coord: "RAYA KUSUMA", op: "EKO SUSANTO", helper: "WAHYU HIDAYAT", spk: "SPK-1217-03", product: "Baby Roll Stretch Film (15µm)", gross: 1.2, core: 0.25, qty: 1180, waste: 40, runtime: 450, procLt: 15, coLt: 15, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.42, problem: "Baby roll rewinder mandrel swap", createdAt: 9 },
  { _uid: "seed-1218-1a", date: "2026-12-18", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1218-01A", product: "Hand Roll Stretch Film (17µm)", gross: 2.5, core: 0.5, qty: 420, waste: 14, runtime: 180, procLt: 5, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.40, problem: "Batch 1: Hand Roll 17µm (180 min)", createdAt: 10 },
  { _uid: "seed-1218-1b", date: "2026-12-18", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1218-01B", product: "Down-Gauge Film (12µm)", gross: 2.1, core: 0.5, qty: 410, waste: 22, runtime: 160, procLt: 10, coLt: 15, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.43, problem: "Batch 2: Change order to 12µm (160 min)", createdAt: 11 },
  { _uid: "seed-1218-1c", date: "2026-12-18", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1218-01C", product: "Baby Roll Stretch Film (15µm)", gross: 1.2, core: 0.25, qty: 510, waste: 16, runtime: 110, procLt: 0, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.42, problem: "Batch 3: Rush Baby Roll (110 min)", createdAt: 12 },
  { _uid: "seed-1218-2a", date: "2026-12-18", line: "Line 1", shift: 2, coord: "HENDRI WIJAYA", op: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", spk: "SPK-1218-02A", product: "Machine Roll Stretch Film (23µm)", gross: 16.2, core: 1.2, qty: 82, waste: 20, runtime: 280, procLt: 5, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Batch 1: Machine Roll 23µm (280 min)", createdAt: 13 },
  { _uid: "seed-1218-2b", date: "2026-12-18", line: "Line 1", shift: 2, coord: "HENDRI WIJAYA", op: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", spk: "SPK-1218-02B", product: "Super Pre-Stretch Film (20µm)", gross: 15.8, core: 1.2, qty: 56, waste: 15, runtime: 180, procLt: 0, coLt: 5, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Batch 2: Super Pre-Stretch (180 min)", createdAt: 14 },
  { _uid: "seed-1218-3", date: "2026-12-18", line: "Line 1", shift: 3, coord: "RAYA KUSUMA", op: "EKO SUSANTO", helper: "WAHYU HIDAYAT", spk: "SPK-1218-03", product: "Economy / Filler Film (18µm)", gross: 2.6, core: 0.5, qty: 740, waste: 36, runtime: 455, procLt: 10, coLt: 10, maintDt: 5, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Full shift Economy Filler 18µm", createdAt: 15 }
];

const state = {
  activeLayerKey: "3L",
  drColumnGroup: "all",
  modifyUnlocked: { "3L": false, "5L": false },
  newProductDraft: { "3L": "", "5L": "" },
  catalog: [
    { id: "3L|0. RnD Custom", name: "0. RnD Custom", layerKey: "3L", layerLabel: "3 Layer (ABC)", source: "Preset", shares: [0.25, 0.50, 0.25], matrix: cloneMatrix({ c4: [0.55, 0.50, 0.60], c6: [0.25, 0.25, 0.25], mlldpe: [0.15, 0.20, 0.15], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.05, 0.00] }), thickness: 17, output: 250, updatedAt: 1 },
    ...Object.entries(RECIPE_PRESETS).map(([name, m], idx) => ({ id: `3L|${name}`, name, layerKey: "3L", layerLabel: "3 Layer (ABC)", source: "Preset", shares: [0.25, 0.50, 0.25], matrix: cloneMatrix(m), thickness: 17, output: 250, updatedAt: 10 + idx })),
    { id: "5L|0. RnD Custom", name: "0. RnD Custom", layerKey: "5L", layerLabel: "5 Layer (CABAC)", source: "Preset", shares: [0.223, 0.554, 0.223], matrix: cloneMatrix({ c4: [0.55, 0.50, 0.60], c6: [0.25, 0.25, 0.25], mlldpe: [0.15, 0.20, 0.15], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.05, 0.00] }), thickness: 17, output: 340, updatedAt: 20 },
    ...Object.entries(RECIPE_PRESETS).map(([name, m], idx) => ({ id: `5L|${name}`, name, layerKey: "5L", layerLabel: "5 Layer (CABAC)", source: "Preset", shares: [0.223, 0.554, 0.223], matrix: cloneMatrix(m), thickness: 17, output: 340, updatedAt: 30 + idx }))
  ],
  form3L: { recipe: "1. Standard Hand (15-20 µm)", output: 250, dieWidth: 1500, batchKg: 1000, thickness: 17, rollWidth: 500, grossRoll: 2.5, coreWeight: 0.4, shares: [0.25, 0.50, 0.25], maxSafe: [78, 194, 78], screws: [65, 90, 65], custom: cloneMatrix(RECIPE_PRESETS["1. Standard Hand (15-20 µm)"]) },
  form5L: { recipe: "5. Economy / Filler (17-25 µm)", output: 340, dieWidth: 1500, batchKg: 1000, thickness: 17, rollWidth: 500, grossRoll: 2.5, coreWeight: 0.4, shares: [0.223, 0.554, 0.223], maxSafe: [78, 194, 78], screws: [65, 90, 65], custom: cloneMatrix(RECIPE_PRESETS["5. Economy / Filler (17-25 µm)"]) },
  hpp: { hoursMonth: 572, wastePct: 0.02, plnRate: 1115, kwLoad: 145, opCount: 12, opSalary: 4800000, indirectCount: 5, indirectSalary: 6200000, maintMonth: 12500000, deprMonth: 45000000, overheadMonth: 8500000, packagingPerRoll: 4200, includePackaging: false, targetMargin: 0.35 },
  dailyReports: [...DEFAULT_REPORTS]
};

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
}

function writeJson(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch (_) {}
}

function persistLocalState() {
  writeJson(STORAGE_KEYS.dailyReports, state.dailyReports);
  writeJson(STORAGE_KEYS.catalog, state.catalog);
  writeJson(STORAGE_KEYS.config, {
    activeLayerKey: state.activeLayerKey,
    resinPrices: Object.fromEntries(RESIN_LIST.map((r) => [r.key, r.price])),
    form3L: state.form3L,
    form5L: state.form5L,
    hpp: state.hpp
  });
}

function hydrateFromLocalStorage() {
  const savedReports = readJson(STORAGE_KEYS.dailyReports, null);
  if (Array.isArray(savedReports) && savedReports.length > 0) {
    state.dailyReports = savedReports.map((r) => ({ ...r, _uid: makeReportUid(r) }));
  }

  const savedCatalog = readJson(STORAGE_KEYS.catalog, null);
  if (Array.isArray(savedCatalog) && savedCatalog.length > 0) {
    const map = new Map(state.catalog.map((c) => [c.id, c]));
    savedCatalog.forEach((c) => { if (c?.id) map.set(c.id, c); });
    state.catalog = Array.from(map.values());
  }

  const savedCfg = readJson(STORAGE_KEYS.config, null);
  if (savedCfg) {
    if (savedCfg.activeLayerKey) state.activeLayerKey = savedCfg.activeLayerKey;
    if (savedCfg.resinPrices) {
      RESIN_LIST.forEach((r) => {
        if (typeof savedCfg.resinPrices[r.key] === "number") r.price = savedCfg.resinPrices[r.key];
      });
    }
    if (savedCfg.form3L) Object.assign(state.form3L, savedCfg.form3L, { custom: cloneMatrix(savedCfg.form3L.custom || state.form3L.custom) });
    if (savedCfg.form5L) Object.assign(state.form5L, savedCfg.form5L, { custom: cloneMatrix(savedCfg.form5L.custom || state.form5L.custom) });
    if (savedCfg.hpp) Object.assign(state.hpp, savedCfg.hpp);
  }
}

let liveClockTimer = null;

function getTodayIsoDate(now = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function formatLiveDateTime(now = new Date()) {
  const days = currentLang === "id" ? ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"] : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const pad = (n) => String(n).padStart(2, "0");
  const offsetMin = -now.getTimezoneOffset();
  const tzLabel = offsetMin === 420 ? "WIB" : offsetMin === 480 ? "WITA" : offsetMin === 540 ? "WIT" : `UTC${offsetMin >= 0 ? "+" : ""}${offsetMin / 60}`;
  return `${days[now.getDay()]}, ${pad(now.getDate())} ${months[now.getMonth()]} ${now.getFullYear()} • ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())} ${tzLabel}`;
}

function startLiveClock() {
  const el = document.getElementById("liveDateTimeText");
  const tick = () => {
    if (el) el.textContent = formatLiveDateTime(new Date());
    renderSidebarDailyCapacity();
  };
  tick();
  if (liveClockTimer) clearInterval(liveClockTimer);
  liveClockTimer = setInterval(tick, 1000);
}

const fmtRp = (n) => "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");
const fmtNum = (n, d = 0) => (Number(n) || 0).toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtPct = (n, d = 1) => fmtNum((Number(n) || 0) * 100, d) + "%";

/* ============================================================================
   DAILY CAPACITY (LIVE DAILY REPORT + PRE-RUN SIMULATION FALLBACK)
============================================================================ */
function computeTodayCapacity(reports = [], now = new Date()) {
  const todayStr = getTodayIsoDate(now);
  const year = now.getFullYear();
  const monthIdx = now.getMonth();
  const dayOfMonth = now.getDate();
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const pad = (n) => String(n).padStart(2, "0");
  const prefix = `${year}-${pad(monthIdx + 1)}-`;

  const simShiftRows = PRE_RUN_SIMULATION_SHIFTS.map((s) => ({
    ...s,
    nettKg: Math.max(0, (s.gross - s.core) * s.qty)
  }));
  const simTodayKg = simShiftRows.reduce((sum, r) => sum + r.nettKg, 0);

  const actualTodayRows = (reports || []).filter((r) => r.date === todayStr && r.mode !== "SIMULATION");
  const hasActualToday = actualTodayRows.length > 0;
  const actualTodayKg = actualTodayRows.reduce(
    (sum, r) => sum + Math.max(0, (Number(r.gross || 0) - Number(r.core || 0)) * Number(r.qty || 0)),
    0
  );

  const todayKg = hasActualToday ? actualTodayKg : simTodayKg;
  const todaySource = hasActualToday ? "LIVE_DAILY_REPORT" : "SIMULATION";

  const loggedDates = new Set();
  let actualMtdKg = 0;

  (reports || []).forEach((r) => {
    if (!r.date || !r.date.startsWith(prefix) || r.mode === "SIMULATION") return;
    const dNum = parseInt(r.date.slice(8, 10), 10);
    if (isNaN(dNum) || dNum > dayOfMonth) return;
    actualMtdKg += Math.max(0, (Number(r.gross || 0) - Number(r.core || 0)) * Number(r.qty || 0));
    loggedDates.add(r.date);
  });

  const unloggedDaysMtd = Math.max(0, dayOfMonth - loggedDates.size);
  const mtdKg = actualMtdKg + unloggedDaysMtd * simTodayKg;
  const remainingDaysEom = Math.max(0, daysInMonth - dayOfMonth);
  const eomEstKg = mtdKg + remainingDaysEom * simTodayKg;

  return { todayStr, dayOfMonth, daysInMonth, todayKg, todaySource, mtdKg, eomEstKg, simShiftRows };
}

function renderSidebarDailyCapacity() {
  const layerEl = document.getElementById("sidebarActiveLayer");
  const hppEl = document.getElementById("sidebarActiveHpp");
  if (!layerEl || !hppEl) return;

  const isId = currentLang === "id";
  const now = new Date();
  const days = isId ? ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"] : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = isId
    ? ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]
    : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  const cap = computeTodayCapacity(state.dailyReports, now);
  const dateLabel = `${days[now.getDay()]}, ${cap.dayOfMonth} ${months[now.getMonth()]} ${now.getFullYear()}`;
  const modeTag = cap.todaySource === "LIVE_DAILY_REPORT" ? "Live Report" : (isId ? "Simulasi" : "Simulation");

  layerEl.textContent = `${dateLabel} • ${modeTag}`;
  hppEl.innerHTML =
    `Today: <strong>${fmtNum(cap.todayKg)} kg</strong> (${fmtNum(cap.todayKg / 1000, 2)} T)<br>` +
    `1–${cap.dayOfMonth} ${months[now.getMonth()]}: <strong>${fmtNum(cap.mtdKg / 1000, 2)} T</strong><br>` +
    `Up to ${cap.daysInMonth} ${months[now.getMonth()]}: <strong>${fmtNum(cap.eomEstKg / 1000, 2)} T</strong>`;
}

function renderPreRunSimulationTable(containerId = "preRunSimBody") {
  const tbody = document.getElementById(containerId);
  if (!tbody) return;
  const cap = computeTodayCapacity(state.dailyReports, new Date());
  tbody.innerHTML = cap.simShiftRows
    .map((r) => `<tr><td>Shift ${r.shift}</td><td><strong>${r.operator}</strong> <span class="muted">/ ${r.helper}</span></td><td>${r.product}</td><td class="num">${fmtNum(r.qty)}</td><td class="num"><strong>${fmtNum(r.nettKg, 1)} kg</strong></td><td><span class="pill pill-info">SIMULATION</span></td></tr>`)
    .join("");
}

/* ============================================================================
   FIRESTORE SYNC WITH SAFE MERGE
============================================================================ */
function setSyncStatus(text) {
  const el = document.getElementById("syncStatusText");
  if (el) el.textContent = text;
}

function scheduleSaveConfigToFirebase() {
  persistLocalState();
  if (!db || isApplyingRemote) return;
  clearTimeout(saveConfigTimer);
  saveConfigTimer = setTimeout(saveConfigToFirebase, 250);
}

async function saveConfigToFirebase() {
  persistLocalState();
  if (!db || isApplyingRemote) return;
  try {
    setSyncStatus(t("syncSaving"));
    await db.collection("config").doc("app_settings").set({
      activeLayerKey: state.activeLayerKey,
      resinPrices: Object.fromEntries(RESIN_LIST.map((r) => [r.key, r.price])),
      form3L: state.form3L,
      form5L: state.form5L,
      hpp: state.hpp,
      updatedAt: Date.now()
    }, { merge: true });
    setSyncStatus(t("syncSynced"));
  } catch (err) {
    console.error(err);
    setSyncStatus(t("syncError"));
  }
}

async function saveCatalogEntryToFirebase(entry) {
  persistLocalState();
  if (!db) return;
  try {
    await db.collection("formula_catalog").doc(encodeURIComponent(entry.id)).set(entry, { merge: true });
  } catch (err) {
    console.error(err);
  }
}

async function deleteCatalogEntryFromFirebase(id) {
  persistLocalState();
  if (!db) return;
  try {
    await db.collection("formula_catalog").doc(encodeURIComponent(id)).delete();
  } catch (err) {
    console.error(err);
  }
}

async function saveDailyReportToFirebase(report) {
  report._uid = makeReportUid(report);
  report._pendingSync = true;
  persistLocalState();

  if (!db) {
    setSyncStatus(t("syncLocal"));
    return;
  }

  try {
    setSyncStatus(t("syncSaving"));
    await db.collection("daily_reports").doc(report._uid).set({
      ...report,
      _pendingSync: false,
      createdAt: report.createdAt || Date.now()
    }, { merge: true });
    report._pendingSync = false;
    persistLocalState();
    setSyncStatus(t("syncSynced"));
  } catch (err) {
    console.error("Firestore report save failed:", err);
    setSyncStatus(t("syncError"));
  }
}

async function initFirebaseSync() {
  if (!db) {
    setSyncStatus(t("syncLocal"));
    return;
  }
  try {
    setSyncStatus(t("syncActive"));
    const configRef = db.collection("config").doc("app_settings");
    const reportsRef = db.collection("daily_reports");
    const catalogRef = db.collection("formula_catalog");

    configRef.onSnapshot((doc) => {
      if (!doc.exists) return;
      const data = doc.data();
      isApplyingRemote = true;
      if (data.activeLayerKey) state.activeLayerKey = data.activeLayerKey;
      if (data.resinPrices) {
        RESIN_LIST.forEach((r) => {
          if (typeof data.resinPrices[r.key] === "number") r.price = data.resinPrices[r.key];
        });
      }
      if (data.form3L) Object.assign(state.form3L, data.form3L, { custom: cloneMatrix(data.form3L.custom || state.form3L.custom) });
      if (data.form5L) Object.assign(state.form5L, data.form5L, { custom: cloneMatrix(data.form5L.custom || state.form5L.custom) });
      if (data.hpp) Object.assign(state.hpp, data.hpp);
      persistLocalState();
      refreshAllCalculatedViews();
      isApplyingRemote = false;
      setSyncStatus(t("syncSynced"));
    });

    catalogRef.onSnapshot((snap) => {
      if (snap.empty) return;
      const map = new Map(state.catalog.map((c) => [c.id, c]));
      snap.forEach((doc) => {
        const item = doc.data();
        if (item?.id) map.set(item.id, item);
      });
      state.catalog = Array.from(map.values());
      persistLocalState();
      refreshAllCalculatedViews();
    });

    reportsRef.onSnapshot((snapshot) => {
      const cloudMap = new Map();
      snapshot.forEach((doc) => {
        const row = { _id: doc.id, ...doc.data(), _pendingSync: false };
        const uid = makeReportUid(row);
        row._uid = uid;
        cloudMap.set(uid, row);
      });

      const localPending = (state.dailyReports || []).filter((r) => r._pendingSync && !cloudMap.has(makeReportUid(r)));
      const merged = [...cloudMap.values(), ...localPending];

      if (merged.length === 0 && state.dailyReports.length > 0) return;

      merged.sort((a, b) => (a.date || "").localeCompare(b.date || "") || (a.shift || 0) - (b.shift || 0) || (a.createdAt || 0) - (b.createdAt || 0));
      state.dailyReports = merged;
      persistLocalState();
      refreshAllCalculatedViews();
      setSyncStatus(t("syncSynced"));
    });
  } catch (err) {
    console.error(err);
    isApplyingRemote = false;
    setSyncStatus(t("syncRules"));
  }
}

/* ============================================================================
   CORE CALCULATION ENGINE
============================================================================ */
function getRecipesForLayer(layerKey) {
  const fromCatalog = state.catalog.filter((c) => c.layerKey === layerKey).map((c) => c.name);
  return [...new Set([...BASE_RECIPES, ...fromCatalog])];
}

function getCatalogItem(layerKey, name) {
  return state.catalog.find((c) => c.layerKey === layerKey && c.name === name) || null;
}

function getCompositionMatrix(layerKey, formObj, recipeName) {
  const saved = getCatalogItem(layerKey, recipeName);
  if (saved?.matrix) return saved.matrix;
  if (recipeName === "0. RnD Custom") return formObj.custom;
  return RECIPE_PRESETS[recipeName] || RECIPE_PRESETS["1. Standard Hand (15-20 µm)"];
}

function calcFormulation(layerKey, formObj, recipeOverride = null) {
  const recipe = recipeOverride || formObj.recipe;
  const matrix = getCompositionMatrix(layerKey, formObj, recipe);
  const [sA, sB, sC] = formObj.shares;
  const items = RESIN_LIST.map((r) => {
    const [a, b, c] = matrix[r.key] || [0, 0, 0];
    const weighted = a * sA + b * sB + c * sC;
    return { ...r, a, b, c, weighted, batchKg: weighted * formObj.batchKg, costPerKg: weighted * r.price };
  });
  const wMap = Object.fromEntries(items.map((i) => [i.key, i.weighted]));
  const resinNet = items.reduce((acc, i) => acc + i.costPerKg, 0);
  const density = 1 / (((1 - wMap.filler) / 0.918) + (wMap.filler / 1.65));
  const netRoll = Math.max(0.01, formObj.grossRoll - formObj.coreWeight);
  const gsm = formObj.thickness * density;
  const lineSpeed = (formObj.output * 1000000) / (60 * formObj.thickness * formObj.dieWidth * density);
  const qc = {
    optStretch: Math.round(105 * wMap.c4 + 190 * wMap.c6 + 330 * wMap.mlldpe - 150 * wMap.filler),
    elongation: Math.round(190 * wMap.c4 + 270 * wMap.c6 + 380 * wMap.mlldpe - 220 * wMap.filler),
    tensile: Math.round(115 * wMap.c4 + 165 * wMap.c6 + 185 * wMap.mlldpe - 95 * wMap.filler),
    dart: +(8 * wMap.c4 + 14 * wMap.c6 + 21 * wMap.mlldpe - 10 * wMap.filler).toFixed(1),
    puncture: +(10 * wMap.c4 + 17 * wMap.c6 + 23 * wMap.mlldpe - 11 * wMap.filler).toFixed(1),
    peelCling: +(0.12 + 8 * wMap.cling - 0.5 * wMap.filler).toFixed(2)
  };
  const sumA = items.reduce((s, i) => s + i.a, 0), sumB = items.reduce((s, i) => s + i.b, 0), sumC = items.reduce((s, i) => s + i.c, 0);
  const layers = [0, 1, 2].map((idx) => {
    const share = formObj.shares[idx], out = formObj.output * share, thick = formObj.thickness * share;
    return { screw: formObj.screws[idx], share, thick, out, maxSafe: formObj.maxSafe[idx], status: out <= formObj.maxSafe[idx] ? "SAFE" : "OVERLOAD" };
  });
  const shareTotal = sA + sB + sC;
  const machineReady = Math.abs(shareTotal - 1) < 0.001 && formObj.output <= 350 && layers.every((l) => l.status === "SAFE");
  return { recipe, items, wMap, resinNet, density, netRoll, gsm, lineSpeed, qc, sumA, sumB, sumC, layers, shareTotal, machineReady };
}

function calcFohAndHpp(layerKey, activeFormObj, outputOverride = null) {
  const f = calcFormulation(layerKey, activeFormObj);
  const h = state.hpp;
  const outAct = outputOverride || activeFormObj.output || 250;
  const elecHr = h.kwLoad * h.plnRate, elecMo = elecHr * h.hoursMonth;
  const opMo = h.opCount * h.opSalary, indMo = h.indirectCount * h.indirectSalary;
  const packKg = h.includePackaging ? h.packagingPerRoll / f.netRoll : 0, packHr = packKg * outAct, packMo = packHr * h.hoursMonth;
  const rows = [
    { name: "1. Machine & Utility Power", param: h.kwLoad, unit: "kW", mo: elecMo, hr: elecHr, kg: elecHr / outAct, note: "Avg load × PLN rate", editKey: "kwLoad" },
    { name: "2. Direct Operators (3 Shifts)", param: h.opCount, unit: "Staff", mo: opMo, hr: opMo / h.hoursMonth, kg: (opMo / h.hoursMonth) / outAct, note: "4 staff/shift × 3 shifts", editKey: "opCount" },
    { name: "3. Indirect Staff", param: h.indirectCount, unit: "Staff", mo: indMo, hr: indMo / h.hoursMonth, kg: (indMo / h.hoursMonth) / outAct, note: "Lead, QC, maint", editKey: "indirectCount" },
    { name: "4. Spare Parts, Oil & Maintenance", param: 1, unit: "Pkg", mo: h.maintMonth, hr: h.maintMonth / h.hoursMonth, kg: (h.maintMonth / h.hoursMonth) / outAct, note: "Screen mesh & heaters", editMoneyKey: "maintMonth" },
    { name: "5. Machine & Building Depreciation", param: 1, unit: "Pkg", mo: h.deprMonth, hr: h.deprMonth / h.hoursMonth, kg: (h.deprMonth / h.hoursMonth) / outAct, note: "Line & facility depreciation", editMoneyKey: "deprMonth" },
    { name: "6. Plant Overhead (Forklift/EHS/GA)", param: 1, unit: "Pkg", mo: h.overheadMonth, hr: h.overheadMonth / h.hoursMonth, kg: (h.overheadMonth / h.hoursMonth) / outAct, note: "Fuel, water, EHS & admin", editMoneyKey: "overheadMonth" },
    { name: "7. Packaging (Core + Carton/Roll)", param: h.packagingPerRoll, unit: "Rp/Roll", mo: packMo, hr: packHr, kg: packKg, note: "Packaging cost per roll", editKey: "packagingPerRoll" }
  ];
  const totalMo = rows.reduce((s, r) => s + r.mo, 0), totalHr = rows.reduce((s, r) => s + r.hr, 0), totalKg = rows.reduce((s, r) => s + r.kg, 0);
  const wasteKg = f.resinNet * (h.wastePct / (1 - h.wastePct));
  const hppAllIn = f.resinNet + wasteKg + totalKg;
  const sellExcl = hppAllIn / (1 - h.targetMargin);
  return { form: f, rows, totalMo, totalHr, totalKg, wasteKg, hppAllIn, sellExcl, sellIncl: sellExcl * 1.11 };
}

function getAllCatalogCalculations() {
  return state.catalog.map((item) => {
    const baseForm = item.layerKey === "3L" ? state.form3L : state.form5L;
    const tempForm = { ...baseForm, recipe: item.name, shares: [...(item.shares || baseForm.shares)], custom: cloneMatrix(item.matrix), thickness: item.thickness || baseForm.thickness, output: item.output || baseForm.output };
    return { ...item, calc: calcFormulation(item.layerKey, tempForm, item.name) };
  });
}

function computeProductionMetrics(from = "", to = "", lineFilter = "ALL") {
  const allRows = (state.dailyReports || []).filter((r) => r && r.mode !== "SIMULATION");
  const filtered = allRows.filter((r) => (!from || r.date >= from) && (!to || r.date <= to) && (lineFilter === "ALL" || r.line === lineFilter));
  let totQty = 0, totNett = 0, totTarget = 0, totRun = 0, totWaste = 0, totKwh = 0, ltProc = 0, ltCo = 0, dtMaint = 0, dtOther = 0, allLtProc = 0, allLtCo = 0, allDtMaint = 0, allDtOther = 0, allNett = 0;

  allRows.forEach((r) => {
    allNett += Math.max(0, (Number(r.gross || 0) - Number(r.core || 0)) * Number(r.qty || 0));
    allLtProc += Number(r.procLt || 0);
    allLtCo += Number(r.coLt || 0);
    allDtMaint += Number(r.maintDt || 0);
    allDtOther += Number(r.ordDt || 0) + Number(r.mpDt || 0) + Number(r.extDt || 0);
  });

  const prodMap = Object.fromEntries(PRODUCT_CATALOG.map((p) => [p, { qty: 0, nett: 0, runtime: 0, target: 0, waste: 0 }]));
  const coordMap = { "BUDI SANTOSO": 0, "HENDRI WIJAYA": 0, "RAYA KUSUMA": 0 };
  const lineMap = { "Line 1": { nett: 0, target: 0 }, "Line 2": { nett: 0, target: 0 }, "Line 3": { nett: 0, target: 0 }, "Line 4": { nett: 0, target: 0 } };

  filtered.forEach((r) => {
    const qty = Number(r.qty || 0);
    const runtime = Number(r.runtime || 0);
    const waste = Number(r.waste || 0);
    const coeff = Number(r.coeff || 0);
    const nett = Math.max(0, (Number(r.gross || 0) - Number(r.core || 0)) * qty);
    const target = 2000 * (runtime / 480);

    totQty += qty;
    totNett += nett;
    totTarget += target;
    totRun += runtime;
    totWaste += waste;
    totKwh += nett * coeff;
    ltProc += Number(r.procLt || 0);
    ltCo += Number(r.coLt || 0);
    dtMaint += Number(r.maintDt || 0);
    dtOther += Number(r.ordDt || 0) + Number(r.mpDt || 0) + Number(r.extDt || 0);

    if (prodMap[r.product]) {
      prodMap[r.product].qty += qty;
      prodMap[r.product].nett += nett;
      prodMap[r.product].runtime += runtime;
      prodMap[r.product].target += target;
      prodMap[r.product].waste += waste;
    }
    if (coordMap[r.coord] !== undefined) coordMap[r.coord] += nett;
    if (lineMap[r.line]) {
      lineMap[r.line].nett += nett;
      lineMap[r.line].target += target;
    }
  });

  const totalDt = dtMaint + dtOther;
  const totalScheduled = totRun + ltProc + ltCo + totalDt;
  const eff = totTarget > 0 ? totNett / totTarget : 0;
  const wastePct = totNett > 0 ? totWaste / totNett : 0;
  const avail = totalScheduled > 0 ? totRun / totalScheduled : 0;
  return {
    totQty, totNett, allNett, totTarget, totRun, totWaste, totalDt, totalScheduled,
    eff, wastePct, oee: avail * eff * Math.max(0, 1 - wastePct),
    kwhPerTon: totNett > 0 ? totKwh / (totNett / 1000) : 0,
    ltProc, ltCo, dtMaint, dtOther, allLtProc, allLtCo, allDtMaint, allDtOther,
    prodMap, coordMap, lineMap
  };
}

/* ============================================================================
   RENDERERS
============================================================================ */
function renderHomeMetrics() {
  const from = document.getElementById("dashDateFrom")?.value || "";
  const to = document.getElementById("dashDateTo")?.value || "";
  const line = document.getElementById("dashLineFilter")?.value || "ALL";

  let m = computeProductionMetrics(from, to, line);
  if (m.totNett === 0 && (state.dailyReports || []).length > 0) {
    m = computeProductionMetrics("", "", "ALL");
  }

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setText("homeOeeVal", fmtPct(m.oee));
  setText("homeKpiNett", `${fmtNum(m.totNett / 1000, 2)} Ton`);
  setText("homeKpiNettSub", `${fmtNum(m.totQty)} Rolls`);
  setText("homeKpiEff", fmtPct(m.eff));
  setText("homeKpiEffSub", `Runtime: ${fmtNum(m.totRun)} min`);
  setText("homeKpiWaste", fmtPct(m.wastePct, 2));
  setText("homeKpiWasteSub", `Waste: ${fmtNum(m.totWaste)} kg`);
  setText("homeKpiEnergy", `${fmtNum(m.kwhPerTon, 1)} kWh/T`);
  setText("homeKpiDtSub", `Downtime: ${fmtNum(m.totalDt)} min`);
  hideHomeSections();
}

let chartTargetActual = null, chartEfficiency = null;
function renderDashboard() {
  const from = document.getElementById("dashDateFrom")?.value || "";
  const to = document.getElementById("dashDateTo")?.value || "";
  const lineFilter = document.getElementById("dashLineFilter")?.value || "ALL";
  const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L;
  const hppCalc = calcFohAndHpp(state.activeLayerKey, activeForm);
  const liveHpp = hppCalc.hppAllIn, dashMargin = 0.15, dashSellExcl = liveHpp / (1 - dashMargin), dashProfitKg = dashSellExcl - liveHpp;

  let m = computeProductionMetrics(from, to, lineFilter);
  if (m.totNett === 0 && (state.dailyReports || []).length > 0) {
    m = computeProductionMetrics("", "", "ALL");
  }
  const estValHpp = m.totNett * liveHpp;

  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setText("dashFilterLabel", `${lineFilter === "ALL" ? "ALL LINES" : lineFilter} (${from || "START"} to ${to || "END"})`);
  setText("dashOee", fmtPct(m.oee));
  setText("kpiNett", `${fmtNum(m.totNett / 1000, 2)} Ton`);
  setText("kpiNettSub", `Todate: ${fmtNum(m.allNett / 1000, 2)} Ton (${fmtNum(m.totQty)} Rolls)`);
  setText("kpiEff", fmtPct(m.eff));
  setText("kpiEffSub", `Runtime: ${fmtNum(m.totRun)} min | DT: ${fmtNum(m.totalDt)} min`);
  setText("kpiWaste", fmtPct(m.wastePct, 2));
  setText("kpiWasteSub", `Waste: ${fmtNum(m.totWaste)} kg | ${fmtNum(m.kwhPerTon, 1)} kWh/T`);
  setText("kpiHpp", fmtRp(liveHpp));
  setText("kpiHppSub", `Resin Net: ${fmtRp(hppCalc.form.resinNet)}/kg`);
  setText("kpiValue", fmtRp(estValHpp));
  setText("kpiValueSub", `Est. Sales (15%): ${fmtRp(m.totNett * dashSellExcl)}`);

  const prodBody = document.getElementById("dashProductBody");
  if (prodBody) {
    prodBody.innerHTML = PRODUCT_CATALOG.map((name) => {
      const d = m.prodMap[name], pEff = d.target > 0 ? d.nett / d.target : 0, pWaste = d.nett > 0 ? d.waste / d.nett : 0;
      const effClass = pEff >= 0.9 ? "pill-success" : pEff >= 0.75 ? "pill-warning" : "pill-danger";
      return `<tr><td><strong>${name}</strong></td><td class="num">${fmtNum(d.qty)}</td><td class="num">${fmtNum(d.nett / 1000, 2)}</td><td class="num">${fmtNum(d.runtime)}</td><td class="num">${fmtNum(d.target)}</td><td class="num"><strong>${fmtNum(d.nett)}</strong></td><td class="num"><span class="pill ${effClass}">${fmtPct(pEff)}</span></td><td class="num">${fmtPct(pWaste, 2)}</td><td class="num">${fmtRp(liveHpp)}</td><td class="num"><strong>${fmtRp(d.nett * liveHpp)}</strong></td></tr>`;
    }).join("");
  }

  const prodFoot = document.getElementById("dashProductFoot");
  if (prodFoot) prodFoot.innerHTML = `<tr><td>TOTAL ${lineFilter === "ALL" ? "ALL LINES" : lineFilter.toUpperCase()}</td><td class="num">${fmtNum(m.totQty)}</td><td class="num">${fmtNum(m.totNett / 1000, 2)}</td><td class="num">${fmtNum(m.totRun)}</td><td class="num">${fmtNum(m.totTarget)}</td><td class="num">${fmtNum(m.totNett)}</td><td class="num">${fmtPct(m.eff)}</td><td class="num">${fmtPct(m.wastePct, 2)}</td><td class="num">${fmtRp(liveHpp)}</td><td class="num">${fmtRp(estValHpp)}</td></tr>`;

  const machBody = document.getElementById("dashMachineBody");
  if (machBody) machBody.innerHTML = Object.entries(m.lineMap).map(([ln, v]) => `<tr><td><strong>${ln}</strong></td><td class="num">${fmtNum(v.nett / 1000, 2)}</td><td class="num">${fmtNum(v.target / 1000, 2)}</td><td class="num">${fmtPct(v.target > 0 ? v.nett / v.target : 0)}</td></tr>`).join("");

  const dtBody = document.getElementById("dashDtBody");
  if (dtBody) dtBody.innerHTML = [["Process (LT)", m.ltProc, m.allLtProc], ["Change Order (LT)", m.ltCo, m.allLtCo], ["Maintenance (DT)", m.dtMaint, m.allDtMaint], ["Order/MP/Ext (DT)", m.dtOther, m.allDtOther]].map(([lbl, mn, td]) => `<tr><td>${lbl}</td><td class="num">${fmtNum(mn)}</td><td class="num">${fmtNum(td)}</td><td class="num">${fmtPct(m.totalScheduled > 0 ? mn / m.totalScheduled : 0)}</td></tr>`).join("");

  const coordBody = document.getElementById("dashCoordBody");
  if (coordBody) coordBody.innerHTML = Object.entries(m.coordMap).map(([c, v]) => `<tr><td>${c}</td><td class="num"><strong>${fmtNum(v)}</strong></td></tr>`).join("") + `<tr style="background:var(--burgundy-100);font-weight:800"><td>TOTAL</td><td class="num">${fmtNum(m.totNett)}</td></tr>`;

  const c1 = document.getElementById("chartTargetActual"), c2 = document.getElementById("chartEfficiency");
  if (c1 && c2 && typeof Chart !== "undefined") {
    const shortLabels = ["Hand Roll 17µm", "Machine Roll 23µm", "Down-Gauge 12µm", "Super Pre-Stretch", "Economy 18µm", "Baby Roll 15µm"];
    if (chartTargetActual) chartTargetActual.destroy();
    chartTargetActual = new Chart(c1, { type: "bar", data: { labels: shortLabels, datasets: [{ label: "Target (kg)", data: PRODUCT_CATALOG.map((p) => Math.round(m.prodMap[p].target)), backgroundColor: "#d9b4be", borderRadius: 6 }, { label: "Actual Nett (kg)", data: PRODUCT_CATALOG.map((p) => Math.round(m.prodMap[p].nett)), backgroundColor: "#7a1c35", borderRadius: 6 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } }, scales: { y: { beginAtZero: true }, x: { grid: { display: false } } } } });
    const effs = PRODUCT_CATALOG.map((p) => m.prodMap[p].target > 0 ? +((m.prodMap[p].nett / m.prodMap[p].target) * 100).toFixed(1) : 0);
    if (chartEfficiency) chartEfficiency.destroy();
    chartEfficiency = new Chart(c2, { type: "bar", data: { labels: shortLabels, datasets: [{ label: "Efficiency (%)", data: effs, backgroundColor: effs.map((v) => (v >= 90 ? "#0f766e" : v >= 75 ? "#932643" : "#b45309")), borderRadius: 6 }] }, options: { indexAxis: "y", responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, max: 120 }, y: { grid: { display: false } } } } });
  }

  const f = hppCalc.form;
  const specList = document.getElementById("dashSpecList");
  if (specList) specList.innerHTML = [["Active Layer", state.activeLayerKey === "3L" ? t("layer3L") : t("layer5L")], ["Product Type", f.recipe], ["Film Thickness (µm)", `${activeForm.thickness} µm`], ["Roll Width (mm)", `${activeForm.rollWidth} mm`], ["Total Batch (kg)", `${fmtNum(activeForm.batchKg)} kg`], ["Core Weight (kg)", `${fmtNum(activeForm.coreWeight, 2)} kg`], ["Actual Total Output", `${activeForm.output} kg/hr`], ["Target Margin", `${fmtPct(dashMargin)}`]].map(([k, v]) => `<div class="kv-row"><span>${k}</span><strong>${v}</strong></div>`).join("");

  const liveGrid = document.getElementById("dashLiveCostGrid");
  if (liveGrid) liveGrid.innerHTML = [["Net Resin Cost / kg", fmtRp(f.resinNet), false], ["Waste Cost / kg", fmtRp(hppCalc.wasteKg), false], ["Conv. Cost / FOH / kg", fmtRp(hppCalc.totalKg), false], ["All-In Cost / kg", fmtRp(liveHpp), true], ["All-In Cost / Roll", fmtRp(liveHpp * f.netRoll), false], ["Rec. Price (Excl. VAT)", fmtRp(dashSellExcl), true], ["Net Profit / kg", fmtRp(dashProfitKg), true], ["Daily Output (22h)", `${fmtNum(activeForm.output * 22)} kg`, false], ["Net / Gross Roll", `${fmtNum(f.netRoll, 2)} / ${fmtNum(f.grossRoll, 2)} kg`, false], ["Opt. Stretch / Elong", `${f.qc.optStretch}% / ${f.qc.elongation}%`, false], ["Tensile / Dart Impact", `${f.qc.tensile} N / ${f.qc.dart} N`, false], ["Puncture / Peel Cling", `${f.qc.puncture} N / ${f.qc.peelCling} N`, false]].map(([k, v, hl]) => `<div class="mini-metric ${hl ? "highlight" : ""}"><span>${k}</span><strong>${v}</strong></div>`).join("");
}

function renderDailyReport() {
  const shiftFilter = document.getElementById("drShiftFilter")?.value || "ALL";
  const group = state.drColumnGroup;
  let grossTodate = 0, nettTodate = 0;

  const enriched = (state.dailyReports || [])
    .map((r) => {
      const totGross = (Number(r.gross) || 0) * (Number(r.qty) || 0);
      const totNett = Math.max(0, (Number(r.gross) || 0) - (Number(r.core) || 0)) * (Number(r.qty) || 0);
      grossTodate += totGross;
      nettTodate += totNett;
      const wastePct = totNett > 0 ? (Number(r.waste) || 0) / totNett : 0;
      const targetKg = 2000 * ((Number(r.runtime) || 0) / 480);
      const totalDt = (Number(r.maintDt) || 0) + (Number(r.ordDt) || 0) + (Number(r.mpDt) || 0) + (Number(r.extDt) || 0);
      const totalLt = (Number(r.procLt) || 0) + (Number(r.coLt) || 0);
      return {
        ...r, totGross, grossTodate, totNett, nettTodate, wastePct, targetDay: 2000, targetKg,
        availPct: (Number(r.runtime) || 0) / 480, totalDt, totalLt, ltPct: totalLt / 480, dtPct: totalDt / 480,
        speed: r.runtime > 0 ? totNett / (r.runtime / 60) : 0,
        eff: targetKg > 0 ? totNett / targetKg : 0,
        kwh: totNett * (Number(r.coeff) || 0)
      };
    })
    .filter((r) => shiftFilter === "ALL" || String(r.shift) === shiftFilter);

  const head = document.getElementById("drHead");
  const body = document.getElementById("drBody");
  if (!head || !body) return;

  if (group === "all") {
    head.innerHTML = `<tr><th>Date</th><th>Line</th><th>Shift</th><th>Coordinator</th><th>SPK</th><th>Product</th><th class="num">Qty Rolls</th><th class="num">Total Nett (kg)</th><th class="num">Waste (%)</th><th class="num">Runtime</th><th class="num">Eff (%)</th><th class="num">Power (kWh)</th><th>Sync</th><th>Main Problems</th></tr>`;
    body.innerHTML = enriched.map((r) => `
      <tr>
        <td>${r.date}</td><td>${r.line}</td><td>Shift ${r.shift}</td><td>${r.coord}</td><td><strong>${r.spk}</strong></td><td>${r.product}</td>
        <td class="num">${fmtNum(r.qty)}</td><td class="num"><strong>${fmtNum(r.totNett, 1)}</strong></td><td class="num">${fmtPct(r.wastePct, 2)}</td>
        <td class="num">${r.runtime} min</td><td class="num"><span class="pill ${r.eff >= 0.9 ? "pill-success" : r.eff >= 0.75 ? "pill-warning" : "pill-danger"}">${fmtPct(r.eff)}</span></td>
        <td class="num">${fmtNum(r.kwh, 1)}</td>
        <td><span class="pill ${r._pendingSync ? "pill-warning" : "pill-success"}">${r._pendingSync ? "LOCAL" : "CLOUD"}</span></td>
        <td class="wrap-col">${r.problem}</td>
      </tr>`).join("");
  } else {
    head.innerHTML = `<tr><th>Date</th><th>SPK</th><th>Product</th><th class="num">Qty</th><th class="num">Nett (kg)</th><th class="num">Waste (kg)</th><th class="num">Runtime</th><th class="num">Total DT</th></tr>`;
    body.innerHTML = enriched.map((r) => `<tr><td>${r.date}</td><td><strong>${r.spk}</strong></td><td>${r.product}</td><td class="num">${fmtNum(r.qty)}</td><td class="num"><strong>${fmtNum(r.totNett, 1)}</strong></td><td class="num">${fmtNum(r.waste, 1)}</td><td class="num">${r.runtime}</td><td class="num">${r.totalDt}</td></tr>`).join("");
  }
}

function refreshAllCalculatedViews() {
  renderSidebarDailyCapacity();
  renderPreRunSimulationTable();
  renderHomeMetrics();
  renderDashboard();
  renderDailyReport();
}

function openPageDirectly(target) {
  document.querySelectorAll(".nav-sub-item, .nav-leaf-item").forEach((b) => b.classList.toggle("active", b.dataset.page === target));
  document.querySelectorAll(".page").forEach((p) => p.classList.toggle("active", p.id === target));
  const [title, sub] = getPageMeta(target);
  const tbTitle = document.getElementById("topbarTitle");
  if (tbTitle) tbTitle.textContent = title;
  const tbSub = document.getElementById("topbarSubtitle");
  if (tbSub) {
    tbSub.textContent = sub;
    tbSub.style.display = sub ? "" : "none";
  }
  document.getElementById("sidebar")?.classList.remove("open");
  refreshAllCalculatedViews();
}

function navigateToPage(target) {
  if (PROTECTED_PAGES.includes(target) && !unlockedPages[target]) {
    pendingProtectedPage = target;
    document.getElementById("passwordInput").value = "";
    document.getElementById("passwordError").style.display = "none";
    document.getElementById("passwordModal").classList.add("open");
    return;
  }
  openPageDirectly(target);
}

function setupEvents() {
  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentLang = btn.dataset.lang === "id" ? "id" : "en";
      localStorage.setItem(STORAGE_KEYS.lang, currentLang);
      document.querySelectorAll(".lang-btn").forEach((b) => b.classList.toggle("active", b.dataset.lang === currentLang));
      refreshAllCalculatedViews();
    });
  });

  document.querySelectorAll("[data-toggle-main]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const parent = btn.closest(".nav-main");
      parent.classList.toggle("open");
      const caret = btn.querySelector(".nav-caret");
      if (caret) caret.textContent = parent.classList.contains("open") ? "▾" : "▸";
    });
  });

  document.querySelectorAll("[data-toggle-sub]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const parent = btn.closest(".nav-sub-group");
      parent.classList.toggle("open");
      const caret = btn.querySelector(".nav-caret-sm");
      if (caret) caret.textContent = parent.classList.contains("open") ? "▾" : "▸";
    });
  });

  document.querySelectorAll(".nav-sub-item, .nav-leaf-item").forEach((btn) => btn.addEventListener("click", () => navigateToPage(btn.dataset.page)));
  document.querySelectorAll("[data-jump]").forEach((btn) => btn.addEventListener("click", () => navigateToPage(btn.dataset.jump)));

  document.getElementById("btnHomeUnlockDashboard")?.addEventListener("click", () => navigateToPage("page-dashboard"));
  document.getElementById("btnHomeOpenDashboard")?.addEventListener("click", () => navigateToPage("page-dashboard"));
  document.getElementById("btnHomeOpenSimulasi")?.addEventListener("click", () => navigateToPage("page-simulasi"));
  document.getElementById("btnHomeOpenSimulasiCard")?.addEventListener("click", () => navigateToPage("page-simulasi"));
  document.getElementById("btnHomeOpenHpp")?.addEventListener("click", () => navigateToPage("page-hpp"));

  document.getElementById("openSidebar")?.addEventListener("click", () => document.getElementById("sidebar")?.classList.add("open"));
  document.getElementById("closeSidebar")?.addEventListener("click", () => document.getElementById("sidebar")?.classList.remove("open"));

  ["dashDateFrom", "dashDateTo", "dashLineFilter"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", () => {
      renderHomeMetrics();
      renderDashboard();
    });
  });

  document.getElementById("passwordForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (document.getElementById("passwordInput").value === MENU_PASSWORD && pendingProtectedPage) {
      const target = pendingProtectedPage;
      unlockedPages[target] = true;
      document.getElementById("passwordModal").classList.remove("open");
      openPageDirectly(target);
    } else {
      document.getElementById("passwordError").style.display = "block";
    }
  });

  document.getElementById("closePasswordModal")?.addEventListener("click", () => document.getElementById("passwordModal").classList.remove("open"));
  document.getElementById("cancelPasswordModal")?.addEventListener("click", () => document.getElementById("passwordModal").classList.remove("open"));

  const modal = document.getElementById("reportModal");
  document.getElementById("btnOpenAddReport")?.addEventListener("click", () => {
    const mrDate = document.getElementById("mrDate");
    if (mrDate && !mrDate.value) mrDate.value = getTodayIsoDate();
    modal?.classList.add("open");
  });
  document.getElementById("closeReportModal")?.addEventListener("click", () => modal?.classList.remove("open"));
  document.getElementById("cancelReportModal")?.addEventListener("click", () => modal?.classList.remove("open"));

  document.getElementById("addReportForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const dateVal = document.getElementById("mrDate").value || getTodayIsoDate();
    const shiftVal = parseInt(document.getElementById("mrShift").value, 10) || 1;
    const spkVal = document.getElementById("mrSpk").value || `SPK-${Date.now()}`;
    const createdAt = Date.now();

    const newReport = {
      _uid: `${dateVal}|${document.getElementById("mrLine").value}|${shiftVal}|${spkVal}|${createdAt}`,
      _pendingSync: true,
      createdAt,
      date: dateVal,
      line: document.getElementById("mrLine").value,
      shift: shiftVal,
      coord: document.getElementById("mrCoord").value,
      op: document.getElementById("mrOp").value,
      helper: document.getElementById("mrHelper").value,
      spk: spkVal,
      product: document.getElementById("mrProduct").value,
      gross: parseFloat(document.getElementById("mrGross").value) || 0,
      core: parseFloat(document.getElementById("mrCore").value) || 0,
      qty: parseInt(document.getElementById("mrQty").value, 10) || 0,
      waste: parseFloat(document.getElementById("mrWaste").value) || 0,
      runtime: parseInt(document.getElementById("mrRuntime").value, 10) || 0,
      procLt: parseInt(document.getElementById("mrProcLt").value, 10) || 0,
      coLt: parseInt(document.getElementById("mrCoLt").value, 10) || 0,
      maintDt: parseInt(document.getElementById("mrMaintDt").value, 10) || 0,
      ordDt: 0, mpDt: 0, extDt: 0,
      coeff: parseFloat(document.getElementById("mrCoeff").value) || 0.41,
      problem: document.getElementById("mrProblem").value || "-"
    };

    state.dailyReports.push(newReport);
    persistLocalState();
    modal?.classList.remove("open");

    const dashTo = document.getElementById("dashDateTo");
    if (dashTo && (!dashTo.value || dashTo.value < dateVal)) dashTo.value = dateVal;

    refreshAllCalculatedViews();
    await saveDailyReportToFirebase(newReport);
    refreshAllCalculatedViews();
  });
}

document.addEventListener("DOMContentLoaded", () => {
  hydrateFromLocalStorage();
  setupEvents();
  startLiveClock();
  refreshAllCalculatedViews();
  initFirebaseSync();
});
