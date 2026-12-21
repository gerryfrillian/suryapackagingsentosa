/* ============================================================================
PT SURYA PACKAGING SENTOSA — PRODUCTION & COST WEB SYSTEM (CLEAN REBUILD)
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
let pendingConfigLabel = "";
let pendingConfigSilentSuccess = true;
let hasPendingLocalConfig = false;
let activeConfigWrites = 0;
let lastLocalConfigWriteAt = 0;
let userTouchedDashDateFilter = false;
const SESSION_CLIENT_ID = "cli_" + Math.random().toString(36).slice(2, 10) + "_" + Date.now();

if (typeof firebase !== "undefined") {
if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
db = firebase.firestore();
}

/* ============================================================================
FIREBASE SAVE NOTIFICATION (TOAST UI — SELF-CONTAINED)
============================================================================ */
const FIREBASE_WRITE_TIMEOUT_MS = 15000;

function ensureToastUI() {
if (!document.getElementById("spsToastStyle")) {
const style = document.createElement("style");
style.id = "spsToastStyle";
style.textContent = `
.sps-toast-wrap {
position: fixed;
right: 20px;
bottom: 20px;
z-index: 9999;
display: flex;
flex-direction: column;
gap: 10px;
max-width: 360px;
width: calc(100vw - 32px);
pointer-events: none;
}
.sps-toast {
pointer-events: auto;
display: flex;
align-items: flex-start;
gap: 11px;
background: #ffffff;
color: #1f171a;
border: 1px solid #e9dde1;
border-left: 4px solid #7a1c35;
border-radius: 12px;
padding: 12px 14px;
box-shadow: 0 12px 30px rgba(43, 9, 19, 0.16);
font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif;
animation: spsToastIn 0.22s ease;
}
.sps-toast.success { border-left-color: #0f766e; background: #f6fdfb; }
.sps-toast.error { border-left-color: #b91c1c; background: #fff5f5; }
.sps-toast.warning { border-left-color: #b45309; background: #fffbeb; }
.sps-toast-icon { font-size: 16px; line-height: 1.3; flex-shrink: 0; }
.sps-toast-body { flex: 1; min-width: 0; }
.sps-toast-title { font-size: 13px; font-weight: 800; color: #2b0913; line-height: 1.3; }
.sps-toast.success .sps-toast-title { color: #0f766e; }
.sps-toast.error .sps-toast-title { color: #b91c1c; }
.sps-toast.warning .sps-toast-title { color: #b45309; }
.sps-toast-msg { font-size: 12px; color: #524349; margin-top: 2px; word-break: break-word; }
.sps-toast-time { font-size: 10.5px; color: #8c7a81; margin-top: 4px; font-variant-numeric: tabular-nums; }
.sps-toast-close {
background: transparent;
border: none;
color: #7c6a71;
font-size: 18px;
line-height: 1;
cursor: pointer;
padding: 0 2px;
flex-shrink: 0;
}
.sps-toast-close:hover { color: #2b0913; }
@keyframes spsToastIn {
from { opacity: 0; transform: translateY(10px) scale(0.98); }
to { opacity: 1; transform: translateY(0) scale(1); }
}
`;
document.head.appendChild(style);
}
let container = document.getElementById("spsToastContainer");
if (!container) {
container = document.createElement("div");
container.id = "spsToastContainer";
container.className = "sps-toast-wrap";
document.body.appendChild(container);
}
return container;
}

function showToast(type, title, message, durationMs = null) {
const container = ensureToastUI();
const icons = { success: "✅", error: "❌", warning: "⚠️" };
const now = new Date();
const pad = (n) => String(n).padStart(2, "0");
const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

const toast = document.createElement("div");
toast.className = `sps-toast ${type}`;
toast.innerHTML = `
<div class="sps-toast-icon">${icons[type] || "ℹ️"}</div>
<div class="sps-toast-body">
<div class="sps-toast-title"></div>
<div class="sps-toast-msg"></div>
<div class="sps-toast-time">${timeStr}</div>
</div>
<button type="button" class="sps-toast-close" aria-label="Close">&times;</button>
`;
toast.querySelector(".sps-toast-title").textContent = title;
toast.querySelector(".sps-toast-msg").textContent = message;

const removeToast = () => {
if (toast.parentNode) toast.parentNode.removeChild(toast);
};
toast.querySelector(".sps-toast-close").addEventListener("click", removeToast);
container.appendChild(toast);

while (container.children.length > 4) {
container.removeChild(container.firstElementChild);
}

const ttl = durationMs !== null ? durationMs : (type === "error" ? 7000 : 3800);
setTimeout(removeToast, ttl);
}

function sanitizeForFirestore(val) {
if (val === undefined) return null;
if (typeof val === "number") return Number.isFinite(val) ? val : 0;
if (Array.isArray(val)) return val.map((v) => sanitizeForFirestore(v));
if (val && typeof val === "object") {
const out = {};
Object.keys(val).forEach((k) => {
if (val[k] !== undefined) out[k] = sanitizeForFirestore(val[k]);
});
return out;
}
return val;
}

function writeWithTimeout(promise, timeoutMs = FIREBASE_WRITE_TIMEOUT_MS) {
return new Promise((resolve, reject) => {
let settled = false;
const timer = setTimeout(() => {
if (!settled) {
settled = true;
const err = new Error(
state.lang === "id"
? "Timeout — server Firebase tidak merespons (cek koneksi internet)."
: "Timeout — Firebase server did not respond (check internet connection)."
);
err.code = "timeout";
reject(err);
}
}, timeoutMs);

Promise.resolve(promise).then(
(res) => {
if (!settled) {
settled = true;
clearTimeout(timer);
resolve(res);
}
},
(err) => {
if (!settled) {
settled = true;
clearTimeout(timer);
reject(err);
}
}
);
});
}

function getFirebaseErrorReason(err) {
if (!err) return "Unknown error";
if (err.code === "permission-denied") {
return state.lang === "id" ? "Izin ditolak (cek Firestore Rules)" : "Permission denied (check Firestore Rules)";
}
if (err.code === "unavailable") {
return state.lang === "id" ? "Server Firebase tidak terjangkau / offline" : "Firebase server unavailable / offline";
}
return err.message || err.code || "Unknown error";
}

function notifySaveSuccess(label) {
const title = state.lang === "id" ? "Tersimpan di Firebase" : "Saved to Firebase";
const msg = state.lang === "id"
? `${label} berhasil disimpan ke Firestore.`
: `${label} successfully saved to Firestore.`;
showToast("success", title, msg);
}

function notifySaveError(label, reason) {
const title = state.lang === "id" ? "Gagal Tersimpan di Firebase" : "Failed to Save to Firebase";
const msg = state.lang === "id"
? `${label} gagal disimpan: ${reason}`
: `${label} failed to save: ${reason}`;
showToast("error", title, msg);
}

function getLocalTodayStr(now = new Date()) {
const pad = (n) => String(n).padStart(2, "0");
return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function normalizeDailyReport(r) {
return {
...r,
date: String(r?.date || "").trim(),
line: String(r?.line || "Line 1").trim(),
shift: parseInt(r?.shift, 10) || 1,
coord: String(r?.coord || "-").trim(),
op: String(r?.op || "-").trim(),
helper: String(r?.helper || "-").trim(),
spk: String(r?.spk || "-").trim(),
product: String(r?.product || PRODUCT_CATALOG[0]).trim(),
gross: Number(r?.gross) || 0,
core: Number(r?.core) || 0,
qty: Number(r?.qty) || 0,
waste: Number(r?.waste) || 0,
runtime: Number(r?.runtime) || 0,
procLt: Number(r?.procLt) || 0,
coLt: Number(r?.coLt) || 0,
maintDt: Number(r?.maintDt) || 0,
ordDt: Number(r?.ordDt) || 0,
mpDt: Number(r?.mpDt) || 0,
extDt: Number(r?.extDt) || 0,
coeff: Number(r?.coeff) || 0,
problem: String(r?.problem || "-")
};
}

const I18N = {
en: {
menu_home_access: "Home & Access",
nav_home: "Home",
menu_prod_dept: "Production Dept",
sub_exec_sim: "Executive & Simulation",
nav_dashboard: "Dashboard",
nav_simulasi: "Simulation Calculator",
sub_form_cost: "Formulation & Costing",
nav_3l: "Formulation 3L (ABC)",
nav_5l: "Formulation 5L (CABAC)",
nav_hpp: "Production Cost",
nav_catalog: "Formula Catalog",
sub_ops_specs: "Operations & Specs",
nav_daily: "Daily Report",
nav_kapasitas: "Capacity & Specs",
menu_ppic_dept: "PPIC Dept",
nav_ppic_home: "PPIC Overview",
menu_qc_dept: "QC Dept",
nav_qc_home: "QC Overview",
active_form_live: "Active Formulation (Live)",
badge_portal: "OPERATIONAL PORTAL",
hero_title: "Welcome!-Wrapping Your Trust",
hero_tagline: '"Manufacturing Executive System',
btn_open_dash: "🔒 Open Dashboard",
btn_open_sim: "🔒 Simulation Calculator",
btn_input_dr: "Input Daily Report",
hero_locked_count: "3 Locked Menus",
hero_locked_sub: "Dashboard, Simulation & Cost",
est_oee: "Estimated OEE",
kpi_nett_period: "Actual Nett (Period)",
kpi_eff: "Production Efficiency",
kpi_waste: "Waste Rate",
kpi_power: "Power Intensity",
kpi_eff_rt: "Efficiency & Runtime",
kpi_waste_pwr: "Waste & Power",
kpi_allin: "All-In Cost / kg (Live)",
kpi_est_val: "Est. Output Value (Cost)",
pwd_title: "Password-Protected Access",
pwd_sub: "Sensitive modules require password verification before viewing",
mod_dash: "Master Executive Dashboard",
mod_dash_desc: "Tonnage recap, OEE, efficiency, and performance charts per line.",
enter_dash: "Enter Dashboard",
mod_sim: "What-If Simulation Calculator",
mod_sim_desc: "Capacity simulation, QC targets, and line projections.",
enter_sim: "Enter Simulation",
mod_hpp: "Production Cost Calculator",
mod_hpp_desc: "Resin pricing, FOH conversion costs, and selling price margin.",
enter_hpp: "Enter Production Cost",
open_mod_title: "Open Operational Modules",
open_mod_sub: "Direct access for production, QC, and engineering teams",
tile_3l_sub: "Create product & modify layers",
tile_5l_sub: "Create product & modify layers",
tile_cat_sub: "Saved 3L & 5L outputs + QC",
tile_cap_sub: "L1–L4 data & 1.730 kVA transformer",
from_date: "From Date",
to_date: "To Date",
line_filter: "Line Filter",
zone_a_title: "Production, Capacity & Cost Value Dashboard",
zone_b_title: "Live Formulation Monitor & Cost / QC Breakdown",
zone_b_meta: "Linked to Formulation & Production Cost",
dash_t1: "1. Production Breakdown & Estimated Cost Value by Product",
dash_t2: "2. Summary by Machine",
dash_t3: "3. Lost Time, Downtime & Shift Coordinator",
dash_t4: "4. Active Formulation Specs",
dash_t5: "5. Cost Breakdown & Predicted QC (Live)",
col_product: "Stretch Film Product",
col_qty: "Qty (Rolls)",
col_nett_ton: "Nett (Ton)",
col_runtime: "Runtime (min)",
col_target_kg: "Target (kg)",
col_nett_kg: "Nett (kg)",
col_eff: "Eff (%)",
col_waste: "Waste (%)",
col_cost_kg: "Cost / kg",
col_est_val: "Est. Value (Rp)",
col_machine: "Machine",
col_target_ton: "Target (Ton)",
col_dt_cat: "DT/LT Category",
col_coord: "Shift Coordinator",
chart_1: "Target vs Actual Nett (kg) by Product",
chart_2: "Efficiency (%) by Product",
sim_in_title: "1. Simulation Inputs (Editable)",
sim_line: "Machine Line",
sim_layer: "Layer Calculator",
sim_recipe: "Active Blend Type",
sim_thick: "Film Thickness (µm)",
sim_width: "Roll Width (mm)",
sim_len: "Roll Length (m)",
sim_core: "Core Weight (kg)",
sim_margin: "Target Margin (%)",
sim_ppn: "VAT Rate (%)",
sim_prod: "Product Name",
sim_res_title: "2. Simulation Results (What-If)",
sim_cap: "Simulated Line Capacity",
sim_allin: "All-In Cost / kg",
sim_qc_title: "3. QC Target Simulator → Blend Recommendation",
rec_blend: "Recommended Optimal Blend",
rec_resin: "Est. Resin Net",
rec_cost: "Est. All-In Cost",
fin_metric: "Financial Metric",
fin_tag: "Margin / VAT",
hpp_kpi_resin: "Net Raw Material Cost",
hpp_kpi_foh: "Conversion & FOH Cost",
hpp_kpi_tot: "Total All-In Cost / kg",
hpp_kpi_sell: "Final Selling Price (+11% VAT)",
hpp_a: "A. Raw Material & Additive Purchase Prices",
hpp_b: "B. Conversion & Factory Overhead (FOH)",
hpp_c: "C. All-In Production Cost Summary & Recommended Price",
cat_title: "Saved Formula Catalog (3L ABC & 5L CABAC)",
dr_title: "Daily Production & Capacity Report — Stretch Film Division",
btn_add_log: "+ Add Shift Log",
dept_placeholder: "Reserved for future configuration.",
pwd_enter: "Enter Password",
pwd_err: "Incorrect password!",
cancel: "Cancel",
unlock: "Unlock",
add_log_title: "Add Daily Production Log",
save_dr: "Save to Daily Report"
},
id: {
menu_home_access: "Beranda & Akses",
nav_home: "Beranda",
menu_prod_dept: "Dept Produksi",
sub_exec_sim: "Eksekutif & Simulasi",
nav_dashboard: "Dasbor",
nav_simulasi: "Kalkulator Simulasi",
sub_form_cost: "Formulasi & Biaya",
nav_3l: "Formulasi 3L (ABC)",
nav_5l: "Formulasi 5L (CABAC)",
nav_hpp: "Biaya Produksi",
nav_catalog: "Katalog Formula",
sub_ops_specs: "Operasional & Spesifikasi",
nav_daily: "Laporan Harian",
nav_kapasitas: "Kapasitas & Spesifikasi",
menu_ppic_dept: "Dept PPIC",
nav_ppic_home: "Ringkasan PPIC",
menu_qc_dept: "Dept QC",
nav_qc_home: "Ringkasan QC",
active_form_live: "Formulasi Aktif (Live)",
badge_portal: "PORTAL OPERASIONAL",
hero_title: "Selamat Datang!-Wrapping Your Trust",
hero_tagline: 'Manufacturing Executive System',
btn_open_dash: "🔒 Buka Dasbor",
btn_open_sim: "🔒 Kalkulator Simulasi",
btn_input_dr: "Input Laporan Harian",
hero_locked_count: "3 Menu Terkunci",
hero_locked_sub: "Dasbor, Simulasi & Biaya",
est_oee: "Estimasi OEE",
kpi_nett_period: "Netto Aktual (Periode)",
kpi_eff: "Efisiensi Produksi",
kpi_waste: "Tingkat Waste",
kpi_power: "Intensitas Daya",
kpi_eff_rt: "Efisiensi & Waktu Jalan",
kpi_waste_pwr: "Waste & Daya",
kpi_allin: "Biaya All-In / kg (Live)",
kpi_est_val: "Est. Nilai Output (Biaya)",
pwd_title: "Akses Terlindungi Sandi",
pwd_sub: "Modul sensitif memerlukan verifikasi sandi sebelum dibuka",
mod_dash: "Dasbor Eksekutif Utama",
mod_dash_desc: "Rekap tonase, OEE, efisiensi, dan grafik performa per line.",
enter_dash: "Masuk Dasbor",
mod_sim: "Kalkulator Simulasi What-If",
mod_sim_desc: "Simulasi kapasitas, target QC, dan proyeksi line.",
enter_sim: "Masuk Simulasi",
mod_hpp: "Kalkulator Biaya Produksi",
mod_hpp_desc: "Harga resin, biaya konversi/FOH, dan margin harga jual.",
enter_hpp: "Masuk Biaya Produksi",
open_mod_title: "Modul Operasional Terbuka",
open_mod_sub: "Akses langsung untuk tim produksi, QC, dan engineering",
tile_3l_sub: "Buat produk & ubah layer",
tile_5l_sub: "Buat produk & ubah layer",
tile_cat_sub: "Output 3L & 5L tersimpan + QC",
tile_cap_sub: "Data L1–L4 & trafo 1.730 kVA",
from_date: "Dari Tanggal",
to_date: "Sampai Tanggal",
line_filter: "Filter Line",
zone_a_title: "Dasbor Produksi, Kapasitas & Nilai Biaya",
zone_b_title: "Monitor Formulasi Live & Rincian Biaya / QC",
zone_b_meta: "Terhubung ke Formulasi & Biaya Produksi",
dash_t1: "1. Rincian Produksi & Estimasi Nilai Biaya per Produk",
dash_t2: "2. Ringkasan per Mesin",
dash_t3: "3. Lost Time, Downtime & Koordinator Shift",
dash_t4: "4. Spesifikasi Formulasi Aktif",
dash_t5: "5. Rincian Biaya & Prediksi QC (Live)",
col_product: "Produk Stretch Film",
col_qty: "Qty (Roll)",
col_nett_ton: "Netto (Ton)",
col_runtime: "Runtime (mnt)",
col_target_kg: "Target (kg)",
col_nett_kg: "Netto (kg)",
col_eff: "Efisiensi (%)",
col_waste: "Waste (%)",
col_cost_kg: "Biaya / kg",
col_est_val: "Est. Nilai (Rp)",
col_machine: "Mesin",
col_target_ton: "Target (Ton)",
col_dt_cat: "Kategori DT/LT",
col_coord: "Koordinator Shift",
chart_1: "Target vs Netto Aktual (kg) per Produk",
chart_2: "Efisiensi (%) per Produk",
sim_in_title: "1. Input Simulasi (Dapat Diubah)",
sim_line: "Line Mesin",
sim_layer: "Kalkulator Layer",
sim_recipe: "Jenis Blend Aktif",
sim_thick: "Tebal Film (µm)",
sim_width: "Lebar Roll (mm)",
sim_len: "Panjang Roll (m)",
sim_core: "Berat Core (kg)",
sim_margin: "Target Margin (%)",
sim_ppn: "Tarif PPN (%)",
sim_prod: "Nama Produk",
sim_res_title: "2. Hasil Simulasi (What-If)",
sim_cap: "Kapasitas Line Simulasi",
sim_allin: "Biaya All-In / kg",
sim_qc_title: "3. Simulator Target QC → Rekomendasi Blend",
rec_blend: "Rekomendasi Blend Optimal",
rec_resin: "Est. Resin Bersih",
rec_cost: "Est. Biaya All-In",
fin_metric: "Metrik Finansial",
fin_tag: "Margin / PPN",
hpp_kpi_resin: "Biaya Bahan Baku Bersih",
hpp_kpi_foh: "Biaya Konversi & FOH",
hpp_kpi_tot: "Total Biaya All-In / kg",
hpp_kpi_sell: "Harga Jual Akhir (+PPN 11%)",
hpp_a: "A. Harga Pembelian Bahan Baku & Aditif",
hpp_b: "B. Konversi & Factory Overhead (FOH)",
hpp_c: "C. Ringkasan Biaya All-In & Rekomendasi Harga",
cat_title: "Katalog Formula Tersimpan (3L ABC & 5L CABAC)",
dr_title: "Laporan Produksi & Kapasitas Harian — Divisi Stretch Film",
btn_add_log: "+ Tambah Log Shift",
dept_placeholder: "Disiapkan untuk konfigurasi berikutnya.",
pwd_enter: "Masukkan Sandi",
pwd_err: "Sandi salah!",
cancel: "Batal",
unlock: "Buka Kunci",
add_log_title: "Tambah Log Produksi Harian",
save_dr: "Simpan ke Laporan Harian"
}
};

const PAGE_META_I18N = {
en: {
"page-home": ["Welcome", "PT Surya Packaging Sentosa — Operations Summary (Non-Financial)"],
"page-dashboard": ["Master Executive Dashboard", "Production Monitoring, Efficiency, OEE & Live Cost"],
"page-simulasi": ["What-If Simulation Calculator", "Price Simulation, QC Targets & Financial Projection"],
"page-formulasi-3l": ["Formulation 3L (ABC)", "3-Layer Structure Setup, Create Product & Layer Modification"],
"page-formulasi-5l": ["Formulation 5L (CABAC)", "5-Layer Structure Setup, Create Product & Layer Modification"],
"page-hpp": ["Production Cost Calculator", "Raw Material Prices, Conversion/FOH & Price Recommendations"],
"page-database-qc": ["Formula Catalog", "Saved Outputs from Formulation 3L (ABC) & 5L (CABAC) + QC"],
"page-daily-report": ["Daily Production & Capacity Report", "Multi-Product Shift Logs, Lost Time, DT & Power"],
"page-kapasitas": ["Capacity & Specifications", "L1–L4 Line Database, 1.730 kVA Projection & XHD-65/90/65-1850 Specs"],
"page-ppic": ["PPIC Dept", "Production Planning & Inventory Control"],
"page-qc": ["QC Dept", "Quality Control Department"]
},
id: {
"page-home": ["Selamat Datang", "PT Surya Packaging Sentosa — Ringkasan Operasional (Non-Finansial)"],
"page-dashboard": ["Dasbor Eksekutif Utama", "Monitoring Produksi, Efisiensi, OEE & Biaya Live"],
"page-simulasi": ["Kalkulator Simulasi What-If", "Simulasi Harga, Target QC & Proyeksi Finansial"],
"page-formulasi-3l": ["Formulasi 3L (ABC)", "Pengaturan Struktur 3-Layer, Buat Produk & Ubah Layer"],
"page-formulasi-5l": ["Formulasi 5L (CABAC)", "Pengaturan Struktur 5-Layer, Buat Produk & Ubah Layer"],
"page-hpp": ["Kalkulator Biaya Produksi", "Harga Bahan Baku, Konversi/FOH & Rekomendasi Harga"],
"page-database-qc": ["Katalog Formula", "Output Tersimpan dari Formulasi 3L (ABC) & 5L (CABAC) + QC"],
"page-daily-report": ["Laporan Produksi & Kapasitas Harian", "Log Shift Multi-Produk, Lost Time, DT & Daya"],
"page-kapasitas": ["Kapasitas & Spesifikasi", "Database Line L1–L4, Proyeksi 1.730 kVA & Spesifikasi XHD-65/90/65-1850"],
"page-ppic": ["Dept PPIC", "Perencanaan & Pengendalian Produksi/Persediaan"],
"page-qc": ["Dept QC", "Departemen Kontrol Kualitas"]
}
};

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
lang: "en",
activeLayerKey: "3L",
drColumnGroup: "all",
modifyUnlocked: { "3L": false, "5L": false },
newProductDraft: { "3L": "", "5L": "" },
catalog: [
{ id: "3L|0. RnD Custom", name: "0. RnD Custom", layerKey: "3L", layerLabel: "3 Layer (ABC)", source: "Preset", shares: [0.25, 0.50, 0.25], matrix: cloneMatrix({ c4: [0.55, 0.50, 0.60], c6: [0.25, 0.25, 0.25], mlldpe: [0.15, 0.20, 0.15], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.05, 0.00] }), thickness: 17, output: 250, updatedAt: 1 },
...Object.entries(RECIPE_PRESETS).map(([name, m], idx) => ({
id: `3L|${name}`, name, layerKey: "3L", layerLabel: "3 Layer (ABC)", source: "Preset", shares: [0.25, 0.50, 0.25], matrix: cloneMatrix(m), thickness: 17, output: 250, updatedAt: 10 + idx
})),
{ id: "5L|0. RnD Custom", name: "0. RnD Custom", layerKey: "5L", layerLabel: "5 Layer (CABAC)", source: "Preset", shares: [0.223, 0.554, 0.223], matrix: cloneMatrix({ c4: [0.55, 0.50, 0.60], c6: [0.25, 0.25, 0.25], mlldpe: [0.15, 0.20, 0.15], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.05, 0.00] }), thickness: 17, output: 340, updatedAt: 20 },
...Object.entries(RECIPE_PRESETS).map(([name, m], idx) => ({
id: `5L|${name}`, name, layerKey: "5L", layerLabel: "5 Layer (CABAC)", source: "Preset", shares: [0.223, 0.554, 0.223], matrix: cloneMatrix(m), thickness: 17, output: 340, updatedAt: 30 + idx
}))
],
form3L: {
recipe: "1. Standard Hand (15-20 µm)",
output: 250, dieWidth: 1500, batchKg: 1000, thickness: 17, rollWidth: 500, grossRoll: 2.5, coreWeight: 0.4,
shares: [0.25, 0.50, 0.25], maxSafe: [78, 194, 78], screws: [65, 90, 65],
custom: cloneMatrix(RECIPE_PRESETS["1. Standard Hand (15-20 µm)"])
},
form5L: {
recipe: "5. Economy / Filler (17-25 µm)",
output: 340, dieWidth: 1500, batchKg: 1000, thickness: 17, rollWidth: 500, grossRoll: 2.5, coreWeight: 0.4,
shares: [0.223, 0.554, 0.223], maxSafe: [78, 194, 78], screws: [65, 90, 65],
custom: cloneMatrix(RECIPE_PRESETS["5. Economy / Filler (17-25 µm)"])
},
hpp: {
hoursMonth: 572, wastePct: 0.02, plnRate: 1115, kwLoad: 145, opCount: 12, opSalary: 4800000,
indirectCount: 5, indirectSalary: 6200000, maintMonth: 12500000, deprMonth: 45000000,
overheadMonth: 8500000, packagingPerRoll: 4200, includePackaging: false, targetMargin: 0.35
},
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
let lastClockDateKey = "";

function formatLiveDateTime(now = new Date()) {
const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n) => String(n).padStart(2, "0");
const offsetMin = -now.getTimezoneOffset();
const tzLabel = offsetMin === 420 ? "WIB" : offsetMin === 480 ? "WITA" : offsetMin === 540 ? "WIT" : `UTC${offsetMin >= 0 ? "+" : ""}${offsetMin / 60}`;
return `${days[now.getDay()]}, ${pad(now.getDate())} ${months[now.getMonth()]} ${now.getFullYear()} • ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())} ${tzLabel}`;
}

function startLiveClock() {
const el = document.getElementById("liveDateTimeText");
const tick = () => {
const now = new Date();
if (el) el.textContent = formatLiveDateTime(now);
const dateKey = getLocalTodayStr(now);
if (lastClockDateKey && lastClockDateKey !== dateKey) {
renderSidebarTonnage();
}
lastClockDateKey = dateKey;
};
tick();
if (liveClockTimer) clearInterval(liveClockTimer);
liveClockTimer = setInterval(tick, 1000);
}

const fmtRp = (n) => "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");
const fmtNum = (n, d = 0) => (Number(n) || 0).toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtPct = (n, d = 1) => fmtNum((Number(n) || 0) * 100, d) + "%";

function applyLanguage() {
const dict = I18N[state.lang] || I18N.en;
document.documentElement.lang = state.lang;
document.querySelectorAll("[data-i18n]").forEach((el) => {
const key = el.dataset.i18n;
if (dict[key]) el.textContent = dict[key];
});
const activePage = document.querySelector(".page.active")?.id || "page-home";
const [title, sub] = (PAGE_META_I18N[state.lang] || PAGE_META_I18N.en)[activePage] || ["Welcome", ""];
document.getElementById("topbarTitle").textContent = title;
document.getElementById("topbarSubtitle").textContent = sub;
}

/* ============================================================================
CATALOG & FORMULATION HELPERS
============================================================================ */
function getRecipesForLayer(layerKey) {
const fromCatalog = state.catalog.filter((c) => c.layerKey === layerKey).map((c) => c.name);
return [...new Set([...BASE_RECIPES, ...fromCatalog])];
}

function getCatalogItem(layerKey, name) {
return state.catalog.find((c) => c.layerKey === layerKey && c.name === name) || null;
}

function getCompositionMatrix(layerKey, formObj, recipeName) {
if (state.modifyUnlocked[layerKey] && recipeName === formObj.recipe) {
return formObj.custom;
}
const saved = getCatalogItem(layerKey, recipeName);
if (saved?.matrix) return saved.matrix;
if (recipeName === "0. RnD Custom") return formObj.custom;
return RECIPE_PRESETS[recipeName] || RECIPE_PRESETS["1. Standard Hand (15-20 µm)"];
}

async function saveCurrentFormToCatalog(layerKey, customName = null, sourceLabel = "Saved") {
const is3L = layerKey === "3L";
const formObj = is3L ? state.form3L : state.form5L;
const targetName = (customName || formObj.recipe || "").trim();
if (!targetName) return false;

const isEditing = !!state.modifyUnlocked[layerKey];
const matrixToSave = cloneMatrix(
isEditing ? formObj.custom : getCompositionMatrix(layerKey, formObj, formObj.recipe)
);
formObj.custom = cloneMatrix(matrixToSave);

const entry = {
id: `${layerKey}|${targetName}`,
name: targetName,
layerKey,
layerLabel: is3L ? "3 Layer (ABC)" : "5 Layer (CABAC)",
source: sourceLabel,
shares: [...formObj.shares],
matrix: matrixToSave,
thickness: Number(formObj.thickness) || 17,
output: Number(formObj.output) || (is3L ? 250 : 340),
updatedAt: Date.now()
};

const idx = state.catalog.findIndex((c) => c.id === entry.id);
if (idx >= 0) state.catalog[idx] = entry;
else state.catalog.push(entry);

formObj.recipe = targetName;
state.modifyUnlocked[layerKey] = false;
refreshAllCalculatedViews();

clearTimeout(saveConfigTimer);
saveConfigTimer = null;
const [catOk] = await Promise.all([
saveCatalogEntryToFirebase(entry),
saveConfigToFirebase(
state.lang === "id" ? `Pengaturan Formulasi (${layerKey})` : `Formulation Settings (${layerKey})`,
true
)
]);
return catOk;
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
if (el) el.textContent = unlockedPages[key] ? "🔓 Unlocked" : "🔒 Locked";
};
setBadge("homeBadgeDashboard", "page-dashboard");
setBadge("homeBadgeSimulasi", "page-simulasi");
setBadge("homeBadgeHpp", "page-hpp");
}

function openPageDirectly(target) {
document.querySelectorAll(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.page === target));
document.querySelectorAll(".page").forEach((p) => p.classList.toggle("active", p.id === target));

const [title, sub] = (PAGE_META_I18N[state.lang] || PAGE_META_I18N.en)[target] || ["Welcome", ""];
document.getElementById("topbarTitle").textContent = title;
document.getElementById("topbarSubtitle").textContent = sub;
document.getElementById("sidebar").classList.remove("open");

if (target === "page-dashboard") renderDashboard();
if (target === "page-simulasi") {
initSimulasiDropdown();
renderSimulasi();
}
if (target === "page-hpp") renderHppPage();
if (target === "page-database-qc") renderDatabaseQc();
}

function openPasswordModal(targetPage) {
pendingProtectedPage = targetPage;
const label = targetPage === "page-dashboard" ? "Dashboard" : targetPage === "page-simulasi" ? "Simulation Calculator" : "Production Cost";
document.getElementById("passwordModalTitle").textContent = `${label} Password`;
document.getElementById("passwordInput").value = "";
document.getElementById("passwordError").style.display = "none";
document.getElementById("passwordModal").classList.add("open");
document.getElementById("passwordInput").focus();
}

function closePasswordModal() {
pendingProtectedPage = null;
document.getElementById("passwordModal").classList.remove("open");
}

function navigateToPage(target) {
if (PROTECTED_PAGES.includes(target) && !unlockedPages[target]) {
openPasswordModal(target);
return;
}
openPageDirectly(target);
}

/* ============================================================================
FIRESTORE SYNC (RACE-SAFE & SANITIZED)
============================================================================ */
function setSyncStatus(text) {
const pillText = document.querySelector(".live-pill span:last-child");
if (pillText) pillText.textContent = text;
}

function getResinPricesPayload() {
return Object.fromEntries(RESIN_LIST.map((r) => [r.key, Number(r.price) || 0]));
}

function applyResinPricesFromCloud(prices) {
if (!prices) return;
RESIN_LIST.forEach((r) => {
const v = Number(prices[r.key]);
if (Number.isFinite(v) && prices[r.key] !== undefined && prices[r.key] !== null) {
r.price = v;
}
});
}

function syncStaticInputsFromState() {
const layerSel = document.getElementById("globalLayerSwitch");
if (layerSel) layerSel.value = state.activeLayerKey;
const langSel = document.getElementById("globalLangSwitch");
if (langSel) langSel.value = state.lang;
const hppHours = document.getElementById("hppHoursMonth");
if (hppHours && document.activeElement !== hppHours) hppHours.value = state.hpp.hoursMonth;
const hppWaste = document.getElementById("hppWastePct");
if (hppWaste && document.activeElement !== hppWaste) hppWaste.value = +(state.hpp.wastePct * 100).toFixed(2);
const hppPln = document.getElementById("hppPlnRate");
if (hppPln && document.activeElement !== hppPln) hppPln.value = state.hpp.plnRate;
const hppMargin = document.getElementById("hppTargetMargin");
if (hppMargin && document.activeElement !== hppMargin) hppMargin.value = +(state.hpp.targetMargin * 100).toFixed(2);
}

function syncDashDateRangeWithReports() {
if (userTouchedDashDateFilter || !state.dailyReports.length) return;
const fromEl = document.getElementById("dashDateFrom");
const toEl = document.getElementById("dashDateTo");
if (!fromEl || !toEl) return;

const dates = state.dailyReports.map((r) => r.date).filter(Boolean).sort();
if (!dates.length) return;
const earliest = dates[0];
const latest = dates[dates.length - 1];
if (!fromEl.value || earliest < fromEl.value) fromEl.value = earliest;
if (!toEl.value || latest > toEl.value) toEl.value = latest;
}

function scheduleSaveConfigToFirebase(label = "", silentSuccess = false) {
if (isApplyingRemote) return;
const defaultLabel = state.lang === "id" ? "Pengaturan Aplikasi" : "App Settings";
pendingConfigLabel = label || defaultLabel;
if (!silentSuccess) pendingConfigSilentSuccess = false;
hasPendingLocalConfig = true;

if (!db) {
hasPendingLocalConfig = false;
notifySaveError(
pendingConfigLabel,
state.lang === "id" ? "Firebase belum terhubung (Mode Lokal)." : "Firebase not connected (Local Mode)."
);
return;
}
clearTimeout(saveConfigTimer);
saveConfigTimer = setTimeout(() => {
saveConfigTimer = null;
const lbl = pendingConfigLabel;
const silent = pendingConfigSilentSuccess;
pendingConfigSilentSuccess = true;
saveConfigToFirebase(lbl, silent);
}, 250);
}

async function saveConfigToFirebase(label = "", silentSuccess = false) {
if (isApplyingRemote) return false;
const saveLabel = label || (state.lang === "id" ? "Pengaturan Aplikasi" : "App Settings");
if (!db) {
hasPendingLocalConfig = false;
notifySaveError(
saveLabel,
state.lang === "id" ? "Firebase belum terhubung (Mode Lokal)." : "Firebase not connected (Local Mode)."
);
return false;
}
if (typeof navigator !== "undefined" && !navigator.onLine) {
hasPendingLocalConfig = false;
setSyncStatus("Offline — Not Saved");
notifySaveError(
saveLabel,
state.lang === "id" ? "Perangkat sedang offline." : "Device is offline."
);
return false;
}

const writeTs = Date.now();
lastLocalConfigWriteAt = writeTs;
hasPendingLocalConfig = false;
activeConfigWrites++;

try {
setSyncStatus("Saving...");
const payload = sanitizeForFirestore({
activeLayerKey: state.activeLayerKey,
lang: state.lang,
resinPrices: getResinPricesPayload(),
form3L: state.form3L,
form5L: state.form5L,
hpp: state.hpp,
updatedAt: writeTs,
updatedBy: SESSION_CLIENT_ID
});
await writeWithTimeout(
db.collection("config").doc("app_settings").set(payload, { merge: true })
);
setSyncStatus("Firestore Synced");
if (!silentSuccess) notifySaveSuccess(saveLabel);
return true;
} catch (err) {
console.error(err);
setSyncStatus("Firestore Save Error");
notifySaveError(saveLabel, getFirebaseErrorReason(err));
return false;
} finally {
activeConfigWrites = Math.max(0, activeConfigWrites - 1);
if (hasPendingLocalConfig && !saveConfigTimer) {
const nextLabel = pendingConfigLabel;
const nextSilent = pendingConfigSilentSuccess;
pendingConfigSilentSuccess = true;
saveConfigToFirebase(nextLabel, nextSilent);
}
}
}

async function saveCatalogEntryToFirebase(entry) {
const saveLabel = state.lang === "id"
? `Formula "${entry.name}" (${entry.layerKey})`
: `Formula "${entry.name}" (${entry.layerKey})`;

if (!db) {
notifySaveError(
saveLabel,
state.lang === "id" ? "Firebase belum terhubung (Mode Lokal)." : "Firebase not connected (Local Mode)."
);
return false;
}
if (typeof navigator !== "undefined" && !navigator.onLine) {
setSyncStatus("Offline — Not Saved");
notifySaveError(
saveLabel,
state.lang === "id" ? "Perangkat sedang offline." : "Device is offline."
);
return false;
}
try {
setSyncStatus("Saving Formula...");
const docId = encodeURIComponent(entry.id).replace(/\./g, "%2E");
const payload = sanitizeForFirestore({ ...entry, updatedBy: SESSION_CLIENT_ID });
await writeWithTimeout(
db.collection("formula_catalog").doc(docId).set(payload, { merge: true })
);
setSyncStatus("Firestore Synced");
notifySaveSuccess(saveLabel);
return true;
} catch (err) {
console.error(err);
setSyncStatus("Formula Save Error");
notifySaveError(saveLabel, getFirebaseErrorReason(err));
return false;
}
}

async function saveDailyReportToFirebase(newEntry) {
const saveLabel = state.lang === "id"
? `Laporan Harian (${newEntry.spk || newEntry.date})`
: `Daily Report (${newEntry.spk || newEntry.date})`;

if (!db) {
notifySaveError(
saveLabel,
state.lang === "id" ? "Firebase belum terhubung (Mode Lokal)." : "Firebase not connected (Local Mode)."
);
return false;
}
if (typeof navigator !== "undefined" && !navigator.onLine) {
setSyncStatus("Offline — Not Saved");
notifySaveError(
saveLabel,
state.lang === "id" ? "Perangkat sedang offline." : "Device is offline."
);
return false;
}
try {
setSyncStatus("Saving Log...");
const payload = sanitizeForFirestore({ ...normalizeDailyReport(newEntry), createdAt: Date.now(), updatedBy: SESSION_CLIENT_ID });
await writeWithTimeout(
db.collection("daily_reports").add(payload)
);
setSyncStatus("Firestore Synced");
notifySaveSuccess(saveLabel);
return true;
} catch (err) {
console.error(err);
setSyncStatus("Log Save Error");
notifySaveError(saveLabel, getFirebaseErrorReason(err));
return false;
}
}

async function initFirebaseSync() {
if (!db) {
setSyncStatus("Local Mode");
showToast(
"warning",
state.lang === "id" ? "Mode Lokal (Tanpa Firebase)" : "Local Mode (No Firebase)",
state.lang === "id"
? "SDK Firebase tidak termuat. Perubahan tidak tersimpan ke cloud."
: "Firebase SDK not loaded. Changes will not be saved to cloud."
);
return;
}
try {
setSyncStatus("Connecting Firestore...");
const configRef = db.collection("config").doc("app_settings");
const reportsRef = db.collection("daily_reports");
const catalogRef = db.collection("formula_catalog");

const configSnap = await writeWithTimeout(configRef.get());
if (!configSnap.exists) {
const ts = Date.now();
lastLocalConfigWriteAt = ts;
await writeWithTimeout(configRef.set(sanitizeForFirestore({
activeLayerKey: state.activeLayerKey,
lang: state.lang,
resinPrices: getResinPricesPayload(),
form3L: state.form3L,
form5L: state.form5L,
hpp: state.hpp,
updatedAt: ts,
updatedBy: SESSION_CLIENT_ID
})));
notifySaveSuccess(state.lang === "id" ? "Inisialisasi Pengaturan Awal" : "Initial Settings Seed");
}

const reportsCheck = await writeWithTimeout(reportsRef.limit(1).get());
if (reportsCheck.empty) {
const batch = db.batch();
const baseTime = Date.now();
state.dailyReports.forEach((row, idx) => batch.set(reportsRef.doc(), sanitizeForFirestore({ ...normalizeDailyReport(row), createdAt: baseTime + idx })));
await writeWithTimeout(batch.commit());
notifySaveSuccess(state.lang === "id" ? "Inisialisasi Data Laporan Harian" : "Initial Daily Reports Seed");
}

configRef.onSnapshot((doc) => {
if (!doc.exists) return;
if (hasPendingLocalConfig || activeConfigWrites > 0) return;
const data = doc.data();
if (data.updatedBy === SESSION_CLIENT_ID && (Number(data.updatedAt) || 0) <= lastLocalConfigWriteAt) {
setSyncStatus("Firestore Synced");
return;
}
isApplyingRemote = true;
if (data.activeLayerKey) state.activeLayerKey = data.activeLayerKey;
if (data.lang) state.lang = data.lang;
if (data.resinPrices) applyResinPricesFromCloud(data.resinPrices);
if (data.form3L) {
const keepCustom3L = state.modifyUnlocked["3L"] ? cloneMatrix(state.form3L.custom) : null;
Object.assign(state.form3L, data.form3L, { custom: keepCustom3L || cloneMatrix(data.form3L.custom || state.form3L.custom) });
}
if (data.form5L) {
const keepCustom5L = state.modifyUnlocked["5L"] ? cloneMatrix(state.form5L.custom) : null;
Object.assign(state.form5L, data.form5L, { custom: keepCustom5L || cloneMatrix(data.form5L.custom || state.form5L.custom) });
}
if (data.hpp) Object.assign(state.hpp, data.hpp);
syncStaticInputsFromState();
refreshAllCalculatedViews();
isApplyingRemote = false;
setSyncStatus("Firestore Synced");
}, (err) => {
console.error(err);
setSyncStatus("Config Sync Error");
notifySaveError(state.lang === "id" ? "Sinkronisasi Pengaturan" : "Settings Sync", getFirebaseErrorReason(err));
});

catalogRef.onSnapshot((snap) => {
if (!snap.empty) {
const map = new Map(state.catalog.map((c) => [c.id, c]));
snap.forEach((doc) => {
const item = doc.data();
if (item?.id) map.set(item.id, item);
});
state.catalog = Array.from(map.values());
}
["3L", "5L"].forEach((lk) => {
if (!state.modifyUnlocked[lk]) {
const formObj = lk === "3L" ? state.form3L : state.form5L;
const saved = getCatalogItem(lk, formObj.recipe);
if (saved?.matrix) formObj.custom = cloneMatrix(saved.matrix);
}
});
refreshAllCalculatedViews();
}, (err) => {
console.error(err);
setSyncStatus("Catalog Sync Error");
notifySaveError(state.lang === "id" ? "Sinkronisasi Katalog Formula" : "Formula Catalog Sync", getFirebaseErrorReason(err));
});

reportsRef.onSnapshot((snapshot) => {
const rows = [];
snapshot.forEach((doc) => rows.push(normalizeDailyReport({ _id: doc.id, ...doc.data() })));
rows.sort((a, b) => (a.date || "").localeCompare(b.date || "") || (a.shift || 0) - (b.shift || 0) || (a.createdAt || 0) - (b.createdAt || 0));
state.dailyReports = rows;
syncDashDateRangeWithReports();
refreshAllCalculatedViews();
setSyncStatus("Firestore Synced");
}, (err) => {
console.error(err);
setSyncStatus("Reports Sync Error");
notifySaveError(state.lang === "id" ? "Sinkronisasi Laporan Harian" : "Daily Reports Sync", getFirebaseErrorReason(err));
});
} catch (err) {
console.error(err);
isApplyingRemote = false;
setSyncStatus("Local Mode (Check Rules)");
notifySaveError(state.lang === "id" ? "Koneksi Firestore" : "Firestore Connection", getFirebaseErrorReason(err));
}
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

const sumA = items.reduce((s, i) => s + i.a, 0);
const sumB = items.reduce((s, i) => s + i.b, 0);
const sumC = items.reduce((s, i) => s + i.c, 0);
const validComp = Math.abs(sumA - 1) < 0.001 && Math.abs(sumB - 1) < 0.001 && Math.abs(sumC - 1) < 0.001;

const layers = [0, 1, 2].map((idx) => {
const share = formObj.shares[idx];
const out = formObj.output * share;
const thick = formObj.thickness * share;
const safe = out <= formObj.maxSafe[idx];
return { screw: formObj.screws[idx], share, thick, out, maxSafe: formObj.maxSafe[idx], status: safe ? "SAFE" : "OVERLOAD" };
});

const shareTotal = sA + sB + sC;
const machineReady = Math.abs(shareTotal - 1) < 0.001 && formObj.output <= 350 && layers.every((l) => l.status === "SAFE");
return { recipe, items, wMap, resinNet, density, netRoll, gsm, lineSpeed, qc, sumA, sumB, sumC, validComp, layers, shareTotal, machineReady };
}

function calcFohAndHpp(layerKey, activeFormObj, outputOverride = null, wasteOverride = null, kwOverride = null) {
const f = calcFormulation(layerKey, activeFormObj);
const h = state.hpp;
const outAct = outputOverride || activeFormObj.output || 250;
const kwAct = kwOverride !== null ? kwOverride : h.kwLoad;
const wasteAct = wasteOverride !== null ? wasteOverride : h.wastePct;

const elecHr = kwAct * h.plnRate;
const elecMo = elecHr * h.hoursMonth;
const opMo = h.opCount * h.opSalary;
const indMo = h.indirectCount * h.indirectSalary;
const packKg = h.includePackaging ? h.packagingPerRoll / f.netRoll : 0;
const packHr = packKg * outAct;
const packMo = packHr * h.hoursMonth;

const rows = [
{ name: "1. Machine & Utility Power", param: kwAct, unit: "kW", mo: elecMo, hr: elecHr, kg: elecHr / outAct, note: "Avg load × PLN rate", editKey: "kwLoad" },
{ name: "2. Direct Operators (3 Shifts)", param: h.opCount, unit: "Staff", mo: opMo, hr: opMo / h.hoursMonth, kg: (opMo / h.hoursMonth) / outAct, note: "4 staff/shift × 3 shifts", editKey: "opCount" },
{ name: "3. Indirect Staff", param: h.indirectCount, unit: "Staff", mo: indMo, hr: indMo / h.hoursMonth, kg: (indMo / h.hoursMonth) / outAct, note: "Lead, QC, maint", editKey: "indirectCount" },
{ name: "4. Spare Parts, Oil & Maintenance", param: 1, unit: "Pkg", mo: h.maintMonth, hr: h.maintMonth / h.hoursMonth, kg: (h.maintMonth / h.hoursMonth) / outAct, note: "Screen mesh & heaters", editMoneyKey: "maintMonth" },
{ name: "5. Machine & Building Depreciation", param: 1, unit: "Pkg", mo: h.deprMonth, hr: h.deprMonth / h.hoursMonth, kg: (h.deprMonth / h.hoursMonth) / outAct, note: "Line & facility depreciation", editMoneyKey: "deprMonth" },
{ name: "6. Plant Overhead (Forklift/EHS/GA)", param: 1, unit: "Pkg", mo: h.overheadMonth, hr: h.overheadMonth / h.hoursMonth, kg: (h.overheadMonth / h.hoursMonth) / outAct, note: "Fuel, water, EHS & admin", editMoneyKey: "overheadMonth" },
{ name: "7. Packaging (Core + Carton/Roll)", param: h.packagingPerRoll, unit: "Rp/Roll", mo: packMo, hr: packHr, kg: packKg, note: "Packaging cost per roll", editKey: "packagingPerRoll" }
];

const totalMo = rows.reduce((s, r) => s + r.mo, 0);
const totalHr = rows.reduce((s, r) => s + r.hr, 0);
const totalKg = rows.reduce((s, r) => s + r.kg, 0);
const wasteKg = f.resinNet * (wasteAct / (1 - wasteAct));
const hppAllIn = f.resinNet + wasteKg + totalKg;
const sellExcl = hppAllIn / (1 - h.targetMargin);
const sellIncl = sellExcl * 1.11;
return { form: f, rows, totalMo, totalHr, totalKg, wasteKg, hppAllIn, sellExcl, sellIncl };
}

function getAllCatalogCalculations() {
return state.catalog.map((item) => {
const baseForm = item.layerKey === "3L" ? state.form3L : state.form5L;
const tempForm = {
...baseForm,
recipe: item.name,
shares: [...(item.shares || baseForm.shares)],
custom: cloneMatrix(item.matrix),
thickness: item.thickness || baseForm.thickness,
output: item.output || baseForm.output
};
const wasUnlocked = state.modifyUnlocked[item.layerKey];
state.modifyUnlocked[item.layerKey] = false;
const calc = calcFormulation(item.layerKey, tempForm, item.name);
state.modifyUnlocked[item.layerKey] = wasUnlocked;
return { ...item, calc };
});
}

function computeProductionMetrics(from, to, lineFilter) {
const allRows = state.dailyReports;
const filtered = allRows.filter((r) => (!from || r.date >= from) && (!to || r.date <= to) && (lineFilter === "ALL" || r.line === lineFilter));
let totQty = 0, totNett = 0, totTarget = 0, totRun = 0, totWaste = 0, totKwh = 0;
let ltProc = 0, ltCo = 0, dtMaint = 0, dtOther = 0;
let allLtProc = 0, allLtCo = 0, allDtMaint = 0, allDtOther = 0, allNett = 0;

allRows.forEach((r) => {
allNett += ((Number(r.gross) || 0) - (Number(r.core) || 0)) * (Number(r.qty) || 0);
allLtProc += Number(r.procLt) || 0; allLtCo += Number(r.coLt) || 0; allDtMaint += Number(r.maintDt) || 0; allDtOther += (Number(r.ordDt) || 0) + (Number(r.mpDt) || 0) + (Number(r.extDt) || 0);
});

const prodMap = Object.fromEntries(PRODUCT_CATALOG.map((p) => [p, { qty: 0, nett: 0, runtime: 0, target: 0, waste: 0 }]));
const coordMap = { "BUDI SANTOSO": 0, "HENDRI WIJAYA": 0, "RAYA KUSUMA": 0 };
const lineMap = { "Line 1": { nett: 0, target: 0 }, "Line 2": { nett: 0, target: 0 }, "Line 3": { nett: 0, target: 0 }, "Line 4": { nett: 0, target: 0 } };

filtered.forEach((r) => {
const nett = ((Number(r.gross) || 0) - (Number(r.core) || 0)) * (Number(r.qty) || 0);
const runtime = Number(r.runtime) || 0;
const target = 2000 * (runtime / 480);
totQty += Number(r.qty) || 0; totNett += nett; totTarget += target; totRun += runtime; totWaste += Number(r.waste) || 0; totKwh += nett * (Number(r.coeff) || 0);
ltProc += Number(r.procLt) || 0; ltCo += Number(r.coLt) || 0; dtMaint += Number(r.maintDt) || 0; dtOther += (Number(r.ordDt) || 0) + (Number(r.mpDt) || 0) + (Number(r.extDt) || 0);

const pName = String(r.product || "").trim();
if (pName) {
if (!prodMap[pName]) prodMap[pName] = { qty: 0, nett: 0, runtime: 0, target: 0, waste: 0 };
prodMap[pName].qty += Number(r.qty) || 0;
prodMap[pName].nett += nett;
prodMap[pName].runtime += runtime;
prodMap[pName].target += target;
prodMap[pName].waste += Number(r.waste) || 0;
}

const cName = String(r.coord || "").trim();
if (cName) {
coordMap[cName] = (coordMap[cName] || 0) + nett;
}

const lName = String(r.line || "").trim();
if (lName) {
if (!lineMap[lName]) lineMap[lName] = { nett: 0, target: 0 };
lineMap[lName].nett += nett;
lineMap[lName].target += target;
}
});

const totalDt = dtMaint + dtOther;
const totalScheduled = totRun + ltProc + ltCo + totalDt;
const eff = totTarget > 0 ? totNett / totTarget : 0;
const wastePct = totNett > 0 ? totWaste / totNett : 0;
const oee = (totalScheduled > 0 ? totRun / totalScheduled : 0) * eff * Math.max(0, 1 - wastePct);
const kwhPerTon = totNett > 0 ? totKwh / (totNett / 1000) : 0;
return { totQty, totNett, allNett, totTarget, totRun, totWaste, totKwh, totalDt, totalScheduled, eff, wastePct, oee, kwhPerTon, ltProc, ltCo, dtMaint, dtOther, allLtProc, allLtCo, allDtMaint, allDtOther, prodMap, coordMap, lineMap };
}

/* ============================================================================
RENDERERS
============================================================================ */
function renderSidebarTonnage() {
const now = new Date();
const pad = (n) => String(n).padStart(2, "0");
const yyyy = now.getFullYear();
const mm = pad(now.getMonth() + 1);
const dd = pad(now.getDate());
const dayNum = now.getDate();
const todayStr = `${yyyy}-${mm}-${dd}`;
const monthStartStr = `${yyyy}-${mm}-01`;

const monthsEn = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthsId = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const monthLabel = (state.lang === "id" ? monthsId : monthsEn)[now.getMonth()];

let todayNettKg = 0;
let mtdNettKg = 0;

state.dailyReports.forEach((r) => {
if (!r?.date) return;
const nettKg = ((Number(r.gross) || 0) - (Number(r.core) || 0)) * (Number(r.qty) || 0);
if (r.date === todayStr) todayNettKg += nettKg;
if (r.date >= monthStartStr && r.date <= todayStr) mtdNettKg += nettKg;
});

const lblToday = document.getElementById("sidebarTonTodayLabel");
const valToday = document.getElementById("sidebarTonToday");
const lblMtd = document.getElementById("sidebarTonMtdLabel");
const valMtd = document.getElementById("sidebarTonMtd");

if (lblToday) {
lblToday.textContent = state.lang === "id"
? `Hari Ini (${dayNum} ${monthLabel})`
: `Today (${dayNum} ${monthLabel})`;
}
if (valToday) valToday.textContent = `${fmtNum(todayNettKg / 1000, 2)} Ton`;

if (lblMtd) {
lblMtd.textContent = state.lang === "id"
? `Akumulasi (1–${dayNum} ${monthLabel})`
: `MTD (1–${dayNum} ${monthLabel})`;
}
if (valMtd) valMtd.textContent = `${fmtNum(mtdNettKg / 1000, 2)} Ton`;
}

function renderHomeMetrics() {
const from = document.getElementById("dashDateFrom").value;
const to = document.getElementById("dashDateTo").value;
const lineFilter = document.getElementById("dashLineFilter").value;
const m = computeProductionMetrics(from, to, lineFilter);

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

let chartTargetActual = null;
let chartEfficiency = null;

function renderDashboard() {
const from = document.getElementById("dashDateFrom").value;
const to = document.getElementById("dashDateTo").value;
const lineFilter = document.getElementById("dashLineFilter").value;
const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L;
const m = computeProductionMetrics(from, to, lineFilter);

const actualOutputHr = m.totRun > 0 ? (m.totNett / (m.totRun / 60)) : activeForm.output;
const actualKwLoad = m.totRun > 0 ? (m.totKwh / (m.totRun / 60)) : state.hpp.kwLoad;
const actualWastePct = m.totNett > 0 ? Math.min(0.5, m.totWaste / m.totNett) : state.hpp.wastePct;

const hppCalc = calcFohAndHpp(state.activeLayerKey, activeForm, actualOutputHr, actualWastePct, actualKwLoad);
const liveHpp = hppCalc.hppAllIn;
const dashMargin = 0.15;
const dashSellExcl = liveHpp / (1 - dashMargin);
const dashProfitKg = dashSellExcl - liveHpp;

const sidebarLayerEl = document.getElementById("sidebarActiveLayer");
if (sidebarLayerEl) sidebarLayerEl.textContent = state.activeLayerKey === "3L" ? "3 Layer (ABC)" : "5 Layer (CABAC)";
const sidebarHppEl = document.getElementById("sidebarActiveHpp");
if (sidebarHppEl) sidebarHppEl.textContent = `Cost: ${fmtRp(liveHpp)} / kg`;

const estValHpp = m.totNett * liveHpp;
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

const productKeys = Object.keys(m.prodMap);
document.getElementById("dashProductBody").innerHTML = productKeys.map((name) => {
const d = m.prodMap[name];
const pEff = d.target > 0 ? d.nett / d.target : 0;
const pWaste = d.nett > 0 ? d.waste / d.nett : 0;
const effClass = pEff >= 0.9 ? "pill-success" : pEff >= 0.75 ? "pill-warning" : "pill-danger";
return `<tr><td><strong>${name}</strong></td><td class="num">${fmtNum(d.qty)}</td><td class="num">${fmtNum(d.nett / 1000, 2)}</td><td class="num">${fmtNum(d.runtime)}</td><td class="num">${fmtNum(d.target)}</td><td class="num"><strong>${fmtNum(d.nett)}</strong></td><td class="num"><span class="pill ${effClass}">${fmtPct(pEff)}</span></td><td class="num">${fmtPct(pWaste, 2)}</td><td class="num">${fmtRp(liveHpp)}</td><td class="num"><strong>${fmtRp(d.nett * liveHpp)}</strong></td></tr>`;
}).join("");

document.getElementById("dashProductFoot").innerHTML = `<tr><td>TOTAL ${lineFilter === "ALL" ? "ALL LINES" : lineFilter.toUpperCase()}</td><td class="num">${fmtNum(m.totQty)}</td><td class="num">${fmtNum(m.totNett / 1000, 2)}</td><td class="num">${fmtNum(m.totRun)}</td><td class="num">${fmtNum(m.totTarget)}</td><td class="num">${fmtNum(m.totNett)}</td><td class="num">${fmtPct(m.eff)}</td><td class="num">${fmtPct(m.wastePct, 2)}</td><td class="num">${fmtRp(liveHpp)}</td><td class="num">${fmtRp(estValHpp)}</td></tr>`;
document.getElementById("dashMachineBody").innerHTML = Object.entries(m.lineMap).map(([ln, v]) => `<tr><td><strong>${ln}</strong></td><td class="num">${fmtNum(v.nett / 1000, 2)}</td><td class="num">${fmtNum(v.target / 1000, 2)}</td><td class="num">${fmtPct(v.target > 0 ? v.nett / v.target : 0)}</td></tr>`).join("");
document.getElementById("dashDtBody").innerHTML = [["Process (LT)", m.ltProc, m.allLtProc], ["Change Order (LT)", m.ltCo, m.allLtCo], ["Maintenance (DT)", m.dtMaint, m.allDtMaint], ["Order/MP/Ext (DT)", m.dtOther, m.allDtOther]].map(([lbl, mn, td]) => `<tr><td>${lbl}</td><td class="num">${fmtNum(mn)}</td><td class="num">${fmtNum(td)}</td><td class="num">${fmtPct(m.totalScheduled > 0 ? mn / m.totalScheduled : 0)}</td></tr>`).join("");
document.getElementById("dashCoordBody").innerHTML = Object.entries(m.coordMap).map(([c, v]) => `<tr><td>${c}</td><td class="num"><strong>${fmtNum(v)}</strong></td></tr>`).join("") + `<tr style="background:var(--burgundy-100);font-weight:800"><td>TOTAL</td><td class="num">${fmtNum(m.totNett)}</td></tr>`;

renderDashboardCharts(m.prodMap);

const f = hppCalc.form;
document.getElementById("dashSpecList").innerHTML = [["Active Layer", state.activeLayerKey === "3L" ? "3 Layer (ABC)" : "5 Layer (CABAC)"], ["Product Type", f.recipe], ["Film Thickness (µm)", `${activeForm.thickness} µm`], ["Roll Width (mm)", `${activeForm.rollWidth} mm`], ["Total Batch (kg)", `${fmtNum(activeForm.batchKg)} kg`], ["Core Weight (kg)", `${fmtNum(activeForm.coreWeight, 2)} kg`], ["Actual Total Output", `${fmtNum(actualOutputHr, 1)} kg/hr`], ["Target Margin", `${fmtPct(dashMargin)}`]].map(([k, v]) => `<div class="kv-row"><span>${k}</span><strong>${v}</strong></div>`).join("");
document.getElementById("dashLiveCostGrid").innerHTML = [["Net Resin Cost / kg", fmtRp(f.resinNet), false], ["Waste Cost / kg", fmtRp(hppCalc.wasteKg), false], ["Conv. Cost / FOH / kg", fmtRp(hppCalc.totalKg), false], ["All-In Cost / kg", fmtRp(liveHpp), true], ["All-In Cost / Roll", fmtRp(liveHpp * f.netRoll), false], ["Rec. Price (Excl. VAT)", fmtRp(dashSellExcl), true], ["Net Profit / kg", fmtRp(dashProfitKg), true], ["Daily Output (22h)", `${fmtNum(actualOutputHr * 22)} kg`, false], ["Net / Gross Roll", `${fmtNum(f.netRoll, 2)} / ${fmtNum(f.grossRoll, 2)} kg`, false], ["Opt. Stretch / Elong", `${f.qc.optStretch}% / ${f.qc.elongation}%`, false], ["Tensile / Dart Impact", `${f.qc.tensile} N / ${f.qc.dart} N`, false], ["Puncture / Peel Cling", `${f.qc.puncture} N / ${f.qc.peelCling} N`, false]].map(([k, v, hl]) => `<div class="mini-metric ${hl ? "highlight" : ""}"><span>${k}</span><strong>${v}</strong></div>`).join("");
}

function renderDashboardCharts(prodMap) {
const c1 = document.getElementById("chartTargetActual");
const c2 = document.getElementById("chartEfficiency");
if (!c1 || !c2 || typeof Chart === "undefined") return;

const shortMap = {
"Hand Roll Stretch Film (17µm)": "Hand Roll 17µm",
"Machine Roll Stretch Film (23µm)": "Machine Roll 23µm",
"Down-Gauge Film (12µm)": "Down-Gauge 12µm",
"Super Pre-Stretch Film (20µm)": "Super Pre-Stretch",
"Economy / Filler Film (18µm)": "Economy 18µm",
"Baby Roll Stretch Film (15µm)": "Baby Roll 15µm"
};
const productKeys = Object.keys(prodMap);
const shortLabels = productKeys.map((p) => shortMap[p] || p);
const targets = productKeys.map((p) => Math.round(prodMap[p].target));
const actuals = productKeys.map((p) => Math.round(prodMap[p].nett));
const effs = productKeys.map((p) => prodMap[p].target > 0 ? +((prodMap[p].nett / prodMap[p].target) * 100).toFixed(1) : 0);

if (chartTargetActual) chartTargetActual.destroy();
chartTargetActual = new Chart(c1, {
type: "bar",
data: { labels: shortLabels, datasets: [{ label: "Target (kg)", data: targets, backgroundColor: "#d9b4be", borderRadius: 6 }, { label: "Actual Nett (kg)", data: actuals, backgroundColor: "#7a1c35", borderRadius: 6 }] },
options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } }, scales: { y: { beginAtZero: true }, x: { grid: { display: false } } } }
});

if (chartEfficiency) chartEfficiency.destroy();
chartEfficiency = new Chart(c2, {
type: "bar",
data: { labels: shortLabels, datasets: [{ label: "Efficiency (%)", data: effs, backgroundColor: effs.map((v) => (v >= 90 ? "#0f766e" : v >= 75 ? "#932643" : "#b45309")), borderRadius: 6 }] },
options: { indexAxis: "y", responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, max: 120 }, y: { grid: { display: false } } } }
});
}

function initSimulasiDropdown() {
const sel = document.getElementById("simRecipe");
const layerEl = document.getElementById("simLayer");
if (!sel) return;
const prev = sel.value;
const simLayerKey = layerEl?.value?.startsWith("5") ? "5L" : "3L";
const names = getRecipesForLayer(simLayerKey);
sel.innerHTML = names.map((r) => `<option value="${r}">${r}</option>`).join("");
const defaultName = simLayerKey === "3L" ? state.form3L.recipe : state.form5L.recipe;
sel.value = names.includes(prev) ? prev : (names.includes(defaultName) ? defaultName : (names[1] || names[0] || ""));
}

function renderSimulasi() {
const lineName = document.getElementById("simLine").value;
const layerLabel = document.getElementById("simLayer").value;
const layerKey = layerLabel.startsWith("3") ? "3L" : "5L";
const recipe = document.getElementById("simRecipe").value;
const thick = parseFloat(document.getElementById("simThickness").value) || 17;
const width = parseFloat(document.getElementById("simWidth").value) || 500;
const length = parseFloat(document.getElementById("simLength").value) || 1500;
const core = parseFloat(document.getElementById("simCore").value) || 0.5;
const margin = (parseFloat(document.getElementById("simMargin").value) || 15) / 100;
const ppn = (parseFloat(document.getElementById("simPpn").value) || 11) / 100;

const lineObj = LINES_DB.find((l) => l.name === lineName) || LINES_DB[0];
const catalogCalc = getAllCatalogCalculations();
const matched = catalogCalc.find((d) => d.name === recipe && d.layerKey === layerKey)
|| catalogCalc.find((d) => d.layerKey === layerKey)
|| catalogCalc[1];
const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L;
const fohKg = calcFohAndHpp(state.activeLayerKey, activeForm, lineObj.activeOut).totalKg;
const wasteRate = lineObj.waste;
const resinNet = matched.calc.resinNet;
const hppAllIn = resinNet + resinNet * (wasteRate / (1 - wasteRate)) + fohKg;
const netRoll = (thick * width * length * matched.calc.density) / 1000000;
const grossRoll = netRoll + core;
const sellExcl = hppAllIn / (1 - margin);
const sellIncl = sellExcl * (1 + ppn);
const profitKg = sellExcl - hppAllIn;

document.getElementById("simActiveLineSpec").textContent = `${lineObj.status} — ${lineObj.model}`;
document.getElementById("simOutCap").textContent = `${fmtNum(lineObj.activeOut)} kg/h`;
document.getElementById("simOutCapSub").textContent = `Daily Output (22h): ${fmtNum(lineObj.activeOut * 22)} kg`;
document.getElementById("simOutHpp").textContent = fmtRp(hppAllIn);
document.getElementById("simOutResinSub").textContent = `Resin Net: ${fmtRp(resinNet)} / kg`;

document.getElementById("simResultGrid").innerHTML = [
["Net Weight / Roll", `${fmtNum(netRoll, 2)} kg`, false],
["Gross Weight (+Core)", `${fmtNum(grossRoll, 2)} kg`, false],
["Active Line Waste", fmtPct(wasteRate), false],
["Conv. Cost / FOH / kg", fmtRp(fohKg), false],
["All-In Cost / Roll", fmtRp(hppAllIn * netRoll), true],
["Output / Hour (Rolls)", `${fmtNum(netRoll > 0 ? lineObj.activeOut / netRoll : 0, 1)} Rolls`, false],
["Rec. Price (Excl. VAT)", fmtRp(sellExcl), true],
["Rec. Price (Excl. VAT) / Roll", fmtRp(sellExcl * netRoll), true],
["Net Profit / kg", fmtRp(profitKg), true],
["Blend Density", `${fmtNum(matched.calc.density, 3)} g/cm³`, false]
].map(([k, v, hl]) => `<div class="mini-metric ${hl ? "highlight" : ""}"><span>${k}</span><strong>${v}</strong></div>`).join("");

const tElong = parseFloat(document.getElementById("qcTargetElong").value) || 0;
const tTens = parseFloat(document.getElementById("qcTargetTensile").value) || 0;
const tDart = parseFloat(document.getElementById("qcTargetDart").value) || 0;
const tPunc = parseFloat(document.getElementById("qcTargetPuncture").value) || 0;
const tCling = parseFloat(document.getElementById("qcTargetCling").value) || 0;

const candidates = catalogCalc.filter((d) => d.layerKey === layerKey && d.calc.qc.elongation >= tElong && d.calc.qc.tensile >= tTens && d.calc.qc.dart >= tDart && d.calc.qc.puncture >= tPunc && d.calc.qc.peelCling >= tCling);
candidates.sort((a, b) => a.calc.resinNet - b.calc.resinNet);
const rec = candidates[0] || null;

if (rec) {
const recHpp = rec.calc.resinNet + rec.calc.resinNet * (wasteRate / (1 - wasteRate)) + fohKg;
document.getElementById("qcRecName").textContent = rec.name;
document.getElementById("qcRecResin").textContent = `${fmtRp(rec.calc.resinNet)} / kg`;
document.getElementById("qcRecHpp").textContent = `${fmtRp(recHpp)} / kg`;
} else {
document.getElementById("qcRecName").textContent = "Custom mLLDPE Required (Above catalog)";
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

function buildFormulasiQcRowsHtml(f, formObj) {
const qcRows = [
["Optimum Stretch", f.qc.optStretch, "%", "150 %", f.qc.optStretch >= 150 ? "PASS" : "LOW", `Density: ${fmtNum(f.density, 3)} g/cm³`],
["Elongation at Break", f.qc.elongation, "%", "> 180 %", f.qc.elongation >= 180 ? "PASS" : "LOW", `Net Roll: ${fmtNum(f.netRoll, 2)} kg`],
["Force at Break (Tensile)", f.qc.tensile, "N", "> 120 N", f.qc.tensile >= 120 ? "PASS" : "LOW", `Gross Roll: ${fmtNum(formObj.grossRoll, 2)} kg`],
["Dart Impact", f.qc.dart, "N", "> 12 N", f.qc.dart >= 12 ? "PASS" : "LOW", `Grammage: ${fmtNum(f.gsm, 2)} g/m²`],
["Puncture Resistance", f.qc.puncture, "N", "> 14 N", f.qc.puncture >= 14 ? "PASS" : "LOW", `Core: ${fmtNum(formObj.coreWeight, 2)} kg`],
["Peel Cling", f.qc.peelCling, "N", "0.20–0.50 N", f.qc.peelCling >= 0.2 && f.qc.peelCling <= 0.5 ? "IDEAL" : "CHECK", `Die Width: ${fmtNum(formObj.dieWidth)} mm`]
];
return qcRows.map(([n, v, u, ref, st, extra]) => `<tr><td><strong>${n}</strong></td><td class="num"><strong>${v}</strong></td><td>${u}</td><td>${ref}</td><td><span class="pill ${st === "PASS" || st === "IDEAL" ? "pill-success" : "pill-warning"}">${st}</span></td><td>${extra}</td></tr>`).join("");
}

function updateFormulasiLiveNumbers(layerKey) {
const is3L = layerKey === "3L";
const formObj = is3L ? state.form3L : state.form5L;
const f = calcFormulation(layerKey, formObj);

const machPill = document.getElementById(`formMachinePill_${layerKey}`);
if (machPill) {
machPill.className = `pill ${f.machineReady ? "pill-success" : "pill-danger"}`;
machPill.textContent = `Machine Status: ${f.machineReady ? "READY" : "CHECK LOAD / SHARE"}`;
}
f.layers.forEach((l, idx) => {
const tEl = document.getElementById(`formLayerThick_${layerKey}_${idx}`);
const oEl = document.getElementById(`formLayerOut_${layerKey}_${idx}`);
const sEl = document.getElementById(`formLayerLoad_${layerKey}_${idx}`);
if (tEl) tEl.textContent = fmtNum(l.thick, 2);
if (oEl) oEl.textContent = fmtNum(l.out, 1);
if (sEl) sEl.innerHTML = `<span class="pill ${l.status === "SAFE" ? "pill-success" : "pill-danger"}">${l.status}</span>`;
});
const speedEl = document.getElementById(`formLineSpeed_${layerKey}`);
if (speedEl) speedEl.textContent = `${fmtNum(f.lineSpeed, 1)} m/min`;
const shareTotEl = document.getElementById(`formShareTot_${layerKey}`);
if (shareTotEl) shareTotEl.textContent = fmtPct(f.shareTotal);
const thickTotEl = document.getElementById(`formThickTot_${layerKey}`);
if (thickTotEl) thickTotEl.textContent = `${fmtNum(formObj.thickness, 1)} µm`;
const outTotEl = document.getElementById(`formOutTot_${layerKey}`);
if (outTotEl) outTotEl.textContent = fmtNum(formObj.output, 1);
const readyTotEl = document.getElementById(`formReadyTot_${layerKey}`);
if (readyTotEl) readyTotEl.textContent = f.machineReady ? "READY" : "CHECK LOAD";

const compPill = document.getElementById(`formCompPill_${layerKey}`);
if (compPill) {
compPill.className = `pill ${f.validComp ? "pill-success" : "pill-danger"}`;
compPill.textContent = f.validComp ? "VALID COMPOSITION (100%)" : "CHECK ≠ 100%";
}
f.items.forEach((it) => {
const wEl = document.getElementById(`formMatWeighted_${layerKey}_${it.key}`);
const bEl = document.getElementById(`formMatBatch_${layerKey}_${it.key}`);
if (wEl) wEl.innerHTML = `<strong>${fmtPct(it.weighted)}</strong>`;
if (bEl) bEl.textContent = fmtNum(it.batchKg, 1);
});
const sumAEl = document.getElementById(`formSumA_${layerKey}`);
const sumBEl = document.getElementById(`formSumB_${layerKey}`);
const sumCEl = document.getElementById(`formSumC_${layerKey}`);
const sumWEl = document.getElementById(`formSumW_${layerKey}`);
const sumBatchEl = document.getElementById(`formSumBatch_${layerKey}`);
if (sumAEl) sumAEl.textContent = fmtPct(f.sumA);
if (sumBEl) sumBEl.textContent = fmtPct(f.sumB);
if (sumCEl) sumCEl.textContent = fmtPct(f.sumC);
if (sumWEl) sumWEl.textContent = fmtPct(f.items.reduce((s, i) => s + i.weighted, 0));
if (sumBatchEl) sumBatchEl.textContent = fmtNum(formObj.batchKg, 1);

const densPill = document.getElementById(`formDensityPill_${layerKey}`);
if (densPill) densPill.textContent = `Density: ${fmtNum(f.density, 3)} g/cm³`;
const qcBody = document.getElementById(`formQcBody_${layerKey}`);
if (qcBody) qcBody.innerHTML = buildFormulasiQcRowsHtml(f, formObj);

renderDashboard();
renderHppPage();
renderSimulasi();
renderDatabaseQc();
}

function renderFormulasiPage(layerKey) {
const is3L = layerKey === "3L";
const formObj = is3L ? state.form3L : state.form5L;
const container = document.getElementById(is3L ? "formulasi3LContainer" : "formulasi5LContainer");
if (!container) return;

const activeEl = document.activeElement;
const activeKey = activeEl?.dataset?.mat || activeEl?.dataset?.share || activeEl?.dataset?.prop || (activeEl?.id === `newProdName_${layerKey}` ? "draft" : null);
const activeLayerAttr = activeEl?.dataset?.f;

const recipeOptions = getRecipesForLayer(layerKey);
if (!recipeOptions.includes(formObj.recipe)) formObj.recipe = recipeOptions[0] || "1. Standard Hand (15-20 µm)";

const f = calcFormulation(layerKey, formObj);
const isEditing = !!state.modifyUnlocked[layerKey];
const activeMatrix = getCompositionMatrix(layerKey, formObj, formObj.recipe);

const layerNames = is3L
? ["Extruder A — Layer A (Cling / Outer)", "Extruder B — Layer B (Core Main)", "Extruder C — Layer C (Skin / Slip)"]
: ["Extruder A — Layer A (Cling Sub-Skin 2x)", "Extruder B — Layer B (Core Main)", "Extruder C — Layer C (Outer Skin 2x)"];

const sumA = RESIN_LIST.reduce((s, r) => s + (activeMatrix[r.key]?.[0] || 0), 0);
const sumB = RESIN_LIST.reduce((s, r) => s + (activeMatrix[r.key]?.[1] || 0), 0);
const sumC = RESIN_LIST.reduce((s, r) => s + (activeMatrix[r.key]?.[2] || 0), 0);
const compOk = Math.abs(sumA - 1) < 0.001 && Math.abs(sumB - 1) < 0.001 && Math.abs(sumC - 1) < 0.001;

container.innerHTML = `
<div style="display:flex;flex-direction:column;gap:20px;">
<div class="card">
<div class="card-header">
<div>
<h3>A. ${is3L ? "ABC (3-Layer)" : "CABAC (5-Layer)"} Structure &amp; Product Setup</h3>
<p class="muted">Select a saved product or create a new one and save to Formula Catalog</p>
</div>
<span class="pill ${f.machineReady ? "pill-success" : "pill-danger"}" id="formMachinePill_${layerKey}">Machine Status: ${f.machineReady ? "READY" : "CHECK LOAD / SHARE"}</span>
</div>

<div class="create-product-bar">
<input type="text" id="newProdName_${layerKey}" value="${state.newProductDraft[layerKey] || ""}" placeholder="New product name, e.g. Stretch Film 15µm Export..." style="flex:1;min-width:220px;" />
<button type="button" class="btn-primary" id="btnCreateSave_${layerKey}">+ Create &amp; Save to Catalog</button>
<button type="button" class="btn-ghost" id="btnSaveCurrent_${layerKey}">Save Active Product</button>
</div>

<div class="form-grid cols-4 mb-16">
<div class="field span-2">
<label>Select Product / Blend Type</label>
<select data-f="${layerKey}" data-prop="recipe">
${recipeOptions.map((r) => `<option value="${r}" ${r === formObj.recipe ? "selected" : ""}>${r}</option>`).join("")}
</select>
</div>
<div class="field"><label>Target Output (kg/hr)</label><input type="number" data-f="${layerKey}" data-prop="output" value="${formObj.output}" min="50" max="450" step="5" /></div>
<div class="field"><label>Film Thickness (µm)</label><input type="number" data-f="${layerKey}" data-prop="thickness" value="${formObj.thickness}" min="8" max="50" step="1" /></div>
<div class="field"><label>Die Width (mm)</label><input type="number" data-f="${layerKey}" data-prop="dieWidth" value="${formObj.dieWidth}" step="50" /></div>
<div class="field"><label>Roll Width (mm)</label><input type="number" data-f="${layerKey}" data-prop="rollWidth" value="${formObj.rollWidth}" step="10" /></div>
<div class="field"><label>Total Batch (kg)</label><input type="number" data-f="${layerKey}" data-prop="batchKg" value="${formObj.batchKg}" step="50" /></div>
<div class="field"><label>Gross / Core Weight (kg)</label><div style="display:flex;gap:6px;"><input type="number" style="width:50%" data-f="${layerKey}" data-prop="grossRoll" value="${formObj.grossRoll}" step="0.1" /><input type="number" style="width:50%" data-f="${layerKey}" data-prop="coreWeight" value="${formObj.coreWeight}" step="0.05" /></div></div>
</div>

<div class="table-wrap">
<table class="data-table">
<thead><tr><th>Extruder &amp; Layer Position</th><th class="num">Ø Screw</th><th class="num">Layer Share (%)</th><th class="num">Thickness (µm)</th><th class="num">Output (kg/h)</th><th class="num">Max Safe</th><th>Load</th><th class="num">Line Speed</th></tr></thead>
<tbody>
${f.layers.map((l, idx) => `
<tr>
<td><strong>${layerNames[idx]}</strong></td>
<td class="num">${l.screw}</td>
<td class="num"><input type="number" class="input-table" data-f="${layerKey}" data-share="${idx}" value="${(l.share * 100).toFixed(1)}" step="0.5" /></td>
<td class="num" id="formLayerThick_${layerKey}_${idx}">${fmtNum(l.thick, 2)}</td>
<td class="num" id="formLayerOut_${layerKey}_${idx}">${fmtNum(l.out, 1)}</td>
<td class="num">${fmtNum(l.maxSafe)}</td>
<td id="formLayerLoad_${layerKey}_${idx}"><span class="pill ${l.status === "SAFE" ? "pill-success" : "pill-danger"}">${l.status}</span></td>
${idx === 0 ? `<td class="num" id="formLineSpeed_${layerKey}" rowspan="3" style="vertical-align:middle;background:var(--burgundy-50);font-weight:800;color:var(--burgundy-900);">${fmtNum(f.lineSpeed, 1)} m/min</td>` : ""}
</tr>
`).join("")}
</tbody>
<tfoot><tr><td>TOTAL ${is3L ? "ABC" : "CABAC"}</td><td class="num">—</td><td class="num" id="formShareTot_${layerKey}">${fmtPct(f.shareTotal)}</td><td class="num" id="formThickTot_${layerKey}">${fmtNum(formObj.thickness, 1)} µm</td><td class="num" id="formOutTot_${layerKey}">${fmtNum(formObj.output, 1)}</td><td class="num">350</td><td colspan="2" id="formReadyTot_${layerKey}">${f.machineReady ? "READY" : "CHECK LOAD"}</td></tr></tfoot>
</table>
</div>
</div>

<div class="card">
<div class="card-header">
<div>
<h3>B. Resin &amp; Additive Composition (${is3L ? "3-Layer ABC" : "5-Layer CABAC"}) — ${formObj.recipe}</h3>
<p class="muted">${isEditing ? "Modify mode ACTIVE: edit Layer A/B/C %, then click Save to Catalog." : "Locked: click Modify to edit Layer A %, Layer B %, Layer C %."}</p>
</div>
<div class="toolbar-actions">
<span class="pill ${compOk ? "pill-success" : "pill-danger"}" id="formCompPill_${layerKey}">${compOk ? "VALID COMPOSITION (100%)" : "CHECK ≠ 100%"}</span>
${!isEditing
? `<button type="button" class="btn-ghost" id="btnModif_${layerKey}">✏️ Modify</button>`
: `<button type="button" class="btn-primary" id="btnSaveModif_${layerKey}">💾 Save to Catalog</button><button type="button" class="btn-ghost" id="btnCancelModif_${layerKey}">Cancel</button>`
}
</div>
</div>

<div class="table-wrap">
<table class="data-table">
<thead>
<tr>
<th>Resin / Additive Type</th>
<th class="num">Layer A %</th>
<th class="num">Layer B %</th>
<th class="num">Layer C %</th>
<th class="num">Weighted Batch</th>
<th class="num">Requirement (kg)</th>
</tr>
</thead>
<tbody>
${f.items.map((it) => `
<tr>
<td><strong>${it.name}</strong></td>
<td class="num"><input type="number" class="input-table ${isEditing ? "" : "locked-cell"}" ${isEditing ? "" : "disabled"} data-f="${layerKey}" data-mat="${it.key}:0" value="${(it.a * 100).toFixed(1)}" step="0.5" /></td>
<td class="num"><input type="number" class="input-table ${isEditing ? "" : "locked-cell"}" ${isEditing ? "" : "disabled"} data-f="${layerKey}" data-mat="${it.key}:1" value="${(it.b * 100).toFixed(1)}" step="0.5" /></td>
<td class="num"><input type="number" class="input-table ${isEditing ? "" : "locked-cell"}" ${isEditing ? "" : "disabled"} data-f="${layerKey}" data-mat="${it.key}:2" value="${(it.c * 100).toFixed(1)}" step="0.5" /></td>
<td class="num" id="formMatWeighted_${layerKey}_${it.key}"><strong>${fmtPct(it.weighted)}</strong></td>
<td class="num" id="formMatBatch_${layerKey}_${it.key}">${fmtNum(it.batchKg, 1)}</td>
</tr>
`).join("")}
</tbody>
<tfoot>
<tr>
<td>TOTAL COMPOSITION</td>
<td class="num" id="formSumA_${layerKey}">${fmtPct(sumA)}</td>
<td class="num" id="formSumB_${layerKey}">${fmtPct(sumB)}</td>
<td class="num" id="formSumC_${layerKey}">${fmtPct(sumC)}</td>
<td class="num" id="formSumW_${layerKey}">${fmtPct(f.items.reduce((s, i) => s + i.weighted, 0))}</td>
<td class="num" id="formSumBatch_${layerKey}">${fmtNum(formObj.batchKg, 1)}</td>
</tr>
</tfoot>
</table>
</div>
</div>

<div class="card">
<div class="card-header">
<div><h3>C. QC Prediction, Classification &amp; Blend Density</h3></div>
<span class="pill pill-burgundy" id="formDensityPill_${layerKey}">Density: ${fmtNum(f.density, 3)} g/cm³</span>
</div>
<div class="table-wrap">
<table class="data-table">
<thead><tr><th>QC Test Parameter</th><th class="num">Estimate</th><th>Unit</th><th>CoA Reference</th><th>Status</th><th>Roll Info</th></tr></thead>
<tbody id="formQcBody_${layerKey}">${buildFormulasiQcRowsHtml(f, formObj)}</tbody>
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

document.getElementById(`btnCreateSave_${layerKey}`)?.addEventListener("click", async () => {
const val = (state.newProductDraft[layerKey] || "").trim();
if (!val) {
showToast(
"warning",
state.lang === "id" ? "Nama Produk Kosong" : "Empty Product Name",
state.lang === "id" ? "Masukkan nama produk baru terlebih dahulu." : "Please enter a new product name first."
);
return;
}
state.newProductDraft[layerKey] = "";
await saveCurrentFormToCatalog(layerKey, val, "New Product");
});

document.getElementById(`btnSaveCurrent_${layerKey}`)?.addEventListener("click", async () => {
await saveCurrentFormToCatalog(layerKey, formObj.recipe, "Saved");
});

document.getElementById(`btnModif_${layerKey}`)?.addEventListener("click", () => {
formObj.custom = cloneMatrix(activeMatrix);
state.modifyUnlocked[layerKey] = true;
renderFormulasiPage(layerKey);
});

document.getElementById(`btnSaveModif_${layerKey}`)?.addEventListener("click", async () => {
await saveCurrentFormToCatalog(layerKey, formObj.recipe, "Modified");
});

document.getElementById(`btnCancelModif_${layerKey}`)?.addEventListener("click", () => {
state.modifyUnlocked[layerKey] = false;
formObj.custom = cloneMatrix(getCompositionMatrix(layerKey, formObj, formObj.recipe));
refreshAllCalculatedViews();
});

container.querySelectorAll("[data-prop]").forEach((el) => {
const prop = el.dataset.prop;
if (prop === "recipe") {
el.addEventListener("change", () => {
formObj.recipe = el.value;
state.modifyUnlocked[layerKey] = false;
const saved = getCatalogItem(layerKey, formObj.recipe);
if (saved) {
if (Array.isArray(saved.shares) && saved.shares.length === 3) formObj.shares = [...saved.shares];
if (saved.thickness) formObj.thickness = Number(saved.thickness) || formObj.thickness;
if (saved.output) formObj.output = Number(saved.output) || formObj.output;
}
formObj.custom = cloneMatrix(getCompositionMatrix(layerKey, formObj, formObj.recipe));
refreshAllCalculatedViews();
scheduleSaveConfigToFirebase(
state.lang === "id" ? `Produk Aktif ${layerKey}` : `Active Product ${layerKey}`
);
});
} else {
el.addEventListener("input", () => {
formObj[prop] = parseFloat(el.value) || 0;
updateFormulasiLiveNumbers(layerKey);
});
el.addEventListener("change", () => {
formObj[prop] = parseFloat(el.value) || 0;
updateFormulasiLiveNumbers(layerKey);
scheduleSaveConfigToFirebase(
state.lang === "id" ? `Parameter Formulasi ${layerKey}` : `Formulation ${layerKey} Parameters`
);
});
}
});

container.querySelectorAll("[data-share]").forEach((el) => {
const idx = parseInt(el.dataset.share, 10);
el.addEventListener("input", () => {
formObj.shares[idx] = (parseFloat(el.value) || 0) / 100;
updateFormulasiLiveNumbers(layerKey);
});
el.addEventListener("change", () => {
formObj.shares[idx] = (parseFloat(el.value) || 0) / 100;
updateFormulasiLiveNumbers(layerKey);
scheduleSaveConfigToFirebase(
state.lang === "id" ? `Layer Share ${layerKey}` : `Layer Share ${layerKey}`
);
});
});

container.querySelectorAll("[data-mat]").forEach((el) => {
const [key, idx] = el.dataset.mat.split(":");
const colIdx = parseInt(idx, 10);
const syncMat = () => {
formObj.custom[key][colIdx] = (parseFloat(el.value) || 0) / 100;
updateFormulasiLiveNumbers(layerKey);
};
el.addEventListener("input", syncMat);
el.addEventListener("change", syncMat);
});
}

function buildHppRecapRowsHtml(calc) {
const f = calc.form;
const recapRows = [
["1. Net Raw Material Cost", f.resinNet, calc.hppAllIn > 0 ? f.resinNet / calc.hppAllIn : 0, "Active resin blend cost", ""],
["2. Waste / Scrap Cost", calc.wasteKg, calc.hppAllIn > 0 ? calc.wasteKg / calc.hppAllIn : 0, `Waste ${fmtPct(state.hpp.wastePct)}`, ""],
["3. Conversion & FOH Cost", calc.totalKg, calc.hppAllIn > 0 ? calc.totalKg / calc.hppAllIn : 0, "Power, labor, maint & depreciation", ""],
["TOTAL ALL-IN COST", calc.hppAllIn, 1, "Production cost", "row-total"],
["REC. SELLING PRICE (EXCL. VAT)", calc.sellExcl, null, `Margin ${fmtPct(state.hpp.targetMargin)}`, "row-accent"],
["FINAL SELLING PRICE (+11% VAT)", calc.sellIncl, null, "Includes 11% VAT", "row-dark"]
];
return recapRows.map(([lbl, kg, pct, note, style]) => {
const bg = style === "row-total" ? "background:var(--burgundy-100);font-weight:800" : style === "row-accent" ? "background:var(--burgundy-50);font-weight:800" : style === "row-dark" ? "background:var(--burgundy-900);color:#fff;font-weight:800" : "";
const tdStyle = style === "row-dark" ? "color:#fff;" : "";
return `<tr style="${bg}"><td style="${tdStyle}"><strong>${lbl}</strong></td><td class="num" style="${tdStyle}"><strong>${fmtRp(kg)}</strong></td><td class="num" style="${tdStyle}"><strong>${fmtRp(kg * f.netRoll)}</strong></td><td class="num" style="${tdStyle}">${pct !== null ? fmtPct(pct) : "—"}</td><td style="${tdStyle}">${note}</td></tr>`;
}).join("");
}

function updateHppLiveNumbers() {
const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L;
const calc = calcFohAndHpp(state.activeLayerKey, activeForm);
const f = calc.form;

document.getElementById("hppSourceBadge").textContent = `Source: ${state.activeLayerKey === "3L" ? "3 Layer (ABC)" : "5 Layer (CABAC)"} — ${f.recipe}`;
document.getElementById("hppKpiResin").textContent = fmtRp(f.resinNet);
document.getElementById("hppKpiResinPct").textContent = `${fmtPct(calc.hppAllIn > 0 ? f.resinNet / calc.hppAllIn : 0)} of All-In Cost`;
document.getElementById("hppKpiFoh").textContent = fmtRp(calc.totalKg);
document.getElementById("hppKpiFohSub").textContent = `${fmtRp(calc.totalHr)} / hour`;
document.getElementById("hppKpiTotal").textContent = fmtRp(calc.hppAllIn);
document.getElementById("hppKpiRoll").textContent = `Per Roll (${fmtNum(f.netRoll, 2)} kg): ${fmtRp(calc.hppAllIn * f.netRoll)}`;
document.getElementById("hppKpiFinal").textContent = fmtRp(calc.sellIncl);
document.getElementById("hppKpiExcl").textContent = `Excl. VAT: ${fmtRp(calc.sellExcl)} / kg`;

f.items.forEach((it) => {
const cEl = document.getElementById(`hppResinCost_${it.key}`);
if (cEl) cEl.innerHTML = `<strong>${fmtRp(it.costPerKg)}</strong>`;
});
document.getElementById("hppResinFoot").innerHTML = `<tr><td>TOTAL NET RAW MATERIAL</td><td class="num">${fmtRp(f.resinNet)}</td><td class="num">${fmtPct(f.sumA)}</td><td class="num">${fmtPct(f.sumB)}</td><td class="num">${fmtPct(f.sumC)}</td><td class="num">100,0%</td><td class="num">${fmtRp(f.resinNet)}</td></tr>`;

calc.rows.forEach((r, idx) => {
const moEl = document.getElementById(`hppFohMo_${idx}`);
const hrEl = document.getElementById(`hppFohHr_${idx}`);
const kgEl = document.getElementById(`hppFohKg_${idx}`);
if (moEl && !r.editMoneyKey) moEl.textContent = fmtRp(r.mo);
if (hrEl) hrEl.textContent = fmtRp(r.hr);
if (kgEl) kgEl.innerHTML = `<strong>${fmtRp(r.kg)}</strong>`;
});
document.getElementById("hppFohFoot").innerHTML = `<tr><td>TOTAL CONVERSION &amp; FOH</td><td class="num">—</td><td>—</td><td class="num">${fmtRp(calc.totalMo)}</td><td class="num">${fmtRp(calc.totalHr)}</td><td class="num">${fmtRp(calc.totalKg)}</td><td>Total per kg active output</td></tr>`;
document.getElementById("hppRecapBody").innerHTML = buildHppRecapRowsHtml(calc);

renderDashboard();
renderSimulasi();
renderKapasitasPage();
}

function renderHppPage() {
const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L;
const calc = calcFohAndHpp(state.activeLayerKey, activeForm);
const f = calc.form;

document.getElementById("hppSourceBadge").textContent = `Source: ${state.activeLayerKey === "3L" ? "3 Layer (ABC)" : "5 Layer (CABAC)"} — ${f.recipe}`;
document.getElementById("hppKpiResin").textContent = fmtRp(f.resinNet);
document.getElementById("hppKpiResinPct").textContent = `${fmtPct(calc.hppAllIn > 0 ? f.resinNet / calc.hppAllIn : 0)} of All-In Cost`;
document.getElementById("hppKpiFoh").textContent = fmtRp(calc.totalKg);
document.getElementById("hppKpiFohSub").textContent = `${fmtRp(calc.totalHr)} / hour`;
document.getElementById("hppKpiTotal").textContent = fmtRp(calc.hppAllIn);
document.getElementById("hppKpiRoll").textContent = `Per Roll (${fmtNum(f.netRoll, 2)} kg): ${fmtRp(calc.hppAllIn * f.netRoll)}`;
document.getElementById("hppKpiFinal").textContent = fmtRp(calc.sellIncl);
document.getElementById("hppKpiExcl").textContent = `Excl. VAT: ${fmtRp(calc.sellExcl)} / kg`;

document.getElementById("hppResinBody").innerHTML = f.items.map((it) => `<tr><td><strong>${it.name}</strong></td><td class="num"><input type="number" class="input-table wide" data-resin-key="${it.key}" value="${it.price}" step="100" /></td><td class="num">${fmtPct(it.a)}</td><td class="num">${fmtPct(it.b)}</td><td class="num">${fmtPct(it.c)}</td><td class="num"><strong>${fmtPct(it.weighted)}</strong></td><td class="num" id="hppResinCost_${it.key}"><strong>${fmtRp(it.costPerKg)}</strong></td></tr>`).join("");
document.getElementById("hppResinFoot").innerHTML = `<tr><td>TOTAL NET RAW MATERIAL</td><td class="num">${fmtRp(f.resinNet)}</td><td class="num">${fmtPct(f.sumA)}</td><td class="num">${fmtPct(f.sumB)}</td><td class="num">${fmtPct(f.sumC)}</td><td class="num">100,0%</td><td class="num">${fmtRp(f.resinNet)}</td></tr>`;
document.getElementById("hppFohBody").innerHTML = calc.rows.map((r, idx) => `<tr><td><strong>${r.name}</strong></td><td class="num">${r.editKey ? `<input type="number" class="input-table" data-hpp-key="${r.editKey}" value="${r.param}" />` : fmtNum(r.param)}</td><td>${r.unit}</td><td class="num" id="hppFohMo_${idx}">${r.editMoneyKey ? `<input type="number" class="input-table wide" data-hpp-key="${r.editMoneyKey}" value="${r.mo}" step="500000" />` : fmtRp(r.mo)}</td><td class="num" id="hppFohHr_${idx}">${fmtRp(r.hr)}</td><td class="num" id="hppFohKg_${idx}"><strong>${fmtRp(r.kg)}</strong></td><td class="wrap-col">${r.note}</td></tr>`).join("");
document.getElementById("hppFohFoot").innerHTML = `<tr><td>TOTAL CONVERSION &amp; FOH</td><td class="num">—</td><td>—</td><td class="num">${fmtRp(calc.totalMo)}</td><td class="num">${fmtRp(calc.totalHr)}</td><td class="num">${fmtRp(calc.totalKg)}</td><td>Total per kg active output</td></tr>`;
document.getElementById("hppRecapBody").innerHTML = buildHppRecapRowsHtml(calc);

document.querySelectorAll("[data-resin-key]").forEach((el) => {
el.addEventListener("input", () => {
const target = RESIN_LIST.find((r) => r.key === el.dataset.resinKey);
if (target) target.price = parseFloat(el.value) || 0;
updateHppLiveNumbers();
});
el.addEventListener("change", () => {
const target = RESIN_LIST.find((r) => r.key === el.dataset.resinKey);
if (target) target.price = parseFloat(el.value) || 0;
updateHppLiveNumbers();
scheduleSaveConfigToFirebase(
state.lang === "id" ? "Harga Bahan Baku (Resin)" : "Raw Material Price (Resin)"
);
});
});
document.querySelectorAll("[data-hpp-key]").forEach((el) => {
el.addEventListener("input", () => {
state.hpp[el.dataset.hppKey] = parseFloat(el.value) || 0;
updateHppLiveNumbers();
});
el.addEventListener("change", () => {
state.hpp[el.dataset.hppKey] = parseFloat(el.value) || 0;
updateHppLiveNumbers();
scheduleSaveConfigToFirebase(
state.lang === "id" ? "Parameter Biaya Konversi / FOH" : "Conversion / FOH Parameter"
);
});
});
}

function renderDatabaseQc() {
const layerFilter = document.getElementById("dbLayerFilter").value;
const q = document.getElementById("dbSearch").value.toLowerCase();
const rows = getAllCatalogCalculations().filter((d) => (layerFilter === "ALL" || d.layerLabel === layerFilter) && (!q || d.name.toLowerCase().includes(q) || d.layerLabel.toLowerCase().includes(q) || d.source.toLowerCase().includes(q)));
document.getElementById("catalogSubtitle").textContent = `${rows.length} saved formulas (3L ABC & 5L CABAC) — synced with Formulation 3L & 5L`;

document.getElementById("dbRecipeBody").innerHTML = rows.map((d) => `
<tr>
<td><strong>${d.name}</strong></td>
<td><span class="pill ${d.layerKey === "3L" ? "pill-burgundy" : "pill-info"}">${d.layerLabel}</span></td>
<td><span class="pill pill-burgundy">${d.source}</span></td>
<td class="num">${fmtPct(d.calc.wMap.c4)}</td>
<td class="num">${fmtPct(d.calc.wMap.c6)}</td>
<td class="num">${fmtPct(d.calc.wMap.mlldpe)}</td>
<td class="num">${fmtPct(d.calc.wMap.cling)}</td>
<td class="num">${fmtPct(d.calc.wMap.filler)}</td>
<td class="num">${fmtNum(d.calc.density, 3)}</td>
<td class="num">${d.calc.qc.optStretch}%</td>
<td class="num">${d.calc.qc.elongation}%</td>
<td class="num">${d.calc.qc.tensile} N</td>
<td class="num">${d.calc.qc.dart} N</td>
<td class="num">${d.calc.qc.puncture} N</td>
<td class="num">${d.calc.qc.peelCling} N</td>
<td><button type="button" class="btn-ghost btn-sm" data-load-catalog="${d.id}">Load</button></td>
</tr>
`).join("");

document.querySelectorAll("[data-load-catalog]").forEach((btn) => {
btn.addEventListener("click", () => {
const item = state.catalog.find((c) => c.id === btn.dataset.loadCatalog);
if (!item) return;
const formObj = item.layerKey === "3L" ? state.form3L : state.form5L;
formObj.recipe = item.name;
if (Array.isArray(item.shares) && item.shares.length === 3) formObj.shares = [...item.shares];
if (item.thickness) formObj.thickness = Number(item.thickness) || formObj.thickness;
if (item.output) formObj.output = Number(item.output) || formObj.output;
formObj.custom = cloneMatrix(item.matrix);
state.modifyUnlocked[item.layerKey] = false;
refreshAllCalculatedViews();
scheduleSaveConfigToFirebase(
state.lang === "id" ? `Muat Formula "${item.name}" (${item.layerKey})` : `Load Formula "${item.name}" (${item.layerKey})`
);
openPageDirectly(item.layerKey === "3L" ? "page-formulasi-3l" : "page-formulasi-5l");
});
});
}

function renderDailyReport() {
const shiftFilter = document.getElementById("drShiftFilter").value;
const group = state.drColumnGroup;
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
applyLanguage();
initSimulasiDropdown();
renderSidebarTonnage();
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
document.querySelectorAll(".nav-item").forEach((btn) => btn.addEventListener("click", () => navigateToPage(btn.dataset.page)));
document.querySelectorAll("[data-jump]").forEach((btn) => btn.addEventListener("click", () => navigateToPage(btn.dataset.jump)));

document.getElementById("btnHomeUnlockDashboard")?.addEventListener("click", () => navigateToPage("page-dashboard"));
document.getElementById("btnHomeOpenDashboard")?.addEventListener("click", () => navigateToPage("page-dashboard"));
document.getElementById("btnHomeOpenSimulasi")?.addEventListener("click", () => navigateToPage("page-simulasi"));
document.getElementById("btnHomeOpenSimulasiCard")?.addEventListener("click", () => navigateToPage("page-simulasi"));
document.getElementById("btnHomeOpenHpp")?.addEventListener("click", () => navigateToPage("page-hpp"));

document.getElementById("closePasswordModal").addEventListener("click", closePasswordModal);
document.getElementById("cancelPasswordModal").addEventListener("click", closePasswordModal);
document.getElementById("passwordForm").addEventListener("submit", (e) => {
e.preventDefault();
const val = document.getElementById("passwordInput").value;
if (val === MENU_PASSWORD && pendingProtectedPage) {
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

document.getElementById("globalLangSwitch").addEventListener("change", (e) => {
state.lang = e.target.value;
refreshAllCalculatedViews();
scheduleSaveConfigToFirebase(state.lang === "id" ? "Pengaturan Bahasa" : "Language Setting");
});

document.getElementById("globalLayerSwitch").addEventListener("change", (e) => {
state.activeLayerKey = e.target.value;
refreshAllCalculatedViews();
scheduleSaveConfigToFirebase(state.lang === "id" ? "Layer Aktif Global" : "Active Global Layer");
});

["dashDateFrom", "dashDateTo", "dashLineFilter"].forEach((id) => {
document.getElementById(id).addEventListener("change", () => {
if (id === "dashDateFrom" || id === "dashDateTo") userTouchedDashDateFilter = true;
renderHomeMetrics();
renderDashboard();
});
});

document.getElementById("simLayer").addEventListener("change", () => {
initSimulasiDropdown();
renderSimulasi();
});

["simLine", "simRecipe", "simThickness", "simWidth", "simLength", "simCore", "simMargin", "simPpn", "simProductName", "qcTargetElong", "qcTargetTensile", "qcTargetDart", "qcTargetPuncture", "qcTargetCling"].forEach((id) => {
document.getElementById(id).addEventListener("input", renderSimulasi);
document.getElementById(id).addEventListener("change", renderSimulasi);
});

document.getElementById("hppHoursMonth").addEventListener("input", (e) => { state.hpp.hoursMonth = parseFloat(e.target.value) || 572; updateHppLiveNumbers(); });
document.getElementById("hppHoursMonth").addEventListener("change", (e) => { state.hpp.hoursMonth = parseFloat(e.target.value) || 572; updateHppLiveNumbers(); scheduleSaveConfigToFirebase(state.lang === "id" ? "Jam Kerja / Bulan (FOH)" : "Hours/Month (FOH)"); });
document.getElementById("hppWastePct").addEventListener("input", (e) => { state.hpp.wastePct = (parseFloat(e.target.value) || 0) / 100; updateHppLiveNumbers(); });
document.getElementById("hppWastePct").addEventListener("change", (e) => { state.hpp.wastePct = (parseFloat(e.target.value) || 0) / 100; updateHppLiveNumbers(); scheduleSaveConfigToFirebase(state.lang === "id" ? "Persentase Waste (FOH)" : "Waste Percentage (FOH)"); });
document.getElementById("hppPlnRate").addEventListener("input", (e) => { state.hpp.plnRate = parseFloat(e.target.value) || 1115; updateHppLiveNumbers(); });
document.getElementById("hppPlnRate").addEventListener("change", (e) => { state.hpp.plnRate = parseFloat(e.target.value) || 1115; updateHppLiveNumbers(); scheduleSaveConfigToFirebase(state.lang === "id" ? "Tarif PLN (FOH)" : "PLN Rate (FOH)"); });
document.getElementById("hppTargetMargin").addEventListener("input", (e) => { state.hpp.targetMargin = (parseFloat(e.target.value) || 15) / 100; updateHppLiveNumbers(); });
document.getElementById("hppTargetMargin").addEventListener("change", (e) => { state.hpp.targetMargin = (parseFloat(e.target.value) || 15) / 100; updateHppLiveNumbers(); scheduleSaveConfigToFirebase(state.lang === "id" ? "Target Margin (HPP)" : "Target Margin (Cost)"); });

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
const mrDateEl = document.getElementById("mrDate");
if (mrDateEl) mrDateEl.value = getLocalTodayStr();
modal.classList.add("open");
});
document.getElementById("closeReportModal").addEventListener("click", () => modal.classList.remove("open"));
document.getElementById("cancelReportModal").addEventListener("click", () => modal.classList.remove("open"));

document.getElementById("addReportForm").addEventListener("submit", async (e) => {
e.preventDefault();
const submitBtn = e.target.querySelector('button[type="submit"]');
const origBtnText = submitBtn ? submitBtn.textContent : "";
if (submitBtn) {
submitBtn.disabled = true;
submitBtn.textContent = state.lang === "id" ? "Menyimpan..." : "Saving...";
}

const newReport = normalizeDailyReport({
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
});

const saved = await saveDailyReportToFirebase(newReport);

if (submitBtn) {
submitBtn.disabled = false;
submitBtn.textContent = origBtnText;
}

if (!saved) return;

if (!db) state.dailyReports.push(newReport);
modal.classList.remove("open");
const toEl = document.getElementById("dashDateTo");
if (toEl && (!toEl.value || newReport.date > toEl.value)) {
toEl.value = newReport.date;
}
refreshAllCalculatedViews();
});

window.addEventListener("beforeunload", (e) => {
if (saveConfigTimer) {
clearTimeout(saveConfigTimer);
saveConfigTimer = null;
saveConfigToFirebase(pendingConfigLabel, true);
}
if (hasPendingLocalConfig || activeConfigWrites > 0) {
e.preventDefault();
e.returnValue = "";
}
});
}

document.addEventListener("DOMContentLoaded", () => {
setupEvents();
startLiveClock();
refreshAllCalculatedViews();
initFirebaseSync();
});
