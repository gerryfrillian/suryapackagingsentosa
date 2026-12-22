/* ============================================================================
   PT SURYA PACKAGING SENTOSA — PRODUCTION & COST WEB SYSTEM
   Integrated MES: Formulation Simulation 3L&5L, Production Cost Report (3 Pts
   + Per-Table Filters), Customer Margin Master, Pure Price Cost Reference,
   Daily Report (Create/Modify/Delete), PPIC Planning, Manual FG ACC & Firestore
   >>> BAGIAN 1 / 2 <<<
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
let userTouchedCrDateFilter = false;
let pendingDeleteCatalogId = null;
let pendingRenameCatalogId = null;
let pendingDeleteReport = null;
let chartTargetActual = null;
let chartEfficiency = null;
let chartCostReportPeriod = null;
let chartCostReportProduct = null;
const SESSION_CLIENT_ID = "cli_" + Math.random().toString(36).slice(2, 10) + "_" + Date.now();

if (typeof firebase !== "undefined") {
  if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
  db = firebase.firestore();
}

/* ============================================================================
   FIREBASE SAVE NOTIFICATION (TOAST UI — SELF-CONTAINED)
============================================================================ */
const FIREBASE_WRITE_TIMEOUT_MS = 15000;
const MAX_LINE_SPEED_MPM = 150;
const FIRESTORE_BATCH_LIMIT = 400;

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function makeSafeDocId(rawId) {
  return encodeURIComponent(String(rawId || "")).replace(/\./g, "%2E");
}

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

function notifyDeleteSuccess(label) {
  const title = state.lang === "id" ? "Terhapus dari Firebase" : "Deleted from Firebase";
  const msg = state.lang === "id"
    ? `${label} berhasil dihapus dari Firestore & disinkronkan.`
    : `${label} successfully deleted from Firestore & synced.`;
  showToast("success", title, msg);
}

function notifySaveError(label, reason) {
  const title = state.lang === "id" ? "Gagal Sinkron Firebase" : "Firebase Sync Failed";
  const msg = state.lang === "id"
    ? `${label} gagal diproses: ${reason}`
    : `${label} failed: ${reason}`;
  showToast("error", title, msg);
}

function getLocalTodayStr(now = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/* ============================================================================
   I18N & CONSTANTS
============================================================================ */
const I18N = {
  en: {
    menu_home_access: "Home & Access",
    nav_home: "Home",
    menu_prod_dept: "Production Dept",
    sub_exec_sim: "Executive & Costing",
    nav_dashboard: "Dashboard",
    nav_form_sim: "Formulation Simulation 3L&5L",
    nav_cost_report: "Production Cost Report",
    nav_cust_margin: "Customer Margin",
    sub_ops_specs: "Catalog, Operations & Specs",
    nav_catalog: "Formula Catalog",
    nav_daily: "Daily Report",
    nav_hpp_ref: "Production Cost Reference",
    nav_kapasitas: "Capacity & Specs",
    menu_ppic_dept: "PPIC Dept",
    nav_ppic_planning: "Planning Production",
    nav_ppic_rm: "Raw Material Stock",
    nav_ppic_aux: "Bahan Pembantu",
    nav_ppic_fg: "Finish Good Stock",
    nav_ppic_tech: "Gudang Teknik",
    menu_qc_dept: "QC Dept",
    nav_qc_home: "QC Overview",
    badge_portal: "OPERATIONAL PORTAL",
    hero_title: 'Welcome!-"Wrapping Your Trust"',
    hero_tagline: '"Manufacturing Executive System"',
    btn_open_dash: "🔒 Open Dashboard",
    btn_open_sim: "🔒 Formulation Simulation 3L&5L",
    btn_input_dr: "Input Daily Report",
    est_oee: "Estimated OEE",
    kpi_nett_period: "Actual Nett (Period)",
    kpi_eff: "Production Efficiency",
    kpi_waste: "Waste Rate",
    kpi_power: "Power Intensity",
    kpi_eff_rt: "Efficiency & Runtime",
    kpi_waste_pwr: "Waste & Power",
    kpi_allin: "All-In Cost / kg (Live)",
    kpi_est_val: "Est. Output Value (Cost)",
    from_date: "From Date",
    to_date: "To Date",
    line_filter: "Line Filter",
    zone_a_title: "Production, Capacity & Cost Value Dashboard",
    dash_t1: "1. Production Breakdown & Estimated Cost Value by Product",
    dash_t2: "2. Summary by Machine",
    dash_t3: "3. Lost Time, Downtime & Shift Coordinator",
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
    sim_layer_select: "Layer Structure Mode",
    sim_line: "Machine Line",
    sim_line_spec_lbl: "Active Line Spec",
    sim_res_title: "D. Simulation Results (Synced with Production Cost Reference)",
    sim_qc_title: "E. QC Target Simulator → Blend Recommendation",
    rec_blend: "Recommended Optimal Blend",
    rec_resin: "Est. Resin Net",
    rec_cost: "Est. All-In Cost",
    fin_metric: "Financial Metric",
    fin_tag: "Margin / VAT",
    cr_period_mode: "Report Granularity",
    cr_job_filter: "PPIC Job Order",
    btn_manage_margin: "Set Customer Margin",
    cr_kpi_ton: "Actual Output (DR)",
    cr_kpi_resin: "Actual Resin + Waste Cost",
    cr_kpi_foh: "Actual Conversion & FOH",
    cr_kpi_hpp: "Total Actual HPP Out",
    cr_kpi_profit: "Est. Gross Profit (Actual)",
    cr_kpi_nett_profit: "Nett Profit Total (Actual)",
    cr_t1: "1. Actual Cost & Profit Summary by Period",
    cr_t2: "2. Actual Cost & Profit Breakdown by Product & PPIC Job Order",
    cr_t3: "3. Detailed Conversion Cost & FOH Breakdown by Period",
    cr_chart_1: "Actual HPP vs Est. Profit by Period",
    cr_chart_2: "Actual Tonnage (Ton) by Product Type",
    cm_title: "Customer & Product Margin Matrix",
    hpp_a: "A. Raw Material & Additive Purchase Prices",
    hpp_b: "B. Conversion & Factory Overhead (FOH) Reference",
    hpp_b_sub: "Pure unit cost & rate reference (Power/Ampere, Per-Person Manpower OS/HL1/HL2, Fixed Monthly FOH & Packaging/Roll)",
    cat_title: "Saved Formula Catalog (3L ABC & 5L CABAC)",
    dr_title: "Daily Production & Capacity Report — Stretch Film Division",
    btn_add_log: "+ Add Shift Log",
    ppic_kpi_sl: "KPI Service Level (OTD)",
    ppic_kpi_total: "Total Job Orders",
    ppic_kpi_late: "Delayed / Late Orders",
    ppic_kpi_shortage: "Remaining Shortage (Rolls)",
    ppic_plan_title: "Production Schedule & Job Order Control",
    dept_placeholder: "Reserved for future configuration.",
    pwd_enter: "Enter Password",
    pwd_err: "Incorrect password!",
    cancel: "Cancel",
    unlock: "Unlock",
    ren_cat_title: "Edit Product / Formula Name",
    ren_cat_desc: "The updated product name will sync automatically across Formula Catalog, Formulation Simulation 3L&5L, Production Cost Reference, Dashboard, and Firestore.",
    ren_cat_label: "New Product / Blend Name",
    save_name: "Save Name",
    del_cat_title: "Delete Formula from Firebase",
    del_cat_desc: "Are you sure you want to permanently delete this formula from Firestore? It will also be removed from Formulation Simulation and Dashboard dropdowns.",
    del_dr_title: "Delete Daily Report Log",
    del_dr_desc: "Are you sure you want to permanently delete this Daily Report log from Firestore? Dashboard, Production Cost Report, and PPIC Job Orders will automatically re-sync.",
    confirm_delete: "Delete Permanently",
    add_log_title: "Add Daily Production Log",
    save_dr: "Save to Daily Report"
  },
  id: {
    menu_home_access: "Beranda & Akses",
    nav_home: "Beranda",
    menu_prod_dept: "Dept Produksi",
    sub_exec_sim: "Eksekutif & Biaya",
    nav_dashboard: "Dasbor",
    nav_form_sim: "Formulation Simulation 3L&5L",
    nav_cost_report: "Production Cost Report",
    nav_cust_margin: "Customer Margin",
    sub_ops_specs: "Katalog, Operasional & Spek",
    nav_catalog: "Katalog Formula",
    nav_daily: "Laporan Harian",
    nav_hpp_ref: "Production Cost Reference",
    nav_kapasitas: "Kapasitas & Spesifikasi",
    menu_ppic_dept: "Dept PPIC",
    nav_ppic_planning: "Planning Production",
    nav_ppic_rm: "Raw Material Stock",
    nav_ppic_aux: "Bahan Pembantu",
    nav_ppic_fg: "Finish Good Stock",
    nav_ppic_tech: "Gudang Teknik",
    menu_qc_dept: "Dept QC",
    nav_qc_home: "Ringkasan QC",
    badge_portal: "PORTAL OPERASIONAL",
    hero_title: 'Selamat Datang!-"Wrapping Your Trust"',
    hero_tagline: '"Manufacturing Executive System"',
    btn_open_dash: "🔒 Buka Dasbor",
    btn_open_sim: "🔒 Formulation Simulation 3L&5L",
    btn_input_dr: "Input Laporan Harian",
    est_oee: "Estimasi OEE",
    kpi_nett_period: "Netto Aktual (Periode)",
    kpi_eff: "Efisiensi Produksi",
    kpi_waste: "Tingkat Waste",
    kpi_power: "Intensitas Daya",
    kpi_eff_rt: "Efisiensi & Waktu Jalan",
    kpi_waste_pwr: "Waste & Daya",
    kpi_allin: "Biaya All-In / kg (Live)",
    kpi_est_val: "Est. Nilai Output (Biaya)",
    from_date: "Dari Tanggal",
    to_date: "Sampai Tanggal",
    line_filter: "Filter Line",
    zone_a_title: "Dasbor Produksi, Kapasitas & Nilai Biaya",
    dash_t1: "1. Rincian Produksi & Estimasi Nilai Biaya per Produk",
    dash_t2: "2. Ringkasan per Mesin",
    dash_t3: "3. Lost Time, Downtime & Koordinator Shift",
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
    sim_layer_select: "Mode Struktur Layer",
    sim_line: "Line Mesin",
    sim_line_spec_lbl: "Spesifikasi Line Aktif",
    sim_res_title: "D. Hasil Simulasi (Sinkron Production Cost Reference)",
    sim_qc_title: "E. Simulator Target QC → Rekomendasi Blend",
    rec_blend: "Rekomendasi Blend Optimal",
    rec_resin: "Est. Resin Bersih",
    rec_cost: "Est. Biaya All-In",
    fin_metric: "Metrik Finansial",
    fin_tag: "Margin / PPN",
    cr_period_mode: "Mode Periode",
    cr_job_filter: "Job Order PPIC",
    btn_manage_margin: "Atur Customer Margin",
    cr_kpi_ton: "Output Aktual (DR)",
    cr_kpi_resin: "Biaya Resin + Waste Aktual",
    cr_kpi_foh: "Biaya Konversi & FOH Aktual",
    cr_kpi_hpp: "Total HPP Aktual Keluar",
    cr_kpi_profit: "Est. Laba Kotor (Aktual)",
    cr_kpi_nett_profit: "Nett Profit Total (Aktual)",
    cr_t1: "1. Ringkasan Biaya & Laba Aktual per Periode",
    cr_t2: "2. Rincian Biaya & Laba Aktual per Produk & Job Order PPIC",
    cr_t3: "3. Rincian Detail Conversion Cost & FOH per Periode",
    cr_chart_1: "HPP Aktual vs Est. Laba per Periode",
    cr_chart_2: "Tonase Aktual (Ton) per Tipe Produk",
    cm_title: "Matriks Margin per Customer & Produk",
    hpp_a: "A. Harga Pembelian Bahan Baku & Aditif",
    hpp_b: "B. Referensi Harga Konversi & Factory Overhead (FOH)",
    hpp_b_sub: "Acuan harga murni (Daya/Ampere, Tarif Manpower Per Orang OS/HL1/HL2, FOH Tetap/Bulan & Packaging/Roll)",
    cat_title: "Katalog Formula Tersimpan (3L ABC & 5L CABAC)",
    dr_title: "Laporan Produksi & Kapasitas Harian — Divisi Stretch Film",
    btn_add_log: "+ Tambah Log Shift",
    ppic_kpi_sl: "KPI Service Level (OTD)",
    ppic_kpi_total: "Total Job Order",
    ppic_kpi_late: "Order Terlambat",
    ppic_kpi_shortage: "Kekurangan Order (Roll)",
    ppic_plan_title: "Jadwal Produksi & Kontrol Job Order",
    dept_placeholder: "Disiapkan untuk konfigurasi berikutnya.",
    pwd_enter: "Masukkan Sandi",
    pwd_err: "Sandi salah!",
    cancel: "Batal",
    unlock: "Buka Kunci",
    ren_cat_title: "Edit Nama Produk / Formula",
    ren_cat_desc: "Nama produk baru akan otomatis tersinkron ke Katalog Formula, Formulation Simulation 3L&5L, Production Cost Reference, Dasbor, dan Firestore.",
    ren_cat_label: "Nama Produk / Blend Baru",
    save_name: "Simpan Nama",
    del_cat_title: "Hapus Formula dari Firebase",
    del_cat_desc: "Yakin ingin menghapus permanen formula ini dari Firestore? Formula juga akan hilang dari Formulation Simulation dan Dashboard.",
    del_dr_title: "Hapus Log Laporan Harian",
    del_dr_desc: "Yakin ingin menghapus permanen log Laporan Harian ini dari Firestore? Dasbor, Production Cost Report, dan Job Order PPIC akan otomatis tersinkron ulang.",
    confirm_delete: "Hapus Permanen",
    add_log_title: "Tambah Log Produksi Harian",
    save_dr: "Simpan ke Laporan Harian"
  }
};

const PAGE_META_I18N = {
  en: {
    "page-home": ["Welcome", "PT Surya Packaging Sentosa — Operations Summary (Non-Financial)"],
    "page-dashboard": ["Master Executive Dashboard", "Production Monitoring, Efficiency, OEE & Live Cost"],
    "page-simulasi": ["Formulation Simulation 3L & 5L", "Unified 3L/5L Formulation, Speed-Driven Capacity (Max 150 mpm) & Price Simulation"],
    "page-cost-report": ["Production Cost Report", "Actual Daily, Monthly & Yearly Costing, FOH Detail & Nett Profit — Synced with DR & PPIC"],
    "page-customer-margin": ["Customer Margin Master", "Set Target Margin (%) per Customer & Product — Synced with PPIC & Cost Report"],
    "page-hpp": ["Production Cost Reference", "Pure Master Unit Price Reference (Raw Material, Power, Per-Person Manpower & Packaging)"],
    "page-database-qc": ["Formula Catalog", "Saved Outputs from Formulation Simulation 3L (ABC) & 5L (CABAC) + QC"],
    "page-daily-report": ["Daily Production & Capacity Report", "Multi-Product Shift Logs, Micron & Speed Ampere, Headcount, Modify & Delete"],
    "page-kapasitas": ["Capacity & Specifications", "L1–L4 Line Database, 1.730 kVA Projection & XHD-65/90/65-1850 Specs"],
    "page-ppic-planning": ["PPIC — Planning Production", "Job Order Schedule, Customer Margin, Daily Report Sync & OTD Service Level KPI"],
    "page-ppic-rm": ["PPIC — Raw Material Stock", "Resin & Polymer Inventory — Excel Upload & Firestore Sync"],
    "page-ppic-aux": ["PPIC — Bahan Pembantu", "Core, Additives, Cartons & Packaging Materials Stock"],
    "page-ppic-fg": ["PPIC — Finish Good Stock", "Manual PPIC ACC Handover from Daily Report & FG Warehouse Stock"],
    "page-ppic-tech": ["PPIC — Gudang Teknik", "Spareparts, Wearparts & Maintenance Consumables Inventory"],
    "page-qc": ["QC Dept", "Quality Control Department"]
  },
  id: {
    "page-home": ["Selamat Datang", "PT Surya Packaging Sentosa — Ringkasan Operasional (Non-Finansial)"],
    "page-dashboard": ["Dasbor Eksekutif Utama", "Monitoring Produksi, Efisiensi, OEE & Biaya Live"],
    "page-simulasi": ["Formulation Simulation 3L & 5L", "Formulasi 3L/5L Terpadu, Kapasitas Berbasis Speed (Maks 150 mpm) & Simulasi Harga"],
    "page-cost-report": ["Production Cost Report", "Laporan Biaya, Detail FOH & Nett Profit Aktual Harian/Bulanan/Tahunan — Sinkron DR & PPIC"],
    "page-customer-margin": ["Master Customer Margin", "Pengaturan Margin (%) per Customer & Produk — Sinkron ke PPIC & Cost Report"],
    "page-hpp": ["Production Cost Reference", "Referensi Harga Satuan Murni (Resin, Daya, Tarif Manpower Per Orang & Packaging)"],
    "page-database-qc": ["Katalog Formula", "Output Tersimpan dari Formulation Simulation 3L (ABC) & 5L (CABAC) + QC"],
    "page-daily-report": ["Laporan Produksi & Kapasitas Harian", "Log Shift Multi-Produk, Ampere Mikron & Speed, Jumlah Operator, Modif & Hapus"],
    "page-kapasitas": ["Kapasitas & Spesifikasi", "Database Line L1–L4, Proyeksi 1.730 kVA & Spesifikasi XHD-65/90/65-1850"],
    "page-ppic-planning": ["PPIC — Planning Production", "Jadwal Job Order, Customer Margin, Sinkronisasi Daily Report & KPI Service Level"],
    "page-ppic-rm": ["PPIC — Raw Material Stock", "Stok Resin & Polimer — Upload Excel & Sinkron Firestore"],
    "page-ppic-aux": ["PPIC — Bahan Pembantu", "Stok Core, Aditif, Karton & Material Pendukung"],
    "page-ppic-fg": ["PPIC — Finish Good Stock", "ACC Manual Hasil Produksi DR ke Job Order & Stok Barang Jadi"],
    "page-ppic-tech": ["PPIC — Gudang Teknik", "Stok Sparepart, Wearpart & Kebutuhan Maintenance"],
    "page-qc": ["Dept QC", "Departemen Kontrol Kualitas"]
  }
};

const PROTECTED_PAGES = ["page-dashboard", "page-simulasi", "page-cost-report", "page-customer-margin", "page-hpp"];
const MENU_PASSWORD = "spsfilm";
let unlockedPages = {};
let pendingProtectedPage = null;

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
  { name: "Line 1", status: "ACTIVE", model: "XHD-65/90/65-1850", layer: "CBA / CABAC", width: 1500, maxSpeed: 150, maxCap: 350, activeOut: 250, kw: 145, hours: 572, waste: 0.02, operators: 12, indirect: 31000000, maint: 12500000, depr: 45000000, overhead: 8500000, pack: 4200 },
  { name: "Line 2", status: "PLANNED", model: "XHD-65/90/65-1850 (Plan)", layer: "CBA / CABAC", width: 1500, maxSpeed: 150, maxCap: 350, activeOut: 340, kw: 145, hours: 572, waste: 0.018, operators: 12, indirect: 31000000, maint: 11000000, depr: 48000000, overhead: 8500000, pack: 4200 },
  { name: "Line 3", status: "PLANNED", model: "CABAC 5-Layer (Plan)", layer: "CABAC (5-Layer)", width: 1500, maxSpeed: 150, maxCap: 350, activeOut: 340, kw: 145, hours: 572, waste: 0.015, operators: 9, indirect: 25000000, maint: 9500000, depr: 52000000, overhead: 7500000, pack: 4000 },
  { name: "Line 4", status: "PLANNED", model: "CABAC 2000mm (Plan)", layer: "CABAC (5-Layer)", width: 2000, maxSpeed: 150, maxCap: 450, activeOut: 430, kw: 180, hours: 572, waste: 0.012, operators: 9, indirect: 28000000, maint: 14000000, depr: 65000000, overhead: 9500000, pack: 3900 }
];

const PRODUCT_CATALOG = [
  "Hand Roll Stretch Film (17µm)",
  "Machine Roll Stretch Film (23µm)",
  "Down-Gauge Film (12µm)",
  "Super Pre-Stretch Film (20µm)",
  "Economy / Filler Film (18µm)",
  "Baby Roll Stretch Film (15µm)"
];

const DEFAULT_MICRON_AMPERE = {
  "12": 210,
  "15": 230,
  "17": 250,
  "18": 258,
  "20": 272,
  "23": 295
};

const DEFAULT_MICRON_SPEED_AMPERE = {
  "12@150": 210,
  "15@150": 230,
  "17@150": 250,
  "18@150": 258,
  "20@150": 272,
  "23@150": 295
};

const DEFAULT_PACKAGING_BY_PRODUCT = {
  "Hand Roll Stretch Film (17µm)": { rollsPerCarton: 6, cartonPrice: 12000, corePrice: 2200, deliveryRollsMo: 18000 },
  "Machine Roll Stretch Film (23µm)": { rollsPerCarton: 1, cartonPrice: 15000, corePrice: 5500, deliveryRollsMo: 2400 },
  "Down-Gauge Film (12µm)": { rollsPerCarton: 6, cartonPrice: 12000, corePrice: 2200, deliveryRollsMo: 9000 },
  "Super Pre-Stretch Film (20µm)": { rollsPerCarton: 1, cartonPrice: 15000, corePrice: 5500, deliveryRollsMo: 1800 },
  "Economy / Filler Film (18µm)": { rollsPerCarton: 6, cartonPrice: 11500, corePrice: 2000, deliveryRollsMo: 10000 },
  "Baby Roll Stretch Film (15µm)": { rollsPerCarton: 12, cartonPrice: 13500, corePrice: 1100, deliveryRollsMo: 15000 }
};

const DEFAULT_CUSTOMER_MARGINS = [
  { id: "CVT - PT. Sun Paper Source|ALL", customer: "CVT - PT. Sun Paper Source", product: "ALL", marginPct: 17, notes: "Internal Converting Contract", updatedAt: 1 },
  { id: "PM - PT. Sun Paper Source|ALL", customer: "PM - PT. Sun Paper Source", product: "ALL", marginPct: 14, notes: "Paper Mill Internal Rate", updatedAt: 2 },
  { id: "PT Maju Logistik Nusantara|Hand Roll Stretch Film (17µm)", customer: "PT Maju Logistik Nusantara", product: "Hand Roll Stretch Film (17µm)", marginPct: 18, notes: "Regular pallet wrap", updatedAt: 3 },
  { id: "CV Karya Kemasan Jaya|Machine Roll Stretch Film (23µm)", customer: "CV Karya Kemasan Jaya", product: "Machine Roll Stretch Film (23µm)", marginPct: 16, notes: "Heavy duty machine roll", updatedAt: 4 },
  { id: "PT Indo Ekspor Sejahtera|Down-Gauge Film (12µm)", customer: "PT Indo Ekspor Sejahtera", product: "Down-Gauge Film (12µm)", marginPct: 20, notes: "Export down-gauge margin", updatedAt: 5 }
];

const DEFAULT_JOB_ORDERS = [
  { id: "SPK-1215-01", spk: "SPK-1215-01", customer: "PT Maju Logistik Nusantara", product: "Hand Roll Stretch Film (17µm)", line: "Line 1", micron: 17, width: 500, length: 300, qtyRolls: 620, marginPct: 18, scheduleDate: "2026-12-15", dueDate: "2026-12-16", notes: "Standard pallet wrap", updatedAt: 1 },
  { id: "SPK-1215-02", spk: "SPK-1215-02", customer: "CV Karya Kemasan Jaya", product: "Machine Roll Stretch Film (23µm)", line: "Line 1", micron: 23, width: 500, length: 1500, qtyRolls: 118, marginPct: 16, scheduleDate: "2026-12-15", dueDate: "2026-12-16", notes: "Heavy duty machine roll", updatedAt: 2 },
  { id: "SPK-1216-01", spk: "SPK-1216-01", customer: "PT Indo Ekspor Sejahtera", product: "Down-Gauge Film (12µm)", line: "Line 1", micron: 12, width: 500, length: 300, qtyRolls: 690, marginPct: 20, scheduleDate: "2026-12-16", dueDate: "2026-12-16", notes: "Urgent export batch", updatedAt: 3 },
  { id: "SPK-1217-01", spk: "SPK-1217-01", customer: "CVT - PT. Sun Paper Source", product: "Hand Roll Stretch Film (17µm)", line: "Line 1", micron: 17, width: 500, length: 300, qtyRolls: 660, marginPct: 17, scheduleDate: "2026-12-17", dueDate: "2026-12-18", notes: "Delivery dock 2", updatedAt: 4 },
  { id: "SPK-1218-01A", spk: "SPK-1218-01A", customer: "PM - PT. Sun Paper Source", product: "Hand Roll Stretch Film (17µm)", line: "Line 1", micron: 17, width: 500, length: 300, qtyRolls: 500, marginPct: 14, scheduleDate: "2026-12-18", dueDate: "2026-12-19", notes: "Check partial handover ACC", updatedAt: 5 },
  { id: "SPK-1222-01", spk: "SPK-1222-01", customer: "CVT - PT. Sun Paper Source", product: "Hand Roll Stretch Film (17µm)", line: "Line 1", micron: 17, width: 500, length: 300, qtyRolls: 600, marginPct: 17, scheduleDate: "2026-12-22", dueDate: "2026-12-24", notes: "Scheduled priority run", updatedAt: 6 }
];

const DEFAULT_INVENTORY = [
  { id: "rm__RM-C4-01", type: "rm", code: "RM-C4-01", name: "LLDPE C4 (Butene)", category: "Base Resin", supplier: "PT Chandra Asri", qty: 18500, unit: "kg", minStock: 5000, price: 17500, updatedAt: 1 },
  { id: "rm__RM-C6-01", type: "rm", code: "RM-C6-01", name: "LLDPE C6 (Hexene)", category: "High Toughness", supplier: "Lotte Chemical", qty: 6200, unit: "kg", minStock: 3000, price: 18800, updatedAt: 2 },
  { id: "rm__RM-ML-01", type: "rm", code: "RM-ML-01", name: "mLLDPE (Metallocene)", category: "Elastic & Puncture", supplier: "ExxonMobil", qty: 1400, unit: "kg", minStock: 2000, price: 21500, updatedAt: 3 },
  { id: "aux__AUX-CR-01", type: "aux", code: "AUX-CR-01", name: "Paper Core 3\" (Hand Roll 0.5kg)", category: "Paper Core", supplier: "PT Core Indo", qty: 9200, unit: "pcs", minStock: 3000, price: 2200, updatedAt: 4 },
  { id: "aux__AUX-CL-01", type: "aux", code: "AUX-CL-01", name: "Cling Masterbatch / PIB", category: "Additive", supplier: "PT Poly Additif", qty: 850, unit: "kg", minStock: 500, price: 24500, updatedAt: 5 },
  { id: "aux__AUX-CT-01", type: "aux", code: "AUX-CT-01", name: "Carton Box Hand Roll (6 Rolls)", category: "Packaging", supplier: "PT Karton Jaya", qty: 420, unit: "pcs", minStock: 500, price: 12000, updatedAt: 6 },
  { id: "fg__SPK-1215-01", type: "fg", code: "SPK-1215-01", name: "Hand Roll Stretch Film (17µm)", category: "17µm / 500mm / Std", supplier: "Rack A-01", qty: 620, unit: "Rolls", minStock: 200, price: 1240, updatedAt: 7 },
  { id: "fg__SPK-1215-02", type: "fg", code: "SPK-1215-02", name: "Machine Roll Stretch Film (23µm)", category: "23µm / 500mm / Heavy", supplier: "Rack B-02", qty: 118, unit: "Rolls", minStock: 50, price: 1770, updatedAt: 8 },
  { id: "tech__SP-SCR-40", type: "tech", code: "SP-SCR-40", name: "Screen Changer Mesh 40/80/40", category: "Wearpart", supplier: "Extruder A/B/C", qty: 35, unit: "pcs", minStock: 20, price: 85000, updatedAt: 9 },
  { id: "tech__SP-HTR-65", type: "tech", code: "SP-HTR-65", name: "Ceramic Band Heater Ø65mm 220V", category: "Sparepart", supplier: "Rack T-04", qty: 2, unit: "pcs", minStock: 4, price: 420000, updatedAt: 10 },
  { id: "tech__SP-BLD-01", type: "tech", code: "SP-BLD-01", name: "Slitter Blade Edge Trim", category: "Wearpart", supplier: "Winder Area", qty: 120, unit: "pcs", minStock: 50, price: 18500, updatedAt: 11 }
];

/* ============================================================================
   NORMALIZATION & HELPERS
============================================================================ */
function cloneMatrix(src) {
  const out = {};
  RESIN_LIST.forEach((r) => {
    const arr = Array.isArray(src?.[r.key]) ? src[r.key] : [0, 0, 0];
    out[r.key] = [Number(arr[0]) || 0, Number(arr[1]) || 0, Number(arr[2]) || 0];
  });
  return out;
}

function buildDefaultCatalog() {
  return [
    { id: "3L|0. RnD Custom", name: "0. RnD Custom", layerKey: "3L", layerLabel: "3 Layer (ABC)", source: "Preset", shares: [0.25, 0.50, 0.25], matrix: cloneMatrix({ c4: [0.55, 0.50, 0.60], c6: [0.25, 0.25, 0.25], mlldpe: [0.15, 0.20, 0.15], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.05, 0.00] }), thickness: 17, lineSpeed: 150, updatedAt: 1 },
    ...Object.entries(RECIPE_PRESETS).map(([name, m], idx) => ({
      id: `3L|${name}`, name, layerKey: "3L", layerLabel: "3 Layer (ABC)", source: "Preset", shares: [0.25, 0.50, 0.25], matrix: cloneMatrix(m), thickness: 17, lineSpeed: 150, updatedAt: 10 + idx
    })),
    { id: "5L|0. RnD Custom", name: "0. RnD Custom", layerKey: "5L", layerLabel: "5 Layer (CABAC)", source: "Preset", shares: [0.223, 0.554, 0.223], matrix: cloneMatrix({ c4: [0.55, 0.50, 0.60], c6: [0.25, 0.25, 0.25], mlldpe: [0.15, 0.20, 0.15], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.05, 0.00] }), thickness: 17, lineSpeed: 150, updatedAt: 20 },
    ...Object.entries(RECIPE_PRESETS).map(([name, m], idx) => ({
      id: `5L|${name}`, name, layerKey: "5L", layerLabel: "5 Layer (CABAC)", source: "Preset", shares: [0.223, 0.554, 0.223], matrix: cloneMatrix(m), thickness: 17, lineSpeed: 150, updatedAt: 30 + idx
    }))
  ];
}

function parseMicronFromProduct(productName) {
  const m = String(productName || "").match(/(\d+(?:\.\d+)?)\s*(?:µm|um|mikron|micron)/i);
  return m ? Math.round(parseFloat(m[1])) : 17;
}

function makeMicronSpeedKey(micron, speed = MAX_LINE_SPEED_MPM) {
  const m = Math.round(Number(micron) || 17);
  const s = Math.round(Math.min(MAX_LINE_SPEED_MPM, Math.max(10, Number(speed) || MAX_LINE_SPEED_MPM)));
  return `${m}@${s}`;
}

function parseMicronSpeedKey(key) {
  const parts = String(key || "").split("@");
  const micron = Math.round(Number(parts[0]) || 17);
  const speed = Math.round(Number(parts[1]) || MAX_LINE_SPEED_MPM);
  return { micron, speed };
}

function getDefaultAmpereForMicron(micron) {
  const key = String(Math.round(Number(micron) || 17));
  if (state?.hpp?.micronAmperes && Number(state.hpp.micronAmperes[key]) > 0) {
    return Number(state.hpp.micronAmperes[key]);
  }
  if (DEFAULT_MICRON_AMPERE[key]) return DEFAULT_MICRON_AMPERE[key];
  return Math.max(120, Math.round(250 + (Number(key) - 17) * 7.5));
}

function getAmpereForMicronSpeed(micron, speed = MAX_LINE_SPEED_MPM) {
  const m = Math.round(Number(micron) || 17);
  const s = Math.round(Math.min(MAX_LINE_SPEED_MPM, Math.max(10, Number(speed) || MAX_LINE_SPEED_MPM)));
  const exactKey = `${m}@${s}`;
  const map = state?.hpp?.micronSpeedAmperes || DEFAULT_MICRON_SPEED_AMPERE;

  if (Number(map[exactKey]) > 0) return Number(map[exactKey]);

  const sameMicronPoints = Object.entries(map)
    .map(([k, v]) => ({ ...parseMicronSpeedKey(k), amp: Number(v) || 0 }))
    .filter((p) => p.micron === m && p.amp > 0)
    .sort((a, b) => a.speed - b.speed);

  if (sameMicronPoints.length >= 2) {
    const lower = [...sameMicronPoints].reverse().find((p) => p.speed <= s);
    const upper = sameMicronPoints.find((p) => p.speed >= s);
    if (lower && upper && lower.speed !== upper.speed) {
      const ratio = (s - lower.speed) / (upper.speed - lower.speed);
      return Math.round(lower.amp + ratio * (upper.amp - lower.amp));
    }
  }

  if (sameMicronPoints.length >= 1) {
    const nearest = sameMicronPoints.reduce((best, cur) =>
      Math.abs(cur.speed - s) < Math.abs(best.speed - s) ? cur : best
    );
    if (nearest.speed === s) return nearest.amp;
    return Math.max(40, Math.round(nearest.amp * (0.35 + 0.65 * (s / nearest.speed))));
  }

  const baseAmp150 = getDefaultAmpereForMicron(m);
  if (s === MAX_LINE_SPEED_MPM) return baseAmp150;
  return Math.max(40, Math.round(baseAmp150 * (0.35 + 0.65 * (s / MAX_LINE_SPEED_MPM))));
}

function normalizeCustomerMargin(cm) {
  const customer = String(cm?.customer || "").trim();
  const product = String(cm?.product || "ALL").trim() || "ALL";
  const id = String(cm?.id || `${customer}|${product}`);
  return {
    _id: cm?._id || id,
    id,
    customer,
    product,
    marginPct: Math.min(80, Math.max(0, Number(cm?.marginPct) || 0)),
    notes: String(cm?.notes || "").trim(),
    updatedAt: Number(cm?.updatedAt) || Date.now()
  };
}

function resolveMarginPct(customer, product, jobOrderMarginOverride = null) {
  if (jobOrderMarginOverride !== null && jobOrderMarginOverride !== undefined && jobOrderMarginOverride !== "") {
    const ov = Number(jobOrderMarginOverride);
    if (Number.isFinite(ov) && ov >= 0) return Math.min(80, ov);
  }
  const cKey = String(customer || "").trim().toLowerCase();
  const pKey = String(product || "").trim().toLowerCase();
  const rules = state.customerMargins || [];

  if (cKey) {
    const exact = rules.find(
      (r) => r.customer.toLowerCase() === cKey && r.product.toLowerCase() === pKey
    );
    if (exact) return exact.marginPct;

    const custAll = rules.find(
      (r) => r.customer.toLowerCase() === cKey && r.product.toUpperCase() === "ALL"
    );
    if (custAll) return custAll.marginPct;
  }
  return Number.isFinite(Number(state.hpp?.defaultMarginPct)) ? Number(state.hpp.defaultMarginPct) : 15;
}

function normalizeDailyReport(r) {
  const product = String(r?.product || PRODUCT_CATALOG[0]).trim();
  const thickness = Number(r?.thickness) > 0 ? Number(r.thickness) : parseMicronFromProduct(product);
  const speed = Number(r?.speed) > 0
    ? Math.min(MAX_LINE_SPEED_MPM, Math.max(10, Number(r.speed)))
    : MAX_LINE_SPEED_MPM;
  const ampere = Number(r?.ampere) > 0 ? Number(r.ampere) : getAmpereForMicronSpeed(thickness, speed);
  const qty = Number(r?.qty) || 0;
  const ppicAccStatus = String(r?.ppicAccStatus || "PENDING").toUpperCase();
  const ppicAccQty = Number.isFinite(Number(r?.ppicAccQty)) ? Math.max(0, Number(r.ppicAccQty)) : null;
  const directOps = (r?.directOps !== undefined && r?.directOps !== null && r?.directOps !== "" && Number.isFinite(Number(r.directOps)))
    ? Math.max(0, Number(r.directOps))
    : null;
  const indirectOps = (r?.indirectOps !== undefined && r?.indirectOps !== null && r?.indirectOps !== "" && Number.isFinite(Number(r.indirectOps)))
    ? Math.max(0, Number(r.indirectOps))
    : null;

  return {
    ...r,
    date: String(r?.date || "").trim(),
    line: String(r?.line || "Line 1").trim(),
    shift: parseInt(r?.shift, 10) || 1,
    coord: String(r?.coord || "-").trim(),
    op: String(r?.op || "-").trim(),
    helper: String(r?.helper || "-").trim(),
    spk: String(r?.spk || "-").trim(),
    product,
    thickness,
    speed,
    ampere,
    directOps,
    indirectOps,
    gross: Number(r?.gross) || 0,
    core: Number(r?.core) || 0,
    qty,
    waste: Number(r?.waste) || 0,
    runtime: Number(r?.runtime) || 0,
    procLt: Number(r?.procLt) || 0,
    coLt: Number(r?.coLt) || 0,
    maintDt: Number(r?.maintDt) || 0,
    ordDt: Number(r?.ordDt) || 0,
    mpDt: Number(r?.mpDt) || 0,
    extDt: Number(r?.extDt) || 0,
    coeff: Number(r?.coeff) || 0,
    problem: String(r?.problem || "-"),
    ppicAccStatus: ppicAccStatus === "ACC" ? "ACC" : "PENDING",
    ppicAccQty,
    ppicAccAt: r?.ppicAccAt || null
  };
}

function normalizeJobOrder(jo) {
  const spk = String(jo?.spk || jo?.id || "").trim();
  const product = String(jo?.product || PRODUCT_CATALOG[0]).trim();
  const marginPct = (jo?.marginPct !== undefined && jo?.marginPct !== null && jo?.marginPct !== "" && Number.isFinite(Number(jo.marginPct)))
    ? Math.min(80, Math.max(0, Number(jo.marginPct)))
    : null;
  return {
    _id: jo?._id || spk,
    id: spk,
    spk,
    customer: String(jo?.customer || "-").trim(),
    product,
    line: String(jo?.line || "Line 1").trim(),
    micron: Number(jo?.micron) || parseMicronFromProduct(product),
    width: Number(jo?.width) || 500,
    length: Number(jo?.length) || 300,
    qtyRolls: Math.max(0, Number(jo?.qtyRolls) || 0),
    marginPct,
    scheduleDate: String(jo?.scheduleDate || getLocalTodayStr()).trim(),
    dueDate: String(jo?.dueDate || jo?.scheduleDate || getLocalTodayStr()).trim(),
    notes: String(jo?.notes || "").trim(),
    updatedAt: Number(jo?.updatedAt) || Date.now()
  };
}

function normalizeInvItem(item, forcedType = null) {
  const type = String(forcedType || item?.type || "rm").toLowerCase();
  const code = String(item?.code || "").trim() || `ITM-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const defaultUnit = type === "rm" ? "kg" : (type === "fg" ? "Rolls" : "pcs");
  const id = String(item?.id || `${type}__${code}`);
  return {
    _id: item?._id || id,
    id,
    type,
    code,
    name: String(item?.name || code).trim(),
    category: String(item?.category || "-").trim(),
    supplier: String(item?.supplier || "-").trim(),
    qty: Number(item?.qty) || 0,
    unit: String(item?.unit || defaultUnit).trim(),
    minStock: Number(item?.minStock) || 0,
    price: Number(item?.price) || 0,
    updatedAt: Number(item?.updatedAt) || Date.now()
  };
}

function getAllKnownProducts() {
  const set = new Set(PRODUCT_CATALOG);
  (state.catalog || []).forEach((c) => {
    if (c?.name && !state.deletedCatalogIds.includes(c.id)) set.add(c.name);
  });
  (state.dailyReports || []).forEach((r) => {
    if (r?.product) set.add(r.product);
  });
  (state.ppicJobOrders || []).forEach((jo) => {
    if (jo?.product) set.add(jo.product);
  });
  return Array.from(set);
}

function getAllKnownCustomers() {
  const set = new Set();
  (state.customerMargins || []).forEach((c) => { if (c?.customer) set.add(c.customer); });
  (state.ppicJobOrders || []).forEach((j) => { if (j?.customer && j.customer !== "-") set.add(j.customer); });
  return Array.from(set).sort();
}

/* ============================================================================
   APPLICATION STATE
============================================================================ */
const state = {
  lang: "en",
  activeLayerKey: "3L",
  drColumnGroup: "all",
  fohTab: "summary",
  modifyUnlocked: { "3L": false, "5L": false },
  newProductDraft: { "3L": "", "5L": "" },
  deletedCatalogIds: [],
  catalog: buildDefaultCatalog(),
  customerMargins: DEFAULT_CUSTOMER_MARGINS.map((cm) => normalizeCustomerMargin(cm)),
  ppicJobOrders: DEFAULT_JOB_ORDERS.map((jo) => normalizeJobOrder(jo)),
  ppicInventory: DEFAULT_INVENTORY.map((it) => normalizeInvItem(it)),
  form3L: {
    recipe: "1. Standard Hand (15-20 µm)",
    lineSpeed: 150,
    output: 210.7,
    dieWidth: 1500,
    batchKg: 1000,
    thickness: 17,
    rollWidth: 500,
    rollLength: 1500,
    rollCalcMode: "length",
    grossRoll: 2.5,
    coreWeight: 0.4,
    targetMargin: 15,
    vatRate: 11,
    shares: [0.25, 0.50, 0.25],
    maxSafe: [78, 194, 78],
    screws: [65, 90, 65],
    custom: cloneMatrix(RECIPE_PRESETS["1. Standard Hand (15-20 µm)"])
  },
  form5L: {
    recipe: "5. Economy / Filler (17-25 µm)",
    lineSpeed: 150,
    output: 218.0,
    dieWidth: 1500,
    batchKg: 1000,
    thickness: 17,
    rollWidth: 500,
    rollLength: 1500,
    rollCalcMode: "length",
    grossRoll: 2.5,
    coreWeight: 0.4,
    targetMargin: 15,
    vatRate: 11,
    shares: [0.223, 0.554, 0.223],
    maxSafe: [78, 194, 78],
    screws: [65, 90, 65],
    custom: cloneMatrix(RECIPE_PRESETS["5. Economy / Filler (17-25 µm)"])
  },
  hpp: {
    hoursMonth: 572,
    wastePct: 0.02,
    plnRate: 1160,
    voltage: 380,
    powerFactor: 0.85,
    kwLoad: 145,
    micronAmperes: { ...DEFAULT_MICRON_AMPERE },
    micronSpeedAmperes: { ...DEFAULT_MICRON_SPEED_AMPERE },
    laborRates: { os: 94500, hl1: 109500, hl2: 131250 },
    laborBasis: "shift",
    directStaff: { os: 2, hl1: 1, hl2: 1 },
    indirectStaff: { os: 1, hl1: 1, hl2: 1 },
    maintMonth: 25000000,
    deprMonth: 65000000,
    overheadMonth: 5000000,
    includePackaging: true,
    packagingByProduct: JSON.parse(JSON.stringify(DEFAULT_PACKAGING_BY_PRODUCT)),
    targetMargin: 0.15,
    defaultMarginPct: 15,
    nettDeductionPct: 0
  },
  dailyReports: [
    { date: "2026-12-15", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1215-01", product: "Hand Roll Stretch Film (17µm)", thickness: 17, speed: 150, ampere: 250, directOps: 4, indirectOps: 3, gross: 2.5, core: 0.5, qty: 620, waste: 32, runtime: 450, procLt: 15, coLt: 15, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.42, problem: "Startup & roll tension adjustment", ppicAccStatus: "ACC", ppicAccQty: 620 },
    { date: "2026-12-15", line: "Line 1", shift: 2, coord: "HENDRI WIJAYA", op: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", spk: "SPK-1215-02", product: "Machine Roll Stretch Film (23µm)", thickness: 23, speed: 150, ampere: 295, directOps: 4, indirectOps: 3, gross: 16.2, core: 1.2, qty: 118, waste: 38, runtime: 465, procLt: 5, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Normal, gauge change to 23µm", ppicAccStatus: "ACC", ppicAccQty: 118 },
    { date: "2026-12-15", line: "Line 1", shift: 3, coord: "RAYA KUSUMA", op: "EKO SUSANTO", helper: "WAHYU HIDAYAT", spk: "SPK-1215-03", product: "Hand Roll Stretch Film (17µm)", thickness: 17, speed: 150, ampere: 250, directOps: 4, indirectOps: 3, gross: 2.5, core: 0.5, qty: 650, waste: 30, runtime: 470, procLt: 10, coLt: 0, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.40, problem: "Smooth operation", ppicAccStatus: "PENDING", ppicAccQty: null },
    { date: "2026-12-16", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1216-01", product: "Down-Gauge Film (12µm)", thickness: 12, speed: 150, ampere: 210, directOps: 4, indirectOps: 3, gross: 2.1, core: 0.5, qty: 690, waste: 48, runtime: 420, procLt: 20, coLt: 20, maintDt: 20, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.45, problem: "Die lip cleaning & screen change", ppicAccStatus: "PENDING", ppicAccQty: null },
    { date: "2026-12-16", line: "Line 1", shift: 2, coord: "HENDRI WIJAYA", op: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", spk: "SPK-1216-02", product: "Super Pre-Stretch Film (20µm)", thickness: 20, speed: 150, ampere: 272, directOps: 4, indirectOps: 3, gross: 15.8, core: 1.2, qty: 122, waste: 29, runtime: 460, procLt: 10, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.42, problem: "Stable operation", ppicAccStatus: "PENDING", ppicAccQty: null },
    { date: "2026-12-16", line: "Line 1", shift: 3, coord: "RAYA KUSUMA", op: "EKO SUSANTO", helper: "WAHYU HIDAYAT", spk: "SPK-1216-03", product: "Economy / Filler Film (18µm)", thickness: 18, speed: 150, ampere: 258, directOps: 3, indirectOps: 3, gross: 2.6, core: 0.5, qty: 610, waste: 52, runtime: 435, procLt: 25, coLt: 20, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.43, problem: "Edge trim tear at high speed", ppicAccStatus: "PENDING", ppicAccQty: null },
    { date: "2026-12-17", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1217-01", product: "Hand Roll Stretch Film (17µm)", thickness: 17, speed: 150, ampere: 250, directOps: 4, indirectOps: 3, gross: 2.5, core: 0.5, qty: 660, waste: 30, runtime: 465, procLt: 5, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Normal operation", ppicAccStatus: "PENDING", ppicAccQty: null },
    { date: "2026-12-17", line: "Line 1", shift: 2, coord: "HENDRI WIJAYA", op: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", spk: "SPK-1217-02", product: "Machine Roll Stretch Film (23µm)", thickness: 23, speed: 150, ampere: 295, directOps: 4, indirectOps: 3, gross: 16.2, core: 1.2, qty: 125, waste: 34, runtime: 460, procLt: 5, coLt: 0, maintDt: 15, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.40, problem: "Chill roll temp check", ppicAccStatus: "PENDING", ppicAccQty: null },
    { date: "2026-12-17", line: "Line 1", shift: 3, coord: "RAYA KUSUMA", op: "EKO SUSANTO", helper: "WAHYU HIDAYAT", spk: "SPK-1217-03", product: "Baby Roll Stretch Film (15µm)", thickness: 15, speed: 150, ampere: 230, directOps: 4, indirectOps: 3, gross: 1.2, core: 0.25, qty: 1180, waste: 40, runtime: 450, procLt: 15, coLt: 15, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.42, problem: "Baby roll rewinder mandrel swap", ppicAccStatus: "PENDING", ppicAccQty: null },
    { date: "2026-12-18", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1218-01A", product: "Hand Roll Stretch Film (17µm)", thickness: 17, speed: 150, ampere: 250, directOps: 4, indirectOps: 3, gross: 2.5, core: 0.5, qty: 420, waste: 14, runtime: 180, procLt: 5, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.40, problem: "Batch 1: Hand Roll 17µm (180 min)", ppicAccStatus: "PENDING", ppicAccQty: null },
    { date: "2026-12-18", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1218-01B", product: "Down-Gauge Film (12µm)", thickness: 12, speed: 150, ampere: 210, directOps: 4, indirectOps: 3, gross: 2.1, core: 0.5, qty: 410, waste: 22, runtime: 160, procLt: 10, coLt: 15, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.43, problem: "Batch 2: Change order to 12µm (160 min)", ppicAccStatus: "PENDING", ppicAccQty: null },
    { date: "2026-12-18", line: "Line 1", shift: 1, coord: "BUDI SANTOSO", op: "ANDI PRATAMA", helper: "RIKI SAPUTRA", spk: "SPK-1218-01C", product: "Baby Roll Stretch Film (15µm)", thickness: 15, speed: 150, ampere: 230, directOps: 4, indirectOps: 3, gross: 1.2, core: 0.25, qty: 510, waste: 16, runtime: 110, procLt: 0, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.42, problem: "Batch 3: Rush Baby Roll (110 min)", ppicAccStatus: "PENDING", ppicAccQty: null },
    { date: "2026-12-18", line: "Line 1", shift: 2, coord: "HENDRI WIJAYA", op: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", spk: "SPK-1218-02A", product: "Machine Roll Stretch Film (23µm)", thickness: 23, speed: 150, ampere: 295, directOps: 4, indirectOps: 3, gross: 16.2, core: 1.2, qty: 82, waste: 20, runtime: 280, procLt: 5, coLt: 10, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Batch 1: Machine Roll 23µm (280 min)", ppicAccStatus: "PENDING", ppicAccQty: null },
    { date: "2026-12-18", line: "Line 1", shift: 2, coord: "HENDRI WIJAYA", op: "DONI KURNIAWAN", helper: "FAJAR RAMADHAN", spk: "SPK-1218-02B", product: "Super Pre-Stretch Film (20µm)", thickness: 20, speed: 150, ampere: 272, directOps: 4, indirectOps: 3, gross: 15.8, core: 1.2, qty: 56, waste: 15, runtime: 180, procLt: 0, coLt: 5, maintDt: 0, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Batch 2: Super Pre-Stretch (180 min)", ppicAccStatus: "PENDING", ppicAccQty: null },
    { date: "2026-12-18", line: "Line 1", shift: 3, coord: "RAYA KUSUMA", op: "EKO SUSANTO", helper: "WAHYU HIDAYAT", spk: "SPK-1218-03", product: "Economy / Filler Film (18µm)", thickness: 18, speed: 150, ampere: 258, directOps: 5, indirectOps: 3, gross: 2.6, core: 0.5, qty: 740, waste: 36, runtime: 455, procLt: 10, coLt: 10, maintDt: 5, ordDt: 0, mpDt: 0, extDt: 0, coeff: 0.41, problem: "Full shift Economy Filler 18µm", ppicAccStatus: "PENDING", ppicAccQty: null }
  ]
};

/* ============================================================================
   CLOCK & FORMATTERS
============================================================================ */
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
  const titleEl = document.getElementById("topbarTitle");
  const subEl = document.getElementById("topbarSubtitle");
  if (titleEl) titleEl.textContent = title;
  if (subEl) subEl.textContent = sub;
}

function syncProductSelectOptions() {
  const products = getAllKnownProducts();
  ["mrProduct", "joProduct"].forEach((id) => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = products.map((p) => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join("");
    if (prev && products.includes(prev)) sel.value = prev;
  });

  const cmProdSel = document.getElementById("cmProductSelect");
  if (cmProdSel) {
    const prev = cmProdSel.value || "ALL";
    cmProdSel.innerHTML =
      '<option value="ALL">ALL PRODUCTS (Default for this Customer)</option>' +
      products.map((p) => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join("");
    cmProdSel.value = (prev === "ALL" || products.includes(prev)) ? prev : "ALL";
  }

  const custList = document.getElementById("customerSuggestionsList");
  if (custList) {
    custList.innerHTML = getAllKnownCustomers()
      .map((c) => `<option value="${escapeHtml(c)}"></option>`)
      .join("");
  }

  const mrJo = document.getElementById("mrJobOrder");
  if (mrJo) {
    const prevJo = mrJo.value;
    const opts = ['<option value="">-- Manual Input (No PPIC Job Order) --</option>'];
    state.ppicJobOrders.forEach((jo) => {
      const info = computeJobOrderStatus(jo);
      opts.push(`<option value="${escapeHtml(jo.spk)}">${escapeHtml(jo.spk)} — ${escapeHtml(jo.customer)} (${escapeHtml(jo.product)} | Sisa: ${fmtNum(info.shortageRolls)} Roll)</option>`);
    });
    mrJo.innerHTML = opts.join("");
    if (prevJo) mrJo.value = prevJo;
  }

  const crJo = document.getElementById("crJobFilter");
  if (crJo) {
    const prevCr = crJo.value || "ALL";
    const spks = new Set();
    state.ppicJobOrders.forEach((j) => { if (j.spk) spks.add(j.spk); });
    state.dailyReports.forEach((r) => { if (r.spk && r.spk !== "-") spks.add(r.spk); });
    crJo.innerHTML = '<option value="ALL">All Job Orders / SPK</option>' +
      Array.from(spks).sort().map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join("");
    crJo.value = Array.from(spks).includes(prevCr) || prevCr === "ALL" ? prevCr : "ALL";
  }
}

/* ============================================================================
   CATALOG & FORMULATION HELPERS (SYNCED WITH RENAME & DELETE)
============================================================================ */
function getRecipesForLayer(layerKey) {
  const fromCatalog = state.catalog
    .filter((c) => c.layerKey === layerKey && !state.deletedCatalogIds.includes(c.id))
    .map((c) => c.name);
  return [...new Set(fromCatalog)];
}

function getCatalogItem(layerKey, name) {
  return state.catalog.find(
    (c) => c.layerKey === layerKey && c.name === name && !state.deletedCatalogIds.includes(c.id)
  ) || null;
}

function getCompositionMatrix(layerKey, formObj, recipeName) {
  if (state.modifyUnlocked[layerKey] && recipeName === formObj.recipe) {
    return formObj.custom;
  }
  const saved = getCatalogItem(layerKey, recipeName);
  if (saved?.matrix) return saved.matrix;
  if (recipeName === "0. RnD Custom") return formObj.custom;
  return RECIPE_PRESETS[recipeName] || formObj.custom || RECIPE_PRESETS["1. Standard Hand (15-20 µm)"];
}

function ensureValidActiveRecipes() {
  ["3L", "5L"].forEach((lk) => {
    const formObj = lk === "3L" ? state.form3L : state.form5L;
    const available = getRecipesForLayer(lk);
    if (available.length > 0 && !available.includes(formObj.recipe)) {
      formObj.recipe = available[0];
      const item = getCatalogItem(lk, formObj.recipe);
      if (item) {
        if (Array.isArray(item.shares) && item.shares.length === 3) formObj.shares = [...item.shares];
        if (item.thickness) formObj.thickness = Number(item.thickness) || formObj.thickness;
        if (item.lineSpeed) formObj.lineSpeed = Math.min(MAX_LINE_SPEED_MPM, Number(item.lineSpeed) || 150);
        if (item.matrix) formObj.custom = cloneMatrix(item.matrix);
      }
      state.modifyUnlocked[lk] = false;
    }
  });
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

  const calc = calcFormulation(layerKey, formObj, formObj.recipe);
  const entry = {
    id: `${layerKey}|${targetName}`,
    name: targetName,
    layerKey,
    layerLabel: is3L ? "3 Layer (ABC)" : "5 Layer (CABAC)",
    source: sourceLabel,
    shares: [...formObj.shares],
    matrix: matrixToSave,
    thickness: Number(formObj.thickness) || 17,
    lineSpeed: Math.min(MAX_LINE_SPEED_MPM, Number(formObj.lineSpeed) || 150),
    output: Number(calc.output.toFixed(1)),
    updatedAt: Date.now()
  };

  state.deletedCatalogIds = state.deletedCatalogIds.filter((id) => id !== entry.id);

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

function openRenameCatalogModal(catalogId) {
  const item = state.catalog.find((c) => c.id === catalogId);
  if (!item) return;
  pendingRenameCatalogId = catalogId;
  document.getElementById("renameCatalogTargetLayer").textContent = item.layerLabel;
  document.getElementById("renameCatalogOldName").textContent = item.name;
  const input = document.getElementById("renameCatalogInput");
  input.value = item.name;
  document.getElementById("renameCatalogModal").classList.add("open");
  input.focus();
  input.select();
}

function closeRenameCatalogModal() {
  pendingRenameCatalogId = null;
  document.getElementById("renameCatalogModal").classList.remove("open");
}

async function renameCatalogEntryInFirebase(catalogId, rawNewName) {
  const item = state.catalog.find((c) => c.id === catalogId);
  if (!item) return false;
  const newName = String(rawNewName || "").trim();
  if (!newName) return false;
  if (newName === item.name) return true;

  const newId = `${item.layerKey}|${newName}`;
  const duplicate = state.catalog.find(
    (c) => c.id === newId && c.id !== catalogId && !state.deletedCatalogIds.includes(c.id)
  );
  if (duplicate) {
    showToast(
      "warning",
      state.lang === "id" ? "Nama Sudah Digunakan" : "Name Already Exists",
      state.lang === "id"
        ? `Produk "${newName}" sudah ada di ${item.layerLabel}.`
        : `Product "${newName}" already exists in ${item.layerLabel}.`
    );
    return false;
  }

  const oldName = item.name;
  const oldId = item.id;
  const renamedEntry = {
    ...item,
    id: newId,
    name: newName,
    source: item.source === "Preset" ? "Renamed" : item.source,
    updatedAt: Date.now()
  };

  state.catalog = state.catalog.map((c) => (c.id === oldId ? renamedEntry : c));
  if (!state.deletedCatalogIds.includes(oldId)) state.deletedCatalogIds.push(oldId);
  state.deletedCatalogIds = state.deletedCatalogIds.filter((id) => id !== newId);

  if (item.layerKey === "3L" && state.form3L.recipe === oldName) state.form3L.recipe = newName;
  if (item.layerKey === "5L" && state.form5L.recipe === oldName) state.form5L.recipe = newName;

  if (state.hpp.packagingByProduct?.[oldName] && !state.hpp.packagingByProduct[newName]) {
    state.hpp.packagingByProduct[newName] = state.hpp.packagingByProduct[oldName];
    delete state.hpp.packagingByProduct[oldName];
  }

  state.ppicJobOrders = state.ppicJobOrders.map((jo) =>
    jo.product === oldName ? { ...jo, product: newName } : jo
  );

  refreshAllCalculatedViews();

  const label = state.lang === "id"
    ? `Ubah Nama "${oldName}" → "${newName}" (${item.layerKey})`
    : `Rename "${oldName}" → "${newName}" (${item.layerKey})`;

  if (!db) {
    notifySaveSuccess(label + " (Local)");
    return true;
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    setSyncStatus("Offline — Not Saved");
    notifySaveError(label, state.lang === "id" ? "Perangkat sedang offline." : "Device is offline.");
    return false;
  }

  try {
    setSyncStatus("Renaming Formula...");
    const oldDocId = makeSafeDocId(oldId);
    const newDocId = makeSafeDocId(newId);
    const payload = sanitizeForFirestore({ ...renamedEntry, updatedBy: SESSION_CLIENT_ID });
    await Promise.all([
      writeWithTimeout(db.collection("formula_catalog").doc(newDocId).set(payload, { merge: true })),
      writeWithTimeout(db.collection("formula_catalog").doc(oldDocId).delete()),
      saveConfigToFirebase(label, true)
    ]);
    setSyncStatus("Firestore Synced");
    notifySaveSuccess(label);
    return true;
  } catch (err) {
    console.error(err);
    setSyncStatus("Rename Error");
    notifySaveError(label, getFirebaseErrorReason(err));
    return false;
  }
}

function openDeleteCatalogModal(catalogId) {
  const item = state.catalog.find((c) => c.id === catalogId);
  if (!item) return;

  const remainingForLayer = getRecipesForLayer(item.layerKey);
  if (remainingForLayer.length <= 1) {
    showToast(
      "warning",
      state.lang === "id" ? "Tidak Dapat Dihapus" : "Cannot Delete",
      state.lang === "id"
        ? `Minimal harus tersisa 1 formula aktif untuk ${item.layerLabel}.`
        : `At least 1 formula must remain for ${item.layerLabel}.`
    );
    return;
  }

  pendingDeleteCatalogId = catalogId;
  document.getElementById("deleteCatalogTargetLayer").textContent = item.layerLabel;
  document.getElementById("deleteCatalogTargetName").textContent = item.name;
  document.getElementById("deleteCatalogModal").classList.add("open");
}

function closeDeleteCatalogModal() {
  pendingDeleteCatalogId = null;
  document.getElementById("deleteCatalogModal").classList.remove("open");
}

async function deleteCatalogEntryFromFirebase(catalogId) {
  const item = state.catalog.find((c) => c.id === catalogId);
  if (!item) return false;
  const label = state.lang === "id"
    ? `Formula "${item.name}" (${item.layerKey})`
    : `Formula "${item.name}" (${item.layerKey})`;

  state.catalog = state.catalog.filter((c) => c.id !== catalogId);
  if (!state.deletedCatalogIds.includes(catalogId)) {
    state.deletedCatalogIds.push(catalogId);
  }
  ensureValidActiveRecipes();
  refreshAllCalculatedViews();

  if (!db) {
    notifyDeleteSuccess(label + " (Local)");
    return true;
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    setSyncStatus("Offline — Not Deleted");
    notifySaveError(label, state.lang === "id" ? "Perangkat sedang offline." : "Device is offline.");
    return false;
  }

  try {
    setSyncStatus("Deleting Formula...");
    const docId = makeSafeDocId(catalogId);
    await Promise.all([
      writeWithTimeout(db.collection("formula_catalog").doc(docId).delete()),
      saveConfigToFirebase(label, true)
    ]);
    setSyncStatus("Firestore Synced");
    notifyDeleteSuccess(label);
    return true;
  } catch (err) {
    console.error(err);
    setSyncStatus("Delete Error");
    notifySaveError(label, getFirebaseErrorReason(err));
    return false;
  }
}

/* ============================================================================
   PASSWORD LOCK & NAVIGATION
============================================================================ */
function updateLockIcons() {
  PROTECTED_PAGES.forEach((pageId) => {
    const el = document.getElementById("lock-" + pageId);
    if (el) el.textContent = unlockedPages[pageId] ? "🔓" : "🔒";
  });
}

function openPageDirectly(target) {
  if (target === "page-formulasi-3l") {
    state.activeLayerKey = "3L";
    target = "page-simulasi";
  } else if (target === "page-formulasi-5l") {
    state.activeLayerKey = "5L";
    target = "page-simulasi";
  } else if (target === "page-ppic") {
    target = "page-ppic-planning";
  }

  document.querySelectorAll(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.page === target));
  document.querySelectorAll(".page").forEach((p) => p.classList.toggle("active", p.id === target));

  const [title, sub] = (PAGE_META_I18N[state.lang] || PAGE_META_I18N.en)[target] || ["Welcome", ""];
  document.getElementById("topbarTitle").textContent = title;
  document.getElementById("topbarSubtitle").textContent = sub;
  document.getElementById("sidebar").classList.remove("open");

  if (target === "page-dashboard") renderDashboard();
  if (target === "page-simulasi") renderFormulationSimulationPage();
  if (target === "page-cost-report") renderCostReportPage();
  if (target === "page-customer-margin") renderCustomerMarginPage();
  if (target === "page-hpp") renderHppPage();
  if (target === "page-database-qc") renderDatabaseQc();
  if (target === "page-daily-report") renderDailyReport();
  if (target === "page-ppic-planning") renderPpicPlanningPage();
  if (target === "page-ppic-rm") renderPpicInventoryPage("rm");
  if (target === "page-ppic-aux") renderPpicInventoryPage("aux");
  if (target === "page-ppic-fg") renderPpicFgPage();
  if (target === "page-ppic-tech") renderPpicInventoryPage("tech");
}

function openPasswordModal(targetPage) {
  pendingProtectedPage = targetPage;
  const labelMap = {
    "page-dashboard": "Dashboard",
    "page-simulasi": "Formulation Simulation 3L&5L",
    "page-cost-report": "Production Cost Report",
    "page-customer-margin": "Customer Margin",
    "page-hpp": "Production Cost Reference"
  };
  const label = labelMap[targetPage] || "Protected Menu";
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
   FIRESTORE SYNC (CONFIG, CATALOG, DR CRUD, CUSTOMER MARGINS, PPIC JO & STOCK)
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
  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el && document.activeElement !== el) el.value = val;
  };
  setVal("globalLayerSwitch", state.activeLayerKey);
  setVal("globalLangSwitch", state.lang);
  setVal("hppHoursMonth", state.hpp.hoursMonth);
  setVal("hppPlnRate", state.hpp.plnRate);
  setVal("hppPowerVoltage", state.hpp.voltage);
  setVal("hppPowerPf", state.hpp.powerFactor);
  setVal("rateOs", state.hpp.laborRates.os);
  setVal("rateHl1", state.hpp.laborRates.hl1);
  setVal("rateHl2", state.hpp.laborRates.hl2);
  setVal("hppLaborBasis", state.hpp.laborBasis);
  setVal("cmDefaultMargin", state.hpp.defaultMarginPct ?? 15);
  setVal("cmNettDeduction", state.hpp.nettDeductionPct ?? 0);

  const incPack = document.getElementById("hppIncludePackaging");
  if (incPack) incPack.checked = !!state.hpp.includePackaging;
}

function syncDashDateRangeWithReports() {
  if (!state.dailyReports.length) return;
  const dates = state.dailyReports.map((r) => r.date).filter(Boolean).sort();
  if (!dates.length) return;
  const earliest = dates[0];
  const latest = dates[dates.length - 1];

  if (!userTouchedDashDateFilter) {
    const fromEl = document.getElementById("dashDateFrom");
    const toEl = document.getElementById("dashDateTo");
    if (fromEl && (!fromEl.value || earliest < fromEl.value)) fromEl.value = earliest;
    if (toEl && (!toEl.value || latest > toEl.value)) toEl.value = latest;
  }
  if (!userTouchedCrDateFilter) {
    const crFrom = document.getElementById("crDateFrom");
    const crTo = document.getElementById("crDateTo");
    if (crFrom && (!crFrom.value || earliest < crFrom.value)) crFrom.value = earliest;
    if (crTo && (!crTo.value || latest > crTo.value)) crTo.value = latest;
  }
}

function scheduleSaveConfigToFirebase(label = "", silentSuccess = false) {
  if (isApplyingRemote) return;
  const defaultLabel = state.lang === "id" ? "Pengaturan Aplikasi" : "App Settings";
  pendingConfigLabel = label || defaultLabel;
  if (!silentSuccess) pendingConfigSilentSuccess = false;
  hasPendingLocalConfig = true;

  if (!db) {
    hasPendingLocalConfig = false;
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
    return false;
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    hasPendingLocalConfig = false;
    setSyncStatus("Offline — Not Saved");
    notifySaveError(saveLabel, state.lang === "id" ? "Perangkat sedang offline." : "Device is offline.");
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
      deletedCatalogIds: state.deletedCatalogIds,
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
    notifySaveSuccess(saveLabel + " (Local)");
    return true;
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    setSyncStatus("Offline — Not Saved");
    notifySaveError(saveLabel, state.lang === "id" ? "Perangkat sedang offline." : "Device is offline.");
    return false;
  }
  try {
    setSyncStatus("Saving Formula...");
    const docId = makeSafeDocId(entry.id);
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

async function saveCustomerMarginToFirebase(cmObj, oldId = null) {
  const norm = normalizeCustomerMargin(cmObj);
  const label = `Customer Margin "${norm.customer}" (${norm.marginPct}%)`;

  if (oldId && oldId !== norm.id) {
    state.customerMargins = state.customerMargins.filter((c) => c.id !== oldId);
  }
  const idx = state.customerMargins.findIndex((c) => c.id === norm.id);
  if (idx >= 0) state.customerMargins[idx] = norm;
  else state.customerMargins.unshift(norm);
  refreshAllCalculatedViews();

  if (!db) {
    notifySaveSuccess(label + " (Local)");
    return true;
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    setSyncStatus("Offline — Not Saved");
    notifySaveError(label, state.lang === "id" ? "Perangkat sedang offline." : "Device is offline.");
    return false;
  }
  try {
    setSyncStatus("Saving Margin...");
    const ops = [
      writeWithTimeout(
        db.collection("customer_margins").doc(makeSafeDocId(norm.id)).set(sanitizeForFirestore({ ...norm, updatedBy: SESSION_CLIENT_ID }), { merge: true })
      )
    ];
    if (oldId && oldId !== norm.id) {
      ops.push(writeWithTimeout(db.collection("customer_margins").doc(makeSafeDocId(oldId)).delete()));
    }
    await Promise.all(ops);
    setSyncStatus("Firestore Synced");
    notifySaveSuccess(label);
    return true;
  } catch (err) {
    console.error(err);
    setSyncStatus("Margin Save Error");
    notifySaveError(label, getFirebaseErrorReason(err));
    return false;
  }
}

async function deleteCustomerMarginFromFirebase(cmId) {
  const target = state.customerMargins.find((c) => c.id === cmId);
  const label = target ? `Margin "${target.customer}"` : cmId;
  state.customerMargins = state.customerMargins.filter((c) => c.id !== cmId);
  refreshAllCalculatedViews();

  if (!db) {
    notifyDeleteSuccess(label + " (Local)");
    return true;
  }
  try {
    setSyncStatus("Deleting Margin...");
    await writeWithTimeout(db.collection("customer_margins").doc(makeSafeDocId(cmId)).delete());
    setSyncStatus("Firestore Synced");
    notifyDeleteSuccess(label);
    return true;
  } catch (err) {
    console.error(err);
    setSyncStatus("Delete Error");
    notifySaveError(label, getFirebaseErrorReason(err));
    return false;
  }
}

async function batchSaveCustomerMarginsToFirebase(cmList) {
  const clean = cmList.map((c) => normalizeCustomerMargin(c)).filter((c) => c.customer);
  if (!clean.length) return false;
  const label = state.lang === "id"
    ? `Upload Excel (${clean.length} Customer Margin)`
    : `Excel Upload (${clean.length} Customer Margins)`;

  const map = new Map(state.customerMargins.map((c) => [c.id, c]));
  clean.forEach((c) => map.set(c.id, c));
  state.customerMargins = Array.from(map.values());
  refreshAllCalculatedViews();

  if (!db) {
    notifySaveSuccess(label + " (Local)");
    return true;
  }
  try {
    setSyncStatus("Uploading Margins...");
    for (let i = 0; i < clean.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = db.batch();
      clean.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((cm) => {
        const ref = db.collection("customer_margins").doc(makeSafeDocId(cm.id));
        batch.set(ref, sanitizeForFirestore({ ...cm, updatedBy: SESSION_CLIENT_ID }), { merge: true });
      });
      await writeWithTimeout(batch.commit());
    }
    setSyncStatus("Firestore Synced");
    notifySaveSuccess(label);
    return true;
  } catch (err) {
    console.error(err);
    setSyncStatus("Upload Error");
    notifySaveError(label, getFirebaseErrorReason(err));
    return false;
  }
}

async function saveDailyReportToFirebase(newEntry) {
  const saveLabel = state.lang === "id"
    ? `Laporan Harian (${newEntry.spk || newEntry.date})`
    : `Daily Report (${newEntry.spk || newEntry.date})`;

  if (!db) {
    notifySaveSuccess(saveLabel + " (Local)");
    return true;
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    setSyncStatus("Offline — Not Saved");
    notifySaveError(saveLabel, state.lang === "id" ? "Perangkat sedang offline." : "Device is offline.");
    return false;
  }
  try {
    setSyncStatus("Saving Log...");
    const payload = sanitizeForFirestore({
      ...normalizeDailyReport(newEntry),
      createdAt: Date.now(),
      updatedBy: SESSION_CLIENT_ID
    });
    await writeWithTimeout(db.collection("daily_reports").add(payload));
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

async function updateDailyReportInFirebase(docId, localIdx, updatedEntry) {
  const norm = normalizeDailyReport(updatedEntry);
  const saveLabel = state.lang === "id"
    ? `Update Laporan Harian (${norm.spk || norm.date})`
    : `Update Daily Report (${norm.spk || norm.date})`;

  const existing = (docId ? state.dailyReports.find((r) => r._id === docId) : null) || state.dailyReports[localIdx];
  const merged = {
    ...norm,
    _id: docId || existing?._id || undefined,
    createdAt: existing?.createdAt || Date.now(),
    ppicAccStatus: existing?.ppicAccStatus || norm.ppicAccStatus || "PENDING",
    ppicAccQty: existing?.ppicAccQty !== undefined ? existing.ppicAccQty : norm.ppicAccQty,
    ppicAccAt: existing?.ppicAccAt || norm.ppicAccAt || null,
    updatedAt: Date.now()
  };

  const targetIdx = docId
    ? state.dailyReports.findIndex((r) => r._id === docId)
    : localIdx;
  if (targetIdx >= 0 && targetIdx < state.dailyReports.length) {
    state.dailyReports[targetIdx] = merged;
  }
  refreshAllCalculatedViews();

  if (!db || !docId) {
    notifySaveSuccess(saveLabel + (db ? "" : " (Local)"));
    return true;
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    setSyncStatus("Offline — Not Saved");
    notifySaveError(saveLabel, state.lang === "id" ? "Perangkat sedang offline." : "Device is offline.");
    return false;
  }
  try {
    setSyncStatus("Updating Log...");
    const { _id, ...toSave } = merged;
    const payload = sanitizeForFirestore({ ...toSave, updatedBy: SESSION_CLIENT_ID });
    await writeWithTimeout(db.collection("daily_reports").doc(docId).set(payload, { merge: true }));
    setSyncStatus("Firestore Synced");
    notifySaveSuccess(saveLabel);
    return true;
  } catch (err) {
    console.error(err);
    setSyncStatus("Log Update Error");
    notifySaveError(saveLabel, getFirebaseErrorReason(err));
    return false;
  }
}

async function deleteDailyReportFromFirebase(docId, localIdx, labelHint = "") {
  const label = state.lang === "id"
    ? `Laporan Harian (${labelHint || docId || "Log"})`
    : `Daily Report (${labelHint || docId || "Log"})`;

  if (docId) {
    state.dailyReports = state.dailyReports.filter((r) => r._id !== docId);
  } else if (Number.isInteger(localIdx) && localIdx >= 0) {
    state.dailyReports.splice(localIdx, 1);
  }
  refreshAllCalculatedViews();

  if (!db || !docId) {
    notifyDeleteSuccess(label + (db ? "" : " (Local)"));
    return true;
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    setSyncStatus("Offline — Not Deleted");
    notifySaveError(label, state.lang === "id" ? "Perangkat sedang offline." : "Device is offline.");
    return false;
  }
  try {
    setSyncStatus("Deleting Log...");
    await writeWithTimeout(db.collection("daily_reports").doc(docId).delete());
    setSyncStatus("Firestore Synced");
    notifyDeleteSuccess(label);
    return true;
  } catch (err) {
    console.error(err);
    setSyncStatus("Delete Error");
    notifySaveError(label, getFirebaseErrorReason(err));
    return false;
  }
}

async function updateDailyReportAccInFirebase(reportDocId, accQty, drRow) {
  const label = state.lang === "id"
    ? `ACC Finish Good (${drRow.spk})`
    : `Finish Good ACC (${drRow.spk})`;
  const nowTs = Date.now();
  const netPerRoll = drRow.qty > 0 ? Math.max(0, drRow.gross - drRow.core) : 0;
  const fgId = `fg__${drRow.spk}`;

  const idx = state.dailyReports.findIndex((r) => (r._id && r._id === reportDocId) || (!r._id && r === drRow));
  const prevAccQty = idx >= 0 && state.dailyReports[idx].ppicAccStatus === "ACC"
    ? (Number(state.dailyReports[idx].ppicAccQty) || 0)
    : 0;
  if (idx >= 0) {
    state.dailyReports[idx] = {
      ...state.dailyReports[idx],
      ppicAccStatus: "ACC",
      ppicAccQty: accQty,
      ppicAccAt: nowTs
    };
  }

  const deltaRolls = accQty - prevAccQty;
  const deltaNettKg = deltaRolls * netPerRoll;
  const existingFg = state.ppicInventory.find((it) => it.id === fgId);
  const updatedFg = existingFg
    ? normalizeInvItem({
        ...existingFg,
        qty: Math.max(0, existingFg.qty + deltaRolls),
        price: Math.max(0, (Number(existingFg.price) || 0) + deltaNettKg),
        updatedAt: nowTs
      }, "fg")
    : normalizeInvItem({
        id: fgId,
        type: "fg",
        code: drRow.spk,
        name: drRow.product,
        category: `${drRow.thickness}µm / ${drRow.line}`,
        supplier: "PPIC FG Staging",
        qty: Math.max(0, accQty),
        unit: "Rolls",
        minStock: 0,
        price: Math.max(0, accQty * netPerRoll),
        updatedAt: nowTs
      }, "fg");

  if (existingFg) {
    state.ppicInventory = state.ppicInventory.map((it) => (it.id === fgId ? updatedFg : it));
  } else {
    state.ppicInventory.push(updatedFg);
  }

  refreshAllCalculatedViews();

  if (!db) {
    notifySaveSuccess(label + " (Local)");
    return true;
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    setSyncStatus("Offline — Not Saved");
    notifySaveError(label, state.lang === "id" ? "Perangkat sedang offline." : "Device is offline.");
    return false;
  }

  try {
    setSyncStatus("Saving ACC...");
    const ops = [
      writeWithTimeout(db.collection("ppic_inventory").doc(makeSafeDocId(updatedFg.id)).set(sanitizeForFirestore({ ...updatedFg, updatedBy: SESSION_CLIENT_ID }), { merge: true }))
    ];
    if (reportDocId) {
      ops.push(
        writeWithTimeout(db.collection("daily_reports").doc(reportDocId).set(sanitizeForFirestore({
          ppicAccStatus: "ACC",
          ppicAccQty: accQty,
          ppicAccAt: nowTs,
          updatedBy: SESSION_CLIENT_ID
        }), { merge: true }))
      );
    }
    await Promise.all(ops);
    setSyncStatus("Firestore Synced");
    notifySaveSuccess(label);
    return true;
  } catch (err) {
    console.error(err);
    setSyncStatus("ACC Save Error");
    notifySaveError(label, getFirebaseErrorReason(err));
    return false;
  }
}

async function saveJobOrderToFirebase(joObj) {
  const norm = normalizeJobOrder(joObj);
  const label = `Job Order "${norm.spk}"`;
  const idx = state.ppicJobOrders.findIndex((j) => j.id === norm.id);
  if (idx >= 0) state.ppicJobOrders[idx] = norm;
  else state.ppicJobOrders.unshift(norm);
  refreshAllCalculatedViews();

  if (!db) {
    notifySaveSuccess(label + " (Local)");
    return true;
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    setSyncStatus("Offline — Not Saved");
    notifySaveError(label, state.lang === "id" ? "Perangkat sedang offline." : "Device is offline.");
    return false;
  }
  try {
    setSyncStatus("Saving Job Order...");
    const payload = sanitizeForFirestore({ ...norm, updatedBy: SESSION_CLIENT_ID });
    await writeWithTimeout(db.collection("ppic_job_orders").doc(makeSafeDocId(norm.id)).set(payload, { merge: true }));
    setSyncStatus("Firestore Synced");
    notifySaveSuccess(label);
    return true;
  } catch (err) {
    console.error(err);
    setSyncStatus("Job Order Error");
    notifySaveError(label, getFirebaseErrorReason(err));
    return false;
  }
}

async function deleteJobOrderFromFirebase(jobId) {
  const label = `Job Order "${jobId}"`;
  state.ppicJobOrders = state.ppicJobOrders.filter((j) => j.id !== jobId);
  refreshAllCalculatedViews();

  if (!db) {
    notifyDeleteSuccess(label + " (Local)");
    return true;
  }
  try {
    setSyncStatus("Deleting Job Order...");
    await writeWithTimeout(db.collection("ppic_job_orders").doc(makeSafeDocId(jobId)).delete());
    setSyncStatus("Firestore Synced");
    notifyDeleteSuccess(label);
    return true;
  } catch (err) {
    console.error(err);
    setSyncStatus("Delete Error");
    notifySaveError(label, getFirebaseErrorReason(err));
    return false;
  }
}

async function batchSaveJobOrdersToFirebase(joList) {
  const clean = joList.map((j) => normalizeJobOrder(j)).filter((j) => j.spk);
  if (!clean.length) return false;
  const label = state.lang === "id"
    ? `Upload Excel (${clean.length} Job Orders)`
    : `Excel Upload (${clean.length} Job Orders)`;

  const map = new Map(state.ppicJobOrders.map((j) => [j.id, j]));
  clean.forEach((j) => map.set(j.id, j));
  state.ppicJobOrders = Array.from(map.values());
  refreshAllCalculatedViews();

  if (!db) {
    notifySaveSuccess(label + " (Local)");
    return true;
  }
  try {
    setSyncStatus("Uploading Schedule...");
    for (let i = 0; i < clean.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = db.batch();
      clean.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((jo) => {
        const ref = db.collection("ppic_job_orders").doc(makeSafeDocId(jo.id));
        batch.set(ref, sanitizeForFirestore({ ...jo, updatedBy: SESSION_CLIENT_ID }), { merge: true });
      });
      await writeWithTimeout(batch.commit());
    }
    setSyncStatus("Firestore Synced");
    notifySaveSuccess(label);
    return true;
  } catch (err) {
    console.error(err);
    setSyncStatus("Upload Error");
    notifySaveError(label, getFirebaseErrorReason(err));
    return false;
  }
}

async function saveInvItemToFirebase(itemObj) {
  const norm = normalizeInvItem(itemObj);
  const label = `${norm.type.toUpperCase()} "${norm.code}"`;
  const idx = state.ppicInventory.findIndex((it) => it.id === norm.id);
  if (idx >= 0) state.ppicInventory[idx] = norm;
  else state.ppicInventory.unshift(norm);
  refreshAllCalculatedViews();

  if (!db) {
    notifySaveSuccess(label + " (Local)");
    return true;
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    setSyncStatus("Offline — Not Saved");
    notifySaveError(label, state.lang === "id" ? "Perangkat sedang offline." : "Device is offline.");
    return false;
  }
  try {
    setSyncStatus("Saving Stock...");
    const payload = sanitizeForFirestore({ ...norm, updatedBy: SESSION_CLIENT_ID });
    await writeWithTimeout(db.collection("ppic_inventory").doc(makeSafeDocId(norm.id)).set(payload, { merge: true }));
    setSyncStatus("Firestore Synced");
    notifySaveSuccess(label);
    return true;
  } catch (err) {
    console.error(err);
    setSyncStatus("Stock Save Error");
    notifySaveError(label, getFirebaseErrorReason(err));
    return false;
  }
}

async function deleteInvItemFromFirebase(itemId) {
  const target = state.ppicInventory.find((it) => it.id === itemId);
  const label = target ? `${target.type.toUpperCase()} "${target.code}"` : itemId;
  state.ppicInventory = state.ppicInventory.filter((it) => it.id !== itemId);
  refreshAllCalculatedViews();

  if (!db) {
    notifyDeleteSuccess(label + " (Local)");
    return true;
  }
  try {
    setSyncStatus("Deleting Stock...");
    await writeWithTimeout(db.collection("ppic_inventory").doc(makeSafeDocId(itemId)).delete());
    setSyncStatus("Firestore Synced");
    notifyDeleteSuccess(label);
    return true;
  } catch (err) {
    console.error(err);
    setSyncStatus("Delete Error");
    notifySaveError(label, getFirebaseErrorReason(err));
    return false;
  }
}

async function batchSaveInvItemsToFirebase(items, type) {
  const clean = items.map((it) => normalizeInvItem(it, type)).filter((it) => it.code);
  if (!clean.length) return false;
  const label = state.lang === "id"
    ? `Upload Excel ${type.toUpperCase()} (${clean.length} item)`
    : `Excel Upload ${type.toUpperCase()} (${clean.length} items)`;

  const map = new Map(state.ppicInventory.map((it) => [it.id, it]));
  clean.forEach((it) => map.set(it.id, it));
  state.ppicInventory = Array.from(map.values());
  refreshAllCalculatedViews();

  if (!db) {
    notifySaveSuccess(label + " (Local)");
    return true;
  }
  try {
    setSyncStatus("Uploading Stock...");
    for (let i = 0; i < clean.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = db.batch();
      clean.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((it) => {
        const ref = db.collection("ppic_inventory").doc(makeSafeDocId(it.id));
        batch.set(ref, sanitizeForFirestore({ ...it, updatedBy: SESSION_CLIENT_ID }), { merge: true });
      });
      await writeWithTimeout(batch.commit());
    }
    setSyncStatus("Firestore Synced");
    notifySaveSuccess(label);
    return true;
  } catch (err) {
    console.error(err);
    setSyncStatus("Upload Error");
    notifySaveError(label, getFirebaseErrorReason(err));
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
    const jobOrdersRef = db.collection("ppic_job_orders");
    const inventoryRef = db.collection("ppic_inventory");
    const marginsRef = db.collection("customer_margins");

    const configSnap = await writeWithTimeout(configRef.get());
    if (!configSnap.exists) {
      const ts = Date.now();
      lastLocalConfigWriteAt = ts;
      await writeWithTimeout(configRef.set(sanitizeForFirestore({
        activeLayerKey: state.activeLayerKey,
        lang: state.lang,
        deletedCatalogIds: state.deletedCatalogIds,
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
      state.dailyReports.forEach((row, idx) =>
        batch.set(reportsRef.doc(), sanitizeForFirestore({ ...normalizeDailyReport(row), createdAt: baseTime + idx }))
      );
      await writeWithTimeout(batch.commit());
    }

    const joCheck = await writeWithTimeout(jobOrdersRef.limit(1).get());
    if (joCheck.empty) {
      const batch = db.batch();
      DEFAULT_JOB_ORDERS.forEach((jo) => {
        const norm = normalizeJobOrder(jo);
        batch.set(jobOrdersRef.doc(makeSafeDocId(norm.id)), sanitizeForFirestore(norm));
      });
      await writeWithTimeout(batch.commit());
    }

    const invCheck = await writeWithTimeout(inventoryRef.limit(1).get());
    if (invCheck.empty) {
      const batch = db.batch();
      DEFAULT_INVENTORY.forEach((it) => {
        const norm = normalizeInvItem(it);
        batch.set(inventoryRef.doc(makeSafeDocId(norm.id)), sanitizeForFirestore(norm));
      });
      await writeWithTimeout(batch.commit());
    }

    const cmCheck = await writeWithTimeout(marginsRef.limit(1).get());
    if (cmCheck.empty) {
      const batch = db.batch();
      DEFAULT_CUSTOMER_MARGINS.forEach((cm) => {
        const norm = normalizeCustomerMargin(cm);
        batch.set(marginsRef.doc(makeSafeDocId(norm.id)), sanitizeForFirestore(norm));
      });
      await writeWithTimeout(batch.commit());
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
      if (Array.isArray(data.deletedCatalogIds)) {
        state.deletedCatalogIds = [...new Set(data.deletedCatalogIds)];
        state.catalog = state.catalog.filter((c) => !state.deletedCatalogIds.includes(c.id));
      }
      if (data.resinPrices) applyResinPricesFromCloud(data.resinPrices);
      if (data.form3L) {
        const keepCustom3L = state.modifyUnlocked["3L"] ? cloneMatrix(state.form3L.custom) : null;
        Object.assign(state.form3L, data.form3L, {
          lineSpeed: Math.min(MAX_LINE_SPEED_MPM, Number(data.form3L.lineSpeed) || state.form3L.lineSpeed || 150),
          rollLength: Number(data.form3L.rollLength) || state.form3L.rollLength || 1500,
          rollCalcMode: data.form3L.rollCalcMode || state.form3L.rollCalcMode || "length",
          targetMargin: Number.isFinite(Number(data.form3L.targetMargin)) ? Number(data.form3L.targetMargin) : (state.form3L.targetMargin ?? 15),
          vatRate: Number.isFinite(Number(data.form3L.vatRate)) ? Number(data.form3L.vatRate) : (state.form3L.vatRate ?? 11),
          custom: keepCustom3L || cloneMatrix(data.form3L.custom || state.form3L.custom)
        });
      }
      if (data.form5L) {
        const keepCustom5L = state.modifyUnlocked["5L"] ? cloneMatrix(state.form5L.custom) : null;
        Object.assign(state.form5L, data.form5L, {
          lineSpeed: Math.min(MAX_LINE_SPEED_MPM, Number(data.form5L.lineSpeed) || state.form5L.lineSpeed || 150),
          rollLength: Number(data.form5L.rollLength) || state.form5L.rollLength || 1500,
          rollCalcMode: data.form5L.rollCalcMode || state.form5L.rollCalcMode || "length",
          targetMargin: Number.isFinite(Number(data.form5L.targetMargin)) ? Number(data.form5L.targetMargin) : (state.form5L.targetMargin ?? 15),
          vatRate: Number.isFinite(Number(data.form5L.vatRate)) ? Number(data.form5L.vatRate) : (state.form5L.vatRate ?? 11),
          custom: keepCustom5L || cloneMatrix(data.form5L.custom || state.form5L.custom)
        });
      }
      if (data.hpp) {
        Object.assign(state.hpp, data.hpp);
        state.hpp.micronAmperes = { ...DEFAULT_MICRON_AMPERE, ...(data.hpp.micronAmperes || {}) };
        const migratedSpeedMap = { ...DEFAULT_MICRON_SPEED_AMPERE };
        Object.entries(state.hpp.micronAmperes).forEach(([m, a]) => {
          if (Number(a) > 0) migratedSpeedMap[`${Math.round(Number(m))}@${MAX_LINE_SPEED_MPM}`] = Number(a);
        });
        state.hpp.micronSpeedAmperes = { ...migratedSpeedMap, ...(data.hpp.micronSpeedAmperes || {}) };
        state.hpp.laborRates = { os: 94500, hl1: 109500, hl2: 131250, ...(data.hpp.laborRates || {}) };
        state.hpp.directStaff = { os: 2, hl1: 1, hl2: 1, ...(data.hpp.directStaff || {}) };
        state.hpp.indirectStaff = { os: 1, hl1: 1, hl2: 1, ...(data.hpp.indirectStaff || {}) };
        state.hpp.packagingByProduct = {
          ...JSON.parse(JSON.stringify(DEFAULT_PACKAGING_BY_PRODUCT)),
          ...(data.hpp.packagingByProduct || {})
        };
        if (!Number.isFinite(Number(state.hpp.defaultMarginPct))) state.hpp.defaultMarginPct = 15;
        if (!Number.isFinite(Number(state.hpp.nettDeductionPct))) state.hpp.nettDeductionPct = 0;
      }
      ensureValidActiveRecipes();
      syncStaticInputsFromState();
      refreshAllCalculatedViews();
      isApplyingRemote = false;
      setSyncStatus("Firestore Synced");
    }, (err) => {
      console.error(err);
      setSyncStatus("Config Sync Error");
    });

    catalogRef.onSnapshot((snap) => {
      const defaults = buildDefaultCatalog().filter((c) => !state.deletedCatalogIds.includes(c.id));
      const map = new Map(defaults.map((c) => [c.id, c]));
      snap.forEach((doc) => {
        const item = doc.data();
        if (item?.id && !state.deletedCatalogIds.includes(item.id)) {
          map.set(item.id, item);
        }
      });
      state.catalog = Array.from(map.values());
      ensureValidActiveRecipes();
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
    });

    jobOrdersRef.onSnapshot((snapshot) => {
      const rows = [];
      snapshot.forEach((doc) => rows.push(normalizeJobOrder({ _id: doc.id, ...doc.data() })));
      rows.sort((a, b) => (b.scheduleDate || "").localeCompare(a.scheduleDate || "") || (a.spk || "").localeCompare(b.spk || ""));
      state.ppicJobOrders = rows;
      refreshAllCalculatedViews();
    }, (err) => {
      console.error(err);
      setSyncStatus("Job Orders Sync Error");
    });

    inventoryRef.onSnapshot((snapshot) => {
      const rows = [];
      snapshot.forEach((doc) => rows.push(normalizeInvItem({ _id: doc.id, ...doc.data() })));
      rows.sort((a, b) => (a.code || "").localeCompare(b.code || ""));
      state.ppicInventory = rows;
      refreshAllCalculatedViews();
    }, (err) => {
      console.error(err);
      setSyncStatus("Inventory Sync Error");
    });

    marginsRef.onSnapshot((snapshot) => {
      const rows = [];
      snapshot.forEach((doc) => rows.push(normalizeCustomerMargin({ _id: doc.id, ...doc.data() })));
      rows.sort((a, b) => (a.customer || "").localeCompare(b.customer || "") || (a.product || "").localeCompare(b.product || ""));
      state.customerMargins = rows;
      refreshAllCalculatedViews();
    }, (err) => {
      console.error(err);
      setSyncStatus("Margin Sync Error");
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
function calcKwFromAmpere(ampere, voltage = state.hpp.voltage, pf = state.hpp.powerFactor) {
  const v = Number(voltage) || 380;
  const cosphi = Number(pf) || 0.85;
  const a = Number(ampere) || 0;
  return (1.7320508 * v * a * cosphi) / 1000;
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

  const lineSpeed = Math.max(0, Number(formObj.lineSpeed) || 0);
  const speedSafe = lineSpeed > 0 && lineSpeed <= MAX_LINE_SPEED_MPM;
  const output = (lineSpeed * 60 * formObj.thickness * formObj.dieWidth * density) / 1000000;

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
    const out = output * share;
    const thick = formObj.thickness * share;
    const safe = out <= formObj.maxSafe[idx];
    return { screw: formObj.screws[idx], share, thick, out, maxSafe: formObj.maxSafe[idx], status: safe ? "SAFE" : "OVERLOAD" };
  });

  const shareTotal = sA + sB + sC;
  const machineReady = Math.abs(shareTotal - 1) < 0.001 && speedSafe && output <= 350 && layers.every((l) => l.status === "SAFE");
  return { recipe, items, wMap, resinNet, density, netRoll, gsm, lineSpeed, speedSafe, output, qc, sumA, sumB, sumC, validComp, layers, shareTotal, machineReady };
}

function computeDailyReportCostContext(simFormObj = null, simCalc = null) {
  const reports = state.dailyReports || [];
  let totNettKg = 0;
  let totRolls = 0;
  let totWasteKg = 0;
  let totRuntimeMin = 0;

  const shiftSet = new Set();
  const daySet = new Set();
  const micronSpeedAgg = {};
  const prodAgg = {};

  reports.forEach((raw) => {
    const r = normalizeDailyReport(raw);
    const nettKg = Math.max(0, (r.gross - r.core) * r.qty);
    totNettKg += nettKg;
    totRolls += r.qty;
    totWasteKg += r.waste;
    totRuntimeMin += r.runtime;

    if (r.date) {
      daySet.add(r.date);
      shiftSet.add(`${r.date}|S${r.shift}`);
    }

    const msKey = makeMicronSpeedKey(r.thickness, r.speed);
    if (!micronSpeedAgg[msKey]) {
      micronSpeedAgg[msKey] = {
        micron: Math.round(r.thickness),
        speed: Math.round(r.speed),
        rolls: 0,
        nettKg: 0,
        runtimeMin: 0
      };
    }
    micronSpeedAgg[msKey].rolls += r.qty;
    micronSpeedAgg[msKey].nettKg += nettKg;
    micronSpeedAgg[msKey].runtimeMin += r.runtime;

    if (!prodAgg[r.product]) prodAgg[r.product] = { rolls: 0, nettKg: 0 };
    prodAgg[r.product].rolls += r.qty;
    prodAgg[r.product].nettKg += nettKg;
  });

  const drShiftCount = shiftSet.size;
  const drDayCount = daySet.size;
  const drWastePct = totNettKg > 0 ? Math.min(0.5, totWasteKg / totNettKg) : 0;
  const drAvgOutHr = totRuntimeMin > 0 ? totNettKg / (totRuntimeMin / 60) : 0;
  const drAvgNetRollKg = totRolls > 0 ? totNettKg / totRolls : 0;

  const activeForm = simFormObj || (state.activeLayerKey === "3L" ? state.form3L : state.form5L);
  const activeCalc = simCalc || calcFormulation(state.activeLayerKey, activeForm);
  const simBatchKg = Math.max(1, Number(activeForm.batchKg) || 1000);
  const simLineSpeed = Math.min(MAX_LINE_SPEED_MPM, Math.max(10, Number(activeForm.lineSpeed) || 150));
  const simDieWidth = Math.max(100, Number(activeForm.dieWidth) || 1500);
  const simDensity = activeCalc.density || 0.918;
  const activeMicronSpeedKey = makeMicronSpeedKey(activeForm.thickness, simLineSpeed);

  const allKeys = new Set([
    ...Object.keys(state.hpp.micronSpeedAmperes || {}),
    ...Object.keys(micronSpeedAgg),
    activeMicronSpeedKey
  ]);

  const sortedKeys = Array.from(allKeys)
    .map((k) => ({ key: k, ...parseMicronSpeedKey(k) }))
    .filter((o) => Number.isFinite(o.micron) && o.micron > 0 && Number.isFinite(o.speed) && o.speed > 0)
    .sort((a, b) => a.micron - b.micron || a.speed - b.speed);

  let powerTotRunHr = 0;
  let powerTotKwh = 0;
  let powerTotCostRp = 0;
  let powerTotNettKg = 0;

  const micronPowerRows = sortedKeys.map(({ key, micron, speed }) => {
    const agg = micronSpeedAgg[key] || { rolls: 0, nettKg: 0, runtimeMin: 0 };
    const amp = Number(state.hpp.micronSpeedAmperes?.[key]) || getAmpereForMicronSpeed(micron, speed);
    const kw = calcKwFromAmpere(amp, state.hpp.voltage, state.hpp.powerFactor);
    const costPerHr = kw * state.hpp.plnRate;
    const runHr = agg.runtimeMin / 60;
    const energyKwh = kw * runHr;
    const costRp = energyKwh * state.hpp.plnRate;
    const costPerKg = agg.nettKg > 0 ? costRp / agg.nettKg : 0;

    const simCapKgHr = (speed * 60 * micron * simDieWidth * simDensity) / 1000000;
    const simBatchHr = simCapKgHr > 0 ? simBatchKg / simCapKgHr : 0;
    const simCostPerKg = simBatchKg > 0 ? (kw * simBatchHr * state.hpp.plnRate) / simBatchKg : 0;

    powerTotRunHr += runHr;
    powerTotKwh += energyKwh;
    powerTotCostRp += costRp;
    powerTotNettKg += agg.nettKg;

    return {
      key, micron, speed, amp, kw, costPerHr,
      rolls: agg.rolls, nettKg: agg.nettKg, runHr, energyKwh, costRp, costPerKg,
      simCapKgHr, simBatchHr, simCostPerKg
    };
  });

  const avgDrKw = powerTotRunHr > 0 ? powerTotKwh / powerTotRunHr : (Number(state.hpp.kwLoad) || 145);
  const drPowerCostPerKg = powerTotNettKg > 0 ? powerTotCostRp / powerTotNettKg : 0;

  const rates = state.hpp.laborRates || { os: 94500, hl1: 109500, hl2: 131250 };
  const daysPerMonth = (Number(state.hpp.hoursMonth) || 572) / 22;
  const calcLaborGroup = (key, label, counts) => {
    const os = Number(counts?.os) || 0;
    const hl1 = Number(counts?.hl1) || 0;
    const hl2 = Number(counts?.hl2) || 0;
    const totalPeople = os + hl1 + hl2;
    const totalUnitCost = os * rates.os + hl1 * rates.hl1 + hl2 * rates.hl2;
    const avgRatePerPerson = totalPeople > 0 ? totalUnitCost / totalPeople : 0;
    const costPerDay = state.hpp.laborBasis === "day" ? totalUnitCost : totalUnitCost * 3;
    const costPerMonth = costPerDay * daysPerMonth;
    const costPerHour = (Number(state.hpp.hoursMonth) || 572) > 0 ? costPerMonth / state.hpp.hoursMonth : 0;
    const totalDrCost = state.hpp.laborBasis === "day"
      ? totalUnitCost * drDayCount
      : totalUnitCost * drShiftCount;
    const costPerKgDr = totNettKg > 0 ? totalDrCost / totNettKg : 0;

    return {
      key, label, os, hl1, hl2,
      totalPeople, avgRatePerPerson, totalUnitCost,
      costPerShift: totalUnitCost,
      costPerDay, costPerMonth, costPerHour, totalDrCost, costPerKgDr
    };
  };

  const directLabor = calcLaborGroup("directStaff", "Direct Operators", state.hpp.directStaff);
  const indirectLabor = calcLaborGroup("indirectStaff", "Indirect Staff", state.hpp.indirectStaff);

  const allProducts = [...new Set([
    ...PRODUCT_CATALOG,
    ...Object.keys(state.hpp.packagingByProduct || {}),
    ...Object.keys(prodAgg)
  ])];

  let packTotCostMo = 0;
  let packTotDeliveryRolls = 0;
  let packTotEstNettKgMo = 0;

  const packagingRows = allProducts.map((product) => {
    const cfg = state.hpp.packagingByProduct?.[product] || DEFAULT_PACKAGING_BY_PRODUCT[product] || { rollsPerCarton: 6, cartonPrice: 12000, corePrice: 2200, deliveryRollsMo: 5000 };
    const rollsPerCarton = Math.max(1, Number(cfg.rollsPerCarton) || 1);
    const cartonPrice = Number(cfg.cartonPrice) || 0;
    const corePrice = Number(cfg.corePrice) || 0;
    const deliveryRollsMo = Math.max(0, Number(cfg.deliveryRollsMo) || 0);

    const drInfo = prodAgg[product] || { rolls: 0, nettKg: 0 };
    const avgNetRollKg = drInfo.rolls > 0 ? drInfo.nettKg / drInfo.rolls : 2.0;
    const cartonPerRoll = cartonPrice / rollsPerCarton;
    const totalPackPerRoll = corePrice + cartonPerRoll;
    const packCostMo = deliveryRollsMo * totalPackPerRoll;

    packTotDeliveryRolls += deliveryRollsMo;
    packTotCostMo += packCostMo;
    packTotEstNettKgMo += deliveryRollsMo * avgNetRollKg;

    return { product, rollsPerCarton, cartonPrice, corePrice, cartonPerRoll, totalPackPerRoll, packCostMo, avgNetRollKg };
  });

  const avgPackPerRoll = packagingRows.length > 0
    ? packagingRows.reduce((s, p) => s + p.totalPackPerRoll, 0) / packagingRows.length
    : 0;
  const avgPackPerKg = packTotEstNettKgMo > 0 ? packTotCostMo / packTotEstNettKgMo : 0;

  return {
    totNettKg, totRolls, totWasteKg, totRuntimeMin,
    drShiftCount, drDayCount, drWastePct, drAvgOutHr, drAvgNetRollKg,
    simBatchKg, micronPowerRows, avgDrKw, drPowerCostPerKg,
    directLabor, indirectLabor,
    packagingRows, packTotCostMo, avgPackPerRoll, avgPackPerKg
  };
}

function calcFohAndHpp(layerKey, activeFormObj, opts = {}) {
  const f = calcFormulation(layerKey, activeFormObj, opts.recipeOverride || null);
  const h = state.hpp;
  const drCtx = computeDailyReportCostContext(activeFormObj, f);
  const hoursMo = Number(h.hoursMonth) || 572;

  const drBaseOutHr = drCtx.drAvgOutHr > 0 ? drCtx.drAvgOutHr : (f.output > 0 ? f.output : 200);
  const outAct = opts.outputOverride > 0 ? opts.outputOverride : drBaseOutHr;
  const wasteAct = opts.wasteOverride !== undefined && opts.wasteOverride !== null ? opts.wasteOverride : drCtx.drWastePct;
  const drNetRollKg = drCtx.drAvgNetRollKg > 0 ? drCtx.drAvgNetRollKg : f.netRoll;

  const simBatchKg = Math.max(1, Number(activeFormObj.batchKg) || 1000);
  const simCapKgHr = f.output > 0 ? f.output : drBaseOutHr;
  const simBatchHours = simCapKgHr > 0 ? simBatchKg / simCapKgHr : 0;
  const simBatchShifts = Math.max(1, Math.ceil(simBatchHours / 8));
  const simBatchDays = Math.max(1, Math.ceil(simBatchHours / 22));

  let powerKw = drCtx.avgDrKw;
  let powerHr = powerKw * h.plnRate;
  let powerMo = powerHr * hoursMo;
  let powerKg = drCtx.totNettKg > 0 ? drCtx.drPowerCostPerKg : (powerHr / outAct);

  if (opts.kwOverride !== undefined && opts.kwOverride !== null) {
    powerKw = opts.kwOverride;
    powerHr = powerKw * h.plnRate;
    powerMo = powerHr * hoursMo;
    powerKg = outAct > 0 ? powerHr / outAct : 0;
  }

  const mAmp = getAmpereForMicronSpeed(activeFormObj.thickness, f.lineSpeed);
  const simPowerKw = calcKwFromAmpere(mAmp, h.voltage, h.powerFactor);
  const simPowerBatchCost = simPowerKw * simBatchHours * h.plnRate;
  const simPowerKg = simBatchKg > 0 ? simPowerBatchCost / simBatchKg : 0;

  const dirMo = drCtx.directLabor.costPerMonth;
  const dirHr = drCtx.directLabor.costPerHour;
  const dirKg = drCtx.totNettKg > 0 ? drCtx.directLabor.costPerKgDr : (outAct > 0 ? dirHr / outAct : 0);
  const dirSimBatchCost = state.hpp.laborBasis === "day"
    ? drCtx.directLabor.costPerDay * simBatchDays
    : drCtx.directLabor.costPerShift * simBatchShifts;
  const dirSimKg = simBatchKg > 0 ? dirSimBatchCost / simBatchKg : 0;

  const indMo = drCtx.indirectLabor.costPerMonth;
  const indHr = drCtx.indirectLabor.costPerHour;
  const indKg = drCtx.totNettKg > 0 ? drCtx.indirectLabor.costPerKgDr : (outAct > 0 ? indHr / outAct : 0);
  const indSimBatchCost = state.hpp.laborBasis === "day"
    ? drCtx.indirectLabor.costPerDay * simBatchDays
    : drCtx.indirectLabor.costPerShift * simBatchShifts;
  const indSimKg = simBatchKg > 0 ? indSimBatchCost / simBatchKg : 0;

  const maintHr = h.maintMonth / hoursMo;
  const deprHr = h.deprMonth / hoursMo;
  const ovhHr = h.overheadMonth / hoursMo;

  const maintSimKg = simBatchKg > 0 ? (maintHr * simBatchHours) / simBatchKg : 0;
  const deprSimKg = simBatchKg > 0 ? (deprHr * simBatchHours) / simBatchKg : 0;
  const ovhSimKg = simBatchKg > 0 ? (ovhHr * simBatchHours) / simBatchKg : 0;

  const packMo = h.includePackaging ? drCtx.packTotCostMo : 0;
  const packHr = h.includePackaging ? (packMo / hoursMo) : 0;
  const packKg = h.includePackaging ? drCtx.avgPackPerKg : 0;
  const packParam = drCtx.avgPackPerRoll;

  let packSimKg = 0;
  if (h.includePackaging) {
    const rollNet = opts.netRollOverride > 0 ? opts.netRollOverride : f.netRoll;
    const prodKey = opts.productNameForPackaging || activeFormObj.recipe || "";
    const matchedPack = drCtx.packagingRows.find((p) => p.product === prodKey)
      || drCtx.packagingRows.find((p) => parseMicronFromProduct(p.product) === Math.round(Number(activeFormObj.thickness) || 17));
    if (matchedPack && rollNet > 0) {
      const simBatchRolls = Math.max(1, Math.ceil(simBatchKg / rollNet));
      const simBatchCartons = Math.max(1, Math.ceil(simBatchRolls / matchedPack.rollsPerCarton));
      const simBatchPackCost = (simBatchRolls * matchedPack.corePrice) + (simBatchCartons * matchedPack.cartonPrice);
      packSimKg = simBatchPackCost / simBatchKg;
    } else {
      packSimKg = drCtx.avgPackPerKg;
    }
  }

  const rows = [
    { name: "1. Machine & Utility Power", param: powerKw, unit: "kW (Ref)", mo: powerMo, hr: powerHr, kg: powerKg, simKg: simPowerKg, note: `PLN ${fmtRp(h.plnRate)}/kWh | ${h.voltage}V cos φ ${h.powerFactor}`, tabLink: "power" },
    { name: "2. Direct Operators (Per Person)", param: drCtx.directLabor.totalPeople, unit: "Orang", mo: dirMo, hr: dirHr, kg: dirKg, simKg: dirSimKg, note: `Avg ${fmtRp(drCtx.directLabor.avgRatePerPerson)}/org | OS:${drCtx.directLabor.os} HL1:${drCtx.directLabor.hl1} HL2:${drCtx.directLabor.hl2}`, tabLink: "labor" },
    { name: "3. Indirect Staff (Per Person)", param: drCtx.indirectLabor.totalPeople, unit: "Orang", mo: indMo, hr: indHr, kg: indKg, simKg: indSimKg, note: `Avg ${fmtRp(drCtx.indirectLabor.avgRatePerPerson)}/org | OS:${drCtx.indirectLabor.os} HL1:${drCtx.indirectLabor.hl1} HL2:${drCtx.indirectLabor.hl2}`, tabLink: "labor" },
    { name: "4. Spare Parts, Oil & Maintenance", param: 1, unit: "Pkg/Mo", mo: h.maintMonth, hr: maintHr, kg: maintHr / outAct, simKg: maintSimKg, note: "Screen mesh, heaters & maintenance", editMoneyKey: "maintMonth" },
    { name: "5. Machine & Building Depreciation", param: 1, unit: "Pkg/Mo", mo: h.deprMonth, hr: deprHr, kg: deprHr / outAct, simKg: deprSimKg, note: "Line & facility depreciation", editMoneyKey: "deprMonth" },
    { name: "6. Plant Overhead (Forklift/EHS/GA)", param: 1, unit: "Pkg/Mo", mo: h.overheadMonth, hr: ovhHr, kg: ovhHr / outAct, simKg: ovhSimKg, note: "Fuel, water, EHS & admin", editMoneyKey: "overheadMonth" },
    { name: "7. Packaging (Core + Carton/Product)", param: packParam, unit: "Rp/Roll", mo: packMo, hr: packHr, kg: packKg, simKg: packSimKg, note: h.includePackaging ? "Active in Costing (Avg Rp/Roll)" : "Disabled in Packaging tab", tabLink: "packaging" }
  ];

  const totalMo = rows.reduce((s, r) => s + r.mo, 0);
  const totalHr = rows.reduce((s, r) => s + r.hr, 0);
  const totalKg = rows.reduce((s, r) => s + r.kg, 0);
  const totalSimKg = rows.reduce((s, r) => s + r.simKg, 0);
  const wasteKg = wasteAct < 0.99 ? f.resinNet * (wasteAct / (1 - wasteAct)) : 0;
  const hppAllIn = f.resinNet + wasteKg + totalKg;
  const simHppAllIn = f.resinNet + wasteKg + totalSimKg;

  return {
    form: f, drCtx, rows,
    outAct, drNetRollKg,
    totalMo, totalHr, totalKg, totalSimKg,
    simBatchKg, simBatchHours, simBatchShifts, simBatchDays,
    simPowerAmp: mAmp, simPowerKw, simPowerKg,
    wasteAct, wasteKg, hppAllIn, simHppAllIn
  };
}

function getAllCatalogCalculations() {
  return state.catalog
    .filter((item) => !state.deletedCatalogIds.includes(item.id))
    .map((item) => {
      const baseForm = item.layerKey === "3L" ? state.form3L : state.form5L;
      const tempForm = {
        ...baseForm,
        recipe: item.name,
        shares: [...(item.shares || baseForm.shares)],
        custom: cloneMatrix(item.matrix),
        thickness: item.thickness || baseForm.thickness,
        lineSpeed: Math.min(MAX_LINE_SPEED_MPM, Number(item.lineSpeed) || baseForm.lineSpeed || 150)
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

  filtered.forEach((raw) => {
    const r = normalizeDailyReport(raw);
    const nett = (r.gross - r.core) * r.qty;
    const runtime = r.runtime;
    const target = 2000 * (runtime / 480);
    const kw = calcKwFromAmpere(r.ampere, state.hpp.voltage, state.hpp.powerFactor);
    const kwh = runtime > 0 ? kw * (runtime / 60) : nett * r.coeff;

    totQty += r.qty; totNett += nett; totTarget += target; totRun += runtime; totWaste += r.waste; totKwh += kwh;
    ltProc += r.procLt; ltCo += r.coLt; dtMaint += r.maintDt; dtOther += r.ordDt + r.mpDt + r.extDt;

    if (r.product) {
      if (!prodMap[r.product]) prodMap[r.product] = { qty: 0, nett: 0, runtime: 0, target: 0, waste: 0 };
      prodMap[r.product].qty += r.qty;
      prodMap[r.product].nett += nett;
      prodMap[r.product].runtime += runtime;
      prodMap[r.product].target += target;
      prodMap[r.product].waste += r.waste;
    }

    if (r.coord) coordMap[r.coord] = (coordMap[r.coord] || 0) + nett;
    if (r.line) {
      if (!lineMap[r.line]) lineMap[r.line] = { nett: 0, target: 0 };
      lineMap[r.line].nett += nett;
      lineMap[r.line].target += target;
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

function computeJobOrderStatus(jo) {
  const spkKey = String(jo?.spk || "").trim().toUpperCase();
  const matchedLogs = (state.dailyReports || []).filter(
    (r) => String(r?.spk || "").trim().toUpperCase() === spkKey
  );

  let drProdRolls = 0;
  let ppicAccRolls = 0;
  let effectiveFulfilledRolls = 0;
  let hasAccLog = false;
  let lastProdDate = "";

  matchedLogs.forEach((raw) => {
    const r = normalizeDailyReport(raw);
    drProdRolls += r.qty;
    if (r.date && r.date > lastProdDate) lastProdDate = r.date;
    if (r.ppicAccStatus === "ACC") {
      hasAccLog = true;
      const accepted = Number(r.ppicAccQty) || 0;
      ppicAccRolls += accepted;
      effectiveFulfilledRolls += accepted;
    } else {
      effectiveFulfilledRolls += r.qty;
    }
  });

  const orderRolls = Math.max(0, Number(jo?.qtyRolls) || 0);
  const shortageRolls = Math.max(0, orderRolls - effectiveFulfilledRolls);
  const todayStr = getLocalTodayStr();

  let status = "PLANNED";
  if (orderRolls > 0 && effectiveFulfilledRolls >= orderRolls) {
    status = "COMPLETED";
  } else if (jo.dueDate && todayStr > jo.dueDate) {
    status = "DELAYED";
  } else if (drProdRolls > 0) {
    status = "IN PROGRESS";
  }

  let otd = "PENDING";
  if (status === "COMPLETED") {
    otd = (lastProdDate && jo.dueDate && lastProdDate <= jo.dueDate) ? "ON TIME" : "LATE";
  } else if (jo.dueDate && todayStr > jo.dueDate) {
    otd = "OVERDUE";
  }

  return {
    drProdRolls,
    ppicAccRolls,
    hasAccLog,
    effectiveFulfilledRolls,
    shortageRolls,
    lastProdDate,
    status,
    otd,
    logsCount: matchedLogs.length
  };
}
/* ============================================================================
   >>> BAGIAN 2 / 2 <<<
   RENDERERS — SIDEBAR, HOME & DASHBOARD (ZONE B REMOVED)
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
    const nettKg = Math.max(0, ((Number(r.gross) || 0) - (Number(r.core) || 0)) * (Number(r.qty) || 0));
    if (r.date === todayStr) todayNettKg += nettKg;
    if (r.date >= monthStartStr && r.date <= todayStr) mtdNettKg += nettKg;
  });

  const lblToday = document.getElementById("sidebarTonTodayLabel");
  const valToday = document.getElementById("sidebarTonToday");
  const lblMtd = document.getElementById("sidebarTonMtdLabel");
  const valMtd = document.getElementById("sidebarTonMtd");

  if (lblToday) lblToday.textContent = state.lang === "id" ? `Hari Ini (${dayNum} ${monthLabel})` : `Today (${dayNum} ${monthLabel})`;
  if (valToday) valToday.textContent = `${fmtNum(todayNettKg / 1000, 2)} Ton`;
  if (lblMtd) lblMtd.textContent = state.lang === "id" ? `Akumulasi (1–${dayNum} ${monthLabel})` : `MTD (1–${dayNum} ${monthLabel})`;
  if (valMtd) valMtd.textContent = `${fmtNum(mtdNettKg / 1000, 2)} Ton`;
}

function renderHomeMetrics() {
  const from = document.getElementById("dashDateFrom")?.value || "";
  const to = document.getElementById("dashDateTo")?.value || "";
  const lineFilter = document.getElementById("dashLineFilter")?.value || "Line 1";
  const m = computeProductionMetrics(from, to, lineFilter);

  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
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
}

function renderDashboard() {
  const from = document.getElementById("dashDateFrom")?.value || "";
  const to = document.getElementById("dashDateTo")?.value || "";
  const lineFilter = document.getElementById("dashLineFilter")?.value || "Line 1";
  const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L;
  const m = computeProductionMetrics(from, to, lineFilter);

  const actualOutputHr = m.totRun > 0 ? (m.totNett / (m.totRun / 60)) : calcFormulation(state.activeLayerKey, activeForm).output;
  const actualKwLoad = m.totRun > 0 ? (m.totKwh / (m.totRun / 60)) : null;
  const actualWastePct = m.totNett > 0 ? Math.min(0.5, m.totWaste / m.totNett) : null;

  const hppCalc = calcFohAndHpp(state.activeLayerKey, activeForm, {
    outputOverride: actualOutputHr,
    wasteOverride: actualWastePct,
    kwOverride: actualKwLoad
  });
  const liveHpp = hppCalc.hppAllIn;
  const dashMargin = (Number(state.hpp.defaultMarginPct) || 15) / 100;
  const dashSellExcl = dashMargin < 0.99 ? liveHpp / (1 - dashMargin) : liveHpp;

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
  document.getElementById("kpiValueSub").textContent = `Est. Sales (${fmtPct(dashMargin)}): ${fmtRp(m.totNett * dashSellExcl)}`;

  const productKeys = Object.keys(m.prodMap);
  document.getElementById("dashProductBody").innerHTML = productKeys.map((name) => {
    const d = m.prodMap[name];
    const pEff = d.target > 0 ? d.nett / d.target : 0;
    const pWaste = d.nett > 0 ? d.waste / d.nett : 0;
    const effClass = pEff >= 0.9 ? "pill-success" : pEff >= 0.75 ? "pill-warning" : "pill-danger";
    return `<tr><td><strong>${escapeHtml(name)}</strong></td><td class="num">${fmtNum(d.qty)}</td><td class="num">${fmtNum(d.nett / 1000, 2)}</td><td class="num">${fmtNum(d.runtime)}</td><td class="num">${fmtNum(d.target)}</td><td class="num"><strong>${fmtNum(d.nett)}</strong></td><td class="num"><span class="pill ${effClass}">${fmtPct(pEff)}</span></td><td class="num">${fmtPct(pWaste, 2)}</td><td class="num">${fmtRp(liveHpp)}</td><td class="num"><strong>${fmtRp(d.nett * liveHpp)}</strong></td></tr>`;
  }).join("");

  document.getElementById("dashProductFoot").innerHTML = `<tr><td>TOTAL ${lineFilter === "ALL" ? "ALL LINES" : escapeHtml(lineFilter.toUpperCase())}</td><td class="num">${fmtNum(m.totQty)}</td><td class="num">${fmtNum(m.totNett / 1000, 2)}</td><td class="num">${fmtNum(m.totRun)}</td><td class="num">${fmtNum(m.totTarget)}</td><td class="num">${fmtNum(m.totNett)}</td><td class="num">${fmtPct(m.eff)}</td><td class="num">${fmtPct(m.wastePct, 2)}</td><td class="num">${fmtRp(liveHpp)}</td><td class="num">${fmtRp(estValHpp)}</td></tr>`;
  document.getElementById("dashMachineBody").innerHTML = Object.entries(m.lineMap).map(([ln, v]) => `<tr><td><strong>${escapeHtml(ln)}</strong></td><td class="num">${fmtNum(v.nett / 1000, 2)}</td><td class="num">${fmtNum(v.target / 1000, 2)}</td><td class="num">${fmtPct(v.target > 0 ? v.nett / v.target : 0)}</td></tr>`).join("");
  document.getElementById("dashDtBody").innerHTML = [["Process (LT)", m.ltProc, m.allLtProc], ["Change Order (LT)", m.ltCo, m.allLtCo], ["Maintenance (DT)", m.dtMaint, m.allDtMaint], ["Order/MP/Ext (DT)", m.dtOther, m.allDtOther]].map(([lbl, mn, td]) => `<tr><td>${lbl}</td><td class="num">${fmtNum(mn)}</td><td class="num">${fmtNum(td)}</td><td class="num">${fmtPct(m.totalScheduled > 0 ? mn / m.totalScheduled : 0)}</td></tr>`).join("");
  document.getElementById("dashCoordBody").innerHTML = Object.entries(m.coordMap).map(([c, v]) => `<tr><td>${escapeHtml(c)}</td><td class="num"><strong>${fmtNum(v)}</strong></td></tr>`).join("") + `<tr style="background:var(--burgundy-100);font-weight:800"><td>TOTAL</td><td class="num">${fmtNum(m.totNett)}</td></tr>`;

  renderDashboardCharts(m.prodMap);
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

/* ============================================================================
   UNIFIED FORMULATION SIMULATION 3L & 5L
============================================================================ */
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

function updateSimCommercialOutputs() {
  const layerKey = state.activeLayerKey;
  const formObj = layerKey === "3L" ? state.form3L : state.form5L;
  const lineName = document.getElementById("simLine")?.value || "Line 1";
  const lineObj = LINES_DB.find((l) => l.name === lineName) || LINES_DB[0];

  const length = Number(formObj.rollLength) || 1500;
  const rollMode = formObj.rollCalcMode || "length";
  const marginPct = Number.isFinite(Number(formObj.targetMargin)) ? Number(formObj.targetMargin) : 15;
  const ppnPct = Number.isFinite(Number(formObj.vatRate)) ? Number(formObj.vatRate) : 11;
  const margin = Math.min(0.95, Math.max(0, marginPct / 100));
  const ppn = Math.max(0, ppnPct / 100);

  const f = calcFormulation(layerKey, formObj);
  const netRollByLength = (formObj.thickness * formObj.rollWidth * length * f.density) / 1000000;
  const netRoll = rollMode === "gross" ? f.netRoll : Math.max(0.01, netRollByLength);
  const grossRoll = netRoll + formObj.coreWeight;

  const hppCalc = calcFohAndHpp(layerKey, formObj, {
    outputOverride: f.output,
    productNameForPackaging: formObj.recipe,
    netRollOverride: netRoll
  });

  const resinNet = f.resinNet;
  const wasteRate = hppCalc.wasteAct;
  const fohSimKg = hppCalc.totalSimKg;
  const hppAllIn = hppCalc.simHppAllIn;
  const sellExcl = hppAllIn / (1 - margin);
  const sellIncl = sellExcl * (1 + ppn);
  const profitKg = sellExcl - hppAllIn;
  const capKgHr = f.output;
  const rollsPerHr = netRoll > 0 ? capKgHr / netRoll : 0;
  const hoursMo = state.hpp.hoursMonth || 572;

  const specEl = document.getElementById("simActiveLineSpec");
  if (specEl) specEl.textContent = `${lineObj.status} — ${lineObj.model} (Max ${lineObj.maxSpeed} mpm)`;

  const stripEl = document.getElementById("simSyncedSpecStrip");
  if (stripEl) {
    stripEl.innerHTML = `<span>Synced Spec: ${formObj.thickness} µm × ${formObj.rollWidth} mm | Speed: ${fmtNum(f.lineSpeed, 1)} m/min | Batch: ${fmtNum(hppCalc.simBatchKg)} kg (${fmtNum(hppCalc.simBatchHours, 1)} hr)</span><strong id="simSyncedDensity">${fmtNum(f.density, 3)} g/cm³</strong>`;
  }

  const simCards = [
    { label: "Speed-Driven Capacity", value: `${fmtNum(capKgHr, 1)} kg/h`, sub: `Daily (22h): ${fmtNum(capKgHr * 22)} kg | Speed: ${fmtNum(f.lineSpeed, 1)} mpm`, cls: "" },
    { label: "Output / Hour (Rolls)", value: `${fmtNum(rollsPerHr, 1)} Rolls`, sub: `Daily (22h): ${fmtNum(rollsPerHr * 22)} Rolls`, cls: "" },
    { label: "Net Weight / Roll", value: `${fmtNum(netRoll, 2)} kg`, sub: rollMode === "gross" ? `Basis: Gross (${fmtNum(formObj.grossRoll, 2)} kg) − Core (${fmtNum(formObj.coreWeight, 2)} kg)` : `Basis: ${fmtNum(length)} m × ${formObj.rollWidth} mm × ${formObj.thickness} µm`, cls: "" },
    { label: "Gross Weight (+Core)", value: `${fmtNum(grossRoll, 2)} kg`, sub: `Core Weight: ${fmtNum(formObj.coreWeight, 2)} kg`, cls: "" },
    { label: "Waste (Sim)", value: fmtPct(wasteRate, 2), sub: `Waste Cost: ${fmtRp(hppCalc.wasteKg)} / kg (DR Synced)`, cls: "" },
    { label: `Power Load (${formObj.thickness} µm @ ${fmtNum(f.lineSpeed, 0)} mpm)`, value: `${fmtNum(hppCalc.simPowerKw, 1)} kW (${fmtRp(hppCalc.simPowerKg)}/kg)`, sub: `Ampere ${formObj.thickness} µm / ${fmtNum(f.lineSpeed, 0)} mpm: ${fmtNum(hppCalc.simPowerAmp)} A`, cls: "" },
    { label: "All-In Cost / Roll", value: fmtRp(hppAllIn * netRoll), sub: `Net ${fmtNum(netRoll, 2)} kg / Roll`, cls: "sim-featured" },
    { label: "All-In Cost / kg", value: fmtRp(hppAllIn), sub: `Resin Net: ${fmtRp(resinNet)} / kg | FOH (Sim): ${fmtRp(fohSimKg)} / kg`, cls: "sim-featured" },
    { label: "Conv. Cost / FOH / kg (Sim)", value: fmtRp(fohSimKg), sub: `Order/Batch: ${fmtNum(hppCalc.simBatchKg)} kg (${fmtNum(hppCalc.simBatchHours, 1)} hr)`, cls: "" },
    { label: "Rec. Price (Excl. VAT) / kg", value: fmtRp(sellExcl), sub: `Incl. ${fmtPct(ppn, 1)} VAT: ${fmtRp(sellIncl)} / kg`, cls: "" },
    { label: "Rec. Price (Excl. VAT) / Roll", value: fmtRp(sellExcl * netRoll), sub: `Incl. ${fmtPct(ppn, 1)} VAT: ${fmtRp(sellIncl * netRoll)} / Roll`, cls: "" },
    { label: "Net Profit / kg", value: fmtRp(profitKg), sub: `Target Margin: ${fmtPct(margin, 1)} | ${fmtRp(profitKg * netRoll)} / Roll`, cls: "" }
  ];

  const gridEl = document.getElementById("simResultGrid");
  if (gridEl) {
    gridEl.innerHTML = simCards.map((c) => `
      <div class="mini-metric ${c.cls}">
        <span>${c.label}</span>
        <strong>${c.value}</strong>
        ${c.sub ? `<small>${c.sub}</small>` : ""}
      </div>
    `).join("");
  }

  const tElong = parseFloat(document.getElementById("qcTargetElong")?.value) || 0;
  const tTens = parseFloat(document.getElementById("qcTargetTensile")?.value) || 0;
  const tDart = parseFloat(document.getElementById("qcTargetDart")?.value) || 0;
  const tPunc = parseFloat(document.getElementById("qcTargetPuncture")?.value) || 0;
  const tCling = parseFloat(document.getElementById("qcTargetCling")?.value) || 0;

  const catalogCalc = getAllCatalogCalculations();
  const candidates = catalogCalc.filter((d) =>
    d.layerKey === layerKey &&
    d.calc.qc.elongation >= tElong &&
    d.calc.qc.tensile >= tTens &&
    d.calc.qc.dart >= tDart &&
    d.calc.qc.puncture >= tPunc &&
    d.calc.qc.peelCling >= tCling
  );
  candidates.sort((a, b) => a.calc.resinNet - b.calc.resinNet);
  const rec = candidates[0] || null;

  if (rec) {
    const recHpp = rec.calc.resinNet + (wasteRate < 0.99 ? rec.calc.resinNet * (wasteRate / (1 - wasteRate)) : 0) + fohSimKg;
    document.getElementById("qcRecName").textContent = rec.name;
    document.getElementById("qcRecResin").textContent = `${fmtRp(rec.calc.resinNet)} / kg`;
    document.getElementById("qcRecHpp").textContent = `${fmtRp(recHpp)} / kg`;
  } else {
    document.getElementById("qcRecName").textContent = "Custom mLLDPE Required (Above catalog)";
    document.getElementById("qcRecResin").textContent = "—";
    document.getElementById("qcRecHpp").textContent = "—";
  }

  document.getElementById("simFinTitle").textContent = `F. Financial Projection — ${lineName} (${layerKey}, ${formObj.thickness} µm @ ${fmtNum(f.lineSpeed, 1)} m/min → ${fmtNum(capKgHr, 1)} kg/h | Batch ${fmtNum(hppCalc.simBatchKg)} kg)`;
  document.getElementById("simFinBody").innerHTML = [
    ["All-In Cost", hppAllIn, "Base Cost", ""],
    ["Selling Price (Excl. VAT)", sellExcl, `${fmtPct(margin)} Margin`, ""],
    ["Selling Price (Incl. VAT)", sellIncl, `${fmtPct(ppn)} VAT`, ""],
    ["Estimated Net Profit", profitKg, "Net Profit", "text-success"]
  ].map(([label, perKg, tag, cls]) => `
    <tr>
      <td><strong>${label}</strong></td>
      <td class="num ${cls}"><strong>${fmtRp(perKg)}</strong></td>
      <td class="num ${cls}">${fmtRp(perKg * netRoll)}</td>
      <td class="num ${cls}">${fmtRp(perKg * capKgHr)}</td>
      <td class="num ${cls}">${fmtRp(perKg * capKgHr * 22)}</td>
      <td class="num ${cls}"><strong>${fmtRp(perKg * capKgHr * hoursMo)}</strong></td>
      <td><span class="pill pill-burgundy">${tag}</span></td>
    </tr>
  `).join("");
}

function updateFormSimLiveNumbers(layerKey) {
  const is3L = layerKey === "3L";
  const formObj = is3L ? state.form3L : state.form5L;
  const f = calcFormulation(layerKey, formObj);
  formObj.output = Number(f.output.toFixed(1));

  const machPill = document.getElementById(`formMachinePill_${layerKey}`);
  if (machPill) {
    machPill.className = `pill ${f.machineReady ? "pill-success" : "pill-danger"}`;
    machPill.textContent = f.machineReady
      ? "Machine Status: READY"
      : (!f.speedSafe ? "SPEED > 150 MPM LIMIT" : "CHECK LOAD / SHARE");
  }

  const outInput = document.getElementById(`formCalcOutInput_${layerKey}`);
  if (outInput) outInput.value = f.output.toFixed(1);

  f.layers.forEach((l, idx) => {
    const tEl = document.getElementById(`formLayerThick_${layerKey}_${idx}`);
    const oEl = document.getElementById(`formLayerOut_${layerKey}_${idx}`);
    const sEl = document.getElementById(`formLayerLoad_${layerKey}_${idx}`);
    if (tEl) tEl.textContent = fmtNum(l.thick, 2);
    if (oEl) oEl.textContent = fmtNum(l.out, 1);
    if (sEl) sEl.innerHTML = `<span class="pill ${l.status === "SAFE" ? "pill-success" : "pill-danger"}">${l.status}</span>`;
  });

  const speedEl = document.getElementById(`formLineSpeed_${layerKey}`);
  if (speedEl) {
    speedEl.innerHTML = `${fmtNum(f.lineSpeed, 1)} m/min<div style="font-size:10.5px;margin-top:3px;color:${f.speedSafe ? "var(--success)" : "var(--danger)"}">${f.speedSafe ? "≤ 150 mpm OK" : "OVER 150 MPM"}</div>`;
  }
  const shareTotEl = document.getElementById(`formShareTot_${layerKey}`);
  if (shareTotEl) shareTotEl.textContent = fmtPct(f.shareTotal);
  const thickTotEl = document.getElementById(`formThickTot_${layerKey}`);
  if (thickTotEl) thickTotEl.textContent = `${fmtNum(formObj.thickness, 1)} µm`;
  const outTotEl = document.getElementById(`formOutTot_${layerKey}`);
  if (outTotEl) outTotEl.textContent = fmtNum(f.output, 1);
  const readyTotEl = document.getElementById(`formReadyTot_${layerKey}`);
  if (readyTotEl) readyTotEl.textContent = f.machineReady ? "READY" : (!f.speedSafe ? "OVER SPEED" : "CHECK LOAD");

  const compPill = document.getElementById(`formCompPill_${layerKey}`);
  if (compPill) {
    compPill.className = `pill ${f.validComp ? "pill-success" : "pill-danger"}`;
    compPill.textContent = f.validComp ? "VALID COMPOSITION (100%)" : "CHECK ≠ 100%";
  }
  f.items.forEach((it) => {
    const wEl = document.getElementById(`formMatWeighted_${layerKey}_${it.key}`);
    const bEl = document.getElementById(`formMatBatch_${layerKey}_${it.key}`);
    const cEl = document.getElementById(`formMatCost_${layerKey}_${it.key}`);
    if (wEl) wEl.innerHTML = `<strong>${fmtPct(it.weighted)}</strong>`;
    if (bEl) bEl.textContent = fmtNum(it.batchKg, 1);
    if (cEl) cEl.innerHTML = `<strong>${fmtRp(it.costPerKg)}</strong>`;
  });

  const sumAEl = document.getElementById(`formSumA_${layerKey}`);
  const sumBEl = document.getElementById(`formSumB_${layerKey}`);
  const sumCEl = document.getElementById(`formSumC_${layerKey}`);
  const sumWEl = document.getElementById(`formSumW_${layerKey}`);
  const sumBatchEl = document.getElementById(`formSumBatch_${layerKey}`);
  const sumCostEl = document.getElementById(`formSumCost_${layerKey}`);
  if (sumAEl) sumAEl.textContent = fmtPct(f.sumA);
  if (sumBEl) sumBEl.textContent = fmtPct(f.sumB);
  if (sumCEl) sumCEl.textContent = fmtPct(f.sumC);
  if (sumWEl) sumWEl.textContent = fmtPct(f.items.reduce((s, i) => s + i.weighted, 0));
  if (sumBatchEl) sumBatchEl.textContent = fmtNum(formObj.batchKg, 1);
  if (sumCostEl) sumCostEl.textContent = fmtRp(f.resinNet);

  const densPill = document.getElementById(`formDensityPill_${layerKey}`);
  if (densPill) densPill.textContent = `Density: ${fmtNum(f.density, 3)} g/cm³`;
  const qcBody = document.getElementById(`formQcBody_${layerKey}`);
  if (qcBody) qcBody.innerHTML = buildFormulasiQcRowsHtml(f, formObj);

  updateSimCommercialOutputs();
  renderDashboard();
  renderCostReportPage();
  renderDatabaseQc();
}

function renderFormulationSimulationPage() {
  const layerKey = state.activeLayerKey;
  const is3L = layerKey === "3L";
  const formObj = is3L ? state.form3L : state.form5L;
  const container = document.getElementById("formSimBuilderContainer");
  if (!container) return;

  document.getElementById("simLayerToggle3L")?.classList.toggle("active", is3L);
  document.getElementById("simLayerToggle5L")?.classList.toggle("active", !is3L);
  const simLayerSel = document.getElementById("simLayer");
  if (simLayerSel) simLayerSel.value = is3L ? "3 Layer (ABC)" : "5 Layer (CABAC)";

  const activeEl = document.activeElement;
  const activeKey = activeEl?.dataset?.mat || activeEl?.dataset?.share || activeEl?.dataset?.prop || (activeEl?.id === `newProdName_${layerKey}` ? "draft" : null);
  const activeLayerAttr = activeEl?.dataset?.f;

  ensureValidActiveRecipes();
  const recipeOptions = getRecipesForLayer(layerKey);
  if (recipeOptions.length && !recipeOptions.includes(formObj.recipe)) {
    formObj.recipe = recipeOptions[0];
  }

  const f = calcFormulation(layerKey, formObj);
  formObj.output = Number(f.output.toFixed(1));
  const isEditing = !!state.modifyUnlocked[layerKey];
  const activeMatrix = getCompositionMatrix(layerKey, formObj, formObj.recipe);

  const layerNames = is3L
    ? ["Extruder A — Layer A (Cling / Outer)", "Extruder B — Layer B (Core Main)", "Extruder C — Layer C (Skin / Slip)"]
    : ["Extruder A — Layer A (Cling Sub-Skin 2x)", "Extruder B — Layer B (Core Main)", "Extruder C — Layer C (Outer Skin 2x)"];

  const sumA = RESIN_LIST.reduce((s, r) => s + (activeMatrix[r.key]?.[0] || 0), 0);
  const sumB = RESIN_LIST.reduce((s, r) => s + (activeMatrix[r.key]?.[1] || 0), 0);
  const sumC = RESIN_LIST.reduce((s, r) => s + (activeMatrix[r.key]?.[2] || 0), 0);
  const compOk = Math.abs(sumA - 1) < 0.001 && Math.abs(sumB - 1) < 0.001 && Math.abs(sumC - 1) < 0.001;

  const rollLengthVal = Number(formObj.rollLength) || 1500;
  const rollCalcModeVal = formObj.rollCalcMode || "length";
  const targetMarginVal = Number.isFinite(Number(formObj.targetMargin)) ? Number(formObj.targetMargin) : 15;
  const vatRateVal = Number.isFinite(Number(formObj.vatRate)) ? Number(formObj.vatRate) : 11;

  const rollBasisBubbleHtml = rollCalcModeVal === "gross"
    ? `
      <div class="roll-basis-bubble span-2">
        <div class="roll-basis-bubble-title">Gross Weight Basis Input</div>
        <div class="roll-basis-inputs">
          <div class="field">
            <label>Gross Target (kg)</label>
            <input type="number" data-f="${layerKey}" data-prop="grossRoll" value="${formObj.grossRoll}" min="0.1" step="0.1" />
          </div>
          <div class="field">
            <label>Core Weight (kg)</label>
            <input type="number" data-f="${layerKey}" data-prop="coreWeight" value="${formObj.coreWeight}" min="0" step="0.01" />
          </div>
        </div>
      </div>
    `
    : `
      <div class="roll-basis-bubble span-2">
        <div class="roll-basis-bubble-title">Roll Length Basis Input</div>
        <div class="roll-basis-inputs single">
          <div class="field">
            <label>Roll Length (m)</label>
            <input type="number" data-f="${layerKey}" data-prop="rollLength" value="${rollLengthVal}" min="100" max="5000" step="50" />
          </div>
        </div>
      </div>
    `;

  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:20px;">
      <div class="card">
        <div class="card-header">
          <div>
            <h3>A. ${is3L ? "ABC (3-Layer)" : "CABAC (5-Layer)"} Structure, Speed Capacity &amp; Roll Simulation Setup</h3>
            <p class="muted">Max line speed is 150 m/min — capacity, roll weight basis, margin &amp; VAT configured in one place</p>
          </div>
          <span class="pill ${f.machineReady ? "pill-success" : "pill-danger"}" id="formMachinePill_${layerKey}">
            ${f.machineReady ? "Machine Status: READY" : (!f.speedSafe ? "SPEED > 150 MPM LIMIT" : "CHECK LOAD / SHARE")}
          </span>
        </div>

        <div class="create-product-bar">
          <input type="text" id="newProdName_${layerKey}" value="${escapeHtml(state.newProductDraft[layerKey] || "")}" placeholder="New product name, e.g. Stretch Film 15µm Export..." style="flex:1;min-width:220px;" />
          <button type="button" class="btn-primary" id="btnCreateSave_${layerKey}">+ Create &amp; Save to Catalog</button>
          <button type="button" class="btn-ghost" id="btnSaveCurrent_${layerKey}">Save Active Product</button>
        </div>

        <div class="form-grid cols-4 mb-16">
          <div class="field span-2">
            <label>Select Product / Blend Type (${is3L ? "3L ABC" : "5L CABAC"})</label>
            <select data-f="${layerKey}" data-prop="recipe">
              ${recipeOptions.map((r) => `<option value="${escapeHtml(r)}" ${r === formObj.recipe ? "selected" : ""}>${escapeHtml(r)}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label>Line Speed (m/min — Max 150)</label>
            <input type="number" class="input-speed-highlight" data-f="${layerKey}" data-prop="lineSpeed" value="${formObj.lineSpeed}" min="10" max="150" step="1" />
          </div>
          <div class="field">
            <label>Film Thickness (µm)</label>
            <input type="number" data-f="${layerKey}" data-prop="thickness" value="${formObj.thickness}" min="8" max="50" step="1" />
          </div>

          <div class="field">
            <label>Calculated Capacity (kg/hr)</label>
            <input type="number" id="formCalcOutInput_${layerKey}" class="locked-cell" value="${f.output.toFixed(1)}" readonly title="Auto-calculated from Speed × Thickness × Die Width × Density" />
          </div>
          <div class="field">
            <label>Die Width (mm)</label>
            <input type="number" data-f="${layerKey}" data-prop="dieWidth" value="${formObj.dieWidth}" step="50" />
          </div>
          <div class="field">
            <label>Roll Width (mm)</label>
            <input type="number" data-f="${layerKey}" data-prop="rollWidth" value="${formObj.rollWidth}" step="10" />
          </div>
          <div class="field">
            <label>Total Batch / Order (kg)</label>
            <input type="number" data-f="${layerKey}" data-prop="batchKg" value="${formObj.batchKg}" min="1" step="50" />
          </div>

          <div class="field span-2">
            <label>Roll Weight Basis</label>
            <select data-f="${layerKey}" data-prop="rollCalcMode">
              <option value="length" ${rollCalcModeVal === "length" ? "selected" : ""}>Roll Length (Length × Width × Micron)</option>
              <option value="gross" ${rollCalcModeVal === "gross" ? "selected" : ""}>Gross (Gross Target − Core Weight)</option>
            </select>
          </div>
          <div class="field">
            <label>Target Margin (%)</label>
            <input type="number" data-f="${layerKey}" data-prop="targetMargin" value="${targetMarginVal}" min="0" max="70" step="0.5" />
          </div>
          <div class="field">
            <label>VAT Rate (%)</label>
            <input type="number" data-f="${layerKey}" data-prop="vatRate" value="${vatRateVal}" min="0" max="20" step="0.5" />
          </div>

          ${rollBasisBubbleHtml}
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Extruder &amp; Layer Position</th>
                <th class="num">Ø Screw</th>
                <th class="num">Layer Share (%)</th>
                <th class="num">Thickness <span style="text-transform:none;">(µm)</span></th>
                <th class="num">Calc Output (kg/h)</th>
                <th class="num">Max Safe</th>
                <th>Load</th>
                <th class="num">Line Speed (Max 150)</th>
              </tr>
            </thead>
            <tbody>
              ${f.layers.map((l, idx) => `
                <tr>
                  <td><strong>${layerNames[idx]}</strong></td>
                  <td class="num">${l.screw}</td>
                  <td class="num"><input type="number" class="input-table" data-f="${layerKey}" data-share="${idx}" value="${(l.share * 100).toFixed(1)}" step="0.5" /></td>
                  <td class="num" id="formLayerThick_${layerKey}_${idx}">${fmtNum(l.thick, 2)}</td>
                  <td class="num" id="formLayerOut_${layerKey}_${idx}"><strong>${fmtNum(l.out, 1)}</strong></td>
                  <td class="num">${fmtNum(l.maxSafe)}</td>
                  <td id="formLayerLoad_${layerKey}_${idx}"><span class="pill ${l.status === "SAFE" ? "pill-success" : "pill-danger"}">${l.status}</span></td>
                  ${idx === 0 ? `<td class="num" id="formLineSpeed_${layerKey}" rowspan="3" style="vertical-align:middle;background:var(--burgundy-50);font-weight:800;color:var(--burgundy-900);">${fmtNum(f.lineSpeed, 1)} m/min<div style="font-size:10.5px;margin-top:3px;color:${f.speedSafe ? "var(--success)" : "var(--danger)"}">${f.speedSafe ? "≤ 150 mpm OK" : "OVER 150 MPM"}</div></td>` : ""}
                </tr>
              `).join("")}
            </tbody>
            <tfoot>
              <tr>
                <td>TOTAL ${is3L ? "ABC" : "CABAC"}</td>
                <td class="num">—</td>
                <td class="num" id="formShareTot_${layerKey}">${fmtPct(f.shareTotal)}</td>
                <td class="num" id="formThickTot_${layerKey}">${fmtNum(formObj.thickness, 1)} µm</td>
                <td class="num" id="formOutTot_${layerKey}">${fmtNum(f.output, 1)}</td>
                <td class="num">350</td>
                <td colspan="2" id="formReadyTot_${layerKey}">${f.machineReady ? "READY" : (!f.speedSafe ? "OVER SPEED" : "CHECK LOAD")}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3>B. Resin &amp; Additive Composition (${is3L ? "3-Layer ABC" : "5-Layer CABAC"}) — ${escapeHtml(formObj.recipe)}</h3>
            <p class="muted">${isEditing ? "Modify mode ACTIVE: edit Layer A/B/C %, then click Save to Catalog." : "Locked: click Modify to edit Layer A %, B %, C %. Prices synced live from Production Cost Reference."}</p>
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
                <th class="num">Price (Cost Ref.)</th>
                <th class="num">Layer A %</th>
                <th class="num">Layer B %</th>
                <th class="num">Layer C %</th>
                <th class="num">Weighted Batch</th>
                <th class="num">Requirement (kg)</th>
                <th class="num">Cost / kg (Rp)</th>
              </tr>
            </thead>
            <tbody>
              ${f.items.map((it) => `
                <tr>
                  <td><strong>${escapeHtml(it.name)}</strong></td>
                  <td class="num">${fmtRp(it.price)}</td>
                  <td class="num"><input type="number" class="input-table ${isEditing ? "" : "locked-cell"}" ${isEditing ? "" : "disabled"} data-f="${layerKey}" data-mat="${it.key}:0" value="${(it.a * 100).toFixed(1)}" step="0.5" /></td>
                  <td class="num"><input type="number" class="input-table ${isEditing ? "" : "locked-cell"}" ${isEditing ? "" : "disabled"} data-f="${layerKey}" data-mat="${it.key}:1" value="${(it.b * 100).toFixed(1)}" step="0.5" /></td>
                  <td class="num"><input type="number" class="input-table ${isEditing ? "" : "locked-cell"}" ${isEditing ? "" : "disabled"} data-f="${layerKey}" data-mat="${it.key}:2" value="${(it.c * 100).toFixed(1)}" step="0.5" /></td>
                  <td class="num" id="formMatWeighted_${layerKey}_${it.key}"><strong>${fmtPct(it.weighted)}</strong></td>
                  <td class="num" id="formMatBatch_${layerKey}_${it.key}">${fmtNum(it.batchKg, 1)}</td>
                  <td class="num" id="formMatCost_${layerKey}_${it.key}"><strong>${fmtRp(it.costPerKg)}</strong></td>
                </tr>
              `).join("")}
            </tbody>
            <tfoot>
              <tr>
                <td>TOTAL COMPOSITION</td>
                <td class="num">—</td>
                <td class="num" id="formSumA_${layerKey}">${fmtPct(sumA)}</td>
                <td class="num" id="formSumB_${layerKey}">${fmtPct(sumB)}</td>
                <td class="num" id="formSumC_${layerKey}">${fmtPct(sumC)}</td>
                <td class="num" id="formSumW_${layerKey}">${fmtPct(f.items.reduce((s, i) => s + i.weighted, 0))}</td>
                <td class="num" id="formSumBatch_${layerKey}">${fmtNum(formObj.batchKg, 1)}</td>
                <td class="num" id="formSumCost_${layerKey}">${fmtRp(f.resinNet)}</td>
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
    renderFormulationSimulationPage();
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
          if (saved.lineSpeed) formObj.lineSpeed = Math.min(MAX_LINE_SPEED_MPM, Number(saved.lineSpeed) || 150);
        }
        formObj.custom = cloneMatrix(getCompositionMatrix(layerKey, formObj, formObj.recipe));
        refreshAllCalculatedViews();
        scheduleSaveConfigToFirebase(state.lang === "id" ? `Produk Aktif ${layerKey}` : `Active Product ${layerKey}`);
      });
    } else if (prop === "rollCalcMode") {
      el.addEventListener("change", () => {
        formObj.rollCalcMode = el.value;
        renderFormulationSimulationPage();
        updateFormSimLiveNumbers(layerKey);
        scheduleSaveConfigToFirebase(state.lang === "id" ? `Basis Berat Roll ${layerKey}` : `Roll Weight Basis ${layerKey}`);
      });
    } else {
      const applyVal = (enforceCap) => {
        let v = parseFloat(el.value) || 0;
        if (prop === "lineSpeed" && enforceCap && v > MAX_LINE_SPEED_MPM) {
          v = MAX_LINE_SPEED_MPM;
          el.value = MAX_LINE_SPEED_MPM;
          showToast(
            "warning",
            state.lang === "id" ? "Batas Maksimal Speed" : "Max Speed Limit",
            state.lang === "id" ? "Kecepatan mesin maksimal adalah 150 m/min." : "Maximum machine speed is 150 m/min."
          );
        }
        if (prop === "batchKg" && enforceCap && v < 1) {
          v = 1;
          el.value = 1;
        }
        formObj[prop] = v;
        updateFormSimLiveNumbers(layerKey);
      };
      el.addEventListener("input", () => applyVal(false));
      el.addEventListener("change", () => {
        applyVal(true);
        scheduleSaveConfigToFirebase(state.lang === "id" ? `Parameter Formulasi ${layerKey}` : `Formulation ${layerKey} Parameters`);
      });
    }
  });

  container.querySelectorAll("[data-share]").forEach((el) => {
    const idx = parseInt(el.dataset.share, 10);
    el.addEventListener("input", () => {
      formObj.shares[idx] = (parseFloat(el.value) || 0) / 100;
      updateFormSimLiveNumbers(layerKey);
    });
    el.addEventListener("change", () => {
      formObj.shares[idx] = (parseFloat(el.value) || 0) / 100;
      updateFormSimLiveNumbers(layerKey);
      scheduleSaveConfigToFirebase(`Layer Share ${layerKey}`);
    });
  });

  container.querySelectorAll("[data-mat]").forEach((el) => {
    const [key, idx] = el.dataset.mat.split(":");
    const colIdx = parseInt(idx, 10);
    const syncMat = () => {
      formObj.custom[key][colIdx] = (parseFloat(el.value) || 0) / 100;
      updateFormSimLiveNumbers(layerKey);
    };
    el.addEventListener("input", syncMat);
    el.addEventListener("change", syncMat);
  });

  updateSimCommercialOutputs();
}

/* ============================================================================
   PRODUCTION COST REPORT (SYNCED WITH DAILY REPORT + PER-TABLE FILTERS & SORT)
============================================================================ */
function computeCostReportData() {
  const mode = document.getElementById("crPeriodMode")?.value || "daily";
  const from = document.getElementById("crDateFrom")?.value || "";
  const to = document.getElementById("crDateTo")?.value || "";
  const lineFilter = document.getElementById("crLineFilter")?.value || "ALL";
  const jobFilter = document.getElementById("crJobFilter")?.value || "ALL";

  const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L;
  const refCalc = calcFohAndHpp(state.activeLayerKey, activeForm);
  const refResinPerKg = refCalc.form.resinNet;
  const refPlnRate = Number(state.hpp.plnRate) || 1160;
  const refHoursMo = Number(state.hpp.hoursMonth) || 572;

  const maintHr = (Number(state.hpp.maintMonth) || 0) / refHoursMo;
  const deprHr = (Number(state.hpp.deprMonth) || 0) / refHoursMo;
  const ovhHr = (Number(state.hpp.overheadMonth) || 0) / refHoursMo;

  const defaultDirPeople = refCalc.drCtx.directLabor.totalPeople;
  const defaultIndPeople = refCalc.drCtx.indirectLabor.totalPeople;
  const dirRatePerPerson = refCalc.drCtx.directLabor.avgRatePerPerson;
  const indRatePerPerson = refCalc.drCtx.indirectLabor.avgRatePerPerson;
  const nettDeductionPct = Math.min(50, Math.max(0, Number(state.hpp.nettDeductionPct) || 0));

  const packPerRollMap = {};
  refCalc.drCtx.packagingRows.forEach((p) => {
    packPerRollMap[p.product] = p.totalPackPerRoll;
  });

  const filteredLogs = (state.dailyReports || [])
    .map((raw) => normalizeDailyReport(raw))
    .filter((r) =>
      (!from || r.date >= from) &&
      (!to || r.date <= to) &&
      (lineFilter === "ALL" || r.line === lineFilter) &&
      (jobFilter === "ALL" || r.spk === jobFilter)
    );

  const shiftRunMap = {};
  const shiftCntMap = {};
  const dayRunMap = {};
  const dayCntMap = {};
  filteredLogs.forEach((r) => {
    const sKey = `${r.date}|S${r.shift}`;
    shiftRunMap[sKey] = (shiftRunMap[sKey] || 0) + Math.max(0, r.runtime);
    shiftCntMap[sKey] = (shiftCntMap[sKey] || 0) + 1;
    dayRunMap[r.date] = (dayRunMap[r.date] || 0) + Math.max(0, r.runtime);
    dayCntMap[r.date] = (dayCntMap[r.date] || 0) + 1;
  });

  const periodMap = {};
  const jobMap = {};
  const prodTonMap = {};
  const joLookup = {};
  (state.ppicJobOrders || []).forEach((jo) => {
    joLookup[String(jo.spk || "").trim().toUpperCase()] = jo;
  });

  let totLogs = 0, totRolls = 0, totNettKg = 0, totWasteKg = 0;
  let totResinWaste = 0, totFoh = 0, totHpp = 0, totSales = 0, totProfit = 0, totNettProfit = 0;
  let totKwh = 0, totPowerCost = 0, totDirPeople = 0, totDirCost = 0, totIndPeople = 0, totIndCost = 0;
  let totMaintCost = 0, totDeprCost = 0, totOvhCost = 0, totPackCost = 0;

  filteredLogs.forEach((r) => {
    const nettKg = Math.max(0, (r.gross - r.core) * r.qty);
    const resinPlusWaste = (nettKg + r.waste) * refResinPerKg;

    const kw = calcKwFromAmpere(r.ampere, state.hpp.voltage, state.hpp.powerFactor);
    const kwh = r.runtime > 0 ? kw * (r.runtime / 60) : nettKg * r.coeff;
    const powerCost = kwh * refPlnRate;

    const logDirPeople = r.directOps !== null ? r.directOps : defaultDirPeople;
    const logIndPeople = r.indirectOps !== null ? r.indirectOps : defaultIndPeople;

    let allocShare = 1;
    if (state.hpp.laborBasis === "day") {
      const dRun = dayRunMap[r.date] || 0;
      allocShare = dRun > 0 ? (r.runtime / dRun) : (1 / (dayCntMap[r.date] || 1));
    } else {
      const sKey = `${r.date}|S${r.shift}`;
      const sRun = shiftRunMap[sKey] || 0;
      allocShare = sRun > 0 ? (r.runtime / sRun) : (1 / (shiftCntMap[sKey] || 1));
    }

    const allocDirPeople = logDirPeople * allocShare;
    const allocIndPeople = logIndPeople * allocShare;
    const directLaborCost = allocDirPeople * dirRatePerPerson;
    const indirectLaborCost = allocIndPeople * indRatePerPerson;

    const runHr = r.runtime / 60;
    const maintCost = runHr * maintHr;
    const deprCost = runHr * deprHr;
    const ovhCost = runHr * ovhHr;

    const packPerRoll = state.hpp.includePackaging
      ? (packPerRollMap[r.product] ?? refCalc.drCtx.avgPackPerRoll)
      : 0;
    const packCost = r.qty * packPerRoll;

    const fohActual = powerCost + directLaborCost + indirectLaborCost + maintCost + deprCost + ovhCost + packCost;
    const totalHpp = resinPlusWaste + fohActual;

    const spkUpper = String(r.spk || "-").trim().toUpperCase();
    const matchedJo = joLookup[spkUpper] || null;
    const customerName = matchedJo ? matchedJo.customer : "Unscheduled / Direct";
    const marginPct = resolveMarginPct(customerName, r.product, matchedJo?.marginPct);
    const marginFrac = Math.min(0.95, Math.max(0, marginPct / 100));

    const estSales = marginFrac < 0.99 ? totalHpp / (1 - marginFrac) : totalHpp;
    const estProfit = estSales - totalHpp;
    const nettProfit = estProfit * (1 - nettDeductionPct / 100);

    totLogs += 1;
    totRolls += r.qty;
    totNettKg += nettKg;
    totWasteKg += r.waste;
    totResinWaste += resinPlusWaste;
    totFoh += fohActual;
    totHpp += totalHpp;
    totSales += estSales;
    totProfit += estProfit;
    totNettProfit += nettProfit;

    totKwh += kwh;
    totPowerCost += powerCost;
    totDirPeople += allocDirPeople;
    totDirCost += directLaborCost;
    totIndPeople += allocIndPeople;
    totIndCost += indirectLaborCost;
    totMaintCost += maintCost;
    totDeprCost += deprCost;
    totOvhCost += ovhCost;
    totPackCost += packCost;

    const pKey = mode === "yearly"
      ? (r.date || "Unknown").slice(0, 4)
      : mode === "monthly"
        ? (r.date || "Unknown").slice(0, 7)
        : (r.date || "Unknown");

    if (!periodMap[pKey]) {
      periodMap[pKey] = {
        key: pKey, logs: 0, rolls: 0, nettKg: 0, wasteKg: 0,
        resinWaste: 0, foh: 0, hpp: 0, sales: 0, profit: 0, nettProfit: 0,
        kwh: 0, powerCost: 0, dirPeople: 0, dirCost: 0, indPeople: 0, indCost: 0,
        maintCost: 0, deprCost: 0, ovhCost: 0, packCost: 0
      };
    }
    const p = periodMap[pKey];
    p.logs += 1; p.rolls += r.qty; p.nettKg += nettKg; p.wasteKg += r.waste;
    p.resinWaste += resinPlusWaste; p.foh += fohActual; p.hpp += totalHpp;
    p.sales += estSales; p.profit += estProfit; p.nettProfit += nettProfit;
    p.kwh += kwh; p.powerCost += powerCost;
    p.dirPeople += allocDirPeople; p.dirCost += directLaborCost;
    p.indPeople += allocIndPeople; p.indCost += indirectLaborCost;
    p.maintCost += maintCost; p.deprCost += deprCost; p.ovhCost += ovhCost; p.packCost += packCost;

    const jKey = r.spk || "-";
    if (!jobMap[jKey]) {
      const ppicStatus = matchedJo ? computeJobOrderStatus(matchedJo).status : "NO JO";
      jobMap[jKey] = {
        spk: jKey,
        customer: customerName,
        product: matchedJo ? matchedJo.product : r.product,
        marginPct,
        orderRolls: matchedJo ? matchedJo.qtyRolls : 0,
        matchedJo,
        ppicStatus,
        drRolls: 0,
        nettKg: 0,
        hpp: 0,
        sales: 0,
        profit: 0
      };
    }
    const j = jobMap[jKey];
    j.drRolls += r.qty;
    j.nettKg += nettKg;
    j.hpp += totalHpp;
    j.sales += estSales;
    j.profit += estProfit;

    prodTonMap[r.product] = (prodTonMap[r.product] || 0) + (nettKg / 1000);
  });

  const periodRows = Object.values(periodMap).sort((a, b) => a.key.localeCompare(b.key));
  const jobRows = Object.values(jobMap).sort((a, b) => b.nettKg - a.nettKg);

  return {
    mode, from, to, lineFilter, jobFilter, refResinPerKg, nettDeductionPct,
    totLogs, totRolls, totNettKg, totWasteKg, totResinWaste, totFoh, totHpp, totSales, totProfit, totNettProfit,
    totKwh, totPowerCost, totDirPeople, totDirCost, totIndPeople, totIndCost,
    totMaintCost, totDeprCost, totOvhCost, totPackCost,
    periodRows, jobRows, prodTonMap
  };
}

function syncCostReportSubFilters(jobRows) {
  const custSel = document.getElementById("crJobCustomerFilter");
  if (custSel) {
    const prev = custSel.value || "ALL";
    const customers = [...new Set(jobRows.map((j) => j.customer).filter(Boolean))].sort();
    custSel.innerHTML = '<option value="ALL">All Customers</option>' +
      customers.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    custSel.value = (prev === "ALL" || customers.includes(prev)) ? prev : "ALL";
  }

  const prodSel = document.getElementById("crJobProductFilter");
  if (prodSel) {
    const prev = prodSel.value || "ALL";
    const products = [...new Set(jobRows.map((j) => j.product).filter(Boolean))].sort();
    prodSel.innerHTML = '<option value="ALL">All Products</option>' +
      products.map((p) => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join("");
    prodSel.value = (prev === "ALL" || products.includes(prev)) ? prev : "ALL";
  }
}

function renderCostReportPage() {
  const pageEl = document.getElementById("page-cost-report");
  if (!pageEl) return;

  const d = computeCostReportData();
  syncCostReportSubFilters(d.jobRows);

  const avgHppKg = d.totNettKg > 0 ? d.totHpp / d.totNettKg : 0;
  const avgResinKg = d.totNettKg > 0 ? d.totResinWaste / d.totNettKg : 0;
  const avgFohKg = d.totNettKg > 0 ? d.totFoh / d.totNettKg : 0;
  const actualMarginPct = d.totSales > 0 ? d.totProfit / d.totSales : 0;

  document.getElementById("crKpiTon").textContent = `${fmtNum(d.totNettKg / 1000, 2)} Ton`;
  document.getElementById("crKpiTonSub").textContent = `${fmtNum(d.totRolls)} Rolls | ${fmtNum(d.totLogs)} Logs`;
  document.getElementById("crKpiResinCost").textContent = fmtRp(d.totResinWaste);
  document.getElementById("crKpiResinSub").textContent = `Avg ${fmtRp(avgResinKg)} / kg (Waste: ${fmtNum(d.totWasteKg, 0)} kg)`;
  document.getElementById("crKpiFohCost").textContent = fmtRp(d.totFoh);
  document.getElementById("crKpiFohSub").textContent = `Avg FOH: ${fmtRp(avgFohKg)} / kg`;
  document.getElementById("crKpiTotalHpp").textContent = fmtRp(d.totHpp);
  document.getElementById("crKpiHppKg").textContent = `Avg HPP: ${fmtRp(avgHppKg)} / kg`;
  document.getElementById("crKpiProfit").textContent = fmtRp(d.totProfit);
  document.getElementById("crKpiProfitSub").textContent = `Sales: ${fmtRp(d.totSales)} | Avg Margin: ${fmtPct(actualMarginPct)}`;
  document.getElementById("crKpiNettProfit").textContent = fmtRp(d.totNettProfit);
  document.getElementById("crKpiNettProfitSub").textContent = d.nettDeductionPct > 0
    ? `After ${fmtNum(d.nettDeductionPct, 1)}% Tax/Opex Deduction`
    : `Nett Margin: ${fmtPct(d.totSales > 0 ? d.totNettProfit / d.totSales : 0)} (0% Deduction)`;

  const modeLbl = d.mode === "yearly" ? "Yearly" : d.mode === "monthly" ? "Monthly" : "Daily";
  document.getElementById("crPeriodSubtitle").textContent = `${modeLbl} actual cost summary (${d.from || "All"} to ${d.to || "All"}) — synced with Daily Report, Cost Reference & per-Customer Margin`;
  document.getElementById("crRefSyncBadge").textContent = `Ref Synced: ${state.customerMargins.length} Customer Margin Rules`;
  document.getElementById("crFohDetailMeta").textContent = `Period: ${modeLbl} | Labor Rate: Per Orang (${state.hpp.laborBasis})`;

  // POINT 1: SUMMARY BY PERIOD (FILTERED & SORTED)
  const pQuery = (document.getElementById("crPeriodSearch")?.value || "").trim().toLowerCase();
  const pSort = document.getElementById("crPeriodSort")?.value || "date_asc";
  const visiblePeriods = d.periodRows.filter((p) => !pQuery || p.key.toLowerCase().includes(pQuery));
  visiblePeriods.sort((a, b) => {
    if (pSort === "date_desc") return b.key.localeCompare(a.key);
    if (pSort === "ton_desc") return b.nettKg - a.nettKg;
    if (pSort === "hpp_desc") return b.hpp - a.hpp;
    if (pSort === "profit_desc") return b.profit - a.profit;
    return a.key.localeCompare(b.key);
  });

  const pBody = document.getElementById("crPeriodBody");
  if (!visiblePeriods.length) {
    pBody.innerHTML = `<tr><td colspan="12" class="table-empty">No Daily Report logs match this period filter.</td></tr>`;
  } else {
    pBody.innerHTML = visiblePeriods.map((p) => `
      <tr>
        <td><strong>${escapeHtml(p.key)}</strong></td>
        <td class="num">${fmtNum(p.logs)}</td>
        <td class="num">${fmtNum(p.rolls)}</td>
        <td class="num"><strong>${fmtNum(p.nettKg / 1000, 2)}</strong></td>
        <td class="num">${fmtNum(p.wasteKg, 1)}</td>
        <td class="num">${fmtRp(p.resinWaste)}</td>
        <td class="num">${fmtRp(p.foh)}</td>
        <td class="num"><strong>${fmtRp(p.hpp)}</strong></td>
        <td class="num">${fmtRp(p.nettKg > 0 ? p.hpp / p.nettKg : 0)}</td>
        <td class="num">${fmtRp(p.sales)}</td>
        <td class="num text-success"><strong>${fmtRp(p.profit)}</strong></td>
        <td class="num text-burgundy"><strong>${fmtRp(p.nettProfit)}</strong></td>
      </tr>
    `).join("");
  }

  const pTot = visiblePeriods.reduce((acc, p) => {
    acc.logs += p.logs; acc.rolls += p.rolls; acc.nettKg += p.nettKg; acc.wasteKg += p.wasteKg;
    acc.resinWaste += p.resinWaste; acc.foh += p.foh; acc.hpp += p.hpp; acc.sales += p.sales;
    acc.profit += p.profit; acc.nettProfit += p.nettProfit;
    return acc;
  }, { logs: 0, rolls: 0, nettKg: 0, wasteKg: 0, resinWaste: 0, foh: 0, hpp: 0, sales: 0, profit: 0, nettProfit: 0 });

  document.getElementById("crPeriodFoot").innerHTML = `
    <tr>
      <td>TOTAL SHOWN (${visiblePeriods.length})</td>
      <td class="num">${fmtNum(pTot.logs)}</td>
      <td class="num">${fmtNum(pTot.rolls)}</td>
      <td class="num">${fmtNum(pTot.nettKg / 1000, 2)}</td>
      <td class="num">${fmtNum(pTot.wasteKg, 1)}</td>
      <td class="num">${fmtRp(pTot.resinWaste)}</td>
      <td class="num">${fmtRp(pTot.foh)}</td>
      <td class="num">${fmtRp(pTot.hpp)}</td>
      <td class="num">${fmtRp(pTot.nettKg > 0 ? pTot.hpp / pTot.nettKg : 0)}</td>
      <td class="num">${fmtRp(pTot.sales)}</td>
      <td class="num text-success">${fmtRp(pTot.profit)}</td>
      <td class="num text-burgundy">${fmtRp(pTot.nettProfit)}</td>
    </tr>
  `;

  // POINT 2: BREAKDOWN BY PRODUCT & PPIC JOB ORDER (FILTERED BY SEARCH, CUSTOMER, PRODUCT, STATUS)
  const jQuery = (document.getElementById("crJobSearch")?.value || "").trim().toLowerCase();
  const jCustFilter = document.getElementById("crJobCustomerFilter")?.value || "ALL";
  const jProdFilter = document.getElementById("crJobProductFilter")?.value || "ALL";
  const jStatusFilter = document.getElementById("crJobStatusFilter")?.value || "ALL";

  const visibleJobs = d.jobRows.filter((j) =>
    (jCustFilter === "ALL" || j.customer === jCustFilter) &&
    (jProdFilter === "ALL" || j.product === jProdFilter) &&
    (jStatusFilter === "ALL" || j.ppicStatus === jStatusFilter) &&
    (!jQuery || j.spk.toLowerCase().includes(jQuery) || j.customer.toLowerCase().includes(jQuery) || j.product.toLowerCase().includes(jQuery))
  );

  const jBody = document.getElementById("crJobBody");
  if (!visibleJobs.length) {
    jBody.innerHTML = `<tr><td colspan="12" class="table-empty">No Job Order / SPK logs match the selected table filters.</td></tr>`;
  } else {
    jBody.innerHTML = visibleJobs.map((j) => {
      const cls = j.ppicStatus === "COMPLETED" ? "pill-success" : j.ppicStatus === "DELAYED" ? "pill-danger" : j.ppicStatus === "IN PROGRESS" ? "pill-info" : "pill-neutral";
      const badgeHtml = `<span class="pill ${cls}">${j.ppicStatus}</span>`;
      const effMarginPct = j.sales > 0 ? (j.profit / j.sales) * 100 : j.marginPct;
      return `
        <tr>
          <td><strong>${escapeHtml(j.spk)}</strong></td>
          <td>${escapeHtml(j.customer)}</td>
          <td>${escapeHtml(j.product)}</td>
          <td class="num"><span class="pill pill-burgundy">${fmtNum(effMarginPct, 1)}%</span></td>
          <td class="num">${j.orderRolls > 0 ? fmtNum(j.orderRolls) : "—"}</td>
          <td class="num">${fmtNum(j.drRolls)}</td>
          <td class="num"><strong>${fmtNum(j.nettKg / 1000, 2)}</strong></td>
          <td class="num">${fmtRp(j.nettKg > 0 ? j.hpp / j.nettKg : 0)}</td>
          <td class="num"><strong>${fmtRp(j.hpp)}</strong></td>
          <td class="num">${fmtRp(j.sales)}</td>
          <td class="num text-success"><strong>${fmtRp(j.profit)}</strong></td>
          <td>${badgeHtml}</td>
        </tr>
      `;
    }).join("");
  }

  const jTot = visibleJobs.reduce((acc, j) => {
    acc.drRolls += j.drRolls; acc.nettKg += j.nettKg; acc.hpp += j.hpp; acc.sales += j.sales; acc.profit += j.profit;
    return acc;
  }, { drRolls: 0, nettKg: 0, hpp: 0, sales: 0, profit: 0 });
  const jAvgMargin = jTot.sales > 0 ? jTot.profit / jTot.sales : 0;

  document.getElementById("crJobFoot").innerHTML = `
    <tr>
      <td colspan="3">TOTAL SHOWN (${visibleJobs.length} SPK)</td>
      <td class="num">${fmtPct(jAvgMargin)}</td>
      <td class="num">—</td>
      <td class="num">${fmtNum(jTot.drRolls)}</td>
      <td class="num">${fmtNum(jTot.nettKg / 1000, 2)}</td>
      <td class="num">${fmtRp(jTot.nettKg > 0 ? jTot.hpp / jTot.nettKg : 0)}</td>
      <td class="num">${fmtRp(jTot.hpp)}</td>
      <td class="num">${fmtRp(jTot.sales)}</td>
      <td class="num text-success">${fmtRp(jTot.profit)}</td>
      <td>—</td>
    </tr>
  `;

  // POINT 3: DETAILED CONVERSION COST & FOH BY PERIOD (FILTERED & SORTED)
  const fQuery = (document.getElementById("crFohSearch")?.value || "").trim().toLowerCase();
  const fSort = document.getElementById("crFohSort")?.value || "date_asc";
  const visibleFoh = d.periodRows.filter((p) => !fQuery || p.key.toLowerCase().includes(fQuery));
  visibleFoh.sort((a, b) => {
    if (fSort === "date_desc") return b.key.localeCompare(a.key);
    if (fSort === "foh_desc") return b.foh - a.foh;
    if (fSort === "fohkg_desc") {
      const ka = a.nettKg > 0 ? a.foh / a.nettKg : 0;
      const kb = b.nettKg > 0 ? b.foh / b.nettKg : 0;
      return kb - ka;
    }
    return a.key.localeCompare(b.key);
  });

  const fBody = document.getElementById("crFohDetailBody");
  if (!visibleFoh.length) {
    fBody.innerHTML = `<tr><td colspan="12" class="table-empty">No FOH breakdown records match this filter.</td></tr>`;
  } else {
    fBody.innerHTML = visibleFoh.map((p) => {
      const fohPerKg = p.nettKg > 0 ? p.foh / p.nettKg : 0;
      return `
        <tr>
          <td><strong>${escapeHtml(p.key)}</strong></td>
          <td class="num"><strong>${fmtNum(p.nettKg / 1000, 2)}</strong></td>
          <td class="num">${fmtNum(p.kwh, 1)}</td>
          <td class="num">${fmtRp(p.powerCost)}</td>
          <td class="num">${fmtNum(p.dirPeople, 0)} org / <strong>${fmtRp(p.dirCost)}</strong></td>
          <td class="num">${fmtNum(p.indPeople, 0)} org / <strong>${fmtRp(p.indCost)}</strong></td>
          <td class="num">${fmtRp(p.maintCost)}</td>
          <td class="num">${fmtRp(p.deprCost)}</td>
          <td class="num">${fmtRp(p.ovhCost)}</td>
          <td class="num">${fmtRp(p.packCost)}</td>
          <td class="num"><strong>${fmtRp(p.foh)}</strong></td>
          <td class="num col-sim-highlight"><strong>${fmtRp(fohPerKg)}</strong></td>
        </tr>
      `;
    }).join("");
  }

  const fTot = visibleFoh.reduce((acc, p) => {
    acc.nettKg += p.nettKg; acc.kwh += p.kwh; acc.powerCost += p.powerCost;
    acc.dirPeople += p.dirPeople; acc.dirCost += p.dirCost;
    acc.indPeople += p.indPeople; acc.indCost += p.indCost;
    acc.maintCost += p.maintCost; acc.deprCost += p.deprCost;
    acc.ovhCost += p.ovhCost; acc.packCost += p.packCost; acc.foh += p.foh;
    return acc;
  }, { nettKg: 0, kwh: 0, powerCost: 0, dirPeople: 0, dirCost: 0, indPeople: 0, indCost: 0, maintCost: 0, deprCost: 0, ovhCost: 0, packCost: 0, foh: 0 });

  document.getElementById("crFohDetailFoot").innerHTML = `
    <tr>
      <td>TOTAL FOH SHOWN (${visibleFoh.length})</td>
      <td class="num">${fmtNum(fTot.nettKg / 1000, 2)}</td>
      <td class="num">${fmtNum(fTot.kwh, 1)}</td>
      <td class="num">${fmtRp(fTot.powerCost)}</td>
      <td class="num">${fmtNum(fTot.dirPeople, 0)} org / ${fmtRp(fTot.dirCost)}</td>
      <td class="num">${fmtNum(fTot.indPeople, 0)} org / ${fmtRp(fTot.indCost)}</td>
      <td class="num">${fmtRp(fTot.maintCost)}</td>
      <td class="num">${fmtRp(fTot.deprCost)}</td>
      <td class="num">${fmtRp(fTot.ovhCost)}</td>
      <td class="num">${fmtRp(fTot.packCost)}</td>
      <td class="num">${fmtRp(fTot.foh)}</td>
      <td class="num col-sim-highlight">${fmtRp(fTot.nettKg > 0 ? fTot.foh / fTot.nettKg : 0)}</td>
    </tr>
  `;

  renderCostReportCharts(d);
}

function renderCostReportCharts(d) {
  const c1 = document.getElementById("chartCostReportPeriod");
  const c2 = document.getElementById("chartCostReportProduct");
  if (!c1 || !c2 || typeof Chart === "undefined") return;

  if (chartCostReportPeriod) chartCostReportPeriod.destroy();
  chartCostReportPeriod = new Chart(c1, {
    type: "bar",
    data: {
      labels: d.periodRows.map((p) => p.key),
      datasets: [
        { label: "Actual HPP (Rp)", data: d.periodRows.map((p) => Math.round(p.hpp)), backgroundColor: "#7a1c35", borderRadius: 6 },
        { label: "Est. Gross Profit (Rp)", data: d.periodRows.map((p) => Math.round(p.profit)), backgroundColor: "#0f766e", borderRadius: 6 }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } }, scales: { y: { beginAtZero: true }, x: { grid: { display: false } } } }
  });

  const prodLabels = Object.keys(d.prodTonMap);
  const prodVals = prodLabels.map((k) => +d.prodTonMap[k].toFixed(2));
  if (chartCostReportProduct) chartCostReportProduct.destroy();
  chartCostReportProduct = new Chart(c2, {
    type: "bar",
    data: {
      labels: prodLabels,
      datasets: [{ label: "Actual Tonnage (Ton)", data: prodVals, backgroundColor: "#932643", borderRadius: 6 }]
    },
    options: { indexAxis: "y", responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true }, y: { grid: { display: false } } } }
  });
}

function exportCostReportExcel() {
  if (typeof XLSX === "undefined") {
    showToast("warning", "SheetJS Missing", "Library Excel (.xlsx) belum termuat. Periksa koneksi internet.");
    return;
  }
  const d = computeCostReportData();
  const sheet1Data = d.periodRows.map((p) => ({
    Period: p.key,
    Logs: p.logs,
    Qty_Rolls: p.rolls,
    Actual_Nett_Ton: +(p.nettKg / 1000).toFixed(3),
    Waste_kg: +p.wasteKg.toFixed(1),
    Resin_Waste_Rp: Math.round(p.resinWaste),
    FOH_Actual_Rp: Math.round(p.foh),
    Total_HPP_Rp: Math.round(p.hpp),
    HPP_per_kg: Math.round(p.nettKg > 0 ? p.hpp / p.nettKg : 0),
    Est_Sales_Rp: Math.round(p.sales),
    Est_Profit_Rp: Math.round(p.profit),
    Nett_Profit_Rp: Math.round(p.nettProfit)
  }));
  const sheet2Data = d.jobRows.map((j) => ({
    SPK_JobOrder: j.spk,
    Customer: j.customer,
    Product: j.product,
    Margin_Pct: +(j.sales > 0 ? (j.profit / j.sales) * 100 : j.marginPct).toFixed(2),
    Order_Rolls: j.orderRolls,
    Actual_DR_Rolls: j.drRolls,
    Actual_Nett_Ton: +(j.nettKg / 1000).toFixed(3),
    HPP_per_kg: Math.round(j.nettKg > 0 ? j.hpp / j.nettKg : 0),
    Total_HPP_Rp: Math.round(j.hpp),
    Est_Sales_Rp: Math.round(j.sales),
    Est_Profit_Rp: Math.round(j.profit),
    PPIC_Status: j.ppicStatus
  }));
  const sheet3Data = d.periodRows.map((p) => ({
    Period: p.key,
    Actual_Nett_Ton: +(p.nettKg / 1000).toFixed(3),
    Power_kWh: +p.kwh.toFixed(1),
    Power_Cost_Rp: Math.round(p.powerCost),
    Direct_Ops_Orang: Math.round(p.dirPeople),
    Direct_Ops_Rp: Math.round(p.dirCost),
    Indirect_Staff_Orang: Math.round(p.indPeople),
    Indirect_Staff_Rp: Math.round(p.indCost),
    Maint_Rp: Math.round(p.maintCost),
    Depr_Rp: Math.round(p.deprCost),
    Overhead_Rp: Math.round(p.ovhCost),
    Packaging_Rp: Math.round(p.packCost),
    Total_FOH_Rp: Math.round(p.foh),
    FOH_per_kg_Rp: Math.round(p.nettKg > 0 ? p.foh / p.nettKg : 0)
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheet1Data), "1_Period_Summary");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheet2Data), "2_JobOrder_Margin");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheet3Data), "3_FOH_Detail");
  XLSX.writeFile(wb, `Production_Cost_Report_${d.from || "start"}_to_${d.to || "end"}.xlsx`);
  showToast("success", "Excel Exported", "Production Cost Report (3 sheet) berhasil diunduh (.xlsx).");
}

/* ============================================================================
   CUSTOMER MARGIN MASTER PAGE
============================================================================ */
function renderCustomerMarginPage() {
  const body = document.getElementById("cmTableBody");
  if (!body) return;

  const q = (document.getElementById("cmSearch")?.value || "").toLowerCase();
  const all = state.customerMargins || [];
  const badge = document.getElementById("cmCountBadge");
  if (badge) badge.textContent = `${all.length} Customer Rules Saved`;

  const visible = all.filter((c) =>
    !q ||
    c.customer.toLowerCase().includes(q) ||
    c.product.toLowerCase().includes(q) ||
    (c.notes || "").toLowerCase().includes(q)
  );

  if (!visible.length) {
    body.innerHTML = `<tr><td colspan="6" class="table-empty">No customer margin rules found. Click "+ Add Customer Margin" or "Upload Excel".</td></tr>`;
    return;
  }

  body.innerHTML = visible.map((c) => {
    const updStr = c.updatedAt ? new Date(c.updatedAt).toLocaleDateString("id-ID") : "—";
    const prodLabel = c.product === "ALL" ? "ALL PRODUCTS (Customer Default)" : c.product;
    return `
      <tr>
        <td><strong>${escapeHtml(c.customer)}</strong></td>
        <td><span class="pill ${c.product === "ALL" ? "pill-info" : "pill-burgundy"}">${escapeHtml(prodLabel)}</span></td>
        <td class="num"><strong class="text-burgundy">${fmtNum(c.marginPct, 1)}%</strong></td>
        <td class="wrap-col">${escapeHtml(c.notes || "—")}</td>
        <td>${updStr}</td>
        <td>
          <div class="action-group">
            <button type="button" class="btn-burgundy-ghost btn-sm" data-edit-cm="${escapeHtml(c.id)}">Edit</button>
            <button type="button" class="btn-danger-ghost btn-sm" data-del-cm="${escapeHtml(c.id)}">Del</button>
          </div>
        </td>
      </tr>
    `;
  }).join("");

  body.querySelectorAll("[data-edit-cm]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = state.customerMargins.find((c) => c.id === btn.dataset.editCm);
      if (target) openCustomerMarginModal(target);
    });
  });

  body.querySelectorAll("[data-del-cm]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.delCm;
      if (!confirm("Hapus aturan Customer Margin ini dari Firestore?")) return;
      await deleteCustomerMarginFromFirebase(id);
    });
  });
}

function openCustomerMarginModal(cm = null) {
  syncProductSelectOptions();
  document.getElementById("customerMarginModalTitle").textContent = cm ? "Edit Customer Margin Rule" : "Add Customer Margin Rule";
  document.getElementById("cmEditId").value = cm ? cm.id : "";
  document.getElementById("cmCustomerInput").value = cm ? cm.customer : "";
  document.getElementById("cmProductSelect").value = cm ? cm.product : "ALL";
  document.getElementById("cmMarginInput").value = cm ? cm.marginPct : (state.hpp.defaultMarginPct ?? 15);
  document.getElementById("cmNotesInput").value = cm ? (cm.notes || "") : "";
  document.getElementById("customerMarginModal").classList.add("open");
  document.getElementById("cmCustomerInput").focus();
}

function closeCustomerMarginModal() {
  document.getElementById("customerMarginModal")?.classList.remove("open");
}

function downloadCustomerMarginTemplate() {
  if (typeof XLSX === "undefined") {
    showToast("warning", "SheetJS Missing", "Library Excel (.xlsx) belum termuat.");
    return;
  }
  const rows = [
    { Customer: "CVT - PT. Sun Paper Source", Product: "ALL", Margin_Pct: 17, Notes: "Internal Converting Rate" },
    { Customer: "PM - PT. Sun Paper Source", Product: "Hand Roll Stretch Film (17µm)", Margin_Pct: 14, Notes: "Paper Mill Hand Roll" }
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Customer_Margins");
  XLSX.writeFile(wb, "Template_Customer_Margin.xlsx");
}

function handleCustomerMarginExcelUpload(file) {
  if (typeof XLSX === "undefined") {
    showToast("warning", "SheetJS Missing", "Library Excel (.xlsx) belum termuat.");
    return;
  }
  readExcelFileToJson(file, async (rows) => {
    const parsed = rows.map((row) => {
      const nr = {};
      Object.keys(row).forEach((k) => { nr[normalizeHeaderKey(k)] = row[k]; });
      const customer = String(pickRowField(nr, ["customer", "customername", "pelanggan", "client", "buyer"], "")).trim();
      if (!customer) return null;
      const product = String(pickRowField(nr, ["product", "produk", "productscope", "tipe"], "ALL")).trim() || "ALL";
      const marginPct = Number(pickRowField(nr, ["marginpct", "margin", "targetmargin", "persenmargin"], 15)) || 0;
      const notes = String(pickRowField(nr, ["notes", "keterangan", "catatan", "remarks"], "")).trim();
      return { customer, product, marginPct, notes, updatedAt: Date.now() };
    }).filter(Boolean);

    if (!parsed.length) {
      showToast("warning", "Format Tidak Sesuai", "Pastikan kolom Customer & Margin_Pct tersedia.");
      return;
    }
    await batchSaveCustomerMarginsToFirebase(parsed);
  });
}

/* ============================================================================
   PRODUCTION COST REFERENCE RENDERERS (PURE PRICE ONLY)
============================================================================ */
function renderHppSubModules(calc) {
  const drCtx = calc.drCtx;
  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

  setText("hppPowerDrSummary", `Pure Power Reference: ${state.hpp.voltage}V 3Φ | cos φ ${state.hpp.powerFactor} | PLN ${fmtRp(state.hpp.plnRate)}/kWh`);
  const mpBody = document.getElementById("hppMicronPowerBody");
  if (mpBody) {
    mpBody.innerHTML = drCtx.micronPowerRows.map((row) => `
      <tr>
        <td><strong>${row.micron} µm</strong></td>
        <td class="num"><strong>${fmtNum(row.speed)} m/min</strong></td>
        <td class="num"><input type="number" class="input-table sm" data-micron-speed-amp="${row.key}" value="${row.amp}" min="10" max="1000" step="1" /></td>
        <td class="num">${fmtNum(row.kw, 1)} kW</td>
        <td class="num">${fmtRp(state.hpp.plnRate)}</td>
        <td class="num"><strong>${fmtRp(row.costPerHr)}</strong></td>
      </tr>
    `).join("");

    mpBody.querySelectorAll("[data-micron-speed-amp]").forEach((el) => {
      const msKey = el.dataset.micronSpeedAmp;
      const { micron, speed } = parseMicronSpeedKey(msKey);
      el.addEventListener("input", () => {
        const val = parseFloat(el.value) || 0;
        state.hpp.micronSpeedAmperes[msKey] = val;
        if (speed === MAX_LINE_SPEED_MPM) state.hpp.micronAmperes[String(micron)] = val;
        updateHppLiveNumbers(true);
      });
      el.addEventListener("change", () => {
        const val = parseFloat(el.value) || 0;
        state.hpp.micronSpeedAmperes[msKey] = val;
        if (speed === MAX_LINE_SPEED_MPM) state.hpp.micronAmperes[String(micron)] = val;
        renderHppPage();
        scheduleSaveConfigToFirebase(`Ampere ${micron}µm @ ${speed} mpm`);
      });
    });
  }

  const unitLabel = state.hpp.laborBasis === "day" ? "Orang / Hari" : "Orang / Shift";
  setText("hppLaborDrSummary", `Manpower Rate Reference: Per ${unitLabel} (OS ${fmtRp(state.hpp.laborRates.os)} | HL1 ${fmtRp(state.hpp.laborRates.hl1)} | HL2 ${fmtRp(state.hpp.laborRates.hl2)})`);

  const lBody = document.getElementById("hppLaborBody");
  const laborGroups = [drCtx.directLabor, drCtx.indirectLabor];
  if (lBody) {
    lBody.innerHTML = laborGroups.map((g) => `
      <tr>
        <td><strong>${g.label}</strong></td>
        <td class="num"><input type="number" class="input-table sm" data-labor-group="${g.key}" data-labor-tier="os" value="${g.os}" min="0" step="1" /></td>
        <td class="num"><input type="number" class="input-table sm" data-labor-group="${g.key}" data-labor-tier="hl1" value="${g.hl1}" min="0" step="1" /></td>
        <td class="num"><input type="number" class="input-table sm" data-labor-group="${g.key}" data-labor-tier="hl2" value="${g.hl2}" min="0" step="1" /></td>
        <td class="num"><strong>${fmtNum(g.totalPeople)} Orang</strong></td>
        <td class="num">${fmtRp(g.avgRatePerPerson)}</td>
        <td class="num"><strong>${fmtRp(g.totalUnitCost)}</strong></td>
        <td class="num">${fmtRp(g.costPerMonth)}</td>
      </tr>
    `).join("");

    lBody.querySelectorAll("[data-labor-group]").forEach((el) => {
      const grp = el.dataset.laborGroup;
      const tier = el.dataset.laborTier;
      el.addEventListener("input", () => {
        state.hpp[grp][tier] = Math.max(0, parseInt(el.value, 10) || 0);
        updateHppLiveNumbers(true);
      });
      el.addEventListener("change", () => {
        state.hpp[grp][tier] = Math.max(0, parseInt(el.value, 10) || 0);
        renderHppPage();
        scheduleSaveConfigToFirebase(state.lang === "id" ? "Komposisi Manpower OS/HL1/HL2" : "OS/HL1/HL2 Manpower Setup");
      });
    });
  }
  const lFoot = document.getElementById("hppLaborFoot");
  if (lFoot) {
    const totPeople = drCtx.directLabor.totalPeople + drCtx.indirectLabor.totalPeople;
    const totUnit = drCtx.directLabor.totalUnitCost + drCtx.indirectLabor.totalUnitCost;
    const avgRate = totPeople > 0 ? totUnit / totPeople : 0;
    const totMo = drCtx.directLabor.costPerMonth + drCtx.indirectLabor.costPerMonth;
    lFoot.innerHTML = `
      <tr>
        <td>TOTAL MANPOWER REFERENCE</td>
        <td class="num">${drCtx.directLabor.os + drCtx.indirectLabor.os}</td>
        <td class="num">${drCtx.directLabor.hl1 + drCtx.indirectLabor.hl1}</td>
        <td class="num">${drCtx.directLabor.hl2 + drCtx.indirectLabor.hl2}</td>
        <td class="num">${fmtNum(totPeople)} Orang</td>
        <td class="num">${fmtRp(avgRate)}</td>
        <td class="num">${fmtRp(totUnit)}</td>
        <td class="num">${fmtRp(totMo)}</td>
      </tr>
    `;
  }

  setText("hppPackDrSummary", `Pure Packaging Unit Price Reference | Avg: ${fmtRp(drCtx.avgPackPerRoll)} / Roll`);
  const pkBody = document.getElementById("hppPackBody");
  if (pkBody) {
    pkBody.innerHTML = drCtx.packagingRows.map((p, idx) => `
      <tr>
        <td><strong>${escapeHtml(p.product)}</strong></td>
        <td class="num"><input type="number" class="input-table sm" data-pack-prod="${idx}" data-pack-field="rollsPerCarton" value="${p.rollsPerCarton}" min="1" step="1" /></td>
        <td class="num"><input type="number" class="input-table" data-pack-prod="${idx}" data-pack-field="cartonPrice" value="${p.cartonPrice}" min="0" step="500" /></td>
        <td class="num"><input type="number" class="input-table" data-pack-prod="${idx}" data-pack-field="corePrice" value="${p.corePrice}" min="0" step="100" /></td>
        <td class="num">${fmtRp(p.cartonPerRoll)}</td>
        <td class="num"><strong>${fmtRp(p.totalPackPerRoll)}</strong></td>
      </tr>
    `).join("");

    pkBody.querySelectorAll("[data-pack-prod]").forEach((el) => {
      const idx = parseInt(el.dataset.packProd, 10);
      const field = el.dataset.packField;
      const prodName = drCtx.packagingRows[idx]?.product;
      if (!prodName) return;
      const applyPack = () => {
        if (!state.hpp.packagingByProduct[prodName]) {
          state.hpp.packagingByProduct[prodName] = { rollsPerCarton: 6, cartonPrice: 12000, corePrice: 2200, deliveryRollsMo: 5000 };
        }
        state.hpp.packagingByProduct[prodName][field] = Math.max(field === "rollsPerCarton" ? 1 : 0, parseFloat(el.value) || 0);
      };
      el.addEventListener("input", () => {
        applyPack();
        updateHppLiveNumbers(true);
      });
      el.addEventListener("change", () => {
        applyPack();
        renderHppPage();
        scheduleSaveConfigToFirebase(state.lang === "id" ? `Packaging ${prodName}` : `Packaging ${prodName}`);
      });
    });
  }
  const pkFoot = document.getElementById("hppPackFoot");
  if (pkFoot) {
    pkFoot.innerHTML = `
      <tr>
        <td>AVERAGE PACKAGING PRICE</td>
        <td class="num">—</td>
        <td class="num">—</td>
        <td class="num">—</td>
        <td class="num">—</td>
        <td class="num">${fmtRp(drCtx.avgPackPerRoll)} / Roll</td>
      </tr>
    `;
  }
}

function updateHppLiveNumbers(skipSubModuleRebuild = false) {
  const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L;
  const calc = calcFohAndHpp(state.activeLayerKey, activeForm);

  calc.rows.forEach((r, idx) => {
    const paramEl = document.getElementById(`hppFohParam_${idx}`);
    const moEl = document.getElementById(`hppFohMo_${idx}`);
    const hrEl = document.getElementById(`hppFohHr_${idx}`);
    if (paramEl) paramEl.textContent = r.unit.startsWith("Rp") ? fmtRp(r.param) : fmtNum(r.param, r.unit.startsWith("kW") ? 1 : 0);
    if (moEl && !r.editMoneyKey) moEl.textContent = fmtRp(r.mo);
    if (hrEl) hrEl.textContent = fmtRp(r.hr);
  });

  const fohFoot = document.getElementById("hppFohFoot");
  if (fohFoot) {
    fohFoot.innerHTML = `<tr><td>TOTAL FOH REFERENCE</td><td class="num">—</td><td>—</td><td class="num">${fmtRp(calc.totalMo)}</td><td class="num">${fmtRp(calc.totalHr)}</td><td>Pure unit &amp; monthly rate reference</td></tr>`;
  }

  if (!skipSubModuleRebuild) renderHppSubModules(calc);

  updateSimCommercialOutputs();
  renderDashboard();
  renderCostReportPage();
  renderKapasitasPage();
}

function renderHppPage() {
  const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L;
  const calc = calcFohAndHpp(state.activeLayerKey, activeForm);

  const resinBody = document.getElementById("hppResinBody");
  if (resinBody) {
    resinBody.innerHTML = RESIN_LIST.map((r) => `
      <tr>
        <td><strong>${escapeHtml(r.name)}</strong></td>
        <td class="num"><input type="number" class="input-table wide" data-resin-key="${r.key}" value="${r.price}" step="100" /></td>
      </tr>
    `).join("");
  }

  const fohBody = document.getElementById("hppFohBody");
  if (fohBody) {
    fohBody.innerHTML = calc.rows.map((r, idx) => `
      <tr>
        <td><strong>${r.name}</strong>${r.tabLink ? ` <button type="button" class="btn-ghost btn-sm" data-jump-foh="${r.tabLink}" style="margin-left:6px;">Configure</button>` : ""}</td>
        <td class="num" id="hppFohParam_${idx}">${r.unit.startsWith("Rp") ? fmtRp(r.param) : fmtNum(r.param, r.unit.startsWith("kW") ? 1 : 0)}</td>
        <td>${r.unit}</td>
        <td class="num" id="hppFohMo_${idx}">${r.editMoneyKey ? `<input type="number" class="input-table wide" data-hpp-key="${r.editMoneyKey}" value="${r.mo}" step="500000" />` : fmtRp(r.mo)}</td>
        <td class="num" id="hppFohHr_${idx}">${fmtRp(r.hr)}</td>
        <td class="wrap-col">${r.note}</td>
      </tr>
    `).join("");
  }
  const fohFoot = document.getElementById("hppFohFoot");
  if (fohFoot) {
    fohFoot.innerHTML = `<tr><td>TOTAL FOH REFERENCE</td><td class="num">—</td><td>—</td><td class="num">${fmtRp(calc.totalMo)}</td><td class="num">${fmtRp(calc.totalHr)}</td><td>Pure unit &amp; monthly rate reference</td></tr>`;
  }

  renderHppSubModules(calc);

  document.querySelectorAll("[data-jump-foh]").forEach((btn) => {
    btn.addEventListener("click", () => switchFohTab(btn.dataset.jumpFoh));
  });

  document.querySelectorAll("[data-resin-key]").forEach((el) => {
    el.addEventListener("input", () => {
      const target = RESIN_LIST.find((r) => r.key === el.dataset.resinKey);
      if (target) target.price = parseFloat(el.value) || 0;
      updateHppLiveNumbers(true);
    });
    el.addEventListener("change", () => {
      const target = RESIN_LIST.find((r) => r.key === el.dataset.resinKey);
      if (target) target.price = parseFloat(el.value) || 0;
      refreshAllCalculatedViews();
      scheduleSaveConfigToFirebase(state.lang === "id" ? "Harga Bahan Baku (Resin)" : "Raw Material Price (Resin)");
    });
  });

  document.querySelectorAll("[data-hpp-key]").forEach((el) => {
    el.addEventListener("input", () => {
      state.hpp[el.dataset.hppKey] = parseFloat(el.value) || 0;
      updateHppLiveNumbers(true);
    });
    el.addEventListener("change", () => {
      state.hpp[el.dataset.hppKey] = parseFloat(el.value) || 0;
      updateHppLiveNumbers(false);
      scheduleSaveConfigToFirebase(state.lang === "id" ? "Parameter Biaya Konversi / FOH" : "Conversion / FOH Parameter");
    });
  });
}

function switchFohTab(tabKey) {
  state.fohTab = tabKey;
  document.querySelectorAll("#hppFohTabs .pill-tab").forEach((t) => t.classList.toggle("active", t.dataset.fohTab === tabKey));
  const map = {
    summary: "hppFohPanelSummary",
    power: "hppFohPanelPower",
    labor: "hppFohPanelLabor",
    packaging: "hppFohPanelPack"
  };
  Object.entries(map).forEach(([k, id]) => {
    document.getElementById(id)?.classList.toggle("active", k === tabKey);
  });
}

/* ============================================================================
   FORMULA CATALOG (EDIT NAME, LOAD & DELETE)
============================================================================ */
function renderDatabaseQc() {
  const layerFilter = document.getElementById("dbLayerFilter")?.value || "ALL";
  const q = (document.getElementById("dbSearch")?.value || "").toLowerCase();
  const rows = getAllCatalogCalculations().filter((d) =>
    (layerFilter === "ALL" || d.layerLabel === layerFilter) &&
    (!q || d.name.toLowerCase().includes(q) || d.layerLabel.toLowerCase().includes(q) || d.source.toLowerCase().includes(q))
  );
  document.getElementById("catalogSubtitle").textContent = `${rows.length} saved formulas (3L ABC & 5L CABAC) — synced with Formulation Simulation & Firestore`;

  document.getElementById("dbRecipeBody").innerHTML = rows.map((d) => `
    <tr>
      <td><strong>${escapeHtml(d.name)}</strong></td>
      <td><span class="pill ${d.layerKey === "3L" ? "pill-burgundy" : "pill-info"}">${escapeHtml(d.layerLabel)}</span></td>
      <td><span class="pill pill-burgundy">${escapeHtml(d.source)}</span></td>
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
      <td>
        <div class="action-group">
          <button type="button" class="btn-burgundy-ghost btn-sm" data-rename-catalog="${escapeHtml(d.id)}" title="Edit Product Name">Edit</button>
          <button type="button" class="btn-ghost btn-sm" data-load-catalog="${escapeHtml(d.id)}">Load</button>
          <button type="button" class="btn-danger-ghost btn-sm" data-delete-catalog="${escapeHtml(d.id)}" title="Delete from Firebase">Delete</button>
        </div>
      </td>
    </tr>
  `).join("");

  document.querySelectorAll("[data-rename-catalog]").forEach((btn) => {
    btn.addEventListener("click", () => openRenameCatalogModal(btn.dataset.renameCatalog));
  });

  document.querySelectorAll("[data-load-catalog]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = state.catalog.find((c) => c.id === btn.dataset.loadCatalog);
      if (!item) return;
      state.activeLayerKey = item.layerKey;
      const formObj = item.layerKey === "3L" ? state.form3L : state.form5L;
      formObj.recipe = item.name;
      if (Array.isArray(item.shares) && item.shares.length === 3) formObj.shares = [...item.shares];
      if (item.thickness) formObj.thickness = Number(item.thickness) || formObj.thickness;
      if (item.lineSpeed) formObj.lineSpeed = Math.min(MAX_LINE_SPEED_MPM, Number(item.lineSpeed) || 150);
      formObj.custom = cloneMatrix(item.matrix);
      state.modifyUnlocked[item.layerKey] = false;
      syncStaticInputsFromState();
      refreshAllCalculatedViews();
      scheduleSaveConfigToFirebase(
        state.lang === "id" ? `Muat Formula "${item.name}" (${item.layerKey})` : `Load Formula "${item.name}" (${item.layerKey})`
      );
      navigateToPage("page-simulasi");
    });
  });

  document.querySelectorAll("[data-delete-catalog]").forEach((btn) => {
    btn.addEventListener("click", () => openDeleteCatalogModal(btn.dataset.deleteCatalog));
  });
}

/* ============================================================================
   DAILY REPORT (WITH SEARCH, MODIFY & DELETE SYNCED TO FIREBASE)
============================================================================ */
function openDailyReportModal(origIdx = null) {
  syncProductSelectOptions();
  const modal = document.getElementById("reportModal");
  const isEdit = origIdx !== null && state.dailyReports[origIdx];
  const r = isEdit ? normalizeDailyReport(state.dailyReports[origIdx]) : null;
  const rawDocId = isEdit ? (state.dailyReports[origIdx]._id || "") : "";

  document.getElementById("reportModalTitle").textContent = isEdit
    ? (state.lang === "id" ? `Modif Laporan Harian — ${r.spk}` : `Modify Daily Report — ${r.spk}`)
    : (state.lang === "id" ? "Tambah Log Produksi Harian" : "Add Daily Production Log");
  const saveBtn = document.getElementById("saveReportBtn");
  if (saveBtn) {
    saveBtn.textContent = isEdit
      ? (state.lang === "id" ? "Simpan Perubahan" : "Save Changes")
      : (state.lang === "id" ? "Simpan ke Laporan Harian" : "Save to Daily Report");
  }

  document.getElementById("mrEditId").value = rawDocId;
  document.getElementById("mrEditIdx").value = isEdit ? String(origIdx) : "";

  const defDir = (state.hpp.directStaff?.os || 0) + (state.hpp.directStaff?.hl1 || 0) + (state.hpp.directStaff?.hl2 || 0);
  const defInd = (state.hpp.indirectStaff?.os || 0) + (state.hpp.indirectStaff?.hl1 || 0) + (state.hpp.indirectStaff?.hl2 || 0);

  if (isEdit && r) {
    const joSel = document.getElementById("mrJobOrder");
    if (joSel) joSel.value = Array.from(joSel.options).some((o) => o.value === r.spk) ? r.spk : "";
    document.getElementById("mrDate").value = r.date || getLocalTodayStr();
    document.getElementById("mrLine").value = r.line || "Line 1";
    document.getElementById("mrShift").value = String(r.shift || 1);
    const coordSel = document.getElementById("mrCoord");
    if (coordSel) {
      if (!Array.from(coordSel.options).some((o) => o.value === r.coord)) {
        coordSel.insertAdjacentHTML("beforeend", `<option value="${escapeHtml(r.coord)}">${escapeHtml(r.coord)}</option>`);
      }
      coordSel.value = r.coord;
    }
    document.getElementById("mrOp").value = r.op;
    document.getElementById("mrHelper").value = r.helper;
    document.getElementById("mrSpk").value = r.spk;
    const prodSel = document.getElementById("mrProduct");
    if (prodSel && Array.from(prodSel.options).some((o) => o.value === r.product)) {
      prodSel.value = r.product;
    }
    document.getElementById("mrThickness").value = r.thickness;
    document.getElementById("mrSpeed").value = r.speed;
    document.getElementById("mrAmpere").value = r.ampere;
    document.getElementById("mrDirectOps").value = r.directOps !== null ? r.directOps : defDir;
    document.getElementById("mrIndirectOps").value = r.indirectOps !== null ? r.indirectOps : defInd;
    document.getElementById("mrCoeff").value = r.coeff || 0.41;
    document.getElementById("mrGross").value = r.gross;
    document.getElementById("mrCore").value = r.core;
    document.getElementById("mrQty").value = r.qty;
    document.getElementById("mrWaste").value = r.waste;
    document.getElementById("mrRuntime").value = r.runtime;
    document.getElementById("mrProcLt").value = r.procLt;
    document.getElementById("mrCoLt").value = r.coLt;
    document.getElementById("mrMaintDt").value = r.maintDt;
    document.getElementById("mrProblem").value = r.problem;
  } else {
    document.getElementById("mrJobOrder").value = "";
    document.getElementById("mrDate").value = getLocalTodayStr();
    document.getElementById("mrLine").value = "Line 1";
    document.getElementById("mrShift").value = "1";
    document.getElementById("mrSpk").value = `SPK-${getLocalTodayStr().replace(/-/g, "").slice(4)}-01`;
    document.getElementById("mrSpeed").value = MAX_LINE_SPEED_MPM;
    document.getElementById("mrDirectOps").value = defDir;
    document.getElementById("mrIndirectOps").value = defInd;
    const prod = document.getElementById("mrProduct")?.value || "";
    const m = parseMicronFromProduct(prod);
    document.getElementById("mrThickness").value = m;
    document.getElementById("mrAmpere").value = getAmpereForMicronSpeed(m, MAX_LINE_SPEED_MPM);
  }

  modal.classList.add("open");
}

function openDeleteReportModal(origIdx) {
  const raw = state.dailyReports[origIdx];
  if (!raw) return;
  const r = normalizeDailyReport(raw);
  pendingDeleteReport = {
    docId: raw._id || null,
    idx: origIdx,
    label: `${r.spk} (${r.date} S${r.shift})`
  };
  document.getElementById("deleteReportTargetSpk").textContent = `${r.date} • Shift ${r.shift} • ${r.spk}`;
  document.getElementById("deleteReportTargetDetail").textContent = `${r.product} (${fmtNum(r.qty)} Rolls)`;
  document.getElementById("deleteReportModal").classList.add("open");
}

function closeDeleteReportModal() {
  pendingDeleteReport = null;
  document.getElementById("deleteReportModal")?.classList.remove("open");
}

function renderDailyReport() {
  const shiftFilter = document.getElementById("drShiftFilter")?.value || "ALL";
  const q = (document.getElementById("drSearch")?.value || "").trim().toLowerCase();
  const group = state.drColumnGroup;
  let grossTodate = 0, nettTodate = 0;

  const enriched = state.dailyReports.map((raw, origIdx) => {
    const r = normalizeDailyReport(raw);
    const totGross = r.gross * r.qty;
    const totNett = (r.gross - r.core) * r.qty;
    grossTodate += totGross;
    nettTodate += totNett;
    const wastePct = totNett > 0 ? r.waste / totNett : 0;
    const targetKg = 2000 * (r.runtime / 480);
    const totalDt = r.maintDt + r.ordDt + r.mpDt + r.extDt;
    const totalLt = r.procLt + r.coLt;
    const kw = calcKwFromAmpere(r.ampere, state.hpp.voltage, state.hpp.powerFactor);
    const kwh = r.runtime > 0 ? kw * (r.runtime / 60) : totNett * r.coeff;
    return { ...r, origIdx, totGross, grossTodate, totNett, nettTodate, wastePct, targetDay: 2000, targetKg, availPct: r.runtime / 480, totalDt, totalLt, ltPct: totalLt / 480, dtPct: totalDt / 480, speedKgHr: r.runtime > 0 ? totNett / (r.runtime / 60) : 0, eff: targetKg > 0 ? totNett / targetKg : 0, kw, kwh };
  }).filter((r) =>
    (shiftFilter === "ALL" || String(r.shift) === shiftFilter) &&
    (!q || r.date.toLowerCase().includes(q) || r.spk.toLowerCase().includes(q) || r.product.toLowerCase().includes(q) || r.coord.toLowerCase().includes(q) || r.op.toLowerCase().includes(q) || r.line.toLowerCase().includes(q))
  );

  const head = document.getElementById("drHead"), body = document.getElementById("drBody");
  if (!head || !body) return;

  const actionCell = (idx) => `
    <td>
      <div class="action-group">
        <button type="button" class="btn-burgundy-ghost btn-sm" data-edit-dr="${idx}" title="Modify Log">Modif</button>
        <button type="button" class="btn-danger-ghost btn-sm" data-del-dr="${idx}" title="Delete from Firebase">Del</button>
      </div>
    </td>
  `;

  if (!enriched.length) {
    head.innerHTML = `<tr><th>Date</th><th>Line</th><th>Shift</th><th>SPK</th><th>Product</th><th>Action</th></tr>`;
    body.innerHTML = `<tr><td colspan="6" class="table-empty">No Daily Report logs found.</td></tr>`;
    return;
  }

  if (group === "all") {
    head.innerHTML = `<tr><th>Date</th><th>Line</th><th>Shift</th><th>Coordinator</th><th>SPK</th><th>Product</th><th class="num"><span style="text-transform:none;">µm</span></th><th class="num">Speed (mpm)</th><th class="num">Ampere</th><th class="num">Ops (Dir/Ind)</th><th class="num">Qty Rolls</th><th class="num">Total Nett (kg)</th><th class="num">Waste (%)</th><th class="num">Runtime</th><th class="num">Eff (%)</th><th class="num">Power (kWh)</th><th>Main Problems</th><th>Action</th></tr>`;
    body.innerHTML = enriched.map((r) => `<tr><td>${escapeHtml(r.date)}</td><td>${escapeHtml(r.line)}</td><td>Shift ${r.shift}</td><td>${escapeHtml(r.coord)}</td><td><strong>${escapeHtml(r.spk)}</strong></td><td>${escapeHtml(r.product)}</td><td class="num">${r.thickness}</td><td class="num">${fmtNum(r.speed)}</td><td class="num">${r.ampere} A</td><td class="num">${r.directOps ?? "—"} / ${r.indirectOps ?? "—"}</td><td class="num">${fmtNum(r.qty)}</td><td class="num"><strong>${fmtNum(r.totNett, 1)}</strong></td><td class="num">${fmtPct(r.wastePct, 2)}</td><td class="num">${r.runtime} min</td><td class="num"><span class="pill ${r.eff >= 0.9 ? "pill-success" : r.eff >= 0.75 ? "pill-warning" : "pill-danger"}">${fmtPct(r.eff)}</span></td><td class="num">${fmtNum(r.kwh, 1)}</td><td class="wrap-col">${escapeHtml(r.problem)}</td>${actionCell(r.origIdx)}</tr>`).join("");
  } else if (group === "weight") {
    head.innerHTML = `<tr><th>Date</th><th>SPK</th><th>Product</th><th class="num">Gross/Roll</th><th class="num">Core/Roll</th><th class="num">Qty</th><th class="num">Gross (kg)</th><th class="num">Gross Todate</th><th class="num">Nett (kg)</th><th class="num">Nett Todate</th><th class="num">Waste (kg)</th><th class="num">Waste (%)</th><th>Action</th></tr>`;
    body.innerHTML = enriched.map((r) => `<tr><td>${escapeHtml(r.date)}</td><td><strong>${escapeHtml(r.spk)}</strong></td><td>${escapeHtml(r.product)}</td><td class="num">${fmtNum(r.gross, 2)}</td><td class="num">${fmtNum(r.core, 2)}</td><td class="num">${fmtNum(r.qty)}</td><td class="num">${fmtNum(r.totGross, 1)}</td><td class="num">${fmtNum(r.grossTodate, 1)}</td><td class="num"><strong>${fmtNum(r.totNett, 1)}</strong></td><td class="num">${fmtNum(r.nettTodate, 1)}</td><td class="num">${fmtNum(r.waste, 1)}</td><td class="num">${fmtPct(r.wastePct, 2)}</td>${actionCell(r.origIdx)}</tr>`).join("");
  } else if (group === "target") {
    head.innerHTML = `<tr><th>Date</th><th>Shift</th><th>Operator / Helper</th><th>SPK</th><th>Product</th><th class="num">Runtime</th><th class="num">Target/Shift</th><th class="num">Prop. Target</th><th class="num">Avail (%)</th><th class="num">Actual Nett</th><th>Action</th></tr>`;
    body.innerHTML = enriched.map((r) => `<tr><td>${escapeHtml(r.date)}</td><td>S${r.shift}</td><td>${escapeHtml(r.op)} / ${escapeHtml(r.helper)}</td><td><strong>${escapeHtml(r.spk)}</strong></td><td>${escapeHtml(r.product)}</td><td class="num">${r.runtime}</td><td class="num">${fmtNum(r.targetDay)}</td><td class="num">${fmtNum(r.targetKg, 1)}</td><td class="num">${fmtPct(r.availPct)}</td><td class="num"><strong>${fmtNum(r.totNett, 1)}</strong></td>${actionCell(r.origIdx)}</tr>`).join("");
  } else if (group === "dt") {
    head.innerHTML = `<tr><th>Date</th><th>Shift</th><th>Coordinator</th><th>SPK</th><th class="num">Proc LT</th><th class="num">CO LT</th><th class="num">LT (%)</th><th class="num">Maint DT</th><th class="num">Ord DT</th><th class="num">MP DT</th><th class="num">Ext DT</th><th class="num">Total DT</th><th class="num">DT (%)</th><th>Action</th></tr>`;
    body.innerHTML = enriched.map((r) => `<tr><td>${escapeHtml(r.date)}</td><td>S${r.shift}</td><td>${escapeHtml(r.coord)}</td><td><strong>${escapeHtml(r.spk)}</strong></td><td class="num">${r.procLt}</td><td class="num">${r.coLt}</td><td class="num">${fmtPct(r.ltPct)}</td><td class="num">${r.maintDt}</td><td class="num">${r.ordDt}</td><td class="num">${r.mpDt}</td><td class="num">${r.extDt}</td><td class="num"><strong>${r.totalDt}</strong></td><td class="num">${fmtPct(r.dtPct)}</td>${actionCell(r.origIdx)}</tr>`).join("");
  } else {
    head.innerHTML = `<tr><th>Date</th><th>SPK</th><th>Product</th><th class="num"><span style="text-transform:none;">µm</span></th><th class="num">Line Speed (mpm)</th><th class="num">Ampere</th><th class="num">Load (kW)</th><th class="num">Output (kg/h)</th><th class="num">Eff (%)</th><th class="num">Power (kWh)</th><th>Main Problems</th><th>Action</th></tr>`;
    body.innerHTML = enriched.map((r) => `<tr><td>${escapeHtml(r.date)}</td><td><strong>${escapeHtml(r.spk)}</strong></td><td>${escapeHtml(r.product)}</td><td class="num">${r.thickness}</td><td class="num">${fmtNum(r.speed)}</td><td class="num">${r.ampere} A</td><td class="num">${fmtNum(r.kw, 1)}</td><td class="num">${fmtNum(r.speedKgHr, 1)}</td><td class="num"><strong>${fmtPct(r.eff)}</strong></td><td class="num">${fmtNum(r.kwh, 1)}</td><td class="wrap-col">${escapeHtml(r.problem)}</td>${actionCell(r.origIdx)}</tr>`).join("");
  }

  body.querySelectorAll("[data-edit-dr]").forEach((btn) => {
    btn.addEventListener("click", () => openDailyReportModal(parseInt(btn.dataset.editDr, 10)));
  });
  body.querySelectorAll("[data-del-dr]").forEach((btn) => {
    btn.addEventListener("click", () => openDeleteReportModal(parseInt(btn.dataset.delDr, 10)));
  });
}

function renderKapasitasPage() {
  const pln = state.hpp.plnRate;
  const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L;
  const activeCalc = calcFormulation(state.activeLayerKey, activeForm);

  document.getElementById("capLineBody").innerHTML = LINES_DB.map((l) => {
    const isAct = l.status === "ACTIVE";
    const effOut = isAct ? activeCalc.output : l.activeOut;
    return `<tr><td><strong>${l.name}</strong></td><td><span class="pill ${isAct ? "pill-success" : "pill-info"}">${l.status}</span></td><td>${l.model}</td><td>${l.layer}</td><td class="num">${fmtNum(l.width)}</td><td class="num"><strong>${fmtNum(l.maxSpeed)}</strong></td><td class="num">${fmtNum(l.maxCap)}</td><td class="num"><strong>${fmtNum(effOut, 1)}</strong></td><td class="num">${fmtNum(l.kw)}</td><td class="num">${fmtNum(l.hours)}</td><td class="num">${fmtNum(isAct ? effOut * 22 : 0)}</td><td class="num"><strong>${fmtNum(isAct ? effOut * l.hours : 0)}</strong></td></tr>`;
  }).join("");

  document.getElementById("capExpansionBody").innerHTML = [
    ["Current (Line 1)", 1, 250, 5.5, 143.0, 145.9, 145, 0.099, "Initial active condition"],
    ["Expansion Phase 1 (L1+L2)", 2, 590, 13.0, 337.5, 344.0, 290, 0.197, "Dedicated L1 & L2"],
    ["Expansion Phase 2 (L1–L3)", 3, 930, 20.5, 532.0, 541.4, 435, 0.296, "Full 3 shifts"],
    ["Full Expansion (L1–L4)", 4, 1360, 29.9, 777.9, 790.4, 615, 0.418, "Verify 1.730 kVA transformer"]
  ].map((s) => `<tr><td><strong>${s[0]}</strong></td><td class="num">${s[1]}</td><td class="num">${fmtNum(s[2])}</td><td class="num">${fmtNum(s[3], 1)}</td><td class="num"><strong>${fmtNum(s[4], 1)}</strong></td><td class="num">${fmtNum(s[5], 1)}</td><td class="num">${fmtNum(s[6])} kW</td><td class="num"><span class="pill pill-burgundy">${fmtPct(s[7])}</span></td><td class="wrap-col">${s[8]}</td></tr>`).join("");

  document.getElementById("capFohBody").innerHTML = LINES_DB.map((l) => {
    const elecHr = l.kw * pln;
    const totalFohMo = elecHr * l.hours + l.operators * 4800000 + l.indirect + l.maint + l.depr + l.overhead;
    return `<tr><td><strong>${l.name}</strong></td><td class="num">${fmtPct(l.waste)}</td><td class="num">${l.operators}</td><td class="num">${fmtRp(l.indirect)}</td><td class="num">${fmtRp(l.maint)}</td><td class="num">${fmtRp(l.depr)}</td><td class="num">${fmtRp(l.overhead)}</td><td class="num">${fmtRp(l.pack)}</td><td class="num">${fmtRp(elecHr)}</td><td class="num">${fmtRp(totalFohMo)}</td><td class="num"><strong>${fmtRp((totalFohMo / l.hours) / l.activeOut)}</strong></td></tr>`;
  }).join("");

  document.getElementById("capMachineSpecs").innerHTML = [
    ["General", "Machine Model", "XHD-65/90/65-1850", "Max Speed 150 mpm / Max 350 kg/hr"],
    ["General", "Effective Width", "1.500 mm (3 × 500 mm)", "Die Width 1.850 mm"],
    ["Extruder A", "Screw / L:D", "Ø 65 mm / 30:1", "Max 78 kg/hr"],
    ["Extruder B", "Screw / L:D", "Ø 90 mm / 30:1", "Max 194 kg/hr"],
    ["Extruder C", "Screw / L:D", "Ø 65 mm / 30:1", "Max 78 kg/hr"],
    ["Utilities", "PLN Transformer", "1.730 kVA (20 kV)", "Chiller 3×10 HP"]
  ].map(([cat, title, val, note]) => `<div class="spec-card"><div class="spec-cat">${cat}</div><h4>${title}</h4><div class="spec-val">${val}</div><div class="spec-note">${note}</div></div>`).join("");
}

/* ============================================================================
   PPIC DEPT — 1. PLANNING PRODUCTION & SERVICE LEVEL (OTD)
============================================================================ */
function renderPpicPlanningPage() {
  const body = document.getElementById("ppicPlanningBody");
  if (!body) return;

  const statusFilter = document.getElementById("ppicPlanStatusFilter")?.value || "ALL";
  const allEnriched = (state.ppicJobOrders || []).map((jo) => ({
    jo,
    info: computeJobOrderStatus(jo)
  }));

  const totalOrders = allEnriched.length;
  const completedRows = allEnriched.filter((x) => x.info.status === "COMPLETED");
  const onTimeCount = completedRows.filter((x) => x.info.otd === "ON TIME").length;
  const delayedCount = allEnriched.filter((x) => x.info.status === "DELAYED" || x.info.otd === "LATE").length;
  const totalShortage = allEnriched.reduce((s, x) => s + x.info.shortageRolls, 0);
  const serviceLevel = completedRows.length > 0 ? onTimeCount / completedRows.length : 0;

  document.getElementById("ppicKpiServiceLevel").textContent = fmtPct(serviceLevel);
  document.getElementById("ppicKpiServiceLevelSub").textContent = `${onTimeCount} On-Time / ${completedRows.length} Completed`;
  document.getElementById("ppicKpiTotalOrders").textContent = fmtNum(totalOrders);
  document.getElementById("ppicKpiTotalSub").textContent = `${completedRows.length} Completed | ${totalOrders - completedRows.length} Open`;
  document.getElementById("ppicKpiLate").textContent = fmtNum(delayedCount);
  document.getElementById("ppicKpiLateSub").textContent = `Past Max Due Date / Late Finish`;
  document.getElementById("ppicKpiShortage").textContent = `${fmtNum(totalShortage)} Rolls`;
  document.getElementById("ppicKpiShortageSub").textContent = `Synced with DR & FG Manual ACC`;

  const visible = allEnriched.filter((x) => statusFilter === "ALL" || x.info.status === statusFilter);
  if (!visible.length) {
    body.innerHTML = `<tr><td colspan="15" class="table-empty">No Job Orders match this filter. Click "+ Add Job Order" or "Upload Excel".</td></tr>`;
    return;
  }

  body.innerHTML = visible.map(({ jo, info }) => {
    const rowCls = info.status === "DELAYED" ? "row-delayed" : info.status === "COMPLETED" ? "row-completed" : "";
    const statusCls = info.status === "COMPLETED" ? "pill-success" : info.status === "DELAYED" ? "pill-danger" : info.status === "IN PROGRESS" ? "pill-info" : "pill-neutral";
    const otdCls = info.otd === "ON TIME" ? "pill-success" : info.otd === "LATE" || info.otd === "OVERDUE" ? "pill-danger" : "pill-warning";
    const accDisplay = info.hasAccLog ? `<strong>${fmtNum(info.ppicAccRolls)}</strong>` : `<span class="text-muted">Pending</span>`;
    const effMargin = resolveMarginPct(jo.customer, jo.product, jo.marginPct);

    return `
      <tr class="${rowCls}">
        <td><strong>${escapeHtml(jo.spk)}</strong></td>
        <td>${escapeHtml(jo.customer)}</td>
        <td>${escapeHtml(jo.product)}</td>
        <td>${jo.micron}µm × ${jo.width}mm × ${fmtNum(jo.length)}m</td>
        <td class="num"><span class="pill pill-burgundy">${fmtNum(effMargin, 1)}%</span></td>
        <td>${escapeHtml(jo.line)}</td>
        <td>${escapeHtml(jo.scheduleDate)}</td>
        <td>${escapeHtml(jo.dueDate)}</td>
        <td class="num"><strong>${fmtNum(jo.qtyRolls)}</strong></td>
        <td class="num">${fmtNum(info.drProdRolls)}</td>
        <td class="num">${accDisplay}</td>
        <td class="num ${info.shortageRolls > 0 ? "text-warning" : "text-success"}"><strong>${fmtNum(info.shortageRolls)}</strong></td>
        <td><span class="pill ${statusCls}">${info.status}</span></td>
        <td><span class="pill ${otdCls}">${info.otd}</span></td>
        <td>
          <div class="action-group">
            <button type="button" class="btn-burgundy-ghost btn-sm" data-edit-jo="${escapeHtml(jo.id)}">Edit</button>
            <button type="button" class="btn-danger-ghost btn-sm" data-del-jo="${escapeHtml(jo.id)}">Del</button>
          </div>
        </td>
      </tr>
    `;
  }).join("");

  body.querySelectorAll("[data-edit-jo]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = state.ppicJobOrders.find((j) => j.id === btn.dataset.editJo);
      if (target) openJobOrderModal(target);
    });
  });

  body.querySelectorAll("[data-del-jo]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.delJo;
      if (!confirm(`Hapus Job Order "${id}" dari Firestore?`)) return;
      await deleteJobOrderFromFirebase(id);
    });
  });
}

function openJobOrderModal(jo = null) {
  syncProductSelectOptions();
  document.getElementById("jobOrderModalTitle").textContent = jo ? `Edit Job Order — ${jo.spk}` : "Add Production Schedule / Job Order";
  document.getElementById("joEditId").value = jo ? jo.id : "";
  document.getElementById("joSpk").value = jo ? jo.spk : "";
  document.getElementById("joSpk").readOnly = !!jo;
  document.getElementById("joCustomer").value = jo ? jo.customer : "";
  document.getElementById("joProduct").value = jo ? jo.product : (getAllKnownProducts()[0] || PRODUCT_CATALOG[0]);
  document.getElementById("joLine").value = jo ? jo.line : "Line 1";
  document.getElementById("joMicron").value = jo ? jo.micron : parseMicronFromProduct(document.getElementById("joProduct").value);
  document.getElementById("joWidth").value = jo ? jo.width : 500;
  document.getElementById("joLength").value = jo ? jo.length : 300;
  document.getElementById("joQtyRolls").value = jo ? jo.qtyRolls : 600;
  document.getElementById("joMarginPct").value = jo
    ? resolveMarginPct(jo.customer, jo.product, jo.marginPct)
    : (state.hpp.defaultMarginPct ?? 15);
  const today = getLocalTodayStr();
  document.getElementById("joScheduleDate").value = jo ? jo.scheduleDate : today;
  document.getElementById("joDueDate").value = jo ? jo.dueDate : today;
  document.getElementById("joNotes").value = jo ? (jo.notes || "") : "";
  document.getElementById("jobOrderModal").classList.add("open");
}

function closeJobOrderModal() {
  document.getElementById("jobOrderModal")?.classList.remove("open");
}

/* ============================================================================
   PPIC DEPT — 2, 3, 5. INVENTORY (RM, BAHAN PEMBANTU, GUDANG TEKNIK)
============================================================================ */
function renderPpicInventoryPage(type) {
  const cfgMap = {
    rm: { bodyId: "ppicRmBody", searchId: "rmSearch", itemsId: "rmKpiItems", qtyId: "rmKpiTotalQty", tonId: "rmKpiTotalTon", lowId: "rmKpiLow", valId: "rmKpiValue", unitSuffix: " kg" },
    aux: { bodyId: "ppicAuxBody", searchId: "auxSearch", itemsId: "auxKpiItems", qtyId: "auxKpiTotalQty", tonId: null, lowId: "auxKpiLow", valId: "auxKpiValue", unitSuffix: "" },
    tech: { bodyId: "ppicTechBody", searchId: "techSearch", itemsId: "techKpiItems", qtyId: "techKpiTotalQty", tonId: null, lowId: "techKpiLow", valId: "techKpiValue", unitSuffix: "" }
  };
  const cfg = cfgMap[type];
  if (!cfg) return;
  const body = document.getElementById(cfg.bodyId);
  if (!body) return;

  const q = (document.getElementById(cfg.searchId)?.value || "").toLowerCase();
  const allItems = (state.ppicInventory || []).filter((it) => it.type === type);
  const totalQty = allItems.reduce((s, it) => s + (Number(it.qty) || 0), 0);
  const lowCount = allItems.filter((it) => it.minStock > 0 && it.qty <= it.minStock).length;
  const totalVal = allItems.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.price) || 0), 0);

  document.getElementById(cfg.itemsId).textContent = fmtNum(allItems.length);
  document.getElementById(cfg.qtyId).textContent = `${fmtNum(totalQty, 0)}${cfg.unitSuffix}`;
  if (cfg.tonId) document.getElementById(cfg.tonId).textContent = `${fmtNum(totalQty / 1000, 2)} Ton`;
  document.getElementById(cfg.lowId).textContent = fmtNum(lowCount);
  document.getElementById(cfg.valId).textContent = fmtRp(totalVal);

  const visible = allItems.filter((it) =>
    !q ||
    it.code.toLowerCase().includes(q) ||
    it.name.toLowerCase().includes(q) ||
    it.category.toLowerCase().includes(q) ||
    it.supplier.toLowerCase().includes(q)
  );

  if (!visible.length) {
    body.innerHTML = `<tr><td colspan="12" class="table-empty">No stock items found. Use "+ Add" or "Upload Excel".</td></tr>`;
    return;
  }

  body.innerHTML = visible.map((it) => {
    const isLow = it.minStock > 0 && it.qty <= it.minStock;
    const val = (Number(it.qty) || 0) * (Number(it.price) || 0);
    const updStr = it.updatedAt ? new Date(it.updatedAt).toLocaleDateString("id-ID") : "—";
    return `
      <tr class="${isLow ? "row-low-stock" : ""}">
        <td><strong>${escapeHtml(it.code)}</strong></td>
        <td><strong>${escapeHtml(it.name)}</strong></td>
        <td>${escapeHtml(it.category)}</td>
        <td>${escapeHtml(it.supplier)}</td>
        <td class="num"><strong>${fmtNum(it.qty, it.unit.toLowerCase() === "kg" ? 1 : 0)}</strong></td>
        <td>${escapeHtml(it.unit)}</td>
        <td class="num">${fmtNum(it.minStock)}</td>
        <td class="num">${fmtRp(it.price)}</td>
        <td class="num">${fmtRp(val)}</td>
        <td><span class="pill ${isLow ? "pill-warning" : "pill-success"}">${isLow ? "LOW STOCK" : "OK"}</span></td>
        <td>${updStr}</td>
        <td>
          <div class="action-group">
            <button type="button" class="btn-burgundy-ghost btn-sm" data-edit-inv="${escapeHtml(it.id)}">Edit</button>
            <button type="button" class="btn-danger-ghost btn-sm" data-del-inv="${escapeHtml(it.id)}">Del</button>
          </div>
        </td>
      </tr>
    `;
  }).join("");

  bindInvRowActions(body);
}

/* ============================================================================
   PPIC DEPT — 4. FINISH GOOD STOCK + MANUAL ACC HANDOVER
============================================================================ */
function renderPpicFgPage() {
  const accBody = document.getElementById("ppicFgAccBody");
  const fgBody = document.getElementById("ppicFgBody");
  if (!accBody || !fgBody) return;

  const drRows = (state.dailyReports || []).map((raw, idx) => ({ raw, r: normalizeDailyReport(raw), idx }));
  const pendingCount = drRows.filter((x) => x.r.ppicAccStatus !== "ACC").length;
  const totalVariance = drRows.reduce((s, x) => {
    if (x.r.ppicAccStatus === "ACC") return s + Math.max(0, x.r.qty - (Number(x.r.ppicAccQty) || 0));
    return s;
  }, 0);

  const sortedDr = [...drRows].sort((a, b) => {
    const pa = a.r.ppicAccStatus === "ACC" ? 1 : 0;
    const pb = b.r.ppicAccStatus === "ACC" ? 1 : 0;
    if (pa !== pb) return pa - pb;
    return (b.r.date || "").localeCompare(a.r.date || "") || (b.r.shift || 0) - (a.r.shift || 0);
  });

  if (!sortedDr.length) {
    accBody.innerHTML = `<tr><td colspan="9" class="table-empty">No Daily Report production logs awaiting ACC.</td></tr>`;
  } else {
    accBody.innerHTML = sortedDr.map(({ raw, r, idx }) => {
      const nettKg = Math.max(0, (r.gross - r.core) * r.qty);
      const isAcc = r.ppicAccStatus === "ACC";
      const valQty = isAcc ? (Number(r.ppicAccQty) || 0) : r.qty;
      const variance = isAcc ? (valQty - r.qty) : 0;
      const docKey = raw._id || `__idx_${idx}`;
      return `
        <tr class="${isAcc ? "row-completed" : ""}">
          <td>${escapeHtml(r.date)} <span class="text-muted">(S${r.shift})</span></td>
          <td><strong>${escapeHtml(r.spk)}</strong></td>
          <td>${escapeHtml(r.product)}</td>
          <td class="num"><strong>${fmtNum(r.qty)}</strong></td>
          <td class="num">${fmtNum(nettKg, 1)}</td>
          <td class="num">
            <input type="number" class="input-table acc-input" id="accQty_${escapeHtml(docKey)}" value="${valQty}" min="0" step="1" />
          </td>
          <td class="num ${variance < 0 ? "text-danger" : variance > 0 ? "text-info" : "text-muted"}">
            ${isAcc ? `<strong>${variance > 0 ? "+" : ""}${fmtNum(variance)}</strong>` : "—"}
          </td>
          <td><span class="pill ${isAcc ? "pill-success" : "pill-warning"}">${isAcc ? "ACC" : "PENDING"}</span></td>
          <td>
            <button type="button" class="${isAcc ? "btn-ghost" : "btn-success"} btn-sm" data-acc-key="${escapeHtml(docKey)}" data-acc-idx="${idx}">
              ${isAcc ? "Update ACC" : "✓ ACC"}
            </button>
          </td>
        </tr>
      `;
    }).join("");

    accBody.querySelectorAll("[data-acc-key]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const key = btn.dataset.accKey;
        const idx = parseInt(btn.dataset.accIdx, 10);
        const origRaw = state.dailyReports[idx];
        if (!origRaw) return;
        const inputEl = document.getElementById(`accQty_${key}`);
        const accQty = Math.max(0, parseInt(inputEl?.value, 10) || 0);
        const drNorm = normalizeDailyReport(origRaw);
        btn.disabled = true;
        await updateDailyReportAccInFirebase(origRaw._id || null, accQty, drNorm);
        btn.disabled = false;
      });
    });
  }

  const q = (document.getElementById("fgSearch")?.value || "").toLowerCase();
  const fgItems = (state.ppicInventory || []).filter((it) => it.type === "fg");
  const totalFgRolls = fgItems.reduce((s, it) => s + (Number(it.qty) || 0), 0);
  const totalFgNettKg = fgItems.reduce((s, it) => s + (Number(it.price) || 0), 0);

  document.getElementById("fgKpiRolls").textContent = `${fmtNum(totalFgRolls)} Rolls`;
  document.getElementById("fgKpiTon").textContent = `${fmtNum(totalFgNettKg / 1000, 2)} Ton`;
  document.getElementById("fgKpiPending").textContent = `${fmtNum(pendingCount)} Logs`;
  document.getElementById("fgKpiVariance").textContent = `${fmtNum(totalVariance)} Rolls`;
  document.getElementById("fgKpiItems").textContent = fmtNum(fgItems.length);

  const visibleFg = fgItems.filter((it) =>
    !q ||
    it.code.toLowerCase().includes(q) ||
    it.name.toLowerCase().includes(q) ||
    it.category.toLowerCase().includes(q) ||
    it.supplier.toLowerCase().includes(q)
  );

  if (!visibleFg.length) {
    fgBody.innerHTML = `<tr><td colspan="11" class="table-empty">No Finish Good inventory records yet.</td></tr>`;
    return;
  }

  fgBody.innerHTML = visibleFg.map((it) => {
    const isLow = it.minStock > 0 && it.qty <= it.minStock;
    const updStr = it.updatedAt ? new Date(it.updatedAt).toLocaleDateString("id-ID") : "—";
    return `
      <tr class="${isLow ? "row-low-stock" : ""}">
        <td><strong>${escapeHtml(it.code)}</strong></td>
        <td><strong>${escapeHtml(it.name)}</strong></td>
        <td>${escapeHtml(it.category)}</td>
        <td>${escapeHtml(it.supplier)}</td>
        <td class="num"><strong>${fmtNum(it.qty)}</strong></td>
        <td>${escapeHtml(it.unit)}</td>
        <td class="num">${fmtNum(it.price, 1)}</td>
        <td class="num">${fmtNum(it.minStock)}</td>
        <td><span class="pill ${isLow ? "pill-warning" : "pill-success"}">${isLow ? "LOW STOCK" : "READY"}</span></td>
        <td>${updStr}</td>
        <td>
          <div class="action-group">
            <button type="button" class="btn-burgundy-ghost btn-sm" data-edit-inv="${escapeHtml(it.id)}">Edit</button>
            <button type="button" class="btn-danger-ghost btn-sm" data-del-inv="${escapeHtml(it.id)}">Del</button>
          </div>
        </td>
      </tr>
    `;
  }).join("");

  bindInvRowActions(fgBody);
}

function bindInvRowActions(container) {
  container.querySelectorAll("[data-edit-inv]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = state.ppicInventory.find((it) => it.id === btn.dataset.editInv);
      if (target) openInvItemModal(target.type, target);
    });
  });

  container.querySelectorAll("[data-del-inv]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.delInv;
      if (!confirm("Hapus item stok ini dari Firestore?")) return;
      await deleteInvItemFromFirebase(id);
    });
  });
}

function openInvItemModal(type, item = null) {
  const titleMap = {
    rm: item ? "Edit Raw Material Stock" : "Add Raw Material Stock",
    aux: item ? "Edit Bahan Pembantu" : "Add Bahan Pembantu",
    fg: item ? "Edit Finish Good Stock" : "Add Finish Good Stock",
    tech: item ? "Edit Sparepart / Gudang Teknik" : "Add Sparepart / Gudang Teknik"
  };
  const labelMap = {
    rm: ["Category / Grade", "Supplier", "Unit Price (Rp)"],
    aux: ["Category (Core/Additive/Carton)", "Supplier", "Unit Price (Rp)"],
    fg: ["Specs (µm / Grade)", "Location / Rack", "Total Nett Weight (kg)"],
    tech: ["Category (Sparepart/Wearpart)", "Machine / Rack", "Unit Price (Rp)"]
  };
  const defaultUnits = { rm: "kg", aux: "pcs", fg: "Rolls", tech: "pcs" };

  document.getElementById("invItemModalTitle").textContent = titleMap[type] || "Inventory Item";
  document.getElementById("invModalType").value = type;
  document.getElementById("invEditId").value = item ? item.id : "";
  document.getElementById("invCatLabel").textContent = labelMap[type][0];
  document.getElementById("invSupLabel").textContent = labelMap[type][1];
  document.getElementById("invPriceLabel").textContent = labelMap[type][2];

  document.getElementById("invCode").value = item ? item.code : "";
  document.getElementById("invName").value = item ? item.name : "";
  document.getElementById("invCategory").value = item ? item.category : "";
  document.getElementById("invSupplier").value = item ? item.supplier : "";
  document.getElementById("invQty").value = item ? item.qty : 0;
  document.getElementById("invUnit").value = item ? item.unit : defaultUnits[type];
  document.getElementById("invMinStock").value = item ? item.minStock : 0;
  document.getElementById("invPrice").value = item ? item.price : 0;
  document.getElementById("invItemModal").classList.add("open");
}

function closeInvItemModal() {
  document.getElementById("invItemModal")?.classList.remove("open");
}

/* ============================================================================
   EXCEL TEMPLATE DOWNLOAD & UPLOAD (SHEETJS — PPIC PLANNING & INVENTORY)
============================================================================ */
function normalizeHeaderKey(k) {
  return String(k || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function pickRowField(normRow, aliases, fallback = "") {
  for (const a of aliases) {
    if (normRow[a] !== undefined && normRow[a] !== null && String(normRow[a]).trim() !== "") {
      return normRow[a];
    }
  }
  return fallback;
}

function parseExcelDateValue(raw) {
  if (!raw && raw !== 0) return getLocalTodayStr();
  if (typeof raw === "number" && raw > 25000 && raw < 80000) {
    const dt = new Date(Math.round((raw - 25569) * 86400 * 1000));
    return getLocalTodayStr(dt);
  }
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${dmy[3]}-${pad(dmy[2])}-${pad(dmy[1])}`;
  }
  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? getLocalTodayStr() : getLocalTodayStr(parsed);
}

function downloadPpicPlanTemplate() {
  if (typeof XLSX === "undefined") {
    showToast("warning", "SheetJS Missing", "Library Excel (.xlsx) belum termuat.");
    return;
  }
  const rows = [
    { SPK: "SPK-1225-01", Customer: "CVT - PT. Sun Paper Source", Product: "Hand Roll Stretch Film (17µm)", Line: "Line 1", Micron: 17, Width_mm: 500, Length_m: 300, Order_Rolls: 600, Margin_Pct: 17, Schedule_Date: "2026-12-25", Due_Date: "2026-12-27", Notes: "Sample schedule" }
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Planning_Production");
  XLSX.writeFile(wb, "Template_PPIC_Planning_Production.xlsx");
}

function downloadInvTemplate(type) {
  if (typeof XLSX === "undefined") {
    showToast("warning", "SheetJS Missing", "Library Excel (.xlsx) belum termuat.");
    return;
  }
  const samples = {
    rm: [{ Code: "RM-C4-02", Name: "LLDPE C4 Import", Category: "Base Resin", Supplier: "PT Supplier Resin", Qty: 5000, Unit: "kg", Min_Stock: 2000, Price_Rp: 17600 }],
    aux: [{ Code: "AUX-CR-02", Name: "Paper Core 3 inch Heavy", Category: "Paper Core", Supplier: "PT Core Indo", Qty: 3000, Unit: "pcs", Min_Stock: 1000, Price_Rp: 5500 }],
    fg: [{ Code: "SPK-1225-01", Name: "Hand Roll Stretch Film (17µm)", Category: "17µm / 500mm", Supplier: "Rack A-03", Qty: 250, Unit: "Rolls", Min_Stock: 100, Nett_kg: 500 }],
    tech: [{ Code: "SP-BRG-6205", Name: "Bearing SKF 6205-2RS", Category: "Sparepart", Supplier: "Rack T-02", Qty: 10, Unit: "pcs", Min_Stock: 4, Price_Rp: 75000 }]
  };
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(samples[type] || samples.rm), `Stock_${type.toUpperCase()}`);
  XLSX.writeFile(wb, `Template_PPIC_${type.toUpperCase()}_Stock.xlsx`);
}

function readExcelFileToJson(file, onRows) {
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = new Uint8Array(e.target.result);
      const wb = XLSX.read(data, { type: "array" });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(firstSheet, { defval: "" });
      if (!rows.length) {
        showToast("warning", "File Kosong", "Tidak ada baris data yang ditemukan pada file Excel.");
        return;
      }
      onRows(rows);
    } catch (err) {
      console.error(err);
      showToast("error", "Gagal Membaca Excel", err.message || "Format file tidak valid.");
    }
  };
  reader.readAsArrayBuffer(file);
}

function handlePpicPlanExcelUpload(file) {
  if (typeof XLSX === "undefined") {
    showToast("warning", "SheetJS Missing", "Library Excel (.xlsx) belum termuat.");
    return;
  }
  readExcelFileToJson(file, async (rows) => {
    const parsed = rows.map((row) => {
      const nr = {};
      Object.keys(row).forEach((k) => { nr[normalizeHeaderKey(k)] = row[k]; });
      const spk = String(pickRowField(nr, ["spk", "spkn", "spkno", "joborder", "jo", "nojoborder", "kode"], "")).trim();
      if (!spk) return null;
      const customer = String(pickRowField(nr, ["customer", "pelanggan", "buyer", "client"], "-")).trim();
      const product = String(pickRowField(nr, ["product", "produk", "producttype", "namaproduk", "tipe"], PRODUCT_CATALOG[0])).trim();
      const rawMargin = pickRowField(nr, ["marginpct", "margin", "targetmargin"], "");
      return {
        spk,
        customer,
        product,
        line: String(pickRowField(nr, ["line", "mesin", "machine"], "Line 1")).trim(),
        micron: Number(pickRowField(nr, ["micron", "mikron", "um", "thickness", "tebal"], parseMicronFromProduct(product))) || 17,
        width: Number(pickRowField(nr, ["widthmm", "width", "lebar", "lebarroll"], 500)) || 500,
        length: Number(pickRowField(nr, ["lengthm", "length", "panjang"], 300)) || 300,
        qtyRolls: Number(pickRowField(nr, ["orderrolls", "qtyrolls", "qty", "jumlah", "order", "target"], 0)) || 0,
        marginPct: rawMargin !== "" ? Number(rawMargin) : resolveMarginPct(customer, product),
        scheduleDate: parseExcelDateValue(pickRowField(nr, ["scheduledate", "schedule", "tglmulai", "tanggaljadwal", "start"], getLocalTodayStr())),
        dueDate: parseExcelDateValue(pickRowField(nr, ["duedate", "maxfinish", "deadline", "tglselesai", "finish", "maxselesai"], getLocalTodayStr())),
        notes: String(pickRowField(nr, ["notes", "keterangan", "catatan", "remarks"], "")).trim(),
        updatedAt: Date.now()
      };
    }).filter(Boolean);

    if (!parsed.length) {
      showToast("warning", "Format Tidak Sesuai", "Pastikan kolom SPK / Job Order tersedia.");
      return;
    }
    await batchSaveJobOrdersToFirebase(parsed);
  });
}

function handleInvExcelUpload(file, type) {
  if (typeof XLSX === "undefined") {
    showToast("warning", "SheetJS Missing", "Library Excel (.xlsx) belum termuat.");
    return;
  }
  readExcelFileToJson(file, async (rows) => {
    const parsed = rows.map((row) => {
      const nr = {};
      Object.keys(row).forEach((k) => { nr[normalizeHeaderKey(k)] = row[k]; });
      const code = String(pickRowField(nr, ["code", "itemcode", "partcode", "kode", "kodebarang", "spk", "sku"], "")).trim();
      const name = String(pickRowField(nr, ["name", "itemname", "partname", "nama", "namabarang", "product", "material"], code)).trim();
      if (!code && !name) return null;
      const defaultUnit = type === "rm" ? "kg" : type === "fg" ? "Rolls" : "pcs";
      return {
        type,
        code: code || name.replace(/\s+/g, "-").slice(0, 14).toUpperCase(),
        name: name || code,
        category: String(pickRowField(nr, ["category", "grade", "kategori", "specs", "spek", "jenis"], "-")).trim(),
        supplier: String(pickRowField(nr, ["supplier", "vendor", "location", "lokasi", "rack", "rak", "machine", "mesin"], "-")).trim(),
        qty: Number(pickRowField(nr, ["qty", "stock", "stockqty", "stok", "jumlah", "rolls"], 0)) || 0,
        unit: String(pickRowField(nr, ["unit", "satuan", "uom"], defaultUnit)).trim(),
        minStock: Number(pickRowField(nr, ["minstock", "min", "safetystock", "stokmin", "minimum"], 0)) || 0,
        price: Number(pickRowField(nr, ["pricerp", "price", "unitprice", "harga", "nettkg", "beratkg", "nett"], 0)) || 0,
        updatedAt: Date.now()
      };
    }).filter(Boolean);

    if (!parsed.length) {
      showToast("warning", "Format Tidak Sesuai", "Pastikan kolom Code / Name & Qty tersedia.");
      return;
    }
    await batchSaveInvItemsToFirebase(parsed, type);
  });
}

/* ============================================================================
   MASTER REFRESH
============================================================================ */
function refreshAllCalculatedViews() {
  ensureValidActiveRecipes();
  syncProductSelectOptions();
  applyLanguage();
  renderSidebarTonnage();
  renderHomeMetrics();
  renderDashboard();
  renderFormulationSimulationPage();
  renderCostReportPage();
  renderCustomerMarginPage();
  renderHppPage();
  renderDatabaseQc();
  renderDailyReport();
  renderKapasitasPage();
  renderPpicPlanningPage();
  renderPpicInventoryPage("rm");
  renderPpicInventoryPage("aux");
  renderPpicFgPage();
  renderPpicInventoryPage("tech");
  updateLockIcons();
}

/* ============================================================================
   EVENT LISTENERS
============================================================================ */
function setupEvents() {
  // Collapsible Sidebar Main Menus
  document.querySelectorAll(".nav-group-toggle").forEach((btn) => {
    btn.addEventListener("click", () => {
      const group = btn.closest(".nav-group");
      if (!group) return;
      const isCollapsed = group.classList.toggle("collapsed");
      btn.setAttribute("aria-expanded", String(!isCollapsed));
    });
  });

  document.querySelectorAll(".nav-item").forEach((btn) => btn.addEventListener("click", () => navigateToPage(btn.dataset.page)));
  document.querySelectorAll("[data-jump]").forEach((btn) => btn.addEventListener("click", () => navigateToPage(btn.dataset.jump)));

  document.getElementById("btnHomeUnlockDashboard")?.addEventListener("click", () => navigateToPage("page-dashboard"));
  document.getElementById("btnHomeOpenSimulasi")?.addEventListener("click", () => navigateToPage("page-simulasi"));

  // Password Modal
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

  // Rename Catalog Modal
  document.getElementById("closeRenameCatalogModal")?.addEventListener("click", closeRenameCatalogModal);
  document.getElementById("cancelRenameCatalogModal")?.addEventListener("click", closeRenameCatalogModal);
  document.getElementById("renameCatalogForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!pendingRenameCatalogId) return;
    const btn = document.getElementById("confirmRenameCatalogBtn");
    const newName = document.getElementById("renameCatalogInput").value;
    const orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = state.lang === "id" ? "Menyimpan..." : "Saving...";
    const ok = await renameCatalogEntryInFirebase(pendingRenameCatalogId, newName);
    btn.disabled = false;
    btn.textContent = orig;
    if (ok) closeRenameCatalogModal();
  });

  // Delete Catalog Modal
  document.getElementById("closeDeleteCatalogModal")?.addEventListener("click", closeDeleteCatalogModal);
  document.getElementById("cancelDeleteCatalogModal")?.addEventListener("click", closeDeleteCatalogModal);
  document.getElementById("confirmDeleteCatalogBtn")?.addEventListener("click", async () => {
    if (!pendingDeleteCatalogId) return;
    const btn = document.getElementById("confirmDeleteCatalogBtn");
    const orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = state.lang === "id" ? "Menghapus..." : "Deleting...";
    await deleteCatalogEntryFromFirebase(pendingDeleteCatalogId);
    btn.disabled = false;
    btn.textContent = orig;
    closeDeleteCatalogModal();
  });

  // Delete Daily Report Modal
  document.getElementById("closeDeleteReportModal")?.addEventListener("click", closeDeleteReportModal);
  document.getElementById("cancelDeleteReportModal")?.addEventListener("click", closeDeleteReportModal);
  document.getElementById("confirmDeleteReportBtn")?.addEventListener("click", async () => {
    if (!pendingDeleteReport) return;
    const btn = document.getElementById("confirmDeleteReportBtn");
    const orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = state.lang === "id" ? "Menghapus..." : "Deleting...";
    await deleteDailyReportFromFirebase(pendingDeleteReport.docId, pendingDeleteReport.idx, pendingDeleteReport.label);
    btn.disabled = false;
    btn.textContent = orig;
    closeDeleteReportModal();
  });

  // Mobile Sidebar
  document.getElementById("openSidebar").addEventListener("click", () => document.getElementById("sidebar").classList.add("open"));
  document.getElementById("closeSidebar").addEventListener("click", () => document.getElementById("sidebar").classList.remove("open"));

  // Global Language & Layer Switchers
  document.getElementById("globalLangSwitch").addEventListener("change", (e) => {
    state.lang = e.target.value;
    refreshAllCalculatedViews();
    scheduleSaveConfigToFirebase(state.lang === "id" ? "Pengaturan Bahasa" : "Language Setting");
  });

  const setActiveLayer = (newLayer) => {
    state.activeLayerKey = newLayer;
    syncStaticInputsFromState();
    refreshAllCalculatedViews();
    scheduleSaveConfigToFirebase(state.lang === "id" ? "Layer Aktif Global" : "Active Global Layer");
  };
  document.getElementById("globalLayerSwitch").addEventListener("change", (e) => setActiveLayer(e.target.value));
  document.getElementById("simLayerToggle3L")?.addEventListener("click", () => setActiveLayer("3L"));
  document.getElementById("simLayerToggle5L")?.addEventListener("click", () => setActiveLayer("5L"));

  // Dashboard Filters
  ["dashDateFrom", "dashDateTo", "dashLineFilter"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", () => {
      if (id === "dashDateFrom" || id === "dashDateTo") userTouchedDashDateFilter = true;
      renderHomeMetrics();
      renderDashboard();
    });
  });

  // Cost Report Global Filters, Per-Table Filters & Export
  ["crPeriodMode", "crDateFrom", "crDateTo", "crLineFilter", "crJobFilter"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", () => {
      if (id === "crDateFrom" || id === "crDateTo") userTouchedCrDateFilter = true;
      renderCostReportPage();
    });
  });
  ["crPeriodSearch", "crJobSearch", "crFohSearch"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", renderCostReportPage);
  });
  ["crPeriodSort", "crJobCustomerFilter", "crJobProductFilter", "crJobStatusFilter", "crFohSort"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", renderCostReportPage);
  });
  document.getElementById("btnExportCostReport")?.addEventListener("click", exportCostReportExcel);

  // Customer Margin Master Events
  document.getElementById("cmSearch")?.addEventListener("input", renderCustomerMarginPage);
  document.getElementById("btnOpenAddCustomerMargin")?.addEventListener("click", () => openCustomerMarginModal(null));
  document.getElementById("closeCustomerMarginModal")?.addEventListener("click", closeCustomerMarginModal);
  document.getElementById("cancelCustomerMarginModal")?.addEventListener("click", closeCustomerMarginModal);
  document.getElementById("btnDlTplCm")?.addEventListener("click", downloadCustomerMarginTemplate);
  document.getElementById("btnUploadCm")?.addEventListener("click", () => document.getElementById("uploadCmExcel")?.click());
  document.getElementById("uploadCmExcel")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) handleCustomerMarginExcelUpload(file);
    e.target.value = "";
  });

  document.getElementById("cmDefaultMargin")?.addEventListener("change", (e) => {
    state.hpp.defaultMarginPct = Math.min(80, Math.max(0, parseFloat(e.target.value) || 0));
    renderCostReportPage();
    renderPpicPlanningPage();
    renderDashboard();
    scheduleSaveConfigToFirebase("Default Customer Margin");
  });

  document.getElementById("cmNettDeduction")?.addEventListener("change", (e) => {
    state.hpp.nettDeductionPct = Math.min(50, Math.max(0, parseFloat(e.target.value) || 0));
    renderCostReportPage();
    scheduleSaveConfigToFirebase("Nett Profit Deduction (%)");
  });

  document.getElementById("customerMarginForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const customer = document.getElementById("cmCustomerInput").value.trim();
    if (!customer) return;
    const oldId = document.getElementById("cmEditId").value || null;
    const btn = document.getElementById("saveCustomerMarginBtn");
    btn.disabled = true;
    await saveCustomerMarginToFirebase({
      customer,
      product: document.getElementById("cmProductSelect").value || "ALL",
      marginPct: parseFloat(document.getElementById("cmMarginInput").value) || 0,
      notes: document.getElementById("cmNotesInput").value.trim(),
      updatedAt: Date.now()
    }, oldId);
    btn.disabled = false;
    closeCustomerMarginModal();
  });

  // Simulation Line & QC Target Inputs
  ["simLine", "qcTargetElong", "qcTargetTensile", "qcTargetDart", "qcTargetPuncture", "qcTargetCling"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", updateSimCommercialOutputs);
    el.addEventListener("change", updateSimCommercialOutputs);
  });

  // Production Cost Reference FOH Tabs & Parameters
  document.querySelectorAll("#hppFohTabs .pill-tab").forEach((tab) => {
    tab.addEventListener("click", () => switchFohTab(tab.dataset.fohTab));
  });

  const bindHppParam = (id, setter, label) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", () => {
      setter(el.value);
      updateHppLiveNumbers(false);
    });
    el.addEventListener("change", () => {
      setter(el.value);
      renderHppPage();
      renderCostReportPage();
      scheduleSaveConfigToFirebase(label);
    });
  };

  bindHppParam("hppHoursMonth", (v) => { state.hpp.hoursMonth = parseFloat(v) || 572; }, "Hours/Month (FOH)");
  bindHppParam("hppPlnRate", (v) => { state.hpp.plnRate = parseFloat(v) || 1160; }, "PLN Rate (FOH)");
  bindHppParam("hppPowerVoltage", (v) => { state.hpp.voltage = parseFloat(v) || 380; }, "Voltage 3Φ (Power)");
  bindHppParam("hppPowerPf", (v) => { state.hpp.powerFactor = Math.min(1, Math.max(0.5, parseFloat(v) || 0.85)); }, "Power Factor (Power)");
  bindHppParam("rateOs", (v) => { state.hpp.laborRates.os = parseFloat(v) || 94500; }, "OS Rate (Per Person)");
  bindHppParam("rateHl1", (v) => { state.hpp.laborRates.hl1 = parseFloat(v) || 109500; }, "HL1 Rate (Per Person)");
  bindHppParam("rateHl2", (v) => { state.hpp.laborRates.hl2 = parseFloat(v) || 131250; }, "HL2 Rate (Per Person)");

  document.getElementById("hppLaborBasis")?.addEventListener("change", (e) => {
    state.hpp.laborBasis = e.target.value;
    renderHppPage();
    renderCostReportPage();
    scheduleSaveConfigToFirebase("Manpower Rate Unit");
  });

  document.getElementById("hppIncludePackaging")?.addEventListener("change", (e) => {
    state.hpp.includePackaging = e.target.checked;
    renderHppPage();
    renderCostReportPage();
    scheduleSaveConfigToFirebase("Include Packaging Toggle");
  });

  document.getElementById("btnAddMicronPower")?.addEventListener("click", () => {
    const m = Math.round(parseFloat(document.getElementById("newPowerMicron").value) || 0);
    const s = Math.round(parseFloat(document.getElementById("newPowerSpeed").value) || 0);
    const a = parseFloat(document.getElementById("newPowerAmpere").value) || 0;
    if (m < 8 || s < 10 || s > MAX_LINE_SPEED_MPM || a < 10) {
      showToast(
        "warning",
        state.lang === "id" ? "Input Tidak Valid" : "Invalid Input",
        state.lang === "id"
          ? "Masukkan Mikron (≥8), Speed (10–150 m/min), dan Ampere (≥10)."
          : "Enter valid Micron (≥8), Speed (10–150 m/min), and Ampere (≥10)."
      );
      return;
    }
    const msKey = makeMicronSpeedKey(m, s);
    state.hpp.micronSpeedAmperes[msKey] = a;
    if (s === MAX_LINE_SPEED_MPM) state.hpp.micronAmperes[String(m)] = a;
    document.getElementById("newPowerMicron").value = "";
    document.getElementById("newPowerSpeed").value = "";
    document.getElementById("newPowerAmpere").value = "";
    renderHppPage();
    scheduleSaveConfigToFirebase(`Micron ${m}µm @ ${s} mpm Ampere`);
  });

  // Formula Catalog Search & Filter
  document.getElementById("dbLayerFilter")?.addEventListener("change", renderDatabaseQc);
  document.getElementById("dbSearch")?.addEventListener("input", renderDatabaseQc);

  // Daily Report Search, Filters & Tabs
  document.getElementById("drSearch")?.addEventListener("input", renderDailyReport);
  document.getElementById("drShiftFilter")?.addEventListener("change", renderDailyReport);
  document.querySelectorAll("#drColumnTabs .pill-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll("#drColumnTabs .pill-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      state.drColumnGroup = tab.dataset.group;
      renderDailyReport();
    });
  });

  // Daily Report Modal (Add & Modify)
  const modal = document.getElementById("reportModal");
  const syncReportAmpereDefault = () => {
    const m = parseFloat(document.getElementById("mrThickness")?.value) || 17;
    const s = parseFloat(document.getElementById("mrSpeed")?.value) || MAX_LINE_SPEED_MPM;
    const ampEl = document.getElementById("mrAmpere");
    if (ampEl) ampEl.value = getAmpereForMicronSpeed(m, s);
  };
  const syncReportProductDefaults = () => {
    const prod = document.getElementById("mrProduct")?.value || "";
    const m = parseMicronFromProduct(prod);
    const thEl = document.getElementById("mrThickness");
    if (thEl) thEl.value = m;
    syncReportAmpereDefault();
  };
  document.getElementById("mrProduct")?.addEventListener("change", syncReportProductDefaults);
  document.getElementById("mrThickness")?.addEventListener("change", syncReportAmpereDefault);
  document.getElementById("mrSpeed")?.addEventListener("change", syncReportAmpereDefault);

  document.getElementById("mrJobOrder")?.addEventListener("change", (e) => {
    const spkVal = e.target.value;
    if (!spkVal) return;
    const jo = state.ppicJobOrders.find((j) => j.spk === spkVal);
    if (!jo) return;
    document.getElementById("mrSpk").value = jo.spk;
    document.getElementById("mrLine").value = jo.line;
    const prodSel = document.getElementById("mrProduct");
    if (prodSel && Array.from(prodSel.options).some((o) => o.value === jo.product)) {
      prodSel.value = jo.product;
    }
    document.getElementById("mrThickness").value = jo.micron || parseMicronFromProduct(jo.product);
    const info = computeJobOrderStatus(jo);
    if (info.shortageRolls > 0 && !document.getElementById("mrEditIdx").value) {
      document.getElementById("mrQty").value = info.shortageRolls;
    }
    syncReportAmpereDefault();
  });

  document.getElementById("btnOpenAddReport")?.addEventListener("click", () => openDailyReportModal(null));
  document.getElementById("closeReportModal")?.addEventListener("click", () => modal.classList.remove("open"));
  document.getElementById("cancelReportModal")?.addEventListener("click", () => modal.classList.remove("open"));

  document.getElementById("addReportForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = document.getElementById("saveReportBtn");
    const origBtnText = submitBtn ? submitBtn.textContent : "";
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = state.lang === "id" ? "Menyimpan..." : "Saving...";
    }

    const editId = document.getElementById("mrEditId").value || null;
    const editIdxStr = document.getElementById("mrEditIdx").value;
    const isEdit = editIdxStr !== "";
    const editIdx = isEdit ? parseInt(editIdxStr, 10) : -1;

    const payloadReport = normalizeDailyReport({
      date: document.getElementById("mrDate").value,
      line: document.getElementById("mrLine").value,
      shift: parseInt(document.getElementById("mrShift").value, 10),
      coord: document.getElementById("mrCoord").value,
      op: document.getElementById("mrOp").value,
      helper: document.getElementById("mrHelper").value,
      spk: document.getElementById("mrSpk").value,
      product: document.getElementById("mrProduct").value,
      thickness: parseFloat(document.getElementById("mrThickness").value) || 17,
      speed: Math.min(MAX_LINE_SPEED_MPM, parseFloat(document.getElementById("mrSpeed").value) || MAX_LINE_SPEED_MPM),
      ampere: parseFloat(document.getElementById("mrAmpere").value) || 250,
      directOps: parseInt(document.getElementById("mrDirectOps")?.value, 10),
      indirectOps: parseInt(document.getElementById("mrIndirectOps")?.value, 10),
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

    const saved = isEdit
      ? await updateDailyReportInFirebase(editId, editIdx, payloadReport)
      : await saveDailyReportToFirebase(payloadReport);

    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = origBtnText;
    }
    if (!saved) return;

    if (!isEdit && !db) state.dailyReports.push(payloadReport);
    modal.classList.remove("open");
    const toEl = document.getElementById("dashDateTo");
    if (toEl && (!toEl.value || payloadReport.date > toEl.value)) toEl.value = payloadReport.date;
    const crToEl = document.getElementById("crDateTo");
    if (crToEl && (!crToEl.value || payloadReport.date > crToEl.value)) crToEl.value = payloadReport.date;
    refreshAllCalculatedViews();
  });

  // PPIC Planning Production Events
  document.getElementById("ppicPlanStatusFilter")?.addEventListener("change", renderPpicPlanningPage);
  document.getElementById("btnOpenAddJobOrder")?.addEventListener("click", () => openJobOrderModal(null));
  document.getElementById("closeJobOrderModal")?.addEventListener("click", closeJobOrderModal);
  document.getElementById("cancelJobOrderModal")?.addEventListener("click", closeJobOrderModal);

  const syncJoMarginAuto = () => {
    const cust = document.getElementById("joCustomer")?.value || "";
    const prod = document.getElementById("joProduct")?.value || "";
    const marginEl = document.getElementById("joMarginPct");
    if (marginEl) marginEl.value = resolveMarginPct(cust, prod);
  };
  document.getElementById("joCustomer")?.addEventListener("change", syncJoMarginAuto);
  document.getElementById("joProduct")?.addEventListener("change", (e) => {
    document.getElementById("joMicron").value = parseMicronFromProduct(e.target.value);
    syncJoMarginAuto();
  });

  document.getElementById("btnDlTplPpicPlan")?.addEventListener("click", downloadPpicPlanTemplate);
  document.getElementById("btnUploadPpicPlan")?.addEventListener("click", () => document.getElementById("uploadPpicPlanExcel")?.click());
  document.getElementById("uploadPpicPlanExcel")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) handlePpicPlanExcelUpload(file);
    e.target.value = "";
  });

  document.getElementById("jobOrderForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const spk = document.getElementById("joSpk").value.trim();
    if (!spk) return;
    const btn = document.getElementById("saveJobOrderBtn");
    btn.disabled = true;
    await saveJobOrderToFirebase({
      id: document.getElementById("joEditId").value || spk,
      spk,
      customer: document.getElementById("joCustomer").value.trim(),
      product: document.getElementById("joProduct").value,
      line: document.getElementById("joLine").value,
      micron: parseFloat(document.getElementById("joMicron").value) || 17,
      width: parseFloat(document.getElementById("joWidth").value) || 500,
      length: parseFloat(document.getElementById("joLength").value) || 300,
      qtyRolls: parseInt(document.getElementById("joQtyRolls").value, 10) || 0,
      marginPct: parseFloat(document.getElementById("joMarginPct").value),
      scheduleDate: document.getElementById("joScheduleDate").value,
      dueDate: document.getElementById("joDueDate").value,
      notes: document.getElementById("joNotes").value.trim(),
      updatedAt: Date.now()
    });
    btn.disabled = false;
    closeJobOrderModal();
  });

  // PPIC Inventory Shared Controls (RM, Bahan Pembantu, FG, Gudang Teknik)
  document.querySelectorAll("[data-dl-tpl]").forEach((btn) => {
    btn.addEventListener("click", () => downloadInvTemplate(btn.dataset.dlTpl));
  });
  document.querySelectorAll("[data-trigger-upload]").forEach((btn) => {
    btn.addEventListener("click", () => document.getElementById(btn.dataset.triggerUpload)?.click());
  });
  document.querySelectorAll("[data-add-inv]").forEach((btn) => {
    btn.addEventListener("click", () => openInvItemModal(btn.dataset.addInv, null));
  });

  const bindInvUpload = (inputId, type) => {
    document.getElementById(inputId)?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (file) handleInvExcelUpload(file, type);
      e.target.value = "";
    });
  };
  bindInvUpload("uploadRmExcel", "rm");
  bindInvUpload("uploadAuxExcel", "aux");
  bindInvUpload("uploadFgExcel", "fg");
  bindInvUpload("uploadTechExcel", "tech");

  document.getElementById("rmSearch")?.addEventListener("input", () => renderPpicInventoryPage("rm"));
  document.getElementById("auxSearch")?.addEventListener("input", () => renderPpicInventoryPage("aux"));
  document.getElementById("fgSearch")?.addEventListener("input", renderPpicFgPage);
  document.getElementById("techSearch")?.addEventListener("input", () => renderPpicInventoryPage("tech"));

  document.getElementById("closeInvItemModal")?.addEventListener("click", closeInvItemModal);
  document.getElementById("cancelInvItemModal")?.addEventListener("click", closeInvItemModal);
  document.getElementById("invItemForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const type = document.getElementById("invModalType").value || "rm";
    const editId = document.getElementById("invEditId").value;
    const code = document.getElementById("invCode").value.trim();
    if (!code) return;
    const btn = document.getElementById("saveInvItemBtn");
    btn.disabled = true;
    await saveInvItemToFirebase({
      id: editId || `${type}__${code}`,
      type,
      code,
      name: document.getElementById("invName").value.trim(),
      category: document.getElementById("invCategory").value.trim() || "-",
      supplier: document.getElementById("invSupplier").value.trim() || "-",
      qty: parseFloat(document.getElementById("invQty").value) || 0,
      unit: document.getElementById("invUnit").value.trim() || (type === "rm" ? "kg" : type === "fg" ? "Rolls" : "pcs"),
      minStock: parseFloat(document.getElementById("invMinStock").value) || 0,
      price: parseFloat(document.getElementById("invPrice").value) || 0,
      updatedAt: Date.now()
    });
    btn.disabled = false;
    closeInvItemModal();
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
  syncStaticInputsFromState();
  startLiveClock();
  refreshAllCalculatedViews();
  initFirebaseSync();
});
