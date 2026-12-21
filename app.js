/* ============================================================================
   PT SURYA PACKAGING SENTOSA — PRODUCTION & COST WEB SYSTEM (BILINGUAL + TREE NAV)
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
    pageHome: ["Welcome", "PT Surya Packaging Sentosa — Operations Summary (Non-Financial)"],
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
    sidebarActiveFormLabel: "Active Formulation (Live)",
    costPrefix: "Cost",
    active3L: "Active: 3 Layer (ABC)",
    active5L: "Active: 5 Layer (CABAC)",
    layer3L: "3 Layer (ABC)",
    layer5L: "5 Layer (CABAC)",
    syncActive: "Formula Sync Active",
    syncSaving: "Saving...",
    syncSynced: "Firestore Synced",
    syncError: "Firestore Save Error",
    syncLocal: "Local Mode",
    syncRules: "Local Mode (Check Rules)",
    homeBadge: "OPERATIONAL PORTAL",
    homeTitle: "Welcome to PT Surya Packaging Sentosa",
    homeTagline: '"Wrapping Your Trust" — Production Operations Summary (Non-Financial)',
    btnOpenDash: "🔒 Open Dashboard",
    btnOpenSim: "🔒 Simulation Calculator",
    btnInputDaily: "Input Daily Report",
    homeLockedCount: "3 Locked Menus",
    homeLockedSub: "Dashboard, Simulation & Cost",
    homeEstOee: "Estimated OEE",
    kpiActualNett: "Actual Nett (Period)",
    kpiProdEff: "Production Efficiency",
    kpiWasteRate: "Waste Rate",
    kpiPowerIntensity: "Power Intensity",
    homePwTitle: "Password-Protected Access",
    homePwSub: "Sensitive modules require password verification before viewing",
    lockedBadge: "🔒 Locked",
    unlockedBadge: "🔓 Unlocked",
    homeDescDash: "Tonnage recap, OEE, efficiency, and performance charts per line.",
    homeDescSim: "Capacity simulation, QC targets, and line projections.",
    homeDescCost: "Resin pricing, FOH conversion costs, and selling price margin.",
    btnEnterDash: "Enter Dashboard",
    btnEnterSim: "Enter Simulation",
    btnEnterCost: "Enter Production Cost",
    homeOpenTitle: "Open Operational Modules",
    homeOpenSub: "Direct access for production, QC, and engineering teams",
    tileFormSub: "Create product & modify layers",
    tileCatalogSub: "Saved 3L & 5L outputs + QC",
    tileCapSub: "L1–L4 data & 1.730 kVA transformer",
    lblFromDate: "From Date",
    lblToDate: "To Date",
    lblLineFilter: "Line Filter",
    dashZoneA: "Production, Capacity & Cost Value Dashboard",
    kpiEffRuntime: "Efficiency & Runtime",
    kpiWastePower: "Waste & Power",
    kpiAllInKg: "All-In Cost / kg (Live)",
    kpiEstValue: "Est. Output Value (Cost)",
    dashT1: "1. Production Breakdown & Estimated Cost Value by Product",
    thProduct: "Stretch Film Product",
    thCostKg: "Cost / kg",
    thEstVal: "Est. Value (Rp)",
    dashT2: "2. Summary by Machine",
    thMachine: "Machine",
    dashT3: "3. Lost Time, Downtime & Shift Coordinator",
    thDtCat: "DT/LT Category",
    thCoord: "Shift Coordinator",
    chartTargetActual: "Target vs Actual Nett (kg) by Product",
    chartEff: "Efficiency (%) by Product",
    dashZoneB: "Live Formulation Monitor & Cost / QC Breakdown",
    dashZoneBMeta: "Linked to Formulation & Production Cost",
    dashT4: "4. Active Formulation Specs",
    dashT5: "5. Cost Breakdown & Predicted QC (Live)",
    simInputs: "1. Simulation Inputs (Editable)",
    lblLine: "Machine Line",
    lblLayerCalc: "Layer Calculator",
    lblBlendType: "Active Blend Type",
    lblThick: "Film Thickness (µm)",
    lblWidth: "Roll Width (mm)",
    lblLength: "Roll Length (m)",
    lblCore: "Core Weight (kg)",
    lblMargin: "Target Margin (%)",
    lblVat: "VAT Rate (%)",
    lblProdName: "Product Name",
    simResults: "2. Simulation Results (What-If)",
    simCap: "Simulated Line Capacity",
    simQcTitle: "3. QC Target Simulator → Blend Recommendation",
    recBlend: "Recommended Optimal Blend",
    recResin: "Est. Resin Net",
    recCost: "Est. All-In Cost",
    thFinMetric: "Financial Metric",
    thMarginVat: "Margin / VAT",
    hppNetRm: "Net Raw Material Cost",
    hppConvFoh: "Conversion & FOH Cost",
    hppFinalPrice: "Final Selling Price (+11% VAT)",
    hppSecA: "A. Raw Material & Additive Purchase Prices",
    thRm: "Raw Material / Additive",
    thBuyPrice: "Buy Price (Rp/kg)",
    thContrib: "Cost Contribution (Rp/kg)",
    hppSecB: "B. Conversion & Factory Overhead (FOH)",
    thFohComp: "FOH Cost Component",
    thUnit: "Unit",
    thNotes: "Notes",
    hppSecC: "C. All-In Production Cost Summary & Recommended Price",
    thCostComp: "Cost & Margin Component",
    thShare: "Cost Share (%)",
    catTitle: "Saved Formula Catalog (3L ABC & 5L CABAC)",
    thProdBlend: "Product / Blend Type",
    thSource: "Source",
    thAction: "Action",
    drTitle: "Daily Production & Capacity Report — Stretch Film Division",
    btnAddLog: "+ Add Shift Log",
    tabMain: "Main Summary",
    tabWeight: "Weight, Rolls & Waste",
    tabTarget: "Runtime & Target",
    tabDt: "Lost Time & Downtime",
    tabEnergy: "Speed, Efficiency, Power & Issues",
    capA: "A. Machine Line Database & Capacity",
    thModel: "Machine Model",
    capB: "B. Capacity Projection & Power Utilization",
    thScenario: "Plant Scenario",
    capC: "C. Conversion Cost, FOH & Waste Parameters per Line",
    capD: "D. Machine Specifications — XHD-65/90/65-1850",
    lblEnterPw: "Enter Password",
    errWrongPw: "Incorrect password!",
    btnCancel: "Cancel",
    btnUnlock: "Unlock",
    modalAddLogTitle: "Add Daily Production Log",
    lblDate: "Date",
    lblProduct: "Product",
    lblProblems: "Main Problems",
    btnSaveLog: "Save to Daily Report"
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
    pageHome: ["Beranda", "PT Surya Packaging Sentosa — Ringkasan Operasional (Non-Finansial)"],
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
    sidebarActiveFormLabel: "Formulasi Aktif (Live)",
    costPrefix: "Biaya",
    active3L: "Aktif: 3 Layer (ABC)",
    active5L: "Aktif: 5 Layer (CABAC)",
    layer3L: "3 Layer (ABC)",
    layer5L: "5 Layer (CABAC)",
    syncActive: "Sinkronisasi Formulasi Aktif",
    syncSaving: "Menyimpan...",
    syncSynced: "Tersinkron Firestore",
    syncError: "Gagal Simpan Firestore",
    syncLocal: "Mode Lokal",
    syncRules: "Mode Lokal (Cek Rules)",
    homeBadge: "PORTAL OPERASIONAL",
    homeTitle: "Selamat Datang di PT Surya Packaging Sentosa",
    homeTagline: '"Wrapping Your Trust" — Ringkasan Operasional Produksi (Non-Finansial)',
    btnOpenDash: "🔒 Buka Dasbor",
    btnOpenSim: "🔒 Kalkulator Simulasi",
    btnInputDaily: "Input Laporan Harian",
    homeLockedCount: "3 Menu Terkunci",
    homeLockedSub: "Dasbor, Simulasi & Biaya",
    homeEstOee: "Estimasi OEE",
    kpiActualNett: "Netto Aktual (Periode)",
    kpiProdEff: "Efisiensi Produksi",
    kpiWasteRate: "Tingkat Waste",
    kpiPowerIntensity: "Intensitas Daya",
    homePwTitle: "Akses Terlindungi Kata Sandi",
    homePwSub: "Modul sensitif memerlukan verifikasi kata sandi sebelum dibuka",
    lockedBadge: "🔒 Terkunci",
    unlockedBadge: "🔓 Terbuka",
    homeDescDash: "Rekap tonase, OEE, efisiensi, dan grafik performa per line.",
    homeDescSim: "Simulasi kapasitas, target QC, dan proyeksi line.",
    homeDescCost: "Harga resin, biaya konversi FOH, dan margin harga jual.",
    btnEnterDash: "Masuk Dasbor",
    btnEnterSim: "Masuk Simulasi",
    btnEnterCost: "Masuk Biaya Produksi",
    homeOpenTitle: "Modul Operasional Terbuka",
    homeOpenSub: "Akses langsung untuk tim produksi, QC, dan engineering",
    tileFormSub: "Buat produk & modifikasi layer",
    tileCatalogSub: "Output 3L & 5L tersimpan + QC",
    tileCapSub: "Data L1–L4 & trafo 1.730 kVA",
    lblFromDate: "Dari Tanggal",
    lblToDate: "Sampai Tanggal",
    lblLineFilter: "Filter Line",
    dashZoneA: "Dasbor Produksi, Kapasitas & Nilai Biaya",
    kpiEffRuntime: "Efisiensi & Runtime",
    kpiWastePower: "Waste & Daya",
    kpiAllInKg: "Biaya All-In / kg (Live)",
    kpiEstValue: "Est. Nilai Output (Biaya)",
    dashT1: "1. Rincian Produksi & Estimasi Nilai Biaya per Produk",
    thProduct: "Produk Stretch Film",
    thCostKg: "Biaya / kg",
    thEstVal: "Est. Nilai (Rp)",
    dashT2: "2. Ringkasan per Mesin",
    thMachine: "Mesin",
    dashT3: "3. Lost Time, Downtime & Koordinator Shift",
    thDtCat: "Kategori DT/LT",
    thCoord: "Koordinator Shift",
    chartTargetActual: "Target vs Netto Aktual (kg) per Produk",
    chartEff: "Efisiensi (%) per Produk",
    dashZoneB: "Monitor Formulasi Live & Rincian Biaya / QC",
    dashZoneBMeta: "Terhubung ke Formulasi & Biaya Produksi",
    dashT4: "4. Spesifikasi Formulasi Aktif",
    dashT5: "5. Rincian Biaya & Prediksi QC (Live)",
    simInputs: "1. Input Simulasi (Dapat Diubah)",
    lblLine: "Line Mesin",
    lblLayerCalc: "Kalkulator Layer",
    lblBlendType: "Tipe Blend Aktif",
    lblThick: "Ketebalan Film (µm)",
    lblWidth: "Lebar Roll (mm)",
    lblLength: "Panjang Roll (m)",
    lblCore: "Berat Core (kg)",
    lblMargin: "Target Margin (%)",
    lblVat: "Tarif PPN (%)",
    lblProdName: "Nama Produk",
    simResults: "2. Hasil Simulasi (What-If)",
    simCap: "Simulasi Kapasitas Line",
    simQcTitle: "3. Simulator Target QC → Rekomendasi Blend",
    recBlend: "Rekomendasi Blend Optimal",
    recResin: "Est. Resin Bersih",
    recCost: "Est. Biaya All-In",
    thFinMetric: "Metrik Finansial",
    thMarginVat: "Margin / PPN",
    hppNetRm: "Biaya Bahan Baku Bersih",
    hppConvFoh: "Biaya Konversi & FOH",
    hppFinalPrice: "Harga Jual Akhir (+11% PPN)",
    hppSecA: "A. Harga Pembelian Bahan Baku & Aditif",
    thRm: "Bahan Baku / Aditif",
    thBuyPrice: "Harga Beli (Rp/kg)",
    thContrib: "Kontribusi Biaya (Rp/kg)",
    hppSecB: "B. Konversi & Overhead Pabrik (FOH)",
    thFohComp: "Komponen Biaya FOH",
    thUnit: "Satuan",
    thNotes: "Catatan",
    hppSecC: "C. Ringkasan Biaya All-In & Rekomendasi Harga",
    thCostComp: "Komponen Biaya & Margin",
    thShare: "Porsi Biaya (%)",
    catTitle: "Katalog Formulasi Tersimpan (3L ABC & 5L CABAC)",
    thProdBlend: "Produk / Tipe Blend",
    thSource: "Sumber",
    thAction: "Aksi",
    drTitle: "Laporan Produksi & Kapasitas Harian — Divisi Stretch Film",
    btnAddLog: "+ Tambah Log Shift",
    tabMain: "Ringkasan Utama",
    tabWeight: "Berat, Roll & Waste",
    tabTarget: "Runtime & Target",
    tabDt: "Lost Time & Downtime",
    tabEnergy: "Kecepatan, Efisiensi, Daya & Kendala",
    capA: "A. Database Line Mesin & Kapasitas",
    thModel: "Model Mesin",
    capB: "B. Proyeksi Kapasitas & Utilisasi Daya",
    thScenario: "Skenario Pabrik",
    capC: "C. Biaya Konversi, FOH & Parameter Waste per Line",
    capD: "D. Spesifikasi Mesin — XHD-65/90/65-1850",
    lblEnterPw: "Masukkan Kata Sandi",
    errWrongPw: "Kata sandi salah!",
    btnCancel: "Batal",
    btnUnlock: "Buka Kunci",
    modalAddLogTitle: "Tambah Log Produksi Harian",
    lblDate: "Tanggal",
    lblProduct: "Produk",
    lblProblems: "Kendala Utama",
    btnSaveLog: "Simpan ke Laporan Harian"
  }
};

let currentLang = localStorage.getItem("sps_lang") || "en";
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

function applyLanguage(lang) {
  currentLang = lang === "id" ? "id" : "en";
  localStorage.setItem("sps_lang", currentLang);
  document.documentElement.lang = currentLang;

  document.querySelectorAll(".lang-btn").forEach((b) => b.classList.toggle("active", b.dataset.lang === currentLang));
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const val = t(el.dataset.i18n);
    if (typeof val === "string") el.textContent = val;
  });

  const sel = document.getElementById("globalLayerSwitch");
  if (sel) {
    sel.options[0].textContent = t("active3L");
    sel.options[1].textContent = t("active5L");
  }

  document.getElementById("btnHomeUnlockDashboard").textContent = t("btnOpenDash");
  document.getElementById("btnHomeOpenSimulasi").textContent = t("btnOpenSim");

  const activePage = document.querySelector(".page.active")?.id || "page-home";
  const [title, sub] = getPageMeta(activePage);
  document.getElementById("topbarTitle").textContent = title;
  document.getElementById("topbarSubtitle").textContent = sub;

  refreshAllCalculatedViews();
}

const PROTECTED_PAGES = ["page-dashboard", "page-simulasi", "page-hpp"];
const MENU_PASSWORD = "Spsfilm123";
let unlockedPages = {};
let pendingProtectedPage = null;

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
  dailyReports: [
    { date: "2026-12-15", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1215-01", product: "Hand Roll Stretch Film (17µm)", gross: 2.5, core: 0.5, qty: 620, waste: 32, runtime: 450, procLt: 15, coLt: 15, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.42, problem: "Startup & roll tension adjustment" },
    { date: "2026-12-15", line: "Line 1", shift: 2, coord: "HENDRI WIJAYA", op: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", spk: "SPK-1215-02", product: "Machine Roll Stretch Film (23µm)", gross: 16.2, core: 1.2, qty: 118, waste: 38, runtime: 465, procLt: 5, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Normal, gauge change to 23µm" },
    { date: "2026-12-15", line: "Line 1", shift: 3, coord: "RAYA KUSUMA", op: "EKO SUSANTO", helper: "WAHYU HIDAYAT", spk: "SPK-1215-03", product: "Hand Roll Stretch Film (17µm)", gross: 2.5, core: 0.5, qty: 650, waste: 30, runtime: 470, procLt: 10, coLt: 0, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.40, problem: "Smooth operation" },
    { date: "2026-12-18", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1218-01A", product: "Hand Roll Stretch Film (17µm)", gross: 2.5, core: 0.5, qty: 420, waste: 14, runtime: 180, procLt: 5, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.40, problem: "Batch 1: Hand Roll 17µm (180 min)" },
    { date: "2026-12-18", line: "Line 1", shift: 3, coord: "RAYA KUSUMA", op: "EKO SUSANTO", helper: "WAHYU HIDAYAT", spk: "SPK-1218-03", product: "Economy / Filler Film (18µm)", gross: 2.6, core: 0.5, qty: 740, waste: 36, runtime: 455, procLt: 10, coLt: 10, maintDt: 5, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Full shift Economy Filler 18µm" }
  ]
};

let liveClockTimer = null;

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
  const tick = () => { if (el) el.textContent = formatLiveDateTime(new Date()); };
  tick();
  if (liveClockTimer) clearInterval(liveClockTimer);
  liveClockTimer = setInterval(tick, 1000);
}

const fmtRp = (n) => "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");
const fmtNum = (n, d = 0) => (Number(n) || 0).toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtPct = (n, d = 1) => fmtNum((Number(n) || 0) * 100, d) + "%";

/* Catalog & Formulation Helpers */
function getRecipesForLayer(layerKey) {
  const fromCatalog = state.catalog.filter((c) => c.layerKey === layerKey).map((c) => c.name);
  return [...new Set([...BASE_RECIPES, ...fromCatalog])];
}
function getCatalogItem(layerKey, name) { return state.catalog.find((c) => c.layerKey === layerKey && c.name === name) || null; }
function getCompositionMatrix(layerKey, formObj, recipeName) {
  const saved = getCatalogItem(layerKey, recipeName);
  if (saved?.matrix) return saved.matrix;
  if (recipeName === "0. RnD Custom") return formObj.custom;
  return RECIPE_PRESETS[recipeName] || RECIPE_PRESETS["1. Standard Hand (15-20 µm)"];
}
function saveCurrentFormToCatalog(layerKey, customName = null, sourceLabel = "Saved") {
  const is3L = layerKey === "3L";
  const formObj = is3L ? state.form3L : state.form5L;
  const targetName = (customName || formObj.recipe || "").trim();
  if (!targetName) return;
  const entry = { id: `${layerKey}|${targetName}`, name: targetName, layerKey, layerLabel: is3L ? "3 Layer (ABC)" : "5 Layer (CABAC)", source: sourceLabel, shares: [...formObj.shares], matrix: cloneMatrix(formObj.custom), thickness: formObj.thickness, output: formObj.output, updatedAt: Date.now() };
  const idx = state.catalog.findIndex((c) => c.id === entry.id);
  if (idx >= 0) state.catalog[idx] = entry; else state.catalog.push(entry);
  formObj.recipe = targetName;
  state.modifyUnlocked[layerKey] = false;
  refreshAllCalculatedViews();
  scheduleSaveConfigToFirebase();
  saveCatalogEntryToFirebase(entry);
}

/* Lock & Navigation */
function updateLockIcons() {
  PROTECTED_PAGES.forEach((pageId) => {
    const el = document.getElementById("lock-" + pageId);
    if (el) el.textContent = unlockedPages[pageId] ? "🔓" : "🔒";
  });
  const setBadge = (id, key) => {
    const el = document.getElementById(id);
    if (el) el.textContent = unlockedPages[key] ? t("unlockedBadge") : t("lockedBadge");
  };
  setBadge("homeBadgeDashboard", "page-dashboard");
  setBadge("homeBadgeSimulasi", "page-simulasi");
  setBadge("homeBadgeHpp", "page-hpp");
}

function openPageDirectly(target) {
  document.querySelectorAll(".nav-sub-item, .nav-leaf-item").forEach((b) => b.classList.toggle("active", b.dataset.page === target));
  document.querySelectorAll(".page").forEach((p) => p.classList.toggle("active", p.id === target));
  const [title, sub] = getPageMeta(target);
  document.getElementById("topbarTitle").textContent = title;
  document.getElementById("topbarSubtitle").textContent = sub;
  document.getElementById("sidebar").classList.remove("open");
  if (target === "page-dashboard") renderDashboard();
  if (target === "page-simulasi") renderSimulasi();
  if (target === "page-hpp") renderHppPage();
  if (target === "page-database-qc") renderDatabaseQc();
}

function openPasswordModal(targetPage) {
  pendingProtectedPage = targetPage;
  const label = targetPage === "page-dashboard" ? t("pageDashboard") : targetPage === "page-simulasi" ? t("pageSimulation") : t("pageCost");
  document.getElementById("passwordModalTitle").textContent = `${label} — ${t("lblEnterPw")}`;
  document.getElementById("passwordInput").value = "";
  document.getElementById("passwordError").style.display = "none";
  document.getElementById("passwordModal").classList.add("open");
  document.getElementById("passwordInput").focus();
}
function closePasswordModal() { pendingProtectedPage = null; document.getElementById("passwordModal").classList.remove("open"); }
function navigateToPage(target) {
  if (PROTECTED_PAGES.includes(target) && !unlockedPages[target]) { openPasswordModal(target); return; }
  openPageDirectly(target);
}

/* Firestore */
function setSyncStatus(text) { const el = document.getElementById("syncStatusText"); if (el) el.textContent = text; }
function getResinPricesPayload() { return Object.fromEntries(RESIN_LIST.map((r) => [r.key, r.price])); }
function applyResinPricesFromCloud(prices) { if (!prices) return; RESIN_LIST.forEach((r) => { if (typeof prices[r.key] === "number") r.price = prices[r.key]; }); }
function scheduleSaveConfigToFirebase() { if (!db || isApplyingRemote) return; clearTimeout(saveConfigTimer); saveConfigTimer = setTimeout(saveConfigToFirebase, 250); }
async function saveConfigToFirebase() {
  if (!db || isApplyingRemote) return;
  try {
    setSyncStatus(t("syncSaving"));
    await db.collection("config").doc("app_settings").set({ activeLayerKey: state.activeLayerKey, resinPrices: getResinPricesPayload(), form3L: state.form3L, form5L: state.form5L, hpp: state.hpp, updatedAt: Date.now() }, { merge: true });
    setSyncStatus(t("syncSynced"));
  } catch (err) { console.error(err); setSyncStatus(t("syncError")); }
}
async function saveCatalogEntryToFirebase(entry) { if (!db) return; try { await db.collection("formula_catalog").doc(encodeURIComponent(entry.id)).set(entry, { merge: true }); } catch (err) { console.error(err); } }
async function saveDailyReportToFirebase(newEntry) { if (!db) return; try { setSyncStatus(t("syncSaving")); await db.collection("daily_reports").add({ ...newEntry, createdAt: Date.now() }); setSyncStatus(t("syncSynced")); } catch (err) { console.error(err); } }
async function initFirebaseSync() {
  if (!db) { setSyncStatus(t("syncLocal")); return; }
  try {
    const configRef = db.collection("config").doc("app_settings");
    const reportsRef = db.collection("daily_reports");
    const catalogRef = db.collection("formula_catalog");
    configRef.onSnapshot((doc) => {
      if (!doc.exists) return;
      const data = doc.data();
      isApplyingRemote = true;
      if (data.activeLayerKey) state.activeLayerKey = data.activeLayerKey;
      if (data.resinPrices) applyResinPricesFromCloud(data.resinPrices);
      if (data.form3L) Object.assign(state.form3L, data.form3L, { custom: cloneMatrix(data.form3L.custom || state.form3L.custom) });
      if (data.form5L) Object.assign(state.form5L, data.form5L, { custom: cloneMatrix(data.form5L.custom || state.form5L.custom) });
      if (data.hpp) Object.assign(state.hpp, data.hpp);
      refreshAllCalculatedViews();
      isApplyingRemote = false;
      setSyncStatus(t("syncSynced"));
    });
    catalogRef.onSnapshot((snap) => {
      if (snap.empty) return;
      const map = new Map(state.catalog.map((c) => [c.id, c]));
      snap.forEach((doc) => { const item = doc.data(); if (item?.id) map.set(item.id, item); });
      state.catalog = Array.from(map.values());
      refreshAllCalculatedViews();
    });
    reportsRef.onSnapshot((snapshot) => {
      const rows = [];
      snapshot.forEach((doc) => rows.push({ _id: doc.id, ...doc.data() }));
      rows.sort((a, b) => (a.date || "").localeCompare(b.date || "") || (a.shift || 0) - (b.shift || 0));
      state.dailyReports = rows;
      refreshAllCalculatedViews();
      setSyncStatus(t("syncSynced"));
    });
  } catch (err) { console.error(err); isApplyingRemote = false; setSyncStatus(t("syncRules")); }
}

/* Calc Engine */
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
  const layers = [0, 1, 2].map((idx) => ({ screw: formObj.screws[idx], share: formObj.shares[idx], thick: formObj.thickness * formObj.shares[idx], out: formObj.output * formObj.shares[idx], maxSafe: formObj.maxSafe[idx], status: formObj.output * formObj.shares[idx] <= formObj.maxSafe[idx] ? "SAFE" : "OVERLOAD" }));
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

function computeProductionMetrics(from, to, lineFilter) {
  const allRows = state.dailyReports;
  const filtered = allRows.filter((r) => (!from || r.date >= from) && (!to || r.date <= to) && (lineFilter === "ALL" || r.line === lineFilter));
  let totQty = 0, totNett = 0, totTarget = 0, totRun = 0, totWaste = 0, totKwh = 0, ltProc = 0, ltCo = 0, dtMaint = 0, dtOther = 0, allLtProc = 0, allLtCo = 0, allDtMaint = 0, allDtOther = 0, allNett = 0;
  allRows.forEach((r) => { allNett += (r.gross - r.core) * r.qty; allLtProc += r.procLt || 0; allLtCo += r.coLt || 0; allDtMaint += r.maintDt || 0; allDtOther += (r.ordDt || 0) + (r.mpDt || 0) + (r.extDt || 0); });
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
  return { totQty, totNett, allNett, totTarget, totRun, totWaste, totalDt, totalScheduled, eff, wastePct, oee: (totalScheduled > 0 ? totRun / totalScheduled : 0) * eff * Math.max(0, 1 - wastePct), kwhPerTon: totNett > 0 ? totKwh / (totNett / 1000) : 0, ltProc, ltCo, dtMaint, dtOther, allLtProc, allLtCo, allDtMaint, allDtOther, prodMap, coordMap, lineMap };
}

/* Renderers */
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
}

let chartTargetActual = null, chartEfficiency = null;
function renderDashboard() {
  const from = document.getElementById("dashDateFrom").value, to = document.getElementById("dashDateTo").value, lineFilter = document.getElementById("dashLineFilter").value;
  const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L;
  const hppCalc = calcFohAndHpp(state.activeLayerKey, activeForm);
  const liveHpp = hppCalc.hppAllIn, dashSellExcl = liveHpp / (1 - 0.15);
  document.getElementById("sidebarActiveLayer").textContent = state.activeLayerKey === "3L" ? t("layer3L") : t("layer5L");
  document.getElementById("sidebarActiveHpp").textContent = `${t("costPrefix")}: ${fmtRp(liveHpp)} / kg`;
  const m = computeProductionMetrics(from, to, lineFilter), estValHpp = m.totNett * liveHpp;
  document.getElementById("dashFilterLabel").textContent = `${lineFilter === "ALL" ? "ALL LINES" : lineFilter} (${from} → ${to})`;
  document.getElementById("dashOee").textContent = fmtPct(m.oee);
  document.getElementById("kpiNett").textContent = `${fmtNum(m.totNett / 1000, 2)} Ton`;
  document.getElementById("kpiNettSub").textContent = `Todate: ${fmtNum(m.allNett / 1000, 2)} Ton (${fmtNum(m.totQty)} Rolls)`;
  document.getElementById("kpiEff").textContent = fmtPct(m.eff);
  document.getElementById("kpiEffSub").textContent = `Runtime: ${fmtNum(m.totRun)} min | DT: ${fmtNum(m.totalDt)} min`;
  document.getElementById("kpiWaste").textContent = fmtPct(m.wastePct, 2);
  document.getElementById("kpiWasteSub").textContent = `Waste: ${fmtNum(m.totWaste)} kg | ${fmtNum(m.kwhPerTon, 1)} kWh/T`;
  document.getElementById("kpiHpp").textContent = fmtRp(liveHpp);
  document.getElementById("kpiHppSub").textContent = `Resin: ${fmtRp(hppCalc.form.resinNet)}/kg`;
  document.getElementById("kpiValue").textContent = fmtRp(estValHpp);
  document.getElementById("kpiValueSub").textContent = `Sales (15%): ${fmtRp(m.totNett * dashSellExcl)}`;

  document.getElementById("dashProductBody").innerHTML = PRODUCT_CATALOG.map((name) => {
    const d = m.prodMap[name], pEff = d.target > 0 ? d.nett / d.target : 0, pWaste = d.nett > 0 ? d.waste / d.nett : 0;
    const cls = pEff >= 0.9 ? "pill-success" : pEff >= 0.75 ? "pill-warning" : "pill-danger";
    return `<tr><td><strong>${name}</strong></td><td class="num">${fmtNum(d.qty)}</td><td class="num">${fmtNum(d.nett / 1000, 2)}</td><td class="num">${fmtNum(d.runtime)}</td><td class="num">${fmtNum(d.target)}</td><td class="num"><strong>${fmtNum(d.nett)}</strong></td><td class="num"><span class="pill ${cls}">${fmtPct(pEff)}</span></td><td class="num">${fmtPct(pWaste, 2)}</td><td class="num">${fmtRp(liveHpp)}</td><td class="num"><strong>${fmtRp(d.nett * liveHpp)}</strong></td></tr>`;
  }).join("");
  document.getElementById("dashProductFoot").innerHTML = `<tr><td>TOTAL</td><td class="num">${fmtNum(m.totQty)}</td><td class="num">${fmtNum(m.totNett / 1000, 2)}</td><td class="num">${fmtNum(m.totRun)}</td><td class="num">${fmtNum(m.totTarget)}</td><td class="num">${fmtNum(m.totNett)}</td><td class="num">${fmtPct(m.eff)}</td><td class="num">${fmtPct(m.wastePct, 2)}</td><td class="num">${fmtRp(liveHpp)}</td><td class="num">${fmtRp(estValHpp)}</td></tr>`;
  document.getElementById("dashMachineBody").innerHTML = Object.entries(m.lineMap).map(([ln, v]) => `<tr><td><strong>${ln}</strong></td><td class="num">${fmtNum(v.nett / 1000, 2)}</td><td class="num">${fmtNum(v.target / 1000, 2)}</td><td class="num">${fmtPct(v.target > 0 ? v.nett / v.target : 0)}</td></tr>`).join("");
  document.getElementById("dashDtBody").innerHTML = [["Process (LT)", m.ltProc, m.allLtProc], ["Change Order (LT)", m.ltCo, m.allLtCo], ["Maintenance (DT)", m.dtMaint, m.allDtMaint], ["Order/MP/Ext (DT)", m.dtOther, m.allDtOther]].map(([lbl, mn, td]) => `<tr><td>${lbl}</td><td class="num">${fmtNum(mn)}</td><td class="num">${fmtNum(td)}</td><td class="num">${fmtPct(m.totalScheduled > 0 ? mn / m.totalScheduled : 0)}</td></tr>`).join("");
  document.getElementById("dashCoordBody").innerHTML = Object.entries(m.coordMap).map(([c, v]) => `<tr><td>${c}</td><td class="num"><strong>${fmtNum(v)}</strong></td></tr>`).join("") + `<tr style="background:var(--burgundy-100);font-weight:800"><td>TOTAL</td><td class="num">${fmtNum(m.totNett)}</td></tr>`;

  const c1 = document.getElementById("chartTargetActual"), c2 = document.getElementById("chartEfficiency");
  if (c1 && c2 && typeof Chart !== "undefined") {
    const shortLabels = ["Hand 17µm", "Machine 23µm", "Down 12µm", "Pre-Stretch", "Economy 18µm", "Baby 15µm"];
    if (chartTargetActual) chartTargetActual.destroy();
    chartTargetActual = new Chart(c1, { type: "bar", data: { labels: shortLabels, datasets: [{ label: "Target (kg)", data: PRODUCT_CATALOG.map((p) => Math.round(m.prodMap[p].target)), backgroundColor: "#d9b4be", borderRadius: 6 }, { label: "Actual (kg)", data: PRODUCT_CATALOG.map((p) => Math.round(m.prodMap[p].nett)), backgroundColor: "#7a1c35", borderRadius: 6 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } } } });
    const effs = PRODUCT_CATALOG.map((p) => m.prodMap[p].target > 0 ? +((m.prodMap[p].nett / m.prodMap[p].target) * 100).toFixed(1) : 0);
    if (chartEfficiency) chartEfficiency.destroy();
    chartEfficiency = new Chart(c2, { type: "bar", data: { labels: shortLabels, datasets: [{ label: "Eff (%)", data: effs, backgroundColor: effs.map((v) => (v >= 90 ? "#0f766e" : v >= 75 ? "#932643" : "#b45309")), borderRadius: 6 }] }, options: { indexAxis: "y", responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } } });
  }

  const f = hppCalc.form;
  document.getElementById("dashSpecList").innerHTML = [["Layer", state.activeLayerKey === "3L" ? t("layer3L") : t("layer5L")], ["Product", f.recipe], ["Thickness", `${activeForm.thickness} µm`], ["Width", `${activeForm.rollWidth} mm`], ["Batch", `${fmtNum(activeForm.batchKg)} kg`], ["Output", `${activeForm.output} kg/hr`]].map(([k, v]) => `<div class="kv-row"><span>${k}</span><strong>${v}</strong></div>`).join("");
  document.getElementById("dashLiveCostGrid").innerHTML = [["Resin / kg", fmtRp(f.resinNet), false], ["FOH / kg", fmtRp(hppCalc.totalKg), false], ["All-In / kg", fmtRp(liveHpp), true], ["Sell Excl. VAT", fmtRp(dashSellExcl), true]].map(([k, v, hl]) => `<div class="mini-metric ${hl ? "highlight" : ""}"><span>${k}</span><strong>${v}</strong></div>`).join("");
}

function initSimulasiDropdown() {
  const sel = document.getElementById("simRecipe");
  if (!sel) return;
  const prev = sel.value, names = getRecipesForLayer("3L");
  sel.innerHTML = names.map((r) => `<option value="${r}">${r}</option>`).join("");
  sel.value = names.includes(prev) ? prev : "1. Standard Hand (15-20 µm)";
}

function renderSimulasi() {
  const lineName = document.getElementById("simLine").value, layerKey = document.getElementById("simLayer").value.startsWith("3") ? "3L" : "5L";
  const recipe = document.getElementById("simRecipe").value, thick = parseFloat(document.getElementById("simThickness").value) || 17;
  const width = parseFloat(document.getElementById("simWidth").value) || 500, length = parseFloat(document.getElementById("simLength").value) || 1500;
  const core = parseFloat(document.getElementById("simCore").value) || 0.5, margin = (parseFloat(document.getElementById("simMargin").value) || 15) / 100;
  const ppn = (parseFloat(document.getElementById("simPpn").value) || 11) / 100;
  const lineObj = LINES_DB.find((l) => l.name === lineName) || LINES_DB[0];
  const matched = getAllCatalogCalculations().find((d) => d.name === recipe && d.layerKey === layerKey) || getAllCatalogCalculations()[1];
  const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L;
  const fohKg = calcFohAndHpp(state.activeLayerKey, activeForm, lineObj.activeOut).totalKg;
  const resinNet = matched.calc.resinNet, hppAllIn = resinNet + resinNet * (lineObj.waste / (1 - lineObj.waste)) + fohKg;
  const netRoll = (thick * width * length * matched.calc.density) / 1000000, sellExcl = hppAllIn / (1 - margin), sellIncl = sellExcl * (1 + ppn), profitKg = sellExcl - hppAllIn;
  document.getElementById("simActiveLineSpec").textContent = `${lineObj.status} — ${lineObj.model}`;
  document.getElementById("simOutCap").textContent = `${fmtNum(lineObj.activeOut)} kg/h`;
  document.getElementById("simOutCapSub").textContent = `22h: ${fmtNum(lineObj.activeOut * 22)} kg`;
  document.getElementById("simOutHpp").textContent = fmtRp(hppAllIn);
  document.getElementById("simOutResinSub").textContent = `Resin: ${fmtRp(resinNet)} / kg`;
  document.getElementById("simResultGrid").innerHTML = [["Net / Roll", `${fmtNum(netRoll, 2)} kg`, false], ["Gross (+Core)", `${fmtNum(netRoll + core, 2)} kg`, false], ["Sell Excl. VAT", fmtRp(sellExcl), true], ["Profit / kg", fmtRp(profitKg), true]].map(([k, v, hl]) => `<div class="mini-metric ${hl ? "highlight" : ""}"><span>${k}</span><strong>${v}</strong></div>`).join("");

  const [tE, tT, tD, tP, tC] = ["qcTargetElong", "qcTargetTensile", "qcTargetDart", "qcTargetPuncture", "qcTargetCling"].map((id) => parseFloat(document.getElementById(id).value) || 0);
  const rec = getAllCatalogCalculations().filter((d) => d.layerKey === layerKey && d.calc.qc.elongation >= tE && d.calc.qc.tensile >= tT && d.calc.qc.dart >= tD && d.calc.qc.puncture >= tP && d.calc.qc.peelCling >= tC).sort((a, b) => a.calc.resinNet - b.calc.resinNet)[0];
  document.getElementById("qcRecName").textContent = rec ? rec.name : (currentLang === "id" ? "Perlu mLLDPE Kustom" : "Custom mLLDPE Required");
  document.getElementById("qcRecResin").textContent = rec ? `${fmtRp(rec.calc.resinNet)} / kg` : "—";
  document.getElementById("qcRecHpp").textContent = rec ? `${fmtRp(rec.calc.resinNet + rec.calc.resinNet * (lineObj.waste / (1 - lineObj.waste)) + fohKg)} / kg` : "—";

  document.getElementById("simFinBody").innerHTML = [["All-In Cost", hppAllIn, "Base"], ["Sell (Excl. VAT)", sellExcl, `${fmtPct(margin)}`], ["Sell (Incl. VAT)", sellIncl, `${fmtPct(ppn)} VAT`], ["Net Profit", profitKg, "Profit"]].map(([l, kg, tag]) => `<tr><td><strong>${l}</strong></td><td class="num"><strong>${fmtRp(kg)}</strong></td><td class="num">${fmtRp(kg * netRoll)}</td><td class="num">${fmtRp(kg * lineObj.activeOut)}</td><td class="num">${fmtRp(kg * lineObj.activeOut * 22)}</td><td class="num"><strong>${fmtRp(kg * lineObj.activeOut * 572)}</strong></td><td><span class="pill pill-burgundy">${tag}</span></td></tr>`).join("");
}

function renderFormulasiPage(layerKey) {
  const is3L = layerKey === "3L", formObj = is3L ? state.form3L : state.form5L;
  const container = document.getElementById(is3L ? "formulasi3LContainer" : "formulasi5LContainer");
  if (!container) return;
  const recipeOptions = getRecipesForLayer(layerKey);
  if (!recipeOptions.includes(formObj.recipe)) formObj.recipe = recipeOptions[0];
  const f = calcFormulation(layerKey, formObj), isEditing = !!state.modifyUnlocked[layerKey], activeMatrix = getCompositionMatrix(layerKey, formObj, formObj.recipe);
  const sumA = RESIN_LIST.reduce((s, r) => s + (activeMatrix[r.key]?.[0] || 0), 0), sumB = RESIN_LIST.reduce((s, r) => s + (activeMatrix[r.key]?.[1] || 0), 0), sumC = RESIN_LIST.reduce((s, r) => s + (activeMatrix[r.key]?.[2] || 0), 0);
  const compOk = Math.abs(sumA - 1) < 0.001 && Math.abs(sumB - 1) < 0.001 && Math.abs(sumC - 1) < 0.001;

  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:20px;">
      <div class="card">
        <div class="card-header"><div><h3>A. ${is3L ? "ABC (3-Layer)" : "CABAC (5-Layer)"}</h3></div><span class="pill ${f.machineReady ? "pill-success" : "pill-danger"}">${f.machineReady ? "READY" : "CHECK"}</span></div>
        <div class="create-product-bar">
          <input type="text" id="newProdName_${layerKey}" value="${state.newProductDraft[layerKey] || ""}" placeholder="${currentLang === "id" ? "Nama produk baru..." : "New product name..."}" style="flex:1;min-width:220px;" />
          <button type="button" class="btn-primary" id="btnCreateSave_${layerKey}">+ ${currentLang === "id" ? "Buat & Simpan ke Katalog" : "Create & Save to Catalog"}</button>
          <button type="button" class="btn-ghost" id="btnSaveCurrent_${layerKey}">${currentLang === "id" ? "Simpan Produk Aktif" : "Save Active Product"}</button>
        </div>
        <div class="form-grid cols-4 mb-16">
          <div class="field span-2"><label>${t("lblBlendType")}</label><select data-f="${layerKey}" data-prop="recipe">${recipeOptions.map((r) => `<option value="${r}" ${r === formObj.recipe ? "selected" : ""}>${r}</option>`).join("")}</select></div>
          <div class="field"><label>Output (kg/h)</label><input type="number" data-f="${layerKey}" data-prop="output" value="${formObj.output}" /></div>
          <div class="field"><label>${t("lblThick")}</label><input type="number" data-f="${layerKey}" data-prop="thickness" value="${formObj.thickness}" /></div>
        </div>
      </div>
      <div class="card">
        <div class="card-header">
          <div><h3>B. ${formObj.recipe}</h3></div>
          <div class="toolbar-actions">
            <span class="pill ${compOk ? "pill-success" : "pill-danger"}">${compOk ? "100%" : "≠ 100%"}</span>
            ${!isEditing ? `<button type="button" class="btn-ghost" id="btnModif_${layerKey}">✏️ ${currentLang === "id" ? "Ubah" : "Modify"}</button>` : `<button type="button" class="btn-primary" id="btnSaveModif_${layerKey}">💾 ${currentLang === "id" ? "Simpan" : "Save"}</button><button type="button" class="btn-ghost" id="btnCancelModif_${layerKey}">${t("btnCancel")}</button>`}
          </div>
        </div>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Resin</th><th class="num">A %</th><th class="num">B %</th><th class="num">C %</th><th class="num">Batch</th></tr></thead><tbody>${f.items.map((it) => `<tr><td><strong>${it.name}</strong></td><td class="num"><input type="number" class="input-table ${isEditing ? "" : "locked-cell"}" ${isEditing ? "" : "disabled"} data-f="${layerKey}" data-mat="${it.key}:0" value="${(it.a * 100).toFixed(1)}" /></td><td class="num"><input type="number" class="input-table ${isEditing ? "" : "locked-cell"}" ${isEditing ? "" : "disabled"} data-f="${layerKey}" data-mat="${it.key}:1" value="${(it.b * 100).toFixed(1)}" /></td><td class="num"><input type="number" class="input-table ${isEditing ? "" : "locked-cell"}" ${isEditing ? "" : "disabled"} data-f="${layerKey}" data-mat="${it.key}:2" value="${(it.c * 100).toFixed(1)}" /></td><td class="num">${fmtNum(it.batchKg, 1)}</td></tr>`).join("")}</tbody></table></div>
      </div>
    </div>`;

  document.getElementById(`newProdName_${layerKey}`)?.addEventListener("input", (e) => { state.newProductDraft[layerKey] = e.target.value; });
  document.getElementById(`btnCreateSave_${layerKey}`)?.addEventListener("click", () => { const v = (state.newProductDraft[layerKey] || "").trim(); if (!v) return; saveCurrentFormToCatalog(layerKey, v, "New Product"); state.newProductDraft[layerKey] = ""; });
  document.getElementById(`btnSaveCurrent_${layerKey}`)?.addEventListener("click", () => saveCurrentFormToCatalog(layerKey, formObj.recipe, "Saved"));
  document.getElementById(`btnModif_${layerKey}`)?.addEventListener("click", () => { formObj.custom = cloneMatrix(activeMatrix); state.modifyUnlocked[layerKey] = true; renderFormulasiPage(layerKey); });
  document.getElementById(`btnSaveModif_${layerKey}`)?.addEventListener("click", () => saveCurrentFormToCatalog(layerKey, formObj.recipe, "Modified"));
  document.getElementById(`btnCancelModif_${layerKey}`)?.addEventListener("click", () => { state.modifyUnlocked[layerKey] = false; renderFormulasiPage(layerKey); });
  container.querySelectorAll("[data-prop]").forEach((el) => el.addEventListener("change", () => { formObj[el.dataset.prop] = el.dataset.prop === "recipe" ? el.value : parseFloat(el.value) || 0; refreshAllCalculatedViews(); scheduleSaveConfigToFirebase(); }));
  container.querySelectorAll("[data-mat]").forEach((el) => el.addEventListener("change", () => { const [k, i] = el.dataset.mat.split(":"); formObj.custom[k][+i] = (parseFloat(el.value) || 0) / 100; renderFormulasiPage(layerKey); }));
}

function renderHppPage() {
  const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L, calc = calcFohAndHpp(state.activeLayerKey, activeForm), f = calc.form;
  document.getElementById("hppSourceBadge").textContent = `${state.activeLayerKey === "3L" ? t("layer3L") : t("layer5L")} — ${f.recipe}`;
  document.getElementById("hppKpiResin").textContent = fmtRp(f.resinNet);
  document.getElementById("hppKpiFoh").textContent = fmtRp(calc.totalKg);
  document.getElementById("hppKpiTotal").textContent = fmtRp(calc.hppAllIn);
  document.getElementById("hppKpiFinal").textContent = fmtRp(calc.sellIncl);
  document.getElementById("hppResinBody").innerHTML = f.items.map((it) => `<tr><td><strong>${it.name}</strong></td><td class="num"><input type="number" class="input-table wide" data-resin-key="${it.key}" value="${it.price}" /></td><td class="num">${fmtPct(it.a)}</td><td class="num">${fmtPct(it.b)}</td><td class="num">${fmtPct(it.c)}</td><td class="num">${fmtPct(it.weighted)}</td><td class="num"><strong>${fmtRp(it.costPerKg)}</strong></td></tr>`).join("");
  document.getElementById("hppFohBody").innerHTML = calc.rows.map((r) => `<tr><td><strong>${r.name}</strong></td><td class="num">${fmtNum(r.param)}</td><td>${r.unit}</td><td class="num">${fmtRp(r.mo)}</td><td class="num">${fmtRp(r.hr)}</td><td class="num"><strong>${fmtRp(r.kg)}</strong></td><td>${r.note}</td></tr>`).join("");
  document.getElementById("hppRecapBody").innerHTML = [["Resin", f.resinNet], ["Waste", calc.wasteKg], ["FOH", calc.totalKg], ["All-In", calc.hppAllIn], ["Sell Excl. VAT", calc.sellExcl], ["Final (+11%)", calc.sellIncl]].map(([l, kg]) => `<tr><td><strong>${l}</strong></td><td class="num"><strong>${fmtRp(kg)}</strong></td><td class="num">${fmtRp(kg * f.netRoll)}</td><td class="num">—</td><td>—</td></tr>`).join("");
  document.querySelectorAll("[data-resin-key]").forEach((el) => el.addEventListener("change", () => { const target = RESIN_LIST.find((r) => r.key === el.dataset.resinKey); if (target) target.price = parseFloat(el.value) || 0; refreshAllCalculatedViews(); scheduleSaveConfigToFirebase(); }));
}

function renderDatabaseQc() {
  const layerFilter = document.getElementById("dbLayerFilter").value, q = document.getElementById("dbSearch").value.toLowerCase();
  const rows = getAllCatalogCalculations().filter((d) => (layerFilter === "ALL" || d.layerLabel === layerFilter) && (!q || d.name.toLowerCase().includes(q)));
  document.getElementById("dbRecipeBody").innerHTML = rows.map((d) => `<tr><td><strong>${d.name}</strong></td><td>${d.layerLabel}</td><td>${d.source}</td><td class="num">${fmtPct(d.calc.wMap.c4)}</td><td class="num">${fmtPct(d.calc.wMap.c6)}</td><td class="num">${fmtPct(d.calc.wMap.mlldpe)}</td><td class="num">${fmtPct(d.calc.wMap.cling)}</td><td class="num">${fmtPct(d.calc.wMap.filler)}</td><td class="num">${fmtNum(d.calc.density, 3)}</td><td class="num">${d.calc.qc.optStretch}%</td><td class="num">${d.calc.qc.elongation}%</td><td class="num">${d.calc.qc.tensile} N</td><td class="num">${d.calc.qc.dart} N</td><td class="num">${d.calc.qc.puncture} N</td><td class="num">${d.calc.qc.peelCling} N</td><td><button type="button" class="btn-ghost btn-sm" data-load-catalog="${d.id}">${currentLang === "id" ? "Muat" : "Load"}</button></td></tr>`).join("");
  document.querySelectorAll("[data-load-catalog]").forEach((btn) => btn.addEventListener("click", () => { const item = state.catalog.find((c) => c.id === btn.dataset.loadCatalog); if (!item) return; const formObj = item.layerKey === "3L" ? state.form3L : state.form5L; formObj.recipe = item.name; formObj.shares = [...item.shares]; formObj.custom = cloneMatrix(item.matrix); refreshAllCalculatedViews(); openPageDirectly(item.layerKey === "3L" ? "page-formulasi-3l" : "page-formulasi-5l"); }));
}

function renderDailyReport() {
  const shiftFilter = document.getElementById("drShiftFilter").value;
  const rows = state.dailyReports.filter((r) => shiftFilter === "ALL" || String(r.shift) === shiftFilter);
  document.getElementById("drHead").innerHTML = `<tr><th>${t("lblDate")}</th><th>Line</th><th>Shift</th><th>SPK</th><th>${t("lblProduct")}</th><th class="num">Qty</th><th class="num">Nett (kg)</th><th class="num">Runtime</th><th>${t("lblProblems")}</th></tr>`;
  document.getElementById("drBody").innerHTML = rows.map((r) => `<tr><td>${r.date}</td><td>${r.line}</td><td>S${r.shift}</td><td><strong>${r.spk}</strong></td><td>${r.product}</td><td class="num">${fmtNum(r.qty)}</td><td class="num"><strong>${fmtNum((r.gross - r.core) * r.qty, 1)}</strong></td><td class="num">${r.runtime} min</td><td>${r.problem}</td></tr>`).join("");
}

function renderKapasitasPage() {
  const pln = state.hpp.plnRate;
  document.getElementById("capLineBody").innerHTML = LINES_DB.map((l) => `<tr><td><strong>${l.name}</strong></td><td>${l.status}</td><td>${l.model}</td><td>${l.layer}</td><td class="num">${fmtNum(l.width)}</td><td class="num">${fmtNum(l.maxCap)}</td><td class="num"><strong>${fmtNum(l.activeOut)}</strong></td><td class="num">${fmtNum(l.kw)}</td><td class="num">${fmtNum(l.hours)}</td><td class="num">${fmtNum(l.activeOut * 22)}</td><td class="num"><strong>${fmtNum(l.activeOut * l.hours)}</strong></td></tr>`).join("");
  document.getElementById("capExpansionBody").innerHTML = [["Line 1", 1, 250, 5.5, 143.0, 145.9, 145, 0.099, "Active"], ["L1–L4 Full", 4, 1360, 29.9, 777.9, 790.4, 615, 0.418, "1.730 kVA check"]].map((s) => `<tr><td><strong>${s[0]}</strong></td><td class="num">${s[1]}</td><td class="num">${fmtNum(s[2])}</td><td class="num">${fmtNum(s[3], 1)}</td><td class="num">${fmtNum(s[4], 1)}</td><td class="num">${fmtNum(s[5], 1)}</td><td class="num">${fmtNum(s[6])} kW</td><td class="num">${fmtPct(s[7])}</td><td>${s[8]}</td></tr>`).join("");
  document.getElementById("capFohBody").innerHTML = LINES_DB.map((l) => { const e = l.kw * pln, tot = e * l.hours + l.operators * 4800000 + l.indirect + l.maint + l.depr + l.overhead; return `<tr><td><strong>${l.name}</strong></td><td class="num">${fmtPct(l.waste)}</td><td class="num">${l.operators}</td><td class="num">${fmtRp(l.indirect)}</td><td class="num">${fmtRp(l.maint)}</td><td class="num">${fmtRp(l.depr)}</td><td class="num">${fmtRp(l.overhead)}</td><td class="num">${fmtRp(l.pack)}</td><td class="num">${fmtRp(e)}</td><td class="num">${fmtRp(tot)}</td><td class="num"><strong>${fmtRp((tot / l.hours) / l.activeOut)}</strong></td></tr>`; }).join("");
  document.getElementById("capMachineSpecs").innerHTML = [["General", "Model", "XHD-65/90/65-1850", "Max 350 kg/h"], ["Utilities", "Transformer", "1.730 kVA (20 kV)", "Chiller 3×10 HP"]].map(([c, ti, v, n]) => `<div class="spec-card"><div class="spec-cat">${c}</div><h4>${ti}</h4><div class="spec-val">${v}</div><div class="spec-note">${n}</div></div>`).join("");
}

function refreshAllCalculatedViews() {
  initSimulasiDropdown();
  renderHomeMetrics();
  renderDashboard();
  renderSimulasi();
  renderFormulasiPage("3L");
  renderFormulasiPage("5L");
  renderHppPage();
  renderDatabaseQc();
  renderDailyReport();
  renderKapasitasPage();
  updateLockIcons();
}

function setupEvents() {
  document.querySelectorAll(".lang-btn").forEach((btn) => btn.addEventListener("click", () => applyLanguage(btn.dataset.lang)));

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

  document.getElementById("btnHomeUnlockDashboard").addEventListener("click", () => navigateToPage("page-dashboard"));
  document.getElementById("btnHomeOpenDashboard").addEventListener("click", () => navigateToPage("page-dashboard"));
  document.getElementById("btnHomeOpenSimulasi").addEventListener("click", () => navigateToPage("page-simulasi"));
  document.getElementById("btnHomeOpenSimulasiCard").addEventListener("click", () => navigateToPage("page-simulasi"));
  document.getElementById("btnHomeOpenHpp").addEventListener("click", () => navigateToPage("page-hpp"));

  document.getElementById("closePasswordModal").addEventListener("click", closePasswordModal);
  document.getElementById("cancelPasswordModal").addEventListener("click", closePasswordModal);
  document.getElementById("passwordForm").addEventListener("submit", (e) => {
    e.preventDefault();
    if (document.getElementById("passwordInput").value === MENU_PASSWORD && pendingProtectedPage) {
      const target = pendingProtectedPage;
      unlockedPages[target] = true;
      updateLockIcons();
      closePasswordModal();
      openPageDirectly(target);
    } else {
      document.getElementById("passwordError").style.display = "block";
    }
  });

  document.getElementById("openSidebar").addEventListener("click", () => document.getElementById("sidebar").classList.add("open"));
  document.getElementById("closeSidebar").addEventListener("click", () => document.getElementById("sidebar").classList.remove("open"));
  document.getElementById("globalLayerSwitch").addEventListener("change", (e) => { state.activeLayerKey = e.target.value; refreshAllCalculatedViews(); scheduleSaveConfigToFirebase(); });
  ["dashDateFrom", "dashDateTo", "dashLineFilter"].forEach((id) => document.getElementById(id).addEventListener("change", () => { renderHomeMetrics(); renderDashboard(); }));
  ["simLine", "simLayer", "simRecipe", "simThickness", "simWidth", "simLength", "simCore", "simMargin", "simPpn", "simProductName", "qcTargetElong", "qcTargetTensile", "qcTargetDart", "qcTargetPuncture", "qcTargetCling"].forEach((id) => document.getElementById(id).addEventListener("input", renderSimulasi));
  document.getElementById("dbLayerFilter").addEventListener("change", renderDatabaseQc);
  document.getElementById("dbSearch").addEventListener("input", renderDatabaseQc);
  document.getElementById("drShiftFilter").addEventListener("change", renderDailyReport);

  const modal = document.getElementById("reportModal");
  document.getElementById("btnOpenAddReport").addEventListener("click", () => modal.classList.add("open"));
  document.getElementById("closeReportModal").addEventListener("click", () => modal.classList.remove("open"));
  document.getElementById("cancelReportModal").addEventListener("click", () => modal.classList.remove("open"));
  document.getElementById("addReportForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const newReport = { date: document.getElementById("mrDate").value, line: document.getElementById("mrLine").value, shift: +document.getElementById("mrShift").value, coord: document.getElementById("mrCoord").value, op: document.getElementById("mrOp").value, helper: document.getElementById("mrHelper").value, spk: document.getElementById("mrSpk").value, product: document.getElementById("mrProduct").value, gross: +document.getElementById("mrGross").value || 0, core: +document.getElementById("mrCore").value || 0, qty: +document.getElementById("mrQty").value || 0, waste: +document.getElementById("mrWaste").value || 0, runtime: +document.getElementById("mrRuntime").value || 0, procLt: +document.getElementById("mrProcLt").value || 0, coLt: +document.getElementById("mrCoLt").value || 0, maintDt: +document.getElementById("mrMaintDt").value || 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: +document.getElementById("mrCoeff").value || 0.41, problem: document.getElementById("mrProblem").value || "-" };
    state.dailyReports.push(newReport);
    saveDailyReportToFirebase(newReport);
    modal.classList.remove("open");
    refreshAllCalculatedViews();
  });
}

document.addEventListener("DOMContentLoaded", () => {
  setupEvents();
  startLiveClock();
  applyLanguage(currentLang);
  initFirebaseSync();
});
