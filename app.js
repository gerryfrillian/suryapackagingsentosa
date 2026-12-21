/* ============================================================================
   PT SURYA PACKAGING SENTOSA — PRODUCTION & HPP WEB SYSTEM
   Dilengkapi Password Lock untuk Menu Dashboard & HPP & Harga
============================================================================ */

/* ============================================================================
   PASSWORD LOCK CONFIGURATION
============================================================================ */
const ACCESS_PASSWORD = "Spsfilm123";
const PROTECTED_PAGES = ["page-dashboard", "page-hpp"];
const AUTH_SESSION_KEY = "sps_exec_unlocked";
let pendingTargetPage = null;

function isExecUnlocked() {
  return sessionStorage.getItem(AUTH_SESSION_KEY) === "1";
}

function setExecUnlocked(val) {
  if (val) {
    sessionStorage.setItem(AUTH_SESSION_KEY, "1");
  } else {
    sessionStorage.removeItem(AUTH_SESSION_KEY);
  }
  updateLockUI();
}

function updateLockUI() {
  const unlocked = isExecUnlocked();
  const lockDash = document.getElementById("lockIcon-dashboard");
  const lockHpp = document.getElementById("lockIcon-hpp");
  const btnLock = document.getElementById("btnLockApp");
  const hppFooter = document.getElementById("sidebarActiveHpp");

  if (lockDash) lockDash.classList.toggle("unlocked", unlocked);
  if (lockHpp) lockHpp.classList.toggle("unlocked", unlocked);
  if (btnLock) btnLock.style.display = unlocked ? "block" : "none";

  if (!unlocked && hppFooter) {
    hppFooter.textContent = "HPP: Terkunci 🔒";
  }
}

/* ============================================================================
   FIREBASE FIRESTORE CONFIGURATION & CONNECTION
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
if (typeof firebase !== "undefined") {
  if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }
  db = firebase.firestore();
}

const PAGE_META = {
  "page-dashboard": ["Master Executive Dashboard", "Monitoring Produksi, Efisiensi, OEE & Live HPP"],
  "page-simulasi": ["Kalkulator Simulasi What-If", "Simulasi Harga Jual, Target Uji QC & Proyeksi Finansial"],
  "page-formulasi-3l": ["Formulasi 3L (ABC)", "Pengaturan Struktur 3-Layer, Beban Screw, Komposisi & Prediksi QC"],
  "page-formulasi-5l": ["Formulasi 5L (CABAC)", "Pengaturan Struktur 5-Layer, Beban Screw, Komposisi & Prediksi QC"],
  "page-hpp": ["Kalkulator HPP & Harga Jual", "Harga Bahan Baku, Biaya Konversi/FOH & Rekomendasi Harga"],
  "page-database-qc": ["Database Simulasi QC & Harga", "Katalog 12 Resep Standar & Custom (3L ABC & 5L CABAC)"],
  "page-daily-report": ["Daily Production & Capacity Report", "Log Produksi Multi-Produk per Shift, Lost Time, DT & Listrik"],
  "page-kapasitas": ["Kapasitas & Spesifikasi Mesin", "Database Line L1–L4, Proyeksi Trafo 1.730 kVA & Spec XHD-65/90/65-1850"],
  "page-referensi": ["Referensi Teknis & Profil", "PT Surya Packaging Sentosa — Density, Suhu Extruder & SOP QC"]
};

const RECIPE_TYPES = [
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
  { key: "mlldpe", name: "mLLDPE (Metallocene) — Elastis & Puncture", price: 21500 },
  { key: "cling", name: "Cling Masterbatch / PIB — Perekat", price: 24500 },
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
  {
    name: "Line 1", status: "AKTIF", model: "XHD-65/90/65-1850", layer: "CBA / CABAC",
    width: 1500, maxCap: 350, activeOut: 250, kw: 145, hours: 572,
    waste: 0.02, operators: 12, indirect: 31000000, maint: 12500000, depr: 45000000, overhead: 8500000, pack: 4200
  },
  {
    name: "Line 2", status: "RENCANA", model: "XHD-65/90/65-1850 (Plan)", layer: "CBA / CABAC",
    width: 1500, maxCap: 350, activeOut: 340, kw: 145, hours: 572,
    waste: 0.018, operators: 12, indirect: 31000000, maint: 11000000, depr: 48000000, overhead: 8500000, pack: 4200
  },
  {
    name: "Line 3", status: "RENCANA", model: "CABAC 5-Layer (Plan)", layer: "CABAC (5-Layer)",
    width: 1500, maxCap: 350, activeOut: 340, kw: 145, hours: 572,
    waste: 0.015, operators: 9, indirect: 25000000, maint: 9500000, depr: 52000000, overhead: 7500000, pack: 4000
  },
  {
    name: "Line 4", status: "RENCANA", model: "CABAC 2000mm (Plan)", layer: "CABAC (5-Layer)",
    width: 2000, maxCap: 450, activeOut: 430, kw: 180, hours: 572,
    waste: 0.012, operators: 9, indirect: 28000000, maint: 14000000, depr: 65000000, overhead: 9500000, pack: 3900
  }
];

const PRODUCT_CATALOG = [
  "Hand Roll Stretch Film (17µm)",
  "Machine Roll Stretch Film (23µm)",
  "Down-Gauge Film (12µm)",
  "Super Pre-Stretch Film (20µm)",
  "Economy / Filler Film (18µm)",
  "Baby Roll Stretch Film (15µm)"
];

const state = {
  activeLayerKey: "3L",
  drColumnGroup: "all",
  form3L: {
    recipe: "1. Standard Hand (15-20 µm)",
    output: 250, dieWidth: 1500, batchKg: 1000, thickness: 17, rollWidth: 500, grossRoll: 2.5, coreWeight: 0.4,
    shares: [0.25, 0.50, 0.25], maxSafe: [78, 194, 78], screws: [65, 90, 65],
    custom: { c4: [0.55, 0.50, 0.60], c6: [0.25, 0.25, 0.25], mlldpe: [0.15, 0.20, 0.15], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.05, 0.00] }
  },
  form5L: {
    recipe: "5. Economy / Filler (17-25 µm)",
    output: 340, dieWidth: 1500, batchKg: 1000, thickness: 17, rollWidth: 500, grossRoll: 2.5, coreWeight: 0.4,
    shares: [0.223, 0.554, 0.223], maxSafe: [78, 194, 78], screws: [65, 90, 65],
    custom: { c4: [0.55, 0.50, 0.60], c6: [0.25, 0.25, 0.25], mlldpe: [0.15, 0.20, 0.15], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.05, 0.00] }
  },
  hpp: {
    hoursMonth: 572,
    wastePct: 0.02,
    plnRate: 1115,
    kwLoad: 145,
    opCount: 12,
    opSalary: 4800000,
    indirectCount: 5,
    indirectSalary: 6200000,
    maintMonth: 12500000,
    deprMonth: 45000000,
    overheadMonth: 8500000,
    packagingPerRoll: 4200,
    includePackaging: false,
    targetMargin: 0.35
  },
  dailyReports: [
    { date: "2026-12-15", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1215-01", product: "Hand Roll Stretch Film (17µm)", gross: 2.5, core: 0.5, qty: 620, waste: 32, runtime: 450, procLt: 15, coLt: 15, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.42, problem: "Startup & penyesuaian tension roll" },
    { date: "2026-12-15", line: "Line 1", shift: 2, coord: "HENDRI WIJAYA", op: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", spk: "SPK-1215-02", product: "Machine Roll Stretch Film (23µm)", gross: 16.2, core: 1.2, qty: 118, waste: 38, runtime: 465, procLt: 5, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Normal, ganti ukuran ke 23µm" },
    { date: "2026-12-15", line: "Line 1", shift: 3, coord: "RAYA KUSUMA", op: "EKO SUSANTO", helper: "WAHYU HIDAYAT", spk: "SPK-1215-03", product: "Hand Roll Stretch Film (17µm)", gross: 2.5, core: 0.5, qty: 650, waste: 30, runtime: 470, procLt: 10, coLt: 0, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.40, problem: "Operasi lancar" },
    { date: "2026-12-16", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1216-01", product: "Down-Gauge Film (12µm)", gross: 2.1, core: 0.5, qty: 690, waste: 48, runtime: 420, procLt: 20, coLt: 20, maintDt: 20, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.45, problem: "Cleaning die lip & ganti filter screen" },
    { date: "2026-12-16", line: "Line 1", shift: 2, coord: "HENDRI WIJAYA", op: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", spk: "SPK-1216-02", product: "Super Pre-Stretch Film (20µm)", gross: 15.8, core: 1.2, qty: 122, waste: 29, runtime: 460, procLt: 10, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.42, problem: "Operasi stabil" },
    { date: "2026-12-16", line: "Line 1", shift: 3, coord: "RAYA KUSUMA", op: "EKO SUSANTO", helper: "WAHYU HIDAYAT", spk: "SPK-1216-03", product: "Economy / Filler Film (18µm)", gross: 2.6, core: 0.5, qty: 610, waste: 52, runtime: 435, procLt: 25, coLt: 20, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.43, problem: "Edge trim sobek saat speed tinggi" },
    { date: "2026-12-17", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1217-01", product: "Hand Roll Stretch Film (17µm)", gross: 2.5, core: 0.5, qty: 660, waste: 30, runtime: 465, procLt: 5, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Operasi normal" },
    { date: "2026-12-17", line: "Line 1", shift: 2, coord: "HENDRI WIJAYA", op: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", spk: "SPK-1217-02", product: "Machine Roll Stretch Film (23µm)", gross: 16.2, core: 1.2, qty: 125, waste: 34, runtime: 460, procLt: 5, coLt: 0, maintDt: 15, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.40, problem: "Cek suhu chill roll sebentar" },
    { date: "2026-12-17", line: "Line 1", shift: 3, coord: "RAYA KUSUMA", op: "EKO SUSANTO", helper: "WAHYU HIDAYAT", spk: "SPK-1217-03", product: "Baby Roll Stretch Film (15µm)", gross: 1.2, core: 0.25, qty: 1180, waste: 40, runtime: 450, procLt: 15, coLt: 15, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.42, problem: "Ganti mandrel rewinder baby roll" },
    { date: "2026-12-18", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1218-01A", product: "Hand Roll Stretch Film (17µm)", gross: 2.5, core: 0.5, qty: 420, waste: 14, runtime: 180, procLt: 5, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.40, problem: "Batch 1: Hand Roll 17µm (180 mnt)" },
    { date: "2026-12-18", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1218-01B", product: "Down-Gauge Film (12µm)", gross: 2.1, core: 0.5, qty: 410, waste: 22, runtime: 160, procLt: 10, coLt: 15, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.43, problem: "Batch 2: Change order ke 12µm (160 mnt)" },
    { date: "2026-12-18", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1218-01C", product: "Baby Roll Stretch Film (15µm)", gross: 1.2, core: 0.25, qty: 510, waste: 16, runtime: 110, procLt: 0, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.42, problem: "Batch 3: Order kilat Baby Roll (110 mnt)" },
    { date: "2026-12-18", line: "Line 1", shift: 2, coord: "HENDRI WIJAYA", op: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", spk: "SPK-1218-02A", product: "Machine Roll Stretch Film (23µm)", gross: 16.2, core: 1.2, qty: 82, waste: 20, runtime: 280, procLt: 5, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Batch 1: Machine Roll 23µm (280 mnt)" },
    { date: "2026-12-18", line: "Line 1", shift: 2, coord: "HENDRI WIJAYA", op: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", spk: "SPK-1218-02B", product: "Super Pre-Stretch Film (20µm)", gross: 15.8, core: 1.2, qty: 56, waste: 15, runtime: 180, procLt: 0, coLt: 5, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Batch 2: Super Pre-Stretch (180 mnt)" },
    { date: "2026-12-18", line: "Line 1", shift: 3, coord: "RAYA KUSUMA", op: "EKO SUSANTO", helper: "WAHYU HIDAYAT", spk: "SPK-1218-03", product: "Economy / Filler Film (18µm)", gross: 2.6, core: 0.5, qty: 740, waste: 36, runtime: 455, procLt: 10, coLt: 10, maintDt: 5, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Full shift Economy Filler 18µm" }
  ]
};

/* ============================================================================
   FIRESTORE REAL-TIME SYNC HELPERS
============================================================================ */
function setSyncStatus(text) {
  const pillText = document.querySelector(".live-pill span:last-child");
  if (pillText) pillText.textContent = text;
}

function getResinPricesPayload() {
  const prices = {};
  RESIN_LIST.forEach((r) => { prices[r.key] = r.price; });
  return prices;
}

function applyResinPricesFromCloud(prices) {
  if (!prices) return;
  RESIN_LIST.forEach((r) => {
    if (typeof prices[r.key] === "number") r.price = prices[r.key];
  });
}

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

async function saveConfigToFirebase() {
  if (!db) return;
  try {
    setSyncStatus("Menyimpan...");
    await db.collection("config").doc("app_settings").set({
      activeLayerKey: state.activeLayerKey,
      resinPrices: getResinPricesPayload(),
      form3L: state.form3L,
      form5L: state.form5L,
      hpp: state.hpp,
      updatedAt: Date.now()
    }, { merge: true });
    setSyncStatus("Firestore Tersinkron");
  } catch (err) {
    console.error("Gagal menyimpan config ke Firestore:", err);
    setSyncStatus("Gagal Simpan Firestore");
  }
}

async function saveDailyReportToFirebase(newEntry) {
  if (!db) return;
  try {
    setSyncStatus("Menyimpan Log...");
    await db.collection("daily_reports").add({
      ...newEntry,
      createdAt: Date.now()
    });
    setSyncStatus("Firestore Tersinkron");
  } catch (err) {
    console.error("Gagal menyimpan Daily Report ke Firestore:", err);
    setSyncStatus("Gagal Simpan Log");
  }
}

async function initFirebaseSync() {
  if (!db) {
    setSyncStatus("Mode Lokal (SDK Tidak Aktif)");
    return;
  }

  try {
    setSyncStatus("Menghubungkan Firestore...");
    const configRef = db.collection("config").doc("app_settings");
    const reportsRef = db.collection("daily_reports");

    const configSnap = await configRef.get();
    if (!configSnap.exists) {
      await configRef.set({
        activeLayerKey: state.activeLayerKey,
        resinPrices: getResinPricesPayload(),
        form3L: state.form3L,
        form5L: state.form5L,
        hpp: state.hpp,
        updatedAt: Date.now()
      });
    }

    const reportsCheck = await reportsRef.limit(1).get();
    if (reportsCheck.empty) {
      const batch = db.batch();
      const baseTime = Date.now();
      state.dailyReports.forEach((row, idx) => {
        const docRef = reportsRef.doc();
        batch.set(docRef, { ...row, createdAt: baseTime + idx });
      });
      await batch.commit();
    }

    configRef.onSnapshot((doc) => {
      if (!doc.exists) return;
      const data = doc.data();
      if (data.activeLayerKey) state.activeLayerKey = data.activeLayerKey;
      if (data.resinPrices) applyResinPricesFromCloud(data.resinPrices);
      if (data.form3L) Object.assign(state.form3L, data.form3L);
      if (data.form5L) Object.assign(state.form5L, data.form5L);
      if (data.hpp) Object.assign(state.hpp, data.hpp);

      syncStaticInputsFromState();
      refreshAllCalculatedViews();
      setSyncStatus("Firestore Tersinkron");
    }, (err) => {
      console.error("Firestore config listener error:", err);
      setSyncStatus("Error Koneksi Firestore");
    });

    reportsRef.onSnapshot((snapshot) => {
      const rows = [];
      snapshot.forEach((doc) => {
        rows.push({ _id: doc.id, ...doc.data() });
      });
      rows.sort((a, b) => {
        if (a.date !== b.date) return (a.date || "").localeCompare(b.date || "");
        if ((a.shift || 0) !== (b.shift || 0)) return (a.shift || 0) - (b.shift || 0);
        return (a.createdAt || 0) - (b.createdAt || 0);
      });
      state.dailyReports = rows;
      refreshAllCalculatedViews();
      setSyncStatus("Firestore Tersinkron");
    }, (err) => {
      console.error("Firestore daily_reports listener error:", err);
      setSyncStatus("Error Koneksi Firestore");
    });
  } catch (err) {
    console.error("Gagal inisialisasi Firestore:", err);
    setSyncStatus("Mode Lokal (Cek Rules Firestore)");
  }
}

const fmtRp = (n) => "Rp " + Math.round(n || 0).toLocaleString("id-ID");
const fmtNum = (n, d = 0) => (n || 0).toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtPct = (n, d = 1) => fmtNum((n || 0) * 100, d) + "%";

/* ============================================================================
   CORE CALCULATION ENGINE
============================================================================ */
function getCompositionMatrix(formObj, recipeName) {
  if (recipeName === "0. RnD Custom") return formObj.custom;
  return RECIPE_PRESETS[recipeName] || RECIPE_PRESETS["1. Standard Hand (15-20 µm)"];
}

function calcFormulation(formObj, recipeOverride = null) {
  const recipe = recipeOverride || formObj.recipe;
  const matrix = getCompositionMatrix(formObj, recipe);
  const [sA, sB, sC] = formObj.shares;

  const items = RESIN_LIST.map((r) => {
    const [a, b, c] = matrix[r.key];
    const weighted = a * sA + b * sB + c * sC;
    const batchKg = weighted * formObj.batchKg;
    const costPerKg = weighted * r.price;
    return { ...r, a, b, c, weighted, batchKg, costPerKg };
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

  const sumA = items.reduce((s, i) => s + i.a, 0);
  const sumB = items.reduce((s, i) => s + i.b, 0);
  const sumC = items.reduce((s, i) => s + i.c, 0);
  const validComp = Math.abs(sumA - 1) < 0.001 && Math.abs(sumB - 1) < 0.001 && Math.abs(sumC - 1) < 0.001;

  const layers = [0, 1, 2].map((idx) => {
    const share = formObj.shares[idx];
    const out = formObj.output * share;
    const thick = formObj.thickness * share;
    const safe = out <= formObj.maxSafe[idx];
    return { screw: formObj.screws[idx], share, thick, out, maxSafe: formObj.maxSafe[idx], status: safe ? "AMAN" : "OVERLOAD" };
  });

  const shareTotal = sA + sB + sC;
  const machineReady = Math.abs(shareTotal - 1) < 0.001 && formObj.output <= 350 && layers.every((l) => l.status === "AMAN");

  return {
    recipe, items, wMap, resinNet, density, netRoll, gsm, lineSpeed, qc,
    sumA, sumB, sumC, validComp, layers, shareTotal, machineReady
  };
}

function calcFohAndHpp(activeFormObj) {
  const f = calcFormulation(activeFormObj);
  const h = state.hpp;
  const outAct = activeFormObj.output || 250;

  const elecHr = h.kwLoad * h.plnRate;
  const elecMo = elecHr * h.hoursMonth;
  const opMo = h.opCount * h.opSalary;
  const indMo = h.indirectCount * h.indirectSalary;
  const packKg = h.includePackaging ? h.packagingPerRoll / f.netRoll : 0;
  const packHr = packKg * outAct;
  const packMo = packHr * h.hoursMonth;

  const rows = [
    { name: "1. Listrik Mesin & Utilitas", param: h.kwLoad, unit: "kW", mo: elecMo, hr: elecHr, kg: elecHr / outAct, note: "Beban rata-rata × tarif PLN", editKey: "kwLoad" },
    { name: "2. Gaji Operator Langsung (3 Shift)", param: h.opCount, unit: "Orang", mo: opMo, hr: opMo / h.hoursMonth, kg: (opMo / h.hoursMonth) / outAct, note: "4 org/shift × 3 shift (lembur & BPJS)", editKey: "opCount" },
    { name: "3. Gaji Indirect", param: h.indirectCount, unit: "Orang", mo: indMo, hr: indMo / h.hoursMonth, kg: (indMo / h.hoursMonth) / outAct, note: "Kepala shift, QC, maintenance, admin", editKey: "indirectCount" },
    { name: "4. Sparepart, Oli & Maintenance", param: 1, unit: "Paket", mo: h.maintMonth, hr: h.maintMonth / h.hoursMonth, kg: (h.maintMonth / h.hoursMonth) / outAct, note: "Screen mesh, heater, oli & grease", editMoneyKey: "maintMonth" },
    { name: "5. Depresiasi Mesin & Gedung", param: 1, unit: "Paket", mo: h.deprMonth, hr: h.deprMonth / h.hoursMonth, kg: (h.deprMonth / h.hoursMonth) / outAct, note: "Penyusutan lini ekstrusi, chiller & bangunan", editMoneyKey: "deprMonth" },
    { name: "6. Overhead Pabrik (Forklift/K3/GA)", param: 1, unit: "Paket", mo: h.overheadMonth, hr: h.overheadMonth / h.hoursMonth, kg: (h.overheadMonth / h.hoursMonth) / outAct, note: "BBM forklift, air, K3 & umum", editMoneyKey: "overheadMonth" },
    { name: "7. Kemasan (Core + Duz/Roll)", param: h.packagingPerRoll, unit: "Rp/Roll", mo: packMo, hr: packHr, kg: packKg, note: "Biaya kemasan dibagi berat net plastik/roll", editKey: "packagingPerRoll" }
  ];

  const totalMo = rows.reduce((s, r) => s + r.mo, 0);
  const totalHr = rows.reduce((s, r) => s + r.hr, 0);
  const totalKg = rows.reduce((s, r) => s + r.kg, 0);

  const wasteKg = f.resinNet * (h.wastePct / (1 - h.wastePct));
  const hppAllIn = f.resinNet + wasteKg + totalKg;
  const sellExcl = hppAllIn / (1 - h.targetMargin);
  const sellIncl = sellExcl * 1.11;

  return { form: f, rows, totalMo, totalHr, totalKg, wasteKg, hppAllIn, sellExcl, sellIncl };
}

function getAllDatabaseRecipes() {
  const list = [];
  ["3 Layer (ABC)", "5 Layer (CABAC)"].forEach((layerLabel) => {
    const formObj = layerLabel === "3 Layer (ABC)" ? state.form3L : state.form5L;
    RECIPE_TYPES.forEach((recipe) => {
      const res = calcFormulation(formObj, recipe);
      list.push({ key: `${recipe}|${layerLabel}`, recipe, layer: layerLabel, ...res });
    });
  });
  return list;
}

/* ============================================================================
   PAGE 1: DASHBOARD RENDERER
============================================================================ */
let chartTargetActual = null;
let chartEfficiency = null;

function renderDashboard() {
  const from = document.getElementById("dashDateFrom").value;
  const to = document.getElementById("dashDateTo").value;
  const lineFilter = document.getElementById("dashLineFilter").value;

  const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L;
  const hppCalc = calcFohAndHpp(activeForm);
  const liveHpp = hppCalc.hppAllIn;
  const dashMargin = 0.15;
  const dashSellExcl = liveHpp / (1 - dashMargin);
  const dashProfitKg = dashSellExcl - liveHpp;

  document.getElementById("sidebarActiveLayer").textContent =
    state.activeLayerKey === "3L" ? "3 Layer (ABC)" : "5 Layer (CABAC)";
  document.getElementById("sidebarActiveHpp").textContent =
    isExecUnlocked() ? `HPP: ${fmtRp(liveHpp)} / kg` : "HPP: Terkunci 🔒";

  const allRows = state.dailyReports;
  const filtered = allRows.filter((r) => {
    const dateOk = (!from || r.date >= from) && (!to || r.date <= to);
    const lineOk = lineFilter === "ALL" || r.line === lineFilter;
    return dateOk && lineOk;
  });

  document.getElementById("dashFilterLabel").textContent =
    `${lineFilter === "ALL" ? "SEMUA LINE" : lineFilter} (${from} s/d ${to})`;

  let totQty = 0, totNett = 0, totTarget = 0, totRun = 0, totWaste = 0, totKwh = 0;
  let ltProc = 0, ltCo = 0, dtMaint = 0, dtOther = 0;
  let allLtProc = 0, allLtCo = 0, allDtMaint = 0, allDtOther = 0, allNett = 0;

  allRows.forEach((r) => {
    allNett += (r.gross - r.core) * r.qty;
    allLtProc += r.procLt;
    allLtCo += r.coLt;
    allDtMaint += r.maintDt;
    allDtOther += r.ordDt + r.mpDt + r.extDt;
  });

  const prodMap = Object.fromEntries(PRODUCT_CATALOG.map((p) => [p, { qty: 0, nett: 0, runtime: 0, target: 0, waste: 0 }]));
  const coordMap = { "BUDI SANTOSO": 0, "HENDRI WIJAYA": 0, "RAYA KUSUMA": 0 };
  const lineMap = { "Line 1": { nett: 0, target: 0 }, "Line 2": { nett: 0, target: 0 }, "Line 3": { nett: 0, target: 0 }, "Line 4": { nett: 0, target: 0 } };

  filtered.forEach((r) => {
    const nett = (r.gross - r.core) * r.qty;
    const target = 2000 * (r.runtime / 480);
    const kwh = nett * r.coeff;

    totQty += r.qty;
    totNett += nett;
    totTarget += target;
    totRun += r.runtime;
    totWaste += r.waste;
    totKwh += kwh;
    ltProc += r.procLt;
    ltCo += r.coLt;
    dtMaint += r.maintDt;
    dtOther += r.ordDt + r.mpDt + r.extDt;

    if (prodMap[r.product]) {
      prodMap[r.product].qty += r.qty;
      prodMap[r.product].nett += nett;
      prodMap[r.product].runtime += r.runtime;
      prodMap[r.product].target += target;
      prodMap[r.product].waste += r.waste;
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
  const quality = Math.max(0, 1 - wastePct);
  const oee = avail * eff * quality;
  const kwhPerTon = totNett > 0 ? totKwh / (totNett / 1000) : 0;
  const estValHpp = totNett * liveHpp;
  const estValSell = totNett * dashSellExcl;

  document.getElementById("dashOee").textContent = fmtPct(oee);
  document.getElementById("kpiNett").textContent = `${fmtNum(totNett / 1000, 2)} Ton`;
  document.getElementById("kpiNettSub").textContent = `Todate: ${fmtNum(allNett / 1000, 2)} Ton (${fmtNum(totQty)} Roll)`;
  document.getElementById("kpiEff").textContent = fmtPct(eff);
  document.getElementById("kpiEffSub").textContent = `Runtime: ${fmtNum(totRun)} mnt | DT: ${fmtNum(totalDt)} mnt`;
  document.getElementById("kpiWaste").textContent = fmtPct(wastePct, 2);
  document.getElementById("kpiWasteSub").textContent = `Waste: ${fmtNum(totWaste)} kg | ${fmtNum(kwhPerTon, 1)} kWh/T`;
  document.getElementById("kpiHpp").textContent = fmtRp(liveHpp);
  document.getElementById("kpiHppSub").textContent = `Resin Net: ${fmtRp(hppCalc.form.resinNet)}/kg`;
  document.getElementById("kpiValue").textContent = fmtRp(estValHpp);
  document.getElementById("kpiValueSub").textContent = `Est. Jual (15%): ${fmtRp(estValSell)}`;

  const tbody = document.getElementById("dashProductBody");
  tbody.innerHTML = PRODUCT_CATALOG.map((name) => {
    const d = prodMap[name];
    const pEff = d.target > 0 ? d.nett / d.target : 0;
    const pWaste = d.nett > 0 ? d.waste / d.nett : 0;
    const val = d.nett * liveHpp;
    const effClass = pEff >= 0.9 ? "pill-success" : pEff >= 0.75 ? "pill-warning" : "pill-danger";
    return `
      <tr>
        <td><strong>${name}</strong></td>
        <td class="num">${fmtNum(d.qty)}</td>
        <td class="num">${fmtNum(d.nett / 1000, 2)}</td>
        <td class="num">${fmtNum(d.runtime)}</td>
        <td class="num">${fmtNum(d.target)}</td>
        <td class="num"><strong>${fmtNum(d.nett)}</strong></td>
        <td class="num"><span class="pill ${effClass}">${fmtPct(pEff)}</span></td>
        <td class="num">${fmtPct(pWaste, 2)}</td>
        <td class="num">${fmtRp(liveHpp)}</td>
        <td class="num"><strong>${fmtRp(val)}</strong></td>
      </tr>`;
  }).join("");

  document.getElementById("dashProductFoot").innerHTML = `
    <tr>
      <td>TOTAL ${lineFilter === "ALL" ? "SEMUA LINE" : lineFilter.toUpperCase()}</td>
      <td class="num">${fmtNum(totQty)}</td>
      <td class="num">${fmtNum(totNett / 1000, 2)}</td>
      <td class="num">${fmtNum(totRun)}</td>
      <td class="num">${fmtNum(totTarget)}</td>
      <td class="num">${fmtNum(totNett)}</td>
      <td class="num">${fmtPct(eff)}</td>
      <td class="num">${fmtPct(wastePct, 2)}</td>
      <td class="num">${fmtRp(liveHpp)}</td>
      <td class="num">${fmtRp(estValHpp)}</td>
    </tr>`;

  document.getElementById("dashMachineBody").innerHTML = Object.entries(lineMap).map(([ln, v]) => {
    const mEff = v.target > 0 ? v.nett / v.target : 0;
    return `
      <tr>
        <td><strong>${ln}</strong></td>
        <td class="num">${fmtNum(v.nett / 1000, 2)}</td>
        <td class="num">${fmtNum(v.target / 1000, 2)}</td>
        <td class="num">${fmtPct(mEff)}</td>
      </tr>`;
  }).join("");

  const dtRows = [
    ["Process (LT)", ltProc, allLtProc],
    ["Change Order (LT)", ltCo, allLtCo],
    ["Maintenance (DT)", dtMaint, allDtMaint],
    ["Order/MP/Ext (DT)", dtOther, allDtOther]
  ];
  document.getElementById("dashDtBody").innerHTML = dtRows.map(([lbl, m, td]) => `
    <tr>
      <td>${lbl}</td>
      <td class="num">${fmtNum(m)}</td>
      <td class="num">${fmtNum(td)}</td>
      <td class="num">${fmtPct(totalScheduled > 0 ? m / totalScheduled : 0)}</td>
    </tr>`).join("");

  document.getElementById("dashCoordBody").innerHTML =
    Object.entries(coordMap).map(([c, v]) => `<tr><td>${c}</td><td class="num"><strong>${fmtNum(v)}</strong></td></tr>`).join("") +
    `<tr style="background:var(--burgundy-100);font-weight:800"><td>TOTAL</td><td class="num">${fmtNum(totNett)}</td></tr>`;

  renderDashboardCharts(prodMap);

  const f = hppCalc.form;
  const specs = [
    ["Pilih Layer", state.activeLayerKey === "3L" ? "3 Layer (ABC)" : "5 Layer (CABAC)"],
    ["Tipe Produk", f.recipe],
    ["Tebal Film (µm)", `${activeForm.thickness} µm`],
    ["Lebar Roll (mm)", `${activeForm.rollWidth} mm`],
    ["Total Batch (kg)", `${fmtNum(activeForm.batchKg)} kg`],
    ["Berat Core (kg)", `${fmtNum(activeForm.coreWeight, 2)} kg`],
    ["Total Output Aktual", `${activeForm.output} kg/jam`],
    ["Target Margin Jual", `${fmtPct(dashMargin)}`]
  ];
  document.getElementById("dashSpecList").innerHTML = specs.map(([k, v]) =>
    `<div class="kv-row"><span>${k}</span><strong>${v}</strong></div>`
  ).join("");

  const liveMetrics = [
    ["Biaya Resin Net / kg", fmtRp(f.resinNet), false],
    ["Biaya Waste / kg", fmtRp(hppCalc.wasteKg), false],
    ["Conv. Cost / FOH / kg", fmtRp(hppCalc.totalKg), false],
    ["HPP All-In / kg", fmtRp(liveHpp), true],
    ["HPP All-In / Roll", fmtRp(liveHpp * f.netRoll), false],
    ["Rek. Jual (Excl. PPN)", fmtRp(dashSellExcl), true],
    ["Profit Bersih / kg", fmtRp(dashProfitKg), true],
    ["Output Harian (22j)", `${fmtNum(activeForm.output * 22)} kg`, false],
    ["Berat Net / Kotor Roll", `${fmtNum(f.netRoll, 2)} / ${fmtNum(f.grossRoll, 2)} kg`, false],
    ["Opt. Stretch / Elong", `${f.qc.optStretch}% / ${f.qc.elongation}%`, false],
    ["Tensile / Dart Impact", `${f.qc.tensile} N / ${f.qc.dart} N`, false],
    ["Puncture / Peel Cling", `${f.qc.puncture} N / ${f.qc.peelCling} N`, false]
  ];
  document.getElementById("dashLiveCostGrid").innerHTML = liveMetrics.map(([k, v, hl]) =>
    `<div class="mini-metric ${hl ? "highlight" : ""}"><span>${k}</span><strong>${v}</strong></div>`
  ).join("");
}

function renderDashboardCharts(prodMap) {
  const shortLabels = ["Hand Roll 17µm", "Machine Roll 23µm", "Down-Gauge 12µm", "Super Pre-Stretch", "Economy 18µm", "Baby Roll 15µm"];
  const targets = PRODUCT_CATALOG.map((p) => Math.round(prodMap[p].target));
  const actuals = PRODUCT_CATALOG.map((p) => Math.round(prodMap[p].nett));
  const effs = PRODUCT_CATALOG.map((p) => prodMap[p].target > 0 ? +((prodMap[p].nett / prodMap[p].target) * 100).toFixed(1) : 0);

  if (chartTargetActual) chartTargetActual.destroy();
  chartTargetActual = new Chart(document.getElementById("chartTargetActual"), {
    type: "bar",
    data: {
      labels: shortLabels,
      datasets: [
        { label: "Target (kg)", data: targets, backgroundColor: "#d9b4be", borderRadius: 6 },
        { label: "Aktual Nett (kg)", data: actuals, backgroundColor: "#7a1c35", borderRadius: 6 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: "bottom" } },
      scales: { y: { beginAtZero: true, grid: { color: "#f1e6ea" } }, x: { grid: { display: false } } }
    }
  });

  if (chartEfficiency) chartEfficiency.destroy();
  chartEfficiency = new Chart(document.getElementById("chartEfficiency"), {
    type: "bar",
    data: {
      labels: shortLabels,
      datasets: [{
        label: "Efisiensi (%)",
        data: effs,
        backgroundColor: effs.map((v) => (v >= 90 ? "#0f766e" : v >= 75 ? "#932643" : "#b45309")),
        borderRadius: 6
      }]
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { x: { beginAtZero: true, max: 120, grid: { color: "#f1e6ea" } }, y: { grid: { display: false } } }
    }
  });
}

/* ============================================================================
   PAGE 2: KALKULATOR SIMULASI WHAT-IF
============================================================================ */
function initSimulasiDropdown() {
  const sel = document.getElementById("simRecipe");
  sel.innerHTML = RECIPE_TYPES.map((r) => `<option value="${r}">${r}</option>`).join("");
  sel.value = "1. Standard Hand (15-20 µm)";
}

function renderSimulasi() {
  const lineName = document.getElementById("simLine").value;
  const layerLabel = document.getElementById("simLayer").value;
  const recipe = document.getElementById("simRecipe").value;
  const thick = parseFloat(document.getElementById("simThickness").value) || 17;
  const width = parseFloat(document.getElementById("simWidth").value) || 500;
  const length = parseFloat(document.getElementById("simLength").value) || 1500;
  const core = parseFloat(document.getElementById("simCore").value) || 0.5;
  const margin = (parseFloat(document.getElementById("simMargin").value) || 15) / 100;
  const ppn = (parseFloat(document.getElementById("simPpn").value) || 11) / 100;

  const lineObj = LINES_DB.find((l) => l.name === lineName) || LINES_DB[0];
  const dbList = getAllDatabaseRecipes();
  const matched = dbList.find((d) => d.recipe === recipe && d.layer === layerLabel) || dbList[1];

  const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L;
  const fohHr = calcFohAndHpp(activeForm).totalHr;
  const fohKg = fohHr / lineObj.activeOut;
  const wasteRate = lineObj.waste;
  const resinNet = matched.resinNet;
  const hppAllIn = resinNet + resinNet * (wasteRate / (1 - wasteRate)) + fohKg;

  const netRoll = (thick * width * length * matched.density) / 1000000;
  const grossRoll = netRoll + core;
  const hppRoll = hppAllIn * netRoll;
  const sellExcl = hppAllIn / (1 - margin);
  const sellExclRoll = sellExcl * netRoll;
  const sellIncl = sellExcl * (1 + ppn);
  const profitKg = sellExcl - hppAllIn;
  const outDay = lineObj.activeOut * 22;
  const outRollHr = netRoll > 0 ? lineObj.activeOut / netRoll : 0;

  document.getElementById("simActiveLineSpec").textContent = `${lineObj.status} — ${lineObj.model}`;
  document.getElementById("simOutCap").textContent = `${fmtNum(lineObj.activeOut)} kg/j`;
  document.getElementById("simOutCapSub").textContent = `Output Harian (22j): ${fmtNum(outDay)} kg`;
  document.getElementById("simOutHpp").textContent = fmtRp(hppAllIn);
  document.getElementById("simOutResinSub").textContent = `Resin Net: ${fmtRp(resinNet)} / kg`;

  const simMetrics = [
    ["Berat Net / Roll", `${fmtNum(netRoll, 2)} kg`, false],
    ["Berat Kotor (+Core)", `${fmtNum(grossRoll, 2)} kg`, false],
    ["Waste Line Aktif", fmtPct(wasteRate), false],
    ["Conv. Cost / FOH / kg", fmtRp(fohKg), false],
    ["HPP All-In / Roll", fmtRp(hppRoll), true],
    ["Output / Jam (Roll)", `${fmtNum(outRollHr, 1)} Roll`, false],
    ["Rek. Jual (Excl. PPN)", fmtRp(sellExcl), true],
    ["Rek. Jual (Excl. PPN) / Roll", fmtRp(sellExclRoll), true],
    ["Profit Bersih / kg", fmtRp(profitKg), true],
    ["Density Campuran", `${fmtNum(matched.density, 3)} g/cm³`, false]
  ];
  document.getElementById("simResultGrid").innerHTML = simMetrics.map(([k, v, hl]) =>
    `<div class="mini-metric ${hl ? "highlight" : ""}"><span>${k}</span><strong>${v}</strong></div>`
  ).join("");

  const tElong = parseFloat(document.getElementById("qcTargetElong").value) || 0;
  const tTens = parseFloat(document.getElementById("qcTargetTensile").value) || 0;
  const tDart = parseFloat(document.getElementById("qcTargetDart").value) || 0;
  const tPunc = parseFloat(document.getElementById("qcTargetPuncture").value) || 0;
  const tCling = parseFloat(document.getElementById("qcTargetCling").value) || 0;

  const priorityOrder = [
    "5. Economy / Filler (17-25 µm)",
    "2. Stiff Holding (15-23 µm)",
    "1. Standard Hand (15-20 µm)",
    "3. Thin Down-Gauge (10-12 µm)",
    "4. Super Pre-Stretch (17-25 µm)"
  ];

  let rec = null;
  for (const rName of priorityOrder) {
    const cand = dbList.find((d) => d.recipe === rName && d.layer === layerLabel);
    if (cand && cand.qc.elongation >= tElong && cand.qc.tensile >= tTens && cand.qc.dart >= tDart && cand.qc.puncture >= tPunc && cand.qc.peelCling >= tCling) {
      rec = cand;
      break;
    }
  }

  if (rec) {
    const recHpp = rec.resinNet + rec.resinNet * (wasteRate / (1 - wasteRate)) + fohKg;
    document.getElementById("qcRecName").textContent = rec.recipe;
    document.getElementById("qcRecResin").textContent = `${fmtRp(rec.resinNet)} / kg`;
    document.getElementById("qcRecHpp").textContent = `${fmtRp(recHpp)} / kg`;
  } else {
    document.getElementById("qcRecName").textContent = "Perlu Custom mLLDPE (Di atas standar katalog)";
    document.getElementById("qcRecResin").textContent = "—";
    document.getElementById("qcRecHpp").textContent = "—";
  }

  document.getElementById("simFinTitle").textContent =
    `4. Proyeksi Finansial Simulasi — ${lineName} (${thick} µm × ${width} mm × ${fmtNum(length)} m)`;

  const finRows = [
    ["HPP All-In", hppAllIn, "Base Cost", ""],
    ["Harga Jual (Excl. PPN)", sellExcl, `${fmtPct(margin)} Margin`, ""],
    ["Harga Jual (Incl. PPN)", sellIncl, `${fmtPct(ppn)} PPN`, ""],
    ["Estimasi Profit Bersih", profitKg, "Net Profit", "text-success"]
  ];
  document.getElementById("simFinBody").innerHTML = finRows.map(([label, perKg, tag, cls]) => `
    <tr>
      <td><strong>${label}</strong></td>
      <td class="num ${cls}"><strong>${fmtRp(perKg)}</strong></td>
      <td class="num ${cls}">${fmtRp(perKg * netRoll)}</td>
      <td class="num ${cls}">${fmtRp(perKg * lineObj.activeOut)}</td>
      <td class="num ${cls}">${fmtRp(perKg * lineObj.activeOut * 22)}</td>
      <td class="num ${cls}"><strong>${fmtRp(perKg * lineObj.activeOut * 572)}</strong></td>
      <td><span class="pill pill-burgundy">${tag}</span></td>
    </tr>`).join("");
}

/* ============================================================================
   PAGE 3 & 4: FORMULASI 3L (ABC) & FORMULASI 5L (CABAC)
============================================================================ */
function renderFormulasiPage(layerKey) {
  const is3L = layerKey === "3L";
  const formObj = is3L ? state.form3L : state.form5L;
  const container = document.getElementById(is3L ? "formulasi3LContainer" : "formulasi5LContainer");
  const f = calcFormulation(formObj);
  const hppCalc = calcFohAndHpp(formObj);

  const layerNames = is3L
    ? ["Extruder A — Layer A (Cling / Outer)", "Extruder B — Layer B (Core Utama)", "Extruder C — Layer C (Skin / Slip)"]
    : ["Extruder A — Layer A (Cling Sub-Skin 2x)", "Extruder B — Layer B (Core Utama)", "Extruder C — Layer C (Outer Skin 2x)"];

  const qcRows = [
    ["Optimum Stretch (Daya Regang)", f.qc.optStretch, "%", "150 %", f.qc.optStretch >= 150 ? "LULUS" : "RENDAH", "Naik tajam oleh mLLDPE; turun oleh Filler", `Density: ${fmtNum(f.density, 3)} g/cm³`],
    ["Elongation at Break", f.qc.elongation, "%", "> 180 %", f.qc.elongation >= 180 ? "LULUS" : "RENDAH", "Elastisitas putus; Filler turunkan elastisitas", `Net Roll: ${fmtNum(f.netRoll, 2)} kg`],
    ["Force at Break (Tensile Strength)", f.qc.tensile, "N", "> 120 N", f.qc.tensile >= 120 ? "LULUS" : "RENDAH", "LLDPE C6 & mLLDPE penguat utama tarik", `Gross Roll: ${fmtNum(formObj.grossRoll, 2)} kg`],
    ["Dart Impact Resistance", f.qc.dart, "N", "> 12 N", f.qc.dart >= 12 ? "LULUS" : "RENDAH", "Tahan benturan mendadak; sensitif mLLDPE", `Gramasi: ${fmtNum(f.gsm, 2)} g/m²`],
    ["Puncture Resistance (Tahan Tusuk)", f.qc.puncture, "N", "> 14 N", f.qc.puncture >= 14 ? "LULUS" : "RENDAH", "Tahan sudut tajam palet; perkuat Core B", `Resin Net: ${fmtRp(f.resinNet)}`],
    ["Peel Cling (Daya Rekat)", f.qc.peelCling, "N", "0.20–0.50 N", f.qc.peelCling >= 0.2 && f.qc.peelCling <= 0.5 ? "IDEAL" : f.qc.peelCling < 0.2 ? "KURANG" : "TINGGI", "Dikontrol oleh % Cling MB / PIB di Layer A", `Waste: ${fmtRp(hppCalc.wasteKg)}/kg`]
  ];

  const customSums = [0, 1, 2].map((col) => RESIN_LIST.reduce((s, r) => s + formObj.custom[r.key][col], 0));
  const customOk = customSums.every((v) => Math.abs(v - 1) < 0.001);

  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:20px;">
      <div class="card">
        <div class="card-header">
          <div>
            <h3>A. Pengaturan Struktur ${is3L ? "ABC (3-Layer)" : "CABAC (5-Layer)"} & Parameter Produksi</h3>
            <p class="muted">Pilih tipe produk standar atau gunakan "0. RnD Custom" untuk mengatur komposisi secara manual di bagian D</p>
          </div>
          <span class="pill ${f.machineReady ? "pill-success" : "pill-danger"}">
            Status Mesin: ${f.machineReady ? "SIAP JALAN" : "CEK BEBAN / PORSI"}
          </span>
        </div>

        <div class="form-grid cols-4 mb-16">
          <div class="field span-2">
            <label>Pilih Tipe Produk</label>
            <select data-f="${layerKey}" data-prop="recipe">
              ${RECIPE_TYPES.map((r) => `<option value="${r}" ${r === formObj.recipe ? "selected" : ""}>${r}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label>Target Output (kg/jam)</label>
            <input type="number" data-f="${layerKey}" data-prop="output" value="${formObj.output}" min="50" max="450" step="5" />
          </div>
          <div class="field">
            <label>Ketebalan Film (µm)</label>
            <input type="number" data-f="${layerKey}" data-prop="thickness" value="${formObj.thickness}" min="8" max="50" step="1" />
          </div>
          <div class="field">
            <label>Lebar Die (mm)</label>
            <input type="number" data-f="${layerKey}" data-prop="dieWidth" value="${formObj.dieWidth}" step="50" />
          </div>
          <div class="field">
            <label>Lebar Roll (mm)</label>
            <input type="number" data-f="${layerKey}" data-prop="rollWidth" value="${formObj.rollWidth}" step="10" />
          </div>
          <div class="field">
            <label>Total Batch (kg)</label>
            <input type="number" data-f="${layerKey}" data-prop="batchKg" value="${formObj.batchKg}" step="50" />
          </div>
          <div class="field">
            <label>Berat Kotor / Core (kg)</label>
            <div style="display:flex;gap:6px;">
              <input type="number" style="width:50%" data-f="${layerKey}" data-prop="grossRoll" value="${formObj.grossRoll}" step="0.1" title="Berat Kotor Roll" />
              <input type="number" style="width:50%" data-f="${layerKey}" data-prop="coreWeight" value="${formObj.coreWeight}" step="0.05" title="Berat Core" />
            </div>
          </div>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Extruder & Posisi Layer</th>
                <th class="num">Ø Screw (mm)</th>
                <th class="num">Porsi Layer (%)</th>
                <th class="num">Tebal Layer (µm)</th>
                <th class="num">Output (kg/jam)</th>
                <th class="num">Maks. Aman (kg/j)</th>
                <th>Beban Screw</th>
                <th class="num">Line Speed</th>
              </tr>
            </thead>
            <tbody>
              ${f.layers.map((l, idx) => `
                <tr>
                  <td><strong>${layerNames[idx]}</strong></td>
                  <td class="num">${l.screw}</td>
                  <td class="num">
                    <input type="number" class="input-table" data-f="${layerKey}" data-share="${idx}" value="${(l.share * 100).toFixed(1)}" step="0.5" />
                  </td>
                  <td class="num">${fmtNum(l.thick, 2)}</td>
                  <td class="num">${fmtNum(l.out, 1)}</td>
                  <td class="num">${fmtNum(l.maxSafe)}</td>
                  <td><span class="pill ${l.status === "AMAN" ? "pill-success" : "pill-danger"}">${l.status}</span></td>
                  ${idx === 0 ? `<td class="num" rowspan="3" style="vertical-align:middle;background:var(--burgundy-50);font-weight:800;color:var(--burgundy-900);">${fmtNum(f.lineSpeed, 1)} m/mnt</td>` : ""}
                </tr>
              `).join("")}
            </tbody>
            <tfoot>
              <tr>
                <td>TOTAL ${is3L ? "ABC (3-Layer)" : "CABAC (5-Layer)"}</td>
                <td class="num">—</td>
                <td class="num">${fmtPct(f.shareTotal)}</td>
                <td class="num">${fmtNum(formObj.thickness, 1)} µm</td>
                <td class="num">${fmtNum(formObj.output, 1)}</td>
                <td class="num">350</td>
                <td colspan="2">${f.machineReady ? "SIAP JALAN" : "CEK BEBAN / TOTAL PORSI ≠ 100%"}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3>B. Komposisi Resin & Aditif (${is3L ? "3-Layer ABC" : "5-Layer CABAC"})</h3>
            <p class="muted">Otomatis mengikuti pilihan produk di bagian A atau input custom di bagian D</p>
          </div>
          <span class="pill ${f.validComp ? "pill-success" : "pill-danger"}">
            ${f.validComp ? "KOMPOSISI VALID (100%)" : "CEK KOMPOSISI ≠ 100%"}
          </span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Jenis Resin / Aditif</th>
                <th class="num">Layer A %</th>
                <th class="num">Layer B %</th>
                <th class="num">Layer C %</th>
                <th class="num">Batch Tertimbang</th>
                <th class="num">Kebutuhan Batch (kg)</th>
                <th class="num">Harga Beli (Rp/kg)</th>
                <th class="num">Kontribusi Biaya (Rp/kg)</th>
              </tr>
            </thead>
            <tbody>
              ${f.items.map((it) => `
                <tr>
                  <td><strong>${it.name}</strong></td>
                  <td class="num">${fmtPct(it.a)}</td>
                  <td class="num">${fmtPct(it.b)}</td>
                  <td class="num">${fmtPct(it.c)}</td>
                  <td class="num"><strong>${fmtPct(it.weighted)}</strong></td>
                  <td class="num">${fmtNum(it.batchKg, 1)}</td>
                  <td class="num">${fmtRp(it.price)}</td>
                  <td class="num"><strong>${fmtRp(it.costPerKg)}</strong></td>
                </tr>`).join("")}
            </tbody>
            <tfoot>
              <tr>
                <td>TOTAL KOMPOSISI & BIAYA RESIN NET</td>
                <td class="num">${fmtPct(f.sumA)}</td>
                <td class="num">${fmtPct(f.sumB)}</td>
                <td class="num">${fmtPct(f.sumC)}</td>
                <td class="num">${fmtPct(f.items.reduce((s, i) => s + i.weighted, 0))}</td>
                <td class="num">${fmtNum(formObj.batchKg, 1)}</td>
                <td class="num">HPP All-In: ${fmtRp(hppCalc.hppAllIn)}</td>
                <td class="num">${fmtRp(f.resinNet)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3>C. Prediksi Uji QC, Klasifikasi & Density Campuran</h3>
            <p class="muted">Acuan CoA 12µm dan estimasi sifat mekanis berdasarkan komposisi resin aktif</p>
          </div>
          <span class="pill pill-burgundy">HPP All-In: ${fmtRp(hppCalc.hppAllIn)} / kg</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Parameter Uji QC</th>
                <th class="num">Estimasi</th>
                <th>Satuan</th>
                <th>Acuan CoA 12µm</th>
                <th>Status</th>
                <th>Keterangan Teknis</th>
                <th>Info Roll / Biaya</th>
              </tr>
            </thead>
            <tbody>
              ${qcRows.map(([name, val, unit, ref, st, note, extra]) => {
                const cls = st === "LULUS" || st === "IDEAL" ? "pill-success" : "pill-warning";
                return `
                  <tr>
                    <td><strong>${name}</strong></td>
                    <td class="num"><strong>${val}</strong></td>
                    <td>${unit}</td>
                    <td>${ref}</td>
                    <td><span class="pill ${cls}">${st}</span></td>
                    <td class="wrap-col">${note}</td>
                    <td>${extra}</td>
                  </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3>D. Input Formula Custom (${is3L ? "3-Layer ABC" : "5-Layer CABAC"})</h3>
            <p class="muted">Ubah persentase tiap layer (wajib total 100% per layer), lalu pilih "0. RnD Custom" di Bagian A untuk mengaktifkan</p>
          </div>
          <span class="pill ${customOk ? "pill-success" : "pill-danger"}">CEK TOTAL: ${customOk ? "OK (100%)" : "CEK ≠ 100%"}</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Jenis Resin / Aditif (Custom)</th>
                <th class="num">Layer A (%)</th>
                <th class="num">Layer B (%)</th>
                <th class="num">Layer C (%)</th>
                <th class="num">Total Batch Tertimbang</th>
              </tr>
            </thead>
            <tbody>
              ${RESIN_LIST.map((r) => {
                const [a, b, c] = formObj.custom[r.key];
                const tot = a * formObj.shares[0] + b * formObj.shares[1] + c * formObj.shares[2];
                return `
                  <tr>
                    <td><strong>${r.name}</strong></td>
                    <td class="num"><input type="number" class="input-table" data-f="${layerKey}" data-custom="${r.key}:0" value="${(a * 100).toFixed(1)}" step="1" /></td>
                    <td class="num"><input type="number" class="input-table" data-f="${layerKey}" data-custom="${r.key}:1" value="${(b * 100).toFixed(1)}" step="1" /></td>
                    <td class="num"><input type="number" class="input-table" data-f="${layerKey}" data-custom="${r.key}:2" value="${(c * 100).toFixed(1)}" step="1" /></td>
                    <td class="num"><strong>${fmtPct(tot)}</strong></td>
                  </tr>`;
              }).join("")}
            </tbody>
            <tfoot>
              <tr>
                <td>TOTAL CUSTOM (WAJIB 100%)</td>
                <td class="num">${fmtPct(customSums[0])}</td>
                <td class="num">${fmtPct(customSums[1])}</td>
                <td class="num">${fmtPct(customSums[2])}</td>
                <td class="num">${customOk ? "OK" : "CEK"}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll("[data-prop]").forEach((el) => {
    el.addEventListener("change", () => {
      const prop = el.dataset.prop;
      formObj[prop] = prop === "recipe" ? el.value : parseFloat(el.value) || 0;
      refreshAllCalculatedViews();
      saveConfigToFirebase();
    });
  });

  container.querySelectorAll("[data-share]").forEach((el) => {
    el.addEventListener("change", () => {
      const idx = parseInt(el.dataset.share, 10);
      formObj.shares[idx] = (parseFloat(el.value) || 0) / 100;
      refreshAllCalculatedViews();
      saveConfigToFirebase();
    });
  });

  container.querySelectorAll("[data-custom]").forEach((el) => {
    el.addEventListener("change", () => {
      const [key, idx] = el.dataset.custom.split(":");
      formObj.custom[key][parseInt(idx, 10)] = (parseFloat(el.value) || 0) / 100;
      refreshAllCalculatedViews();
      saveConfigToFirebase();
    });
  });
}

/* ============================================================================
   PAGE 5: HPP & HARGA
============================================================================ */
function renderHppPage() {
  const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L;
  const calc = calcFohAndHpp(activeForm);
  const f = calc.form;

  document.getElementById("hppSourceBadge").textContent =
    `Sumber: ${state.activeLayerKey === "3L" ? "3 Layer (ABC)" : "5 Layer (CABAC)"} — ${f.recipe}`;

  document.getElementById("hppKpiResin").textContent = fmtRp(f.resinNet);
  document.getElementById("hppKpiResinPct").textContent = `${fmtPct(f.resinNet / calc.hppAllIn)} dari HPP All-In`;
  document.getElementById("hppKpiFoh").textContent = fmtRp(calc.totalKg);
  document.getElementById("hppKpiFohSub").textContent = `${fmtRp(calc.totalHr)} / jam`;
  document.getElementById("hppKpiTotal").textContent = fmtRp(calc.hppAllIn);
  document.getElementById("hppKpiRoll").textContent = `Per Roll (${fmtNum(f.netRoll, 2)} kg): ${fmtRp(calc.hppAllIn * f.netRoll)}`;
  document.getElementById("hppKpiFinal").textContent = fmtRp(calc.sellIncl);
  document.getElementById("hppKpiExcl").textContent = `Excl. PPN: ${fmtRp(calc.sellExcl)} / kg`;

  document.getElementById("hppResinBody").innerHTML = f.items.map((it, idx) => `
    <tr>
      <td><strong>${it.name}</strong></td>
      <td class="num">
        <input type="number" class="input-table wide" data-resin-idx="${idx}" value="${it.price}" step="100" />
      </td>
      <td class="num">${fmtPct(it.a)}</td>
      <td class="num">${fmtPct(it.b)}</td>
      <td class="num">${fmtPct(it.c)}</td>
      <td class="num"><strong>${fmtPct(it.weighted)}</strong></td>
      <td class="num"><strong>${fmtRp(it.costPerKg)}</strong></td>
    </tr>`).join("");

  document.getElementById("hppResinFoot").innerHTML = `
    <tr>
      <td>TOTAL BIAYA BAHAN BAKU NET</td>
      <td class="num">${fmtRp(f.resinNet)}</td>
      <td class="num">${fmtPct(f.sumA)}</td>
      <td class="num">${fmtPct(f.sumB)}</td>
      <td class="num">${fmtPct(f.sumC)}</td>
      <td class="num">100,0%</td>
      <td class="num">${fmtRp(f.resinNet)}</td>
    </tr>`;

  document.getElementById("hppFohBody").innerHTML = calc.rows.map((r) => `
    <tr>
      <td><strong>${r.name}</strong></td>
      <td class="num">
        ${r.editKey ? `<input type="number" class="input-table" data-hpp-key="${r.editKey}" value="${r.param}" />` : fmtNum(r.param)}
      </td>
      <td>${r.unit}</td>
      <td class="num">
        ${r.editMoneyKey ? `<input type="number" class="input-table wide" data-hpp-key="${r.editMoneyKey}" value="${r.mo}" step="500000" />` : fmtRp(r.mo)}
      </td>
      <td class="num">${fmtRp(r.hr)}</td>
      <td class="num"><strong>${fmtRp(r.kg)}</strong></td>
      <td class="wrap-col">${r.note}</td>
    </tr>`).join("");

  document.getElementById("hppFohFoot").innerHTML = `
    <tr>
      <td>TOTAL BIAYA KONVERSI & FOH</td>
      <td class="num">—</td>
      <td>—</td>
      <td class="num">${fmtRp(calc.totalMo)}</td>
      <td class="num">${fmtRp(calc.totalHr)}</td>
      <td class="num">${fmtRp(calc.totalKg)}</td>
      <td>Total biaya konversi per kg output aktif (${activeForm.output} kg/j)</td>
    </tr>`;

  const recapRows = [
    ["1. Biaya Bahan Baku Net", f.resinNet, f.resinNet / calc.hppAllIn, "Biaya formula resin & aditif aktif", ""],
    ["2. Biaya Waste / Afval", calc.wasteKg, calc.wasteKg / calc.hppAllIn, `Kompensasi waste produksi (${fmtPct(state.hpp.wastePct)})`, ""],
    ["3. Biaya Konversi & FOH", calc.totalKg, calc.totalKg / calc.hppAllIn, "Listrik, gaji, maintenance, depresiasi & kemasan", ""],
    ["TOTAL HPP ALL-IN", calc.hppAllIn, 1, "Harga pokok produksi penuh siap jual", "row-total"],
    ["REK. HARGA JUAL (EXCL. PPN)", calc.sellExcl, null, `Target margin ${fmtPct(state.hpp.targetMargin)}`, "row-accent"],
    ["HARGA JUAL FINAL (+PPN 11%)", calc.sellIncl, null, "Harga jual akhir termasuk PPN 11%", "row-dark"]
  ];

  document.getElementById("hppRecapBody").innerHTML = recapRows.map(([lbl, kg, pct, note, style]) => {
    const bg = style === "row-total" ? "background:var(--burgundy-100);font-weight:800"
      : style === "row-accent" ? "background:var(--burgundy-50);font-weight:800"
      : style === "row-dark" ? "background:var(--burgundy-900);color:#fff;font-weight:800" : "";
    const tdStyle = style === "row-dark" ? "color:#fff;" : "";
    return `
      <tr style="${bg}">
        <td style="${tdStyle}"><strong>${lbl}</strong></td>
        <td class="num" style="${tdStyle}"><strong>${fmtRp(kg)}</strong></td>
        <td class="num" style="${tdStyle}"><strong>${fmtRp(kg * f.netRoll)}</strong></td>
        <td class="num" style="${tdStyle}">${pct !== null ? fmtPct(pct) : "—"}</td>
        <td style="${tdStyle}">${note}</td>
      </tr>`;
  }).join("");

  document.querySelectorAll("[data-resin-idx]").forEach((el) => {
    el.addEventListener("change", () => {
      RESIN_LIST[parseInt(el.dataset.resinIdx, 10)].price = parseFloat(el.value) || 0;
      refreshAllCalculatedViews();
      saveConfigToFirebase();
    });
  });

  document.querySelectorAll("[data-hpp-key]").forEach((el) => {
    el.addEventListener("change", () => {
      state.hpp[el.dataset.hppKey] = parseFloat(el.value) || 0;
      refreshAllCalculatedViews();
      saveConfigToFirebase();
    });
  });
}

/* ============================================================================
   PAGE 6: DATABASE SIMULASI QC & HARGA
============================================================================ */
function renderDatabaseQc() {
  const layerFilter = document.getElementById("dbLayerFilter").value;
  const q = document.getElementById("dbSearch").value.toLowerCase();
  const rows = getAllDatabaseRecipes().filter((d) => {
    const okLayer = layerFilter === "ALL" || d.layer === layerFilter;
    const okSearch = !q || d.recipe.toLowerCase().includes(q) || d.layer.toLowerCase().includes(q);
    return okLayer && okSearch;
  });

  document.getElementById("dbRecipeBody").innerHTML = rows.map((d) => `
    <tr>
      <td><strong>${d.recipe}</strong></td>
      <td><span class="pill ${d.layer.startsWith("3") ? "pill-burgundy" : "pill-info"}">${d.layer}</span></td>
      <td class="num">${fmtPct(d.wMap.c4)}</td>
      <td class="num">${fmtPct(d.wMap.c6)}</td>
      <td class="num">${fmtPct(d.wMap.mlldpe)}</td>
      <td class="num">${fmtPct(d.wMap.cling)}</td>
      <td class="num">${fmtPct(d.wMap.filler)}</td>
      <td class="num"><strong>${fmtRp(d.resinNet)}</strong></td>
      <td class="num">${fmtNum(d.density, 3)}</td>
      <td class="num">${d.qc.optStretch}%</td>
      <td class="num">${d.qc.elongation}%</td>
      <td class="num">${d.qc.tensile} N</td>
      <td class="num">${d.qc.dart} N</td>
      <td class="num">${d.qc.puncture} N</td>
      <td class="num">${d.qc.peelCling} N</td>
    </tr>`).join("");
}

/* ============================================================================
   PAGE 7: DAILY REPORT
============================================================================ */
function renderDailyReport() {
  const shiftFilter = document.getElementById("drShiftFilter").value;
  const group = state.drColumnGroup;

  let grossTodate = 0;
  let nettTodate = 0;
  const enriched = state.dailyReports.map((r) => {
    const totGross = r.gross * r.qty;
    const totNett = (r.gross - r.core) * r.qty;
    grossTodate += totGross;
    nettTodate += totNett;
    const wastePct = totNett > 0 ? r.waste / totNett : 0;
    const targetDay = 2000;
    const targetKg = targetDay * (r.runtime / 480);
    const availPct = r.runtime / 480;
    const totalDt = r.maintDt + r.ordDt + r.mpDt + r.extDt;
    const totalLt = r.procLt + r.coLt;
    const ltPct = totalLt / 480;
    const dtPct = totalDt / 480;
    const speed = r.runtime > 0 ? totNett / (r.runtime / 60) : 0;
    const eff = targetKg > 0 ? totNett / targetKg : 0;
    const kwh = totNett * r.coeff;
    return { ...r, totGross, grossTodate, totNett, nettTodate, wastePct, targetDay, targetKg, availPct, totalDt, ltPct, dtPct, speed, eff, kwh };
  }).filter((r) => shiftFilter === "ALL" || String(r.shift) === shiftFilter);

  const head = document.getElementById("drHead");
  const body = document.getElementById("drBody");

  if (group === "all") {
    head.innerHTML = `<tr>
      <th>Tanggal</th><th>Line</th><th>Shift</th><th>Coordinator</th><th>SPK</th><th>Produk</th>
      <th class="num">Qty Roll</th><th class="num">Total Nett (kg)</th><th class="num">Waste (%)</th>
      <th class="num">Runtime</th><th class="num">Eff (%)</th><th class="num">Listrik (kWh)</th><th>Main Problems</th>
    </tr>`;
    body.innerHTML = enriched.map((r) => `<tr>
      <td>${r.date}</td><td>${r.line}</td><td>Shift ${r.shift}</td><td>${r.coord}</td><td><strong>${r.spk}</strong></td>
      <td>${r.product}</td><td class="num">${fmtNum(r.qty)}</td><td class="num"><strong>${fmtNum(r.totNett, 1)}</strong></td>
      <td class="num">${fmtPct(r.wastePct, 2)}</td><td class="num">${r.runtime} mnt</td>
      <td class="num"><span class="pill ${r.eff >= 0.9 ? "pill-success" : r.eff >= 0.75 ? "pill-warning" : "pill-danger"}">${fmtPct(r.eff)}</span></td>
      <td class="num">${fmtNum(r.kwh, 1)}</td><td class="wrap-col">${r.problem}</td>
    </tr>`).join("");
  } else if (group === "weight") {
    head.innerHTML = `<tr>
      <th>Tanggal</th><th>SPK</th><th>Produk</th><th class="num">Gross/Roll</th><th class="num">Core/Roll</th>
      <th class="num">Qty (Roll)</th><th class="num">Total Gross (kg)</th><th class="num">Gross Todate</th>
      <th class="num">Total Nett (kg)</th><th class="num">Nett Todate</th><th class="num">Waste (kg)</th><th class="num">Waste (%)</th>
    </tr>`;
    body.innerHTML = enriched.map((r) => `<tr>
      <td>${r.date}</td><td><strong>${r.spk}</strong></td><td>${r.product}</td>
      <td class="num">${fmtNum(r.gross, 2)}</td><td class="num">${fmtNum(r.core, 2)}</td><td class="num">${fmtNum(r.qty)}</td>
      <td class="num">${fmtNum(r.totGross, 1)}</td><td class="num">${fmtNum(r.grossTodate, 1)}</td>
      <td class="num"><strong>${fmtNum(r.totNett, 1)}</strong></td><td class="num">${fmtNum(r.nettTodate, 1)}</td>
      <td class="num">${fmtNum(r.waste, 1)}</td><td class="num">${fmtPct(r.wastePct, 2)}</td>
    </tr>`).join("");
  } else if (group === "target") {
    head.innerHTML = `<tr>
      <th>Tanggal</th><th>Shift</th><th>Operator / Helper</th><th>SPK</th><th>Produk</th>
      <th class="num">Runtime (mnt)</th><th class="num">Target/Shift</th><th class="num">Target Proporsional (kg)</th>
      <th class="num">Target Avail (%)</th><th class="num">Aktual Nett (kg)</th>
    </tr>`;
    body.innerHTML = enriched.map((r) => `<tr>
      <td>${r.date}</td><td>S${r.shift}</td><td>${r.op} / ${r.helper}</td><td><strong>${r.spk}</strong></td><td>${r.product}</td>
      <td class="num">${r.runtime}</td><td class="num">${fmtNum(r.targetDay)}</td><td class="num">${fmtNum(r.targetKg, 1)}</td>
      <td class="num">${fmtPct(r.availPct)}</td><td class="num"><strong>${fmtNum(r.totNett, 1)}</strong></td>
    </tr>`).join("");
  } else if (group === "dt") {
    head.innerHTML = `<tr>
      <th>Tanggal</th><th>Shift</th><th>Coordinator</th><th>SPK</th>
      <th class="num">Process LT</th><th class="num">Change Order LT</th><th class="num">Lost Time (%)</th>
      <th class="num">Maint DT</th><th class="num">Order DT</th><th class="num">MP DT</th><th class="num">Ext DT</th>
      <th class="num">Total DT</th><th class="num">Downtime (%)</th>
    </tr>`;
    body.innerHTML = enriched.map((r) => `<tr>
      <td>${r.date}</td><td>S${r.shift}</td><td>${r.coord}</td><td><strong>${r.spk}</strong></td>
      <td class="num">${r.procLt}</td><td class="num">${r.coLt}</td><td class="num">${fmtPct(r.ltPct)}</td>
      <td class="num">${r.maintDt}</td><td class="num">${r.ordDt}</td><td class="num">${r.mpDt}</td><td class="num">${r.extDt}</td>
      <td class="num"><strong>${r.totalDt}</strong></td><td class="num">${fmtPct(r.dtPct)}</td>
    </tr>`).join("");
  } else {
    head.innerHTML = `<tr>
      <th>Tanggal</th><th>SPK</th><th>Produk</th><th class="num">Speed (kg/jam)</th><th class="num">Efisiensi (%)</th>
      <th class="num">Coeff Listrik</th><th class="num">Listrik (kWh)</th><th class="num">kWh / kg Nett</th><th>Main Problems</th>
    </tr>`;
    body.innerHTML = enriched.map((r) => `<tr>
      <td>${r.date}</td><td><strong>${r.spk}</strong></td><td>${r.product}</td>
      <td class="num">${fmtNum(r.speed, 1)}</td><td class="num"><strong>${fmtPct(r.eff)}</strong></td>
      <td class="num">${fmtNum(r.coeff, 2)}</td><td class="num">${fmtNum(r.kwh, 1)}</td>
      <td class="num">${fmtNum(r.coeff, 2)}</td><td class="wrap-col">${r.problem}</td>
    </tr>`).join("");
  }
}

/* ============================================================================
   PAGE 8: KAPASITAS & SPESIFIKASI
============================================================================ */
function renderKapasitasPage() {
  const pln = state.hpp.plnRate;

  document.getElementById("capLineBody").innerHTML = LINES_DB.map((l) => {
    const isAct = l.status === "AKTIF";
    const daily = isAct ? l.activeOut * 22 : 0;
    const monthly = isAct ? l.activeOut * l.hours : 0;
    return `<tr>
      <td><strong>${l.name}</strong></td>
      <td><span class="pill ${isAct ? "pill-success" : "pill-info"}">${l.status}</span></td>
      <td>${l.model}</td><td>${l.layer}</td>
      <td class="num">${fmtNum(l.width)}</td><td class="num">${fmtNum(l.maxCap)}</td>
      <td class="num"><strong>${fmtNum(l.activeOut)}</strong></td><td class="num">${fmtNum(l.kw)}</td>
      <td class="num">${fmtNum(l.hours)}</td><td class="num">${fmtNum(daily)}</td><td class="num"><strong>${fmtNum(monthly)}</strong></td>
    </tr>`;
  }).join("");

  const scenarios = [
    ["Saat Ini (Line 1)", 1, 250, 5.5, 143.0, 145.9, 145, 0.099, "Kondisi awal saat ini — fokus stabilisasi mutu & pasar"],
    ["Ekspansi Tahap 1 (L1+L2)", 2, 590, 13.0, 337.5, 344.0, 290, 0.197, "Dedikasi: L1 Hand Roll, L2 Machine Roll / Down-Gauge"],
    ["Ekspansi Tahap 2 (L1–L3)", 3, 930, 20.5, 532.0, 541.4, 435, 0.296, "Optimalisasi 3 shift penuh & diversifikasi grade economy"],
    ["Ekspansi Penuh (L1–L4)", 4, 1360, 29.9, 777.9, 790.4, 615, 0.418, "Cek kapasitas chiller & trafo PLN 1.730 kVA"]
  ];
  document.getElementById("capExpansionBody").innerHTML = scenarios.map((s) => `<tr>
    <td><strong>${s[0]}</strong></td><td class="num">${s[1]}</td><td class="num">${fmtNum(s[2])}</td>
    <td class="num">${fmtNum(s[3], 1)}</td><td class="num"><strong>${fmtNum(s[4], 1)}</strong></td>
    <td class="num">${fmtNum(s[5], 1)}</td><td class="num">${fmtNum(s[6])} kW</td>
    <td class="num"><span class="pill pill-burgundy">${fmtPct(s[7])}</span></td>
    <td class="wrap-col">${s[8]}</td>
  </tr>`).join("");

  document.getElementById("capFohBody").innerHTML = LINES_DB.map((l) => {
    const elecHr = l.kw * pln;
    const elecMo = elecHr * l.hours;
    const opMo = l.operators * 4800000;
    const totalFohMo = elecMo + opMo + l.indirect + l.maint + l.depr + l.overhead;
    const convKg = (totalFohMo / l.hours) / l.activeOut;
    return `<tr>
      <td><strong>${l.name}</strong></td><td class="num">${fmtPct(l.waste)}</td><td class="num">${l.operators}</td>
      <td class="num">${fmtRp(l.indirect)}</td><td class="num">${fmtRp(l.maint)}</td><td class="num">${fmtRp(l.depr)}</td>
      <td class="num">${fmtRp(l.overhead)}</td><td class="num">${fmtRp(l.pack)}</td>
      <td class="num">${fmtRp(elecHr)}</td><td class="num">${fmtRp(totalFohMo)}</td>
      <td class="num"><strong>${fmtRp(convKg)}</strong></td>
    </tr>`;
  }).join("");

  const specs = [
    ["Umum / Produk", "Model Mesin", "XHD-65/90/65-1850 — 3-Layer (ABC)", "Max 350 kg/jam • Konfigurasi A-B-C standar"],
    ["Umum / Produk", "Lebar Film Efektif", "1.500 mm (3 × 500 mm)", "Die Width 1.850 mm • Edge trim otomatis"],
    ["Umum / Produk", "Rentang Ketebalan", "10 – 50 µm (Standar 12–23 µm)", "Optimal di 15–20 µm untuk hand roll"],
    ["Extruder A (Outer)", "Diameter Screw / L:D", "Ø 65 mm / 30:1", "Maks. Aman 78 kg/j • Layer Cling / Sub-Skin"],
    ["Extruder B (Core)", "Diameter Screw / L:D", "Ø 90 mm / 30:1", "Maks. Aman 194 kg/j • Layer Core Utama (55–60%)"],
    ["Extruder C (Skin)", "Diameter Screw / L:D", "Ø 65 mm / 30:1", "Maks. Aman 78 kg/j • Layer Outer / Slip"],
    ["Die Head", "T-Die & Feedblock", "Co-Extrusion ABC Feedblock (1.850 mm)", "Bibir Die presisi • Pemanas multi-zona (PID)"],
    ["Pendinginan", "Chill Roll & Chiller", "Closed-Loop Air-Cooled (Ø 600–800 mm)", "250 LPM / 3×10 HP • Suhu air masuk 18–25 °C"],
    ["Winder / Rewind", "Auto Turret Rewinder", "Dual Shaft Auto-Change (Max 250 m/m)", "Core Ø 3\" / 2\" • Potong & ganti core otomatis"],
    ["Kelistrikan", "Suplai Daya & Panel", "3-Phase 380V / 50Hz (PLN 20 kV)", "Trafo 1.730 kVA • Kapasitas pabrik multi-line"],
    ["Pneumatik & Utilitas", "Kompresor Udara", "Screw Compressor + Dryer (6–8 bar)", "Pipa angin kering untuk air shaft & cutter winder"]
  ];
  document.getElementById("capMachineSpecs").innerHTML = specs.map(([cat, title, val, note]) => `
    <div class="spec-card">
      <div class="spec-cat">${cat}</div>
      <h4>${title}</h4>
      <div class="spec-val">${val}</div>
      <div class="spec-note">${note}</div>
    </div>`).join("");
}

/* ============================================================================
   PAGE 9: REFERENSI & PROFIL
============================================================================ */
function renderReferensiPage() {
  const densities = [
    ["Virgin LLDPE / mLLDPE", "0,918", "Rp 18.500", "Base / Core", "Jernih, elastis, kuat tarik & tusuk"],
    ["CaCO3 / Filler Core", "1,650", "Rp 9.500", "5%–15% Core", "Opaque / hemat biaya; turunkan stretch"],
    ["Natrium / Na2SO4 MB", "1,450", "Rp 12.500", "5%–15% Core", "Transparan / jernih; higroskopis (hopper dryer)"],
    ["Barium Sulfat / BaSO4", "1,850", "Rp 13.800", "5%–12% Core", "Glossy & bening; bagus kemasan ritel/FMCG"]
  ];
  document.getElementById("refDensityBody").innerHTML = densities.map((r) => `
    <tr><td><strong>${r[0]}</strong></td><td class="num">${r[1]}</td><td class="num">${r[2]}</td><td>${r[3]}</td><td class="wrap-col">${r[4]}</td></tr>`
  ).join("");

  const temps = [
    ["Zone 1 (Feeding)", "185 - 195 °C", "190 - 200 °C", "185 - 195 °C", "±3 °C"],
    ["Zone 2 (Compression)", "215 - 225 °C", "220 - 230 °C", "215 - 225 °C", "±3 °C"],
    ["Zone 3 (Metering 1)", "230 - 240 °C", "235 - 245 °C", "230 - 240 °C", "±2 °C"],
    ["Zone 4 & Screen", "235 - 245 °C", "240 - 250 °C", "235 - 245 °C", "±2 °C"],
    ["Die & Chill Roll", "Die 245-255°C", "Die 245-255°C", "Die 245-255°C", "±1 °C"]
  ];
  document.getElementById("refTempBody").innerHTML = temps.map((r) => `
    <tr><td><strong>${r[0]}</strong></td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td><td><span class="pill pill-burgundy">${r[4]}</span></td></tr>`
  ).join("");

  const comps = [
    ["1. Standard Hand", "15–20 µm", "20% / 60% / 20%", "A: C4 75% + C6 20% + Cling 5% | B: C4 65% + C6 30% + mLLDPE 5% | C: C4 75% + C6 25%", "Seimbang cling, tarik & harga", "Pembungkusan manual / palet ringan-menengah"],
    ["2. Stiff Holding", "15–23 µm", "18% / 64% / 18%", "A: C4 80% + C6 15% + Cling 5% | B: C4 75% + C6 25% | C: C4 80% + C6 20%", "Kekakuan (stiffness) & holding tinggi", "Beban menyudut / butuh kestabilan tumpukan"],
    ["3. Thin Down-Gauge", "10–12 µm", "20% / 60% / 20%", "A: C4 45% + C6 35% + mLLDPE 15% + Cling 5% | B: C6 55% + mLLDPE 45% | C: C4 45% + C6 35% + mLLDPE 20%", "Tebal tipis, kuat tusuk & tarik tinggi", "Hemat berat kg/palet (down-gauging)"],
    ["4. Super Pre-Stretch", "17–25 µm", "18% / 64% / 18%", "A: C4 35% + mLLDPE 60% + Cling 5% | B: C6 30% + mLLDPE 70% | C: C4 35% + mLLDPE 65%", "Daya regang (pre-stretch) 250–350%", "Mesin powered pre-stretch & beban berat"],
    ["5. Economy / Filler", "17–25 µm", "18% / 64% / 18%", "A: C4 80% + C6 15% + Cling 5% | B: C4 65% + C6 20% + Filler 15% | C: C4 80% + C6 20%", "Biaya bahan baku paling ekonomis", "Batas filler maks. 15% di Core; jaga elastisitas"]
  ];
  document.getElementById("refCompBody").innerHTML = comps.map((r) => `
    <tr><td><strong>${r[0]}</strong></td><td>${r[1]}</td><td>${r[2]}</td><td class="wrap-col">${r[3]}</td><td class="wrap-col">${r[4]}</td><td class="wrap-col">${r[5]}</td></tr>`
  ).join("");

  const ops = [
    ["Beban Screw & Output", "<= Maks Aman • Cek tiap 1 jam", "Indikator: Ampere motor, suhu melt & rpm", "Korektif: Turunkan line speed / cek rasio layer • Eskalasi jika >95% batas aman"],
    ["Screen Changer & Melt P", "Delta P terkendali • Cek tiap 2 jam", "Indikator: Kenaikan tekanan sebelum screen", "Korektif: Indexing / ganti screen mesh sesuai SOP • Eskalasi jika tekanan naik cepat"],
    ["Chill Roll & Cooling", "18–25 °C • Cek tiap 1 jam", "Indikator: Suhu air chiller, flow LPM & embun", "Korektif: Cek pompa sirkulasi, valve & kondensor • Eskalasi jika suhu >26 °C / hazy"],
    ["Waste / Afval & Trim", "Sesuai target line • Cek tiap shift", "Indikator: Edge trim, start-up/ganti roll & reject", "Korektif: Pisahkan clean scrap vs terkontaminasi • Eskalasi jika melampaui >0,5%–1%"]
  ];
  document.getElementById("refOpsList").innerHTML = ops.map((o) => `
    <div class="sop-item">
      <div class="sop-top"><strong>${o[0]}</strong><span class="pill pill-burgundy">${o[1]}</span></div>
      <div class="sop-meta"><span>${o[2]}</span><span>${o[3]}</span></div>
    </div>`).join("");

  const qcs = [
    ["Ketebalan & CV%", "±5% tebal; CV <5% • Tiap roll/jam", "Uji: Micrometer / thickness gauge kiri-tengah-kanan", "Disposisi: Adjust lip gap/die zone; hold roll, re-sort atau rework/scrap"],
    ["Berat Net & Panjang", "±2% berat net • Tiap shift/batch", "Uji: Timbangan digital & meter counter winder", "Disposisi: Kalibrasi tension/winder & berat core; label ulang / pisahkan batch"],
    ["Stretch, Elong & Tensile", "Sesuai grade CoA • Tiap lot/racikan", "Uji: Tensile tester (MD/TD stretch & break)", "Disposisi: Evaluasi porsi mLLDPE/C6 & suhu ekstrusi; hold lot / uji ulang"],
    ["Peel Cling & Visual", "0,20–0,50 N • Tiap 2 jam", "Uji: Peel test & inspeksi visual (gel/die line/hole)", "Disposisi: Cek % cling MB layer A & kebersihan die; reject/downgrade"]
  ];
  document.getElementById("refQcList").innerHTML = qcs.map((q) => `
    <div class="sop-item">
      <div class="sop-top"><strong>${q[0]}</strong><span class="pill pill-info">${q[1]}</span></div>
      <div class="sop-meta"><span>${q[2]}</span><span>${q[3]}</span></div>
    </div>`).join("");
}

/* ============================================================================
   NAVIGATION, PASSWORD GUARD & MODAL HANDLERS
============================================================================ */
function navigateToPage(target) {
  document.querySelectorAll(".nav-item").forEach((b) => {
    b.classList.toggle("active", b.dataset.page === target);
  });
  document.querySelectorAll(".page").forEach((p) => {
    p.classList.toggle("active", p.id === target);
  });

  const [title, sub] = PAGE_META[target];
  document.getElementById("topbarTitle").textContent = title;
  document.getElementById("topbarSubtitle").textContent = sub;
  document.getElementById("sidebar").classList.remove("open");

  if (target === "page-dashboard") renderDashboard();
}

function openAuthModal(targetPage) {
  pendingTargetPage = targetPage;
  const pageName = targetPage === "page-dashboard" ? "Dashboard" : "HPP & Harga";
  document.getElementById("authModalDesc").textContent =
    `Masukkan password untuk membuka menu ${pageName}.`;
  document.getElementById("authError").classList.remove("show");
  const input = document.getElementById("authPasswordInput");
  input.value = "";
  document.getElementById("authModal").classList.add("open");
  setTimeout(() => input.focus(), 50);
}

function closeAuthModal() {
  pendingTargetPage = null;
  document.getElementById("authModal").classList.remove("open");
}

function refreshAllCalculatedViews() {
  renderDashboard();
  renderSimulasi();
  renderFormulasiPage("3L");
  renderFormulasiPage("5L");
  renderHppPage();
  renderDatabaseQc();
  renderDailyReport();
  renderKapasitasPage();
  updateLockUI();
}

function setupEvents() {
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.page;
      if (PROTECTED_PAGES.includes(target) && !isExecUnlocked()) {
        openAuthModal(target);
        return;
      }
      navigateToPage(target);
    });
  });

  document.getElementById("cancelAuthModal").addEventListener("click", closeAuthModal);

  document.getElementById("authForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const entered = document.getElementById("authPasswordInput").value;
    if (entered === ACCESS_PASSWORD) {
      setExecUnlocked(true);
      const goTo = pendingTargetPage;
      closeAuthModal();
      refreshAllCalculatedViews();
      if (goTo) navigateToPage(goTo);
    } else {
      document.getElementById("authError").classList.add("show");
      document.getElementById("authPasswordInput").select();
    }
  });

  document.getElementById("btnLockApp").addEventListener("click", () => {
    setExecUnlocked(false);
    const activePage = document.querySelector(".page.active");
    if (activePage && PROTECTED_PAGES.includes(activePage.id)) {
      navigateToPage("page-simulasi");
    }
  });

  document.getElementById("openSidebar").addEventListener("click", () => document.getElementById("sidebar").classList.add("open"));
  document.getElementById("closeSidebar").addEventListener("click", () => document.getElementById("sidebar").classList.remove("open"));

  document.getElementById("globalLayerSwitch").addEventListener("change", (e) => {
    state.activeLayerKey = e.target.value;
    refreshAllCalculatedViews();
    saveConfigToFirebase();
  });

  ["dashDateFrom", "dashDateTo", "dashLineFilter"].forEach((id) => {
    document.getElementById(id).addEventListener("change", renderDashboard);
  });

  [
    "simLine", "simLayer", "simRecipe", "simThickness", "simWidth", "simLength",
    "simCore", "simMargin", "simPpn", "simProductName",
    "qcTargetElong", "qcTargetTensile", "qcTargetDart", "qcTargetPuncture", "qcTargetCling"
  ].forEach((id) => {
    document.getElementById(id).addEventListener("input", renderSimulasi);
    document.getElementById(id).addEventListener("change", renderSimulasi);
  });

  document.getElementById("hppHoursMonth").addEventListener("change", (e) => {
    state.hpp.hoursMonth = parseFloat(e.target.value) || 572;
    refreshAllCalculatedViews();
    saveConfigToFirebase();
  });
  document.getElementById("hppWastePct").addEventListener("change", (e) => {
    state.hpp.wastePct = (parseFloat(e.target.value) || 0) / 100;
    refreshAllCalculatedViews();
    saveConfigToFirebase();
  });
  document.getElementById("hppPlnRate").addEventListener("change", (e) => {
    state.hpp.plnRate = parseFloat(e.target.value) || 1115;
    refreshAllCalculatedViews();
    saveConfigToFirebase();
  });
  document.getElementById("hppTargetMargin").addEventListener("change", (e) => {
    state.hpp.targetMargin = (parseFloat(e.target.value) || 15) / 100;
    refreshAllCalculatedViews();
    saveConfigToFirebase();
  });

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
  document.getElementById("btnOpenAddReport").addEventListener("click", () => modal.classList.add("open"));
  document.getElementById("closeReportModal").addEventListener("click", () => modal.classList.remove("open"));
  document.getElementById("cancelReportModal").addEventListener("click", () => modal.classList.remove("open"));

  document.getElementById("addReportForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const newReport = {
      date: document.getElementById("mrDate").value,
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
    document.getElementById("dashDateTo").value = document.getElementById("mrDate").value;
    refreshAllCalculatedViews();
  });
}

// Init App
document.addEventListener("DOMContentLoaded", () => {
  initSimulasiDropdown();
  setupEvents();
  renderReferensiPage();
  refreshAllCalculatedViews();
  initFirebaseSync();
});
