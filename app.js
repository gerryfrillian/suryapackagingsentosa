/* ============================================================================
   PT SURYA PACKAGING SENTOSA — PRODUCTION, PPIC, QC & WAREHOUSE MES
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

let db = null;
let isApplyingRemote = false;
let saveConfigTimer = null;

if (typeof firebase !== "undefined") {
  if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
  db = firebase.firestore();
}

const I18N = {
  id: {
    nav_home_grp: "Beranda & Akses", nav_home: "Beranda",
    nav_exec_grp: "Eksekutif & Simulasi", nav_dashboard: "Dashboard", nav_simulasi: "Kalkulator Simulasi",
    nav_dept_grp: "Departemen Operasional", nav_dept_prod: "Produksi Departemen", nav_dept_ppic: "PPIC Departemen", nav_dept_qc: "QC Departemen", nav_gudang: "Gudang (4 Sub-Menu)",
    nav_form_grp: "Formulasi & Biaya", nav_hpp: "Production Cost", nav_catalog: "Katalog Formulasi",
    nav_ops_grp: "Laporan & Kapasitas", nav_daily: "Laporan Harian", nav_cap: "Kapasitas & Spesifikasi",
    ctx_label: "Formulasi Aktif (Live)",
    home_hero_title: "PT Surya Packaging Sentosa — Fokus Produksi",
    home_hero_sub: "\"Wrapping Your Trust\" — Ringkasan Tonase, Efisiensi, Waste & Kesiapan Lintas Departemen",
    pages: {
      "page-home": ["Beranda Produksi", "PT Surya Packaging Sentosa — Ringkasan Operasional Produksi (Non-Finansial)"],
      "page-dept-produksi": ["Produksi Departemen", "Kontrol Shift, SPK, Runtime & Pencapaian Output"],
      "page-dept-ppic": ["PPIC Departemen", "Planning Schedule Live FG & Stok Sementara BP/RM (Upload Excel)"],
      "page-dept-qc": ["QC Departemen", "Acuan Parameter Produk, Pengukuran & Laporan Shift"],
      "page-gudang": ["Sistem Gudang (4 Sub-Menu)", "Gudang Teknik, Gudang FG, Gudang BP & Gudang RM"],
      "page-dashboard": ["Master Executive Dashboard", "Production Monitoring, Efficiency, OEE & Live Cost"],
      "page-simulasi": ["What-If Simulation Calculator", "Price Simulation, QC Targets & Financial Projection"],
      "page-formulasi-3l": ["Formulation 3L (ABC)", "3-Layer Structure Setup, Create Product & Layer Modification"],
      "page-formulasi-5l": ["Formulation 5L (CABAC)", "5-Layer Structure Setup, Create Product & Layer Modification"],
      "page-hpp": ["Production Cost Calculator", "Raw Material Prices, Conversion/FOH & Price Recommendations"],
      "page-database-qc": ["Katalog Formulasi", "Saved Outputs from Formulation 3L (ABC) & 5L (CABAC) + QC"],
      "page-daily-report": ["Laporan Harian Produksi", "Multi-Product Shift Logs, Lost Time, DT & Power"],
      "page-kapasitas": ["Kapasitas & Spesifikasi", "L1–L4 Line Database, 1.730 kVA Projection & XHD-65/90/65-1850"]
    }
  },
  en: {
    nav_home_grp: "Home & Access", nav_home: "Home",
    nav_exec_grp: "Executive & Simulation", nav_dashboard: "Dashboard", nav_simulasi: "Simulation Calculator",
    nav_dept_grp: "Operations Departments", nav_dept_prod: "Production Dept", nav_dept_ppic: "PPIC Dept", nav_dept_qc: "QC Dept", nav_gudang: "Warehouses (4 Sub-Menus)",
    nav_form_grp: "Formulation & Costing", nav_hpp: "Production Cost", nav_catalog: "Formula Catalog",
    nav_ops_grp: "Reports & Capacity", nav_daily: "Daily Report", nav_cap: "Capacity & Specs",
    ctx_label: "Active Formulation (Live)",
    home_hero_title: "PT Surya Packaging Sentosa — Production Focus",
    home_hero_sub: "\"Wrapping Your Trust\" — Tonnage, Efficiency, Waste & Cross-Department Readiness",
    pages: {
      "page-home": ["Production Home", "PT Surya Packaging Sentosa — Production Operations Summary (Non-Financial)"],
      "page-dept-produksi": ["Production Department", "Shift Control, SPK, Runtime & Output Achievement"],
      "page-dept-ppic": ["PPIC Department", "Live FG-Integrated Schedule & Temporary BP/RM Stock (Excel Upload)"],
      "page-dept-qc": ["QC Department", "Product Reference Specs, Measurements & Shift Reports"],
      "page-gudang": ["Warehouse System (4 Sub-Menus)", "Engineering, FG, BP & RM Warehouses"],
      "page-dashboard": ["Master Executive Dashboard", "Production Monitoring, Efficiency, OEE & Live Cost"],
      "page-simulasi": ["What-If Simulation Calculator", "Price Simulation, QC Targets & Financial Projection"],
      "page-formulasi-3l": ["Formulation 3L (ABC)", "3-Layer Structure Setup, Create Product & Layer Modification"],
      "page-formulasi-5l": ["Formulation 5L (CABAC)", "5-Layer Structure Setup, Create Product & Layer Modification"],
      "page-hpp": ["Production Cost Calculator", "Raw Material Prices, Conversion/FOH & Price Recommendations"],
      "page-database-qc": ["Formula Catalog", "Saved Outputs from Formulation 3L (ABC) & 5L (CABAC) + QC"],
      "page-daily-report": ["Daily Production Report", "Multi-Product Shift Logs, Lost Time, DT & Power"],
      "page-kapasitas": ["Capacity & Specifications", "L1–L4 Line Database, 1.730 kVA Projection & XHD-65/90/65-1850"]
    }
  }
};

const PROTECTED_PAGES = ["page-dashboard", "page-simulasi", "page-hpp"];
const MENU_PASSWORD = "Spsfilm123";
let unlockedPages = {};
let pendingProtectedPage = null;
let currentPageId = "page-home";

const BASE_RECIPES = [
  "0. RnD Custom", "1. Standard Hand (15-20 µm)", "2. Stiff Holding (15-23 µm)",
  "3. Thin Down-Gauge (10-12 µm)", "4. Super Pre-Stretch (17-25 µm)", "5. Economy / Filler (17-25 µm)"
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
  "Hand Roll Stretch Film (17µm)", "Machine Roll Stretch Film (23µm)", "Down-Gauge Film (12µm)",
  "Super Pre-Stretch Film (20µm)", "Economy / Filler Film (18µm)", "Baby Roll Stretch Film (15µm)"
];

const QC_STANDARDS = {
  "Hand Roll Stretch Film (17µm)": { thick: 17, minElong: 180, minTensile: 120, minDart: 11, minPuncture: 13, clingRange: "0.20–0.50" },
  "Machine Roll Stretch Film (23µm)": { thick: 23, minElong: 220, minTensile: 145, minDart: 13, minPuncture: 15, clingRange: "0.25–0.55" },
  "Down-Gauge Film (12µm)": { thick: 12, minElong: 240, minTensile: 135, minDart: 12, minPuncture: 14, clingRange: "0.20–0.45" },
  "Super Pre-Stretch Film (20µm)": { thick: 20, minElong: 280, minTensile: 160, minDart: 15, minPuncture: 17, clingRange: "0.25–0.50" },
  "Economy / Filler Film (18µm)": { thick: 18, minElong: 160, minTensile: 105, minDart: 9.5, minPuncture: 11, clingRange: "0.18–0.48" },
  "Baby Roll Stretch Film (15µm)": { thick: 15, minElong: 190, minTensile: 118, minDart: 10.5, minPuncture: 12, clingRange: "0.20–0.50" }
};

function escapeHtml(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function cloneMatrix(src) {
  const out = {};
  RESIN_LIST.forEach((r) => {
    const arr = Array.isArray(src?.[r.key]) ? src[r.key] : [0, 0, 0];
    out[r.key] = [Number(arr[0]) || 0, Number(arr[1]) || 0, Number(arr[2]) || 0];
  });
  return out;
}

const state = {
  lang: "id",
  activeLayerKey: "3L",
  activeWarehouse: "TEKNIK",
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
  form5L: { recipe: "5. Economy / Filler (17-25 µm)", output: 340, dieWidth: 1500, batchKg: 1000, thickness: 17, rollWidth: 500, grossRoll: 2.5, coreWeight: 0.4, shares: [0.223, 0.554, 0.223], maxSafe: [78, 194, 0.223], screws: [65, 90, 65], custom: cloneMatrix(RECIPE_PRESETS["5. Economy / Filler (17-25 µm)"]) },
  hpp: { hoursMonth: 572, wastePct: 0.02, plnRate: 1115, kwLoad: 145, opCount: 12, opSalary: 4800000, indirectCount: 5, indirectSalary: 6200000, maintMonth: 12500000, deprMonth: 45000000, overheadMonth: 8500000, packagingPerRoll: 4200, includePackaging: false, targetMargin: 0.35 },
  ppicSchedules: [
    { wo: "WO-2701-01", product: "Hand Roll Stretch Film (17µm)", targetKg: 2000, start: "2027-01-02", end: "2027-01-03", manualFulfilledKg: 450 },
    { wo: "WO-2701-02", product: "Machine Roll Stretch Film (23µm)", targetKg: 3500, start: "2027-01-04", end: "2027-01-07", manualFulfilledKg: 0 },
    { wo: "WO-2701-03", product: "Economy / Filler Film (18µm)", targetKg: 1500, start: "2026-12-15", end: "2026-12-22", manualFulfilledKg: 0 }
  ],
  materialStock: [
    { category: "RM", code: "RM-C4", name: "LLDPE C4 (Butene)", stockKg: 18500, minKg: 5000, unit: "kg" },
    { category: "RM", code: "RM-C6", name: "LLDPE C6 (Hexene)", stockKg: 7200, minKg: 3000, unit: "kg" },
    { category: "RM", code: "RM-MLLDPE", name: "mLLDPE Metallocene", stockKg: 2400, minKg: 2500, unit: "kg" },
    { category: "BP", code: "BP-CORE3", name: "Paper Core 3 Inch", stockKg: 4100, minKg: 1500, unit: "kg" },
    { category: "BP", code: "BP-CARTON", name: "Master Carton Box", stockKg: 1800, minKg: 1000, unit: "kg" },
    { category: "BP", code: "BP-PIB", name: "Cling Masterbatch / PIB", stockKg: 650, minKg: 800, unit: "kg" }
  ],
  warehouses: {
    TEKNIK: [
      { code: "TK-01", name: "Heater Band Extruder 65mm", rack: "TK-A1", stock: 14, min: 6, unit: "pcs" },
      { code: "TK-02", name: "Screen Mesh 120# (Pack)", rack: "TK-A2", stock: 22, min: 10, unit: "pack" },
      { code: "TK-03", name: "Bearing Chill Roll 6316", rack: "TK-B1", stock: 3, min: 4, unit: "pcs" },
      { code: "TK-04", name: "Fuchs Renolin DTA 220", rack: "TK-C1", stock: 120, min: 60, unit: "L" }
    ],
    BP: [
      { code: "BP-01", name: "Paper Core 3 Inch", rack: "BP-A1", stock: 4100, min: 1500, unit: "kg" },
      { code: "BP-02", name: "Master Carton Box", rack: "BP-A2", stock: 1800, min: 1000, unit: "kg" },
      { code: "BP-03", name: "Cling Masterbatch / PIB", rack: "BP-B1", stock: 650, min: 800, unit: "kg" }
    ],
    RM: [
      { code: "RM-01", name: "LLDPE C4 (Butene)", rack: "RM-A1", stock: 18500, min: 5000, unit: "kg" },
      { code: "RM-02", name: "LLDPE C6 (Hexene)", rack: "RM-A2", stock: 7200, min: 3000, unit: "kg" },
      { code: "RM-03", name: "mLLDPE Metallocene", rack: "RM-B1", stock: 2400, min: 2500, unit: "kg" },
      { code: "RM-04", name: "Filler CaCO3", rack: "RM-B2", stock: 9500, min: 3000, unit: "kg" }
    ]
  },
  qcReports: [
    { date: "2026-12-18", shift: 1, inspector: "RINA WULANDARI", product: "Hand Roll Stretch Film (17µm)", thick: 17.1, elong: 215, tensile: 132, dart: 12.4, puncture: 14.2, cling: 0.32, notes: "OK - Shift 1" },
    { date: "2026-12-18", shift: 2, inspector: "RINA WULANDARI", product: "Machine Roll Stretch Film (23µm)", thick: 23.0, elong: 235, tensile: 154, dart: 14.0, puncture: 16.1, cling: 0.36, notes: "OK - Shift 2" }
  ],
  dailyReports: [
    { date: "2026-12-15", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1215-01", product: "Hand Roll Stretch Film (17µm)", gross: 2.5, core: 0.5, qty: 620, waste: 32, runtime: 450, procLt: 15, coLt: 15, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.42, problem: "Startup & roll tension adjustment" },
    { date: "2026-12-15", line: "Line 1", shift: 2, coord: "HENDRI WIJAYA", op: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", spk: "SPK-1215-02", product: "Machine Roll Stretch Film (23µm)", gross: 16.2, core: 1.2, qty: 118, waste: 38, runtime: 465, procLt: 5, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Normal, gauge change to 23µm" },
    { date: "2026-12-18", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1218-01A", product: "Hand Roll Stretch Film (17µm)", gross: 2.5, core: 0.5, qty: 420, waste: 14, runtime: 180, procLt: 5, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.40, problem: "Batch 1: Hand Roll 17µm (180 min)" },
    { date: "2026-12-18", line: "Line 1", shift: 2, coord: "HENDRI WIJAYA", op: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", spk: "SPK-1218-02A", product: "Machine Roll Stretch Film (23µm)", gross: 16.2, core: 1.2, qty: 82, waste: 20, runtime: 280, procLt: 5, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Batch 1: Machine Roll 23µm (280 min)" },
    { date: "2026-12-18", line: "Line 1", shift: 3, coord: "RAYA KUSUMA", op: "EKO SUSANTO", helper: "WAHYU HIDAYAT", spk: "SPK-1218-03", product: "Economy / Filler Film (18µm)", gross: 2.6, core: 0.5, qty: 740, waste: 36, runtime: 455, procLt: 10, coLt: 10, maintDt: 5, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Full shift Economy Filler 18µm" }
  ]
};

// Fix 5L maxSafe array default
state.form5L.maxSafe = [78, 194, 78];

const fmtRp = (n) => "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");
const fmtNum = (n, d = 0) => (Number(n) || 0).toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtPct = (n, d = 1) => fmtNum((Number(n) || 0) * 100, d) + "%";

function applyLanguage() {
  const dict = I18N[state.lang] || I18N.id;
  document.documentElement.lang = state.lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const k = el.dataset.i18n;
    if (dict[k]) el.textContent = dict[k];
  });
  const meta = dict.pages[currentPageId];
  if (meta) {
    document.getElementById("topbarTitle").textContent = meta[0];
    document.getElementById("topbarSubtitle").textContent = meta[1];
  }
}

function startLiveClock() {
  const el = document.getElementById("liveDateTimeText");
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const pad = (n) => String(n).padStart(2, "0");
  const tick = () => {
    if (!el) return;
    const now = new Date();
    const off = -now.getTimezoneOffset();
    const tz = off === 420 ? "WIB" : off === 480 ? "WITA" : off === 540 ? "WIT" : "UTC";
    el.textContent = `${days[now.getDay()]}, ${pad(now.getDate())} ${months[now.getMonth()]} ${now.getFullYear()} • ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())} ${tz}`;
  };
  tick();
  setInterval(tick, 1000);
}

/* ============================================================================
   FORMULATION & COST ENGINE
============================================================================ */
function getRecipesForLayer(layerKey) {
  return [...new Set([...BASE_RECIPES, ...state.catalog.filter((c) => c.layerKey === layerKey).map((c) => c.name)])];
}
function getCatalogItem(layerKey, name) { return state.catalog.find((c) => c.layerKey === layerKey && c.name === name) || null; }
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
  const layers = [0, 1, 2].map((idx) => ({ screw: formObj.screws[idx], share: formObj.shares[idx], thick: formObj.thickness * formObj.shares[idx], out: formObj.output * formObj.shares[idx], maxSafe: formObj.maxSafe[idx], status: (formObj.output * formObj.shares[idx]) <= formObj.maxSafe[idx] ? "SAFE" : "OVERLOAD" }));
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
  const packKg = h.includePackaging ? h.packagingPerRoll / f.netRoll : 0;
  const rows = [
    { name: "1. Machine & Utility Power", param: h.kwLoad, unit: "kW", mo: elecMo, hr: elecHr, kg: elecHr / outAct, note: "Avg load × PLN rate", editKey: "kwLoad" },
    { name: "2. Direct Operators (3 Shifts)", param: h.opCount, unit: "Staff", mo: opMo, hr: opMo / h.hoursMonth, kg: (opMo / h.hoursMonth) / outAct, note: "4 staff/shift × 3 shifts", editKey: "opCount" },
    { name: "3. Indirect Staff", param: h.indirectCount, unit: "Staff", mo: indMo, hr: indMo / h.hoursMonth, kg: (indMo / h.hoursMonth) / outAct, note: "Lead, QC, maint", editKey: "indirectCount" },
    { name: "4. Spare Parts, Oil & Maintenance", param: 1, unit: "Pkg", mo: h.maintMonth, hr: h.maintMonth / h.hoursMonth, kg: (h.maintMonth / h.hoursMonth) / outAct, note: "Screen mesh & heaters", editMoneyKey: "maintMonth" },
    { name: "5. Machine & Building Depreciation", param: 1, unit: "Pkg", mo: h.deprMonth, hr: h.deprMonth / h.hoursMonth, kg: (h.deprMonth / h.hoursMonth) / outAct, note: "Line & facility depreciation", editMoneyKey: "deprMonth" },
    { name: "6. Plant Overhead (Forklift/EHS/GA)", param: 1, unit: "Pkg", mo: h.overheadMonth, hr: h.overheadMonth / h.hoursMonth, kg: (h.overheadMonth / h.hoursMonth) / outAct, note: "Fuel, water, EHS & admin", editMoneyKey: "overheadMonth" },
    { name: "7. Packaging (Core + Carton/Roll)", param: h.packagingPerRoll, unit: "Rp/Roll", mo: packKg * outAct * h.hoursMonth, hr: packKg * outAct, kg: packKg, note: "Packaging cost per roll", editKey: "packagingPerRoll" }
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

function computeProductionMetrics(from, to, lineFilter) {
  const allRows = state.dailyReports;
  const filtered = allRows.filter((r) => (!from || r.date >= from) && (!to || r.date <= to) && (lineFilter === "ALL" || r.line === lineFilter));
  let totQty = 0, totNett = 0, totTarget = 0, totRun = 0, totWaste = 0, totKwh = 0, ltProc = 0, ltCo = 0, dtMaint = 0, dtOther = 0, allNett = 0;
  allRows.forEach((r) => { allNett += (r.gross - r.core) * r.qty; });
  const prodMap = Object.fromEntries(PRODUCT_CATALOG.map((p) => [p, { qty: 0, nett: 0, runtime: 0, target: 0, waste: 0 }]));
  const coordMap = { "BUDI SANTOSO": 0, "HENDRI WIJAYA": 0, "RAYA KUSUMA": 0 };
  const lineMap = { "Line 1": { nett: 0, target: 0 }, "Line 2": { nett: 0, target: 0 }, "Line 3": { nett: 0, target: 0 }, "Line 4": { nett: 0, target: 0 } };
  filtered.forEach((r) => {
    const nett = (r.gross - r.core) * r.qty, target = 2000 * ((r.runtime || 0) / 480);
    totQty += r.qty || 0; totNett += nett; totTarget += target; totRun += r.runtime || 0; totWaste += r.waste || 0; totKwh += nett * (r.coeff || 0);
    ltProc += r.procLt || 0; ltCo += r.coLt || 0; dtMaint += r.maintDt || 0; dtOther += (r.ordDt || 0) + (r.mpDt || 0) + (r.extDt || 0);
    if (prodMap[r.product]) { prodMap[r.product].qty += r.qty || 0; prodMap[r.product].nett += nett; prodMap[r.product].runtime += r.runtime || 0; prodMap[r.product].target += target; prodMap[r.product].waste += r.waste || 0; }
    if (coordMap[r.coord] !== undefined) coordMap[r.coord] += nett;
    if (lineMap[r.line]) { lineMap[r.line].nett += nett; lineMap[r.line].target += target; }
  });
  const totalDt = dtMaint + dtOther, totalScheduled = totRun + ltProc + ltCo + totalDt;
  const eff = totTarget > 0 ? totNett / totTarget : 0, wastePct = totNett > 0 ? totWaste / totNett : 0;
  const oee = (totalScheduled > 0 ? totRun / totalScheduled : 0) * eff * Math.max(0, 1 - wastePct);
  return { totQty, totNett, allNett, totTarget, totRun, totWaste, totalDt, totalScheduled, eff, wastePct, oee, kwhPerTon: totNett > 0 ? totKwh / (totNett / 1000) : 0, ltProc, ltCo, dtMaint, dtOther, prodMap, coordMap, lineMap };
}

/* ============================================================================
   DEPARTMENTS & WAREHOUSE RENDERERS
============================================================================ */
function getFgByProductAndRange(product, start, end) {
  const fromLogs = state.dailyReports
    .filter((r) => r.product === product && (!start || r.date >= start) && (!end || r.date <= end))
    .reduce((s, r) => s + (r.gross - r.core) * r.qty, 0);
  return fromLogs;
}

function renderDeptProduksi() {
  const m = computeProductionMetrics("", "", "ALL");
  document.getElementById("prodKpiActual").textContent = `${fmtNum(m.totNett, 1)} kg`;
  document.getElementById("prodKpiRolls").textContent = `${fmtNum(m.totQty)} Rolls`;
  document.getElementById("prodKpiEff").textContent = fmtPct(m.eff);
  document.getElementById("prodKpiRuntime").textContent = `Runtime: ${fmtNum(m.totRun)} min`;
  document.getElementById("prodKpiWaste").textContent = `${fmtNum(m.totWaste, 1)} kg`;
  document.getElementById("prodKpiWastePct").textContent = fmtPct(m.wastePct, 2);
  document.getElementById("prodKpiDt").textContent = `${fmtNum(m.totalDt)} min`;

  document.getElementById("deptProdBody").innerHTML = state.dailyReports.slice(-12).reverse().map((r) => {
    const nett = (r.gross - r.core) * r.qty;
    return `<tr><td>${escapeHtml(r.date)}</td><td>${escapeHtml(r.line)}</td><td>Shift ${r.shift}</td><td><strong>${escapeHtml(r.spk)}</strong></td><td>${escapeHtml(r.product)}</td><td class="num"><strong>${fmtNum(nett, 1)}</strong></td><td class="num">${fmtNum(r.waste, 1)}</td><td class="num">${r.runtime} min</td><td class="wrap-col">${escapeHtml(r.problem)}</td></tr>`;
  }).join("");
}

function renderDeptPpic() {
  document.getElementById("ppicScheduleBody").innerHTML = state.ppicSchedules.map((s) => {
    const fgAuto = getFgByProductAndRange(s.product, s.start, s.end);
    const fulfilled = fgAuto + (Number(s.manualFulfilledKg) || 0);
    const rem = Math.max(0, s.targetKg - fulfilled);
    const pct = s.targetKg > 0 ? Math.min(1, fulfilled / s.targetKg) : 0;
    const done = fulfilled >= s.targetKg;
    return `<tr>
      <td><strong>${escapeHtml(s.wo)}</strong></td>
      <td>${escapeHtml(s.product)}</td>
      <td>${escapeHtml(s.start)} → ${escapeHtml(s.end)}</td>
      <td class="num">${fmtNum(s.targetKg)}</td>
      <td class="num text-success"><strong>${fmtNum(fulfilled, 1)}</strong></td>
      <td class="num">${fmtNum(rem, 1)}</td>
      <td class="num"><div class="progress-bar"><div class="progress-fill" style="width:${(pct * 100).toFixed(0)}%"></div></div>${fmtPct(pct, 0)}</td>
      <td><span class="pill ${done ? "pill-success" : fulfilled > 0 ? "pill-warning" : "pill-info"}">${done ? "TERPENUHI" : fulfilled > 0 ? "BERJALAN" : "TERJADWAL"}</span></td>
    </tr>`;
  }).join("");

  document.getElementById("ppicStockBody").innerHTML = state.materialStock.map((m) => {
    const low = m.stockKg < m.minKg;
    return `<tr><td><span class="pill ${m.category === "RM" ? "pill-burgundy" : "pill-info"}">${escapeHtml(m.category)}</span></td><td>${escapeHtml(m.code)}</td><td><strong>${escapeHtml(m.name)}</strong></td><td class="num"><strong>${fmtNum(m.stockKg)}</strong></td><td class="num">${fmtNum(m.minKg)}</td><td>${escapeHtml(m.unit)}</td><td><span class="pill ${low ? "pill-danger" : "pill-success"}">${low ? "LOW STOCK" : "OK"}</span></td></tr>`;
  }).join("");
}

function renderDeptQc() {
  document.getElementById("qcSpecBody").innerHTML = Object.entries(QC_STANDARDS).map(([prod, st]) => `
    <tr><td><strong>${escapeHtml(prod)}</strong></td><td class="num">${st.thick}</td><td class="num">${st.minElong}%</td><td class="num">${st.minTensile} N</td><td class="num">${st.minDart} N</td><td class="num">${st.minPuncture} N</td><td>${st.clingRange} N</td></tr>
  `).join("");

  document.getElementById("qcReportBody").innerHTML = state.qcReports.slice().reverse().map((q) => {
    const std = QC_STANDARDS[q.product] || QC_STANDARDS["Hand Roll Stretch Film (17µm)"];
    const pass = q.elong >= std.minElong && q.tensile >= std.minTensile && q.dart >= std.minDart && q.puncture >= std.minPuncture;
    return `<tr><td>${escapeHtml(q.date)}</td><td>S${q.shift}</td><td>${escapeHtml(q.inspector)}</td><td><strong>${escapeHtml(q.product)}</strong></td><td class="num">${q.thick}</td><td class="num">${q.elong}%</td><td class="num">${q.tensile} N</td><td class="num">${q.dart} N</td><td class="num">${q.puncture} N</td><td class="num">${q.cling} N</td><td><span class="pill ${pass ? "pill-success" : "pill-danger"}">${pass ? "PASS" : "FAIL"}</span></td><td class="wrap-col">${escapeHtml(q.notes)}</td></tr>`;
  }).join("");
}

function renderWarehouse() {
  const wh = state.activeWarehouse;
  let rows = [];
  if (wh === "FG") {
    const map = Object.fromEntries(PRODUCT_CATALOG.map((p) => [p, 0]));
    state.dailyReports.forEach((r) => { if (map[r.product] !== undefined) map[r.product] += (r.gross - r.core) * r.qty; });
    rows = Object.entries(map).map(([name, stock], i) => ({ code: `FG-0${i + 1}`, name, rack: `FG-R${i + 1}`, stock: Math.round(stock), min: 1000, unit: "kg" }));
  } else {
    rows = state.warehouses[wh] || [];
  }
  document.getElementById("warehouseBody").innerHTML = rows.map((it) => {
    const low = it.stock < it.min;
    return `<tr><td>${escapeHtml(it.code)}</td><td><strong>${escapeHtml(it.name)}</strong></td><td>${escapeHtml(it.rack)}</td><td class="num"><strong>${fmtNum(it.stock)}</strong></td><td class="num">${fmtNum(it.min)}</td><td>${escapeHtml(it.unit)}</td><td><span class="pill ${low ? "pill-danger" : "pill-success"}">${low ? "LOW" : "OK"}</span></td></tr>`;
  }).join("");
}

function renderHomeMetrics() {
  const m = computeProductionMetrics(document.getElementById("dashDateFrom").value, document.getElementById("dashDateTo").value, document.getElementById("dashLineFilter").value);
  document.getElementById("homeOeeVal").textContent = fmtPct(m.oee);
  document.getElementById("homeKpiNett").textContent = `${fmtNum(m.totNett / 1000, 2)} Ton`;
  document.getElementById("homeKpiNettSub").textContent = `${fmtNum(m.totQty)} Rolls`;
  document.getElementById("homeKpiEff").textContent = fmtPct(m.eff);
  document.getElementById("homeKpiEffSub").textContent = `Runtime: ${fmtNum(m.totRun)} min`;
  document.getElementById("homeKpiWaste").textContent = fmtPct(m.wastePct, 2);
  document.getElementById("homeKpiWasteSub").textContent = `Waste: ${fmtNum(m.totWaste)} kg`;
  document.getElementById("homeKpiEnergy").textContent = `${fmtNum(m.kwhPerTon, 1)} kWh/T`;
  document.getElementById("homeKpiDtSub").textContent = `Downtime: ${fmtNum(m.totalDt)} min`;

  const lowStockCount = state.materialStock.filter((x) => x.stockKg < x.minKg).length;
  document.getElementById("homeDeptSummary").innerHTML = `
    <div class="sop-item"><div class="sop-top"><strong>Produksi Departemen</strong><span class="pill pill-success">AKTIF</span></div><div class="sop-meta"><span>${state.dailyReports.length} log shift tercatat • Efisiensi ${fmtPct(m.eff)}</span></div></div>
    <div class="sop-item"><div class="sop-top"><strong>PPIC Departemen</strong><span class="pill ${lowStockCount ? "pill-warning" : "pill-success"}">${state.ppicSchedules.length} Jadwal • ${lowStockCount} Low Stock</span></div><div class="sop-meta"><span>Terintegrasi otomatis dengan hasil FG</span></div></div>
    <div class="sop-item"><div class="sop-top"><strong>QC Departemen</strong><span class="pill pill-info">${state.qcReports.length} Laporan Shift</span></div><div class="sop-meta"><span>Parameter acuan 6 tipe stretch film aktif</span></div></div>
  `;
}

/* ============================================================================
   EXISTING CORE RENDERERS (WITH SIM LAYER FIX)
============================================================================ */
let chartTargetActual = null, chartEfficiency = null;
function renderDashboard() {
  const from = document.getElementById("dashDateFrom").value, to = document.getElementById("dashDateTo").value, lineFilter = document.getElementById("dashLineFilter").value;
  const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L;
  const hppCalc = calcFohAndHpp(state.activeLayerKey, activeForm);
  const liveHpp = hppCalc.hppAllIn, dashSellExcl = liveHpp / (1 - 0.15);
  document.getElementById("sidebarActiveLayer").textContent = state.activeLayerKey === "3L" ? "3 Layer (ABC)" : "5 Layer (CABAC)";
  document.getElementById("sidebarActiveHpp").textContent = `Cost: ${fmtRp(liveHpp)} / kg`;
  const m = computeProductionMetrics(from, to, lineFilter), estValHpp = m.totNett * liveHpp;
  document.getElementById("dashFilterLabel").textContent = `${lineFilter} (${from} to ${to})`;
  document.getElementById("dashOee").textContent = fmtPct(m.oee);
  document.getElementById("kpiNett").textContent = `${fmtNum(m.totNett / 1000, 2)} Ton`;
  document.getElementById("kpiNettSub").textContent = `Todate: ${fmtNum(m.allNett / 1000, 2)} Ton (${fmtNum(m.totQty)} Rolls)`;
  document.getElementById("kpiEff").textContent = fmtPct(m.eff);
  document.getElementById("kpiEffSub").textContent = `Runtime: ${fmtNum(m.totRun)} min | DT: ${fmtNum(m.totalDt)} min`;
  document.getElementById("kpiWaste").textContent = fmtPct(m.wastePct, 2);
  document.getElementById("kpiWasteSub").textContent = `Waste: ${fmtNum(m.totWaste)} kg | ${fmtNum(m.kwhPerTon, 1)} kWh/T`;
  document.getElementById("kpiHpp").textContent = fmtRp(liveHpp);
  document.getElementById("kpiHppSub").textContent = `Resin Net: ${fmtRp(hppCalc.form.resinNet)}/kg`;
  document.getElementById("kpiValue").textContent = fmtRp(estValHpp);
  document.getElementById("kpiValueSub").textContent = `Est. Sales (15%): ${fmtRp(m.totNett * dashSellExcl)}`;
  document.getElementById("dashProductBody").innerHTML = PRODUCT_CATALOG.map((name) => {
    const d = m.prodMap[name], pEff = d.target > 0 ? d.nett / d.target : 0, pWaste = d.nett > 0 ? d.waste / d.nett : 0;
    return `<tr><td><strong>${escapeHtml(name)}</strong></td><td class="num">${fmtNum(d.qty)}</td><td class="num">${fmtNum(d.nett / 1000, 2)}</td><td class="num">${fmtNum(d.runtime)}</td><td class="num">${fmtNum(d.target)}</td><td class="num"><strong>${fmtNum(d.nett)}</strong></td><td class="num"><span class="pill ${pEff >= 0.9 ? "pill-success" : pEff >= 0.75 ? "pill-warning" : "pill-danger"}">${fmtPct(pEff)}</span></td><td class="num">${fmtPct(pWaste, 2)}</td><td class="num">${fmtRp(liveHpp)}</td><td class="num"><strong>${fmtRp(d.nett * liveHpp)}</strong></td></tr>`;
  }).join("");
  document.getElementById("dashProductFoot").innerHTML = `<tr><td>TOTAL ${lineFilter}</td><td class="num">${fmtNum(m.totQty)}</td><td class="num">${fmtNum(m.totNett / 1000, 2)}</td><td class="num">${fmtNum(m.totRun)}</td><td class="num">${fmtNum(m.totTarget)}</td><td class="num">${fmtNum(m.totNett)}</td><td class="num">${fmtPct(m.eff)}</td><td class="num">${fmtPct(m.wastePct, 2)}</td><td class="num">${fmtRp(liveHpp)}</td><td class="num">${fmtRp(estValHpp)}</td></tr>`;
  document.getElementById("dashMachineBody").innerHTML = Object.entries(m.lineMap).map(([ln, v]) => `<tr><td><strong>${ln}</strong></td><td class="num">${fmtNum(v.nett / 1000, 2)}</td><td class="num">${fmtNum(v.target / 1000, 2)}</td><td class="num">${fmtPct(v.target > 0 ? v.nett / v.target : 0)}</td></tr>`).join("");
  document.getElementById("dashDtBody").innerHTML = [["Process (LT)", m.ltProc], ["Change Order (LT)", m.ltCo], ["Maintenance (DT)", m.dtMaint], ["Order/MP/Ext (DT)", m.dtOther]].map(([lbl, mn]) => `<tr><td>${lbl}</td><td class="num">${fmtNum(mn)}</td><td class="num">${fmtNum(mn)}</td><td class="num">${fmtPct(m.totalScheduled > 0 ? mn / m.totalScheduled : 0)}</td></tr>`).join("");
  document.getElementById("dashCoordBody").innerHTML = Object.entries(m.coordMap).map(([c, v]) => `<tr><td>${c}</td><td class="num"><strong>${fmtNum(v)}</strong></td></tr>`).join("");
  const c1 = document.getElementById("chartTargetActual"), c2 = document.getElementById("chartEfficiency");
  if (c1 && c2 && typeof Chart !== "undefined") {
    const lbls = ["Hand 17µm", "Mach 23µm", "Down 12µm", "Stretch 20µm", "Econ 18µm", "Baby 15µm"];
    if (chartTargetActual) chartTargetActual.destroy();
    chartTargetActual = new Chart(c1, { type: "bar", data: { labels: lbls, datasets: [{ label: "Target (kg)", data: PRODUCT_CATALOG.map((p) => Math.round(m.prodMap[p].target)), backgroundColor: "#d9b4be" }, { label: "Actual (kg)", data: PRODUCT_CATALOG.map((p) => Math.round(m.prodMap[p].nett)), backgroundColor: "#7a1c35" }] }, options: { responsive: true, maintainAspectRatio: false } });
    if (chartEfficiency) chartEfficiency.destroy();
    chartEfficiency = new Chart(c2, { type: "bar", data: { labels: lbls, datasets: [{ label: "Eff (%)", data: PRODUCT_CATALOG.map((p) => m.prodMap[p].target > 0 ? +((m.prodMap[p].nett / m.prodMap[p].target) * 100).toFixed(1) : 0), backgroundColor: "#0f766e" }] }, options: { indexAxis: "y", responsive: true, maintainAspectRatio: false } });
  }
  const f = hppCalc.form;
  document.getElementById("dashSpecList").innerHTML = [["Active Layer", state.activeLayerKey], ["Product", f.recipe], ["Output", `${activeForm.output} kg/hr`]].map(([k, v]) => `<div class="kv-row"><span>${k}</span><strong>${escapeHtml(v)}</strong></div>`).join("");
  document.getElementById("dashLiveCostGrid").innerHTML = [["Net Resin", fmtRp(f.resinNet), false], ["Waste", fmtRp(hppCalc.wasteKg), false], ["FOH / kg", fmtRp(hppCalc.totalKg), false], ["All-In / kg", fmtRp(liveHpp), true]].map(([k, v, hl]) => `<div class="mini-metric ${hl ? "highlight" : ""}"><span>${k}</span><strong>${v}</strong></div>`).join("");
}

function initSimulasiDropdown(layerKey = "3L") {
  const sel = document.getElementById("simRecipe");
  if (!sel) return;
  const prev = sel.value;
  const names = getRecipesForLayer(layerKey);
  sel.innerHTML = names.map((r) => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join("");
  sel.value = names.includes(prev) ? prev : names[1] || names[0];
}

function renderSimulasi() {
  const lineName = document.getElementById("simLine").value;
  const layerKey = document.getElementById("simLayer").value.startsWith("3") ? "3L" : "5L";
  const recipe = document.getElementById("simRecipe").value;
  const thick = parseFloat(document.getElementById("simThickness").value) || 17;
  const width = parseFloat(document.getElementById("simWidth").value) || 500;
  const length = parseFloat(document.getElementById("simLength").value) || 1500;
  const core = parseFloat(document.getElementById("simCore").value) || 0.5;
  const margin = (parseFloat(document.getElementById("simMargin").value) || 15) / 100;
  const ppn = (parseFloat(document.getElementById("simPpn").value) || 11) / 100;
  const lineObj = LINES_DB.find((l) => l.name === lineName) || LINES_DB[0];
  const catalogCalc = getAllCatalogCalculations();
  const matched = catalogCalc.find((d) => d.name === recipe && d.layerKey === layerKey) || catalogCalc[0];
  const simForm = layerKey === "3L" ? state.form3L : state.form5L;
  const fohKg = calcFohAndHpp(layerKey, simForm, lineObj.activeOut).totalKg;
  const resinNet = matched.calc.resinNet;
  const hppAllIn = resinNet + resinNet * (lineObj.waste / (1 - lineObj.waste)) + fohKg;
  const netRoll = (thick * width * length * matched.calc.density) / 1000000;
  const sellExcl = hppAllIn / (1 - margin), sellIncl = sellExcl * (1 + ppn), profitKg = sellExcl - hppAllIn;
  document.getElementById("simActiveLineSpec").textContent = `${lineObj.status} — ${lineObj.model} (${layerKey})`;
  document.getElementById("simOutCap").textContent = `${fmtNum(lineObj.activeOut)} kg/h`;
  document.getElementById("simOutCapSub").textContent = `Daily Output (22h): ${fmtNum(lineObj.activeOut * 22)} kg`;
  document.getElementById("simOutHpp").textContent = fmtRp(hppAllIn);
  document.getElementById("simOutResinSub").textContent = `Resin Net: ${fmtRp(resinNet)} / kg`;
  document.getElementById("simResultGrid").innerHTML = [["Net / Roll", `${fmtNum(netRoll, 2)} kg`, false], ["Gross (+Core)", `${fmtNum(netRoll + core, 2)} kg`, false], ["All-In / Roll", fmtRp(hppAllIn * netRoll), true], ["Rec. Price", fmtRp(sellExcl), true]].map(([k, v, hl]) => `<div class="mini-metric ${hl ? "highlight" : ""}"><span>${k}</span><strong>${v}</strong></div>`).join("");
  const cand = catalogCalc.filter((d) => d.layerKey === layerKey).sort((a, b) => a.calc.resinNet - b.calc.resinNet)[0];
  document.getElementById("qcRecName").textContent = cand ? cand.name : "-";
  document.getElementById("qcRecResin").textContent = cand ? `${fmtRp(cand.calc.resinNet)}/kg` : "-";
  document.getElementById("qcRecHpp").textContent = cand ? `${fmtRp(cand.calc.resinNet + fohKg)}/kg` : "-";
  document.getElementById("simFinTitle").textContent = `4. Financial Projection — ${lineName}`;
  document.getElementById("simFinBody").innerHTML = [["All-In Cost", hppAllIn], ["Selling (Excl VAT)", sellExcl], ["Selling (Incl VAT)", sellIncl], ["Net Profit", profitKg]].map(([lbl, v]) => `<tr><td><strong>${lbl}</strong></td><td class="num">${fmtRp(v)}</td><td class="num">${fmtRp(v * netRoll)}</td><td class="num">${fmtRp(v * lineObj.activeOut)}</td><td class="num">${fmtRp(v * lineObj.activeOut * 22)}</td><td class="num">${fmtRp(v * lineObj.activeOut * 572)}</td><td><span class="pill pill-burgundy">LIVE</span></td></tr>`).join("");
}

function renderFormulasiPage(layerKey) {
  const is3L = layerKey === "3L", formObj = is3L ? state.form3L : state.form5L;
  const container = document.getElementById(is3L ? "formulasi3LContainer" : "formulasi5LContainer");
  if (!container) return;
  const recipeOptions = getRecipesForLayer(layerKey);
  if (!recipeOptions.includes(formObj.recipe)) formObj.recipe = recipeOptions[0];
  const f = calcFormulation(layerKey, formObj), isEditing = !!state.modifyUnlocked[layerKey];
  container.innerHTML = `<div class="card"><div class="card-header"><div><h3>${is3L ? "3L (ABC)" : "5L (CABAC)"} — ${escapeHtml(formObj.recipe)}</h3><p class="muted">Resin Net: ${fmtRp(f.resinNet)}/kg • Density: ${fmtNum(f.density, 3)}</p></div><div class="toolbar-actions">${!isEditing ? `<button class="btn-ghost" id="btnModif_${layerKey}">✏️ Modify</button>` : `<button class="btn-primary" id="btnSaveModif_${layerKey}">💾 Save</button>`}</div></div><div class="create-product-bar"><input type="text" id="newProdName_${layerKey}" placeholder="Nama produk baru..." style="flex:1;" /><button class="btn-primary" id="btnCreateSave_${layerKey}">+ Save to Catalog</button></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Resin</th><th class="num">A %</th><th class="num">B %</th><th class="num">C %</th><th class="num">Batch kg</th></tr></thead><tbody>${f.items.map((it) => `<tr><td>${escapeHtml(it.name)}</td><td class="num"><input type="number" class="input-table ${isEditing ? "" : "locked-cell"}" ${isEditing ? "" : "disabled"} data-mat="${it.key}:0" value="${(it.a * 100).toFixed(1)}" /></td><td class="num"><input type="number" class="input-table ${isEditing ? "" : "locked-cell"}" ${isEditing ? "" : "disabled"} data-mat="${it.key}:1" value="${(it.b * 100).toFixed(1)}" /></td><td class="num"><input type="number" class="input-table ${isEditing ? "" : "locked-cell"}" ${isEditing ? "" : "disabled"} data-mat="${it.key}:2" value="${(it.c * 100).toFixed(1)}" /></td><td class="num">${fmtNum(it.batchKg, 1)}</td></tr>`).join("")}</tbody></table></div></div>`;
  document.getElementById(`btnModif_${layerKey}`)?.addEventListener("click", () => { formObj.custom = cloneMatrix(getCompositionMatrix(layerKey, formObj, formObj.recipe)); state.modifyUnlocked[layerKey] = true; renderFormulasiPage(layerKey); });
  document.getElementById(`btnSaveModif_${layerKey}`)?.addEventListener("click", () => { saveCurrentFormToCatalog(layerKey, formObj.recipe, "Modified"); });
  document.getElementById(`btnCreateSave_${layerKey}`)?.addEventListener("click", () => { const v = document.getElementById(`newProdName_${layerKey}`).value.trim(); if (v) saveCurrentFormToCatalog(layerKey, v, "New Product"); });
  container.querySelectorAll("[data-mat]").forEach((el) => el.addEventListener("change", () => { const [k, i] = el.dataset.mat.split(":"); formObj.custom[k][+i] = (parseFloat(el.value) || 0) / 100; }));
}

function saveCurrentFormToCatalog(layerKey, name, source) {
  const is3L = layerKey === "3L", formObj = is3L ? state.form3L : state.form5L;
  const entry = { id: `${layerKey}|${name}`, name, layerKey, layerLabel: is3L ? "3 Layer (ABC)" : "5 Layer (CABAC)", source, shares: [...formObj.shares], matrix: cloneMatrix(formObj.custom), thickness: formObj.thickness, output: formObj.output, updatedAt: Date.now() };
  const idx = state.catalog.findIndex((c) => c.id === entry.id);
  if (idx >= 0) state.catalog[idx] = entry; else state.catalog.push(entry);
  formObj.recipe = name; state.modifyUnlocked[layerKey] = false;
  refreshAllCalculatedViews();
  if (db) db.collection("formula_catalog").doc(encodeURIComponent(entry.id)).set(entry, { merge: true }).catch(console.error);
}

function renderHppPage() {
  const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L, calc = calcFohAndHpp(state.activeLayerKey, activeForm), f = calc.form;
  document.getElementById("hppSourceBadge").textContent = `Source: ${state.activeLayerKey} — ${f.recipe}`;
  document.getElementById("hppKpiResin").textContent = fmtRp(f.resinNet);
  document.getElementById("hppKpiFoh").textContent = fmtRp(calc.totalKg);
  document.getElementById("hppKpiTotal").textContent = fmtRp(calc.hppAllIn);
  document.getElementById("hppKpiFinal").textContent = fmtRp(calc.sellIncl);
  document.getElementById("hppResinBody").innerHTML = f.items.map((it) => `<tr><td>${escapeHtml(it.name)}</td><td class="num">${fmtRp(it.price)}</td><td class="num">${fmtPct(it.a)}</td><td class="num">${fmtPct(it.b)}</td><td class="num">${fmtPct(it.c)}</td><td class="num">${fmtPct(it.weighted)}</td><td class="num">${fmtRp(it.costPerKg)}</td></tr>`).join("");
  document.getElementById("hppFohBody").innerHTML = calc.rows.map((r) => `<tr><td>${r.name}</td><td class="num">${r.param}</td><td>${r.unit}</td><td class="num">${fmtRp(r.mo)}</td><td class="num">${fmtRp(r.hr)}</td><td class="num">${fmtRp(r.kg)}</td><td>${r.note}</td></tr>`).join("");
  document.getElementById("hppRecapBody").innerHTML = [["Net Resin", f.resinNet], ["Waste", calc.wasteKg], ["FOH", calc.totalKg], ["All-In", calc.hppAllIn], ["Selling (Excl VAT)", calc.sellExcl], ["Selling (+11% VAT)", calc.sellIncl]].map(([l, v]) => `<tr><td><strong>${l}</strong></td><td class="num">${fmtRp(v)}</td><td class="num">${fmtRp(v * f.netRoll)}</td><td class="num">—</td><td>—</td></tr>`).join("");
}

function renderDatabaseQc() {
  const lf = document.getElementById("dbLayerFilter").value, q = document.getElementById("dbSearch").value.toLowerCase();
  const rows = getAllCatalogCalculations().filter((d) => (lf === "ALL" || d.layerLabel === lf) && (!q || d.name.toLowerCase().includes(q)));
  document.getElementById("dbRecipeBody").innerHTML = rows.map((d) => `<tr><td><strong>${escapeHtml(d.name)}</strong></td><td>${d.layerLabel}</td><td>${d.source}</td><td class="num">${fmtPct(d.calc.wMap.c4)}</td><td class="num">${fmtPct(d.calc.wMap.c6)}</td><td class="num">${fmtPct(d.calc.wMap.mlldpe)}</td><td class="num">${fmtPct(d.calc.wMap.cling)}</td><td class="num">${fmtPct(d.calc.wMap.filler)}</td><td class="num">${fmtNum(d.calc.density, 3)}</td><td class="num">${d.calc.qc.optStretch}%</td><td class="num">${d.calc.qc.elongation}%</td><td class="num">${d.calc.qc.tensile} N</td><td class="num">${d.calc.qc.dart} N</td><td class="num">${d.calc.qc.puncture} N</td><td class="num">${d.calc.qc.peelCling} N</td><td><button class="btn-ghost btn-sm" data-load-catalog="${d.id}">Load</button></td></tr>`).join("");
  document.querySelectorAll("[data-load-catalog]").forEach((btn) => btn.addEventListener("click", () => {
    const item = state.catalog.find((c) => c.id === btn.dataset.loadCatalog);
    if (!item) return;
    const formObj = item.layerKey === "3L" ? state.form3L : state.form5L;
    formObj.recipe = item.name; formObj.shares = [...item.shares]; formObj.custom = cloneMatrix(item.matrix);
    refreshAllCalculatedViews();
    openPageDirectly(item.layerKey === "3L" ? "page-formulasi-3l" : "page-formulasi-5l");
  }));
}

function renderDailyReport() {
  const sf = document.getElementById("drShiftFilter").value;
  const rows = state.dailyReports.filter((r) => sf === "ALL" || String(r.shift) === sf);
  document.getElementById("drHead").innerHTML = `<tr><th>Date</th><th>Line</th><th>Shift</th><th>SPK</th><th>Product</th><th class="num">Qty</th><th class="num">Nett (kg)</th><th class="num">Waste</th><th class="num">Runtime</th><th>Problem</th></tr>`;
  document.getElementById("drBody").innerHTML = rows.map((r) => `<tr><td>${escapeHtml(r.date)}</td><td>${escapeHtml(r.line)}</td><td>S${r.shift}</td><td><strong>${escapeHtml(r.spk)}</strong></td><td>${escapeHtml(r.product)}</td><td class="num">${r.qty}</td><td class="num"><strong>${fmtNum((r.gross - r.core) * r.qty, 1)}</strong></td><td class="num">${r.waste}</td><td class="num">${r.runtime}</td><td>${escapeHtml(r.problem)}</td></tr>`).join("");
}

function renderKapasitasPage() {
  document.getElementById("capLineBody").innerHTML = LINES_DB.map((l) => `<tr><td><strong>${l.name}</strong></td><td>${l.status}</td><td>${l.model}</td><td>${l.layer}</td><td class="num">${l.width}</td><td class="num">${l.maxCap}</td><td class="num">${l.activeOut}</td><td class="num">${l.kw}</td><td class="num">${l.hours}</td><td class="num">${fmtNum(l.activeOut * 22)}</td><td class="num">${fmtNum(l.activeOut * l.hours)}</td></tr>`).join("");
  document.getElementById("capMachineSpecs").innerHTML = [["General", "Model", "XHD-65/90/65-1850", "Max 350 kg/h"], ["Utilities", "Transformer", "1.730 kVA (20 kV)", "Chiller 3×10 HP"]].map(([c, t, v, n]) => `<div class="spec-card"><div class="spec-cat">${c}</div><h4>${t}</h4><div class="spec-val">${v}</div><div class="spec-note">${n}</div></div>`).join("");
}

function refreshAllCalculatedViews() {
  const simLayerKey = document.getElementById("simLayer")?.value?.startsWith("5") ? "5L" : "3L";
  initSimulasiDropdown(simLayerKey);
  renderHomeMetrics();
  renderDeptProduksi();
  renderDeptPpic();
  renderDeptQc();
  renderWarehouse();
  renderDashboard();
  renderSimulasi();
  renderFormulasiPage("3L");
  renderFormulasiPage("5L");
  renderHppPage();
  renderDatabaseQc();
  renderDailyReport();
  renderKapasitasPage();
  PROTECTED_PAGES.forEach((p) => { const el = document.getElementById("lock-" + p); if (el) el.textContent = unlockedPages[p] ? "🔓" : "🔒"; });
}

/* ============================================================================
   NAVIGATION, EXCEL UPLOAD & EVENTS
============================================================================ */
function openPageDirectly(target) {
  currentPageId = target;
  document.querySelectorAll(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.page === target));
  document.querySelectorAll(".page").forEach((p) => p.classList.toggle("active", p.id === target));
  applyLanguage();
  document.getElementById("sidebar").classList.remove("open");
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

function handleExcelStockUpload(file) {
  if (!file || typeof XLSX === "undefined") return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const wb = XLSX.read(e.target.result, { type: "array" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const json = XLSX.utils.sheet_to_json(ws);
    if (!json.length) return;
    const parsed = json.map((row, idx) => ({
      category: String(row.category || row.Kategori || "RM").toUpperCase().includes("BP") ? "BP" : "RM",
      code: String(row.code || row.Kode || `UP-${idx + 1}`),
      name: String(row.name || row.Material || `Item ${idx + 1}`),
      stockKg: Number(row.stockKg ?? row.Stok ?? 0) || 0,
      minKg: Number(row.minKg ?? row.Min ?? 500) || 500,
      unit: String(row.unit || row.Satuan || "kg")
    }));
    state.materialStock = parsed;
    state.warehouses.RM = parsed.filter((x) => x.category === "RM").map((x, i) => ({ code: x.code, name: x.name, rack: `RM-U${i + 1}`, stock: x.stockKg, min: x.minKg, unit: x.unit }));
    state.warehouses.BP = parsed.filter((x) => x.category === "BP").map((x, i) => ({ code: x.code, name: x.name, rack: `BP-U${i + 1}`, stock: x.stockKg, min: x.minKg, unit: x.unit }));
    refreshAllCalculatedViews();
    scheduleSaveConfigToFirebase();
  };
  reader.readAsArrayBuffer(file);
}

function scheduleSaveConfigToFirebase() {
  if (!db || isApplyingRemote) return;
  clearTimeout(saveConfigTimer);
  saveConfigTimer = setTimeout(() => {
    db.collection("config").doc("app_settings").set({
      activeLayerKey: state.activeLayerKey,
      ppicSchedules: state.ppicSchedules,
      materialStock: state.materialStock,
      qcReports: state.qcReports,
      updatedAt: Date.now()
    }, { merge: true }).catch(console.error);
  }, 300);
}

function setupEvents() {
  document.querySelectorAll(".nav-item").forEach((btn) => btn.addEventListener("click", () => navigateToPage(btn.dataset.page)));
  document.querySelectorAll("[data-jump]").forEach((btn) => btn.addEventListener("click", () => navigateToPage(btn.dataset.jump)));
  document.getElementById("langSwitch").addEventListener("change", (e) => { state.lang = e.target.value; applyLanguage(); });
  document.getElementById("globalLayerSwitch").addEventListener("change", (e) => { state.activeLayerKey = e.target.value; refreshAllCalculatedViews(); scheduleSaveConfigToFirebase(); });
  document.getElementById("simLayer").addEventListener("change", () => { initSimulasiDropdown(document.getElementById("simLayer").value.startsWith("5") ? "5L" : "3L"); renderSimulasi(); });
  ["simLine", "simRecipe", "simThickness", "simWidth", "simLength", "simCore", "simMargin", "simPpn"].forEach((id) => document.getElementById(id).addEventListener("input", renderSimulasi));
  ["dashDateFrom", "dashDateTo", "dashLineFilter"].forEach((id) => document.getElementById(id).addEventListener("change", () => { renderHomeMetrics(); renderDashboard(); }));
  document.getElementById("dbLayerFilter").addEventListener("change", renderDatabaseQc);
  document.getElementById("dbSearch").addEventListener("input", renderDatabaseQc);
  document.getElementById("drShiftFilter").addEventListener("change", renderDailyReport);

  document.querySelectorAll("#warehouseTabs .pill-tab").forEach((tab) => tab.addEventListener("click", () => {
    document.querySelectorAll("#warehouseTabs .pill-tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    state.activeWarehouse = tab.dataset.wh;
    renderWarehouse();
  }));

  document.getElementById("btnAddSchedule").addEventListener("click", () => {
    const f = document.getElementById("scheduleForm");
    f.style.display = f.style.display === "none" ? "flex" : "none";
  });
  document.getElementById("scheduleForm").addEventListener("submit", (e) => {
    e.preventDefault();
    state.ppicSchedules.push({
      wo: document.getElementById("schCode").value.trim(),
      product: document.getElementById("schProduct").value,
      targetKg: parseFloat(document.getElementById("schTargetKg").value) || 1000,
      start: document.getElementById("schStart").value,
      end: document.getElementById("schEnd").value,
      manualFulfilledKg: 0
    });
    e.target.reset();
    e.target.style.display = "none";
    refreshAllCalculatedViews();
    scheduleSaveConfigToFirebase();
  });

  document.getElementById("ppicExcelInput").addEventListener("change", (e) => handleExcelStockUpload(e.target.files?.[0]));
  document.getElementById("btnDownloadPpicTemplate").addEventListener("click", () => {
    const csv = "category,code,name,stockKg,minKg,unit\nRM,RM-C4,LLDPE C4,15000,4000,kg\nBP,BP-CORE3,Paper Core 3 Inch,3500,1000,kg\n";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "template_stok_ppic.csv"; a.click();
  });

  document.getElementById("qcReportForm").addEventListener("submit", (e) => {
    e.preventDefault();
    state.qcReports.push({
      date: document.getElementById("qcDate").value,
      shift: parseInt(document.getElementById("qcShift").value, 10),
      inspector: document.getElementById("qcInspector").value.trim(),
      product: document.getElementById("qcProduct").value,
      thick: parseFloat(document.getElementById("qcThick").value) || 0,
      elong: parseFloat(document.getElementById("qcElong").value) || 0,
      tensile: parseFloat(document.getElementById("qcTensile").value) || 0,
      dart: parseFloat(document.getElementById("qcDart").value) || 0,
      puncture: parseFloat(document.getElementById("qcPuncture").value) || 0,
      cling: parseFloat(document.getElementById("qcCling").value) || 0,
      notes: document.getElementById("qcNotes").value.trim()
    });
    refreshAllCalculatedViews();
    scheduleSaveConfigToFirebase();
  });

  document.getElementById("btnHomeUnlockDashboard").addEventListener("click", () => navigateToPage("page-dashboard"));
  document.getElementById("btnHomeOpenSimulasi").addEventListener("click", () => navigateToPage("page-simulasi"));
  document.getElementById("btnHomeOpenHpp").addEventListener("click", () => navigateToPage("page-hpp"));
  document.getElementById("closePasswordModal").addEventListener("click", () => document.getElementById("passwordModal").classList.remove("open"));
  document.getElementById("cancelPasswordModal").addEventListener("click", () => document.getElementById("passwordModal").classList.remove("open"));
  document.getElementById("passwordForm").addEventListener("submit", (e) => {
    e.preventDefault();
    if (document.getElementById("passwordInput").value === MENU_PASSWORD && pendingProtectedPage) {
      unlockedPages[pendingProtectedPage] = true;
      document.getElementById("passwordModal").classList.remove("open");
      openPageDirectly(pendingProtectedPage);
    } else {
      document.getElementById("passwordError").style.display = "block";
    }
  });

  document.getElementById("openSidebar").addEventListener("click", () => document.getElementById("sidebar").classList.add("open"));
  document.getElementById("closeSidebar").addEventListener("click", () => document.getElementById("sidebar").classList.remove("open"));

  const reportModal = document.getElementById("reportModal");
  document.getElementById("btnOpenAddReport").addEventListener("click", () => reportModal.classList.add("open"));
  document.getElementById("btnProdAddLog").addEventListener("click", () => reportModal.classList.add("open"));
  document.getElementById("closeReportModal").addEventListener("click", () => reportModal.classList.remove("open"));
  document.getElementById("cancelReportModal").addEventListener("click", () => reportModal.classList.remove("open"));
  document.getElementById("addReportForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const row = {
      date: document.getElementById("mrDate").value, line: document.getElementById("mrLine").value,
      shift: parseInt(document.getElementById("mrShift").value, 10), coord: document.getElementById("mrCoord").value,
      op: document.getElementById("mrOp").value, helper: document.getElementById("mrHelper").value,
      spk: document.getElementById("mrSpk").value, product: document.getElementById("mrProduct").value,
      gross: parseFloat(document.getElementById("mrGross").value) || 0, core: parseFloat(document.getElementById("mrCore").value) || 0,
      qty: parseInt(document.getElementById("mrQty").value, 10) || 0, waste: parseFloat(document.getElementById("mrWaste").value) || 0,
      runtime: parseInt(document.getElementById("mrRuntime").value, 10) || 0, procLt: parseInt(document.getElementById("mrProcLt").value, 10) || 0,
      coLt: parseInt(document.getElementById("mrCoLt").value, 10) || 0, maintDt: parseInt(document.getElementById("mrMaintDt").value, 10) || 0,
      ordDt: 0, mpDt: 0, extDt: 0, coeff: parseFloat(document.getElementById("mrCoeff").value) || 0.41, problem: document.getElementById("mrProblem").value || "-"
    };
    state.dailyReports.push(row);
    if (db) db.collection("daily_reports").add({ ...row, createdAt: Date.now() }).catch(console.error);
    reportModal.classList.remove("open");
    refreshAllCalculatedViews();
  });
}

async function initFirebaseSync() {
  if (!db) return;
  try {
    const configRef = db.collection("config").doc("app_settings");
    configRef.onSnapshot((doc) => {
      if (!doc.exists) return;
      const d = doc.data();
      isApplyingRemote = true;
      if (d.activeLayerKey) state.activeLayerKey = d.activeLayerKey;
      if (Array.isArray(d.ppicSchedules)) state.ppicSchedules = d.ppicSchedules;
      if (Array.isArray(d.materialStock)) state.materialStock = d.materialStock;
      if (Array.isArray(d.qcReports)) state.qcReports = d.qcReports;
      refreshAllCalculatedViews();
      isApplyingRemote = false;
      document.getElementById("syncStatusText").textContent = "Firestore Synced";
    });
    db.collection("daily_reports").onSnapshot((snap) => {
      if (snap.empty) return;
      const rows = [];
      snap.forEach((doc) => rows.push({ _id: doc.id, ...doc.data() }));
      rows.sort((a, b) => (a.date || "").localeCompare(b.date || "") || (a.shift || 0) - (b.shift || 0));
      state.dailyReports = rows;
      refreshAllCalculatedViews();
    });
  } catch (err) {
    console.error(err);
    isApplyingRemote = false;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  setupEvents();
  startLiveClock();
  applyLanguage();
  refreshAllCalculatedViews();
  initFirebaseSync();
});
