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
    syncError: "Firestore Save Error",
    syncLocal: "Local Mode",
    syncRules: "Local Mode (Check Rules)",
    homeBadge: "Operational Portal",
    homeTitle: 'Welcome! - <em>"Wrapping Your Trust"</em>',
    homeTagline: "Manufacturing Executive System",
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
    syncError: "Gagal Simpan Firestore",
    syncLocal: "Mode Lokal",
    syncRules: "Mode Lokal (Cek Rules)",
    homeBadge: "Portal Operasional",
    homeTitle: 'Selamat Datang! - <em>"Wrapping Your Trust"</em>',
    homeTagline: "Sistem Eksekutif Manufaktur",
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
    const key = el.dataset.i18n;
    const val = t(key);
    if (typeof val === "string") {
      if (key === "homeTitle") el.innerHTML = val;
      else el.textContent = val;
    }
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
  const topbarSubEl = document.getElementById("topbarSubtitle");
  if (topbarSubEl) {
    topbarSubEl.textContent = sub;
    topbarSubEl.style.display = sub ? "" : "none";
  }

  refreshAllCalculatedViews();
}

function hideHomeSections() {
  const hideEl = (el) => {
    if (el) el.style.display = "none";
  };

  document.querySelectorAll("#page-home [data-i18n='homeLockedCount']").forEach((el) => {
    const bubble = el.closest(".hero-pill, .hero-stat, .stat-pill, .mini-card, .kpi-pill, .badge-card, div");
    if (bubble && bubble.id !== "page-home") hideEl(bubble);
  });
  document.querySelectorAll("#page-home *").forEach((el) => {
    if (el.children.length === 0) {
      const txt = (el.textContent || "").trim();
      if (txt === "Line 1 Active" || txt === "3 Menu Terkunci") {
        const bubble = el.closest(".hero-pill, .hero-stat, .stat-pill, .mini-card, .kpi-pill, .badge-card, .card") || el.parentElement;
        hideEl(bubble);
      }
    }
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
  "1. Standard Hand (15-20 µm)": {
    c4: [0.75, 0.65, 0.75], c6: [0.20, 0.30, 0.25], mlldpe: [0.00, 0.05, 0.00], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.00, 0.00]
  },
  "2. Stiff Holding (15-23 µm)": {
    c4: [0.80, 0.75, 0.80], c6: [0.15, 0.25, 0.20], mlldpe: [0.00, 0.00, 0.00], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.00, 0.00]
  },
  "3. Thin Down-Gauge (10-12 µm)": {
    c4: [0.45, 0.00, 0.45], c6: [0.35, 0.55, 0.35], mlldpe: [0.15, 0.45, 0.20], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.00, 0.00]
  },
  "4. Super Pre-Stretch (17-25 µm)": {
    c4: [0.35, 0.00, 0.35], c6: [0.00, 0.30, 0.00], mlldpe: [0.60, 0.70, 0.65], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.00, 0.00]
  },
  "5. Economy / Filler (17-25 µm)": {
    c4: [0.75, 0.60, 0.75], c6: [0.20, 0.25, 0.25], mlldpe: [0.00, 0.00, 0.00], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.15, 0.00]
  }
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
    { date: "2026-12-16", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1216-01", product: "Down-Gauge Film (12µm)", gross: 2.1, core: 0.5, qty: 690, waste: 48, runtime: 420, procLt: 20, coLt: 20, maintDt: 20, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.45, problem: "Die lip cleaning & screen change" },
    { date: "2026-12-16", line: "Line 1", shift: 2, coord: "HENDRI WIJAYA", op: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", spk: "SPK-1216-02", product: "Super Pre-Stretch Film (20µm)", gross: 15.8, core: 1.2, qty: 122, waste: 29, runtime: 460, procLt: 10, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.42, problem: "Stable operation" },
    { date: "2026-12-16", line: "Line 1", shift: 3, coord: "RAYA KUSUMA", op: "EKO SUSANTO", helper: "WAHYU HIDAYAT", spk: "SPK-1216-03", product: "Economy / Filler Film (18µm)", gross: 2.6, core: 0.5, qty: 610, waste: 52, runtime: 435, procLt: 25, coLt: 20, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.43, problem: "Edge trim tear at high speed" },
    { date: "2026-12-17", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1217-01", product: "Hand Roll Stretch Film (17µm)", gross: 2.5, core: 0.5, qty: 660, waste: 30, runtime: 465, procLt: 5, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Normal operation" },
    { date: "2026-12-17", line: "Line 1", shift: 2, coord: "HENDRI WIJAYA", op: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", spk: "SPK-1217-02", product: "Machine Roll Stretch Film (23µm)", gross: 16.2, core: 1.2, qty: 125, waste: 34, runtime: 460, procLt: 5, coLt: 0, maintDt: 15, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.40, problem: "Chill roll temp check" },
    { date: "2026-12-17", line: "Line 1", shift: 3, coord: "RAYA KUSUMA", op: "EKO SUSANTO", helper: "WAHYU HIDAYAT", spk: "SPK-1217-03", product: "Baby Roll Stretch Film (15µm)", gross: 1.2, core: 0.25, qty: 1180, waste: 40, runtime: 450, procLt: 15, coLt: 15, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.42, problem: "Baby roll rewinder mandrel swap" },
    { date: "2026-12-18", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1218-01A", product: "Hand Roll Stretch Film (17µm)", gross: 2.5, core: 0.5, qty: 420, waste: 14, runtime: 180, procLt: 5, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.40, problem: "Batch 1: Hand Roll 17µm (180 min)" },
    { date: "2026-12-18", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1218-01B", product: "Down-Gauge Film (12µm)", gross: 2.1, core: 0.5, qty: 410, waste: 22, runtime: 160, procLt: 10, coLt: 15, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.43, problem: "Batch 2: Change order to 12µm (160 min)" },
    { date: "2026-12-18", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1218-01C", product: "Baby Roll Stretch Film (15µm)", gross: 1.2, core: 0.25, qty: 510, waste: 16, runtime: 110, procLt: 0, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.42, problem: "Batch 3: Rush Baby Roll (110 min)" },
    { date: "2026-12-18", line: "Line 1", shift: 2, coord: "HENDRI WIJAYA", op: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", spk: "SPK-1218-02A", product: "Machine Roll Stretch Film (23µm)", gross: 16.2, core: 1.2, qty: 82, waste: 20, runtime: 280, procLt: 5, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Batch 1: Machine Roll 23µm (280 min)" },
    { date: "2026-12-18", line: "Line 1", shift: 2, coord: "HENDRI WIJAYA", op: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", spk: "SPK-1218-02B", product: "Super Pre-Stretch Film (20µm)", gross: 15.8, core: 1.2, qty: 56, waste: 15, runtime: 180, procLt: 0, coLt: 5, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Batch 2: Super Pre-Stretch (180 min)" },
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

function getTodayIsoDate(now = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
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

  const simShiftRows = PRE_RUN_SIMULATION_SHIFTS.map((s) => {
    const nettKg = Math.max(0, (s.gross - s.core) * s.qty);
    return { ...s, nettKg };
  });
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

  return {
    todayStr,
    dayOfMonth,
    daysInMonth,
    todayKg,
    todaySource,
    mtdKg,
    eomEstKg,
    simShiftRows
  };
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
  const modeTag = cap.todaySource === "LIVE_DAILY_REPORT"
    ? "Live Report"
    : (isId ? "Simulasi" : "Simulation");

  layerEl.textContent = `${dateLabel} • ${modeTag}`;
  hppEl.innerHTML = isId
    ? `Today: <strong>${fmtNum(cap.todayKg)} kg</strong> (${fmtNum(cap.todayKg / 1000, 2)} T)<br>1–${cap.dayOfMonth} ${months[now.getMonth()]}: <strong>${fmtNum(cap.mtdKg / 1000, 2)} T</strong><br>Up to ${cap.daysInMonth} ${months[now.getMonth()]}: <strong>${fmtNum(cap.eomEstKg / 1000, 2)} T</strong>`
    : `Today: <strong>${fmtNum(cap.todayKg)} kg</strong> (${fmtNum(cap.todayKg / 1000, 2)} T)<br>1–${cap.dayOfMonth} ${months[now.getMonth()]}: <strong>${fmtNum(cap.mtdKg / 1000, 2)} T</strong><br>Up to ${cap.daysInMonth} ${months[now.getMonth()]}: <strong>${fmtNum(cap.eomEstKg / 1000, 2)} T</strong>`;
}

function renderPreRunSimulationTable(containerId = "preRunSimBody") {
  const tbody = document.getElementById(containerId);
  if (!tbody) return;
  const cap = computeTodayCapacity(state.dailyReports, new Date());
  tbody.innerHTML = cap.simShiftRows
    .map(
      (r) => `
      <tr>
        <td>Shift ${r.shift}</td>
        <td><strong>${r.operator}</strong> <span class="muted">/ ${r.helper}</span></td>
        <td>${r.product}</td>
        <td class="num">${fmtNum(r.qty)}</td>
        <td class="num"><strong>${fmtNum(r.nettKg, 1)} kg</strong></td>
        <td><span class="pill pill-info">SIMULATION</span></td>
      </tr>`
    )
    .join("");
}

/* ============================================================================
   CATALOG & FORMULATION HELPERS
============================================================================ */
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
  const entry = {
    id: `${layerKey}|${targetName}`, name: targetName, layerKey,
    layerLabel: is3L ? "3 Layer (ABC)" : "5 Layer (CABAC)",
    source: sourceLabel, shares: [...formObj.shares], matrix: cloneMatrix(formObj.custom),
    thickness: formObj.thickness, output: formObj.output, updatedAt: Date.now()
  };
  const idx = state.catalog.findIndex((c) => c.id === entry.id);
  if (idx >= 0) state.catalog[idx] = entry; else state.catalog.push(entry);
  formObj.recipe = targetName;
  state.modifyUnlocked[layerKey] = false;
  refreshAllCalculatedViews();
  scheduleSaveConfigToFirebase();
  saveCatalogEntryToFirebase(entry);
}

/* ============================================================================
   PASSWORD LOCK & NAVIGATION
============================================================================ */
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
  const topbarSubEl = document.getElementById("topbarSubtitle");
  if (topbarSubEl) {
    topbarSubEl.textContent = sub;
    topbarSubEl.style.display = sub ? "" : "none";
  }
  document.getElementById("sidebar").classList.remove("open");
  if (target === "page-home") hideHomeSections();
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

/* ============================================================================
   FIRESTORE SYNC
============================================================================ */
function setSyncStatus(text) { const el = document.getElementById("syncStatusText"); if (el) el.textContent = text; }
function getResinPricesPayload() { return Object.fromEntries(RESIN_LIST.map((r) => [r.key, r.price])); }
function applyResinPricesFromCloud(prices) { if (!prices) return; RESIN_LIST.forEach((r) => { if (typeof prices[r.key] === "number") r.price = prices[r.key]; }); }

function syncStaticInputsFromState() {
  const layerSel = document.getElementById("globalLayerSwitch");
  if (layerSel) layerSel.value = state.activeLayerKey;
  const hppHours = document.getElementById("hppHoursMonth");
  if (hppHours) hppHours.value = state.hpp.hoursMonth;
  const hppWaste = document.getElementById("hppWastePct");
  if (hppWaste) hppWaste.value = +(state.hpp.wastePct * 100).toFixed(2);
  const hppPln = document.getElementById("hppPlnRate");
  if (hppPln) hppPln.value = state.hpp.plnRate;
  const hppMargin = document.getElementById("hppTargetMargin");
  if (hppMargin) hppMargin.value = +(state.hpp.targetMargin * 100).toFixed(2);
}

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
async function deleteCatalogEntryFromFirebase(id) { if (!db) return; try { setSyncStatus(t("syncSaving")); await db.collection("formula_catalog").doc(encodeURIComponent(id)).delete(); setSyncStatus(t("syncSynced")); } catch (err) { console.error(err); setSyncStatus(t("syncError")); } }
async function saveDailyReportToFirebase(newEntry) { if (!db) return; try { setSyncStatus(t("syncSaving")); await db.collection("daily_reports").add({ ...newEntry, createdAt: Date.now() }); setSyncStatus(t("syncSynced")); } catch (err) { console.error(err); } }

async function initFirebaseSync() {
  if (!db) { setSyncStatus(t("syncLocal")); return; }
  try {
    setSyncStatus(t("syncActive"));
    const configRef = db.collection("config").doc("app_settings");
    const reportsRef = db.collection("daily_reports");
    const catalogRef = db.collection("formula_catalog");

    const configSnap = await configRef.get();
    if (!configSnap.exists) {
      await configRef.set({ activeLayerKey: state.activeLayerKey, resinPrices: getResinPricesPayload(), form3L: state.form3L, form5L: state.form5L, hpp: state.hpp, updatedAt: Date.now() });
    }
    const reportsCheck = await reportsRef.limit(1).get();
    if (reportsCheck.empty) {
      const batch = db.batch(), baseTime = Date.now();
      state.dailyReports.forEach((row, idx) => batch.set(reportsRef.doc(), { ...row, createdAt: baseTime + idx }));
      await batch.commit();
    }

    configRef.onSnapshot((doc) => {
      if (!doc.exists) return;
      const data = doc.data();
      isApplyingRemote = true;
      if (data.activeLayerKey) state.activeLayerKey = data.activeLayerKey;
      if (data.resinPrices) applyResinPricesFromCloud(data.resinPrices);
      if (data.form3L) Object.assign(state.form3L, data.form3L, { custom: cloneMatrix(data.form3L.custom || state.form3L.custom) });
      if (data.form5L) Object.assign(state.form5L, data.form5L, { custom: cloneMatrix(data.form5L.custom || state.form5L.custom) });
      if (data.hpp) Object.assign(state.hpp, data.hpp);
      syncStaticInputsFromState();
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
      rows.sort((a, b) => (a.date || "").localeCompare(b.date || "") || (a.shift || 0) - (b.shift || 0) || (a.createdAt || 0) - (b.createdAt || 0));
      state.dailyReports = rows;
      refreshAllCalculatedViews();
      setSyncStatus(t("syncSynced"));
    });
  } catch (err) { console.error(err); isApplyingRemote = false; setSyncStatus(t("syncRules")); }
}

/* ============================================================================
   CORE CALCULATION ENGINE
============================================================================ */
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
  const validComp = Math.abs(sumA - 1) < 0.001 && Math.abs(sumB - 1) < 0.001 && Math.abs(sumC - 1) < 0.001;
  const layers = [0, 1, 2].map((idx) => {
    const share = formObj.shares[idx], out = formObj.output * share, thick = formObj.thickness * share;
    return { screw: formObj.screws[idx], share, thick, out, maxSafe: formObj.maxSafe[idx], status: out <= formObj.maxSafe[idx] ? "SAFE" : "OVERLOAD" };
  });
  const shareTotal = sA + sB + sC;
  const machineReady = Math.abs(shareTotal - 1) < 0.001 && formObj.output <= 350 && layers.every((l) => l.status === "SAFE");
  return { recipe, items, wMap, resinNet, density, netRoll, gsm, lineSpeed, qc, sumA, sumB, sumC, validComp, layers, shareTotal, machineReady };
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

/* ============================================================================
   RENDERERS
============================================================================ */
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
  hideHomeSections();
}

let chartTargetActual = null, chartEfficiency = null;
function renderDashboard() {
  const from = document.getElementById("dashDateFrom").value, to = document.getElementById("dashDateTo").value, lineFilter = document.getElementById("dashLineFilter").value;
  const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L;
  const hppCalc = calcFohAndHpp(state.activeLayerKey, activeForm);
  const liveHpp = hppCalc.hppAllIn, dashMargin = 0.15, dashSellExcl = liveHpp / (1 - dashMargin), dashProfitKg = dashSellExcl - liveHpp;
  renderSidebarDailyCapacity();
  const m = computeProductionMetrics(from, to, lineFilter), estValHpp = m.totNett * liveHpp;

  document.getElementById("dashFilterLabel").textContent = `${lineFilter === "ALL" ? "ALL LINES" : lineFilter} (${from} to ${to})`;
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
    const effClass = pEff >= 0.9 ? "pill-success" : pEff >= 0.75 ? "pill-warning" : "pill-danger";
    return `<tr><td><strong>${name}</strong></td><td class="num">${fmtNum(d.qty)}</td><td class="num">${fmtNum(d.nett / 1000, 2)}</td><td class="num">${fmtNum(d.runtime)}</td><td class="num">${fmtNum(d.target)}</td><td class="num"><strong>${fmtNum(d.nett)}</strong></td><td class="num"><span class="pill ${effClass}">${fmtPct(pEff)}</span></td><td class="num">${fmtPct(pWaste, 2)}</td><td class="num">${fmtRp(liveHpp)}</td><td class="num"><strong>${fmtRp(d.nett * liveHpp)}</strong></td></tr>`;
  }).join("");

  document.getElementById("dashProductFoot").innerHTML = `<tr><td>TOTAL ${lineFilter === "ALL" ? "ALL LINES" : lineFilter.toUpperCase()}</td><td class="num">${fmtNum(m.totQty)}</td><td class="num">${fmtNum(m.totNett / 1000, 2)}</td><td class="num">${fmtNum(m.totRun)}</td><td class="num">${fmtNum(m.totTarget)}</td><td class="num">${fmtNum(m.totNett)}</td><td class="num">${fmtPct(m.eff)}</td><td class="num">${fmtPct(m.wastePct, 2)}</td><td class="num">${fmtRp(liveHpp)}</td><td class="num">${fmtRp(estValHpp)}</td></tr>`;
  document.getElementById("dashMachineBody").innerHTML = Object.entries(m.lineMap).map(([ln, v]) => `<tr><td><strong>${ln}</strong></td><td class="num">${fmtNum(v.nett / 1000, 2)}</td><td class="num">${fmtNum(v.target / 1000, 2)}</td><td class="num">${fmtPct(v.target > 0 ? v.nett / v.target : 0)}</td></tr>`).join("");
  document.getElementById("dashDtBody").innerHTML = [["Process (LT)", m.ltProc, m.allLtProc], ["Change Order (LT)", m.ltCo, m.allLtCo], ["Maintenance (DT)", m.dtMaint, m.allDtMaint], ["Order/MP/Ext (DT)", m.dtOther, m.allDtOther]].map(([lbl, mn, td]) => `<tr><td>${lbl}</td><td class="num">${fmtNum(mn)}</td><td class="num">${fmtNum(td)}</td><td class="num">${fmtPct(m.totalScheduled > 0 ? mn / m.totalScheduled : 0)}</td></tr>`).join("");
  document.getElementById("dashCoordBody").innerHTML = Object.entries(m.coordMap).map(([c, v]) => `<tr><td>${c}</td><td class="num"><strong>${fmtNum(v)}</strong></td></tr>`).join("") + `<tr style="background:var(--burgundy-100);font-weight:800"><td>TOTAL</td><td class="num">${fmtNum(m.totNett)}</td></tr>`;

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
  document.getElementById("dashSpecList").innerHTML = [["Active Layer", state.activeLayerKey === "3L" ? t("layer3L") : t("layer5L")], ["Product Type", f.recipe], ["Film Thickness (µm)", `${activeForm.thickness} µm`], ["Roll Width (mm)", `${activeForm.rollWidth} mm`], ["Total Batch (kg)", `${fmtNum(activeForm.batchKg)} kg`], ["Core Weight (kg)", `${fmtNum(activeForm.coreWeight, 2)} kg`], ["Actual Total Output", `${activeForm.output} kg/hr`], ["Target Margin", `${fmtPct(dashMargin)}`]].map(([k, v]) => `<div class="kv-row"><span>${k}</span><strong>${v}</strong></div>`).join("");
  document.getElementById("dashLiveCostGrid").innerHTML = [["Net Resin Cost / kg", fmtRp(f.resinNet), false], ["Waste Cost / kg", fmtRp(hppCalc.wasteKg), false], ["Conv. Cost / FOH / kg", fmtRp(hppCalc.totalKg), false], ["All-In Cost / kg", fmtRp(liveHpp), true], ["All-In Cost / Roll", fmtRp(liveHpp * f.netRoll), false], ["Rec. Price (Excl. VAT)", fmtRp(dashSellExcl), true], ["Net Profit / kg", fmtRp(dashProfitKg), true], ["Daily Output (22h)", `${fmtNum(activeForm.output * 22)} kg`, false], ["Net / Gross Roll", `${fmtNum(f.netRoll, 2)} / ${fmtNum(f.grossRoll, 2)} kg`, false], ["Opt. Stretch / Elong", `${f.qc.optStretch}% / ${f.qc.elongation}%`, false], ["Tensile / Dart Impact", `${f.qc.tensile} N / ${f.qc.dart} N`, false], ["Puncture / Peel Cling", `${f.qc.puncture} N / ${f.qc.peelCling} N`, false]].map(([k, v, hl]) => `<div class="mini-metric ${hl ? "highlight" : ""}"><span>${k}</span><strong>${v}</strong></div>`).join("");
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
  const catalogCalc = getAllCatalogCalculations();
  const matched = catalogCalc.find((d) => d.name === recipe && d.layerKey === layerKey) || catalogCalc[1];
  const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L;
  const fohKg = calcFohAndHpp(state.activeLayerKey, activeForm, lineObj.activeOut).totalKg;
  const wasteRate = lineObj.waste, resinNet = matched.calc.resinNet, hppAllIn = resinNet + resinNet * (wasteRate / (1 - wasteRate)) + fohKg;
  const netRoll = (thick * width * length * matched.calc.density) / 1000000, grossRoll = netRoll + core;
  const sellExcl = hppAllIn / (1 - margin), sellIncl = sellExcl * (1 + ppn), profitKg = sellExcl - hppAllIn;

  document.getElementById("simActiveLineSpec").textContent = `${lineObj.status} — ${lineObj.model}`;
  document.getElementById("simOutCap").textContent = `${fmtNum(lineObj.activeOut)} kg/h`;
  document.getElementById("simOutCapSub").textContent = `Daily Output (22h): ${fmtNum(lineObj.activeOut * 22)} kg`;
  document.getElementById("simOutHpp").textContent = fmtRp(hppAllIn);
  document.getElementById("simOutResinSub").textContent = `Resin Net: ${fmtRp(resinNet)} / kg`;
  document.getElementById("simResultGrid").innerHTML = [
    ["Net Weight / Roll", `${fmtNum(netRoll, 2)} kg`, false], ["Gross Weight (+Core)", `${fmtNum(grossRoll, 2)} kg`, false],
    ["Active Line Waste", fmtPct(wasteRate), false], ["Conv. Cost / FOH / kg", fmtRp(fohKg), false],
    ["All-In Cost / Roll", fmtRp(hppAllIn * netRoll), true], ["Output / Hour (Rolls)", `${fmtNum(netRoll > 0 ? lineObj.activeOut / netRoll : 0, 1)} Rolls`, false],
    ["Rec. Price (Excl. VAT)", fmtRp(sellExcl), true], ["Rec. Price (Excl. VAT) / Roll", fmtRp(sellExcl * netRoll), true],
    ["Net Profit / kg", fmtRp(profitKg), true], ["Blend Density", `${fmtNum(matched.calc.density, 3)} g/cm³`, false]
  ].map(([k, v, hl]) => `<div class="mini-metric ${hl ? "highlight" : ""}"><span>${k}</span><strong>${v}</strong></div>`).join("");

  const [tElong, tTens, tDart, tPunc, tCling] = ["qcTargetElong", "qcTargetTensile", "qcTargetDart", "qcTargetPuncture", "qcTargetCling"].map((id) => parseFloat(document.getElementById(id).value) || 0);
  const rec = catalogCalc.filter((d) => d.layerKey === layerKey && d.calc.qc.elongation >= tElong && d.calc.qc.tensile >= tTens && d.calc.qc.dart >= tDart && d.calc.qc.puncture >= tPunc && d.calc.qc.peelCling >= tCling).sort((a, b) => a.calc.resinNet - b.calc.resinNet)[0] || null;
  if (rec) {
    const recHpp = rec.calc.resinNet + rec.calc.resinNet * (wasteRate / (1 - wasteRate)) + fohKg;
    document.getElementById("qcRecName").textContent = rec.name;
    document.getElementById("qcRecResin").textContent = `${fmtRp(rec.calc.resinNet)} / kg`;
    document.getElementById("qcRecHpp").textContent = `${fmtRp(recHpp)} / kg`;
  } else {
    document.getElementById("qcRecName").textContent = currentLang === "id" ? "Perlu mLLDPE Kustom (Di luar katalog)" : "Custom mLLDPE Required (Above catalog)";
    document.getElementById("qcRecResin").textContent = "—";
    document.getElementById("qcRecHpp").textContent = "—";
  }

  document.getElementById("simFinTitle").textContent = `4. Financial Projection — ${lineName} (${thick} µm × ${width} mm × ${fmtNum(length)} m)`;
  document.getElementById("simFinBody").innerHTML = [
    ["All-In Cost", hppAllIn, "Base Cost", ""],
    ["Selling Price (Excl. VAT)", sellExcl, `${fmtPct(margin)} Margin`, ""],
    ["Selling Price (Incl. VAT)", sellIncl, `${fmtPct(ppn)} VAT`, ""],
    ["Estimated Net Profit", profitKg, "Net Profit", "text-success"]
  ].map(([label, perKg, tag, cls]) => `<tr><td><strong>${label}</strong></td><td class="num ${cls}"><strong>${fmtRp(perKg)}</strong></td><td class="num ${cls}">${fmtRp(perKg * netRoll)}</td><td class="num ${cls}">${fmtRp(perKg * lineObj.activeOut)}</td><td class="num ${cls}">${fmtRp(perKg * lineObj.activeOut * 22)}</td><td class="num ${cls}"><strong>${fmtRp(perKg * lineObj.activeOut * 572)}</strong></td><td><span class="pill pill-burgundy">${tag}</span></td></tr>`).join("");
}

function renderFormulasiPage(layerKey) {
  const is3L = layerKey === "3L";
  const formObj = is3L ? state.form3L : state.form5L;
  const container = document.getElementById(is3L ? "formulasi3LContainer" : "formulasi5LContainer");
  if (!container) return;

  const isId = currentLang === "id";
  const activeEl = document.activeElement;
  const activeKey = activeEl?.dataset?.mat || activeEl?.dataset?.share || activeEl?.dataset?.prop || (activeEl?.id === `newProdName_${layerKey}` ? "draft" : null);
  const activeLayerAttr = activeEl?.dataset?.f;

  const recipeOptions = getRecipesForLayer(layerKey);
  if (!recipeOptions.includes(formObj.recipe)) formObj.recipe = recipeOptions[0] || "1. Standard Hand (15-20 µm)";

  const f = calcFormulation(layerKey, formObj);
  const isEditing = !!state.modifyUnlocked[layerKey];
  const activeMatrix = getCompositionMatrix(layerKey, formObj, formObj.recipe);

  const layerNames = is3L
    ? (isId
        ? ["Ekstruder A — Layer A (Cling / Luar)", "Ekstruder B — Layer B (Core Utama)", "Ekstruder C — Layer C (Skin / Slip)"]
        : ["Extruder A — Layer A (Cling / Outer)", "Extruder B — Layer B (Core Main)", "Extruder C — Layer C (Skin / Slip)"])
    : (isId
        ? ["Ekstruder A — Layer A (Cling Sub-Skin 2x)", "Ekstruder B — Layer B (Core Utama)", "Ekstruder C — Layer C (Outer Skin 2x)"]
        : ["Extruder A — Layer A (Cling Sub-Skin 2x)", "Extruder B — Layer B (Core Main)", "Extruder C — Layer C (Outer Skin 2x)"]);

  const qcRows = [
    ["Optimum Stretch", f.qc.optStretch, "%", "150 %", f.qc.optStretch >= 150 ? "PASS" : "LOW", `${isId ? "Densitas" : "Density"}: ${fmtNum(f.density, 3)} g/cm³`],
    ["Elongation at Break", f.qc.elongation, "%", "> 180 %", f.qc.elongation >= 180 ? "PASS" : "LOW", `${isId ? "Netto Roll" : "Net Roll"}: ${fmtNum(f.netRoll, 2)} kg`],
    ["Force at Break (Tensile)", f.qc.tensile, "N", "> 120 N", f.qc.tensile >= 120 ? "PASS" : "LOW", `${isId ? "Gross Roll" : "Gross Roll"}: ${fmtNum(formObj.grossRoll, 2)} kg`],
    ["Dart Impact", f.qc.dart, "N", "> 12 N", f.qc.dart >= 12 ? "PASS" : "LOW", `Grammage: ${fmtNum(f.gsm, 2)} g/m²`],
    ["Puncture Resistance", f.qc.puncture, "N", "> 14 N", f.qc.puncture >= 14 ? "PASS" : "LOW", `Core: ${fmtNum(formObj.coreWeight, 2)} kg`],
    ["Peel Cling", f.qc.peelCling, "N", "0.20–0.50 N", f.qc.peelCling >= 0.2 && f.qc.peelCling <= 0.5 ? "IDEAL" : "CHECK", `Die Width: ${fmtNum(formObj.dieWidth)} mm`]
  ];

  const sumA = RESIN_LIST.reduce((s, r) => s + (activeMatrix[r.key]?.[0] || 0), 0);
  const sumB = RESIN_LIST.reduce((s, r) => s + (activeMatrix[r.key]?.[1] || 0), 0);
  const sumC = RESIN_LIST.reduce((s, r) => s + (activeMatrix[r.key]?.[2] || 0), 0);
  const compOk = Math.abs(sumA - 1) < 0.001 && Math.abs(sumB - 1) < 0.001 && Math.abs(sumC - 1) < 0.001;

  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:20px;">
      <div class="card">
        <div class="card-header">
          <div>
            <h3>A. ${is3L ? "ABC (3-Layer)" : "CABAC (5-Layer)"} ${isId ? "Struktur & Pengaturan Produk" : "Structure & Product Setup"}</h3>
            <p class="muted">${isId ? "Pilih produk tersimpan atau buat produk baru lalu simpan ke Katalog Formulasi" : "Select a saved product or create a new one and save to Formula Catalog"}</p>
          </div>
          <span class="pill ${f.machineReady ? "pill-success" : "pill-danger"}">${isId ? "Status Mesin" : "Machine Status"}: ${f.machineReady ? "READY" : (isId ? "CEK BEBAN / SHARE" : "CHECK LOAD / SHARE")}</span>
        </div>

        <div class="create-product-bar">
          <input type="text" id="newProdName_${layerKey}" value="${state.newProductDraft[layerKey] || ""}" placeholder="${isId ? "Nama produk baru, mis. Stretch Film 15µm Export..." : "New product name, e.g. Stretch Film 15µm Export..."}" style="flex:1;min-width:220px;" />
          <button type="button" class="btn-primary" id="btnCreateSave_${layerKey}">+ ${isId ? "Buat & Simpan ke Katalog" : "Create & Save to Catalog"}</button>
          <button type="button" class="btn-ghost" id="btnSaveCurrent_${layerKey}">${isId ? "Simpan Produk Aktif" : "Save Active Product"}</button>
        </div>

        <div class="form-grid cols-4 mb-16">
          <div class="field span-2">
            <label>${isId ? "Pilih Produk / Tipe Blend" : "Select Product / Blend Type"}</label>
            <select data-f="${layerKey}" data-prop="recipe">
              ${recipeOptions.map((r) => `<option value="${r}" ${r === formObj.recipe ? "selected" : ""}>${r}</option>`).join("")}
            </select>
          </div>
          <div class="field"><label>${isId ? "Target Output (kg/jam)" : "Target Output (kg/hr)"}</label><input type="number" data-f="${layerKey}" data-prop="output" value="${formObj.output}" min="50" max="450" step="5" /></div>
          <div class="field"><label>${isId ? "Ketebalan Film (µm)" : "Film Thickness (µm)"}</label><input type="number" data-f="${layerKey}" data-prop="thickness" value="${formObj.thickness}" min="8" max="50" step="1" /></div>
          <div class="field"><label>Die Width (mm)</label><input type="number" data-f="${layerKey}" data-prop="dieWidth" value="${formObj.dieWidth}" step="50" /></div>
          <div class="field"><label>${isId ? "Lebar Roll (mm)" : "Roll Width (mm)"}</label><input type="number" data-f="${layerKey}" data-prop="rollWidth" value="${formObj.rollWidth}" step="10" /></div>
          <div class="field"><label>${isId ? "Total Batch (kg)" : "Total Batch (kg)"}</label><input type="number" data-f="${layerKey}" data-prop="batchKg" value="${formObj.batchKg}" step="50" /></div>
          <div class="field"><label>${isId ? "Berat Gross / Core (kg)" : "Gross / Core Weight (kg)"}</label><div style="display:flex;gap:6px;"><input type="number" style="width:50%" data-f="${layerKey}" data-prop="grossRoll" value="${formObj.grossRoll}" step="0.1" /><input type="number" style="width:50%" data-f="${layerKey}" data-prop="coreWeight" value="${formObj.coreWeight}" step="0.05" /></div></div>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>${isId ? "Ekstruder & Posisi Layer" : "Extruder & Layer Position"}</th>
                <th class="num">Ø Screw</th>
                <th class="num">${isId ? "Porsi Layer (%)" : "Layer Share (%)"}</th>
                <th class="num">${isId ? "Tebal (µm)" : "Thickness (µm)"}</th>
                <th class="num">Output (kg/h)</th>
                <th class="num">Max Safe</th>
                <th>${isId ? "Beban" : "Load"}</th>
                <th class="num">${isId ? "Kecepatan Line" : "Line Speed"}</th>
              </tr>
            </thead>
            <tbody>
              ${f.layers.map((l, idx) => `
                <tr>
                  <td><strong>${layerNames[idx]}</strong></td>
                  <td class="num">${l.screw}</td>
                  <td class="num"><input type="number" class="input-table" data-f="${layerKey}" data-share="${idx}" value="${(l.share * 100).toFixed(1)}" step="0.5" /></td>
                  <td class="num">${fmtNum(l.thick, 2)}</td>
                  <td class="num">${fmtNum(l.out, 1)}</td>
                  <td class="num">${fmtNum(l.maxSafe)}</td>
                  <td><span class="pill ${l.status === "SAFE" ? "pill-success" : "pill-danger"}">${l.status}</span></td>
                  ${idx === 0 ? `<td class="num" rowspan="3" style="vertical-align:middle;background:var(--burgundy-50);font-weight:800;color:var(--burgundy-900);">${fmtNum(f.lineSpeed, 1)} m/min</td>` : ""}
                </tr>
              `).join("")}
            </tbody>
            <tfoot>
              <tr>
                <td>TOTAL ${is3L ? "ABC" : "CABAC"}</td>
                <td class="num">—</td>
                <td class="num">${fmtPct(f.shareTotal)}</td>
                <td class="num">${fmtNum(formObj.thickness, 1)} µm</td>
                <td class="num">${fmtNum(formObj.output, 1)}</td>
                <td class="num">350</td>
                <td colspan="2">${f.machineReady ? "READY" : (isId ? "CEK BEBAN" : "CHECK LOAD")}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3>B. ${isId ? "Komposisi Resin & Aditif" : "Resin & Additive Composition"} (${is3L ? "3-Layer ABC" : "5-Layer CABAC"}) — ${formObj.recipe}</h3>
            <p class="muted">${isEditing
              ? (isId ? "Mode Ubah AKTIF: edit % Layer A/B/C, lalu klik Simpan ke Katalog." : "Modify mode ACTIVE: edit Layer A/B/C %, then click Save to Catalog.")
              : (isId ? "Terkunci: klik Ubah untuk mengedit Layer A %, Layer B %, Layer C %." : "Locked: click Modify to edit Layer A %, Layer B %, Layer C %.")}</p>
          </div>
          <div class="toolbar-actions">
            <span class="pill ${compOk ? "pill-success" : "pill-danger"}">${compOk ? (isId ? "KOMPOSISI VALID (100%)" : "VALID COMPOSITION (100%)") : (isId ? "CEK ≠ 100%" : "CHECK ≠ 100%")}</span>
            ${!isEditing
              ? `<button type="button" class="btn-ghost" id="btnModif_${layerKey}">✏️ ${isId ? "Ubah" : "Modify"}</button>`
              : `<button type="button" class="btn-primary" id="btnSaveModif_${layerKey}">💾 ${isId ? "Simpan ke Katalog" : "Save to Catalog"}</button><button type="button" class="btn-ghost" id="btnCancelModif_${layerKey}">${isId ? "Batal" : "Cancel"}</button>`
            }
          </div>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>${isId ? "Jenis Resin / Aditif" : "Resin / Additive Type"}</th>
                <th class="num">Layer A %</th>
                <th class="num">Layer B %</th>
                <th class="num">Layer C %</th>
                <th class="num">${isId ? "Batch Tertimbang" : "Weighted Batch"}</th>
                <th class="num">${isId ? "Kebutuhan (kg)" : "Requirement (kg)"}</th>
              </tr>
            </thead>
            <tbody>
              ${f.items.map((it) => `
                <tr>
                  <td><strong>${it.name}</strong></td>
                  <td class="num"><input type="number" class="input-table ${isEditing ? "" : "locked-cell"}" ${isEditing ? "" : "disabled"} data-f="${layerKey}" data-mat="${it.key}:0" value="${(it.a * 100).toFixed(1)}" step="0.5" /></td>
                  <td class="num"><input type="number" class="input-table ${isEditing ? "" : "locked-cell"}" ${isEditing ? "" : "disabled"} data-f="${layerKey}" data-mat="${it.key}:1" value="${(it.b * 100).toFixed(1)}" step="0.5" /></td>
                  <td class="num"><input type="number" class="input-table ${isEditing ? "" : "locked-cell"}" ${isEditing ? "" : "disabled"} data-f="${layerKey}" data-mat="${it.key}:2" value="${(it.c * 100).toFixed(1)}" step="0.5" /></td>
                  <td class="num"><strong>${fmtPct(it.weighted)}</strong></td>
                  <td class="num">${fmtNum(it.batchKg, 1)}</td>
                </tr>
              `).join("")}
            </tbody>
            <tfoot>
              <tr>
                <td>TOTAL ${isId ? "KOMPOSISI" : "COMPOSITION"}</td>
                <td class="num">${fmtPct(sumA)}</td>
                <td class="num">${fmtPct(sumB)}</td>
                <td class="num">${fmtPct(sumC)}</td>
                <td class="num">${fmtPct(f.items.reduce((s, i) => s + i.weighted, 0))}</td>
                <td class="num">${fmtNum(formObj.batchKg, 1)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div><h3>C. ${isId ? "Prediksi QC, Klasifikasi & Densitas Blend" : "QC Prediction, Classification & Blend Density"}</h3></div>
          <span class="pill pill-burgundy">${isId ? "Densitas" : "Density"}: ${fmtNum(f.density, 3)} g/cm³</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>${isId ? "Parameter Uji QC" : "QC Test Parameter"}</th>
                <th class="num">${isId ? "Estimasi" : "Estimate"}</th>
                <th>${isId ? "Satuan" : "Unit"}</th>
                <th>${isId ? "Acuan CoA" : "CoA Reference"}</th>
                <th>Status</th>
                <th>${isId ? "Info Roll" : "Roll Info"}</th>
              </tr>
            </thead>
            <tbody>
              ${qcRows.map(([n, v, u, ref, st, extra]) => `
                <tr>
                  <td><strong>${n}</strong></td>
                  <td class="num"><strong>${v}</strong></td>
                  <td>${u}</td>
                  <td>${ref}</td>
                  <td><span class="pill ${st === "PASS" || st === "IDEAL" ? "pill-success" : "pill-warning"}">${st}</span></td>
                  <td>${extra}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  if (activeLayerAttr === layerKey && activeKey) {
    const restore = activeKey === "draft"
      ? document.getElementById(`newProdName_${layerKey}`)
      : container.querySelector(`[data-mat="${activeKey}"], [data-share="${activeKey}"], [data-prop="${activeKey}"]`);
    if (restore && !restore.disabled) restore.focus();
  }

  const draftInput = document.getElementById(`newProdName_${layerKey}`);
  if (draftInput) draftInput.addEventListener("input", (e) => { state.newProductDraft[layerKey] = e.target.value; });

  document.getElementById(`btnCreateSave_${layerKey}`)?.addEventListener("click", () => {
    const val = (state.newProductDraft[layerKey] || "").trim();
    if (!val) { alert(isId ? "Masukkan nama produk baru terlebih dahulu." : "Please enter a new product name first."); return; }
    saveCurrentFormToCatalog(layerKey, val, "New Product");
    state.newProductDraft[layerKey] = "";
    refreshAllCalculatedViews();
    alert(isId ? `Produk "${val}" tersimpan ke Katalog Formulasi.` : `Product "${val}" saved to Formula Catalog.`);
  });

  document.getElementById(`btnSaveCurrent_${layerKey}`)?.addEventListener("click", () => {
    saveCurrentFormToCatalog(layerKey, formObj.recipe, "Saved");
    alert(isId ? `Formulasi "${formObj.recipe}" tersimpan ke Katalog Formulasi.` : `Formulation "${formObj.recipe}" saved to Formula Catalog.`);
  });

  document.getElementById(`btnModif_${layerKey}`)?.addEventListener("click", () => {
    formObj.custom = cloneMatrix(activeMatrix);
    state.modifyUnlocked[layerKey] = true;
    renderFormulasiPage(layerKey);
  });

  document.getElementById(`btnSaveModif_${layerKey}`)?.addEventListener("click", () => {
    saveCurrentFormToCatalog(layerKey, formObj.recipe, "Modified");
    alert(isId ? `Perubahan pada "${formObj.recipe}" tersimpan ke Katalog Formulasi.` : `Changes to "${formObj.recipe}" saved to Formula Catalog.`);
  });

  document.getElementById(`btnCancelModif_${layerKey}`)?.addEventListener("click", () => {
    state.modifyUnlocked[layerKey] = false;
    renderFormulasiPage(layerKey);
  });

  container.querySelectorAll("[data-prop]").forEach((el) => {
    el.addEventListener("change", () => {
      const prop = el.dataset.prop;
      formObj[prop] = prop === "recipe" ? el.value : parseFloat(el.value) || 0;
      if (prop === "recipe") {
        state.modifyUnlocked[layerKey] = false;
        formObj.custom = cloneMatrix(getCompositionMatrix(layerKey, formObj, formObj.recipe));
      }
      refreshAllCalculatedViews();
      scheduleSaveConfigToFirebase();
    });
  });

  container.querySelectorAll("[data-share]").forEach((el) => {
    el.addEventListener("change", () => {
      formObj.shares[parseInt(el.dataset.share, 10)] = (parseFloat(el.value) || 0) / 100;
      refreshAllCalculatedViews();
      scheduleSaveConfigToFirebase();
    });
  });

  container.querySelectorAll("[data-mat]").forEach((el) => {
    el.addEventListener("change", () => {
      const [key, idx] = el.dataset.mat.split(":");
      formObj.custom[key][parseInt(idx, 10)] = (parseFloat(el.value) || 0) / 100;
      const id = `${layerKey}|${formObj.recipe}`;
      const existing = state.catalog.find((c) => c.id === id);
      if (existing) {
        existing.matrix = cloneMatrix(formObj.custom);
      } else {
        state.catalog.push({
          id, name: formObj.recipe, layerKey,
          layerLabel: is3L ? "3 Layer (ABC)" : "5 Layer (CABAC)",
          source: "Draft Modify", shares: [...formObj.shares],
          matrix: cloneMatrix(formObj.custom), thickness: formObj.thickness,
          output: formObj.output, updatedAt: Date.now()
        });
      }
      renderFormulasiPage(layerKey);
      renderDatabaseQc();
      renderSimulasi();
    });
  });
}

function renderHppPage() {
  const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L;
  const calc = calcFohAndHpp(state.activeLayerKey, activeForm), f = calc.form;

  document.getElementById("hppSourceBadge").textContent = `Source: ${state.activeLayerKey === "3L" ? t("layer3L") : t("layer5L")} — ${f.recipe}`;
  document.getElementById("hppKpiResin").textContent = fmtRp(f.resinNet);
  document.getElementById("hppKpiResinPct").textContent = `${fmtPct(calc.hppAllIn > 0 ? f.resinNet / calc.hppAllIn : 0)} of All-In Cost`;
  document.getElementById("hppKpiFoh").textContent = fmtRp(calc.totalKg);
  document.getElementById("hppKpiFohSub").textContent = `${fmtRp(calc.totalHr)} / hour`;
  document.getElementById("hppKpiTotal").textContent = fmtRp(calc.hppAllIn);
  document.getElementById("hppKpiRoll").textContent = `Per Roll (${fmtNum(f.netRoll, 2)} kg): ${fmtRp(calc.hppAllIn * f.netRoll)}`;
  document.getElementById("hppKpiFinal").textContent = fmtRp(calc.sellIncl);
  document.getElementById("hppKpiExcl").textContent = `Excl. VAT: ${fmtRp(calc.sellExcl)} / kg`;

  document.getElementById("hppResinBody").innerHTML = f.items.map((it) => `<tr><td><strong>${it.name}</strong></td><td class="num"><input type="number" class="input-table wide" data-resin-key="${it.key}" value="${it.price}" step="100" /></td><td class="num">${fmtPct(it.a)}</td><td class="num">${fmtPct(it.b)}</td><td class="num">${fmtPct(it.c)}</td><td class="num"><strong>${fmtPct(it.weighted)}</strong></td><td class="num"><strong>${fmtRp(it.costPerKg)}</strong></td></tr>`).join("");
  document.getElementById("hppResinFoot").innerHTML = `<tr><td>TOTAL NET RAW MATERIAL</td><td class="num">${fmtRp(f.resinNet)}</td><td class="num">${fmtPct(f.sumA)}</td><td class="num">${fmtPct(f.sumB)}</td><td class="num">${fmtPct(f.sumC)}</td><td class="num">100,0%</td><td class="num">${fmtRp(f.resinNet)}</td></tr>`;
  document.getElementById("hppFohBody").innerHTML = calc.rows.map((r) => `<tr><td><strong>${r.name}</strong></td><td class="num">${r.editKey ? `<input type="number" class="input-table" data-hpp-key="${r.editKey}" value="${r.param}" />` : fmtNum(r.param)}</td><td>${r.unit}</td><td class="num">${r.editMoneyKey ? `<input type="number" class="input-table wide" data-hpp-key="${r.editMoneyKey}" value="${r.mo}" step="500000" />` : fmtRp(r.mo)}</td><td class="num">${fmtRp(r.hr)}</td><td class="num"><strong>${fmtRp(r.kg)}</strong></td><td class="wrap-col">${r.note}</td></tr>`).join("");
  document.getElementById("hppFohFoot").innerHTML = `<tr><td>TOTAL CONVERSION &amp; FOH</td><td class="num">—</td><td>—</td><td class="num">${fmtRp(calc.totalMo)}</td><td class="num">${fmtRp(calc.totalHr)}</td><td class="num">${fmtRp(calc.totalKg)}</td><td>Total per kg active output</td></tr>`;

  const recapRows = [
    ["1. Net Raw Material Cost", f.resinNet, calc.hppAllIn > 0 ? f.resinNet / calc.hppAllIn : 0, "Active resin blend cost", ""],
    ["2. Waste / Scrap Cost", calc.wasteKg, calc.hppAllIn > 0 ? calc.wasteKg / calc.hppAllIn : 0, `Waste ${fmtPct(state.hpp.wastePct)}`, ""],
    ["3. Conversion & FOH Cost", calc.totalKg, calc.hppAllIn > 0 ? calc.totalKg / calc.hppAllIn : 0, "Power, labor, maint & depreciation", ""],
    ["TOTAL ALL-IN COST", calc.hppAllIn, 1, "Production cost", "row-total"],
    ["REC. SELLING PRICE (EXCL. VAT)", calc.sellExcl, null, `Margin ${fmtPct(state.hpp.targetMargin)}`, "row-accent"],
    ["FINAL SELLING PRICE (+11% VAT)", calc.sellIncl, null, "Includes 11% VAT", "row-dark"]
  ];
  document.getElementById("hppRecapBody").innerHTML = recapRows.map(([lbl, kg, pct, note, style]) => {
    const bg = style === "row-total" ? "background:var(--burgundy-100);font-weight:800" : style === "row-accent" ? "background:var(--burgundy-50);font-weight:800" : style === "row-dark" ? "background:var(--burgundy-900);color:#fff;font-weight:800" : "";
    const tdStyle = style === "row-dark" ? "color:#fff;" : "";
    return `<tr style="${bg}"><td style="${tdStyle}"><strong>${lbl}</strong></td><td class="num" style="${tdStyle}"><strong>${fmtRp(kg)}</strong></td><td class="num" style="${tdStyle}"><strong>${fmtRp(kg * f.netRoll)}</strong></td><td class="num" style="${tdStyle}">${pct !== null ? fmtPct(pct) : "—"}</td><td style="${tdStyle}">${note}</td></tr>`;
  }).join("");

  document.querySelectorAll("[data-resin-key]").forEach((el) => el.addEventListener("change", () => { const target = RESIN_LIST.find((r) => r.key === el.dataset.resinKey); if (target) target.price = parseFloat(el.value) || 0; refreshAllCalculatedViews(); scheduleSaveConfigToFirebase(); }));
  document.querySelectorAll("[data-hpp-key]").forEach((el) => el.addEventListener("change", () => { state.hpp[el.dataset.hppKey] = parseFloat(el.value) || 0; refreshAllCalculatedViews(); scheduleSaveConfigToFirebase(); }));
}

function renderDatabaseQc() {
  const layerFilter = document.getElementById("dbLayerFilter").value, q = document.getElementById("dbSearch").value.toLowerCase();
  const isId = currentLang === "id";
  const rows = getAllCatalogCalculations().filter((d) => (layerFilter === "ALL" || d.layerLabel === layerFilter) && (!q || d.name.toLowerCase().includes(q) || d.layerLabel.toLowerCase().includes(q) || d.source.toLowerCase().includes(q)));
  document.getElementById("catalogSubtitle").textContent = `${rows.length} saved formulas (3L ABC & 5L CABAC) — synced with Formulation 3L & 5L`;
  document.getElementById("dbRecipeBody").innerHTML = rows.map((d) => `
    <tr>
      <td><strong>${d.name}</strong></td>
      <td><span class="pill ${d.layerKey === "3L" ? "pill-burgundy" : "pill-info"}">${d.layerLabel}</span></td>
      <td><span class="pill pill-burgundy">${d.source}</span></td>
      <td class="num">${fmtPct(d.calc.wMap.c4)}</td><td class="num">${fmtPct(d.calc.wMap.c6)}</td><td class="num">${fmtPct(d.calc.wMap.mlldpe)}</td>
      <td class="num">${fmtPct(d.calc.wMap.cling)}</td><td class="num">${fmtPct(d.calc.wMap.filler)}</td><td class="num">${fmtNum(d.calc.density, 3)}</td>
      <td class="num">${d.calc.qc.optStretch}%</td><td class="num">${d.calc.qc.elongation}%</td><td class="num">${d.calc.qc.tensile} N</td>
      <td class="num">${d.calc.qc.dart} N</td><td class="num">${d.calc.qc.puncture} N</td><td class="num">${d.calc.qc.peelCling} N</td>
      <td>
        <div style="display:flex;gap:6px;">
          <button type="button" class="btn-ghost btn-sm" data-load-catalog="${d.id}">${isId ? "Muat" : "Load"}</button>
          <button type="button" class="btn-ghost btn-sm" data-delete-catalog="${d.id}">${isId ? "Hapus" : "Delete"}</button>
        </div>
      </td>
    </tr>
  `).join("");
  document.querySelectorAll("[data-load-catalog]").forEach((btn) => btn.addEventListener("click", () => {
    const item = state.catalog.find((c) => c.id === btn.dataset.loadCatalog);
    if (!item) return;
    const formObj = item.layerKey === "3L" ? state.form3L : state.form5L;
    formObj.recipe = item.name; formObj.shares = [...item.shares]; formObj.custom = cloneMatrix(item.matrix);
    state.modifyUnlocked[item.layerKey] = false;
    refreshAllCalculatedViews();
    openPageDirectly(item.layerKey === "3L" ? "page-formulasi-3l" : "page-formulasi-5l");
  }));
  document.querySelectorAll("[data-delete-catalog]").forEach((btn) => btn.addEventListener("click", async () => {
    const id = btn.dataset.deleteCatalog;
    const item = state.catalog.find((c) => c.id === id);
    if (!item) return;
    const msg = isId ? `Hapus formulasi "${item.name}" (${item.layerLabel}) dari katalog?` : `Delete formula "${item.name}" (${item.layerLabel}) from catalog?`;
    if (!confirm(msg)) return;
    state.catalog = state.catalog.filter((c) => c.id !== id);
    await deleteCatalogEntryFromFirebase(id);
    refreshAllCalculatedViews();
  }));
}

function renderDailyReport() {
  const shiftFilter = document.getElementById("drShiftFilter").value, group = state.drColumnGroup;
  let grossTodate = 0, nettTodate = 0;
  const enriched = state.dailyReports.map((r) => {
    const totGross = r.gross * r.qty, totNett = (r.gross - r.core) * r.qty;
    grossTodate += totGross; nettTodate += totNett;
    const wastePct = totNett > 0 ? r.waste / totNett : 0, targetKg = 2000 * (r.runtime / 480);
    const totalDt = (r.maintDt || 0) + (r.ordDt || 0) + (r.mpDt || 0) + (r.extDt || 0), totalLt = (r.procLt || 0) + (r.coLt || 0);
    return { ...r, totGross, grossTodate, totNett, nettTodate, wastePct, targetDay: 2000, targetKg, availPct: r.runtime / 480, totalDt, totalLt, ltPct: totalLt / 480, dtPct: totalDt / 480, speed: r.runtime > 0 ? totNett / (r.runtime / 60) : 0, eff: targetKg > 0 ? totNett / targetKg : 0, kwh: totNett * r.coeff };
  }).filter((r) => shiftFilter === "ALL" || String(r.shift) === shiftFilter);

  const head = document.getElementById("drHead"), body = document.getElementById("drBody");
  if (group === "all") {
    head.innerHTML = `<tr><th>Date</th><th>Line</th><th>Shift</th><th>Coordinator</th><th>SPK</th><th>Product</th><th class="num">Qty Rolls</th><th class="num">Total Nett (kg)</th><th class="num">Waste (%)</th><th class="num">Runtime</th><th class="num">Eff (%)</th><th class="num">Power (kWh)</th><th>Main Problems</th></tr>`;
    body.innerHTML = enriched.map((r) => `<tr><td>${r.date}</td><td>${r.line}</td><td>Shift ${r.shift}</td><td>${r.coord}</td><td><strong>${r.spk}</strong></td><td>${r.product}</td><td class="num">${fmtNum(r.qty)}</td><td class="num"><strong>${fmtNum(r.totNett, 1)}</strong></td><td class="num">${fmtPct(r.wastePct, 2)}</td><td class="num">${r.runtime} min</td><td class="num"><span class="pill ${r.eff >= 0.9 ? "pill-success" : r.eff >= 0.75 ? "pill-warning" : "pill-danger"}">${fmtPct(r.eff)}</span></td><td class="num">${fmtNum(r.kwh, 1)}</td><td class="wrap-col">${r.problem}</td></tr>`).join("");
  } else if (group === "weight") {
    head.innerHTML = `<tr><th>Date</th><th>SPK</th><th>Product</th><th class="num">Gross/Roll</th><th class="num">Core/Roll</th><th class="num">Qty</th><th class="num">Gross (kg)</th><th class="num">Gross Todate</th><th class="num">Nett (kg)</th><th class="num">Nett Todate</th><th class="num">Waste (kg)</th><th class="num">Waste (%)</th></tr>`;
    body.innerHTML = enriched.map((r) => `<tr><td>${r.date}</td><td><strong>${r.spk}</strong></td><td>${r.product}</td><td class="num">${fmtNum(r.gross, 2)}</td><td class="num">${fmtNum(r.core, 2)}</td><td class="num">${fmtNum(r.qty)}</td><td class="num">${fmtNum(r.totGross, 1)}</td><td class="num">${fmtNum(r.grossTodate, 1)}</td><td class="num"><strong>${fmtNum(r.totNett, 1)}</strong></td><td class="num">${fmtNum(r.nettTodate, 1)}</td><td class="num">${fmtNum(r.waste, 1)}</td><td class="num">${fmtPct(r.wastePct, 2)}</td></tr>`).join("");
  } else if (group === "target") {
    head.innerHTML = `<tr><th>Date</th><th>Shift</th><th>Operator / Helper</th><th>SPK</th><th>Product</th><th class="num">Runtime</th><th class="num">Target/Shift</th><th class="num">Prop. Target</th><th class="num">Avail (%)</th><th class="num">Actual Nett</th></tr>`;
    body.innerHTML = enriched.map((r) => `<tr><td>${r.date}</td><td>S${r.shift}</td><td>${r.op} / ${r.helper}</td><td><strong>${r.spk}</strong></td><td>${r.product}</td><td class="num">${r.runtime}</td><td class="num">${fmtNum(r.targetDay)}</td><td class="num">${fmtNum(r.targetKg, 1)}</td><td class="num">${fmtPct(r.availPct)}</td><td class="num"><strong>${fmtNum(r.totNett, 1)}</strong></td></tr>`).join("");
  } else if (group === "dt") {
    head.innerHTML = `<tr><th>Date</th><th>Shift</th><th>Coordinator</th><th>SPK</th><th class="num">Proc LT</th><th class="num">CO LT</th><th class="num">LT (%)</th><th class="num">Maint DT</th><th class="num">Ord DT</th><th class="num">MP DT</th><th class="num">Ext DT</th><th class="num">Total DT</th><th class="num">DT (%)</th></tr>`;
    body.innerHTML = enriched.map((r) => `<tr><td>${r.date}</td><td>S${r.shift}</td><td>${r.coord}</td><td><strong>${r.spk}</strong></td><td class="num">${r.procLt}</td><td class="num">${r.coLt}</td><td class="num">${fmtPct(r.ltPct)}</td><td class="num">${r.maintDt}</td><td class="num">${r.ordDt}</td><td class="num">${r.mpDt}</td><td class="num">${r.extDt}</td><td class="num"><strong>${r.totalDt}</strong></td><td class="num">${fmtPct(r.dtPct)}</td></tr>`).join("");
  } else {
    head.innerHTML = `<tr><th>Date</th><th>SPK</th><th>Product</th><th class="num">Speed (kg/h)</th><th class="num">Eff (%)</th><th class="num">Coeff</th><th class="num">Power (kWh)</th><th>Main Problems</th></tr>`;
    body.innerHTML = enriched.map((r) => `<tr><td>${r.date}</td><td><strong>${r.spk}</strong></td><td>${r.product}</td><td class="num">${fmtNum(r.speed, 1)}</td><td class="num"><strong>${fmtPct(r.eff)}</strong></td><td class="num">${fmtNum(r.coeff, 2)}</td><td class="num">${fmtNum(r.kwh, 1)}</td><td class="wrap-col">${r.problem}</td></tr>`).join("");
  }
}

function renderKapasitasPage() {
  const pln = state.hpp.plnRate;
  document.getElementById("capLineBody").innerHTML = LINES_DB.map((l) => {
    const isAct = l.status === "ACTIVE";
    return `<tr><td><strong>${l.name}</strong></td><td><span class="pill ${isAct ? "pill-success" : "pill-info"}">${l.status}</span></td><td>${l.model}</td><td>${l.layer}</td><td class="num">${fmtNum(l.width)}</td><td class="num">${fmtNum(l.maxCap)}</td><td class="num"><strong>${fmtNum(l.activeOut)}</strong></td><td class="num">${fmtNum(l.kw)}</td><td class="num">${fmtNum(l.hours)}</td><td class="num">${fmtNum(isAct ? l.activeOut * 22 : 0)}</td><td class="num"><strong>${fmtNum(isAct ? l.activeOut * l.hours : 0)}</strong></td></tr>`;
  }).join("");
  document.getElementById("capExpansionBody").innerHTML = [
    ["Current (Line 1)", 1, 250, 5.5, 143.0, 145.9, 145, 0.099, "Initial active condition"],
    ["Expansion Phase 1 (L1+L2)", 2, 590, 13.0, 337.5, 344.0, 290, 0.197, "Dedicated L1 & L2"],
    ["Expansion Phase 2 (L1–L3)", 3, 930, 20.5, 532.0, 541.4, 435, 0.296, "Full 3 shifts"],
    ["Full Expansion (L1–L4)", 4, 1360, 29.9, 777.9, 790.4, 615, 0.418, "Verify 1.730 kVA transformer"]
  ].map((s) => `<tr><td><strong>${s[0]}</strong></td><td class="num">${s[1]}</td><td class="num">${fmtNum(s[2])}</td><td class="num">${fmtNum(s[3], 1)}</td><td class="num"><strong>${fmtNum(s[4], 1)}</strong></td><td class="num">${fmtNum(s[5], 1)}</td><td class="num">${fmtNum(s[6])} kW</td><td class="num"><span class="pill pill-burgundy">${fmtPct(s[7])}</span></td><td class="wrap-col">${s[8]}</td></tr>`).join("");
  document.getElementById("capFohBody").innerHTML = LINES_DB.map((l) => {
    const elecHr = l.kw * pln, totalFohMo = elecHr * l.hours + l.operators * 4800000 + l.indirect + l.maint + l.depr + l.overhead;
    return `<tr><td><strong>${l.name}</strong></td><td class="num">${fmtPct(l.waste)}</td><td class="num">${l.operators}</td><td class="num">${fmtRp(l.indirect)}</td><td class="num">${fmtRp(l.maint)}</td><td class="num">${fmtRp(l.depr)}</td><td class="num">${fmtRp(l.overhead)}</td><td class="num">${fmtRp(l.pack)}</td><td class="num">${fmtRp(elecHr)}</td><td class="num">${fmtRp(totalFohMo)}</td><td class="num"><strong>${fmtRp((totalFohMo / l.hours) / l.activeOut)}</strong></td></tr>`;
  }).join("");
  document.getElementById("capMachineSpecs").innerHTML = [
    ["General", "Machine Model", "XHD-65/90/65-1850", "Max 350 kg/hr"],
    ["General", "Effective Width", "1.500 mm (3 × 500 mm)", "Die Width 1.850 mm"],
    ["Extruder A", "Screw / L:D", "Ø 65 mm / 30:1", "Max 78 kg/hr"],
    ["Extruder B", "Screw / L:D", "Ø 90 mm / 30:1", "Max 194 kg/hr"],
    ["Extruder C", "Screw / L:D", "Ø 65 mm / 30:1", "Max 78 kg/hr"],
    ["Utilities", "PLN Transformer", "1.730 kVA (20 kV)", "Chiller 3×10 HP"]
  ].map(([cat, title, val, note]) => `<div class="spec-card"><div class="spec-cat">${cat}</div><h4>${title}</h4><div class="spec-val">${val}</div><div class="spec-note">${note}</div></div>`).join("");
}

function refreshAllCalculatedViews() {
  initSimulasiDropdown();
  renderSidebarDailyCapacity();
  renderPreRunSimulationTable();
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
  ["simLine", "simLayer", "simRecipe", "simThickness", "simWidth", "simLength", "simCore", "simMargin", "simPpn", "simProductName", "qcTargetElong", "qcTargetTensile", "qcTargetDart", "qcTargetPuncture", "qcTargetCling"].forEach((id) => {
    document.getElementById(id).addEventListener("input", renderSimulasi);
    document.getElementById(id).addEventListener("change", renderSimulasi);
  });

  document.getElementById("hppHoursMonth").addEventListener("change", (e) => { state.hpp.hoursMonth = parseFloat(e.target.value) || 572; refreshAllCalculatedViews(); scheduleSaveConfigToFirebase(); });
  document.getElementById("hppWastePct").addEventListener("change", (e) => { state.hpp.wastePct = (parseFloat(e.target.value) || 0) / 100; refreshAllCalculatedViews(); scheduleSaveConfigToFirebase(); });
  document.getElementById("hppPlnRate").addEventListener("change", (e) => { state.hpp.plnRate = parseFloat(e.target.value) || 1115; refreshAllCalculatedViews(); scheduleSaveConfigToFirebase(); });
  document.getElementById("hppTargetMargin").addEventListener("change", (e) => { state.hpp.targetMargin = (parseFloat(e.target.value) || 15) / 100; refreshAllCalculatedViews(); scheduleSaveConfigToFirebase(); });

  document.getElementById("dbLayerFilter").addEventListener("change", renderDatabaseQc);
  document.getElementById("dbSearch").addEventListener("input", renderDatabaseQc);

  document.getElementById("drShiftFilter").addEventListener("change", renderDailyReport);
  document.querySelectorAll("#drColumnTabs .pill-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll("#drColumnTabs .pill-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      state.drColumnGroup = tab.dataset.group;
      renderDailyReport();
    });
  });

  const modal = document.getElementById("reportModal");
  document.getElementById("btnOpenAddReport").addEventListener("click", () => {
    const mrDate = document.getElementById("mrDate");
    if (mrDate && !mrDate.value) mrDate.value = getTodayIsoDate();
    modal.classList.add("open");
  });
  document.getElementById("closeReportModal").addEventListener("click", () => modal.classList.remove("open"));
  document.getElementById("cancelReportModal").addEventListener("click", () => modal.classList.remove("open"));

  document.getElementById("addReportForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const newReport = {
      date: document.getElementById("mrDate").value || getTodayIsoDate(),
      line: document.getElementById("mrLine").value,
      shift: parseInt(document.getElementById("mrShift").value, 10),
      coord: document.getElementById("mrCoord").value,
      op: document.getElementById("mrOp").value,
      helper: document.getElementById("mrHelper").value,
      spk: document.getElementById("mrSpk").value,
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
    saveDailyReportToFirebase(newReport);
    modal.classList.remove("open");
    document.getElementById("dashDateTo").value = newReport.date;
    refreshAllCalculatedViews();
  });
}

document.addEventListener("DOMContentLoaded", () => {
  setupEvents();
  startLiveClock();
  applyLanguage(currentLang);
  hideHomeSections();
  initFirebaseSync();
});
