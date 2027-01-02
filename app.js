/* ============================================================================
   PT SURYA PACKAGING SENTOSA — MANUFACTURING EXECUTIVE SYSTEM (MES)
   app.js (v11 FULL) — BAGIAN 1 / 5
   - LOGIN WAJIB DI LINK UTAMA, LANGSUNG MASUK TANPA PASSWORD DI ?mode=operator
   - FORMULA HG-01. Standar Hand Wrap (12 µm — C4 65% / mLLDPE 32,5% / Cling 2,5%)
   - DATABASE BARCODE TERPISAH 3L & 5L: SUR-...-3L-1R..6R & SUR-...-5L-1R..6R
   - AUTO-SINKRON BARCODE DENGAN KATALOG FORMULA (TAMBAH / EDIT / UPLOAD / HAPUS)
   - 1 VERSI TARGET KPI PER LINE (BASIS 100% KAPASITAS) — MARKETING TERPISAH
   - PPIC AUTO-BON RM & BP (SAK 25 KG -> AUTO BBK) + BBK INTERNAL BERSIH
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
let auth = null;
let firebaseSyncedRole = null;
let currentUserRole = null;
let currentUserEmail = "";
let isApplyingRemote = false;

let savePublicTimer = null;
let saveExecTimer = null;
let pendingPublicLabel = "";
let pendingExecLabel = "";
let pendingPublicSilent = true;
let pendingExecSilent = true;
let hasPendingPublicConfig = false;
let hasPendingExecConfig = false;
let activeConfigWrites = 0;
let lastLocalPublicWriteAt = 0;
let lastLocalExecWriteAt = 0;

let userTouchedDashDateFilter = false;
let userTouchedCrDateFilter = false;
let userTouchedExecCrDateFilter = false;
let userTouchedElecDateFilter = false;
let userTouchedWtDateFilter = false;

let pendingDeleteCatalogId = null;
let pendingRenameCatalogId = null;
let pendingDeleteReport = null;
let pendingReauthCallback = null;
let pendingReportReviewData = null;

let activeUbfContext = null;
let activeUbfMode = "shift";
let activePpicBonPlan = null;

let sjActiveScans = [];
let sjScanModifUnlocked = false;
let sjScanModifReason = "";
let sjOriginalScansSnapshot = [];
let sjScanKeyBuffer = "";
let sjScanLastKeyTime = 0;

let isDirectOperatorMode = false;
let directOperatorAutoOpened = false;

let chartTargetActual = null;
let chartEfficiency = null;
let chartShiftEval = null;
let chartOpEval = null;
let chartCostReportPeriod = null;
let chartCostReportProduct = null;
let chartExecCostPeriod = null;
let chartExecCostProduct = null;
let chartElecKwh = null;
let chartElecRpKg = null;
let chartWtProduct = null;
let chartWtTrend = null;

const SESSION_CLIENT_ID = "cli_" + Math.random().toString(36).slice(2, 10) + "_" + Date.now();

if (typeof firebase !== "undefined") {
  if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
  db = firebase.firestore();
  if (firebase.auth) auth = firebase.auth();
}

/* ============================================================================
   CONSTANTS, URL MODE CHECK, AUDIO BEEP, SANITIZERS & CLEAN TOAST
============================================================================ */
const FIREBASE_WRITE_TIMEOUT_MS = 15000;
const MAX_LINE_SPEED_MPM = 150;
const FIRESTORE_BATCH_LIMIT = 400;
const WORK_DAYS_MONTH = 26;
const MKT_CAPACITY_FACTOR = 0.70;
const MKT_WASTE_RATE = 0.05;

function isDirectOperatorUrl() {
  try {
    const params = new URLSearchParams(window.location.search || "");
    const m = (params.get("mode") || params.get("form") || "").toLowerCase();
    return m === "operator" || m === "produksi" || m === "daily-report";
  } catch (_) {
    return false;
  }
}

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

function playScanBeep(isOk = true) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isOk ? "sine" : "sawtooth";
    osc.frequency.setValueAtTime(isOk ? 1180 : 280, ctx.currentTime);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (isOk ? 0.11 : 0.32));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (isOk ? 0.12 : 0.34));
  } catch (_) {}
}

function ensureToastUI() {
  if (!document.getElementById("spsToastStyle")) {
    const style = document.createElement("style");
    style.id = "spsToastStyle";
    style.textContent = `
      .sps-toast-wrap {
        position: fixed; right: 20px; bottom: 20px; z-index: 9999;
        display: flex; flex-direction: column; gap: 10px;
        max-width: 370px; width: calc(100vw - 32px); pointer-events: none;
      }
      .sps-toast {
        pointer-events: auto; display: flex; align-items: flex-start; gap: 11px;
        background: #ffffff; color: #181014; border: 1px solid #e5d8de;
        border-left: 4px solid #7a1735; border-radius: 12px; padding: 12px 14px;
        box-shadow: 0 12px 30px rgba(30, 5, 13, 0.18);
        font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif;
        animation: spsToastIn 0.22s ease;
      }
      .sps-toast.success { border-left-color: #0d7a6f; background: #f5fdfb; }
      .sps-toast.error { border-left-color: #be123c; background: #fff5f6; }
      .sps-toast.warning { border-left-color: #b45309; background: #fffbeb; }
      .sps-toast-dot {
        width: 9px; height: 9px; border-radius: 50%; margin-top: 5px; flex-shrink: 0;
        background: #7a1735;
      }
      .sps-toast.success .sps-toast-dot { background: #0d7a6f; }
      .sps-toast.error .sps-toast-dot { background: #be123c; }
      .sps-toast.warning .sps-toast-dot { background: #b45309; }
      .sps-toast-body { flex: 1; min-width: 0; }
      .sps-toast-title { font-size: 13px; font-weight: 800; color: #1e050d; line-height: 1.3; }
      .sps-toast.success .sps-toast-title { color: #0d7a6f; }
      .sps-toast.error .sps-toast-title { color: #be123c; }
      .sps-toast.warning .sps-toast-title { color: #b45309; }
      .sps-toast-msg { font-size: 12px; color: #46353d; margin-top: 2px; word-break: break-word; }
      .sps-toast-time { font-size: 10.5px; color: #8c7a81; margin-top: 4px; font-variant-numeric: tabular-nums; }
      .sps-toast-close { background: transparent; border: none; color: #75616a; font-size: 18px; line-height: 1; cursor: pointer; padding: 0 2px; flex-shrink: 0; }
      .sps-toast-close:hover { color: #1e050d; }
      @keyframes spsToastIn { from { opacity: 0; transform: translateY(10px) scale(0.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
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
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

  const toast = document.createElement("div");
  toast.className = `sps-toast ${type}`;
  toast.innerHTML = `
    <span class="sps-toast-dot"></span>
    <div class="sps-toast-body">
      <div class="sps-toast-title"></div>
      <div class="sps-toast-msg"></div>
      <div class="sps-toast-time">${timeStr}</div>
    </div>
    <button type="button" class="sps-toast-close" aria-label="Close">&times;</button>
  `;
  toast.querySelector(".sps-toast-title").textContent = title;
  toast.querySelector(".sps-toast-msg").textContent = message;
  const removeToast = () => { if (toast.parentNode) toast.parentNode.removeChild(toast); };
  toast.querySelector(".sps-toast-close").addEventListener("click", removeToast);
  container.appendChild(toast);
  while (container.children.length > 4) container.removeChild(container.firstElementChild);
  setTimeout(removeToast, durationMs !== null ? durationMs : (type === "error" ? 7500 : 4000));
}

function sanitizeForFirestore(val) {
  if (val === undefined) return null;
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  if (Array.isArray(val)) return val.map((v) => sanitizeForFirestore(v));
  if (val && typeof val === "object") {
    const out = {};
    Object.keys(val).forEach((k) => { if (val[k] !== undefined) out[k] = sanitizeForFirestore(val[k]); });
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
        const err = new Error(state?.lang === "id" ? "Timeout — server Firebase tidak merespons." : "Timeout — Firebase server did not respond.");
        err.code = "timeout";
        reject(err);
      }
    }, timeoutMs);
    Promise.resolve(promise).then(
      (res) => { if (!settled) { settled = true; clearTimeout(timer); resolve(res); } },
      (err) => { if (!settled) { settled = true; clearTimeout(timer); reject(err); } }
    );
  });
}

async function deleteFirestoreDocReliable(collectionName, logicalId, existingObj = null) {
  if (!db) return;
  const keys = new Set();
  if (logicalId) keys.add(makeSafeDocId(logicalId));
  if (existingObj?._id) keys.add(String(existingObj._id));
  if (existingObj?.id) keys.add(makeSafeDocId(existingObj.id));
  const ops = Array.from(keys).filter(Boolean).map((k) => writeWithTimeout(db.collection(collectionName).doc(k).delete()));
  if (ops.length) await Promise.all(ops);
}

/* IMMUTABLE AUDIT LOG WRITER */
async function writeAuditLog(actionType, moduleName, targetDoc, details, reason = "") {
  const entry = {
    timestamp: Date.now(),
    isoTime: new Date().toISOString(),
    email: currentUserEmail || "operator-guest",
    role: currentUserRole || "GUEST",
    actionType: String(actionType || "INFO"),
    moduleName: String(moduleName || "-"),
    targetDoc: String(targetDoc || "-"),
    details: String(details || "-"),
    reason: String(reason || "").trim()
  };
  if (currentUserRole === "ADMIN") {
    state.auditLogs.unshift(entry);
    if (document.getElementById("page-audit-log")?.classList.contains("active")) renderAuditLogPage();
  }
  if (!db || !auth?.currentUser) return;
  try {
    await writeWithTimeout(db.collection("audit_logs").add(sanitizeForFirestore(entry)));
  } catch (err) {
    console.warn("Audit log write skipped:", err?.message || err);
  }
}

function getFirebaseErrorReason(err) {
  if (!err) return "Unknown error";
  if (err.code === "permission-denied") return state?.lang === "id" ? "Izin ditolak oleh Firestore Security Rules (cek role akun Anda)" : "Permission denied by Firestore Security Rules (check account role)";
  if (err.code === "unavailable") return state?.lang === "id" ? "Server Firebase offline" : "Firebase server unavailable";
  return err.message || err.code || "Unknown error";
}

function notifySaveSuccess(label) {
  showToast("success", state?.lang === "id" ? "Tersimpan di Firebase" : "Saved to Firebase",
    state?.lang === "id" ? `${label} berhasil disimpan & disinkronkan.` : `${label} saved & synced.`);
}
function notifyDeleteSuccess(label) {
  showToast("success", state?.lang === "id" ? "Terhapus Permanen" : "Permanently Deleted",
    state?.lang === "id" ? `${label} berhasil dihapus dari Firestore.` : `${label} deleted from Firestore.`);
}
function notifySaveError(label, reason) {
  showToast("error", state?.lang === "id" ? "Gagal Sinkron Firebase" : "Firebase Sync Failed",
    state?.lang === "id" ? `${label} gagal diproses: ${reason}` : `${label} failed: ${reason}`);
}

function getLocalTodayStr(now = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function addDaysToDateStr(dateStr, days) {
  const base = dateStr ? new Date(dateStr + "T00:00:00") : new Date();
  if (Number.isNaN(base.getTime())) return getLocalTodayStr();
  base.setDate(base.getDate() + days);
  return getLocalTodayStr(base);
}

function formatReadableDate(dateStr, lang = state?.lang || "id") {
  if (!dateStr) return "";
  const d = new Date(dateStr + "T00:00:00");
  if (Number.isNaN(d.getTime())) return dateStr;
  const mId = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const mEn = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return `${d.getDate()} ${(lang === "id" ? mId : mEn)[d.getMonth()]} ${d.getFullYear()}`;
}

function formatDmySlash(dateStr) {
  if (!dateStr) return "-";
  const p = String(dateStr).slice(0, 10).split("-");
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : dateStr;
}

function calcShiftDurationMinutes(timeStart, timeEnd) {
  const parseHm = (str) => {
    const m = String(str || "").match(/^(\d{1,2}):(\d{2})/);
    if (!m) return null;
    return (parseInt(m[1], 10) * 60) + parseInt(m[2], 10);
  };
  const s = parseHm(timeStart), e = parseHm(timeEnd);
  if (s === null || e === null) return 480;
  let diff = e - s;
  if (diff <= 0) diff += 1440;
  return diff;
}

/* ============================================================================
   FULL BILINGUAL DICTIONARY (EN / ID — CLEAN CORPORATE, NO EMOJIS)
============================================================================ */
const I18N = {
  en: {
    auth_sub: "Manufacturing Executive System — Restricted Access",
    auth_email: "Internal Email", auth_pwd: "Password",
    auth_btn: "Sign In to MES",
    auth_footer: "Restricted access for internal team of PT. Surya Packaging Sentosa.",
    btn_logout: "Logout",

    menu_home_access: "Home & Access", nav_home: "Home",
    menu_exec_costing: "Executive Costing",
    nav_exec_conv: "Conversion Cost Report", nav_cost_report: "Production Cost Report",
    nav_elec_cost: "Electricity Cost Machine", nav_prod_target: "Production Target",
    nav_cust_margin: "Customer Margin", nav_all_cost_ref: "All Cost Reference",
    nav_audit_log: "Audit Trail Log",
    menu_prod_dept: "Production Dept",
    sub_prod_kpi: "Monitoring & Capacity", nav_dashboard: "Dashboard",
    nav_target_kapasitas: "Capacity Target", nav_form_sim: "Formulation Simulation 3L&5L",
    sub_ops_specs: "Catalog, Operations & Specs", nav_catalog: "Formula Catalog",
    nav_daily: "Daily Report", nav_spec_machine: "Spec Machine",
    menu_mkt_dept: "Marketing Dept", nav_mkt_jo: "JO Marketing", nav_mkt_calc: "Marketing Calculator",
    menu_ppic_dept: "PPIC Dept", nav_ppic_planning: "Planning Production", nav_ppic_waste_theory: "Waste Theory",
    nav_ppic_customers: "Customer Address",
    sub_ppic_rm: "Raw Material", nav_ppic_rm_need: "RM Needs per Product", nav_ppic_rm_bbm: "BBM RM", nav_ppic_rm_bbk: "BBK RM", nav_ppic_rm_stock: "RM Stock",
    sub_ppic_aux: "Supporting Materials", nav_ppic_aux_need: "Supporting Needs per Product", nav_ppic_aux_bbm: "BBM Supporting", nav_ppic_aux_bbk: "BBK Supporting",
    nav_ppic_aux_stock: "Supporting Stock", nav_ppic_aux_carton: "Barcode Database (3L/5L)",
    sub_ppic_fg: "Finish Good", nav_ppic_fg_sj: "SJ FG", nav_ppic_fg_stock: "FG Stock",
    sub_ppic_tech: "Technical Warehouse", nav_ppic_tech_bbm: "BBM Tech", nav_ppic_tech_bbk: "BBK Tech", nav_ppic_tech_stock: "Tech Stock",
    menu_maint_dept: "Maintenance Dept", nav_maint_bbk: "BBK & Monthly Expense", nav_maint_sched: "Downtime & Schedule PM",
    menu_qc_dept: "QC Dept", nav_qc_home: "QC Overview",

    btn_full_excel: "Full Excel Report", btn_dl_excel: "Download Excel", btn_upload_excel: "Upload Excel",
    btn_template: "Template", btn_tpl_xls: "Template Excel", btn_tpl_txt: "Template .TXT", btn_up_txt: "Upload .TXT",
    btn_today: "Today", btn_close: "Close", btn_save: "Save",
    btn_check_wt: "Check Waste Theory", btn_manage_margin: "Set Customer Margin",
    btn_set_pln: "Set PLN Rate & Costs", btn_view_tk: "View Capacity Target",
    btn_add_cm: "+ Add Customer Margin", btn_add_ind: "+ Add Indirect Cost", btn_categories: "Categories", btn_add_log: "+ Add Shift Log",
    btn_add_po: "+ New PO / JO", btn_add_jo: "+ Add Manual JO",
    btn_view_table: "Schedule Table", btn_view_cal: "Calendar (S1–S3)",
    btn_add_wt: "+ Input WIP & Bon Material", btn_add_bbm_rm: "+ Add BBM RM", btn_add_bbk_rm: "+ Add BBK RM",
    btn_add_rm: "+ Add RM Item", btn_add_bbm_aux: "+ Add BBM Supporting", btn_add_bbk_aux: "+ Add BBK Supporting",
    btn_add_aux: "+ Add Supporting Item", btn_add_sj: "+ Create SJ FG (Scan Barcode)",
    btn_add_fg: "+ Add FG Stock", btn_add_bbm_tech: "+ Add BBM Tech", btn_add_bbk_tech: "+ Add BBK Tech",
    btn_add_tech: "+ Add Sparepart", btn_add_bbk: "+ Add BBK", btn_add_pm: "+ Add Maintenance Schedule",
    btn_save_sj: "Save SJ FG", btn_save_po: "Save PO & Sync PPIC", btn_save_sched: "Save Production Schedule",

    badge_portal: "PT. SURYA PACKAGING SENTOSA — STRETCH FILM DIVISION",
    hero_title: 'Welcome! — "Wrapping Your Trust"',
    hero_tagline: "Integrated Manufacturing Executive System for High-Precision Cast Stretch Film Production.",
    badge_exec_wt: "EXECUTIVE ONLY • PER-PRODUCT RESIN & EFFECTIVE-DATE COSTING",
    badge_exec_only: "EXECUTIVE ONLY",
    badge_prod_wr: "PRODUCTION KPI • DYNAMIC LINE/MICRON TARGET",
    badge_cap_target: "CAPACITY TARGET",
    badge_fixed_mo: "FIXED MONTHLY COST — NO HEADCOUNT",

    opt_daily: "Daily", opt_monthly: "Monthly", opt_yearly: "Yearly",
    opt_all_lines: "ALL LINES", opt_all_shifts: "All Shifts", opt_all_status: "All Status",
    opt_all_po: "All Active POs", opt_unsched: "Unscheduled", opt_sched: "Scheduled",
    opt_all_sched: "All Schedules", opt_today: "Today", opt_this_week: "This Week",
    opt_next_week: "Next Week", opt_this_month: "This Month", opt_custom_date: "Custom Dates",
    opt_roll_len: "Roll Length (m)", opt_roll_gross: "Gross Weight − Core (kg)",
    opt_mjo_len: "By Roll Length (m)", opt_mjo_gross: "By Gross Weight / Roll (kg)",

    from_date: "From Date", to_date: "To Date", line_filter: "Line Filter",
    cr_period_mode: "Report Granularity", cr_job_filter: "PPIC Job Order",
    lbl_prod_filter: "Product Filter", lbl_select_line: "Select Machine Line",
    lbl_category: "Product Category", lbl_layer: "Layer Structure", lbl_search_prod: "Search Product",
    lbl_hours_day: "Working Hours / Day", lbl_days_month: "Working Days / Month",
    lbl_pricing_mode: "Selling Price Basis (Default: Gross Margin)",
    lbl_def_min_margin: "Default Floor / Min (%)", lbl_def_max_margin: "Default Target / Max (%)",
    lbl_nett_deduct: "Nett Deduction — Tax/Opex (%)", lbl_hrs_mo: "Hrs/Month",
    lbl_pln_rate: "PLN Rate (Rp/kWh)", lbl_inc_pack: "Include Packaging & Carton Cost in Daily Costing",
    lbl_t_mh: "Target Man-Hour / kg (Max)", lbl_t_waste: "Target Waste Resin (Max %)", lbl_t_wastesup: "Target Waste Supporting Material (Max %)",
    hint_t_mh: "Lower is more efficient (Maximum limit)",
    hint_t_waste: "Maximum resin waste limit vs total film input", hint_t_wastesup: "Maximum core/carton reject percentage",
    lbl_blend_dens: "Blend Density", lbl_prod_formula: "Product Type / Formula (Formula Catalog)",
    lbl_batch_kg: "Order / Batch Volume (kg)", lbl_thickness: "Thickness (µm)",
    lbl_roll_width: "Product Width (mm)", lbl_roll_basis: "Roll Weight Basis",
    lbl_roll_length: "Product Length (m)", lbl_gross_roll: "Gross / Roll (kg)",
    lbl_core_roll: "Core / Roll (kg)", lbl_mjo_basis: "Order Basis",
    lbl_alloc_fg: "Allocate FG Ready Stock to This PO (Rolls) — Manual Choice",
    lbl_vat: "VAT / PPN (%)", lbl_floor_rule: "Floor Price Approval Policy", lbl_floor_price: "Floor Price Limit",
    lbl_pick_stock: "Select Item from Stock (Auto-fills Code, Name, Unit & Price)", lbl_qty: "Quantity",
    lbl_sj_pick_spk: "Select Active SPK / PO (Auto-fill Customer & Address from PPIC DB)",
    lbl_wt_pick_spk: "Pull SPK Actual (Auto-fills FG ACC PPIC, BBK RM C4/mLLDPE/Filler & BBK Cling)",
    lbl_tot_ops: "Duration / Direct Crew (Auto)",
    lbl_spk_target_rolls: "Remaining SPK Target (Rolls)",
    lbl_kwh_prev: "Previous Report kWh (Auto)",
    lbl_kwh_real_auto: "kWh Real (Auto = End − Previous)", lbl_due_opt: "Delivery Due Date (Optional)",
    lbl_sched_start: "Start Production Date", lbl_sched_shift: "Start Shift",
    lbl_finish_date: "Est. Finish Date (Auto)", lbl_finish_shift: "Est. Finish Shift (Auto)",
    lbl_priority: "Priority Order (1 = Highest)",

    pwd_enter: "Enter Your Firebase Login Password", pwd_err: "Firebase password verification failed!",
    cancel: "Cancel", unlock: "Verify & Unlock",
    add_log_title: "Operator Shift Production Report Form",
    mjo_modal_title: "New Purchase Order (PO) / JO Marketing", jo_modal_title: "Schedule Production / Job Order (PPIC)",
    wt_modal_title: "Input WIP & Actual BBK vs FG ACC PPIC (Waste Theory)",
    sj_modal_title: "Create SJ FG (Auto-Scan & Print NCR 3-Ply)",
    dr_kwh_hint: "Operator only enters End kWh after product run finishes. kWh Real is automatically calculated from the difference against the previous log on this line.",
    ph_search_po: "Search PO / SPK / Customer...", ph_search_sj: "Search SJ / SPK / Customer...",
    ph_search_bc: "Search code / product...", ph_search_cust: "Search customer / product...",
    th_date: "Date", th_time_range: "Time", th_coord: "Coordinator",
    th_prod_spec: "Product & Spec", th_prod_formula: "Product / Blend Type",
    col_qty: "Qty (Rolls)", col_nett_kg: "Nett (kg)", th_wr_pct: "Waste %",
    col_eff: "Efficiency", th_problems: "Main Problems", th_action: "Action",
    col_product: "Product", th_wsup_pcs: "Waste Support (pcs)",
    th_kwh_prev: "Prev kWh", th_kwh_end: "End kWh",
    th_doc_no: "BBM No.", th_bbk_no: "BBK No."
  },
  id: {
    auth_sub: "Manufacturing Executive System — Akses Internal",
    auth_email: "Email Internal", auth_pwd: "Kata Sandi",
    auth_btn: "Masuk ke MES",
    auth_footer: "Akses terbatas untuk tim internal PT. Surya Packaging Sentosa.",
    btn_logout: "Keluar",

    menu_home_access: "Beranda & Akses", nav_home: "Beranda",
    menu_exec_costing: "Executive Costing",
    nav_exec_conv: "Laporan Conversion Cost", nav_cost_report: "Laporan Biaya Produksi",
    nav_elec_cost: "Biaya Listrik Mesin", nav_prod_target: "Target Produksi",
    nav_cust_margin: "Customer Margin", nav_all_cost_ref: "Referensi Semua Biaya",
    nav_audit_log: "Audit Trail Log",
    menu_prod_dept: "Dept Produksi",
    sub_prod_kpi: "Monitoring & Kapasitas", nav_dashboard: "Dasbor",
    nav_target_kapasitas: "Target Kapasitas", nav_form_sim: "Simulasi Formulasi 3L&5L",
    sub_ops_specs: "Katalog, Operasional & Spek", nav_catalog: "Katalog Formula",
    nav_daily: "Laporan Harian", nav_spec_machine: "Spek Mesin",
    menu_mkt_dept: "Dept Marketing", nav_mkt_jo: "JO Marketing", nav_mkt_calc: "Kalkulator Marketing",
    menu_ppic_dept: "Dept PPIC", nav_ppic_planning: "Perencanaan Produksi", nav_ppic_waste_theory: "Waste Theory",
    nav_ppic_customers: "Alamat Customer",
    sub_ppic_rm: "Raw Material", nav_ppic_rm_need: "Kebutuhan RM per Produk", nav_ppic_rm_bbm: "BBM RM", nav_ppic_rm_bbk: "BBK RM", nav_ppic_rm_stock: "RM Stock",
    sub_ppic_aux: "Bahan Pembantu", nav_ppic_aux_need: "Kebutuhan BP per Produk", nav_ppic_aux_bbm: "BBM Bahan Pembantu", nav_ppic_aux_bbk: "BBK Bahan Pembantu",
    nav_ppic_aux_stock: "Bahan Pembantu Stock", nav_ppic_aux_carton: "Database Barcode (3L/5L)",
    sub_ppic_fg: "Finish Good", nav_ppic_fg_sj: "SJ FG", nav_ppic_fg_stock: "FG Stock",
    sub_ppic_tech: "Gudang Teknik", nav_ppic_tech_bbm: "BBM Gutek", nav_ppic_tech_bbk: "BBK Gutek", nav_ppic_tech_stock: "Stock Gutek",
    menu_maint_dept: "Dept Maintenance", nav_maint_bbk: "BBK & Biaya Bulanan", nav_maint_sched: "Downtime & Jadwal PM",
    menu_qc_dept: "Dept QC", nav_qc_home: "Ringkasan QC",

    btn_full_excel: "Unduh Laporan Lengkap", btn_dl_excel: "Unduh Excel", btn_upload_excel: "Upload Excel",
    btn_template: "Template", btn_tpl_xls: "Template Excel", btn_tpl_txt: "Template .TXT", btn_up_txt: "Upload .TXT",
    btn_today: "Hari Ini", btn_close: "Tutup", btn_save: "Simpan",
    btn_check_wt: "Cek Waste Theory", btn_manage_margin: "Atur Customer Margin",
    btn_set_pln: "Atur Tarif PLN & Harga", btn_view_tk: "Lihat Target Kapasitas",
    btn_add_cm: "+ Tambah Margin Customer", btn_add_ind: "+ Tambah Biaya Indirect", btn_categories: "Kategori", btn_add_log: "+ Tambah Log Shift",
    btn_add_po: "+ Input PO / JO Baru", btn_add_jo: "+ Tambah JO Manual",
    btn_view_table: "Tabel Jadwal", btn_view_cal: "Kalender (S1–S3)",
    btn_add_wt: "+ Input WIP & Bon Material", btn_add_bbm_rm: "+ Tambah BBM RM", btn_add_bbk_rm: "+ Tambah BBK RM",
    btn_add_rm: "+ Tambah Item RM", btn_add_bbm_aux: "+ Tambah BBM Pembantu", btn_add_bbk_aux: "+ Tambah BBK Pembantu",
    btn_add_aux: "+ Tambah Bahan Pembantu", btn_add_sj: "+ Buat SJ FG (Scan Barcode)",
    btn_add_fg: "+ Tambah Stok FG", btn_add_bbm_tech: "+ Tambah BBM Gutek", btn_add_bbk_tech: "+ Tambah BBK Gutek",
    btn_add_tech: "+ Tambah Sparepart", btn_add_bbk: "+ Tambah BBK", btn_add_pm: "+ Tambah Jadwal PM",
    btn_save_sj: "Simpan SJ FG", btn_save_po: "Simpan PO & Sinkron PPIC", btn_save_sched: "Simpan Jadwal Produksi",

    badge_portal: "PT. SURYA PACKAGING SENTOSA — DIVISI STRETCH FILM",
    hero_title: 'Selamat Datang! — "Wrapping Your Trust"',
    hero_tagline: "Manufacturing Executive System Terintegrasi untuk Produksi Cast Stretch Film Presisi Tinggi.",
    badge_exec_wt: "KHUSUS EXECUTIVE • RESIN PER PRODUK & HARGA HISTORIS",
    badge_exec_only: "KHUSUS EXECUTIVE",
    badge_prod_wr: "KPI PRODUKSI • TARGET DINAMIS LINE & MIKRON",
    badge_cap_target: "TARGET KAPASITAS",
    badge_fixed_mo: "BIAYA TETAP BULANAN — TANPA JUMLAH ORANG",

    opt_daily: "Harian", opt_monthly: "Bulanan", opt_yearly: "Tahunan",
    opt_all_lines: "SEMUA LINE", opt_all_shifts: "Semua Shift", opt_all_status: "Semua Status",
    opt_all_po: "Semua PO Aktif", opt_unsched: "Belum Dijadwalkan", opt_sched: "Sudah Dijadwalkan",
    opt_all_sched: "Semua Jadwal", opt_today: "Hari Ini", opt_this_week: "Minggu Ini",
    opt_next_week: "Minggu Depan", opt_this_month: "Bulan Ini", opt_custom_date: "Pilih Tanggal",
    opt_roll_len: "Panjang Roll (m)", opt_roll_gross: "Berat Gross − Core (kg)",
    opt_mjo_len: "Berdasarkan Panjang (m)", opt_mjo_gross: "Berdasarkan Berat Gross / Roll (kg)",

    from_date: "Dari Tanggal", to_date: "Sampai Tanggal", line_filter: "Filter Line",
    cr_period_mode: "Periode Laporan", cr_job_filter: "Job Order PPIC",
    lbl_prod_filter: "Filter Produk", lbl_select_line: "Pilih Line Mesin",
    lbl_category: "Kategori Produk", lbl_layer: "Struktur Layer", lbl_search_prod: "Cari Produk",
    lbl_hours_day: "Jam Kerja / Hari", lbl_days_month: "Hari Kerja / Bulan",
    lbl_pricing_mode: "Basis Harga Jual (Default: Gross Margin)",
    lbl_def_min_margin: "Default Floor / Min (%)", lbl_def_max_margin: "Default Target / Max (%)",
    lbl_nett_deduct: "Potongan Nett — Pajak/Opex (%)", lbl_hrs_mo: "Jam/Bulan",
    lbl_pln_rate: "Tarif PLN (Rp/kWh)", lbl_inc_pack: "Sertakan Biaya Packaging & Karton pada Biaya Harian",
    lbl_t_mh: "Target Man-Hour / kg (Maks)", lbl_t_waste: "Target Waste Resin (Maks %)", lbl_t_wastesup: "Target Waste Bahan Pembantu (Maks %)",
    hint_t_mh: "Semakin kecil semakin efisien (Batas maksimal)",
    hint_t_waste: "Batas maksimal waste resin terhadap total input film", hint_t_wastesup: "Batas maksimal reject core/karton",
    lbl_blend_dens: "Densitas Blend", lbl_prod_formula: "Tipe Produk / Formula (Katalog Formula)",
    lbl_batch_kg: "Jumlah Batch / Order (kg)", lbl_thickness: "Ketebalan (µm)",
    lbl_roll_width: "Lebar Produk (mm)", lbl_roll_basis: "Basis Berat Roll",
    lbl_roll_length: "Panjang Produk (m)", lbl_gross_roll: "Berat Gross / Roll (kg)",
    lbl_core_roll: "Berat Core / Roll (kg)", lbl_mjo_basis: "Basis Orderan",
    lbl_alloc_fg: "Alokasi Ready Stock FG untuk PO Ini (Roll) — Pilih Manual",
    lbl_vat: "PPN (%)", lbl_floor_rule: "Ketentuan Persetujuan Harga Terendah", lbl_floor_price: "Batas Harga Terendah (Floor)",
    lbl_pick_stock: "Pilih Item dari Stok (Auto-isi Kode, Nama, Satuan & Harga)", lbl_qty: "Jumlah (Qty)",
    lbl_sj_pick_spk: "Pilih SPK / PO Aktif (Auto-fill Customer & Alamat dari Database PPIC)",
    lbl_wt_pick_spk: "Tarik SPK Aktual (Auto-fill Hasil FG ACC PPIC, BBK RM C4/mLLDPE/Filler & BBK Cling)",
    lbl_tot_ops: "Total Durasi / Kru (Auto)",
    lbl_spk_target_rolls: "Sisa Target SPK (Roll)",
    lbl_kwh_prev: "kWh Laporan Sebelumnya (Auto)",
    lbl_kwh_real_auto: "kWh Real (Auto = Akhir − Sebelumnya)", lbl_due_opt: "Due Date Kirim (Opsional)",
    lbl_sched_start: "Tanggal Mulai Produksi", lbl_sched_shift: "Shift Mulai",
    lbl_finish_date: "Estimasi Tanggal Selesai (Auto)", lbl_finish_shift: "Estimasi Shift Selesai (Auto)",
    lbl_priority: "Urutan Prioritas (1 = Utama)",

    pwd_enter: "Masukkan Password Login Firebase Anda", pwd_err: "Password Firebase salah!",
    cancel: "Batal", unlock: "Verifikasi & Buka",
    add_log_title: "Form Input Laporan Produksi Shift (Operator)",
    mjo_modal_title: "Input Purchase Order (PO) / JO Marketing", jo_modal_title: "Atur Jadwal Produksi / Job Order (PPIC)",
    wt_modal_title: "Input WIP & Actual BBK vs FG ACC PPIC (Waste Theory)",
    sj_modal_title: "Buat Surat Jalan FG (Auto-Scan & Print NCR 3 Lapis)",
    dr_kwh_hint: "Operator cukup mengisi kWh Akhir setelah selesai produk. kWh Real otomatis dihitung dari selisih kWh laporan sebelumnya pada line ini.",
    ph_search_po: "Cari PO / SPK / Customer...", ph_search_sj: "Cari SJ / SPK / Customer...",
    ph_search_bc: "Cari kode / produk...", ph_search_cust: "Cari customer / produk...",
    th_date: "Tanggal", th_time_range: "Jam Kerja", th_coord: "Koordinator",
    th_prod_spec: "Produk & Spek", th_prod_formula: "Tipe Produk / Formula",
    col_qty: "Qty (Roll)", col_nett_kg: "Nett (kg)", th_wr_pct: "Waste %",
    col_eff: "Efisiensi", th_problems: "Kendala / Catatan", th_action: "Aksi",
    col_product: "Produk", th_wsup_pcs: "Waste Pembantu (pcs)",
    th_kwh_prev: "kWh Awal", th_kwh_end: "kWh Akhir",
    th_doc_no: "No. BBM", th_bbk_no: "No. BBK"
  }
};

function t(key, fallback = "") {
  const dict = I18N[state?.lang] || I18N.en;
  return dict[key] || I18N.en[key] || fallback || key;
}

const PAGE_META_I18N = {
  en: {
    "page-home": ["", "PT Surya Packaging Sentosa — Manufacturing Executive System"],
    "page-exec-cost-report": ["Executive — Conversion Cost Report", "Per-Product Resin (Effective-Date Prices) + Waste Theory (vs Waste Real), Sales, Gross & Nett Profit"],
    "page-cost-report": ["Executive — Production Cost Report", "Production Dept Scope: Effective-Date Resin + Waste Theory + Direct & Prod. Indirect"],
    "page-elec-cost": ["Executive — Electricity Cost Machine", "Empirical Real kWh Analysis by Micron & Product (Operator Meter ÷ Nett Output)"],
    "page-prod-target": ["Executive — Production Target", "Single-Source KPI Targets per Line (100% Cap Basis) & Machine Capacity Config"],
    "page-customer-margin": ["Executive — Customer Margin", "Pricing Basis (Gross Margin / Markup) & Customer Margin Range (Director Only)"],
    "page-hpp": ["Executive — All Cost Reference", "Effective-Date Master Prices (Resin, PLN, Labor, FOH) & Empirical Power Summary"],
    "page-audit-log": ["Executive — Audit Trail Log", "Immutable Append-Only Log of Sensitive Actions & Price Updates"],
    "page-dashboard": ["Production KPI Dashboard", "100% Capacity Basis vs Line Target KPI, Availability, Performance, Efficiency, Waste Real vs Theory, Power & Man-Hour/kg"],
    "page-target-kapasitas": ["Capacity Target", "Read-Only Unified Capacity Target Catalog Filtered per Machine Line & Product"],
    "page-simulasi": ["Formulation Simulation 3L & 5L + Bon Material", "C4 + mLLDPE + Cling + Filler Formulation per Layer (A/B/C), Bon Calculator & QC Prediction"],
    "page-database-qc": ["Formula Catalog (HG / MG / EC)", "Industrial Cast Stretch Film Database — Auto-Syncs Barcode SUR-...-3L / -5L (1–6 Rolls)"],
    "page-daily-report": ["Daily Production & Capacity Report", "Operator Shift Input, Mixer Guide (1 Shift 100%), Review Confirmation & WhatsApp Auto-Send"],
    "page-spec-machine": ["Spec Machine", "Machine Specifications Filtered per Production Line (Line 1 – Line 4)"],
    "page-mkt-jo": ["Marketing — JO Marketing", "PO Basis (Length/Gross), Manual FG Allocation, Status to PPIC & Canceled PO Archive"],
    "page-mkt-calc": ["Marketing — Quotation Calculator", "Official Selling Price Range per kg, per Roll, and per Batch"],
    "page-ppic-planning": ["PPIC — Planning Production", "A: PO Recap + Auto-Reschedule Shortage ACC | B: Schedule Table & Shift 1–3 Calendar"],
    "page-ppic-waste-theory": ["PPIC — Film Waste Theory", "Synced Mass Balance (WIP + BBK − FG ACC − WIP End) vs Waste Real Production Comparator"],
    "page-ppic-customers": ["PPIC — Customer Address Database", "Centralized Customer Billing & Shipping Addresses for SJ FG Delivery Orders"],
    "page-ppic-rm-need": ["PPIC — RM Needs per Product", "Auto from Production Plan • 1-Day (4-Shift) Sack-Based Bon Requisition → Auto BBK RM & Waste Theory"],
    "page-ppic-rm-bbm": ["PPIC — BBM RM", "Incoming Raw Material Receipts (Auto-adds to RM Stock • Print Bon & Upload .TXT)"],
    "page-ppic-rm-bbk": ["PPIC — BBK RM", "Internal Raw Material Issued per SPK / Line (25 kg/Sack • Deducts Stock & Syncs Waste Theory)"],
    "page-ppic-rm": ["PPIC — RM Stock", "Live Raw Material Stock Balance (C4, mLLDPE, Filler — No C6)"],
    "page-ppic-aux-need": ["PPIC — Supporting Needs per Product", "Auto from Production Plan • 1-Day (4-Shift) Bon Requisition → Auto BBK BP (Cling/Core/Carton)"],
    "page-ppic-aux-bbm": ["PPIC — BBM Supporting", "Incoming Supporting Materials Receipts (Auto-adds to Stock • Print Bon & Upload .TXT)"],
    "page-ppic-aux-bbk": ["PPIC — BBK Supporting", "Internal Supporting Materials Issued per SPK / Line (kg Cling in 25 kg Sacks Syncs Waste Theory)"],
    "page-ppic-aux": ["PPIC — Supporting Stock", "Live Supporting Materials Stock Balance (Cling, Core, Carton)"],
    "page-ppic-aux-carton": ["PPIC — Barcode Database (SUR- 3L & 5L)", "Separate 3L & 5L Barcodes Auto-Synced with Formula Catalog (1–6 Rolls) • Connected to SJ FG Scanner"],
    "page-ppic-fg-sj": ["PPIC — SJ FG", "Auto-Scan Barcodes (Strict Product, Layer & Stock Validation) & Print NCR 3-Ply Delivery Order"],
    "page-ppic-fg": ["PPIC — FG Stock", "Pending PPIC ACC (Auto-Reschedule Variance) & Live Finish Good Inventory"],
    "page-ppic-tech-bbm": ["PPIC — BBM Tech", "Incoming Technical Warehouse Spareparts (Auto-adds to Tech Stock • Print Bon)"],
    "page-ppic-tech-bbk": ["PPIC — BBK Tech", "Internal Technical Spareparts Issued per Machine / Line (Auto-deducts Tech Stock • Print Bon)"],
    "page-ppic-tech": ["PPIC — Tech Stock", "Live Technical Warehouse Stock Balance (Opening + BBM − BBK)"],
    "page-maint-bbk": ["Maintenance — BBK & Monthly Expense", "Bon Barang Keluar (Sparepart/Wearpart) Synced to Daily Cost & Monthly Report"],
    "page-maint-schedule": ["Maintenance — Downtime & Schedule PM", "Preventive Maintenance Schedule & Machine Downtime History"],
    "page-qc": ["QC Dept", "Quality Control Department"]
  },
  id: {
    "page-home": ["", "PT Surya Packaging Sentosa — Manufacturing Executive System"],
    "page-exec-cost-report": ["Executive — Laporan Conversion Cost", "Resin per Produk (Harga Historis) + Waste Theory (vs Pembanding Waste Real), Sales, Gross & Nett Profit"],
    "page-cost-report": ["Executive — Laporan Biaya Produksi", "Lingkup Produksi: Harga Historis Resin + Waste Theory + Direct & Indirect Produksi"],
    "page-elec-cost": ["Executive — Biaya Listrik Mesin", "Analisa Empiris kWh Real per Mikron & Produk (Meteran Operator ÷ Output Nett)"],
    "page-prod-target": ["Executive — Target Produksi", "1 Versi Target KPI per Line (Basis 100% Kapasitas) untuk Produksi & PPIC"],
    "page-customer-margin": ["Executive — Customer Margin", "Basis Harga (Gross Margin / Markup) & Range Margin Customer (Khusus Direktur)"],
    "page-hpp": ["Executive — Referensi Semua Biaya", "Harga Berlaku per Tanggal (Resin, PLN, Tenaga Kerja, FOH) & Empiris Listrik Real"],
    "page-audit-log": ["Executive — Audit Trail Log", "Rekam Jejak Permanen Aktivitas Sensitif & Riwayat Update Harga"],
    "page-dashboard": ["Dasbor KPI Produksi", "Basis 100% Kapasitas vs Target KPI Line, Availability, Performance, Efisiensi, Waste Real vs Theory, Listrik & Man-Hour/kg"],
    "page-target-kapasitas": ["Target Kapasitas", "Katalog Output Target Kapasitas Gabungan per Line Mesin & Produk (Read-Only)"],
    "page-simulasi": ["Simulasi Formulasi 3L & 5L + Kalkulator Bon", "Formulasi C4 + mLLDPE + Cling + Filler per Layer (A/B/C), Hitung Bon & Prediksi QC"],
    "page-database-qc": ["Katalog Formula (Hand / Machine / Economy)", "Database Formula Industri — Auto-Sinkron Barcode SUR-...-3L / -5L (Isi 1–6 Roll)"],
    "page-daily-report": ["Laporan Produksi & Kapasitas Harian", "Form Operator, Panduan Mixer 1 Shift (100%), Review Konfirmasi & Auto-Kirim WA"],
    "page-spec-machine": ["Spek Mesin", "Spesifikasi Teknis Mesin Difilter per Line Produksi (Line 1 – Line 4)"],
    "page-mkt-jo": ["Marketing — JO Marketing", "Basis Order (Panjang/Gross), Alokasi FG Manual, Status to PPIC & Arsip Canceled PO"],
    "page-mkt-calc": ["Marketing — Kalkulator Penawaran Harga", "Simulasi Harga Jual Resmi per kg, per Roll, dan per Batch"],
    "page-ppic-planning": ["PPIC — Perencanaan Produksi", "A: Rekapan PO + Auto-Reschedule Kurang ACC | B: Tabel Jadwal & Kalender Shift 1–3"],
    "page-ppic-waste-theory": ["PPIC — Waste Theory Film Aktual", "Neraca Massa (WIP Awal + BBK − FG ACC − WIP Akhir) vs Pembanding Waste Real Timbang Produksi"],
    "page-ppic-customers": ["PPIC — Alamat Customer", "Database Alamat Langganan & Alamat Kirim Gudang Customer untuk Surat Jalan FG"],
    "page-ppic-rm-need": ["PPIC — Kebutuhan RM per Produk", "Auto dari Jadwal PPIC • Bon per 4 Shift (Bulat Sak 25 kg) → Auto BBK RM, Potong Stok & Waste Theory"],
    "page-ppic-rm-bbm": ["PPIC — BBM RM", "Bon Barang Masuk Raw Material (Auto-Tambah RM Stock • Print Bon & Upload .TXT)"],
    "page-ppic-rm-bbk": ["PPIC — BBK RM", "Bon Barang Keluar Internal Raw Material (Per Sak 25 kg • Potong Stok & Sinkron Waste Theory)"],
    "page-ppic-rm": ["PPIC — RM Stock", "Saldo Aktual Raw Material (C4, mLLDPE, Filler — Tanpa C6)"],
    "page-ppic-aux-need": ["PPIC — Kebutuhan BP per Produk", "Auto dari Jadwal PPIC • Bon per 4 Shift (Cling per Sak 25 kg, Core & Karton) → Auto BBK BP"],
    "page-ppic-aux-bbm": ["PPIC — BBM Bahan Pembantu", "Bon Barang Masuk Bahan Pembantu (Auto-Tambah Stok • Print Bon & Upload .TXT)"],
    "page-ppic-aux-bbk": ["PPIC — BBK Bahan Pembantu", "Bon Barang Keluar Internal Bahan Pembantu (Aditif Cling per Sak 25 kg Sinkron Waste Theory)"],
    "page-ppic-aux": ["PPIC — Bahan Pembantu Stock", "Saldo Aktual Bahan Pembantu (Cling, Core, Karton)"],
    "page-ppic-aux-carton": ["PPIC — Database Barcode (SUR- 3L & 5L)", "Terpisah per Struktur 3L & 5L • Sinkron Otomatis Katalog Formula (Isi 1–6 Roll) & Scanner SJ FG"],
    "page-ppic-fg-sj": ["PPIC — SJ FG", "Auto-Scan Barcode (Validasi Produk, Layer 3L/5L & Anti-Stok Minus) & Cetak Surat Jalan NCR 3 Lapis"],
    "page-ppic-fg": ["PPIC — FG Stock", "Pending ACC Roll Produksi (Selisih Auto-Reschedule) & Persediaan Aktual Finish Good"],
    "page-ppic-tech-bbm": ["PPIC — BBM Gutek", "Bon Barang Masuk Gudang Teknik (Auto-Tambah Stock Gutek • Print Bon)"],
    "page-ppic-tech-bbk": ["PPIC — BBK Gutek", "Bon Barang Keluar Internal Gudang Teknik per Mesin / Line (Potong Stock Gutek • Print Bon)"],
    "page-ppic-tech": ["PPIC — Stock Gutek", "Saldo Aktual Gudang Teknik (Stok Awal + BBM − BBK)"],
    "page-maint-bbk": ["Maintenance — BBK & Biaya Bulanan", "Bon Barang Keluar (Sparepart/Wearpart) Sinkron ke Biaya Harian & Rekap Bulanan"],
    "page-maint-schedule": ["Maintenance — Downtime & Jadwal PM", "Jadwal Preventive Maintenance & Riwayat Downtime Mesin"],
    "page-qc": ["Dept QC", "Departemen Kontrol Kualitas"]
  }
};

/* ============================================================================
   ROLE ACCESS CONTROL — MANDATORY LOGIN ON MAIN URL, OPEN ONLY ON ?mode=operator
============================================================================ */
const USER_ROLE_MAP = {
  "gerryfrillian@sps.com": "ADMIN",
  "gerryfrillian@spscorporate.com": "ADMIN",
  "prod.spsfilm@sps.com": "PRODUCTION",
  "prod.spsfilm@spscorporate.com": "PRODUCTION",
  "mkt.spsfilm@sps.com": "MARKETING",
  "mkt.spsfilm@spscorporate.com": "MARKETING",
  "marketing.spsfilm@sps.com": "MARKETING",
  "ppic.spsfilm@sps.com": "PPIC",
  "ppic.spsfilm@spscorporate.com": "PPIC",
  "qc.spsfilm@sps.com": "QC",
  "qc.spsfilm@spscorporate.com": "QC",
  "maint.spsfilm@spscorporate.com": "MAINTENANCE",
  "maint.spsfilm@sps.com": "MAINTENANCE"
};

const DEPT_LABELS = {
  ADMIN: "Executive Costing (Admin)",
  PRODUCTION: "Production Dept",
  MARKETING: "Marketing Dept",
  PPIC: "PPIC Dept",
  QC: "QC Dept",
  MAINTENANCE: "Maintenance Dept",
  GUEST: "Operator (Form Produksi)"
};

const PAGE_DEPARTMENT_MAP = {
  "page-exec-cost-report": "ADMIN",
  "page-cost-report": "ADMIN",
  "page-elec-cost": "ADMIN",
  "page-prod-target": "ADMIN",
  "page-customer-margin": "ADMIN",
  "page-hpp": "ADMIN",
  "page-audit-log": "ADMIN",
  "page-dashboard": "PRODUCTION",
  "page-target-kapasitas": "PRODUCTION",
  "page-simulasi": "PRODUCTION",
  "page-database-qc": "PRODUCTION",
  "page-daily-report": "PRODUCTION",
  "page-spec-machine": "PRODUCTION",
  "page-mkt-jo": "MARKETING",
  "page-mkt-calc": "MARKETING",
  "page-ppic-planning": "PPIC",
  "page-ppic-waste-theory": "PPIC",
  "page-ppic-customers": "PPIC",
  "page-ppic-rm-need": "PPIC",
  "page-ppic-rm-bbm": "PPIC",
  "page-ppic-rm-bbk": "PPIC",
  "page-ppic-rm": "PPIC",
  "page-ppic-aux-need": "PPIC",
  "page-ppic-aux-bbm": "PPIC",
  "page-ppic-aux-bbk": "PPIC",
  "page-ppic-aux": "PPIC",
  "page-ppic-aux-carton": "PPIC",
  "page-ppic-fg-sj": "PPIC",
  "page-ppic-fg": "PPIC",
  "page-ppic-tech-bbm": "PPIC",
  "page-ppic-tech-bbk": "PPIC",
  "page-ppic-tech": "PPIC",
  "page-maint-bbk": "MAINTENANCE",
  "page-maint-schedule": "MAINTENANCE",
  "page-qc": "QC"
};

const PROTECTED_PAGES = Object.keys(PAGE_DEPARTMENT_MAP);

function getRoleForEmail(email) {
  return USER_ROLE_MAP[String(email || "").trim().toLowerCase()] || "GUEST";
}

function isPageUnlocked(pageId) {
  if (pageId === "page-home") return true;
  if (pageId === "page-daily-report" && (isDirectOperatorMode || currentUserRole === "GUEST")) return true;
  if (currentUserRole === "ADMIN") return true;
  const dept = PAGE_DEPARTMENT_MAP[pageId];
  if (!dept) return true;
  return currentUserRole === dept;
}

function updateLockIcons() {
  PROTECTED_PAGES.forEach((pageId) => {
    const el = document.getElementById("lock-" + pageId);
    const unlocked = isPageUnlocked(pageId);
    const navBtn = document.querySelector(`.nav-item[data-page="${pageId}"]`);
    if (navBtn) navBtn.classList.toggle("is-restricted", !unlocked);
    if (!el) return;
    el.textContent = "";
    el.classList.toggle("is-unlocked", unlocked);
    el.classList.toggle("is-locked", !unlocked);
    el.title = unlocked ? "Akses Terbuka" : "Akses Terbatas";
  });
}

function applyRolePermissions(role) {
  currentUserRole = role;
  document.querySelectorAll(".nav-item[data-page]").forEach((btn) => {
    const pageId = btn.dataset.page;
    const dept = PAGE_DEPARTMENT_MAP[pageId];
    if (dept === "ADMIN" && role !== "ADMIN") btn.style.display = "none";
    else btn.style.display = "";
  });
  const execGroup = document.querySelector('.nav-group[data-group="exec"]');
  if (execGroup) execGroup.style.display = role === "ADMIN" ? "" : "none";
  const fullBtn = document.getElementById("btnExportFullExcel");
  if (fullBtn) fullBtn.style.display = role === "ADMIN" ? "" : "none";

  const logoutBtn = document.getElementById("btnAuthLogout");
  if (logoutBtn) {
    if (!role || role === "GUEST") {
      logoutBtn.dataset.i18n = "";
      logoutBtn.textContent = "Login Staff";
    } else {
      logoutBtn.dataset.i18n = "btn_logout";
      logoutBtn.textContent = t("btn_logout", "Keluar");
    }
  }
  updateLockIcons();
}

function checkAndApplyDirectOperatorMode() {
  isDirectOperatorMode = isDirectOperatorUrl();
  const bar = document.getElementById("operatorDirectBar");
  if (isDirectOperatorMode) {
    document.body.classList.add("operator-direct-mode");
    if (bar) bar.style.display = "flex";
    openPageDirectly("page-daily-report");
    if (!directOperatorAutoOpened) {
      directOperatorAutoOpened = true;
      setTimeout(() => openDailyReportModal(null), 350);
    }
  } else {
    document.body.classList.remove("operator-direct-mode");
    if (bar) bar.style.display = "none";
  }
}

function initFirebaseAuth() {
  const overlay = document.getElementById("authOverlay");
  const form = document.getElementById("authLoginForm");
  const errEl = document.getElementById("authErrorMsg");
  const loginBtn = document.getElementById("authLoginBtn");
  const userBadge = document.getElementById("authUserBadge");

  if (!auth) {
    applyRolePermissions("ADMIN");
    if (overlay) overlay.classList.add("hidden");
    initFirebaseSync();
    checkAndApplyDirectOperatorMode();
    return;
  }

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    errEl.style.display = "none";
    loginBtn.disabled = true;
    loginBtn.textContent = state.lang === "id" ? "Memverifikasi..." : "Verifying...";
    try {
      await auth.signInWithEmailAndPassword(
        document.getElementById("authEmail").value.trim(),
        document.getElementById("authPassword").value
      );
    } catch (err) {
      errEl.textContent = state.lang === "id"
        ? "Email atau password salah, atau akun belum terdaftar di Firebase Auth."
        : "Incorrect email or password, or account not registered in Firebase Auth.";
      errEl.style.display = "block";
    } finally {
      loginBtn.disabled = false;
      loginBtn.textContent = t("auth_btn", "Masuk ke MES");
    }
  });

  document.getElementById("btnAuthLogout")?.addEventListener("click", async () => {
    if (!auth.currentUser) {
      if (overlay) overlay.classList.remove("hidden");
      document.getElementById("authEmail")?.focus();
      return;
    }
    await auth.signOut();
    window.location.reload();
  });

  auth.onAuthStateChanged((user) => {
    const emailEl = document.getElementById("authUserEmail");
    const roleEl = document.getElementById("authUserRole");

    if (user) {
      if (firebaseSyncedRole === "GUEST") {
        window.location.reload();
        return;
      }
      currentUserEmail = user.email || "";
      const role = getRoleForEmail(currentUserEmail);
      applyRolePermissions(role);
      if (overlay) overlay.classList.add("hidden");
      if (userBadge) userBadge.style.display = "inline-flex";
      if (emailEl) emailEl.textContent = currentUserEmail;
      if (roleEl) roleEl.textContent = role === "ADMIN" ? "Admin" : (DEPT_LABELS[role] || role);

      if (firebaseSyncedRole !== role) {
        firebaseSyncedRole = role;
        initFirebaseSync();
      }
      if (isDirectOperatorUrl()) {
        checkAndApplyDirectOperatorMode();
      } else {
        document.body.classList.remove("operator-direct-mode");
        const bar = document.getElementById("operatorDirectBar");
        if (bar) bar.style.display = "none";
        openPageDirectly("page-home");
      }
    } else if (isDirectOperatorUrl()) {
      currentUserEmail = "";
      applyRolePermissions("GUEST");
      if (overlay) overlay.classList.add("hidden");
      if (userBadge) userBadge.style.display = "none";
      if (firebaseSyncedRole !== "GUEST") {
        firebaseSyncedRole = "GUEST";
        initFirebaseSync();
      }
      checkAndApplyDirectOperatorMode();
    } else {
      currentUserEmail = "";
      currentUserRole = null;
      applyRolePermissions(null);
      if (userBadge) userBadge.style.display = "none";
      if (overlay) overlay.classList.remove("hidden");
      document.getElementById("authEmail")?.focus();
    }
  });
}

function openPageDirectly(target) {
  if (target === "page-formulasi-3l") { state.activeLayerKey = "3L"; target = "page-simulasi"; }
  else if (target === "page-formulasi-5l") { state.activeLayerKey = "5L"; target = "page-simulasi"; }
  else if (target === "page-ppic") target = "page-ppic-planning";
  else if (target === "page-kapasitas") target = "page-spec-machine";

  document.querySelectorAll(".nav-item[data-page]").forEach((b) => b.classList.toggle("active", b.dataset.page === target));
  document.querySelectorAll(".page").forEach((p) => p.classList.toggle("active", p.id === target));

  const [title, sub] = (PAGE_META_I18N[state.lang] || PAGE_META_I18N.en)[target] || ["", ""];
  const tEl = document.getElementById("topbarTitle"), sEl = document.getElementById("topbarSubtitle");
  if (tEl) tEl.textContent = title;
  if (sEl) sEl.textContent = sub;
  document.getElementById("sidebar").classList.remove("open");

  if (target === "page-exec-cost-report") renderExecCostReportPage();
  if (target === "page-cost-report") renderCostReportPage();
  if (target === "page-elec-cost") renderElectricityCostPage();
  if (target === "page-prod-target") renderExecProdTargetPage();
  if (target === "page-customer-margin") renderCustomerMarginPage();
  if (target === "page-hpp") renderHppPage();
  if (target === "page-audit-log") renderAuditLogPage();
  if (target === "page-dashboard") renderDashboard();
  if (target === "page-target-kapasitas") renderTargetKapasitasPage();
  if (target === "page-simulasi") renderFormulationSimulationPage();
  if (target === "page-database-qc") renderDatabaseQc();
  if (target === "page-daily-report") renderDailyReport();
  if (target === "page-spec-machine") renderSpecMachinePage();
  if (target === "page-mkt-jo") renderMktJoPage();
  if (target === "page-mkt-calc") renderMarketingCalcPage();
  if (target === "page-ppic-planning") renderPpicPlanningPage();
  if (target === "page-ppic-waste-theory") renderWasteTheoryPage();
  if (target === "page-ppic-customers") renderCustomerAddressPage();
  if (target === "page-ppic-rm-need") renderPpicMaterialNeedPage("rm");
  if (target === "page-ppic-rm-bbm") renderWhTxPage("rm", "BBM");
  if (target === "page-ppic-rm-bbk") renderWhTxPage("rm", "BBK");
  if (target === "page-ppic-rm") renderPpicInventoryPage("rm");
  if (target === "page-ppic-aux-need") renderPpicMaterialNeedPage("aux");
  if (target === "page-ppic-aux-bbm") renderWhTxPage("aux", "BBM");
  if (target === "page-ppic-aux-bbk") renderWhTxPage("aux", "BBK");
  if (target === "page-ppic-aux") renderPpicInventoryPage("aux");
  if (target === "page-ppic-aux-carton") renderCartonDbPage();
  if (target === "page-ppic-fg-sj") renderFgSjPage();
  if (target === "page-ppic-fg") renderPpicFgPage();
  if (target === "page-ppic-tech-bbm") renderWhTxPage("tech", "BBM");
  if (target === "page-ppic-tech-bbk") renderWhTxPage("tech", "BBK");
  if (target === "page-ppic-tech") renderPpicInventoryPage("tech");
  if (target === "page-maint-bbk") renderMaintBbkPage();
  if (target === "page-maint-schedule") renderMaintSchedulePage();
}

function openReauthModal(opts) {
  pendingReauthCallback = opts || null;
  document.getElementById("passwordModalTitle").textContent = opts?.title || "Verifikasi Akun Firebase";
  const hintEl = document.getElementById("passwordModalHint");
  if (hintEl) hintEl.textContent = opts?.hint || "Masukkan password login Firebase Anda untuk melanjutkan aksi ini.";
  const emailEl = document.getElementById("passwordAccountEmail");
  if (emailEl) emailEl.value = currentUserEmail || "local-admin";
  const auditBox = document.getElementById("passwordAuditNotice");
  if (auditBox) auditBox.style.display = opts?.requireReason ? "block" : "none";
  const reasonWrap = document.getElementById("passwordReasonWrap");
  const reasonInp = document.getElementById("passwordReasonInput");
  if (reasonWrap) reasonWrap.style.display = opts?.requireReason ? "" : "none";
  if (reasonInp) {
    reasonInp.value = "";
    reasonInp.required = !!opts?.requireReason;
  }
  document.getElementById("passwordInput").value = "";
  document.getElementById("passwordError").style.display = "none";
  document.getElementById("passwordModal").classList.add("open");
  document.getElementById("passwordInput").focus();
}

function closePasswordModal() {
  pendingReauthCallback = null;
  document.getElementById("passwordModal")?.classList.remove("open");
}

function navigateToPage(target) {
  let resolved = target;
  if (resolved === "page-formulasi-3l" || resolved === "page-formulasi-5l") resolved = "page-simulasi";
  if (resolved === "page-ppic") resolved = "page-ppic-planning";
  if (resolved === "page-kapasitas") resolved = "page-spec-machine";
  if (!isPageUnlocked(resolved)) {
    if (!currentUserRole || currentUserRole === "GUEST") {
      document.getElementById("authOverlay")?.classList.remove("hidden");
      document.getElementById("authEmail")?.focus();
      return;
    }
    const reqDept = PAGE_DEPARTMENT_MAP[resolved] || "ADMIN";
    const reqLabel = DEPT_LABELS[reqDept] || reqDept;
    showToast(
      "warning",
      state.lang === "id" ? "Akses Terbatas (Restricted)" : "Access Restricted",
      state.lang === "id"
        ? `Menu ini khusus akun ${reqLabel}.`
        : `This menu requires a ${reqLabel} account.`
    );
    return;
  }
  openPageDirectly(target);
}

/* ============================================================================
   MASTER RESIN LIST (ZERO C6 — C4, mLLDPE, CLING & FILLER) & PRESETS
============================================================================ */
const RESIN_LIST = [
  { key: "c4", name: "LLDPE C4 (Butene) — Base Resin", price: 17500 },
  { key: "mlldpe", name: "mLLDPE (Metallocene) — Elastic, Toughness & Puncture", price: 21500 },
  { key: "cling", name: "Cling Masterbatch / PIB — Tack Agent (Layer A)", price: 24500 },
  { key: "filler", name: "Filler CaCO3 / Oxo-Bio — Economy Core (Layer B)", price: 9500 }
];

const DEFAULT_PRODUCT_CATEGORIES = [
  { code: "HG", label: "Hand Wrap (HG)", isDefault: true },
  { code: "MG", label: "Machine Wrap (MG)", isDefault: true },
  { code: "EC", label: "Economy (EC)", isDefault: true }
];

const MARKET_FORMULA_PRESETS = [
  { category: "HG", name: "HG-01. Standar Hand Wrap", thickness: 12, lineSpeed: 150, matrix: { c4: [0.70, 0.60, 0.70], mlldpe: [0.20, 0.40, 0.30], cling: [0.10, 0.00, 0.00], filler: [0.00, 0.00, 0.00] } },
  { category: "HG", name: "HG-02. Stiff Holding Hand Wrap (17–23 µm)", thickness: 17, lineSpeed: 150, matrix: { c4: [0.95, 1.00, 1.00], mlldpe: [0.00, 0.00, 0.00], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.00, 0.00] } },
  { category: "HG", name: "HG-03. Thin Down-Gauge Hand (10–12 µm)", thickness: 12, lineSpeed: 150, matrix: { c4: [0.60, 0.45, 0.60], mlldpe: [0.34, 0.55, 0.40], cling: [0.06, 0.00, 0.00], filler: [0.00, 0.00, 0.00] } },
  { category: "HG", name: "HG-04. High-Cling Cold Room Hand (17–20 µm)", thickness: 17, lineSpeed: 140, matrix: { c4: [0.72, 0.70, 0.80], mlldpe: [0.20, 0.30, 0.20], cling: [0.08, 0.00, 0.00], filler: [0.00, 0.00, 0.00] } },
  { category: "HG", name: "HG-05. Baby Roll / Bundling Hand (15 µm)", thickness: 15, lineSpeed: 150, matrix: { c4: [0.79, 0.80, 0.85], mlldpe: [0.15, 0.20, 0.15], cling: [0.06, 0.00, 0.00], filler: [0.00, 0.00, 0.00] } },
  { category: "HG", name: "HG-00. RnD Custom Hand (17 µm)", thickness: 17, lineSpeed: 150, matrix: { c4: [0.75, 0.70, 0.80], mlldpe: [0.20, 0.30, 0.20], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.00, 0.00] } },
  { category: "MG", name: "MG-01. Standard Machine Wrap 150–200% (20–23 µm)", thickness: 23, lineSpeed: 145, matrix: { c4: [0.65, 0.50, 0.65], mlldpe: [0.30, 0.50, 0.35], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.00, 0.00] } },
  { category: "MG", name: "MG-02. Power Pre-Stretch 250% (20–23 µm)", thickness: 20, lineSpeed: 140, matrix: { c4: [0.45, 0.25, 0.45], mlldpe: [0.50, 0.75, 0.55], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.00, 0.00] } },
  { category: "MG", name: "MG-03. Super Pre-Stretch 300%+ (17–25 µm)", thickness: 20, lineSpeed: 135, matrix: { c4: [0.25, 0.10, 0.25], mlldpe: [0.70, 0.90, 0.75], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.00, 0.00] } },
  { category: "MG", name: "MG-04. High-Puncture Heavy Pallet (23–30 µm)", thickness: 25, lineSpeed: 130, matrix: { c4: [0.35, 0.20, 0.30], mlldpe: [0.60, 0.80, 0.70], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.00, 0.00] } },
  { category: "MG", name: "MG-05. Ultra Down-Gauge Machine (12–15 µm)", thickness: 15, lineSpeed: 145, matrix: { c4: [0.30, 0.15, 0.30], mlldpe: [0.65, 0.85, 0.70], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.00, 0.00] } },
  { category: "EC", name: "EC-01. Economy Filler 10% Core (17–20 µm)", thickness: 18, lineSpeed: 150, matrix: { c4: [0.95, 0.90, 1.00], mlldpe: [0.00, 0.00, 0.00], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.10, 0.00] } },
  { category: "EC", name: "EC-02. Economy Filler 15% Core (18–25 µm)", thickness: 18, lineSpeed: 145, matrix: { c4: [0.95, 0.85, 1.00], mlldpe: [0.00, 0.00, 0.00], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.15, 0.00] } },
  { category: "EC", name: "EC-03. Economy Tough Filler 10% + mLLDPE (15–17 µm)", thickness: 17, lineSpeed: 150, matrix: { c4: [0.85, 0.75, 0.90], mlldpe: [0.10, 0.15, 0.10], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.10, 0.00] } },
  { category: "EC", name: "EC-04. Light-Duty Commercial / Dust Cover (12–15 µm)", thickness: 15, lineSpeed: 150, matrix: { c4: [0.90, 0.82, 0.95], mlldpe: [0.05, 0.08, 0.05], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.10, 0.00] } }
];

const RECIPE_PRESETS = Object.fromEntries(MARKET_FORMULA_PRESETS.map((p) => [p.name, p.matrix]));

const DEFAULT_LINES_DB = [
  { name: "Line 1", status: "ACTIVE", model: "XHD-65/90/65-1850", layer: "CBA / CABAC", width: 1500, dieWidth: 1850, maxSpeed: 150, maxCap: 350, activeOut: 250, kw: 145, hours: 572, waste: 0.02, operators: 12, crewPerShift: 3, screws: "Ø65 / Ø90 / Ø65 (30:1)", utility: "PLN 1.730 kVA • Chiller 3×10 HP" },
  { name: "Line 2", status: "PLANNED", model: "XHD-65/90/65-1850 (Plan)", layer: "CBA / CABAC", width: 1500, dieWidth: 1850, maxSpeed: 150, maxCap: 350, activeOut: 340, kw: 145, hours: 572, waste: 0.018, operators: 12, crewPerShift: 3, screws: "Ø65 / Ø90 / Ø65 (30:1)", utility: "PLN 1.730 kVA • Chiller 3×10 HP" },
  { name: "Line 3", status: "PLANNED", model: "CABAC 5-Layer (Plan)", layer: "CABAC (5-Layer)", width: 1500, dieWidth: 1850, maxSpeed: 150, maxCap: 350, activeOut: 340, kw: 145, hours: 572, waste: 0.015, operators: 9, crewPerShift: 3, screws: "Ø65 / Ø90 / Ø65 (30:1)", utility: "PLN 1.730 kVA • Chiller 3×10 HP" },
  { name: "Line 4", status: "PLANNED", model: "CABAC 2000mm (Plan)", layer: "CABAC (5-Layer)", width: 2000, dieWidth: 2350, maxSpeed: 150, maxCap: 450, activeOut: 430, kw: 180, hours: 572, waste: 0.012, operators: 9, crewPerShift: 3, screws: "Ø70 / Ø100 / Ø70 (30:1)", utility: "PLN 1.730 kVA • Chiller 4×10 HP" }
];

function getMachineLines() {
  return (state?.machineLines && state.machineLines.length === 4) ? state.machineLines : DEFAULT_LINES_DB;
}

function getMachineLineObj(lineName) {
  const list = getMachineLines();
  return list.find((l) => l.name === lineName) || list[0];
}

function getLineTargetProfile(lineName) {
  const lineObj = getMachineLineObj(lineName || "Line 1");
  const cfg = state?.capacityConfig || {};
  const lt = cfg.lineTargets?.[lineObj.name] || {};
  const maxSpeed = Math.max(10, Number(lineObj.maxSpeed) || 150);
  const maxCap = Math.max(10, Number(lineObj.maxCap) || 350);
  const effWidth = Math.max(500, Number(lineObj.width) || 1500);
  const speed = Math.min(maxSpeed, Math.max(10, Number(lt.speed) || maxSpeed));
  const targetPct = Math.min(100, Math.max(10, Number(lt.targetPct) || 85));
  return { lineObj, maxSpeed, maxCap, effWidth, speed, targetPct, targetFactor: targetPct / 100 };
}

const PRODUCT_CATALOG = [
  "HG-01. Standar Hand Wrap",
  "HG-03. Thin Down-Gauge Hand (10–12 µm)",
  "MG-01. Standard Machine Wrap 150–200% (20–23 µm)",
  "MG-02. Power Pre-Stretch 250% (20–23 µm)",
  "EC-01. Economy Filler 10% Core (17–20 µm)",
  "HG-05. Baby Roll / Bundling Hand (15 µm)"
];

function getDefaultStdRollsForCategory(catCode) {
  return String(catCode || "HG").toUpperCase() === "MG" ? 3 : 6;
}

function normalizeLayerKey(lk) {
  return String(lk || "3L").toUpperCase().includes("5") ? "5L" : "3L";
}

function makeCartonPrefix(name, fallbackIdx = 1, categoryOverride = null, layerKey = "3L") {
  const lk = normalizeLayerKey(layerKey);
  const codeMatch = String(name || "").match(/^([A-Z]{2,4})-?(\d{2})/i);
  if (codeMatch) return `SUR-${codeMatch[1].toUpperCase()}${codeMatch[2]}-${lk}`;
  const cat = String(categoryOverride || inferCategoryFromName(name) || "HG").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3) || "HG";
  return `SUR-${cat}${String(Math.max(1, parseInt(fallbackIdx, 10) || 1)).padStart(2, "0")}-${lk}`;
}

function formatLabelTitle(productName) {
  return String(productName || "").replace(/^[A-Z]{2,4}-\d{2}\.\s*/i, "").trim() || String(productName || "");
}

function estimateNettPerRollForProduct(prodName, category = null, thicknessOverride = null) {
  const cat = String(category || inferCategoryFromName(prodName)).toUpperCase();
  const mVal = Number(thicknessOverride) > 0 ? Number(thicknessOverride) : parseMicronFromProduct(prodName);
  if (cat === "MG") return 15.0;
  if (String(prodName || "").toLowerCase().includes("baby")) return 0.95;
  return +((mVal * 500 * 300 * 0.918) / 1000000).toFixed(2);
}

function buildDefaultCartonDb() {
  const names = new Set([...PRODUCT_CATALOG, ...MARKET_FORMULA_PRESETS.map((p) => p.name)]);
  const usedPrefix = new Set();
  const list = [];
  let idx = 1;
  names.forEach((prodName) => {
    const cat = inferCategoryFromName(prodName);
    const stdRolls = getDefaultStdRollsForCategory(cat);
    const nettPerRoll = estimateNettPerRollForProduct(prodName, cat);
    ["3L", "5L"].forEach((lk) => {
      let prefix = makeCartonPrefix(prodName, idx, cat, lk);
      while (usedPrefix.has(prefix)) { prefix = `${prefix.replace(/-[35]L$/i, "")}${idx}-${lk}`; idx++; }
      usedPrefix.add(prefix);
      list.push({ id: prefix, prefix, layerKey: lk, category: cat, product: prodName, stdRolls, nettPerRoll, updatedAt: idx });
      idx++;
    });
  });
  return list;
}

const DEFAULT_PACKAGING_BY_PRODUCT = {
  "HG-01. Standar Hand Wrap": { rollsPerCarton: 6, cartonPrice: 12000, corePrice: 2200, deliveryRollsMo: 18000 },
  "HG-03. Thin Down-Gauge Hand (10–12 µm)": { rollsPerCarton: 6, cartonPrice: 12000, corePrice: 2200, deliveryRollsMo: 9000 },
  "MG-01. Standard Machine Wrap 150–200% (20–23 µm)": { rollsPerCarton: 3, cartonPrice: 15000, corePrice: 5500, deliveryRollsMo: 2400 },
  "MG-02. Power Pre-Stretch 250% (20–23 µm)": { rollsPerCarton: 3, cartonPrice: 15000, corePrice: 5500, deliveryRollsMo: 1800 },
  "EC-01. Economy Filler 10% Core (17–20 µm)": { rollsPerCarton: 6, cartonPrice: 11500, corePrice: 2000, deliveryRollsMo: 10000 },
  "HG-05. Baby Roll / Bundling Hand (15 µm)": { rollsPerCarton: 6, cartonPrice: 13500, corePrice: 1100, deliveryRollsMo: 15000 }
};

const DEFAULT_DIRECT_ROLES = [
  { key: "coord", label: "Shift Coordinator", tier: "HL2", customRate: 131250, note: "Tarif Koordinator / Shift (Auto dari Daily Report)" },
  { key: "operator", label: "Machine Operator", tier: "HL1", customRate: 109500, note: "Tarif Operator / Shift (Auto dari Daily Report)" },
  { key: "helper", label: "Helper / Packing Crew", tier: "OS", customRate: 94500, note: "Tarif Helper / Shift (Auto dari Daily Report)" }
];

const DEFAULT_INDIRECT_ROLES = [
  { id: "ind_prod_staff", role: "Production Staff & Planner", scope: "PROD", tier: "CUSTOM", customSalary: 5000000 },
  { id: "ind_millhead", role: "Millhead / Plant Manager", scope: "FACTORY", tier: "CUSTOM", customSalary: 10000000 },
  { id: "ind_ppic", role: "PPIC & Warehouse Staff", scope: "FACTORY", tier: "HL1", customSalary: 2847000 },
  { id: "ind_qc", role: "QC / Lab Staff", scope: "FACTORY", tier: "HL1", customSalary: 2847000 },
  { id: "ind_admin", role: "Admin & GA", scope: "FACTORY", tier: "HL1", customSalary: 2847000 }
];

const DEFAULT_CUSTOMER_MARGINS = [
  { id: "CVT - PT. Sun Paper Source|ALL", customer: "CVT - PT. Sun Paper Source", product: "ALL", minMarginPct: 14, maxMarginPct: 17, marginPct: 17, notes: "Internal Converting Contract", updatedAt: 1 },
  { id: "PM - PT. Sun Paper Source|ALL", customer: "PM - PT. Sun Paper Source", product: "ALL", minMarginPct: 14, maxMarginPct: 17, marginPct: 17, notes: "Paper Mill Internal Rate", updatedAt: 2 },
  { id: "PT Maju Logistik Nusantara|ALL", customer: "PT Maju Logistik Nusantara", product: "ALL", minMarginPct: 14, maxMarginPct: 20, marginPct: 18, notes: "Regular pallet wrap range", updatedAt: 3 }
];

const DEFAULT_CUSTOMER_ADDRESSES = [
  { id: "CVT - PT. Sun Paper Source", customer: "CVT - PT. Sun Paper Source", alamat: "Kawasan Ngoro Industri Persada Blok E-1, Ngoro, Mojokerto", kirimKe: "Gudang Converting PT. Sun Paper Source, Dock 2, Ngoro, Mojokerto", pic: "Receiving Converting", notes: "Internal Converting", updatedAt: 1 },
  { id: "PM - PT. Sun Paper Source", customer: "PM - PT. Sun Paper Source", alamat: "Kawasan Ngoro Industri Persada Blok E-2, Ngoro, Mojokerto", kirimKe: "Gudang Paper Mill PT. Sun Paper Source, Ngoro, Mojokerto", pic: "Receiving Paper Mill", notes: "Internal Paper Mill", updatedAt: 2 },
  { id: "PT Maju Logistik Nusantara", customer: "PT Maju Logistik Nusantara", alamat: "Jl. Rungkut Industri Raya No. 45, Surabaya", kirimKe: "Gudang Logistik Rungkut Dock B, Surabaya", pic: "Bagian Gudang", notes: "Jam buka 08:00–16:00", updatedAt: 3 }
];

const DEFAULT_MKT_JOB_ORDERS = [
  { id: "4100085971", spk: "4100085971", poDate: "2026-12-28", dueDate: "2027-01-11", customer: "PT. Sun Paper Source (SUN LOKAL)", category: "HG", product: "HG-01. Standar Hand Wrap", layer: "3L", specMode: "length", micron: 12, width: 500, length: 300, qtyRolls: 1500, grossRoll: 2.00, coreRoll: 0.35, readyFgRolls: 0, needProdRolls: 1500, status: "FULL — SENT TO PPIC", isCanceled: false, notes: "SUN LOKAL | 03.11.08.0082 STRETCH FILM 12 MIKRON 50 CM 300 M | Harga Rp 58.500/Roll", updatedAt: 1 }
];

const DEFAULT_JOB_ORDERS = [
  { id: "4100085971", spk: "4100085971", poDate: "2026-12-28", customer: "PT. Sun Paper Source (SUN LOKAL)", category: "HG", product: "HG-01. Standar Hand Wrap", layer: "3L", line: "Line 1", specMode: "length", micron: 12, width: 500, length: 300, orderRolls: 1500, fgReadyRolls: 0, qtyRolls: 1500, grossRoll: 2.00, coreRoll: 0.35, plannedShifts: 3, minShifts: 3, scheduleDate: "2027-01-04", scheduleShift: 1, finishDate: "2027-01-04", finishShift: 3, dueDate: "2027-01-11", priorityOrder: 1, isScheduled: true, isCanceled: false, source: "MARKETING", notes: "SUN LOKAL | 03.11.08.0082 STRETCH FILM 12 MIKRON 50 CM 300 M", updatedAt: 1 }
];

const DEFAULT_WASTE_THEORY = [];

const DEFAULT_INVENTORY = [
  { id: "rm__RM-C4-01", type: "rm", code: "RM-C4-01", name: "LLDPE C4 (Butene)", category: "Base Resin", supplier: "PT Chandra Asri", qty: 10000, unit: "kg", minStock: 3000, price: 17500, updatedAt: 1 },
  { id: "rm__RM-ML-01", type: "rm", code: "RM-ML-01", name: "mLLDPE (Metallocene)", category: "Elastic & Puncture", supplier: "ExxonMobil", qty: 5000, unit: "kg", minStock: 1500, price: 21500, updatedAt: 2 },
  { id: "rm__RM-FL-01", type: "rm", code: "RM-FL-01", name: "Filler CaCO3 / Oxo-Bio", category: "Filler Economy", supplier: "PT Mineral Jaya", qty: 1000, unit: "kg", minStock: 500, price: 9500, updatedAt: 3 },
  { id: "aux__AUX-CL-01", type: "aux", code: "AUX-CL-01", name: "Cling Masterbatch / PIB", category: "Additive Film", supplier: "PT Poly Additif", qty: 500, unit: "kg", minStock: 150, price: 24500, updatedAt: 4 },
  { id: "aux__AUX-CR-01", type: "aux", code: "AUX-CR-01", name: "Paper Core 2\" (ID 51mm × 515mm)", category: "Paper Core", supplier: "PT Core Indo", qty: 9200, unit: "pcs", minStock: 3000, price: 2200, updatedAt: 5 },
  { id: "aux__AUX-CT-01", type: "aux", code: "AUX-CT-01", name: "Carton Box Hand Roll (6 Rolls)", category: "Packaging", supplier: "PT Karton Jaya", qty: 1200, unit: "pcs", minStock: 500, price: 12000, updatedAt: 6 },
  { id: "tech__SP-SCR-40", type: "tech", code: "SP-SCR-40", name: "Screen Changer Mesh 40/80/40", category: "Wearpart", supplier: "Extruder A/B/C", qty: 35, unit: "pcs", minStock: 20, price: 85000, updatedAt: 7 },
  { id: "tech__SP-HTR-65", type: "tech", code: "SP-HTR-65", name: "Ceramic Band Heater Ø65mm 220V", category: "Sparepart", supplier: "Rack T-04", qty: 4, unit: "pcs", minStock: 4, price: 420000, updatedAt: 8 },
  { id: "tech__SP-BLD-01", type: "tech", code: "SP-BLD-01", name: "Slitter Blade Edge Trim", category: "Wearpart", supplier: "Winder Area", qty: 120, unit: "pcs", minStock: 50, price: 18500, updatedAt: 9 }
];

const DEFAULT_WH_TX = [
  { id: "BBM-RM-1230-01", warehouse: "rm", direction: "BBM", date: "2026-12-30", docNo: "BBM-RM-1230-01", code: "RM-C4-01", name: "LLDPE C4 (Butene)", supplier: "PT Chandra Asri", alamat: "Kawasan Industri Cilegon", kota: "Cilegon", noOp: "OP-22612085", noOpb: "OPB-22612067", tglJt: "30 Hari", discount: 0, biayaLain: 0, spk: "", line: "", qty: 0, unit: "kg", price: 17500, notes: "Saldo awal gudang 10.000 kg", updatedAt: 1 }
];

const DEFAULT_FG_SJ = [];

const DEFAULT_MAINT_BBK = [
  { id: "BBK-1216-01", bbkNo: "BBK-1216-01", date: "2026-12-16", line: "Line 1", code: "SP-SCR-40", name: "Screen Changer Mesh 40/80/40", category: "Wearpart", qty: 3, unit: "pcs", price: 85000, notes: "Screen pack change Extruder A/B/C — Mech Team", updatedAt: 1 }
];

const DEFAULT_MAINT_SCHEDULES = [
  { id: "PM-L1-01", line: "Line 1", task: "Screen pack & Die lip cleaning + thermocouple check", type: "Preventive", freq: "Weekly", lastDate: "2026-12-24", nextDate: "2026-12-31", pic: "Mech & Elec Team", status: "SCHEDULED", updatedAt: 1 },
  { id: "PM-UT-01", line: "Chiller & Compressor", task: "Auto-drain check & condenser coil cleaning", type: "Preventive", freq: "Bi-Weekly", lastDate: "2026-12-18", nextDate: "2027-01-01", pic: "Utility Team", status: "SCHEDULED", updatedAt: 2 }
];

/* ============================================================================
   NORMALIZERS, EFFECTIVE-DATE PRICE SNAPSHOTS & CUSTOMER ADDRESS LOOKUP
============================================================================ */
function cloneMatrix(src) {
  const out = {};
  const legacyC6 = Array.isArray(src?.c6) ? src.c6.map((v) => Number(v) || 0) : [0, 0, 0];
  RESIN_LIST.forEach((r) => {
    const arr = Array.isArray(src?.[r.key]) ? src[r.key] : [0, 0, 0];
    out[r.key] = [Number(arr[0]) || 0, Number(arr[1]) || 0, Number(arr[2]) || 0];
  });
  for (let i = 0; i < 3; i++) {
    if (legacyC6[i] > 0) {
      out.c4[i] = +(out.c4[i] + legacyC6[i] * 0.55).toFixed(4);
      out.mlldpe[i] = +(out.mlldpe[i] + legacyC6[i] * 0.45).toFixed(4);
    }
  }
  return out;
}

function inferCategoryFromName(name) {
  const s = String(name || "").toLowerCase();
  if (s.startsWith("mg") || s.includes("machine") || s.includes("pre-stretch") || s.includes("heavy pallet")) return "MG";
  if (s.startsWith("ec") || s.includes("economy") || s.includes("filler") || s.includes("light-duty") || s.includes("oxo")) return "EC";
  return "HG";
}

function getCategoryMeta(code) {
  const c = String(code || "HG").toUpperCase();
  return (state?.productCategories || DEFAULT_PRODUCT_CATEGORIES).find((x) => x.code.toUpperCase() === c) || { code: c, label: c, isDefault: false };
}

function getCategoryPillClass(code) {
  const c = String(code || "HG").toUpperCase();
  return c === "HG" ? "pill-cat-hg" : c === "MG" ? "pill-cat-mg" : c === "EC" ? "pill-cat-ec" : "pill-cat-custom";
}

function buildDefaultCatalog() {
  const list = [];
  MARKET_FORMULA_PRESETS.forEach((p, idx) => {
    list.push({ id: `3L|${p.name}`, name: p.name, category: p.category, layerKey: "3L", layerLabel: "3 Layer (ABC)", source: "Industry Standard", shares: [0.25, 0.50, 0.25], matrix: cloneMatrix(p.matrix), thickness: p.thickness, lineSpeed: p.lineSpeed, updatedAt: 10 + idx });
    list.push({ id: `5L|${p.name}`, name: p.name, category: p.category, layerKey: "5L", layerLabel: "5 Layer (CABAC)", source: "Industry Standard", shares: [0.223, 0.554, 0.223], matrix: cloneMatrix(p.matrix), thickness: p.thickness, lineSpeed: p.lineSpeed, updatedAt: 100 + idx });
  });
  return list;
}

function parseMicronFromProduct(productName) {
  const pLow = String(productName || "").trim().toLowerCase();
  try {
    if (state && Array.isArray(state.catalog)) {
      const catMatch = state.catalog.find((c) => c?.name && c.name.toLowerCase() === pLow && !state.deletedCatalogIds?.includes(c.id));
      if (catMatch && Number(catMatch.thickness) > 0) return Math.round(Number(catMatch.thickness));
    }
  } catch (_) {}
  const preset = MARKET_FORMULA_PRESETS.find((p) => p.name.toLowerCase() === pLow);
  if (preset && Number(preset.thickness) > 0) return Math.round(Number(preset.thickness));
  const m = String(productName || "").match(/(\d+(?:\.\d+)?)\s*(?:µm|um|mikron|micron)/i);
  return m ? Math.round(parseFloat(m[1])) : 17;
}

function buildCurrentCostSnapshot(effectiveDate = null, note = "") {
  const effDate = String(effectiveDate || document.getElementById("hppEffectiveDate")?.value || getLocalTodayStr()).slice(0, 10);
  const resinPrices = Object.fromEntries(RESIN_LIST.map((r) => [r.key, Math.max(0, Number(r.price) || 0)]));
  return {
    effectiveDate: effDate,
    note: String(note || "").trim(),
    updatedAt: Date.now(),
    resinPrices,
    plnRate: Number(state.hpp.plnRate) || 1160,
    hoursMonth: Number(state.hpp.hoursMonth) || 572,
    fallbackKwhKg: Math.max(0.05, Number(state.hpp.fallbackKwhKg) || 0.45),
    laborRates: JSON.parse(JSON.stringify(state.hpp.laborRates || { os: 94500, hl1: 109500, hl2: 131250, custom: 150000 })),
    directRoles: JSON.parse(JSON.stringify(state.hpp.directRoles || DEFAULT_DIRECT_ROLES)),
    indirectRoles: JSON.parse(JSON.stringify(state.hpp.indirectRoles || DEFAULT_INDIRECT_ROLES)),
    deprMonth: Number(state.hpp.deprMonth) || 0,
    overheadMonth: Number(state.hpp.overheadMonth) || 0,
    includePackaging: !!state.hpp.includePackaging,
    packagingByProduct: JSON.parse(JSON.stringify(state.hpp.packagingByProduct || DEFAULT_PACKAGING_BY_PRODUCT))
  };
}

function normalizePriceSnapshot(snap) {
  const effDate = String(snap?.effectiveDate || getLocalTodayStr()).slice(0, 10);
  const rp = {};
  RESIN_LIST.forEach((r) => {
    const v = Number(snap?.resinPrices?.[r.key]);
    rp[r.key] = Number.isFinite(v) && v >= 0 ? v : r.price;
  });
  return {
    effectiveDate: effDate,
    note: String(snap?.note || "").trim(),
    updatedAt: Number(snap?.updatedAt) || Date.now(),
    resinPrices: rp,
    plnRate: Number(snap?.plnRate) > 0 ? Number(snap.plnRate) : (Number(state?.hpp?.plnRate) || 1160),
    hoursMonth: Number(snap?.hoursMonth) > 0 ? Number(snap.hoursMonth) : 572,
    fallbackKwhKg: Number(snap?.fallbackKwhKg) > 0 ? Number(snap.fallbackKwhKg) : 0.45,
    laborRates: { os: 94500, hl1: 109500, hl2: 131250, custom: 150000, ...(snap?.laborRates || {}) },
    directRoles: Array.isArray(snap?.directRoles) && snap.directRoles.length ? JSON.parse(JSON.stringify(snap.directRoles)) : JSON.parse(JSON.stringify(DEFAULT_DIRECT_ROLES)),
    indirectRoles: Array.isArray(snap?.indirectRoles) && snap.indirectRoles.length ? snap.indirectRoles.map((it) => ({ ...it, scope: inferIndirectScope(it) })) : JSON.parse(JSON.stringify(DEFAULT_INDIRECT_ROLES)),
    deprMonth: Number.isFinite(Number(snap?.deprMonth)) ? Number(snap.deprMonth) : 65000000,
    overheadMonth: Number.isFinite(Number(snap?.overheadMonth)) ? Number(snap.overheadMonth) : 5000000,
    includePackaging: snap?.includePackaging !== undefined ? !!snap.includePackaging : true,
    packagingByProduct: { ...JSON.parse(JSON.stringify(DEFAULT_PACKAGING_BY_PRODUCT)), ...(snap?.packagingByProduct || {}) }
  };
}

function getSortedPriceHistory() {
  const list = Array.isArray(state?.hpp?.priceHistory) ? state.hpp.priceHistory : [];
  return list.map((s) => normalizePriceSnapshot(s)).sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate));
}

function getCostSnapshotForDate(dateStr) {
  const sorted = getSortedPriceHistory();
  if (!sorted.length) return buildCurrentCostSnapshot(dateStr || getLocalTodayStr());
  const target = String(dateStr || getLocalTodayStr()).slice(0, 10);
  let chosen = sorted[0];
  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i].effectiveDate <= target) chosen = sorted[i];
    else break;
  }
  return chosen;
}

function upsertCurrentToPriceHistory(effectiveDate = null, note = null) {
  const effDate = String(effectiveDate || document.getElementById("hppEffectiveDate")?.value || getLocalTodayStr()).slice(0, 10);
  if (!Array.isArray(state.hpp.priceHistory)) state.hpp.priceHistory = [];
  const existingIdx = state.hpp.priceHistory.findIndex((s) => String(s.effectiveDate || "").slice(0, 10) === effDate);
  const existingNote = existingIdx >= 0 ? (state.hpp.priceHistory[existingIdx].note || "") : "";
  const finalNote = (note !== null && note !== undefined && String(note).trim() !== "") ? String(note).trim() : (existingNote || `Berlaku mulai ${effDate}`);
  const snap = buildCurrentCostSnapshot(effDate, finalNote);
  if (existingIdx >= 0) state.hpp.priceHistory[existingIdx] = snap;
  else state.hpp.priceHistory.push(snap);
  state.hpp.priceHistory.sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate));
  return snap;
}

function getTierDailyRate(tier, customRate = 0, ratesObj = null) {
  const rates = ratesObj || state?.hpp?.laborRates || { os: 94500, hl1: 109500, hl2: 131250, custom: 150000 };
  const tKey = String(tier || "OS").toUpperCase();
  if (tKey === "OS") return Number(rates.os) || 94500;
  if (tKey === "HL1") return Number(rates.hl1) || 109500;
  if (tKey === "HL2") return Number(rates.hl2) || 131250;
  return Number(customRate) || Number(rates.custom) || 150000;
}

function getDirectRoleRate(roleKey, snap = null) {
  const list = snap?.directRoles || state?.hpp?.directRoles || DEFAULT_DIRECT_ROLES;
  const rates = snap?.laborRates || state?.hpp?.laborRates;
  const found = list.find((r) => r.key === roleKey) || DEFAULT_DIRECT_ROLES.find((r) => r.key === roleKey);
  return found ? getTierDailyRate(found.tier, found.customRate, rates) : getTierDailyRate("OS", 0, rates);
}

function inferIndirectScope(item) {
  if (item?.scope === "PROD" || item?.scope === "FACTORY") return item.scope;
  const r = String(item?.role || "").toLowerCase();
  return (r.includes("produksi") || r.includes("production")) && !r.includes("millhead") ? "PROD" : "FACTORY";
}

function getIndirectRoleMonthlyCost(item, ratesObj = null) {
  const tKey = String(item?.tier || "CUSTOM").toUpperCase();
  if (tKey === "OS" || tKey === "HL1" || tKey === "HL2") return getTierDailyRate(tKey, 0, ratesObj) * WORK_DAYS_MONTH;
  return Math.max(0, Number(item?.customSalary) || 0);
}

function getTotalIndirectMonthly(scopeFilter = "ALL", snap = null) {
  const list = snap?.indirectRoles || state?.hpp?.indirectRoles || DEFAULT_INDIRECT_ROLES;
  const rates = snap?.laborRates || state?.hpp?.laborRates;
  let totalMonth = 0;
  list.forEach((it) => {
    const sc = inferIndirectScope(it);
    if (scopeFilter === "ALL" || sc === scopeFilter) totalMonth += getIndirectRoleMonthlyCost(it, rates);
  });
  return { totalMonth };
}

function getActivePricingMode() {
  if (currentUserRole === "ADMIN") return state?.hpp?.pricingMode === "markup" ? "markup" : "margin";
  return state?.mktPriceIndex?.pricingMode === "markup" ? "markup" : (state?.hpp?.pricingMode === "markup" ? "markup" : "margin");
}

function calcSellingPriceFromHpp(hppVal, pctVal, modeOverride = null) {
  const mode = modeOverride || getActivePricingMode();
  const hpp = Math.max(0, Number(hppVal) || 0);
  const pct = Math.min(90, Math.max(0, Number(pctVal) || 0));
  if (mode === "markup") return hpp * (1 + pct / 100);
  const frac = Math.min(0.95, pct / 100);
  return frac < 0.99 ? hpp / (1 - frac) : hpp;
}

function normalizeCustomerMargin(cm) {
  const customer = String(cm?.customer || "").trim();
  const product = String(cm?.product || "ALL").trim() || "ALL";
  const id = String(cm?.id || `${customer}|${product}`);
  const legacyM = Number(cm?.marginPct);
  let minM = cm?.minMarginPct !== undefined && cm?.minMarginPct !== null && cm?.minMarginPct !== "" ? Number(cm.minMarginPct) : (Number.isFinite(legacyM) ? Math.max(0, legacyM - 3) : 10);
  let maxM = cm?.maxMarginPct !== undefined && cm?.maxMarginPct !== null && cm?.maxMarginPct !== "" ? Number(cm.maxMarginPct) : (Number.isFinite(legacyM) ? legacyM : 20);
  minM = Math.min(80, Math.max(0, Number.isFinite(minM) ? minM : 10));
  maxM = Math.min(80, Math.max(minM, Number.isFinite(maxM) ? maxM : minM));
  const midM = Number.isFinite(legacyM) && legacyM >= minM && legacyM <= maxM ? legacyM : maxM;
  return {
    _id: cm?._id || makeSafeDocId(id), id, customer, product,
    minMarginPct: minM, maxMarginPct: maxM, marginPct: midM,
    notes: String(cm?.notes || "").trim(), updatedAt: Number(cm?.updatedAt) || Date.now()
  };
}

function normalizeCustomerAddress(ca) {
  const customer = String(ca?.customer || "").trim();
  const id = String(ca?.id || customer);
  const alamat = String(ca?.alamat || "").trim();
  const kirimKe = String(ca?.kirimKe || alamat || "").trim();
  return {
    _id: ca?._id || makeSafeDocId(id),
    id, customer, alamat, kirimKe,
    pic: String(ca?.pic || "").trim(),
    notes: String(ca?.notes || "").trim(),
    updatedAt: Number(ca?.updatedAt) || Date.now()
  };
}

function resolveCustomerAddress(customerName) {
  const key = String(customerName || "").trim().toLowerCase();
  if (!key) return { alamat: "-", kirimKe: "-" };
  const found = (state.customerAddressesList || []).map((c) => normalizeCustomerAddress(c)).find((c) => c.customer.toLowerCase() === key);
  if (found && (found.alamat || found.kirimKe)) {
    return { alamat: found.alamat || "-", kirimKe: found.kirimKe || found.alamat || "-" };
  }
  const legacyPub = state.customerAddresses?.[key];
  if (legacyPub && (legacyPub.alamat || legacyPub.kirimKe)) {
    return { alamat: legacyPub.alamat || "-", kirimKe: legacyPub.kirimKe || legacyPub.alamat || "-" };
  }
  return { alamat: "-", kirimKe: "-" };
}

function resolveMarginRange(customer, product) {
  const cKey = String(customer || "").trim().toLowerCase(), pKey = String(product || "").trim().toLowerCase();
  const rules = state.customerMargins || [];
  if (cKey && cKey !== "default") {
    const exact = rules.find((r) => r.customer.toLowerCase() === cKey && r.product.toLowerCase() === pKey);
    if (exact) return { minMarginPct: exact.minMarginPct, maxMarginPct: exact.maxMarginPct, source: `${exact.customer} (${exact.product})` };
    const custAll = rules.find((r) => r.customer.toLowerCase() === cKey && r.product.toUpperCase() === "ALL");
    if (custAll) return { minMarginPct: custAll.minMarginPct, maxMarginPct: custAll.maxMarginPct, source: `${custAll.customer} (All Products)` };
  }
  const defMin = Number.isFinite(Number(state.hpp?.defaultMinMarginPct)) ? Number(state.hpp.defaultMinMarginPct) : 10;
  const defMax = Number.isFinite(Number(state.hpp?.defaultMaxMarginPct)) ? Math.max(defMin, Number(state.hpp.defaultMaxMarginPct)) : Math.max(defMin, 20);
  return { minMarginPct: defMin, maxMarginPct: defMax, source: state.lang === "id" ? "Acuan Standar Direktur" : "Director Standard Reference" };
}

function resolveMarginPct(customer, product, jobOrderMarginOverride = null) {
  if (jobOrderMarginOverride !== null && jobOrderMarginOverride !== undefined && jobOrderMarginOverride !== "") {
    const ov = Number(jobOrderMarginOverride);
    if (Number.isFinite(ov) && ov >= 0) return Math.min(80, ov);
  }
  return resolveMarginRange(customer, product).maxMarginPct;
}

function normalizeCartonDbItem(item) {
  const product = String(item?.product || PRODUCT_CATALOG[0]).trim();
  const category = String(item?.category || inferCategoryFromName(product)).toUpperCase();
  const inferredLk = String(item?.prefix || item?.id || "").toUpperCase().includes("-5L") ? "5L" : "3L";
  const layerKey = normalizeLayerKey(item?.layerKey || inferredLk);
  const prefix = String(item?.prefix || item?.id || makeCartonPrefix(product, 1, category, layerKey)).trim().toUpperCase().replace(/[^A-Z0-9\-]/g, "");
  const id = String(item?.id || prefix);
  const stdRolls = Math.max(1, parseInt(item?.stdRolls, 10) || getDefaultStdRollsForCategory(category));
  const nettPerRoll = Math.max(0.05, Number(item?.nettPerRoll) || estimateNettPerRollForProduct(product, category));
  return { _id: item?._id || makeSafeDocId(id), id, prefix, layerKey, category, product, stdRolls, nettPerRoll, updatedAt: Number(item?.updatedAt) || Date.now() };
}

function getCartonRollTiers(stdRolls = 6) {
  const tiers = [1, 2, 3, 4, 5, 6];
  const s = Math.max(1, parseInt(stdRolls, 10) || 6);
  if (s > 6 && !tiers.includes(s)) tiers.push(s);
  return tiers;
}

function makeCartonRollBarcode(prefix, rollsCount) {
  return `${String(prefix || "SUR").trim().toUpperCase()}-${Math.max(1, parseInt(rollsCount, 10) || 1)}R`;
}

function resolveBarcodeFromCartonDb(rawCode) {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) return null;
  const match = code.match(/^(.+)-(\d+)R$/i);
  if (match) {
    const pref = match[1].toUpperCase();
    const rolls = Math.max(1, parseInt(match[2], 10) || 1);
    const ctn = (state.cartonDb || []).map((c) => normalizeCartonDbItem(c)).find((c) => c.prefix.toUpperCase() === pref);
    if (ctn) {
      return {
        code: makeCartonRollBarcode(ctn.prefix, rolls), prefix: ctn.prefix, layerKey: ctn.layerKey,
        product: ctn.product, category: ctn.category,
        rollsPerUnit: rolls, stdRolls: ctn.stdRolls, isStd: rolls === ctn.stdRolls,
        type: rolls === ctn.stdRolls ? "CARTON_STD" : "CARTON_ECER", nettPerRoll: ctn.nettPerRoll
      };
    }
  }
  return null;
}

function parseCrewArray(arrField, stringField) {
  if (Array.isArray(arrField)) return arrField.map((s) => String(s || "").trim()).filter(Boolean);
  return String(stringField || "").split(/[,;&\n]+/).map((s) => s.trim()).filter((s) => s && s !== "-");
}

function defaultShiftTimes(shift) {
  const s = parseInt(shift, 10) || 1;
  if (s === 2) return ["15:00", "23:00"];
  if (s === 3) return ["23:00", "07:00"];
  return ["07:00", "15:00"];
}

function normalizeDailyReport(r) {
  const product = String(r?.product || PRODUCT_CATALOG[0]).trim();
  const thickness = Number(r?.thickness) > 0 ? Number(r.thickness) : parseMicronFromProduct(product);
  const width = Number(r?.width) > 0 ? Number(r.width) : 500;
  const length = Number(r?.length) > 0 ? Number(r.length) : (thickness >= 20 ? 1500 : 300);
  const qty = Number(r?.qty) || 0;
  const shift = parseInt(r?.shift, 10) || 1;
  const [defStart, defEnd] = defaultShiftTimes(shift);
  const timeStart = String(r?.timeStart || defStart).trim();
  const timeEnd = String(r?.timeEnd || defEnd).trim();
  const ppicAccStatus = String(r?.ppicAccStatus || "PENDING").toUpperCase();
  const ppicAccQty = Number.isFinite(Number(r?.ppicAccQty)) ? Math.max(0, Number(r.ppicAccQty)) : null;

  const operators = parseCrewArray(r?.operators, r?.op);
  const helpers = parseCrewArray(r?.helpers, r?.helper);
  const coordCount = (r?.coord && String(r.coord).trim() !== "-") ? 1 : 0;
  const directOps = coordCount + operators.length + helpers.length;

  const kwhStart = (r?.kwhStart !== undefined && r?.kwhStart !== null && r?.kwhStart !== "" && Number.isFinite(Number(r.kwhStart))) ? Number(r.kwhStart) : null;
  const kwhEnd = (r?.kwhEnd !== undefined && r?.kwhEnd !== null && r?.kwhEnd !== "" && Number.isFinite(Number(r.kwhEnd))) ? Number(r.kwhEnd) : null;
  let kwhReal = (r?.kwhReal !== undefined && r?.kwhReal !== null && r?.kwhReal !== "" && Number.isFinite(Number(r.kwhReal))) ? Math.max(0, Number(r.kwhReal)) : null;
  if ((kwhReal === null || kwhReal === 0) && kwhStart !== null && kwhEnd !== null && kwhEnd >= kwhStart) kwhReal = +(kwhEnd - kwhStart).toFixed(2);

  const ordDt = Number(r?.ordDt) || 0;
  const mpDt = Number(r?.mpDt) || 0;
  const extDt = Number(r?.extDt) || 0;
  const otherDt = Number(r?.otherDt) > 0 ? Number(r.otherDt) : (ordDt + mpDt + extDt);

  return {
    ...r,
    date: String(r?.date || "").trim(), line: String(r?.line || "Line 1").trim(), shift, timeStart, timeEnd,
    coord: String(r?.coord || "-").trim(), operators, helpers,
    op: operators.length ? operators.join(", ") : "-", helper: helpers.length ? helpers.join(", ") : "-", directOps,
    spk: String(r?.spk || "-").trim(), dueDate: String(r?.dueDate || "").trim(),
    product, thickness, width, length,
    gross: Number(r?.gross) || 0, core: Number(r?.core) || 0, qty,
    waste: Number(r?.waste) || 0, wasteSupport: Math.max(0, Number(r?.wasteSupport) || 0),
    runtime: Number(r?.runtime) || 0, procLt: Number(r?.procLt) || 0, coLt: Number(r?.coLt) || 0, maintDt: Number(r?.maintDt) || 0,
    ordDt: otherDt, mpDt: 0, extDt: 0, otherDt,
    kwhStart, kwhEnd, kwhReal, coeff: Number(r?.coeff) || 0.45, problem: String(r?.problem || "Normal operation"),
    ppicAccStatus: ppicAccStatus === "ACC" ? "ACC" : "PENDING", ppicAccQty, ppicAccAt: r?.ppicAccAt || null
  };
}

function normalizeWasteTheory(w) {
  const spk = String(w?.spk || "").trim();
  const id = String(w?.id || (spk ? `WT-${spk}` : `WT-${Date.now()}`));
  const wipStartKg = Math.max(0, Number(w?.wipStartKg) || 0);
  const bonRmKg = Math.max(0, Number(w?.bonRmKg) || 0);
  const bonAuxKg = Math.max(0, Number(w?.bonAuxKg) || 0);
  const outputKg = Math.max(0, Number(w?.outputKg) || 0);
  const wipEndKg = Math.max(0, Number(w?.wipEndKg) || 0);
  const nettInputKg = wipStartKg + bonRmKg + bonAuxKg - wipEndKg;
  const wasteKg = nettInputKg - outputKg;
  const wastePct = nettInputKg > 0 ? wasteKg / nettInputKg : 0;
  return {
    _id: w?._id || makeSafeDocId(id), id, date: String(w?.date || getLocalTodayStr()).trim(), spk: spk || "-",
    line: String(w?.line || "Line 1").trim(), product: String(w?.product || PRODUCT_CATALOG[0]).trim(),
    wipStartKg, bonRmKg, bonAuxKg, outputKg, wipEndKg, nettInputKg, wasteKg, wastePct,
    notes: String(w?.notes || "").trim(), updatedAt: Number(w?.updatedAt) || Date.now()
  };
}

function normalizeWhTx(tx, forcedWh = null, forcedDir = null) {
  const warehouse = String(forcedWh || tx?.warehouse || "rm").toLowerCase();
  const direction = String(forcedDir || tx?.direction || "BBM").toUpperCase() === "BBK" ? "BBK" : "BBM";
  const docNo = String(tx?.docNo || tx?.id || "").trim() || `${direction}-${warehouse.toUpperCase()}-${Date.now().toString().slice(-6)}`;
  const id = String(tx?.id || `${warehouse}_${direction}_${docNo}`);
  const qty = Math.max(0, Number(tx?.qty) || 0);
  const price = Math.max(0, Number(tx?.price) || 0);
  const discount = direction === "BBK" ? 0 : Math.max(0, Number(tx?.discount) || 0);
  const biayaLain = direction === "BBK" ? 0 : Math.max(0, Number(tx?.biayaLain) || 0);
  const defaultUnit = warehouse === "rm" ? "kg" : "pcs";
  return {
    _id: tx?._id || makeSafeDocId(id), id, warehouse, direction,
    date: String(tx?.date || getLocalTodayStr()).trim(), docNo,
    code: String(tx?.code || "-").trim(), name: String(tx?.name || tx?.code || "-").trim(),
    supplier: direction === "BBK" ? "" : String(tx?.supplier || "").trim(),
    alamat: direction === "BBK" ? "" : String(tx?.alamat || "").trim(),
    kota: direction === "BBK" ? "" : String(tx?.kota || "").trim(),
    noOp: direction === "BBK" ? "" : String(tx?.noOp || "").trim(),
    noOpb: direction === "BBK" ? "" : String(tx?.noOpb || "").trim(),
    tglJt: direction === "BBK" ? "" : String(tx?.tglJt || "").trim(),
    discount, biayaLain,
    spk: String(tx?.spk || "").trim(), line: String(tx?.line || (direction === "BBK" ? "Line 1" : "")).trim(),
    qty, unit: String(tx?.unit || defaultUnit).trim() || defaultUnit,
    price, totalCost: Math.max(0, qty * price - discount + biayaLain),
    notes: String(tx?.notes || "").trim(), updatedAt: Number(tx?.updatedAt) || Date.now()
  };
}

function normalizeFgSj(sj) {
  const sjNo = String(sj?.sjNo || sj?.id || "").trim() || `CT-${Date.now().toString().slice(-8)}`;
  const id = String(sj?.id || sjNo);
  const scans = Array.isArray(sj?.scans) ? sj.scans.map((s) => ({
    code: String(s?.code || "").trim(),
    product: String(s?.product || sj?.product || PRODUCT_CATALOG[0]).trim(),
    type: String(s?.type || "CARTON_STD").toUpperCase(),
    scanQty: Math.max(1, parseInt(s?.scanQty, 10) || 1),
    rollsPerUnit: Math.max(1, parseInt(s?.rollsPerUnit, 10) || 1),
    totalRolls: Math.max(0, parseInt(s?.totalRolls, 10) || ((parseInt(s?.scanQty, 10) || 1) * (parseInt(s?.rollsPerUnit, 10) || 1))),
    nettKg: Math.max(0, Number(s?.nettKg) || 0)
  })) : [];

  let crtQty = Number(sj?.crtQty) || 0;
  let ecrQty = Number(sj?.ecrQty) || 0;
  if (scans.length && crtQty === 0 && ecrQty === 0) scans.forEach((s) => { crtQty += s.scanQty; });

  return {
    _id: sj?._id || makeSafeDocId(id), id,
    date: String(sj?.date || getLocalTodayStr()).trim(), sjNo,
    spk: String(sj?.spk || "-").trim(), customer: String(sj?.customer || "-").trim(),
    piPo: String(sj?.piPo || "BY PO").trim(),
    alamat: String(sj?.alamat || "").trim(), kirimKe: String(sj?.kirimKe || sj?.alamat || "").trim(),
    noPol: String(sj?.noPol || sj?.vehicle || "-").trim(), expedisi: String(sj?.expedisi || "").trim(), noSeal: String(sj?.noSeal || "").trim(),
    product: String(sj?.product || PRODUCT_CATALOG[0]).trim(),
    crtQty, ecrQty, scans,
    qtyRolls: Math.max(0, parseInt(sj?.qtyRolls, 10) || 0), nettKg: Math.max(0, Number(sj?.nettKg) || 0),
    vehicle: String(sj?.noPol || sj?.vehicle || "-").trim(),
    notes: String(sj?.notes || "").trim(), updatedAt: Number(sj?.updatedAt) || Date.now()
  };
}

function normalizeMktJobOrder(mjo) {
  const spk = String(mjo?.spk || mjo?.id || "").trim(), product = String(mjo?.product || PRODUCT_CATALOG[0]).trim();
  const micron = Number(mjo?.micron) || parseMicronFromProduct(product);
  const specMode = String(mjo?.specMode || "length").toLowerCase() === "gross" ? "gross" : "length";
  const qtyRolls = Math.max(0, Number(mjo?.qtyRolls) || 0);
  const readyFgRolls = Math.min(qtyRolls, Math.max(0, Number(mjo?.readyFgRolls) || 0));
  const needProdRolls = Math.max(0, qtyRolls - readyFgRolls);
  const isCanceled = !!mjo?.isCanceled || String(mjo?.status || "").toUpperCase() === "CANCELED PO";

  let status = "FULL — SENT TO PPIC";
  if (isCanceled) status = "CANCELED PO";
  else if (needProdRolls === 0 && qtyRolls > 0) status = "READY STOCK";
  else if (readyFgRolls > 0 && needProdRolls > 0) status = "PARTIAL — SENT TO PPIC";

  return {
    _id: mjo?._id || makeSafeDocId(spk), id: spk, spk,
    poDate: String(mjo?.poDate || getLocalTodayStr()).trim(), dueDate: String(mjo?.dueDate || "").trim(),
    customer: String(mjo?.customer || "-").trim(), category: String(mjo?.category || inferCategoryFromName(product)).toUpperCase(),
    product, layer: normalizeLayerKey(mjo?.layer || "3L"),
    specMode, micron, width: Number(mjo?.width) || 500, length: Number(mjo?.length) || (micron >= 20 ? 1500 : 300),
    qtyRolls, grossRoll: Number(mjo?.grossRoll) || (micron >= 20 ? 16.0 : 2.0), coreRoll: Number(mjo?.coreRoll) || (micron >= 20 ? 1.2 : 0.35),
    readyFgRolls, needProdRolls, status, isCanceled, canceledAt: mjo?.canceledAt || null,
    notes: String(mjo?.notes || "").trim(), updatedAt: Number(mjo?.updatedAt) || Date.now()
  };
}

function normalizeJobOrder(jo) {
  const spk = String(jo?.spk || jo?.id || "").trim(), product = String(jo?.product || PRODUCT_CATALOG[0]).trim();
  const micron = Number(jo?.micron) || parseMicronFromProduct(product);
  const specMode = String(jo?.specMode || "length").toLowerCase() === "gross" ? "gross" : "length";
  const qtyRolls = Math.max(0, Number(jo?.qtyRolls) || 0), orderRolls = Math.max(qtyRolls, Number(jo?.orderRolls) || qtyRolls);
  const fgReadyRolls = Math.max(0, Number(jo?.fgReadyRolls) || 0);
  const scheduleDate = String(jo?.scheduleDate || "").trim();
  const isScheduled = jo?.isScheduled !== undefined ? !!jo.isScheduled : !!scheduleDate;
  const isCanceled = !!jo?.isCanceled || String(jo?.status || "").toUpperCase() === "CANCELED PO";
  const minShifts = Math.max(1, parseInt(jo?.minShifts, 10) || 1);
  const plannedShifts = Math.max(1, parseInt(jo?.plannedShifts, 10) || minShifts);
  return {
    _id: jo?._id || makeSafeDocId(spk), id: spk, spk,
    poDate: String(jo?.poDate || scheduleDate || getLocalTodayStr()).trim(),
    customer: String(jo?.customer || "-").trim(), category: String(jo?.category || inferCategoryFromName(product)).toUpperCase(),
    product, layer: normalizeLayerKey(jo?.layer || "3L"),
    line: String(jo?.line || "Line 1").trim(),
    specMode, micron, width: Number(jo?.width) || 500, length: Number(jo?.length) || (micron >= 20 ? 1500 : 300),
    orderRolls, fgReadyRolls, qtyRolls,
    grossRoll: Number(jo?.grossRoll) || (micron >= 20 ? 16.0 : 2.0), coreRoll: Number(jo?.coreRoll) || (micron >= 20 ? 1.2 : 0.35),
    minShifts, plannedShifts,
    scheduleDate, scheduleShift: parseInt(jo?.scheduleShift, 10) || 1,
    finishDate: String(jo?.finishDate || scheduleDate || "").trim(),
    finishShift: parseInt(jo?.finishShift, 10) || (parseInt(jo?.scheduleShift, 10) || 1),
    dueDate: String(jo?.dueDate || "").trim(),
    priorityOrder: Math.max(1, parseInt(jo?.priorityOrder, 10) || 99),
    isScheduled, isCanceled, canceledAt: jo?.canceledAt || null,
    rescheduleRequestedAt: jo?.rescheduleRequestedAt || null,
    source: String(jo?.source || "MANUAL").toUpperCase(),
    notes: String(jo?.notes || "").trim(), updatedAt: Number(jo?.updatedAt) || Date.now()
  };
}

function normalizeInvItem(item, forcedType = null) {
  const type = String(forcedType || item?.type || "rm").toLowerCase();
  const code = String(item?.code || "").trim() || `ITM-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const defaultUnit = type === "rm" ? "kg" : (type === "fg" ? "Rolls" : "pcs");
  const id = String(item?.id || `${type}__${code}`);
  return { _id: item?._id || makeSafeDocId(id), id, type, code, name: String(item?.name || code).trim(), category: String(item?.category || "-").trim(), supplier: String(item?.supplier || "-").trim(), qty: Number(item?.qty) || 0, unit: String(item?.unit || defaultUnit).trim(), minStock: Number(item?.minStock) || 0, price: Number(item?.price) || 0, updatedAt: Number(item?.updatedAt) || Date.now() };
}

function normalizeMaintBbk(b) {
  const bbkNo = String(b?.bbkNo || b?.id || "").trim() || `BBK-${Date.now()}`, id = String(b?.id || bbkNo);
  const qty = Math.max(0, Number(b?.qty) || 0), price = Math.max(0, Number(b?.price) || 0);
  return { _id: b?._id || makeSafeDocId(id), id, bbkNo, date: String(b?.date || getLocalTodayStr()).trim(), line: String(b?.line || "Line 1").trim(), code: String(b?.code || "-").trim(), name: String(b?.name || "-").trim(), category: String(b?.category || "Sparepart").trim(), qty, unit: String(b?.unit || "pcs").trim(), price, totalCost: qty * price, notes: String(b?.notes || "").trim(), updatedAt: Number(b?.updatedAt) || Date.now() };
}

function normalizeMaintSchedule(s) {
  const id = String(s?.id || `PM-${Date.now()}`);
  return { _id: s?._id || makeSafeDocId(id), id, line: String(s?.line || "Line 1").trim(), task: String(s?.task || "-").trim(), type: String(s?.type || "Preventive").trim(), freq: String(s?.freq || "Monthly").trim(), lastDate: String(s?.lastDate || "").trim(), nextDate: String(s?.nextDate || getLocalTodayStr()).trim(), pic: String(s?.pic || "-").trim(), status: String(s?.status || "SCHEDULED").toUpperCase() === "DONE" ? "DONE" : "SCHEDULED", updatedAt: Number(s?.updatedAt) || Date.now() };
}

/* ============================================================================
   LIVE STOCK LEDGERS, ACTUAL FG ACC & SHIFT KPI METRICS (BASIS 100% KAPASITAS)
============================================================================ */
function getAllKnownProducts() {
  const set = new Set(PRODUCT_CATALOG);
  (state.catalog || []).forEach((c) => { if (c?.name && !state.deletedCatalogIds.includes(c.id)) set.add(c.name); });
  (state.dailyReports || []).forEach((r) => { if (r?.product) set.add(r.product); });
  (state.ppicJobOrders || []).forEach((jo) => { if (jo?.product) set.add(jo.product); });
  (state.mktJobOrders || []).forEach((m) => { if (m?.product) set.add(m.product); });
  (state.wasteTheory || []).forEach((w) => { if (w?.product) set.add(w.product); });
  (state.cartonDb || []).forEach((c) => { if (c?.product) set.add(c.product); });
  return Array.from(set);
}

function getAllKnownCustomers() {
  const set = new Set();
  (state.customerAddressesList || []).forEach((c) => { if (c?.customer) set.add(c.customer); });
  (state.customerMargins || []).forEach((c) => { if (c?.customer) set.add(c.customer); });
  (state.mktPriceIndex?.customerList || []).forEach((c) => { if (c) set.add(c); });
  (state.ppicJobOrders || []).forEach((j) => { if (j?.customer && j.customer !== "-") set.add(j.customer); });
  (state.mktJobOrders || []).forEach((m) => { if (m?.customer && m.customer !== "-") set.add(m.customer); });
  (state.fgSuratJalan || []).forEach((s) => { if (s?.customer && s.customer !== "-") set.add(s.customer); });
  return Array.from(set).sort();
}

function isLegacyC6Item(item) {
  const code = String(item?.code || "").toLowerCase();
  const name = String(item?.name || "").toLowerCase();
  return item?.type === "rm" && (code.includes("c6") || name.includes("c6") || name.includes("hexene"));
}

function getWarehouseLedger(type) {
  const baseItems = (state.ppicInventory || []).filter((it) => it.type === type && !isLegacyC6Item(it));
  const txList = (state.whTransactions || []).filter((tx) => tx.warehouse === type);
  const bbmMap = {}, bbkMap = {};

  txList.forEach((tx) => {
    const key = String(tx.code || "").trim().toUpperCase();
    if (!key) return;
    if (tx.direction === "BBM") bbmMap[key] = (bbmMap[key] || 0) + (Number(tx.qty) || 0);
    else bbkMap[key] = (bbkMap[key] || 0) + (Number(tx.qty) || 0);
  });

  if (type === "tech") {
    (state.maintBbk || []).forEach((b) => {
      const key = String(b.code || "").trim().toUpperCase();
      if (key && key !== "-") bbkMap[key] = (bbkMap[key] || 0) + (Number(b.qty) || 0);
    });
  }

  return baseItems.map((it) => {
    const key = String(it.code || "").trim().toUpperCase();
    const openQty = Number(it.qty) || 0;
    const bbmQty = bbmMap[key] || 0;
    const bbkQty = bbkMap[key] || 0;
    const actualQty = Math.max(0, openQty + bbmQty - bbkQty);
    return { ...it, openQty, bbmQty, bbkQty, actualQty };
  });
}

function getLiveResinBbmBbkSummary() {
  const rmLedger = getWarehouseLedger("rm");
  const auxFilmLedger = getWarehouseLedger("aux").filter((it) => {
    const u = String(it.unit || "").toLowerCase();
    const nm = String(it.name || "").toLowerCase();
    return u === "kg" && !nm.includes("core") && !nm.includes("carton") && !nm.includes("karton");
  });
  const combined = [...rmLedger, ...auxFilmLedger];
  let totActualStock = 0, totBbm = 0, totBbk = 0;
  combined.forEach((it) => { totActualStock += it.actualQty; totBbm += it.bbmQty; totBbk += it.bbkQty; });
  return { totActualStock, totBbm, totBbk, items: combined };
}

function getShippedRollsForSpk(spk, excludeSjId = null) {
  const key = String(spk || "").trim().toUpperCase();
  if (!key || key === "-") return 0;
  return (state.fgSuratJalan || []).reduce((sum, s) => {
    if (excludeSjId && (s.id === excludeSjId || s.sjNo === excludeSjId)) return sum;
    return String(s?.spk || "").trim().toUpperCase() === key ? sum + (Number(s.qtyRolls) || 0) : sum;
  }, 0);
}

function getFgLedger(excludeSjId = null) {
  const fgItems = (state.ppicInventory || []).filter((it) => it.type === "fg");
  const sjBySpk = {}, sjKgBySpk = {};
  (state.fgSuratJalan || []).forEach((s) => {
    if (excludeSjId && (s.id === excludeSjId || s.sjNo === excludeSjId)) return;
    const key = String(s.spk || "").trim().toUpperCase();
    if (!key || key === "-") return;
    sjBySpk[key] = (sjBySpk[key] || 0) + (Number(s.qtyRolls) || 0);
    sjKgBySpk[key] = (sjKgBySpk[key] || 0) + (Number(s.nettKg) || 0);
  });

  return fgItems.map((it) => {
    const key = String(it.code || "").trim().toUpperCase();
    const inRolls = Number(it.qty) || 0;
    const inNettKg = Number(it.price) || 0;
    const sjRolls = sjBySpk[key] || 0;
    const sjKg = sjKgBySpk[key] || (inRolls > 0 ? (inNettKg / inRolls) * sjRolls : 0);
    const availRolls = Math.max(0, inRolls - sjRolls);
    const availNettKg = Math.max(0, inNettKg - sjKg);
    return { ...it, inRolls, sjRolls, availRolls, availNettKg };
  });
}

function getActualFgAccForSpk(spk) {
  const key = String(spk || "").trim().toUpperCase();
  let drRolls = 0, drNettKg = 0, drAccRolls = 0, drAccNettKg = 0, hasDrAcc = false;
  let lastDate = "", line = "Line 1", product = PRODUCT_CATALOG[0];

  (state.dailyReports || []).forEach((raw) => {
    const r = normalizeDailyReport(raw);
    if (String(r.spk || "").trim().toUpperCase() !== key) return;
    const netPerRoll = Math.max(0, r.gross - r.core);
    drRolls += r.qty;
    drNettKg += r.qty * netPerRoll;
    if (r.date && r.date >= lastDate) { lastDate = r.date; line = r.line; product = r.product; }
    if (r.ppicAccStatus === "ACC") {
      hasDrAcc = true;
      const aq = Math.max(0, Number(r.ppicAccQty) || 0);
      drAccRolls += aq;
      drAccNettKg += aq * netPerRoll;
    }
  });

  const fgInv = (state.ppicInventory || []).find((it) => it.type === "fg" && String(it.code || "").trim().toUpperCase() === key);
  const fgRolls = fgInv ? Math.max(0, Number(fgInv.qty) || 0) : 0;
  const fgNettKg = fgInv ? Math.max(0, Number(fgInv.price) || 0) : 0;

  const accRolls = hasDrAcc ? drAccRolls : fgRolls;
  const accNettKg = hasDrAcc ? drAccNettKg : fgNettKg;
  const hasAcc = hasDrAcc || fgRolls > 0;

  return {
    spk, drRolls, drNettKg: +drNettKg.toFixed(1),
    accRolls, accNettKg: +accNettKg.toFixed(1), hasAcc,
    lastDate: lastDate || getLocalTodayStr(), line, product: fgInv?.name || product
  };
}

function getAvailableFgStockRolls(productName, micron = null, excludeSjId = null) {
  const pNorm = String(productName || "").trim().toLowerCase();
  const fgLedger = getFgLedger(excludeSjId).filter((it) => it.availRolls > 0);
  let exactSum = 0;
  fgLedger.forEach((it) => {
    const nNorm = String(it.name || "").trim().toLowerCase();
    if (nNorm === pNorm || (pNorm && nNorm.includes(pNorm)) || (nNorm && pNorm.includes(nNorm))) exactSum += it.availRolls;
  });
  if (exactSum > 0 || !micron) return Math.round(exactSum);
  let micronSum = 0;
  const mNum = Math.round(Number(micron) || 0);
  fgLedger.forEach((it) => {
    if (parseMicronFromProduct(it.name) === mNum || parseMicronFromProduct(it.category) === mNum) micronSum += it.availRolls;
  });
  return Math.round(micronSum);
}

function getProductFgAvailability(productName, micron = null, excludeSpk = null) {
  const totalFgRolls = getAvailableFgStockRolls(productName, micron);
  const pNorm = String(productName || "").trim().toLowerCase();
  const exKey = String(excludeSpk || "").trim().toUpperCase();
  let allocatedByOthers = 0;

  (state.mktJobOrders || []).forEach((raw) => {
    const m = normalizeMktJobOrder(raw);
    if (m.isCanceled) return;
    if (exKey && m.spk.toUpperCase() === exKey) return;
    const mNorm = String(m.product || "").trim().toLowerCase();
    const isSameProduct = mNorm === pNorm || (pNorm && mNorm.includes(pNorm)) || (mNorm && pNorm.includes(mNorm));
    if (!isSameProduct) return;

    const shipped = getShippedRollsForSpk(m.spk);
    const remainingAlloc = Math.max(0, m.readyFgRolls - Math.min(m.readyFgRolls, shipped));
    allocatedByOthers += remainingAlloc;
  });

  const freeFgRolls = Math.max(0, totalFgRolls - allocatedByOthers);
  return { totalFgRolls, allocatedByOthers, freeFgRolls };
}

function findCatalogMatchForProduct(productName, layerKey = null) {
  const pLow = String(productName || "").trim().toLowerCase();
  const activeCat = (state.catalog || []).filter((c) => !state.deletedCatalogIds.includes(c.id));
  if (!activeCat.length) return null;

  const pool = layerKey ? activeCat.filter((c) => c.layerKey === layerKey) : activeCat;
  const searchPool = pool.length ? pool : activeCat;

  let found = searchPool.find((c) => c.name.toLowerCase() === pLow);
  if (found) return found;
  found = searchPool.find((c) => pLow && (c.name.toLowerCase().includes(pLow) || pLow.includes(c.name.toLowerCase())));
  if (found) return found;

  const cat = inferCategoryFromName(productName), micron = parseMicronFromProduct(productName);
  if (pLow.includes("down-gauge") || pLow.includes("down gauge")) { found = searchPool.find((c) => c.category === cat && c.name.toLowerCase().includes("down-gauge")); if (found) return found; }
  if (pLow.includes("pre-stretch") || pLow.includes("prestretch")) { found = searchPool.find((c) => c.category === cat && c.name.toLowerCase().includes("pre-stretch")); if (found) return found; }
  if (pLow.includes("baby")) { found = searchPool.find((c) => c.name.toLowerCase().includes("baby")); if (found) return found; }
  if (pLow.includes("filler") || pLow.includes("economy")) { found = searchPool.find((c) => c.category === "EC"); if (found) return found; }

  const byCat = searchPool.filter((c) => (c.category || inferCategoryFromName(c.name)) === cat);
  if (byCat.length) {
    return byCat.reduce((best, cur) =>
      Math.abs((Number(cur.thickness) || 17) - micron) < Math.abs((Number(best.thickness) || 17) - micron) ? cur : best
    );
  }
  return searchPool[0];
}

function getProductDensityForSpec(productName, layerKey = "3L") {
  const item = findCatalogMatchForProduct(productName, layerKey);
  if (item?.matrix) {
    const base = item.layerKey === "5L" ? state.form5L : state.form3L;
    const temp = { ...base, recipe: item.name, shares: [...(item.shares || base.shares)], custom: cloneMatrix(item.matrix) };
    const wasUnl = state.modifyUnlocked[item.layerKey];
    state.modifyUnlocked[item.layerKey] = false;
    const dens = calcFormulation(item.layerKey, temp, item.name).density;
    state.modifyUnlocked[item.layerKey] = wasUnl;
    return dens || 0.918;
  }
  return 0.918;
}

function getProductResinCostPerKg(productName, layerKey = null, resinPricesOverride = null) {
  const lk = layerKey || state.activeLayerKey || "3L";
  const item = findCatalogMatchForProduct(productName, lk);
  if (item?.matrix) {
    const base = item.layerKey === "5L" ? state.form5L : state.form3L;
    const temp = { ...base, recipe: item.name, shares: [...(item.shares || base.shares)], custom: cloneMatrix(item.matrix) };
    const wasUnl = state.modifyUnlocked[item.layerKey];
    state.modifyUnlocked[item.layerKey] = false;
    const calc = calcFormulation(item.layerKey, temp, item.name, resinPricesOverride);
    state.modifyUnlocked[item.layerKey] = wasUnl;
    if (calc.resinNet > 0) return { resinNet: calc.resinNet, matchedFormula: item.name };
  }
  const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L;
  const fallback = calcFormulation(state.activeLayerKey, activeForm, null, resinPricesOverride);
  return { resinNet: fallback.resinNet, matchedFormula: activeForm.recipe };
}

/* DYNAMIC TARGET + SHIFT KPI METRICS (BASIS 100% KAPASITAS vs TARGET KPI PER LINE) */
function calcDynamicTargetForLog(r) {
  const prof = getLineTargetProfile(r.line || "Line 1");
  const thickness = Math.max(8, Number(r.thickness) || parseMicronFromProduct(r.product));
  const density = getProductDensityForSpec(r.product, "3L");

  const cap100KgHr = Math.min(prof.maxCap, (prof.speed * 60 * thickness * prof.effWidth * density) / 1000000);
  const targetPct = prof.targetPct;
  const targetKgHr = Math.max(10, cap100KgHr * prof.targetFactor);
  const targetShiftKg = targetKgHr * 8;

  const scheduledMin = calcShiftDurationMinutes(r.timeStart, r.timeEnd);
  const scheduledHr = scheduledMin / 60;
  const runtimeMin = Math.max(0, Number(r.runtime) || 0);
  const runtimeHr = runtimeMin / 60;
  const maintDtMin = Math.max(0, Number(r.maintDt) || 0);

  const netPerRoll = Math.max(0.01, (Number(r.gross) || 0) - (Number(r.core) || 0)) || Math.max(0.05, (thickness * (Number(r.width) || 500) * (Number(r.length) || 300) * density) / 1000000);
  const targetRollsPerHr = targetKgHr / netPerRoll;

  const cap100ScheduledKg = cap100KgHr * scheduledHr;
  const cap100ScheduledRolls = cap100ScheduledKg / netPerRoll;
  const cap100RuntimeKg = cap100KgHr * runtimeHr;
  const cap100RuntimeRolls = cap100RuntimeKg / netPerRoll;

  const scheduledTargetKg = cap100ScheduledKg * prof.targetFactor;
  const scheduledTargetRolls = scheduledTargetKg / netPerRoll;
  const runtimeTargetKg = cap100RuntimeKg * prof.targetFactor;
  const runtimeTargetRolls = runtimeTargetKg / netPerRoll;

  const actualRolls = Math.max(0, Number(r.qty) || 0);
  const actualNettKg = actualRolls * netPerRoll;

  const availabilityPct = scheduledMin > 0 ? Math.max(0, (scheduledMin - maintDtMin) / scheduledMin) : 0;
  const efficiencyPct = cap100ScheduledKg > 0 ? actualNettKg / cap100ScheduledKg : 0;
  const performancePct = cap100RuntimeKg > 0 ? actualNettKg / cap100RuntimeKg : 0;

  return {
    cap100KgHr, targetKgHr, targetRollsPerHr, targetShiftKg, netPerRoll,
    scheduledMin, scheduledHr, runtimeMin, runtimeHr, maintDtMin,
    cap100ScheduledKg, cap100ScheduledRolls, cap100RuntimeKg, cap100RuntimeRolls,
    scheduledTargetKg, scheduledTargetRolls,
    runtimeTargetKg, runtimeTargetRolls,
    propTargetKg: scheduledTargetKg,
    actualRolls, actualNettKg,
    availabilityPct, efficiencyPct, performancePct,
    targetSpd: prof.speed, targetPct
  };
}

function calcOrderRollSpecs(specMode, micron, widthMm, lengthM, grossKgIn, coreKgIn, density = 0.918) {
  const m = Math.max(8, Number(micron) || 17);
  const w = Math.max(50, Number(widthMm) || 500);
  const core = Math.max(0, Number(coreKgIn) || 0);
  if (specMode === "gross") {
    const gross = Math.max(core + 0.05, Number(grossKgIn) || 2.0);
    const nett = Math.max(0.05, gross - core);
    const estLen = Math.round((nett * 1000000) / (m * w * density));
    return { nettPerRoll: +nett.toFixed(3), grossPerRoll: +gross.toFixed(3), lengthM: estLen };
  }
  const len = Math.max(50, Number(lengthM) || 300);
  const nett = Math.max(0.05, (m * w * len * density) / 1000000);
  const gross = nett + core;
  return { nettPerRoll: +nett.toFixed(3), grossPerRoll: +gross.toFixed(3), lengthM: len };
}

function estimateJobOrderDuration(jo, lineOverride = null, rollsOverride = null) {
  const prof = getLineTargetProfile(lineOverride || jo.line || "Line 1");
  const density = getProductDensityForSpec(jo.product, jo.layer || "3L");
  const thickness = Math.max(8, Number(jo.micron) || parseMicronFromProduct(jo.product));

  const rawCap100 = (prof.speed * 60 * thickness * prof.effWidth * density) / 1000000;
  const cap100 = Math.min(prof.maxCap, rawCap100);
  const targetKgHr = Math.max(10, cap100 * prof.targetFactor);

  const rollSpec = calcOrderRollSpecs(jo.specMode || "length", thickness, jo.width || 500, jo.length || 300, jo.grossRoll || 2.0, jo.coreRoll || 0.35, density);
  const netPerRoll = Math.max(0.05, jo.specMode === "gross" ? ((Number(jo.grossRoll) || 2.0) - (Number(jo.coreRoll) || 0.35)) : rollSpec.nettPerRoll);
  const qtyRolls = rollsOverride !== null ? Math.max(0, Number(rollsOverride) || 0) : Math.max(0, Number(jo.qtyRolls) || 0);
  const totalNettKg = qtyRolls * netPerRoll;
  const estHours = targetKgHr > 0 ? totalNettKg / targetKgHr : 0;
  const minShifts = Math.max(1, Math.ceil(estHours / 8));
  const estDays = +(minShifts / 3).toFixed(1);

  return { lineName: prof.lineObj.name, targetKgHr, targetPct: prof.targetPct, netPerRoll, totalNettKg, estHours, minShifts, estDays, density };
}

function computeFinishDateShift(startDate, startShift, totalShifts) {
  if (!startDate) return { finishDate: "", finishShift: 1 };
  const sShift = Math.min(3, Math.max(1, parseInt(startShift, 10) || 1));
  const dur = Math.max(1, parseInt(totalShifts, 10) || 1);
  const zeroIdx = (sShift - 1) + (dur - 1);
  const dayOffset = Math.floor(zeroIdx / 3);
  const finishShift = (zeroIdx % 3) + 1;
  return { finishDate: addDaysToDateStr(startDate, dayOffset), finishShift };
}

function getBbkTotalsForSpk(spk) {
  const key = String(spk || "").trim().toUpperCase();
  let bonRmKg = 0, bonAuxKg = 0;
  if (!key || key === "-") return { bonRmKg, bonAuxKg };
  (state.whTransactions || []).forEach((tx) => {
    if (tx.direction !== "BBK") return;
    if (String(tx.spk || "").trim().toUpperCase() !== key) return;
    if (tx.warehouse === "rm") {
      bonRmKg += Number(tx.qty) || 0;
    } else if (tx.warehouse === "aux") {
      const u = String(tx.unit || "").trim().toLowerCase();
      const nm = String(tx.name || "").toLowerCase();
      const isPackagingNonFilm = nm.includes("core") || nm.includes("carton") || nm.includes("karton") || nm.includes("pallet") || nm.includes("lakban") || nm.includes("tape") || nm.includes("label");
      if (u === "kg" && !isPackagingNonFilm) bonAuxKg += Number(tx.qty) || 0;
    }
  });
  return { bonRmKg: +bonRmKg.toFixed(1), bonAuxKg: +bonAuxKg.toFixed(1) };
}

function getPreviousKwhEndForLine(lineName, excludeDocId = null, excludeIdx = null) {
  const logs = (state.dailyReports || [])
    .map((raw, idx) => ({ raw, r: normalizeDailyReport(raw), idx }))
    .filter(({ raw, r, idx }) => {
      if (r.line !== lineName) return false;
      if (excludeDocId && raw._id === excludeDocId) return false;
      if (excludeIdx !== null && excludeIdx !== "" && idx === parseInt(excludeIdx, 10)) return false;
      return r.kwhEnd !== null && r.kwhEnd !== undefined && Number(r.kwhEnd) > 0;
    })
    .sort((a, b) =>
      (a.r.date || "").localeCompare(b.r.date || "") ||
      (a.r.shift - b.r.shift) ||
      (a.r.timeEnd || "").localeCompare(b.r.timeEnd || "") ||
      ((a.raw.createdAt || 0) - (b.raw.createdAt || 0))
    );
  return logs.length ? Number(logs[logs.length - 1].r.kwhEnd) : 0;
}

/* ============================================================================
   APPLICATION STATE
============================================================================ */
const nowInit = new Date();
const state = {
  lang: "id",
  activeLayerKey: "3L",
  simBonMode: "rolls",
  drColumnGroup: "all",
  fohTab: "summary",
  mjoViewMode: "ACTIVE",
  ppicRecapMode: "ACTIVE",
  ppicSchedView: "table",
  ppicCalYear: nowInit.getFullYear(),
  ppicCalMonth: nowInit.getMonth(),
  seededCollections: {},
  auditLogs: [],
  customerAddresses: {},
  customerAddressesList: DEFAULT_CUSTOMER_ADDRESSES.map((c) => normalizeCustomerAddress(c)),
  mktPriceIndex: null,
  modifyUnlocked: { "3L": false, "5L": false },
  newProductDraft: { "3L": "", "5L": "" },
  deletedCatalogIds: [],
  machineLines: JSON.parse(JSON.stringify(DEFAULT_LINES_DB)),
  productCategories: JSON.parse(JSON.stringify(DEFAULT_PRODUCT_CATEGORIES)),
  catalog: buildDefaultCatalog(),
  customerMargins: DEFAULT_CUSTOMER_MARGINS.map((cm) => normalizeCustomerMargin(cm)),
  mktJobOrders: DEFAULT_MKT_JOB_ORDERS.map((m) => normalizeMktJobOrder(m)),
  ppicJobOrders: DEFAULT_JOB_ORDERS.map((jo) => normalizeJobOrder(jo)),
  wasteTheory: DEFAULT_WASTE_THEORY.map((w) => normalizeWasteTheory(w)),
  ppicInventory: DEFAULT_INVENTORY.map((it) => normalizeInvItem(it)),
  whTransactions: DEFAULT_WH_TX.map((tx) => normalizeWhTx(tx)),
  cartonDb: buildDefaultCartonDb().map((c) => normalizeCartonDbItem(c)),
  fgSuratJalan: DEFAULT_FG_SJ.map((sj) => normalizeFgSj(sj)),
  maintBbk: DEFAULT_MAINT_BBK.map((b) => normalizeMaintBbk(b)),
  maintSchedules: DEFAULT_MAINT_SCHEDULES.map((s) => normalizeMaintSchedule(s)),
  prodTargets: { manHourKg: 0.015, wastePct: 1.7, wasteSupPct: 1.0 },
  capacityConfig: {
    dieWidth: 1500, hoursDay: 22, daysMonth: 26,
    lineTargets: {
      "Line 1": { speed: 150, targetPct: 85 },
      "Line 2": { speed: 150, targetPct: 85 },
      "Line 3": { speed: 150, targetPct: 85 },
      "Line 4": { speed: 150, targetPct: 85 }
    }
  },
  form3L: {
    category: "HG", recipe: "HG-01. Standar Hand Wrap", lineSpeed: 150, output: 148.7,
    dieWidth: 1500, batchKg: 1000, thickness: 12, rollWidth: 500, rollLength: 300, rollCalcMode: "length",
    grossRoll: 2.00, coreWeight: 0.35, targetMargin: 15, vatRate: 11,
    shares: [0.25, 0.50, 0.25], maxSafe: [78, 194, 78], screws: [65, 90, 65],
    custom: cloneMatrix(MARKET_FORMULA_PRESETS[0].matrix)
  },
  form5L: {
    category: "MG", recipe: "MG-02. Power Pre-Stretch 250% (20–23 µm)", lineSpeed: 140, output: 231.0,
    dieWidth: 1500, batchKg: 1000, thickness: 20, rollWidth: 500, rollLength: 1500, rollCalcMode: "length",
    grossRoll: 15.8, coreWeight: 1.2, targetMargin: 15, vatRate: 11,
    shares: [0.223, 0.554, 0.223], maxSafe: [78, 194, 78], screws: [65, 90, 65],
    custom: cloneMatrix(MARKET_FORMULA_PRESETS[7].matrix)
  },
  hpp: {
    pricingMode: "margin",
    hoursMonth: 572, wastePct: 0.02, plnRate: 1160, fallbackKwhKg: 0.45,
    laborRates: { os: 94500, hl1: 109500, hl2: 131250, custom: 150000 },
    directRoles: JSON.parse(JSON.stringify(DEFAULT_DIRECT_ROLES)),
    indirectRoles: JSON.parse(JSON.stringify(DEFAULT_INDIRECT_ROLES)),
    deprMonth: 65000000, overheadMonth: 5000000, includePackaging: true,
    packagingByProduct: JSON.parse(JSON.stringify(DEFAULT_PACKAGING_BY_PRODUCT)),
    defaultMinMarginPct: 10, defaultMaxMarginPct: 20, defaultMarginPct: 15, nettDeductionPct: 0,
    priceHistory: []
  },
  dailyReports: []
};
/* ============================================================================
   app.js (v11 FULL) — BAGIAN 2 / 5
   - CLOCK, FORMATTERS, BILINGUAL SWITCHER & OPERATOR SPK PRIORITY QUEUE
   - CATALOG HELPERS + AUTO-SINKRON BARCODE TERPISAH 3L & 5L (SUR-...-3L/-5L)
   - 3-TIER FIRESTORE SYNC / CRUD (SYNC PUBLIC PLN RATE & EFFECTIVE-DATE SNAPSHOT)
   - WASTE THEORY vs WASTE REAL ENGINE & PPIC 4-SHIFT MATERIAL PLANNER
   - CORE CALCULATION ENGINES (BASIS 100% KAPASITAS vs TARGET KPI LINE;
     KALKULATOR MARKETING TERPISAH DENGAN MKT_CAPACITY_FACTOR)
============================================================================ */
let liveClockTimer = null;
let lastClockDateKey = "";

function formatLiveDateTime(now = new Date()) {
  const daysEn = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const daysId = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  const monthsEn = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthsId = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const isId = state?.lang === "id";
  const pad = (n) => String(n).padStart(2, "0");
  const offsetMin = -now.getTimezoneOffset();
  const tzLabel = offsetMin === 420 ? "WIB" : offsetMin === 480 ? "WITA" : offsetMin === 540 ? "WIT" : `UTC${offsetMin >= 0 ? "+" : ""}${offsetMin / 60}`;
  return `${(isId ? daysId : daysEn)[now.getDay()]}, ${pad(now.getDate())} ${(isId ? monthsId : monthsEn)[now.getMonth()]} ${now.getFullYear()} • ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())} ${tzLabel}`;
}

function startLiveClock() {
  const el = document.getElementById("liveDateTimeText");
  const tick = () => {
    const now = new Date();
    if (el) el.textContent = formatLiveDateTime(now);
    const dateKey = getLocalTodayStr(now);
    if (lastClockDateKey && lastClockDateKey !== dateKey) renderSidebarTonnage();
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
    const k = el.dataset.i18n;
    if (k && dict[k]) el.textContent = dict[k];
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const k = el.dataset.i18nPlaceholder;
    if (k && dict[k]) el.placeholder = dict[k];
  });
  const wdEl = document.getElementById("ppicCalWeekdays");
  if (wdEl) {
    const days = state.lang === "id" ? ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    wdEl.innerHTML = days.map((d) => `<div>${d}</div>`).join("");
  }
  const activePage = document.querySelector(".page.active")?.id || "page-home";
  const [title, sub] = (PAGE_META_I18N[state.lang] || PAGE_META_I18N.en)[activePage] || ["", ""];
  const tEl = document.getElementById("topbarTitle"), sEl = document.getElementById("topbarSubtitle");
  if (tEl) tEl.textContent = title;
  if (sEl) sEl.textContent = sub;
}

function getPrioritizedJobOrdersForOperator(selDate, selLine, selShift, includeSpk = null) {
  const shiftNum = parseInt(selShift, 10) || 1;
  return (state.ppicJobOrders || [])
    .map((raw) => {
      const jo = normalizeJobOrder(raw), info = computeJobOrderStatus(jo);
      const isDone = jo.isCanceled || info.status === "COMPLETED";
      const isReschedule = info.status === "RESCHEDULE";
      const sameLine = !selLine || jo.line === selLine;
      const isExactSlot = !isDone && sameLine && jo.scheduleDate === selDate && jo.scheduleShift === shiftNum;
      const isCarryOver = !isDone && sameLine && jo.scheduleDate && (jo.scheduleDate < selDate || (jo.scheduleDate === selDate && jo.scheduleShift < shiftNum));
      let rank = 50;
      if (isReschedule) rank = 5;
      else if (isCarryOver) rank = 10;
      else if (isExactSlot) rank = 15;
      else if (!isDone) {
        if (sameLine && jo.scheduleDate === selDate) rank = 20;
        else if (sameLine && jo.isScheduled) rank = 30;
        else if (!jo.isScheduled) rank = 40;
        else rank = 45;
      }
      return { jo, info, isDone, isReschedule, isExactSlot, isCarryOver, rank };
    })
    .filter((x) => !x.isDone || (includeSpk && x.jo.spk === includeSpk))
    .sort((a, b) =>
      a.rank - b.rank ||
      (a.jo.dueDate || "9999-99-99").localeCompare(b.jo.dueDate || "9999-99-99") ||
      (a.jo.scheduleDate || "9999-99-99").localeCompare(b.jo.scheduleDate || "9999-99-99") ||
      (a.jo.scheduleShift - b.jo.scheduleShift) ||
      (a.jo.priorityOrder - b.jo.priorityOrder) ||
      (a.jo.poDate || "9999-99-99").localeCompare(b.jo.poDate || "9999-99-99")
    );
}

function populateOperatorJobOrderDropdown(keepSelectedSpk = null) {
  const mrJo = document.getElementById("mrJobOrder"); if (!mrJo) return;
  const selDate = document.getElementById("mrDate")?.value || getLocalTodayStr();
  const selLine = document.getElementById("mrLine")?.value || "Line 1";
  const selShift = document.getElementById("mrShift")?.value || "1";
  const prevVal = keepSelectedSpk !== null ? keepSelectedSpk : mrJo.value;
  const isId = state.lang === "id";

  const ranked = getPrioritizedJobOrdersForOperator(selDate, selLine, selShift, keepSelectedSpk);
  const emptyOpt = isId ? "-- Pilih SPK Aktif PPIC (wajib diisi!) --" : "-- Select Active PPIC SPK (required) --";
  mrJo.innerHTML = `<option value="">${emptyOpt}</option>` +
    ranked.map(({ jo, info, isReschedule, isExactSlot, isCarryOver }) => {
      const tag = isReschedule
        ? `KURANG ACC (-${fmtNum(info.shortageRolls)} R)`
        : isCarryOver
          ? (isId ? "LANJUTAN BELUM SELESAI" : "UNFINISHED CARRY-OVER")
          : isExactSlot
            ? (isId ? "JADWAL SHIFT INI" : "THIS SHIFT SCHEDULE")
            : (!jo.isScheduled ? (isId ? "ANTREAN PPIC" : "PPIC QUEUE") : `${jo.scheduleDate} S${jo.scheduleShift}`);
      const dueTxt = jo.dueDate ? ` | Due: ${jo.dueDate}` : "";
      const remLabel = isId ? "Sisa" : "Rem";
      return `<option value="${escapeHtml(jo.spk)}">[${tag}] ${escapeHtml(jo.spk)} — ${escapeHtml(jo.customer)} | ${escapeHtml(jo.product)} (${jo.micron}µm×${jo.width}mm×${jo.length}m | ${remLabel}: ${fmtNum(info.shortageRolls)} Roll${dueTxt})</option>`;
    }).join("");

  if (prevVal && ranked.some((x) => x.jo.spk === prevVal)) mrJo.value = prevVal;

  const banner = document.getElementById("mrJoPriorityBanner");
  if (banner) {
    const reschedList = ranked.filter((x) => x.isReschedule);
    const carryList = ranked.filter((x) => x.isCarryOver);
    const exactList = ranked.filter((x) => x.isExactSlot);
    if (reschedList.length) {
      banner.style.display = "flex"; banner.className = "jo-priority-strip priority-urgent";
      banner.innerHTML = `<span><strong>${reschedList.length} Order Kurang ACC PPIC (Reschedule):</strong> ${escapeHtml(reschedList[0].jo.spk)} (Kurang ${fmtNum(reschedList[0].info.shortageRolls)} Roll dari Target ${fmtNum(reschedList[0].jo.qtyRolls)} Roll)</span><span>Wajib diproduksi ulang hingga ACC penuh</span>`;
    } else if (carryList.length) {
      banner.style.display = "flex"; banner.className = "jo-priority-strip priority-urgent";
      banner.innerHTML = isId
        ? `<span><strong>${carryList.length} Order Sebelumnya Belum Selesai:</strong> ${escapeHtml(carryList[0].jo.spk)} (Sisa ${fmtNum(carryList[0].info.shortageRolls)} Roll)</span><span>Harap selesaikan dahulu sebelum ganti order baru</span>`
        : `<span><strong>${carryList.length} Unfinished Previous Order:</strong> ${escapeHtml(carryList[0].jo.spk)} (Rem: ${fmtNum(carryList[0].info.shortageRolls)} Rolls)</span><span>Please complete prior order before switching</span>`;
    } else if (exactList.length) {
      banner.style.display = "flex"; banner.className = "jo-priority-strip priority-ok";
      banner.innerHTML = isId
        ? `<span><strong>Jadwal PPIC Shift ${selShift} (${selDate}):</strong> ${escapeHtml(exactList[0].jo.spk)} — ${escapeHtml(exactList[0].jo.product)}</span><span>Due Kirim: ${escapeHtml(exactList[0].jo.dueDate || "—")}</span>`
        : `<span><strong>PPIC Shift ${selShift} Schedule (${selDate}):</strong> ${escapeHtml(exactList[0].jo.spk)} — ${escapeHtml(exactList[0].jo.product)}</span><span>Due Date: ${escapeHtml(exactList[0].jo.dueDate || "—")}</span>`;
    } else banner.style.display = "none";
  }
}

function syncProductSelectOptions() {
  const products = getAllKnownProducts();
  ["joProduct", "mjoProduct", "wtProduct"].forEach((id) => {
    const sel = document.getElementById(id); if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = products.map((p) => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join("");
    if (prev && products.includes(prev)) sel.value = prev;
  });

  const ctnList = document.getElementById("cartonProductSuggestions");
  if (ctnList) ctnList.innerHTML = products.map((p) => `<option value="${escapeHtml(p)}"></option>`).join("");

  ["elecProductFilter", "wtProductFilter"].forEach((id) => {
    const sel = document.getElementById(id); if (!sel) return;
    const prev = sel.value || "ALL";
    sel.innerHTML = `<option value="ALL">${state.lang === "id" ? "Semua Produk" : "All Products"}</option>` + products.map((p) => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join("");
    sel.value = (prev === "ALL" || products.includes(prev)) ? prev : "ALL";
  });

  const cmProdSel = document.getElementById("cmProductSelect");
  if (cmProdSel) {
    const prev = cmProdSel.value || "ALL";
    cmProdSel.innerHTML = `<option value="ALL">${state.lang === "id" ? "SEMUA PRODUK (Default Customer Ini)" : "ALL PRODUCTS (Default for this Customer)"}</option>` + products.map((p) => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join("");
    cmProdSel.value = (prev === "ALL" || products.includes(prev)) ? prev : "ALL";
  }

  const cats = state.productCategories || DEFAULT_PRODUCT_CATEGORIES;
  ["dbCategoryFilter", "tkCategoryFilter", "mktCategory"].forEach((id) => {
    const sel = document.getElementById(id); if (!sel) return;
    const prevCat = sel.value || "ALL";
    sel.innerHTML = `<option value="ALL">${state.lang === "id" ? "Semua Kategori (HG / MG / EC)" : "All Categories (HG / MG / EC)"}</option>` + cats.map((c) => `<option value="${escapeHtml(c.code)}">${escapeHtml(c.label)}</option>`).join("");
    sel.value = (prevCat === "ALL" || cats.some((c) => c.code === prevCat)) ? prevCat : "ALL";
  });

  const mjoCat = document.getElementById("mjoCategory");
  if (mjoCat) {
    const prev = mjoCat.value || "HG";
    mjoCat.innerHTML = cats.map((c) => `<option value="${escapeHtml(c.code)}">${escapeHtml(c.label)}</option>`).join("");
    if (cats.some((c) => c.code === prev)) mjoCat.value = prev;
  }

  const renCatSel = document.getElementById("renameCatalogCategory");
  if (renCatSel) {
    const prev = renCatSel.value;
    renCatSel.innerHTML = cats.map((c) => `<option value="${escapeHtml(c.code)}">${escapeHtml(c.label)}</option>`).join("");
    if (prev && cats.some((c) => c.code === prev)) renCatSel.value = prev;
  }

  const customers = getAllKnownCustomers();
  const custList = document.getElementById("customerSuggestionsList");
  if (custList) custList.innerHTML = customers.map((c) => `<option value="${escapeHtml(c)}"></option>`).join("");

  const mktCustSel = document.getElementById("mktCustomer");
  if (mktCustSel) {
    const prev = mktCustSel.value || "DEFAULT";
    mktCustSel.innerHTML = `<option value="DEFAULT">${state.lang === "id" ? "-- Default / Customer Umum --" : "-- Default / General Customer --"}</option>` + customers.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    mktCustSel.value = (prev === "DEFAULT" || customers.includes(prev)) ? prev : "DEFAULT";
  }

  const mktRecipeSel = document.getElementById("mktRecipe");
  if (mktRecipeSel) {
    const mktLayer = document.getElementById("mktLayer")?.value || "3L", mktCat = document.getElementById("mktCategory")?.value || "ALL";
    const prev = mktRecipeSel.value, recList = getRecipesForLayer(mktLayer, mktCat);
    mktRecipeSel.innerHTML = recList.length ? recList.map((r) => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join("") : `<option value="">-- No Formula --</option>`;
    if (prev && recList.includes(prev)) mktRecipeSel.value = prev;
  }

  populateOperatorJobOrderDropdown();

  const wtSpkSel = document.getElementById("wtSpkSelect");
  if (wtSpkSel) {
    const prev = wtSpkSel.value || "";
    const spkSet = new Set();
    (state.dailyReports || []).forEach((r) => { if (r?.spk && r.spk !== "-") spkSet.add(r.spk); });
    (state.whTransactions || []).forEach((tx) => { if (tx?.direction === "BBK" && tx.spk) spkSet.add(tx.spk); });
    (state.ppicInventory || []).forEach((it) => { if (it.type === "fg" && it.code) spkSet.add(it.code); });

    const list = Array.from(spkSet).map((spk) => {
      const acc = getActualFgAccForSpk(spk);
      const bbk = getBbkTotalsForSpk(spk);
      return { spk, ...acc, ...bbk };
    }).sort((a, b) => (b.lastDate || "").localeCompare(a.lastDate || ""));

    wtSpkSel.innerHTML = `<option value="">${state.lang === "id" ? "-- Input Manual / Pilih SPK Aktual (FG ACC + BBK) --" : "-- Manual Input / Pull SPK Actual (FG ACC + BBK) --"}</option>` +
      list.map((s) => `<option value="${escapeHtml(s.spk)}">${escapeHtml(s.spk)} (${escapeHtml(s.lastDate)}) — ${escapeHtml(s.product)} | FG ACC: ${fmtNum(s.accNettKg, 1)} kg (${fmtNum(s.accRolls)} R) | BBK: ${fmtNum(s.bonRmKg + s.bonAuxKg, 1)} kg</option>`).join("");
    if (prev && spkSet.has(prev)) wtSpkSel.value = prev;
  }

  const whTxSpk = document.getElementById("whTxSpk");
  if (whTxSpk) {
    const prev = whTxSpk.value || "";
    const joList = (state.ppicJobOrders || []).map((j) => normalizeJobOrder(j)).filter((j) => !j.isCanceled);
    whTxSpk.innerHTML = `<option value="">${state.lang === "id" ? "-- Umum / Tanpa SPK --" : "-- General / No SPK --"}</option>` +
      joList.map((j) => `<option value="${escapeHtml(j.spk)}">${escapeHtml(j.spk)} — ${escapeHtml(j.customer)} (${escapeHtml(j.line)} | ${escapeHtml(j.product)})</option>`).join("");
    if (prev && joList.some((j) => j.spk === prev)) whTxSpk.value = prev;
  }

  const sjSpkPick = document.getElementById("sjSpkPick");
  if (sjSpkPick) {
    const prev = sjSpkPick.value || "";
    const canceledSet = new Set([
      ...(state.mktJobOrders || []).filter((m) => normalizeMktJobOrder(m).isCanceled).map((m) => m.spk.toUpperCase()),
      ...(state.ppicJobOrders || []).filter((j) => normalizeJobOrder(j).isCanceled).map((j) => j.spk.toUpperCase())
    ]);
    const spkOptions = new Map();
    (state.mktJobOrders || []).map((m) => normalizeMktJobOrder(m)).filter((m) => !m.isCanceled).forEach((m) => {
      const shipped = getShippedRollsForSpk(m.spk);
      const rem = Math.max(0, m.qtyRolls - shipped);
      spkOptions.set(m.spk, `${m.spk} — ${m.customer} | ${m.product} (${m.layer}) (Order: ${fmtNum(m.qtyRolls)} R • Sisa Kirim: ${fmtNum(rem)} R)`);
    });
    (state.ppicJobOrders || []).map((j) => normalizeJobOrder(j)).filter((j) => !j.isCanceled && !spkOptions.has(j.spk)).forEach((j) => {
      spkOptions.set(j.spk, `${j.spk} — ${j.customer} | ${j.product} (${j.layer}) (Target: ${fmtNum(j.qtyRolls)} R)`);
    });
    getFgLedger().forEach((f) => {
      if (!canceledSet.has(f.code.toUpperCase()) && !spkOptions.has(f.code)) {
        spkOptions.set(f.code, `${f.code} — ${f.name} (FG Ready: ${fmtNum(f.availRolls)} Roll / ${fmtNum(f.availNettKg, 1)} kg)`);
      }
    });
    sjSpkPick.innerHTML = `<option value="">${state.lang === "id" ? "-- Pilih SPK / PO untuk Pengiriman (wajib diisi!) --" : "-- Select SPK / PO for Dispatch (required) --"}</option>` +
      Array.from(spkOptions.entries()).map(([code, lbl]) => `<option value="${escapeHtml(code)}">${escapeHtml(lbl)}</option>`).join("");
    if (prev && spkOptions.has(prev)) sjSpkPick.value = prev;
  }

  const spks = new Set();
  state.ppicJobOrders.forEach((j) => { if (j.spk && !j.isCanceled) spks.add(j.spk); });
  state.dailyReports.forEach((r) => { if (r.spk && r.spk !== "-") spks.add(r.spk); });
  const spkArr = Array.from(spks).sort();
  ["crJobFilter", "execCrJobFilter"].forEach((id) => {
    const sel = document.getElementById(id); if (!sel) return;
    const prev = sel.value || "ALL";
    sel.innerHTML = `<option value="ALL">${state.lang === "id" ? "Semua Job Order / SPK" : "All Job Orders / SPK"}</option>` + spkArr.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join("");
    sel.value = (prev === "ALL" || spkArr.includes(prev)) ? prev : "ALL";
  });

  const bbkPartPick = document.getElementById("bbkPartPick");
  if (bbkPartPick) {
    const techItems = getWarehouseLedger("tech");
    bbkPartPick.innerHTML = `<option value="">${state.lang === "id" ? "-- Input Manual --" : "-- Manual Input --"}</option>` +
      techItems.map((it) => `<option value="${escapeHtml(it.id)}">${escapeHtml(it.code)} — ${escapeHtml(it.name)} (Stok: ${fmtNum(it.actualQty)} ${escapeHtml(it.unit)} | ${fmtRp(it.price)})</option>`).join("");
  }
}

/* ============================================================================
   CATALOG HELPERS & AUTO-SINKRON DATABASE BARCODE TERPISAH 3L & 5L (1–6 ROLL)
============================================================================ */
function getRecipesForLayer(layerKey, categoryFilter = null) {
  return [...new Set(state.catalog.filter((c) => c.layerKey === layerKey && !state.deletedCatalogIds.includes(c.id) && (!categoryFilter || categoryFilter === "ALL" || (c.category || inferCategoryFromName(c.name)) === categoryFilter)).map((c) => c.name))];
}
function getCatalogItem(layerKey, name) {
  return state.catalog.find((c) => c.layerKey === layerKey && c.name === name && !state.deletedCatalogIds.includes(c.id)) || null;
}
function getCompositionMatrix(layerKey, formObj, recipeName) {
  if (state.modifyUnlocked[layerKey] && recipeName === formObj.recipe) return cloneMatrix(formObj.custom);
  const saved = getCatalogItem(layerKey, recipeName);
  return cloneMatrix(saved?.matrix || RECIPE_PRESETS[recipeName] || formObj.custom || MARKET_FORMULA_PRESETS[0].matrix);
}
function ensureValidActiveRecipes() {
  ["3L", "5L"].forEach((lk) => {
    const formObj = lk === "3L" ? state.form3L : state.form5L;
    if (!formObj.category) formObj.category = "HG";
    let available = getRecipesForLayer(lk, formObj.category);
    if (!available.length) {
      available = getRecipesForLayer(lk);
      if (available.length) formObj.category = getCatalogItem(lk, available[0])?.category || inferCategoryFromName(available[0]);
    }
    if (available.length > 0 && !available.includes(formObj.recipe)) {
      formObj.recipe = available[0];
      const item = getCatalogItem(lk, formObj.recipe);
      if (item) {
        formObj.category = item.category || inferCategoryFromName(item.name);
        if (Array.isArray(item.shares) && item.shares.length === 3) formObj.shares = [...item.shares];
        if (item.thickness) formObj.thickness = Number(item.thickness) || formObj.thickness;
        if (item.lineSpeed) formObj.lineSpeed = Math.min(MAX_LINE_SPEED_MPM, Number(item.lineSpeed) || 150);
        if (item.matrix) formObj.custom = cloneMatrix(item.matrix);
      }
      state.modifyUnlocked[lk] = false;
    }
  });
}

function buildAutoCartonItemForFormula({ name, oldName = null, category = null, thickness = null, layerKey = "3L" }) {
  const cleanName = String(name || "").trim();
  if (!cleanName) return null;
  const lk = normalizeLayerKey(layerKey);
  const cat = String(category || inferCategoryFromName(cleanName)).toUpperCase();
  const list = (state.cartonDb || []).map((c) => normalizeCartonDbItem(c));

  const findExact = (pName) => pName
    ? list.find((c) => c.product.toLowerCase() === String(pName).trim().toLowerCase() && c.layerKey === lk)
    : null;
  const findLegacyNoLayer = (pName) => (pName && lk === "3L")
    ? list.find((c) => c.product.toLowerCase() === String(pName).trim().toLowerCase() && !/-([35])L$/i.test(c.prefix))
    : null;

  const existing = findExact(oldName) || findExact(cleanName) || findLegacyNoLayer(oldName) || findLegacyNoLayer(cleanName) || null;
  const usedPrefix = new Set(list.filter((c) => !existing || c.id !== existing.id).map((c) => c.prefix.toUpperCase()));

  let prefix = "";
  const explicitCodeMatch = cleanName.match(/^([A-Z]{2,4})-?(\d{2})/i);
  if (explicitCodeMatch) {
    prefix = `SUR-${explicitCodeMatch[1].toUpperCase()}${explicitCodeMatch[2]}-${lk}`;
  } else if (existing && existing.prefix && existing.prefix.startsWith("SUR-") && existing.prefix.endsWith(`-${lk}`)) {
    prefix = existing.prefix;
  } else {
    let seq = 1;
    do {
      prefix = makeCartonPrefix(cleanName, seq, cat, lk);
      seq++;
    } while (usedPrefix.has(prefix));
  }
  let suffix = 1;
  while (usedPrefix.has(prefix)) {
    prefix = `${prefix.replace(/-[35]L$/i, "")}${suffix++}-${lk}`;
  }

  const stdRolls = existing ? existing.stdRolls : getDefaultStdRollsForCategory(cat);
  const nettPerRoll = estimateNettPerRollForProduct(cleanName, cat, thickness);
  const item = normalizeCartonDbItem({
    id: prefix,
    prefix,
    layerKey: lk,
    category: cat,
    product: cleanName,
    stdRolls,
    nettPerRoll,
    updatedAt: Date.now()
  });
  return { item, oldItem: existing && existing.id !== item.id ? existing : null };
}

async function autoSyncCartonBarcodeForFormula(opts) {
  const res = buildAutoCartonItemForFormula(opts);
  if (!res) return null;
  const { item, oldItem } = res;

  if (oldItem) state.cartonDb = state.cartonDb.filter((c) => c.id !== oldItem.id);
  const idx = state.cartonDb.findIndex((c) => c.id === item.id || (c.product.toLowerCase() === item.product.toLowerCase() && normalizeLayerKey(c.layerKey) === item.layerKey));
  if (idx >= 0) state.cartonDb[idx] = item;
  else state.cartonDb.unshift(item);

  if (!db) return item;
  try {
    const ops = [
      writeWithTimeout(db.collection("fg_barcodes").doc(makeSafeDocId(item.id)).set(sanitizeForFirestore({ ...item, isCartonMaster: true, updatedBy: SESSION_CLIENT_ID }), { merge: true }))
    ];
    if (oldItem) ops.push(deleteFirestoreDocReliable("fg_barcodes", oldItem.id, oldItem));
    await Promise.all(ops);
  } catch (err) {
    console.warn("Auto-sync barcode skipped:", err?.message || err);
  }
  return item;
}

async function saveCurrentFormToCatalog(layerKey, customName = null, sourceLabel = "Saved", customCategory = null) {
  const is3L = layerKey === "3L", formObj = is3L ? state.form3L : state.form5L;
  const targetName = (customName || formObj.recipe || "").trim(); if (!targetName) return false;
  const matrixToSave = cloneMatrix(state.modifyUnlocked[layerKey] ? formObj.custom : getCompositionMatrix(layerKey, formObj, formObj.recipe));
  formObj.custom = cloneMatrix(matrixToSave);
  const catCode = String(customCategory || formObj.category || inferCategoryFromName(targetName)).toUpperCase();
  const calc = calcFormulation(layerKey, formObj, formObj.recipe);
  const entry = { id: `${layerKey}|${targetName}`, name: targetName, category: catCode, layerKey, layerLabel: is3L ? "3 Layer (ABC)" : "5 Layer (CABAC)", source: sourceLabel, shares: [...formObj.shares], matrix: matrixToSave, thickness: Number(formObj.thickness) || 12, lineSpeed: Math.min(MAX_LINE_SPEED_MPM, Number(formObj.lineSpeed) || 150), output: Number(calc.output.toFixed(1)), updatedAt: Date.now() };
  state.deletedCatalogIds = state.deletedCatalogIds.filter((id) => id !== entry.id);
  const idx = state.catalog.findIndex((c) => c.id === entry.id);
  if (idx >= 0) state.catalog[idx] = entry; else state.catalog.push(entry);
  formObj.category = catCode; formObj.recipe = targetName; state.modifyUnlocked[layerKey] = false;

  await autoSyncCartonBarcodeForFormula({ name: entry.name, category: entry.category, thickness: entry.thickness, layerKey: entry.layerKey });
  refreshAllCalculatedViews();

  const ops = [saveCatalogEntryToFirebase(entry), savePublicConfigToFirebase(`Formulation Settings (${layerKey})`, true)];
  if (currentUserRole === "ADMIN") ops.push(publishMktPriceIndexToFirebase());
  const [catOk] = await Promise.all(ops);
  return catOk;
}

function openRenameCatalogModal(catalogId) {
  const item = state.catalog.find((c) => c.id === catalogId); if (!item) return;
  syncProductSelectOptions(); pendingRenameCatalogId = catalogId;
  document.getElementById("renameCatalogTargetLayer").textContent = item.layerLabel;
  document.getElementById("renameCatalogOldName").textContent = item.name;
  const catSel = document.getElementById("renameCatalogCategory");
  if (catSel) catSel.value = item.category || inferCategoryFromName(item.name);
  const input = document.getElementById("renameCatalogInput"); input.value = item.name;
  document.getElementById("renameCatalogModal").classList.add("open"); input.focus(); input.select();
}
function closeRenameCatalogModal() { pendingRenameCatalogId = null; document.getElementById("renameCatalogModal")?.classList.remove("open"); }

async function renameCatalogEntryInFirebase(catalogId, rawNewName, newCategory = null) {
  const item = state.catalog.find((c) => c.id === catalogId); if (!item) return false;
  const newName = String(rawNewName || "").trim(); if (!newName) return false;
  const catCode = String(newCategory || item.category || inferCategoryFromName(newName)).toUpperCase();
  const newId = `${item.layerKey}|${newName}`;
  if (state.catalog.find((c) => c.id === newId && c.id !== catalogId && !state.deletedCatalogIds.includes(c.id))) { showToast("warning", "Name Already Exists", `"${newName}" already exists.`); return false; }
  const oldName = item.name, oldId = item.id;
  const renamedEntry = { ...item, id: newId, name: newName, category: catCode, matrix: cloneMatrix(item.matrix), source: item.source === "Industry Standard" || item.source === "Market Preset" ? "Customized" : item.source, updatedAt: Date.now() };
  state.catalog = state.catalog.map((c) => (c.id === oldId ? renamedEntry : c));
  if (oldId !== newId && !state.deletedCatalogIds.includes(oldId)) state.deletedCatalogIds.push(oldId);
  state.deletedCatalogIds = state.deletedCatalogIds.filter((id) => id !== newId);
  if (item.layerKey === "3L" && state.form3L.recipe === oldName) { state.form3L.recipe = newName; state.form3L.category = catCode; }
  if (item.layerKey === "5L" && state.form5L.recipe === oldName) { state.form5L.recipe = newName; state.form5L.category = catCode; }
  if (state.hpp.packagingByProduct?.[oldName] && !state.hpp.packagingByProduct[newName]) { state.hpp.packagingByProduct[newName] = state.hpp.packagingByProduct[oldName]; delete state.hpp.packagingByProduct[oldName]; }
  state.ppicJobOrders = state.ppicJobOrders.map((jo) => (jo.product === oldName ? { ...jo, product: newName } : jo));

  await autoSyncCartonBarcodeForFormula({ name: newName, oldName, category: catCode, thickness: item.thickness, layerKey: item.layerKey });
  refreshAllCalculatedViews();

  const label = `Update "${newName}" [${catCode}] (${item.layerKey})`;
  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    const ops = [writeWithTimeout(db.collection("formula_catalog").doc(makeSafeDocId(newId)).set(sanitizeForFirestore({ ...renamedEntry, updatedBy: SESSION_CLIENT_ID }), { merge: true })), savePublicConfigToFirebase(label, true)];
    if (oldId !== newId) ops.push(deleteFirestoreDocReliable("formula_catalog", oldId, item));
    if (currentUserRole === "ADMIN") ops.push(publishMktPriceIndexToFirebase());
    await Promise.all(ops); setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

function openDeleteCatalogModal(catalogId) {
  const item = state.catalog.find((c) => c.id === catalogId); if (!item) return;
  if (getRecipesForLayer(item.layerKey).length <= 1) { showToast("warning", "Cannot Delete", `At least 1 formula must remain for ${item.layerLabel}.`); return; }
  pendingDeleteCatalogId = catalogId;
  document.getElementById("deleteCatalogTargetLayer").textContent = `${item.layerLabel} • ${item.category || "HG"}`;
  document.getElementById("deleteCatalogTargetName").textContent = item.name;
  document.getElementById("deleteCatalogModal").classList.add("open");
}
function closeDeleteCatalogModal() { pendingDeleteCatalogId = null; document.getElementById("deleteCatalogModal")?.classList.remove("open"); }

async function deleteCatalogEntryFromFirebase(catalogId) {
  const item = state.catalog.find((c) => c.id === catalogId); if (!item) return false;
  const label = `Formula "${item.name}" (${item.layerKey})`;
  state.catalog = state.catalog.filter((c) => c.id !== catalogId);
  if (!state.deletedCatalogIds.includes(catalogId)) state.deletedCatalogIds.push(catalogId);

  const lk = normalizeLayerKey(item.layerKey);
  const orphanBarcode = state.cartonDb.find((c) => c.product.toLowerCase() === item.name.toLowerCase() && normalizeLayerKey(c.layerKey) === lk);
  if (orphanBarcode) state.cartonDb = state.cartonDb.filter((c) => c.id !== orphanBarcode.id);

  ensureValidActiveRecipes(); refreshAllCalculatedViews();
  await writeAuditLog("DELETE", "Formula Catalog", catalogId, `Deleted formula ${item.name} (${item.layerKey})`);
  if (!db) { notifyDeleteSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    const ops = [deleteFirestoreDocReliable("formula_catalog", catalogId, item), savePublicConfigToFirebase(label, true)];
    if (orphanBarcode) ops.push(deleteFirestoreDocReliable("fg_barcodes", orphanBarcode.id, orphanBarcode));
    await Promise.all(ops);
    setSyncStatus("Firestore Synced"); notifyDeleteSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

/* ============================================================================
   3-TIER FIRESTORE SYNC & EFFECTIVE-DATE PRICE SNAPSHOT PERSISTENCE
============================================================================ */
function setSyncStatus(text) { const el = document.querySelector(".live-pill span:last-child"); if (el) el.textContent = text; }
function getResinPricesPayload() { return Object.fromEntries(RESIN_LIST.map((r) => [r.key, Number(r.price) || 0])); }
function applyResinPricesFromCloud(prices) {
  if (!prices) return;
  RESIN_LIST.forEach((r) => { const v = Number(prices[r.key]); if (Number.isFinite(v) && prices[r.key] !== undefined && prices[r.key] !== null) r.price = v; });
}

function syncStaticInputsFromState() {
  const setVal = (id, val) => { const el = document.getElementById(id); if (el && document.activeElement !== el) el.value = val; };
  setVal("globalLangSwitch", state.lang);
  setVal("hppHoursMonth", state.hpp.hoursMonth); setVal("hppPlnRate", state.hpp.plnRate);
  setVal("hppFallbackKwhKg", state.hpp.fallbackKwhKg ?? 0.45);
  const effEl = document.getElementById("hppEffectiveDate");
  if (effEl && !effEl.value) effEl.value = getLocalTodayStr();
  setVal("rateOs", state.hpp.laborRates.os); setVal("rateHl1", state.hpp.laborRates.hl1);
  setVal("rateHl2", state.hpp.laborRates.hl2); setVal("rateCustomDefault", state.hpp.laborRates.custom ?? 150000);
  setVal("cmPricingMode", state.hpp.pricingMode || "margin");
  setVal("cmDefaultMinMargin", state.hpp.defaultMinMarginPct ?? 10);
  setVal("cmDefaultMaxMargin", state.hpp.defaultMaxMarginPct ?? 20);
  setVal("cmNettDeduction", state.hpp.nettDeductionPct ?? 0);
  setVal("execTargetManHour", state.prodTargets.manHourKg);
  setVal("execTargetWaste", state.prodTargets.wastePct); setVal("execTargetWasteSup", state.prodTargets.wasteSupPct);
  setVal("execTkHoursDay", state.capacityConfig.hoursDay); setVal("execTkDaysMonth", state.capacityConfig.daysMonth);
  const incPack = document.getElementById("hppIncludePackaging");
  if (incPack) incPack.checked = !!state.hpp.includePackaging;
}

function syncDashDateRangeWithReports() {
  const allDates = [...state.dailyReports.map((r) => r.date), ...state.wasteTheory.map((w) => w.date)].filter(Boolean).sort();
  if (!allDates.length) return;
  const earliest = allDates[0], latest = allDates[allDates.length - 1];
  const syncPair = (touched, fId, tId) => {
    if (touched) return;
    const f = document.getElementById(fId), tEl = document.getElementById(tId);
    if (f && (!f.value || earliest < f.value)) f.value = earliest;
    if (tEl && (!tEl.value || latest > tEl.value)) tEl.value = latest;
  };
  syncPair(userTouchedDashDateFilter, "dashDateFrom", "dashDateTo");
  syncPair(userTouchedCrDateFilter, "crDateFrom", "crDateTo");
  syncPair(userTouchedExecCrDateFilter, "execCrDateFrom", "execCrDateTo");
  syncPair(userTouchedElecDateFilter, "elecDateFrom", "elecDateTo");
  syncPair(userTouchedWtDateFilter, "wtDateFrom", "wtDateTo");
}

/* MARKETING PRICE INDEX — BERDIRI SENDIRI (MKT_CAPACITY_FACTOR 70%, MKT_WASTE_RATE 5%) */
function buildMktPriceIndexPayload() {
  const mode = state.hpp.pricingMode === "markup" ? "markup" : "margin";
  const defMin = Number.isFinite(Number(state.hpp.defaultMinMarginPct)) ? Number(state.hpp.defaultMinMarginPct) : 10;
  const defMax = Number.isFinite(Number(state.hpp.defaultMaxMarginPct)) ? Math.max(defMin, Number(state.hpp.defaultMaxMarginPct)) : 20;

  const baseFormulaSell = {};
  const catalogList = (state.catalog || []).filter((c) => !state.deletedCatalogIds.includes(c.id));

  catalogList.forEach((item) => {
    const baseForm = item.layerKey === "5L" ? state.form5L : state.form3L;
    const lineObj = getMachineLineObj("Line 1");
    const speed70 = Math.round(lineObj.maxSpeed * MKT_CAPACITY_FACTOR);
    const thickness = Number(item.thickness) || 12;
    const tempForm = {
      ...baseForm, recipe: item.name,
      shares: Array.isArray(item.shares) && item.shares.length === 3 ? [...item.shares] : [...baseForm.shares],
      custom: cloneMatrix(item.matrix), lineSpeed: speed70, dieWidth: lineObj.width,
      batchKg: 1000, thickness, rollWidth: 500, rollLength: thickness >= 20 ? 1500 : 300,
      rollCalcMode: "length", grossRoll: thickness >= 20 ? 16.0 : 2.0, coreWeight: thickness >= 20 ? 1.2 : 0.35
    };
    const wasUnl = state.modifyUnlocked[item.layerKey];
    state.modifyUnlocked[item.layerKey] = false;
    const f = calcFormulation(item.layerKey, tempForm, item.name);
    const netRoll = Math.max(0.05, (thickness * 500 * tempForm.rollLength * f.density) / 1000000);
    const capKgHr70 = Math.min(f.output, lineObj.maxCap * MKT_CAPACITY_FACTOR);
    const hppCalc = calcFohAndHpp(item.layerKey, tempForm, {
      recipeOverride: item.name, outputOverride: capKgHr70, wasteOverride: MKT_WASTE_RATE,
      productNameForPackaging: item.name, netRollOverride: netRoll
    });
    state.modifyUnlocked[item.layerKey] = wasUnl;

    const hpp = hppCalc.simHppAllIn;
    baseFormulaSell[item.id] = {
      floorKg: Math.round(calcSellingPriceFromHpp(hpp, defMin, mode)),
      targetKg: Math.round(calcSellingPriceFromHpp(hpp, defMax, mode)),
      floorFactor: mode === "markup" ? (1 + defMin / 100) : (1 / Math.max(0.05, 1 - defMin / 100)),
      targetFactor: mode === "markup" ? (1 + defMax / 100) : (1 / Math.max(0.05, 1 - defMax / 100))
    };
  });

  const defFloorF = mode === "markup" ? (1 + defMin / 100) : (1 / Math.max(0.05, 1 - defMin / 100));
  const defTargetF = mode === "markup" ? (1 + defMax / 100) : (1 / Math.max(0.05, 1 - defMax / 100));
  const customerMultipliers = {};
  const customerListSet = new Set();

  (state.customerMargins || []).forEach((raw) => {
    const cm = normalizeCustomerMargin(raw);
    if (!cm.customer) return;
    customerListSet.add(cm.customer);
    const cFloorF = mode === "markup" ? (1 + cm.minMarginPct / 100) : (1 / Math.max(0.05, 1 - cm.minMarginPct / 100));
    const cTargetF = mode === "markup" ? (1 + cm.maxMarginPct / 100) : (1 / Math.max(0.05, 1 - cm.maxMarginPct / 100));
    const key = `${cm.customer.toLowerCase()}|${cm.product.toLowerCase()}`;
    customerMultipliers[key] = {
      customer: cm.customer, product: cm.product,
      floorMult: +(cFloorF / defFloorF).toFixed(4),
      targetMult: +(cTargetF / defTargetF).toFixed(4)
    };
  });

  return {
    pricingMode: mode,
    formulaPrices: baseFormulaSell,
    customerMultipliers,
    customerList: Array.from(customerListSet).sort(),
    updatedAt: Date.now(),
    updatedBy: SESSION_CLIENT_ID
  };
}

async function publishMktPriceIndexToFirebase() {
  if (currentUserRole !== "ADMIN") return false;
  const payload = buildMktPriceIndexPayload();
  state.mktPriceIndex = payload;
  if (!db) return true;
  try {
    await writeWithTimeout(db.collection("config").doc("mkt_price_index").set(sanitizeForFirestore(payload), { merge: true }));
    return true;
  } catch (err) {
    console.warn("mkt_price_index publish error:", err?.message || err);
    return false;
  }
}

function scheduleSavePublicConfigToFirebase(label = "", silentSuccess = false) {
  if (isApplyingRemote) return;
  if (!["ADMIN", "PRODUCTION", "PPIC"].includes(currentUserRole)) return;
  pendingPublicLabel = label || "Operational Settings";
  if (!silentSuccess) pendingPublicSilent = false;
  hasPendingPublicConfig = true;
  if (!db) { hasPendingPublicConfig = false; return; }
  clearTimeout(savePublicTimer);
  savePublicTimer = setTimeout(() => {
    savePublicTimer = null;
    const lbl = pendingPublicLabel, silent = pendingPublicSilent;
    pendingPublicSilent = true;
    savePublicConfigToFirebase(lbl, silent);
  }, 250);
}

async function savePublicConfigToFirebase(label = "", silentSuccess = false) {
  if (isApplyingRemote) return false;
  if (!["ADMIN", "PRODUCTION", "PPIC"].includes(currentUserRole)) { hasPendingPublicConfig = false; return false; }
  const saveLabel = label || "Operational Settings";
  if (!db) { hasPendingPublicConfig = false; return false; }
  if (typeof navigator !== "undefined" && !navigator.onLine) { hasPendingPublicConfig = false; setSyncStatus("Offline"); return false; }
  const writeTs = Date.now(); lastLocalPublicWriteAt = writeTs; hasPendingPublicConfig = false; activeConfigWrites++;
  try {
    setSyncStatus("Saving...");
    await writeWithTimeout(db.collection("config").doc("public_settings").set(sanitizeForFirestore({
      activeLayerKey: state.activeLayerKey, lang: state.lang, deletedCatalogIds: state.deletedCatalogIds,
      seededCollections: state.seededCollections || {},
      machineLines: state.machineLines, productCategories: state.productCategories,
      prodTargets: state.prodTargets, capacityConfig: state.capacityConfig,
      form3L: state.form3L, form5L: state.form5L,
      publicPlnRate: Number(state.hpp.plnRate) || 1160,
      updatedAt: writeTs, updatedBy: SESSION_CLIENT_ID
    }), { merge: true }));
    setSyncStatus("Firestore Synced");
    if (!silentSuccess) notifySaveSuccess(saveLabel);
    return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(saveLabel, getFirebaseErrorReason(err)); return false; }
  finally {
    activeConfigWrites = Math.max(0, activeConfigWrites - 1);
    if (hasPendingPublicConfig && !savePublicTimer) {
      const nl = pendingPublicLabel, ns = pendingPublicSilent; pendingPublicSilent = true; savePublicConfigToFirebase(nl, ns);
    }
  }
}

function scheduleSaveExecConfigToFirebase(label = "", silentSuccess = false, autoSnapshot = true) {
  if (isApplyingRemote || currentUserRole !== "ADMIN") return;
  if (autoSnapshot) {
    const effDate = document.getElementById("hppEffectiveDate")?.value || getLocalTodayStr();
    upsertCurrentToPriceHistory(effDate, null);
  }
  pendingExecLabel = label || "Financial Settings";
  if (!silentSuccess) pendingExecSilent = false;
  hasPendingExecConfig = true;
  if (!db) { hasPendingExecConfig = false; return; }
  clearTimeout(saveExecTimer);
  saveExecTimer = setTimeout(() => {
    saveExecTimer = null;
    const lbl = pendingExecLabel, silent = pendingExecSilent;
    pendingExecSilent = true;
    saveExecConfigToFirebase(lbl, silent);
  }, 260);
}

async function saveExecConfigToFirebase(label = "", silentSuccess = false) {
  if (isApplyingRemote || currentUserRole !== "ADMIN") { hasPendingExecConfig = false; return false; }
  const saveLabel = label || "Financial Settings";
  if (!db) { hasPendingExecConfig = false; return false; }
  if (typeof navigator !== "undefined" && !navigator.onLine) { hasPendingExecConfig = false; setSyncStatus("Offline"); return false; }
  const writeTs = Date.now(); lastLocalExecWriteAt = writeTs; hasPendingExecConfig = false; activeConfigWrites++;
  try {
    setSyncStatus("Saving...");
    await Promise.all([
      writeWithTimeout(db.collection("config").doc("exec_financials").set(sanitizeForFirestore({
        resinPrices: getResinPricesPayload(),
        hpp: state.hpp,
        updatedAt: writeTs, updatedBy: SESSION_CLIENT_ID
      }), { merge: true })),
      writeWithTimeout(db.collection("config").doc("public_settings").set({ publicPlnRate: Number(state.hpp.plnRate) || 1160 }, { merge: true })),
      publishMktPriceIndexToFirebase()
    ]);
    setSyncStatus("Firestore Synced");
    if (!silentSuccess) notifySaveSuccess(saveLabel);
    return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(saveLabel, getFirebaseErrorReason(err)); return false; }
  finally {
    activeConfigWrites = Math.max(0, activeConfigWrites - 1);
    if (hasPendingExecConfig && !saveExecTimer) {
      const nl = pendingExecLabel, ns = pendingExecSilent; pendingExecSilent = true; saveExecConfigToFirebase(nl, ns);
    }
  }
}

function scheduleSaveConfigToFirebase(label = "", silentSuccess = false, tier = "auto") {
  if (tier === "exec") { scheduleSaveExecConfigToFirebase(label, silentSuccess, true); return; }
  if (tier === "public") { scheduleSavePublicConfigToFirebase(label, silentSuccess); return; }
  const lLow = String(label || "").toLowerCase();
  const isExecChange = lLow.includes("price") || lLow.includes("resin") || lLow.includes("foh") || lLow.includes("margin") || lLow.includes("pricing") || lLow.includes("pln") || lLow.includes("kwh") || lLow.includes("rate") || lLow.includes("labor") || lLow.includes("indirect") || lLow.includes("packaging") || lLow.includes("deduction") || lLow.includes("hours/month") || lLow.includes("snapshot");
  if (isExecChange) scheduleSaveExecConfigToFirebase(label, silentSuccess, !lLow.includes("margin") && !lLow.includes("pricing") && !lLow.includes("deduction"));
  else {
    scheduleSavePublicConfigToFirebase(label, silentSuccess);
    if (currentUserRole === "ADMIN" && lLow.includes("machine spec")) {
      publishMktPriceIndexToFirebase();
    }
  }
}

/* ============================================================================
   FIRESTORE CRUD — ALL MODULES
============================================================================ */
async function saveCatalogEntryToFirebase(entry) {
  const saveLabel = `Formula "${entry.name}" (${entry.layerKey})`;
  if (!db) { notifySaveSuccess(saveLabel + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    await writeWithTimeout(db.collection("formula_catalog").doc(makeSafeDocId(entry.id)).set(sanitizeForFirestore({ ...entry, matrix: cloneMatrix(entry.matrix), updatedBy: SESSION_CLIENT_ID }), { merge: true }));
    if (currentUserRole === "ADMIN") await publishMktPriceIndexToFirebase();
    setSyncStatus("Firestore Synced"); notifySaveSuccess(saveLabel); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(saveLabel, getFirebaseErrorReason(err)); return false; }
}

async function batchSaveCatalogToFirebase(entries) {
  if (!entries.length) return false;
  const label = `Sync / Upload (${entries.length} Formulas)`, map = new Map(state.catalog.map((c) => [c.id, c]));
  entries.forEach((e) => { state.deletedCatalogIds = state.deletedCatalogIds.filter((id) => id !== e.id); map.set(e.id, { ...e, matrix: cloneMatrix(e.matrix) }); });
  state.catalog = Array.from(map.values());

  const uniqueByLayerName = new Map();
  entries.forEach((e) => { if (e?.name) uniqueByLayerName.set(`${normalizeLayerKey(e.layerKey)}|${e.name.toLowerCase()}`, e); });
  for (const e of uniqueByLayerName.values()) {
    await autoSyncCartonBarcodeForFormula({ name: e.name, category: e.category, thickness: e.thickness, layerKey: e.layerKey });
  }
  refreshAllCalculatedViews();

  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    for (let i = 0; i < entries.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = db.batch();
      entries.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((e) => batch.set(db.collection("formula_catalog").doc(makeSafeDocId(e.id)), sanitizeForFirestore({ ...e, matrix: cloneMatrix(e.matrix), updatedBy: SESSION_CLIENT_ID }), { merge: true }));
      await writeWithTimeout(batch.commit());
    }
    if (currentUserRole === "ADMIN") await publishMktPriceIndexToFirebase();
    setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function saveCustomerMarginToFirebase(cmObj, oldId = null) {
  const norm = normalizeCustomerMargin(cmObj), label = `Customer Margin "${norm.customer}" (${norm.minMarginPct}% – ${norm.maxMarginPct}%)`;
  const oldObj = oldId ? state.customerMargins.find((c) => c.id === oldId) : null;
  if (oldId && oldId !== norm.id) state.customerMargins = state.customerMargins.filter((c) => c.id !== oldId);
  const idx = state.customerMargins.findIndex((c) => c.id === norm.id);
  if (idx >= 0) state.customerMargins[idx] = norm; else state.customerMargins.unshift(norm);
  refreshAllCalculatedViews();
  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    const ops = [
      writeWithTimeout(db.collection("customer_margins").doc(makeSafeDocId(norm.id)).set(sanitizeForFirestore({ ...norm, updatedBy: SESSION_CLIENT_ID }), { merge: true })),
      publishMktPriceIndexToFirebase()
    ];
    if (oldId && oldId !== norm.id) ops.push(deleteFirestoreDocReliable("customer_margins", oldId, oldObj));
    await Promise.all(ops); setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function deleteCustomerMarginFromFirebase(cmId) {
  const target = state.customerMargins.find((c) => c.id === cmId), label = target ? `Customer Margin "${target.customer}"` : cmId;
  state.customerMargins = state.customerMargins.filter((c) => c.id !== cmId);
  refreshAllCalculatedViews();
  await writeAuditLog("DELETE", "Customer Margin", cmId, `Deleted customer margin rule: ${target?.customer || cmId}`);
  if (!db) { notifyDeleteSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    await Promise.all([deleteFirestoreDocReliable("customer_margins", cmId, target), publishMktPriceIndexToFirebase()]);
    setSyncStatus("Firestore Synced"); notifyDeleteSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function batchSaveCustomerMarginsToFirebase(cmList) {
  const clean = cmList.map((c) => normalizeCustomerMargin(c)).filter((c) => c.customer); if (!clean.length) return false;
  const label = `Excel Upload (${clean.length} Customer Margins)`, map = new Map(state.customerMargins.map((c) => [c.id, c]));
  clean.forEach((c) => map.set(c.id, c)); state.customerMargins = Array.from(map.values());
  refreshAllCalculatedViews();
  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    for (let i = 0; i < clean.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = db.batch();
      clean.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((cm) => batch.set(db.collection("customer_margins").doc(makeSafeDocId(cm.id)), sanitizeForFirestore({ ...cm, updatedBy: SESSION_CLIENT_ID }), { merge: true }));
      await writeWithTimeout(batch.commit());
    }
    await publishMktPriceIndexToFirebase();
    setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function saveCustomerAddressToFirebase(caObj, oldId = null) {
  const norm = normalizeCustomerAddress(caObj), label = `Alamat Customer "${norm.customer}"`;
  const oldObj = oldId ? state.customerAddressesList.find((c) => c.id === oldId) : null;
  if (oldId && oldId !== norm.id) state.customerAddressesList = state.customerAddressesList.filter((c) => c.id !== oldId);
  const idx = state.customerAddressesList.findIndex((c) => c.id === norm.id);
  if (idx >= 0) state.customerAddressesList[idx] = norm; else state.customerAddressesList.unshift(norm);
  refreshAllCalculatedViews();
  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    const ops = [writeWithTimeout(db.collection("customer_addresses").doc(makeSafeDocId(norm.id)).set(sanitizeForFirestore({ ...norm, updatedBy: SESSION_CLIENT_ID }), { merge: true }))];
    if (oldId && oldId !== norm.id) ops.push(deleteFirestoreDocReliable("customer_addresses", oldId, oldObj));
    await Promise.all(ops); setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function deleteCustomerAddressFromFirebase(caId) {
  const target = state.customerAddressesList.find((c) => c.id === caId), label = target ? `Alamat "${target.customer}"` : caId;
  state.customerAddressesList = state.customerAddressesList.filter((c) => c.id !== caId);
  refreshAllCalculatedViews();
  await writeAuditLog("DELETE", "PPIC Customer Address", caId, `Deleted customer address: ${target?.customer || caId}`);
  if (!db) { notifyDeleteSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    await deleteFirestoreDocReliable("customer_addresses", caId, target);
    setSyncStatus("Firestore Synced"); notifyDeleteSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function batchSaveCustomerAddressesToFirebase(caList) {
  const clean = caList.map((c) => normalizeCustomerAddress(c)).filter((c) => c.customer); if (!clean.length) return false;
  const label = `Excel Upload (${clean.length} Alamat Customer)`, map = new Map(state.customerAddressesList.map((c) => [c.id, c]));
  clean.forEach((c) => map.set(c.id, c)); state.customerAddressesList = Array.from(map.values());
  refreshAllCalculatedViews();
  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    for (let i = 0; i < clean.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = db.batch();
      clean.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((ca) => batch.set(db.collection("customer_addresses").doc(makeSafeDocId(ca.id)), sanitizeForFirestore({ ...ca, updatedBy: SESSION_CLIENT_ID }), { merge: true }));
      await writeWithTimeout(batch.commit());
    }
    setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function saveCartonDbItemToFirebase(ctnObj, oldId = null) {
  const norm = normalizeCartonDbItem(ctnObj), label = `Barcode "${norm.prefix}" (${norm.layerKey} • ${norm.product})`;
  const oldObj = oldId ? state.cartonDb.find((c) => c.id === oldId) : null;
  if (oldId && oldId !== norm.id) state.cartonDb = state.cartonDb.filter((c) => c.id !== oldId);
  const idx = state.cartonDb.findIndex((c) => c.id === norm.id);
  if (idx >= 0) state.cartonDb[idx] = norm; else state.cartonDb.unshift(norm);
  refreshAllCalculatedViews();
  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    const ops = [writeWithTimeout(db.collection("fg_barcodes").doc(makeSafeDocId(norm.id)).set(sanitizeForFirestore({ ...norm, isCartonMaster: true, updatedBy: SESSION_CLIENT_ID }), { merge: true }))];
    if (oldId && oldId !== norm.id) ops.push(deleteFirestoreDocReliable("fg_barcodes", oldId, oldObj));
    await Promise.all(ops); setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function deleteCartonDbItemFromFirebase(ctnId) {
  const target = state.cartonDb.find((c) => c.id === ctnId), label = target ? `Barcode "${target.prefix}"` : ctnId;
  state.cartonDb = state.cartonDb.filter((c) => c.id !== ctnId); refreshAllCalculatedViews();
  await writeAuditLog("DELETE", "Barcode DB", ctnId, `Deleted barcode master ${target?.prefix || ctnId} (${target?.product || ""})`);
  if (!db) { notifyDeleteSuccess(label + " (Local)"); return true; }
  try { setSyncStatus("Saving..."); await deleteFirestoreDocReliable("fg_barcodes", ctnId, target); setSyncStatus("Firestore Synced"); notifyDeleteSuccess(label); return true; }
  catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function syncCartonDbFromFormulaCatalog() {
  const activeCat = (state.catalog || []).filter((c) => !state.deletedCatalogIds.includes(c.id));
  const uniqueEntries = new Map();
  activeCat.forEach((c) => {
    const lk = normalizeLayerKey(c.layerKey);
    const key = `${lk}|${c.name.toLowerCase()}`;
    if (!uniqueEntries.has(key)) uniqueEntries.set(key, { ...c, layerKey: lk });
  });

  let syncedCount = 0;
  for (const entry of uniqueEntries.values()) {
    const lk = entry.layerKey;
    const exactMatch = (state.cartonDb || []).find((c) =>
      c.product.toLowerCase() === entry.name.toLowerCase() &&
      normalizeLayerKey(c.layerKey) === lk &&
      String(c.prefix || "").startsWith("SUR-") &&
      String(c.prefix || "").endsWith(`-${lk}`)
    );
    if (!exactMatch) {
      await autoSyncCartonBarcodeForFormula({
        name: entry.name,
        oldName: entry.name,
        category: entry.category || inferCategoryFromName(entry.name),
        thickness: entry.thickness,
        layerKey: lk
      });
      syncedCount++;
    }
  }

  refreshAllCalculatedViews();
  if (!syncedCount) {
    showToast("success", "Sudah Sinkron", "Semua formula 3L & 5L sudah memiliki barcode SUR-...-3L / SUR-...-5L (1–6 Roll).");
  } else {
    notifySaveSuccess(`Sinkronisasi ${syncedCount} Barcode Formula (3L & 5L • 1–6 Roll)`);
  }
}

async function saveWhTxToFirebase(txObj, oldId = null) {
  const norm = normalizeWhTx(txObj), label = `${norm.direction} ${norm.warehouse.toUpperCase()} "${norm.docNo}"`;
  const oldObj = oldId ? state.whTransactions.find((x) => x.id === oldId) : null;
  if (oldId && oldId !== norm.id) state.whTransactions = state.whTransactions.filter((x) => x.id !== oldId);
  const idx = state.whTransactions.findIndex((x) => x.id === norm.id);
  if (idx >= 0) state.whTransactions[idx] = norm; else state.whTransactions.unshift(norm);

  const invId = `${norm.warehouse}__${norm.code}`;
  let newInvItem = null;
  if (!state.ppicInventory.some((it) => it.type === norm.warehouse && it.code.toUpperCase() === norm.code.toUpperCase())) {
    newInvItem = normalizeInvItem({ id: invId, type: norm.warehouse, code: norm.code, name: norm.name, category: norm.warehouse.toUpperCase(), supplier: norm.supplier || "-", qty: 0, unit: norm.unit, minStock: 0, price: norm.price }, norm.warehouse);
    state.ppicInventory.push(newInvItem);
  }
  refreshAllCalculatedViews();
  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    const ops = [writeWithTimeout(db.collection("wh_transactions").doc(makeSafeDocId(norm.id)).set(sanitizeForFirestore({ ...norm, updatedBy: SESSION_CLIENT_ID }), { merge: true }))];
    if (oldId && oldId !== norm.id) ops.push(deleteFirestoreDocReliable("wh_transactions", oldId, oldObj));
    if (newInvItem) ops.push(writeWithTimeout(db.collection("ppic_inventory").doc(makeSafeDocId(newInvItem.id)).set(sanitizeForFirestore({ ...newInvItem, updatedBy: SESSION_CLIENT_ID }), { merge: true })));
    await Promise.all(ops);
    if (norm.direction === "BBK" && norm.spk && (norm.warehouse === "rm" || norm.warehouse === "aux")) {
      await autoSyncWasteTheoryFromActuals([norm.spk], true);
    }
    setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function deleteWhTxFromFirebase(txId) {
  const target = state.whTransactions.find((x) => x.id === txId), label = `Transaction "${target?.docNo || txId}"`;
  state.whTransactions = state.whTransactions.filter((x) => x.id !== txId); refreshAllCalculatedViews();
  await writeAuditLog("DELETE", `Warehouse ${target?.direction || "TX"}`, target?.docNo || txId, `Deleted ${target?.warehouse || ""} ${target?.code || ""} Qty: ${target?.qty || 0}`);
  if (!db) { notifyDeleteSuccess(label + " (Local)"); return true; }
  try { setSyncStatus("Saving..."); await deleteFirestoreDocReliable("wh_transactions", txId, target); setSyncStatus("Firestore Synced"); notifyDeleteSuccess(label); return true; }
  catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function batchSaveWhTxToFirebase(txList, wh, dir, sourceTag = "Excel") {
  const clean = txList.map((x) => normalizeWhTx(x, wh, dir)).filter((x) => x.code && x.qty > 0);
  if (!clean.length) return false;
  const label = `${sourceTag} — ${dir} ${wh.toUpperCase()} (${clean.length} items)`;
  const map = new Map(state.whTransactions.map((x) => [x.id, x]));
  const newInvItems = [];
  clean.forEach((x) => {
    map.set(x.id, x);
    const existsInv = state.ppicInventory.some((it) => it.type === wh && it.code.toUpperCase() === x.code.toUpperCase())
      || newInvItems.some((it) => it.code.toUpperCase() === x.code.toUpperCase());
    if (!existsInv) {
      const invItem = normalizeInvItem({ id: `${wh}__${x.code}`, type: wh, code: x.code, name: x.name, category: wh.toUpperCase(), supplier: x.supplier || "-", qty: 0, unit: x.unit, minStock: 0, price: x.price }, wh);
      newInvItems.push(invItem); state.ppicInventory.push(invItem);
    }
  });
  state.whTransactions = Array.from(map.values());
  refreshAllCalculatedViews();
  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    for (let i = 0; i < clean.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = db.batch();
      clean.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((x) => batch.set(db.collection("wh_transactions").doc(makeSafeDocId(x.id)), sanitizeForFirestore({ ...x, updatedBy: SESSION_CLIENT_ID }), { merge: true }));
      await writeWithTimeout(batch.commit());
    }
    for (let i = 0; i < newInvItems.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = db.batch();
      newInvItems.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((it) => batch.set(db.collection("ppic_inventory").doc(makeSafeDocId(it.id)), sanitizeForFirestore({ ...it, updatedBy: SESSION_CLIENT_ID }), { merge: true }));
      await writeWithTimeout(batch.commit());
    }
    setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function saveFgSjToFirebase(sjObj, oldId = null) {
  const norm = normalizeFgSj(sjObj), label = `SJ FG "${norm.sjNo}" (${fmtNum(norm.qtyRolls)} Rolls)`;
  const oldObj = oldId ? state.fgSuratJalan.find((s) => s.id === oldId) : null;
  if (oldId && oldId !== norm.id) state.fgSuratJalan = state.fgSuratJalan.filter((s) => s.id !== oldId);
  const idx = state.fgSuratJalan.findIndex((s) => s.id === norm.id);
  if (idx >= 0) state.fgSuratJalan[idx] = norm; else state.fgSuratJalan.unshift(norm);
  refreshAllCalculatedViews();
  if (!db) { notifySaveSuccess(label + " (Local)"); return norm; }
  try {
    setSyncStatus("Saving...");
    const ops = [writeWithTimeout(db.collection("fg_surat_jalan").doc(makeSafeDocId(norm.id)).set(sanitizeForFirestore({ ...norm, updatedBy: SESSION_CLIENT_ID }), { merge: true }))];
    if (oldId && oldId !== norm.id) ops.push(deleteFirestoreDocReliable("fg_surat_jalan", oldId, oldObj));
    await Promise.all(ops); setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return norm;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return null; }
}

async function deleteFgSjFromFirebase(sjId) {
  const target = state.fgSuratJalan.find((s) => s.id === sjId), label = `SJ FG "${target?.sjNo || sjId}"`;
  state.fgSuratJalan = state.fgSuratJalan.filter((s) => s.id !== sjId); refreshAllCalculatedViews();
  await writeAuditLog("DELETE", "SJ FG", target?.sjNo || sjId, `Deleted SJ FG for SPK ${target?.spk || "-"} (${target?.qtyRolls || 0} Rolls)`);
  if (!db) { notifyDeleteSuccess(label + " (Local)"); return true; }
  try { setSyncStatus("Saving..."); await deleteFirestoreDocReliable("fg_surat_jalan", sjId, target); setSyncStatus("Firestore Synced"); notifyDeleteSuccess(label); return true; }
  catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function batchSaveFgSjToFirebase(sjList, sourceTag = "TXT") {
  const clean = sjList.map((s) => normalizeFgSj(s)).filter((s) => s.sjNo && s.qtyRolls > 0);
  if (!clean.length) return false;
  const label = `${sourceTag} Upload SJ FG (${clean.length} items)`;
  const map = new Map(state.fgSuratJalan.map((s) => [s.id, s]));
  clean.forEach((s) => map.set(s.id, s));
  state.fgSuratJalan = Array.from(map.values());
  refreshAllCalculatedViews();
  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    for (let i = 0; i < clean.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = db.batch();
      clean.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((s) => batch.set(db.collection("fg_surat_jalan").doc(makeSafeDocId(s.id)), sanitizeForFirestore({ ...s, updatedBy: SESSION_CLIENT_ID }), { merge: true }));
      await writeWithTimeout(batch.commit());
    }
    setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function saveWasteTheoryToFirebase(wtObj, oldId = null) {
  const norm = normalizeWasteTheory(wtObj), label = `Waste Theory "${norm.spk}" (${fmtPct(norm.wastePct, 2)})`;
  const oldObj = oldId ? state.wasteTheory.find((w) => w.id === oldId) : null;
  if (oldId && oldId !== norm.id) state.wasteTheory = state.wasteTheory.filter((w) => w.id !== oldId);
  const idx = state.wasteTheory.findIndex((w) => w.id === norm.id);
  if (idx >= 0) state.wasteTheory[idx] = norm; else state.wasteTheory.unshift(norm);
  refreshAllCalculatedViews();
  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    const ops = [writeWithTimeout(db.collection("waste_theory").doc(makeSafeDocId(norm.id)).set(sanitizeForFirestore({ ...norm, updatedBy: SESSION_CLIENT_ID }), { merge: true }))];
    if (oldId && oldId !== norm.id) ops.push(deleteFirestoreDocReliable("waste_theory", oldId, oldObj));
    await Promise.all(ops); setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function autoSyncWasteTheoryFromActuals(targetSpks = null, silent = false) {
  const spkSet = new Set();
  if (Array.isArray(targetSpks) && targetSpks.length) {
    targetSpks.forEach((s) => { if (s && s !== "-") spkSet.add(String(s).trim()); });
  } else {
    (state.dailyReports || []).forEach((r) => { if (r?.spk && r.spk !== "-") spkSet.add(r.spk); });
    (state.whTransactions || []).forEach((tx) => { if (tx?.direction === "BBK" && tx.spk) spkSet.add(tx.spk); });
    (state.wasteTheory || []).forEach((w) => { if (w?.spk && w.spk !== "-") spkSet.add(w.spk); });
  }

  const toSave = [];
  spkSet.forEach((spk) => {
    const acc = getActualFgAccForSpk(spk);
    const bbk = getBbkTotalsForSpk(spk);
    if (!acc.hasAcc && bbk.bonRmKg <= 0 && bbk.bonAuxKg <= 0) return;
    const wtId = `WT-${spk}`;
    const existing = state.wasteTheory.find((w) => w.id === wtId || w.spk.toUpperCase() === spk.toUpperCase());
    const updated = normalizeWasteTheory({
      ...(existing || {}),
      id: existing?.id || wtId,
      date: acc.lastDate || existing?.date || getLocalTodayStr(),
      spk,
      line: acc.line || existing?.line || "Line 1",
      product: acc.product || existing?.product || PRODUCT_CATALOG[0],
      wipStartKg: existing ? existing.wipStartKg : 0,
      bonRmKg: bbk.bonRmKg > 0 ? bbk.bonRmKg : (existing?.bonRmKg || 0),
      bonAuxKg: bbk.bonAuxKg > 0 ? bbk.bonAuxKg : (existing?.bonAuxKg || 0),
      outputKg: acc.hasAcc ? acc.accNettKg : (existing?.outputKg || 0),
      wipEndKg: existing ? existing.wipEndKg : 0,
      notes: `Auto-Sync: FG ACC ${fmtNum(acc.accRolls)} Roll (${fmtNum(acc.accNettKg, 1)} kg) & BBK RM+Cling Aktual`,
      updatedAt: Date.now()
    });
    toSave.push(updated);
  });

  if (!toSave.length) {
    if (!silent) showToast("warning", "Belum Ada Data Aktual", "Belum ada SPK yang memiliki transaksi BBK RM/Cling atau FG ACC PPIC.");
    return false;
  }

  const map = new Map(state.wasteTheory.map((w) => [w.id, w]));
  toSave.forEach((w) => map.set(w.id, w));
  state.wasteTheory = Array.from(map.values()).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  refreshAllCalculatedViews();

  if (!db) { if (!silent) notifySaveSuccess(`Auto-Sync Waste Theory (${toSave.length} SPK)`); return true; }
  try {
    setSyncStatus("Saving...");
    for (let i = 0; i < toSave.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = db.batch();
      toSave.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((w) => {
        batch.set(db.collection("waste_theory").doc(makeSafeDocId(w.id)), sanitizeForFirestore({ ...w, updatedBy: SESSION_CLIENT_ID }), { merge: true });
      });
      await writeWithTimeout(batch.commit());
    }
    setSyncStatus("Firestore Synced");
    if (!silent) notifySaveSuccess(`Auto-Sync Waste Theory Aktual (${toSave.length} SPK)`);
    return true;
  } catch (err) {
    console.error(err); setSyncStatus("Firestore Save Error");
    if (!silent) notifySaveError("Auto-Sync Waste Theory", getFirebaseErrorReason(err));
    return false;
  }
}

async function deleteWasteTheoryFromFirebase(wtId) {
  const target = state.wasteTheory.find((w) => w.id === wtId), label = `Waste Theory "${target?.spk || wtId}"`;
  state.wasteTheory = state.wasteTheory.filter((w) => w.id !== wtId); refreshAllCalculatedViews();
  await writeAuditLog("DELETE", "Waste Theory", target?.spk || wtId, `Deleted Waste Theory record for ${target?.product || ""}`);
  if (!db) { notifyDeleteSuccess(label + " (Local)"); return true; }
  try { setSyncStatus("Saving..."); await deleteFirestoreDocReliable("waste_theory", wtId, target); setSyncStatus("Firestore Synced"); notifyDeleteSuccess(label); return true; }
  catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function batchSaveWasteTheoryToFirebase(wtList, sourceTag = "Excel") {
  const clean = wtList.map((w) => normalizeWasteTheory(w)).filter((w) => w.spk && w.spk !== "-"); if (!clean.length) return false;
  const label = `${sourceTag} Upload Waste Theory (${clean.length} items)`, map = new Map(state.wasteTheory.map((w) => [w.id, w]));
  clean.forEach((w) => map.set(w.id, w)); state.wasteTheory = Array.from(map.values()); refreshAllCalculatedViews();
  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    for (let i = 0; i < clean.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = db.batch();
      clean.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((w) => batch.set(db.collection("waste_theory").doc(makeSafeDocId(w.id)), sanitizeForFirestore({ ...w, updatedBy: SESSION_CLIENT_ID }), { merge: true }));
      await writeWithTimeout(batch.commit());
    }
    setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function saveMktJoAndAutoQueuePpic(mjoObj, oldId = null) {
  const fgAvail = getProductFgAvailability(mjoObj.product, mjoObj.micron, oldId || mjoObj.spk);
  const qtyOrdered = Math.max(1, Number(mjoObj.qtyRolls) || 0);
  let requestedAlloc = mjoObj.readyFgRolls !== undefined && mjoObj.readyFgRolls !== null && mjoObj.readyFgRolls !== ""
    ? Math.max(0, Number(mjoObj.readyFgRolls) || 0)
    : Math.min(fgAvail.freeFgRolls, qtyOrdered);
  const usedFg = Math.min(requestedAlloc, fgAvail.freeFgRolls, qtyOrdered);
  const needProd = Math.max(0, qtyOrdered - usedFg);
  const status = needProd === 0 ? "READY STOCK" : (usedFg > 0 ? "PARTIAL — SENT TO PPIC" : "FULL — SENT TO PPIC");

  const normMjo = normalizeMktJobOrder({ ...mjoObj, readyFgRolls: usedFg, needProdRolls: needProd, status, isCanceled: false, canceledAt: null, updatedAt: Date.now() });
  const oldMjoObj = oldId ? state.mktJobOrders.find((m) => m.id === oldId) : null;
  if (oldId && oldId !== normMjo.id) state.mktJobOrders = state.mktJobOrders.filter((m) => m.id !== oldId);
  const idx = state.mktJobOrders.findIndex((m) => m.id === normMjo.id);
  if (idx >= 0) state.mktJobOrders[idx] = normMjo; else state.mktJobOrders.unshift(normMjo);

  let syncedPpicJo = null, deletePpicObj = null;
  if (needProd > 0) {
    const existingPpic = state.ppicJobOrders.find((j) => j.id === normMjo.spk || j.spk === normMjo.spk);
    const est = estimateJobOrderDuration({ ...normMjo, qtyRolls: needProd, line: existingPpic?.line || "Line 1" });
    const autoNote = usedFg > 0
      ? `PO Marketing (Order ${fmtNum(qtyOrdered)} | Alokasi FG ${fmtNum(usedFg)} → Prod ${fmtNum(needProd)})${normMjo.notes ? " — " + normMjo.notes : ""}`
      : `PO Marketing (Full Prod ${fmtNum(needProd)} Roll)${normMjo.notes ? " — " + normMjo.notes : ""}`;

    syncedPpicJo = normalizeJobOrder({
      ...(existingPpic || {}),
      id: normMjo.spk, spk: normMjo.spk, poDate: normMjo.poDate, customer: normMjo.customer,
      category: normMjo.category, product: normMjo.product, layer: normMjo.layer, line: existingPpic?.line || "Line 1",
      specMode: normMjo.specMode, micron: normMjo.micron, width: normMjo.width, length: normMjo.length,
      orderRolls: qtyOrdered, fgReadyRolls: usedFg, qtyRolls: needProd,
      grossRoll: normMjo.grossRoll, coreRoll: normMjo.coreRoll, dueDate: normMjo.dueDate,
      minShifts: est.minShifts,
      plannedShifts: existingPpic?.isScheduled ? Math.max(est.minShifts, existingPpic.plannedShifts || est.minShifts) : est.minShifts,
      isScheduled: existingPpic ? existingPpic.isScheduled : false,
      isCanceled: false, canceledAt: null,
      scheduleDate: existingPpic ? existingPpic.scheduleDate : "", scheduleShift: existingPpic ? existingPpic.scheduleShift : 1,
      finishDate: existingPpic ? existingPpic.finishDate : "", finishShift: existingPpic ? existingPpic.finishShift : 1,
      source: "MARKETING", notes: existingPpic?.notes && existingPpic.isScheduled ? existingPpic.notes : autoNote, updatedAt: Date.now()
    });
    const pIdx = state.ppicJobOrders.findIndex((j) => j.id === syncedPpicJo.id);
    if (pIdx >= 0) state.ppicJobOrders[pIdx] = syncedPpicJo; else state.ppicJobOrders.unshift(syncedPpicJo);
  } else {
    const existingPpic = state.ppicJobOrders.find((j) => (j.id === normMjo.spk || j.spk === normMjo.spk) && !j.isScheduled);
    if (existingPpic) {
      deletePpicObj = existingPpic;
      state.ppicJobOrders = state.ppicJobOrders.filter((j) => j.id !== existingPpic.id);
    }
  }

  refreshAllCalculatedViews();
  const label = needProd > 0 ? `PO "${normMjo.spk}" (FG: ${fmtNum(usedFg)} → ${status}: ${fmtNum(needProd)} Roll)` : `PO "${normMjo.spk}" (Ready Stock FG ${fmtNum(usedFg)} Roll)`;
  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    const ops = [writeWithTimeout(db.collection("mkt_job_orders").doc(makeSafeDocId(normMjo.id)).set(sanitizeForFirestore({ ...normMjo, updatedBy: SESSION_CLIENT_ID }), { merge: true }))];
    if (oldId && oldId !== normMjo.id) ops.push(deleteFirestoreDocReliable("mkt_job_orders", oldId, oldMjoObj));
    if (syncedPpicJo) ops.push(writeWithTimeout(db.collection("ppic_job_orders").doc(makeSafeDocId(syncedPpicJo.id)).set(sanitizeForFirestore({ ...syncedPpicJo, updatedBy: SESSION_CLIENT_ID }), { merge: true })));
    if (deletePpicObj) ops.push(deleteFirestoreDocReliable("ppic_job_orders", deletePpicObj.id, deletePpicObj));
    await Promise.all(ops); setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function cancelMktJoAndSyncPpic(mjoId) {
  const mjo = state.mktJobOrders.find((m) => m.id === mjoId || m.spk === mjoId);
  const ppicJo = state.ppicJobOrders.find((j) => j.id === mjoId || j.spk === mjoId);
  const nowTs = Date.now(), spkLbl = mjo?.spk || ppicJo?.spk || mjoId, label = `Cancel PO "${spkLbl}"`;

  let updatedMjo = null, updatedPpic = null;
  if (mjo) {
    updatedMjo = normalizeMktJobOrder({ ...mjo, isCanceled: true, status: "CANCELED PO", canceledAt: nowTs, updatedAt: nowTs });
    state.mktJobOrders = state.mktJobOrders.map((m) => (m.id === mjo.id ? updatedMjo : m));
  }
  if (ppicJo) {
    updatedPpic = normalizeJobOrder({ ...ppicJo, isCanceled: true, isScheduled: false, canceledAt: nowTs, updatedAt: nowTs });
    state.ppicJobOrders = state.ppicJobOrders.map((j) => (j.id === ppicJo.id ? updatedPpic : j));
  }
  refreshAllCalculatedViews();
  await writeAuditLog("PO_CANCEL", "JO Marketing / PPIC", spkLbl, `PO Canceled for ${mjo?.customer || ppicJo?.customer || "-"} (${mjo?.product || ppicJo?.product || "-"})`);

  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    const ops = [];
    if (updatedMjo) ops.push(writeWithTimeout(db.collection("mkt_job_orders").doc(makeSafeDocId(updatedMjo.id)).set(sanitizeForFirestore({ ...updatedMjo, updatedBy: SESSION_CLIENT_ID }), { merge: true })));
    if (updatedPpic) ops.push(writeWithTimeout(db.collection("ppic_job_orders").doc(makeSafeDocId(updatedPpic.id)).set(sanitizeForFirestore({ ...updatedPpic, updatedBy: SESSION_CLIENT_ID }), { merge: true })));
    await Promise.all(ops);
    setSyncStatus("Firestore Synced");
    showToast("warning", state.lang === "id" ? "PO Dibatalkan (Canceled)" : "PO Canceled",
      state.lang === "id" ? `${label} dipindahkan ke arsip Canceled PO.` : `${label} moved to Canceled PO archive.`);
    return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function restoreMktJoAndSyncPpic(mjoId) {
  const mjo = state.mktJobOrders.find((m) => m.id === mjoId || m.spk === mjoId);
  const ppicJo = state.ppicJobOrders.find((j) => j.id === mjoId || j.spk === mjoId);
  const nowTs = Date.now(), spkLbl = mjo?.spk || ppicJo?.spk || mjoId, label = `Restore PO "${spkLbl}"`;

  let updatedMjo = null, updatedPpic = null;
  if (mjo) {
    updatedMjo = normalizeMktJobOrder({ ...mjo, isCanceled: false, status: "", canceledAt: null, updatedAt: nowTs });
    state.mktJobOrders = state.mktJobOrders.map((m) => (m.id === mjo.id ? updatedMjo : m));
  }
  if (ppicJo) {
    updatedPpic = normalizeJobOrder({ ...ppicJo, isCanceled: false, canceledAt: null, updatedAt: nowTs });
    state.ppicJobOrders = state.ppicJobOrders.map((j) => (j.id === ppicJo.id ? updatedPpic : j));
  }
  refreshAllCalculatedViews();
  await writeAuditLog("PO_CANCEL", "JO Marketing / PPIC", spkLbl, `PO Restored from Canceled Archive to Active`);

  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    const ops = [];
    if (updatedMjo) ops.push(writeWithTimeout(db.collection("mkt_job_orders").doc(makeSafeDocId(updatedMjo.id)).set(sanitizeForFirestore({ ...updatedMjo, updatedBy: SESSION_CLIENT_ID }), { merge: true })));
    if (updatedPpic) ops.push(writeWithTimeout(db.collection("ppic_job_orders").doc(makeSafeDocId(updatedPpic.id)).set(sanitizeForFirestore({ ...updatedPpic, updatedBy: SESSION_CLIENT_ID }), { merge: true })));
    await Promise.all(ops);
    setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function deleteMktJoPermanentlyFromFirebase(mjoId) {
  const mjo = state.mktJobOrders.find((m) => m.id === mjoId || m.spk === mjoId);
  const ppicJo = state.ppicJobOrders.find((j) => j.id === mjoId || j.spk === mjoId);
  const spkLbl = mjo?.spk || ppicJo?.spk || mjoId, label = `PO "${spkLbl}"`;
  state.mktJobOrders = state.mktJobOrders.filter((m) => m.id !== mjoId && m.spk !== mjoId);
  state.ppicJobOrders = state.ppicJobOrders.filter((j) => j.id !== mjoId && j.spk !== mjoId);
  refreshAllCalculatedViews();
  await writeAuditLog("DELETE", "JO Marketing / PPIC", spkLbl, `Permanently deleted PO ${spkLbl} (${mjo?.customer || ppicJo?.customer || "-"})`);
  if (!db) { notifyDeleteSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    const ops = [];
    if (mjo) ops.push(deleteFirestoreDocReliable("mkt_job_orders", mjo.id, mjo));
    else ops.push(deleteFirestoreDocReliable("mkt_job_orders", mjoId));
    if (ppicJo) ops.push(deleteFirestoreDocReliable("ppic_job_orders", ppicJo.id, ppicJo));
    else ops.push(deleteFirestoreDocReliable("ppic_job_orders", mjoId));
    await Promise.all(ops); setSyncStatus("Firestore Synced"); notifyDeleteSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function saveDailyReportToFirebase(newEntry) {
  const saveLabel = `Daily Report (${newEntry.spk || newEntry.date})`;
  if (!db) { notifySaveSuccess(saveLabel + " (Local)"); return true; }
  try { setSyncStatus("Saving..."); await writeWithTimeout(db.collection("daily_reports").add(sanitizeForFirestore({ ...normalizeDailyReport(newEntry), createdAt: Date.now(), updatedBy: SESSION_CLIENT_ID }))); setSyncStatus("Firestore Synced"); notifySaveSuccess(saveLabel); return true; }
  catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(saveLabel, getFirebaseErrorReason(err)); return false; }
}

async function batchSaveDailyReportsToFirebase(drList) {
  const clean = drList.map((r) => normalizeDailyReport(r)).filter((r) => r.date && r.spk); if (!clean.length) return false;
  const label = `Excel Upload (${clean.length} Daily Reports)`;
  if (!db) { state.dailyReports.push(...clean); refreshAllCalculatedViews(); notifySaveSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    const baseTime = Date.now();
    for (let i = 0; i < clean.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = db.batch();
      clean.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((r, idx) => batch.set(db.collection("daily_reports").doc(), sanitizeForFirestore({ ...r, createdAt: baseTime + i + idx, updatedBy: SESSION_CLIENT_ID })));
      await writeWithTimeout(batch.commit());
    }
    setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function updateDailyReportInFirebase(docId, localIdx, updatedEntry) {
  const norm = normalizeDailyReport(updatedEntry), saveLabel = `Update Daily Report (${norm.spk || norm.date})`;
  const existing = (docId ? state.dailyReports.find((r) => r._id === docId) : null) || state.dailyReports[localIdx];
  const merged = { ...norm, _id: docId || existing?._id || undefined, createdAt: existing?.createdAt || Date.now(), ppicAccStatus: existing?.ppicAccStatus || norm.ppicAccStatus || "PENDING", ppicAccQty: existing?.ppicAccQty !== undefined ? existing.ppicAccQty : norm.ppicAccQty, ppicAccAt: existing?.ppicAccAt || norm.ppicAccAt || null, updatedAt: Date.now() };
  const targetIdx = docId ? state.dailyReports.findIndex((r) => r._id === docId) : localIdx;
  if (targetIdx >= 0 && targetIdx < state.dailyReports.length) state.dailyReports[targetIdx] = merged;
  refreshAllCalculatedViews();
  if (!db || !docId) { notifySaveSuccess(saveLabel + (db ? "" : " (Local)")); return true; }
  try { setSyncStatus("Saving..."); const { _id, ...toSave } = merged; await writeWithTimeout(db.collection("daily_reports").doc(docId).set(sanitizeForFirestore({ ...toSave, updatedBy: SESSION_CLIENT_ID }), { merge: true })); setSyncStatus("Firestore Synced"); notifySaveSuccess(saveLabel); return true; }
  catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(saveLabel, getFirebaseErrorReason(err)); return false; }
}

async function deleteDailyReportFromFirebase(docId, localIdx, labelHint = "") {
  const label = `Daily Report (${labelHint || docId || "Log"})`;
  if (docId) state.dailyReports = state.dailyReports.filter((r) => r._id !== docId);
  else if (Number.isInteger(localIdx) && localIdx >= 0) state.dailyReports.splice(localIdx, 1);
  refreshAllCalculatedViews();
  await writeAuditLog("DELETE", "Daily Report", labelHint || docId || "Log", `Permanently deleted shift log ${labelHint || docId}`);
  if (!db || !docId) { notifyDeleteSuccess(label + (db ? "" : " (Local)")); return true; }
  try { setSyncStatus("Saving..."); await writeWithTimeout(db.collection("daily_reports").doc(docId).delete()); setSyncStatus("Firestore Synced"); notifyDeleteSuccess(label); return true; }
  catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function updateDailyReportAccInFirebase(reportDocId, accQty, drRow) {
  const label = `Finish Good ACC (${drRow.spk})`, nowTs = Date.now(), netPerRoll = drRow.qty > 0 ? Math.max(0, drRow.gross - drRow.core) : 0, fgId = `fg__${drRow.spk}`;
  const idx = state.dailyReports.findIndex((r) => (r._id && r._id === reportDocId) || (!r._id && r === drRow));
  const prevAccQty = idx >= 0 && state.dailyReports[idx].ppicAccStatus === "ACC" ? (Number(state.dailyReports[idx].ppicAccQty) || 0) : 0;
  if (idx >= 0) state.dailyReports[idx] = { ...state.dailyReports[idx], ppicAccStatus: "ACC", ppicAccQty: accQty, ppicAccAt: nowTs };

  const deltaRolls = accQty - prevAccQty, deltaNettKg = deltaRolls * netPerRoll;
  const existingFg = state.ppicInventory.find((it) => it.id === fgId);
  const updatedFg = existingFg
    ? normalizeInvItem({ ...existingFg, qty: Math.max(0, existingFg.qty + deltaRolls), price: Math.max(0, (Number(existingFg.price) || 0) + deltaNettKg), updatedAt: nowTs }, "fg")
    : normalizeInvItem({ id: fgId, type: "fg", code: drRow.spk, name: drRow.product, category: `${drRow.thickness}µm / ${drRow.line}`, supplier: "Gudang Finish Good", qty: Math.max(0, accQty), unit: "Rolls", minStock: 0, price: Math.max(0, accQty * netPerRoll), updatedAt: nowTs }, "fg");
  if (existingFg) state.ppicInventory = state.ppicInventory.map((it) => (it.id === fgId ? updatedFg : it)); else state.ppicInventory.push(updatedFg);

  let updatedJo = null, shortageMsg = "";
  const joIdx = state.ppicJobOrders.findIndex((j) => String(j.spk || "").trim().toUpperCase() === String(drRow.spk || "").trim().toUpperCase());
  if (joIdx >= 0) {
    const jo = normalizeJobOrder(state.ppicJobOrders[joIdx]);
    const postInfo = computeJobOrderStatus(jo);
    if (postInfo.shortageRolls > 0 && (accQty < drRow.qty || postInfo.drProdRolls >= jo.qtyRolls)) {
      const cleanNote = (jo.notes || "").replace(/\s*\|?\s*\[Kurang ACC.*$/i, "").trim();
      updatedJo = normalizeJobOrder({
        ...jo, isScheduled: false, rescheduleRequestedAt: nowTs,
        notes: `${cleanNote ? cleanNote + " | " : ""}[Kurang ACC PPIC: Sisa ${fmtNum(postInfo.shortageRolls)} Roll → Perlu Reschedule]`,
        updatedAt: nowTs
      });
      state.ppicJobOrders[joIdx] = updatedJo;
      shortageMsg = `Selisih ${fmtNum(postInfo.shortageRolls)} Roll otomatis masuk antrean RESCHEDULE di PPIC Planning.`;
    } else if (postInfo.shortageRolls <= 0 && jo.rescheduleRequestedAt) {
      updatedJo = normalizeJobOrder({ ...jo, rescheduleRequestedAt: null, updatedAt: nowTs });
      state.ppicJobOrders[joIdx] = updatedJo;
    }
  }

  refreshAllCalculatedViews();
  if (!db) {
    await autoSyncWasteTheoryFromActuals([drRow.spk], true);
    if (shortageMsg) showToast("warning", `ACC Variance — ${drRow.spk}`, shortageMsg, 6500);
    else notifySaveSuccess(label + " (Local)");
    return true;
  }
  try {
    setSyncStatus("Saving...");
    const ops = [writeWithTimeout(db.collection("ppic_inventory").doc(makeSafeDocId(updatedFg.id)).set(sanitizeForFirestore({ ...updatedFg, updatedBy: SESSION_CLIENT_ID }), { merge: true }))];
    if (reportDocId) ops.push(writeWithTimeout(db.collection("daily_reports").doc(reportDocId).set(sanitizeForFirestore({ ppicAccStatus: "ACC", ppicAccQty: accQty, ppicAccAt: nowTs, updatedBy: SESSION_CLIENT_ID }), { merge: true })));
    if (updatedJo) ops.push(writeWithTimeout(db.collection("ppic_job_orders").doc(makeSafeDocId(updatedJo.id)).set(sanitizeForFirestore({ ...updatedJo, updatedBy: SESSION_CLIENT_ID }), { merge: true })));
    await Promise.all(ops);
    await autoSyncWasteTheoryFromActuals([drRow.spk], true);
    setSyncStatus("Firestore Synced");
    if (shortageMsg) showToast("warning", "ACC Disimpan — Perlu Reschedule", shortageMsg, 6500);
    else notifySaveSuccess(label);
    return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function saveJobOrderToFirebase(joObj) {
  const norm = normalizeJobOrder(joObj), label = `Schedule "${norm.spk}"`;
  const idx = state.ppicJobOrders.findIndex((j) => j.id === norm.id);
  if (idx >= 0) state.ppicJobOrders[idx] = { ...state.ppicJobOrders[idx], ...norm }; else state.ppicJobOrders.unshift(norm);
  refreshAllCalculatedViews();
  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try { setSyncStatus("Saving..."); await writeWithTimeout(db.collection("ppic_job_orders").doc(makeSafeDocId(norm.id)).set(sanitizeForFirestore({ ...norm, updatedBy: SESSION_CLIENT_ID }), { merge: true })); setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true; }
  catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function deleteJobOrderFromFirebase(jobId) {
  const target = state.ppicJobOrders.find((j) => j.id === jobId), label = `Job Order "${target?.spk || jobId}"`;
  state.ppicJobOrders = state.ppicJobOrders.filter((j) => j.id !== jobId); refreshAllCalculatedViews();
  await writeAuditLog("DELETE", "PPIC Planning", target?.spk || jobId, `Deleted manual Job Order ${target?.spk || jobId}`);
  if (!db) { notifyDeleteSuccess(label + " (Local)"); return true; }
  try { setSyncStatus("Saving..."); await deleteFirestoreDocReliable("ppic_job_orders", jobId, target); setSyncStatus("Firestore Synced"); notifyDeleteSuccess(label); return true; }
  catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function batchSaveJobOrdersToFirebase(joList, sourceTag = "Excel") {
  const clean = joList.map((j) => normalizeJobOrder(j)).filter((j) => j.spk); if (!clean.length) return false;
  const label = `${sourceTag} Upload Planning (${clean.length} Job Orders)`, map = new Map(state.ppicJobOrders.map((j) => [j.id, j]));
  clean.forEach((j) => map.set(j.id, j)); state.ppicJobOrders = Array.from(map.values()); refreshAllCalculatedViews();
  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    for (let i = 0; i < clean.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = db.batch();
      clean.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((jo) => batch.set(db.collection("ppic_job_orders").doc(makeSafeDocId(jo.id)), sanitizeForFirestore({ ...jo, updatedBy: SESSION_CLIENT_ID }), { merge: true }));
      await writeWithTimeout(batch.commit());
    }
    setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function saveInvItemToFirebase(itemObj) {
  const norm = normalizeInvItem(itemObj), label = `${norm.type.toUpperCase()} "${norm.code}"`;
  const idx = state.ppicInventory.findIndex((it) => it.id === norm.id);
  if (idx >= 0) state.ppicInventory[idx] = norm; else state.ppicInventory.unshift(norm);
  refreshAllCalculatedViews();
  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try { setSyncStatus("Saving..."); await writeWithTimeout(db.collection("ppic_inventory").doc(makeSafeDocId(norm.id)).set(sanitizeForFirestore({ ...norm, updatedBy: SESSION_CLIENT_ID }), { merge: true })); setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true; }
  catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function deleteInvItemFromFirebase(itemId) {
  const target = state.ppicInventory.find((it) => it.id === itemId), label = target ? `${target.type.toUpperCase()} "${target.code}"` : itemId;
  state.ppicInventory = state.ppicInventory.filter((it) => it.id !== itemId); refreshAllCalculatedViews();
  await writeAuditLog("DELETE", `PPIC Stock ${(target?.type || "").toUpperCase()}`, target?.code || itemId, `Deleted stock item ${target?.name || itemId}`);
  if (!db) { notifyDeleteSuccess(label + " (Local)"); return true; }
  try { setSyncStatus("Saving..."); await deleteFirestoreDocReliable("ppic_inventory", itemId, target); setSyncStatus("Firestore Synced"); notifyDeleteSuccess(label); return true; }
  catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function batchSaveInvItemsToFirebase(items, type, sourceTag = "Excel") {
  const clean = items.map((it) => normalizeInvItem(it, type)).filter((it) => it.code && !isLegacyC6Item(it)); if (!clean.length) return false;
  const label = `${sourceTag} Upload ${type.toUpperCase()} (${clean.length} items)`, map = new Map(state.ppicInventory.map((it) => [it.id, it]));
  clean.forEach((it) => map.set(it.id, it)); state.ppicInventory = Array.from(map.values()); refreshAllCalculatedViews();
  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    for (let i = 0; i < clean.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = db.batch();
      clean.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((it) => batch.set(db.collection("ppic_inventory").doc(makeSafeDocId(it.id)), sanitizeForFirestore({ ...it, updatedBy: SESSION_CLIENT_ID }), { merge: true }));
      await writeWithTimeout(batch.commit());
    }
    setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function saveMaintBbkToFirebase(bbkObj, oldId = null) {
  const norm = normalizeMaintBbk(bbkObj), label = `BBK "${norm.bbkNo}" (${fmtRp(norm.totalCost)})`;
  const oldObj = oldId ? state.maintBbk.find((b) => b.id === oldId) : null;
  if (oldId && oldId !== norm.id) state.maintBbk = state.maintBbk.filter((b) => b.id !== oldId);
  const idx = state.maintBbk.findIndex((b) => b.id === norm.id);
  if (idx >= 0) state.maintBbk[idx] = norm; else state.maintBbk.unshift(norm);
  refreshAllCalculatedViews();
  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    const ops = [writeWithTimeout(db.collection("maint_bbk").doc(makeSafeDocId(norm.id)).set(sanitizeForFirestore({ ...norm, updatedBy: SESSION_CLIENT_ID }), { merge: true }))];
    if (oldId && oldId !== norm.id) ops.push(deleteFirestoreDocReliable("maint_bbk", oldId, oldObj));
    await Promise.all(ops); setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function deleteMaintBbkFromFirebase(bbkId) {
  const target = state.maintBbk.find((b) => b.id === bbkId), label = `BBK "${target?.bbkNo || bbkId}"`;
  state.maintBbk = state.maintBbk.filter((b) => b.id !== bbkId); refreshAllCalculatedViews();
  await writeAuditLog("DELETE", "Maintenance BBK", target?.bbkNo || bbkId, `Deleted Maint BBK ${target?.name || bbkId} (${fmtRp(target?.totalCost || 0)})`);
  if (!db) { notifyDeleteSuccess(label + " (Local)"); return true; }
  try { setSyncStatus("Saving..."); await deleteFirestoreDocReliable("maint_bbk", bbkId, target); setSyncStatus("Firestore Synced"); notifyDeleteSuccess(label); return true; }
  catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function batchSaveMaintBbkToFirebase(bbkList) {
  const clean = bbkList.map((b) => normalizeMaintBbk(b)).filter((b) => b.bbkNo); if (!clean.length) return false;
  const label = `Excel Upload BBK (${clean.length} items)`, map = new Map(state.maintBbk.map((b) => [b.id, b]));
  clean.forEach((b) => map.set(b.id, b)); state.maintBbk = Array.from(map.values()); refreshAllCalculatedViews();
  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    for (let i = 0; i < clean.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = db.batch();
      clean.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((b) => batch.set(db.collection("maint_bbk").doc(makeSafeDocId(b.id)), sanitizeForFirestore({ ...b, updatedBy: SESSION_CLIENT_ID }), { merge: true }));
      await writeWithTimeout(batch.commit());
    }
    setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function saveMaintScheduleToFirebase(pmObj) {
  const norm = normalizeMaintSchedule(pmObj), label = `PM Schedule (${norm.line})`;
  const idx = state.maintSchedules.findIndex((s) => s.id === norm.id);
  if (idx >= 0) state.maintSchedules[idx] = norm; else state.maintSchedules.unshift(norm);
  refreshAllCalculatedViews();
  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try { setSyncStatus("Saving..."); await writeWithTimeout(db.collection("maint_schedules").doc(makeSafeDocId(norm.id)).set(sanitizeForFirestore({ ...norm, updatedBy: SESSION_CLIENT_ID }), { merge: true })); setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true; }
  catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function batchSaveMaintSchedulesToFirebase(pmList) {
  const clean = pmList.map((s) => normalizeMaintSchedule(s)).filter((s) => s.task && s.task !== "-"); if (!clean.length) return false;
  const label = `Excel Upload PM (${clean.length} schedules)`, map = new Map(state.maintSchedules.map((s) => [s.id, s]));
  clean.forEach((s) => map.set(s.id, s)); state.maintSchedules = Array.from(map.values()); refreshAllCalculatedViews();
  if (!db) { notifySaveSuccess(label + " (Local)"); return true; }
  try {
    setSyncStatus("Saving...");
    for (let i = 0; i < clean.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = db.batch();
      clean.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((s) => batch.set(db.collection("maint_schedules").doc(makeSafeDocId(s.id)), sanitizeForFirestore({ ...s, updatedBy: SESSION_CLIENT_ID }), { merge: true }));
      await writeWithTimeout(batch.commit());
    }
    setSyncStatus("Firestore Synced"); notifySaveSuccess(label); return true;
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function deleteMaintScheduleFromFirebase(pmId) {
  const target = state.maintSchedules.find((s) => s.id === pmId), label = `PM Schedule "${pmId}"`;
  state.maintSchedules = state.maintSchedules.filter((s) => s.id !== pmId); refreshAllCalculatedViews();
  await writeAuditLog("DELETE", "Maintenance PM", pmId, `Deleted PM schedule ${target?.task || pmId}`);
  if (!db) { notifyDeleteSuccess(label + " (Local)"); return true; }
  try { setSyncStatus("Saving..."); await deleteFirestoreDocReliable("maint_schedules", pmId, target); setSyncStatus("Firestore Synced"); notifyDeleteSuccess(label); return true; }
  catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

function applyPublicConfigData(data) {
  if (!data) return;
  if (data.activeLayerKey) state.activeLayerKey = data.activeLayerKey;
  if (data.lang) state.lang = data.lang;
  if (data.seededCollections) state.seededCollections = { ...state.seededCollections, ...data.seededCollections };
  if (data.customerAddresses) state.customerAddresses = { ...state.customerAddresses, ...data.customerAddresses };
  if (Number(data.publicPlnRate) > 0 && currentUserRole !== "ADMIN") state.hpp.plnRate = Number(data.publicPlnRate);
  if (Array.isArray(data.machineLines) && data.machineLines.length === 4) {
    state.machineLines = DEFAULT_LINES_DB.map((def, i) => ({ ...def, ...(data.machineLines[i] || {}) }));
  }
  if (Array.isArray(data.deletedCatalogIds)) {
    state.deletedCatalogIds = [...new Set(data.deletedCatalogIds)];
    state.catalog = state.catalog.filter((c) => !state.deletedCatalogIds.includes(c.id));
  }
  if (Array.isArray(data.productCategories) && data.productCategories.length) {
    const merged = new Map(DEFAULT_PRODUCT_CATEGORIES.map((c) => [c.code, c]));
    data.productCategories.forEach((c) => { if (c?.code) merged.set(c.code.toUpperCase(), { code: c.code.toUpperCase(), label: c.label || c.code, isDefault: !!c.isDefault }); });
    state.productCategories = Array.from(merged.values());
  }
  if (data.prodTargets) Object.assign(state.prodTargets, data.prodTargets);
  if (data.capacityConfig) {
    Object.assign(state.capacityConfig, data.capacityConfig);
    state.capacityConfig.lineTargets = { ...state.capacityConfig.lineTargets, ...(data.capacityConfig.lineTargets || {}) };
  }
  if (data.form3L) {
    const keepCustom3L = state.modifyUnlocked["3L"] ? cloneMatrix(state.form3L.custom) : null;
    Object.assign(state.form3L, data.form3L, { lineSpeed: Math.min(MAX_LINE_SPEED_MPM, Number(data.form3L.lineSpeed) || state.form3L.lineSpeed || 150), custom: keepCustom3L || cloneMatrix(data.form3L.custom || state.form3L.custom) });
  }
  if (data.form5L) {
    const keepCustom5L = state.modifyUnlocked["5L"] ? cloneMatrix(state.form5L.custom) : null;
    Object.assign(state.form5L, data.form5L, { lineSpeed: Math.min(MAX_LINE_SPEED_MPM, Number(data.form5L.lineSpeed) || state.form5L.lineSpeed || 150), custom: keepCustom5L || cloneMatrix(data.form5L.custom || state.form5L.custom) });
  }
}

function applyExecFinancialData(data) {
  if (!data) return;
  if (data.resinPrices) applyResinPricesFromCloud(data.resinPrices);
  if (data.hpp) {
    Object.assign(state.hpp, data.hpp);
    if (!state.hpp.pricingMode) state.hpp.pricingMode = "margin";
    if (!Number.isFinite(Number(state.hpp.fallbackKwhKg)) || Number(state.hpp.fallbackKwhKg) <= 0) state.hpp.fallbackKwhKg = 0.45;
    if (state.hpp.defaultMinMarginPct === undefined) state.hpp.defaultMinMarginPct = Math.max(0, (Number(state.hpp.defaultMarginPct) || 15) - 5);
    if (state.hpp.defaultMaxMarginPct === undefined) state.hpp.defaultMaxMarginPct = Math.max(state.hpp.defaultMinMarginPct, Number(state.hpp.defaultMarginPct) || 20);
    state.hpp.laborRates = { os: 94500, hl1: 109500, hl2: 131250, custom: 150000, ...(data.hpp.laborRates || {}) };
    if (!Array.isArray(state.hpp.directRoles) || !state.hpp.directRoles.length) state.hpp.directRoles = JSON.parse(JSON.stringify(DEFAULT_DIRECT_ROLES));
    if (!Array.isArray(state.hpp.indirectRoles) || !state.hpp.indirectRoles.length) state.hpp.indirectRoles = JSON.parse(JSON.stringify(DEFAULT_INDIRECT_ROLES));
    else state.hpp.indirectRoles = state.hpp.indirectRoles.map((it) => ({ ...it, scope: inferIndirectScope(it) }));
    state.hpp.packagingByProduct = { ...JSON.parse(JSON.stringify(DEFAULT_PACKAGING_BY_PRODUCT)), ...(data.hpp.packagingByProduct || {}) };

    if (Array.isArray(data.hpp.priceHistory) && data.hpp.priceHistory.length) {
      state.hpp.priceHistory = data.hpp.priceHistory.map((s) => normalizePriceSnapshot(s)).sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate));
    } else {
      state.hpp.priceHistory = [buildCurrentCostSnapshot("2026-01-01", "Baseline Harga Awal")];
    }
  }
}

async function initFirebaseSync() {
  if (!db) { setSyncStatus("Local Mode"); return; }
  const role = currentUserRole || "GUEST";
  const isAdmin = role === "ADMIN";
  const canRead = (allowed) => isAdmin || allowed.includes(role);

  try {
    setSyncStatus("Connecting Firestore...");
    const pubRef = db.collection("config").doc("public_settings");
    const execRef = db.collection("config").doc("exec_financials");
    const mktIdxRef = db.collection("config").doc("mkt_price_index");
    const legacyRef = db.collection("config").doc("app_settings");

    if (isAdmin) {
      const [pubSnap, execSnap] = await Promise.all([writeWithTimeout(pubRef.get()), writeWithTimeout(execRef.get())]);
      let legacyData = null;
      if (!pubSnap.exists || !execSnap.exists) {
        try {
          const legSnap = await writeWithTimeout(legacyRef.get());
          if (legSnap.exists) legacyData = legSnap.data();
        } catch (_) {}
      }

      if (legacyData) {
        isApplyingRemote = true;
        applyPublicConfigData(legacyData);
        applyExecFinancialData(legacyData);
        isApplyingRemote = false;
      }

      const cloudPub = pubSnap.exists ? (pubSnap.data() || {}) : (legacyData || {});
      const alreadyInit = pubSnap.exists || !!legacyData;
      const seededFlags = { ...(cloudPub.seededCollections || {}) };
      if (alreadyInit) {
        ["daily_reports", "mkt_job_orders", "ppic_job_orders", "waste_theory", "ppic_inventory", "wh_transactions", "fg_surat_jalan", "customer_margins", "maint_bbk", "maint_schedules"].forEach((k) => {
          if (seededFlags[k] === undefined) seededFlags[k] = true;
        });
      }

      const seedOnce = async (colKey, colName, list, normalizer, useCustomId = true, extraProps = null) => {
        if (seededFlags[colKey] || !list.length) { seededFlags[colKey] = true; return; }
        const colRef = db.collection(colName);
        if (colKey === "carton_db") {
          const mSnap = await writeWithTimeout(colRef.where("isCartonMaster", "==", true).limit(1).get());
          seededFlags[colKey] = true;
          if (!mSnap.empty) return;
        } else {
          const snap = await writeWithTimeout(colRef.limit(1).get());
          seededFlags[colKey] = true;
          if (!snap.empty) return;
        }
        const batch = db.batch(), baseTime = Date.now();
        list.forEach((row, idx) => {
          const norm = normalizer(row);
          const payload = { ...norm, ...(extraProps || {}), createdAt: baseTime + idx };
          batch.set(useCustomId ? colRef.doc(makeSafeDocId(norm.id)) : colRef.doc(), sanitizeForFirestore(payload));
        });
        await writeWithTimeout(batch.commit());
      };

      await Promise.all([
        seedOnce("daily_reports", "daily_reports", state.dailyReports, normalizeDailyReport, false),
        seedOnce("mkt_job_orders", "mkt_job_orders", DEFAULT_MKT_JOB_ORDERS, normalizeMktJobOrder, true),
        seedOnce("ppic_job_orders", "ppic_job_orders", DEFAULT_JOB_ORDERS, normalizeJobOrder, true),
        seedOnce("waste_theory", "waste_theory", DEFAULT_WASTE_THEORY, normalizeWasteTheory, true),
        seedOnce("ppic_inventory", "ppic_inventory", DEFAULT_INVENTORY, normalizeInvItem, true),
        seedOnce("wh_transactions", "wh_transactions", DEFAULT_WH_TX, normalizeWhTx, true),
        seedOnce("carton_db", "fg_barcodes", buildDefaultCartonDb(), normalizeCartonDbItem, true, { isCartonMaster: true }),
        seedOnce("fg_surat_jalan", "fg_surat_jalan", DEFAULT_FG_SJ, normalizeFgSj, true),
        seedOnce("customer_margins", "customer_margins", DEFAULT_CUSTOMER_MARGINS, normalizeCustomerMargin, true),
        seedOnce("customer_addresses", "customer_addresses", DEFAULT_CUSTOMER_ADDRESSES, normalizeCustomerAddress, true),
        seedOnce("maint_bbk", "maint_bbk", DEFAULT_MAINT_BBK, normalizeMaintBbk, true),
        seedOnce("maint_schedules", "maint_schedules", DEFAULT_MAINT_SCHEDULES, normalizeMaintSchedule, true)
      ]);

      state.seededCollections = seededFlags;
      if (!pubSnap.exists || !cloudPub.seededCollections?.customer_addresses) await savePublicConfigToFirebase("Init Public Config", true);
      if (!execSnap.exists) {
        if (!state.hpp.priceHistory?.length) state.hpp.priceHistory = [buildCurrentCostSnapshot("2026-01-01", "Baseline Harga Awal")];
        await saveExecConfigToFirebase("Init Exec Financials", true);
      } else {
        await publishMktPriceIndexToFirebase();
      }
    }

    pubRef.onSnapshot((doc) => {
      if (!doc.exists || hasPendingPublicConfig || activeConfigWrites > 0) return;
      const data = doc.data();
      if (data.updatedBy === SESSION_CLIENT_ID && (Number(data.updatedAt) || 0) <= lastLocalPublicWriteAt) { setSyncStatus("Firestore Synced"); return; }
      isApplyingRemote = true;
      applyPublicConfigData(data);
      ensureValidActiveRecipes(); syncStaticInputsFromState(); refreshAllCalculatedViews();
      isApplyingRemote = false; setSyncStatus("Firestore Synced");
    }, (err) => console.warn("public_settings listener:", err?.message));

    if (isAdmin) {
      execRef.onSnapshot((doc) => {
        if (!doc.exists || hasPendingExecConfig || activeConfigWrites > 0) return;
        const data = doc.data();
        if (data.updatedBy === SESSION_CLIENT_ID && (Number(data.updatedAt) || 0) <= lastLocalExecWriteAt) return;
        isApplyingRemote = true;
        applyExecFinancialData(data);
        syncStaticInputsFromState(); refreshAllCalculatedViews();
        isApplyingRemote = false;
      }, (err) => console.warn("exec_financials listener:", err?.message));

      db.collection("customer_margins").onSnapshot((snapshot) => {
        const rows = []; snapshot.forEach((doc) => rows.push(normalizeCustomerMargin({ _id: doc.id, ...doc.data() })));
        rows.sort((a, b) => (a.customer || "").localeCompare(b.customer || "") || (a.product || "").localeCompare(b.product || ""));
        state.customerMargins = rows;
        refreshAllCalculatedViews();
      }, (err) => console.warn("customer_margins listener:", err?.message));

      db.collection("audit_logs").orderBy("timestamp", "desc").limit(200).onSnapshot((snapshot) => {
        const rows = []; snapshot.forEach((doc) => rows.push({ _id: doc.id, ...doc.data() }));
        state.auditLogs = rows;
        if (document.getElementById("page-audit-log")?.classList.contains("active")) renderAuditLogPage();
      }, (err) => console.warn("audit_logs listener:", err?.message));
    }

    if (canRead(["PPIC", "MARKETING", "PRODUCTION"])) {
      db.collection("customer_addresses").onSnapshot((snapshot) => {
        const rows = []; snapshot.forEach((doc) => rows.push(normalizeCustomerAddress({ _id: doc.id, ...doc.data() })));
        rows.sort((a, b) => (a.customer || "").localeCompare(b.customer || ""));
        state.customerAddressesList = rows;
        refreshAllCalculatedViews();
      }, (err) => console.warn("customer_addresses listener:", err?.message));
    }

    if (canRead(["MARKETING"])) {
      mktIdxRef.onSnapshot((doc) => {
        if (!doc.exists) return;
        state.mktPriceIndex = doc.data();
        refreshAllCalculatedViews();
      }, (err) => console.warn("mkt_price_index listener:", err?.message));
    }

    db.collection("formula_catalog").onSnapshot((snap) => {
      const map = new Map(buildDefaultCatalog().filter((c) => !state.deletedCatalogIds.includes(c.id)).map((c) => [c.id, c]));
      snap.forEach((doc) => {
        const item = doc.data();
        if (item?.id && !state.deletedCatalogIds.includes(item.id)) {
          map.set(item.id, { ...item, matrix: cloneMatrix(item.matrix), category: item.category || inferCategoryFromName(item.name) });
        }
      });
      state.catalog = Array.from(map.values()); ensureValidActiveRecipes(); refreshAllCalculatedViews();
    }, (err) => console.warn("formula_catalog listener:", err?.message));

    db.collection("ppic_job_orders").onSnapshot((snapshot) => {
      const rows = []; snapshot.forEach((doc) => rows.push(normalizeJobOrder({ _id: doc.id, ...doc.data() })));
      state.ppicJobOrders = rows; refreshAllCalculatedViews();
    }, (err) => console.warn("ppic_job_orders listener:", err?.message));

    if (canRead(["GUEST", "PRODUCTION", "PPIC", "MAINTENANCE", "QC"])) {
      db.collection("daily_reports").onSnapshot((snapshot) => {
        const rows = []; snapshot.forEach((doc) => rows.push(normalizeDailyReport({ _id: doc.id, ...doc.data() })));
        rows.sort((a, b) => (a.date || "").localeCompare(b.date || "") || (a.shift || 0) - (b.shift || 0) || (a.timeStart || "").localeCompare(b.timeStart || "") || (a.createdAt || 0) - (b.createdAt || 0));
        state.dailyReports = rows; syncDashDateRangeWithReports(); refreshAllCalculatedViews(); setSyncStatus("Firestore Synced");
      }, (err) => console.warn("daily_reports listener:", err?.message));
    }

    if (canRead(["MARKETING", "PPIC", "PRODUCTION"])) {
      db.collection("mkt_job_orders").onSnapshot((snapshot) => {
        const rows = []; snapshot.forEach((doc) => rows.push(normalizeMktJobOrder({ _id: doc.id, ...doc.data() })));
        rows.sort((a, b) => (b.poDate || "").localeCompare(a.poDate || "") || (a.spk || "").localeCompare(b.spk || ""));
        state.mktJobOrders = rows; refreshAllCalculatedViews();
      }, (err) => console.warn("mkt_job_orders listener:", err?.message));
    }

    if (canRead(["PPIC", "PRODUCTION"])) {
      db.collection("waste_theory").onSnapshot((snapshot) => {
        const rows = []; snapshot.forEach((doc) => rows.push(normalizeWasteTheory({ _id: doc.id, ...doc.data() })));
        rows.sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.updatedAt || 0) - (a.updatedAt || 0));
        state.wasteTheory = rows; syncDashDateRangeWithReports(); refreshAllCalculatedViews();
      }, (err) => console.warn("waste_theory listener:", err?.message));

      db.collection("fg_barcodes").onSnapshot((snapshot) => {
        const rows = [];
        snapshot.forEach((doc) => {
          const d = doc.data();
          if (d && d.isCartonMaster) rows.push(normalizeCartonDbItem({ _id: doc.id, ...d }));
        });
        rows.sort((a, b) => (a.category || "").localeCompare(b.category || "") || (a.product || "").localeCompare(b.product || "") || (a.layerKey || "").localeCompare(b.layerKey || ""));
        state.cartonDb = rows; refreshAllCalculatedViews();
      }, (err) => console.warn("fg_barcodes listener:", err?.message));
    }

    if (canRead(["GUEST", "PPIC", "MARKETING", "MAINTENANCE", "PRODUCTION"])) {
      db.collection("ppic_inventory").onSnapshot((snapshot) => {
        const rows = [];
        snapshot.forEach((doc) => {
          const item = normalizeInvItem({ _id: doc.id, ...doc.data() });
          if (!isLegacyC6Item(item)) rows.push(item);
        });
        rows.sort((a, b) => (a.code || "").localeCompare(b.code || ""));
        state.ppicInventory = rows; refreshAllCalculatedViews();
      }, (err) => console.warn("ppic_inventory listener:", err?.message));
    }

    if (canRead(["GUEST", "PPIC", "MAINTENANCE", "PRODUCTION"])) {
      db.collection("wh_transactions").onSnapshot((snapshot) => {
        const rows = []; snapshot.forEach((doc) => rows.push(normalizeWhTx({ _id: doc.id, ...doc.data() })));
        rows.sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.updatedAt || 0) - (a.updatedAt || 0));
        state.whTransactions = rows; refreshAllCalculatedViews();
      }, (err) => console.warn("wh_transactions listener:", err?.message));
    }

    if (canRead(["PPIC", "MAINTENANCE"])) {
      db.collection("maint_bbk").onSnapshot((snapshot) => {
        const rows = []; snapshot.forEach((doc) => rows.push(normalizeMaintBbk({ _id: doc.id, ...doc.data() })));
        rows.sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.updatedAt || 0) - (a.updatedAt || 0));
        state.maintBbk = rows; refreshAllCalculatedViews();
      }, (err) => console.warn("maint_bbk listener:", err?.message));
    }

    if (canRead(["PPIC", "MARKETING"])) {
      db.collection("fg_surat_jalan").onSnapshot((snapshot) => {
        const rows = []; snapshot.forEach((doc) => rows.push(normalizeFgSj({ _id: doc.id, ...doc.data() })));
        rows.sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.updatedAt || 0) - (a.updatedAt || 0));
        state.fgSuratJalan = rows; refreshAllCalculatedViews();
      }, (err) => console.warn("fg_surat_jalan listener:", err?.message));
    }

    if (canRead(["MAINTENANCE", "PRODUCTION"])) {
      db.collection("maint_schedules").onSnapshot((snapshot) => {
        const rows = []; snapshot.forEach((doc) => rows.push(normalizeMaintSchedule({ _id: doc.id, ...doc.data() })));
        rows.sort((a, b) => (a.nextDate || "").localeCompare(b.nextDate || ""));
        state.maintSchedules = rows; refreshAllCalculatedViews();
      }, (err) => console.warn("maint_schedules listener:", err?.message));
    }

    setSyncStatus("Firestore Synced");
    showToast(
      "success",
      state.lang === "id" ? "Firestore Terhubung" : "Firestore Connected",
      state.lang === "id"
        ? `Login sebagai ${DEPT_LABELS[role] || role}.`
        : `Signed in as ${DEPT_LABELS[role] || role}.`
    );
  } catch (err) {
    console.error(err);
    isApplyingRemote = false;
    setSyncStatus("Local Mode (Check Rules)");
    notifySaveError("Firestore Sync", getFirebaseErrorReason(err));
  }
}

/* ============================================================================
   CORE CALCULATION ENGINES — WASTE THEORY vs WASTE REAL, PPIC 4-SHIFT PLANNER,
   EMPIRICAL REAL kWh & AVAILABILITY / PERFORMANCE / EFFICIENCY (BASIS 100%)
============================================================================ */
function getWasteTheoryStats(filterOpts = null) {
  const baseMap = new Map();
  (state.wasteTheory || []).forEach((w) => {
    const norm = normalizeWasteTheory(w);
    baseMap.set(norm.spk.toUpperCase(), norm);
  });

  const liveSpks = new Set();
  (state.dailyReports || []).forEach((r) => { if (r?.spk && r.spk !== "-" && r.ppicAccStatus === "ACC") liveSpks.add(r.spk); });
  (state.whTransactions || []).forEach((tx) => { if (tx?.direction === "BBK" && tx.spk && (tx.warehouse === "rm" || tx.warehouse === "aux")) liveSpks.add(tx.spk); });

  liveSpks.forEach((spk) => {
    const key = spk.toUpperCase();
    const acc = getActualFgAccForSpk(spk);
    const bbk = getBbkTotalsForSpk(spk);
    if (!acc.hasAcc && bbk.bonRmKg <= 0 && bbk.bonAuxKg <= 0) return;
    if (baseMap.has(key)) {
      const ex = baseMap.get(key);
      baseMap.set(key, normalizeWasteTheory({
        ...ex,
        bonRmKg: bbk.bonRmKg > 0 ? bbk.bonRmKg : ex.bonRmKg,
        bonAuxKg: bbk.bonAuxKg > 0 ? bbk.bonAuxKg : ex.bonAuxKg,
        outputKg: acc.hasAcc ? acc.accNettKg : ex.outputKg
      }));
    } else {
      baseMap.set(key, normalizeWasteTheory({
        id: `WT-${spk}`, date: acc.lastDate, spk, line: acc.line, product: acc.product,
        wipStartKg: 0, bonRmKg: bbk.bonRmKg, bonAuxKg: bbk.bonAuxKg,
        outputKg: acc.accNettKg, wipEndKg: 0,
        notes: `Live Sync (FG ACC ${fmtNum(acc.accRolls)} R & BBK Aktual)`
      }));
    }
  });

  const list = Array.from(baseMap.values()).filter((w) => {
    if (!filterOpts) return true;
    if (filterOpts.from && w.date < filterOpts.from) return false;
    if (filterOpts.to && w.date > filterOpts.to) return false;
    if (filterOpts.line && filterOpts.line !== "ALL" && w.line !== filterOpts.line) return false;
    if (filterOpts.product && filterOpts.product !== "ALL" && w.product !== filterOpts.product) return false;
    return true;
  }).sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  let totWipStart = 0, totBonRm = 0, totBonAux = 0, totOutput = 0, totWipEnd = 0, totNettInput = 0, totWasteKg = 0;
  const byProduct = {}, bySpk = {};

  list.forEach((w) => {
    totWipStart += w.wipStartKg; totBonRm += w.bonRmKg; totBonAux += w.bonAuxKg;
    totOutput += w.outputKg; totWipEnd += w.wipEndKg; totNettInput += w.nettInputKg; totWasteKg += w.wasteKg;
    if (!byProduct[w.product]) byProduct[w.product] = { product: w.product, count: 0, wipStartKg: 0, bonRmKg: 0, bonAuxKg: 0, outputKg: 0, wipEndKg: 0, nettInputKg: 0, wasteKg: 0 };
    const bp = byProduct[w.product];
    bp.count += 1; bp.wipStartKg += w.wipStartKg; bp.bonRmKg += w.bonRmKg; bp.bonAuxKg += w.bonAuxKg;
    bp.outputKg += w.outputKg; bp.wipEndKg += w.wipEndKg; bp.nettInputKg += w.nettInputKg; bp.wasteKg += w.wasteKg;

    const spkKey = String(w.spk || "").trim().toUpperCase();
    if (spkKey && spkKey !== "-") {
      if (!bySpk[spkKey]) bySpk[spkKey] = { spk: w.spk, nettInputKg: 0, outputKg: 0, wasteKg: 0 };
      bySpk[spkKey].nettInputKg += w.nettInputKg; bySpk[spkKey].outputKg += w.outputKg; bySpk[spkKey].wasteKg += w.wasteKg;
    }
  });

  const productRows = Object.values(byProduct).map((p) => ({ ...p, wastePct: p.nettInputKg > 0 ? p.wasteKg / p.nettInputKg : 0 })).sort((a, b) => b.outputKg - a.outputKg);
  const productPctMap = {};
  productRows.forEach((p) => { productPctMap[p.product.toLowerCase()] = p.wastePct; });
  const globalPct = totNettInput > 0 ? totWasteKg / totNettInput : (Number(state.hpp?.wastePct) || 0.02);
  return { logs: list, totWipStart, totBonRm, totBonAux, totOutput, totWipEnd, totNettInput, totWasteKg, globalPct: Math.min(0.5, Math.max(0, globalPct)), rawGlobalPct: totNettInput > 0 ? totWasteKg / totNettInput : 0, productRows, productPctMap, bySpk };
}

function getGlobalWasteTheoryPct() { return getWasteTheoryStats(null).globalPct; }

/* WASTE REAL (HASIL TIMBANG PRODUKSI) — SEBAGAI PEMBANDING WASTE THEORY */
function getWasteRealStats(filterOpts = null) {
  const reports = (state.dailyReports || []).map((raw) => normalizeDailyReport(raw)).filter((r) => {
    if (!filterOpts) return true;
    if (filterOpts.from && r.date < filterOpts.from) return false;
    if (filterOpts.to && r.date > filterOpts.to) return false;
    if (filterOpts.line && filterOpts.line !== "ALL" && r.line !== filterOpts.line) return false;
    if (filterOpts.product && filterOpts.product !== "ALL" && r.product !== filterOpts.product) return false;
    return true;
  });

  let totNettKg = 0, totWasteKg = 0;
  const bySpk = {}, byProduct = {};

  reports.forEach((r) => {
    const nettKg = Math.max(0, (r.gross - r.core) * r.qty);
    const wasteKg = Math.max(0, Number(r.waste) || 0);
    totNettKg += nettKg;
    totWasteKg += wasteKg;

    const spkKey = String(r.spk || "").trim().toUpperCase();
    if (spkKey && spkKey !== "-") {
      if (!bySpk[spkKey]) bySpk[spkKey] = { nettKg: 0, wasteKg: 0, wastePct: 0 };
      bySpk[spkKey].nettKg += nettKg;
      bySpk[spkKey].wasteKg += wasteKg;
    }

    const pKey = String(r.product || "").trim().toLowerCase();
    if (pKey) {
      if (!byProduct[pKey]) byProduct[pKey] = { nettKg: 0, wasteKg: 0, wastePct: 0 };
      byProduct[pKey].nettKg += nettKg;
      byProduct[pKey].wasteKg += wasteKg;
    }
  });

  Object.values(bySpk).forEach((s) => { s.wastePct = (s.nettKg + s.wasteKg) > 0 ? s.wasteKg / (s.nettKg + s.wasteKg) : 0; });
  Object.values(byProduct).forEach((p) => { p.wastePct = (p.nettKg + p.wasteKg) > 0 ? p.wasteKg / (p.nettKg + p.wasteKg) : 0; });

  const globalPct = (totNettKg + totWasteKg) > 0 ? totWasteKg / (totNettKg + totWasteKg) : 0;
  return { totNettKg, totWasteKg, globalPct, bySpk, byProduct };
}

/* RINCIAN BBK YANG SUDAH DITERBITKAN PER SPK (RM & BAHAN PEMBANTU) */
function getBbkDetailBySpk(spk) {
  const key = String(spk || "").trim().toUpperCase();
  const out = { c4: 0, mlldpe: 0, filler: 0, rmTotalKg: 0, cling: 0, core: 0, carton: 0, txCountRm: 0, txCountAux: 0 };
  if (!key || key === "-") return out;

  (state.whTransactions || []).forEach((raw) => {
    const tx = normalizeWhTx(raw);
    if (tx.direction !== "BBK") return;
    if (String(tx.spk || "").trim().toUpperCase() !== key) return;
    const nm = String(tx.name || "").toLowerCase();
    const cd = String(tx.code || "").toLowerCase();
    const qty = Number(tx.qty) || 0;

    if (tx.warehouse === "rm") {
      out.rmTotalKg += qty;
      out.txCountRm += 1;
      if (nm.includes("mlldpe") || nm.includes("metallocene") || cd.includes("ml")) out.mlldpe += qty;
      else if (nm.includes("filler") || nm.includes("caco3") || nm.includes("oxo") || cd.includes("fl")) out.filler += qty;
      else out.c4 += qty;
    } else if (tx.warehouse === "aux") {
      out.txCountAux += 1;
      if (nm.includes("core") || cd.includes("cr")) out.core += qty;
      else if (nm.includes("carton") || nm.includes("karton") || cd.includes("ct")) out.carton += qty;
      else if (String(tx.unit || "").toLowerCase() === "kg" || nm.includes("cling") || nm.includes("pib") || cd.includes("cl")) out.cling += qty;
    }
  });
  return out;
}

/* KALKULASI KEBUTUHAN RM & BP PER SPK (1 SHIFT 100% vs PAKET BON 4 SHIFT / 1 HARI) */
function computeSpkMaterialPlan(joRaw, shiftsPerBon = 4, wastePctOverride = 0) {
  const jo = normalizeJobOrder(joRaw);
  const info = computeJobOrderStatus(jo);
  const lk = normalizeLayerKey(jo.layer);
  const item = findCatalogMatchForProduct(jo.product, lk) || getAllCatalogCalculations()[0];
  const baseForm = lk === "5L" ? state.form5L : state.form3L;
  const shares = Array.isArray(item?.shares) && item.shares.length === 3 ? [...item.shares] : [...baseForm.shares];
  const tempForm = { ...baseForm, recipe: item?.name || jo.product, shares, custom: cloneMatrix(item?.matrix || MARKET_FORMULA_PRESETS[0].matrix), batchKg: 1000 };
  const wasUnl = state.modifyUnlocked[lk];
  state.modifyUnlocked[lk] = false;
  const f = calcFormulation(lk, tempForm, tempForm.recipe);
  state.modifyUnlocked[lk] = wasUnl;

  const netPerRoll = Math.max(0.05, (Number(jo.grossRoll) || 2.0) - (Number(jo.coreRoll) || 0.35));
  const dyn = calcDynamicTargetForLog({
    line: jo.line || "Line 1", product: jo.product, thickness: jo.micron, width: jo.width, length: jo.length,
    gross: jo.grossRoll, core: jo.coreRoll, timeStart: "07:00", timeEnd: "15:00", runtime: 480, qty: 0
  });

  const cap100ShiftRolls = Math.max(1, Math.round((dyn.cap100KgHr * 8) / netPerRoll));
  const cap100ShiftKg = +(cap100ShiftRolls * netPerRoll).toFixed(1);

  const wMap = f.wMap || { c4: 0.65, mlldpe: 0.325, cling: 0.025, filler: 0 };
  const rmFracSum = (wMap.c4 || 0) + (wMap.mlldpe || 0) + (wMap.filler || 0);
  const wasteFactor = wastePctOverride < 99 ? (1 / (1 - Math.max(0, wastePctOverride) / 100)) : 1;

  const ctnCfg = (state.cartonDb || []).find((c) => c.product.toLowerCase() === String(jo.product || "").toLowerCase() && normalizeLayerKey(c.layerKey) === lk)
    || (state.cartonDb || []).find((c) => c.product.toLowerCase() === String(jo.product || "").toLowerCase());
  const rollsPerCarton = Math.max(1, Number(ctnCfg?.stdRolls) || getDefaultStdRollsForCategory(jo.category));

  const issued = getBbkDetailBySpk(jo.spk);
  const totalSpkFilmKg = jo.qtyRolls * netPerRoll * wasteFactor;
  const totalSpkRmKg = totalSpkFilmKg * rmFracSum;
  const totalSpkClingKg = totalSpkFilmKg * (wMap.cling || 0);
  const totalSpkCorePcs = jo.qtyRolls;
  const totalSpkCartonBox = Math.ceil(jo.qtyRolls / rollsPerCarton);

  const remSpkRmKg = Math.max(0, totalSpkRmKg - issued.rmTotalKg);
  const remSpkRmRolls = (netPerRoll * rmFracSum) > 0 ? Math.min(jo.qtyRolls, Math.round(remSpkRmKg / (netPerRoll * rmFracSum * wasteFactor))) : 0;
  const remSpkBpRolls = Math.max(0, jo.qtyRolls - issued.core);

  const shiftMult = shiftsPerBon === "FULL" ? 9999 : Math.max(1, parseInt(shiftsPerBon, 10) || 4);
  const recBonRollsRm = remSpkRmRolls > 0 ? Math.min(remSpkRmRolls, cap100ShiftRolls * shiftMult) : 0;
  const recBonRollsBp = remSpkBpRolls > 0 ? Math.min(remSpkBpRolls, cap100ShiftRolls * shiftMult) : 0;

  const calcPackForRolls = (rolls) => {
    const filmKg = rolls * netPerRoll * wasteFactor;
    return {
      rolls,
      filmKg: +filmKg.toFixed(1),
      c4Kg: +(filmKg * (wMap.c4 || 0)).toFixed(1),
      mlldpeKg: +(filmKg * (wMap.mlldpe || 0)).toFixed(1),
      fillerKg: +(filmKg * (wMap.filler || 0)).toFixed(1),
      rmTotalKg: +(filmKg * rmFracSum).toFixed(1),
      clingKg: +(filmKg * (wMap.cling || 0)).toFixed(1),
      corePcs: rolls,
      cartonBox: Math.ceil(rolls / rollsPerCarton)
    };
  };

  const rmDone = remSpkRmKg <= 1 || info.status === "COMPLETED";
  const bpDone = remSpkBpRolls <= 0 || info.status === "COMPLETED";

  return {
    jo, info, lk, shares, f, wMap, netPerRoll, rollsPerCarton,
    cap100KgHr: dyn.cap100KgHr, cap100ShiftRolls, cap100ShiftKg,
    issued, totalSpkRmKg, totalSpkClingKg, totalSpkCorePcs, totalSpkCartonBox,
    remSpkRmKg, remSpkRmRolls, remSpkBpRolls,
    recBonRollsRm, recBonRollsBp,
    rmPack: calcPackForRolls(recBonRollsRm),
    bpPack: calcPackForRolls(recBonRollsBp),
    calcPackForRolls,
    rmDone, bpDone
  };
}

function getEmpiricalPowerStats(filterOpts = null) {
  const reports = (state.dailyReports || []).map((raw) => normalizeDailyReport(raw)).filter((r) => {
    if (!filterOpts) return true;
    if (filterOpts.from && r.date < filterOpts.from) return false;
    if (filterOpts.to && r.date > filterOpts.to) return false;
    if (filterOpts.line && filterOpts.line !== "ALL" && r.line !== filterOpts.line) return false;
    if (filterOpts.product && filterOpts.product !== "ALL" && r.product !== filterOpts.product) return false;
    return true;
  });

  const byMicron = {};
  let totNettKg = 0, totRealKwh = 0, totRunHr = 0, totRealCost = 0, realLogCount = 0;

  reports.forEach((r) => {
    const hasReal = r.kwhReal !== null && r.kwhReal !== undefined && Number(r.kwhReal) > 0;
    if (!hasReal) return;
    const nettKg = Math.max(0, (r.gross - r.core) * r.qty);
    const kwh = Number(r.kwhReal) || 0;
    const runHr = Math.max(0, Number(r.runtime) || 0) / 60;
    const snap = getCostSnapshotForDate(r.date);
    const plnRate = Number(snap.plnRate) || Number(state.hpp.plnRate) || 1160;
    const costRp = kwh * plnRate;

    totNettKg += nettKg; totRealKwh += kwh; totRunHr += runHr; totRealCost += costRp; realLogCount++;
    const m = Math.round(Number(r.thickness) || parseMicronFromProduct(r.product));
    if (!byMicron[m]) byMicron[m] = { micron: m, logs: 0, runHr: 0, nettKg: 0, realKwh: 0, costRp: 0 };
    byMicron[m].logs += 1; byMicron[m].runHr += runHr; byMicron[m].nettKg += nettKg; byMicron[m].realKwh += kwh; byMicron[m].costRp += costRp;
  });

  const fallbackKwhKg = Math.max(0.05, Number(state?.hpp?.fallbackKwhKg) || 0.45);
  const globalKwhPerKg = totNettKg > 0 ? totRealKwh / totNettKg : fallbackKwhKg;
  const globalKwhPerHr = totRunHr > 0 ? totRealKwh / totRunHr : 0;

  const micronRows = Object.values(byMicron).map((m) => ({
    ...m,
    kwhPerKg: m.nettKg > 0 ? m.realKwh / m.nettKg : globalKwhPerKg,
    kwhPerTon: m.nettKg > 0 ? m.realKwh / (m.nettKg / 1000) : globalKwhPerKg * 1000,
    kwhPerHr: m.runHr > 0 ? m.realKwh / m.runHr : 0,
    rpPerKg: m.nettKg > 0 ? m.costRp / m.nettKg : 0
  })).sort((a, b) => a.micron - b.micron);

  const micronMap = Object.fromEntries(micronRows.map((r) => [r.micron, r]));
  return { micronRows, micronMap, totNettKg, totRealKwh, totRunHr, totRealCost, realLogCount, globalKwhPerKg, globalKwhPerHr, fallbackKwhKg };
}

function getEmpiricalKwhPerKgForMicron(micron, empStatsOverride = null) {
  const emp = empStatsOverride || getEmpiricalPowerStats(null);
  const m = Math.round(Number(micron) || 12);
  if (emp.micronMap[m] && emp.micronMap[m].nettKg > 0) {
    return { kwhPerKg: emp.micronMap[m].kwhPerKg, kwhPerHr: emp.micronMap[m].kwhPerHr, source: `Empiris ${m} µm (${emp.micronMap[m].logs} log)` };
  }
  if (emp.totNettKg > 0) {
    return { kwhPerKg: emp.globalKwhPerKg, kwhPerHr: emp.globalKwhPerHr, source: `Empiris Rata-rata (${emp.realLogCount} log)` };
  }
  return { kwhPerKg: emp.fallbackKwhKg, kwhPerHr: 0, source: "Default Fallback (Belum ada log kWh)" };
}

function getLogPowerKwh(r, empStatsOverride = null) {
  const nett = Math.max(0, (r.gross - r.core) * r.qty);
  const hasReal = r.kwhReal !== null && r.kwhReal !== undefined && Number(r.kwhReal) > 0;
  if (hasReal) {
    const kwh = Number(r.kwhReal);
    return { kwhReal: kwh, hasReal: true, effectiveKwh: kwh, kwhPerKg: nett > 0 ? kwh / nett : 0 };
  }
  const emp = getEmpiricalKwhPerKgForMicron(r.thickness, empStatsOverride);
  const estKwh = nett * emp.kwhPerKg;
  return { kwhReal: 0, hasReal: false, effectiveKwh: estKwh, kwhPerKg: emp.kwhPerKg };
}

function calcDirectShiftCostForLog(r, snap = null) {
  const coordCnt = (r.coord && r.coord !== "-") ? 1 : 0;
  const opCnt = Array.isArray(r.operators) ? r.operators.length : 1;
  const helperCnt = Array.isArray(r.helpers) ? r.helpers.length : 1;
  return {
    people: coordCnt + opCnt + helperCnt,
    cost: coordCnt * getDirectRoleRate("coord", snap) + opCnt * getDirectRoleRate("operator", snap) + helperCnt * getDirectRoleRate("helper", snap)
  };
}

function calcLogManHours(r) {
  const totalMin = (Number(r.runtime) || 0) + (Number(r.procLt) || 0) + (Number(r.coLt) || 0) + (Number(r.maintDt) || 0) + (Number(r.ordDt) || 0) + (Number(r.mpDt) || 0) + (Number(r.extDt) || 0);
  const hrs = (totalMin > 0 ? totalMin : (Number(r.runtime) || 0)) / 60;
  return (Number(r.directOps) || 0) * hrs;
}

function calcFormulation(layerKey, formObj, recipeOverride = null, resinPricesOverride = null) {
  const recipe = recipeOverride || formObj.recipe;
  const matrix = getCompositionMatrix(layerKey, formObj, recipe);
  const [sA, sB, sC] = formObj.shares;
  const items = RESIN_LIST.map((r) => {
    const [a, b, c] = matrix[r.key] || [0, 0, 0];
    const fracA = a * sA, fracB = b * sB, fracC = c * sC;
    const weighted = fracA + fracB + fracC;
    const unitPrice = (resinPricesOverride && Number.isFinite(Number(resinPricesOverride[r.key]))) ? Number(resinPricesOverride[r.key]) : r.price;
    return {
      ...r, price: unitPrice, a, b, c,
      fracA, fracB, fracC, weighted,
      batchKgA: fracA * formObj.batchKg,
      batchKgB: fracB * formObj.batchKg,
      batchKgC: fracC * formObj.batchKg,
      batchKg: weighted * formObj.batchKg,
      costPerKg: weighted * unitPrice
    };
  });
  const wMap = Object.fromEntries(items.map((i) => [i.key, i.weighted]));
  const resinNet = items.reduce((acc, i) => acc + i.costPerKg, 0);
  const density = 1 / (((1 - (wMap.filler || 0)) / 0.918) + ((wMap.filler || 0) / 1.65));
  const netRoll = Math.max(0.01, formObj.grossRoll - formObj.coreWeight);
  const gsm = formObj.thickness * density;
  const lineSpeed = Math.max(0, Number(formObj.lineSpeed) || 0);
  const speedSafe = lineSpeed > 0 && lineSpeed <= MAX_LINE_SPEED_MPM;
  const output = (lineSpeed * 60 * formObj.thickness * formObj.dieWidth * density) / 1000000;
  const qc = {
    optStretch: Math.max(50, Math.round(115 * (wMap.c4 || 0) + 345 * (wMap.mlldpe || 0) - 160 * (wMap.filler || 0))),
    elongation: Math.max(80, Math.round(215 * (wMap.c4 || 0) + 425 * (wMap.mlldpe || 0) - 240 * (wMap.filler || 0))),
    tensile: Math.max(60, Math.round(128 * (wMap.c4 || 0) + 202 * (wMap.mlldpe || 0) - 105 * (wMap.filler || 0))),
    dart: +Math.max(4, 9.2 * (wMap.c4 || 0) + 25.0 * (wMap.mlldpe || 0) - 11.0 * (wMap.filler || 0)).toFixed(1),
    puncture: +Math.max(5, 11.2 * (wMap.c4 || 0) + 27.5 * (wMap.mlldpe || 0) - 12.0 * (wMap.filler || 0)).toFixed(1),
    peelCling: +Math.max(0.05, 0.12 + 8 * (wMap.cling || 0) - 0.5 * (wMap.filler || 0)).toFixed(2)
  };
  const sumA = items.reduce((s, i) => s + i.a, 0), sumB = items.reduce((s, i) => s + i.b, 0), sumC = items.reduce((s, i) => s + i.c, 0);
  const validComp = Math.abs(sumA - 1) < 0.001 && Math.abs(sumB - 1) < 0.001 && Math.abs(sumC - 1) < 0.001;
  const layers = [0, 1, 2].map((idx) => {
    const share = formObj.shares[idx], out = output * share, thick = formObj.thickness * share;
    return { screw: formObj.screws[idx], share, thick, out, maxSafe: formObj.maxSafe[idx], status: out <= formObj.maxSafe[idx] ? "SAFE" : "OVERLOAD" };
  });
  const shareTotal = sA + sB + sC;
  const machineReady = Math.abs(shareTotal - 1) < 0.001 && speedSafe && output <= 350 && layers.every((l) => l.status === "SAFE");
  return { recipe, items, wMap, resinNet, density, netRoll, gsm, lineSpeed, speedSafe, output, qc, sumA, sumB, sumC, validComp, layers, shareTotal, machineReady };
}

function computeDailyReportCostContext(simFormObj = null, simCalc = null) {
  const reports = state.dailyReports || [];
  let totNettKg = 0, totRolls = 0, totWasteKg = 0, totRuntimeMin = 0;
  const shiftSet = new Set(), prodAgg = {}, shiftDirectMap = {};

  reports.forEach((raw) => {
    const r = normalizeDailyReport(raw), nettKg = Math.max(0, (r.gross - r.core) * r.qty);
    totNettKg += nettKg; totRolls += r.qty; totWasteKg += r.waste; totRuntimeMin += r.runtime;
    if (r.date) {
      const sKey = `${r.date}|${r.line}|S${r.shift}`;
      shiftSet.add(sKey);
      if (!shiftDirectMap[sKey]) shiftDirectMap[sKey] = calcDirectShiftCostForLog(r).cost;
    }
    if (!prodAgg[r.product]) prodAgg[r.product] = { rolls: 0, nettKg: 0 };
    prodAgg[r.product].rolls += r.qty; prodAgg[r.product].nettKg += nettKg;
  });

  const drShiftDirectSum = Object.values(shiftDirectMap).reduce((s, c) => s + c, 0), drShiftCount = shiftSet.size;
  const avgDirectShiftCost = drShiftCount > 0 ? drShiftDirectSum / drShiftCount : (getDirectRoleRate("coord") + getDirectRoleRate("operator") + getDirectRoleRate("helper"));
  const drWastePct = (totNettKg + totWasteKg) > 0 ? Math.min(0.5, totWasteKg / (totNettKg + totWasteKg)) : 0;
  const wasteTheoryPct = getGlobalWasteTheoryPct();
  const drAvgOutHr = totRuntimeMin > 0 ? totNettKg / (totRuntimeMin / 60) : 0;

  const activeForm = simFormObj || (state.activeLayerKey === "3L" ? state.form3L : state.form5L);
  const simBatchKg = Math.max(1, Number(activeForm.batchKg) || 1000);

  const empStats = getEmpiricalPowerStats(null);
  const plnRate = Number(state.hpp.plnRate) || 1160;
  const drPowerCostPerKg = empStats.totNettKg > 0 ? empStats.globalKwhPerKg * plnRate : (empStats.fallbackKwhKg * plnRate);
  const avgEmpKwhHr = empStats.globalKwhPerHr > 0 ? empStats.globalKwhPerHr : (drAvgOutHr > 0 ? drAvgOutHr * empStats.fallbackKwhKg : 120);

  const hoursMo = Number(state.hpp.hoursMonth) || 572;
  const directCostMonth = avgDirectShiftCost * 3 * WORK_DAYS_MONTH, directCostHour = hoursMo > 0 ? directCostMonth / hoursMo : 0;
  const indAllMonth = getTotalIndirectMonthly("ALL").totalMonth, indProdMonth = getTotalIndirectMonthly("PROD").totalMonth, indFactoryMonth = getTotalIndirectMonthly("FACTORY").totalMonth;

  const curMonthPrefix = getLocalTodayStr().slice(0, 7);
  const bbkAllTotal = (state.maintBbk || []).reduce((s, b) => s + (Number(b.totalCost) || 0), 0);
  const bbkMonthTotal = (state.maintBbk || []).filter((b) => String(b.date || "").startsWith(curMonthPrefix)).reduce((s, b) => s + (Number(b.totalCost) || 0), 0);
  const bbkRpPerKg = totNettKg > 0 ? bbkAllTotal / totNettKg : 0;

  const allProducts = [...new Set([...PRODUCT_CATALOG, ...Object.keys(state.hpp.packagingByProduct || {}), ...Object.keys(prodAgg)])];
  let packTotCostMo = 0, packTotEstNettKgMo = 0;
  const packagingRows = allProducts.map((product) => {
    const cfg = state.hpp.packagingByProduct?.[product] || DEFAULT_PACKAGING_BY_PRODUCT[product] || { rollsPerCarton: 6, cartonPrice: 12000, corePrice: 2200, deliveryRollsMo: 5000 };
    const rollsPerCarton = Math.max(1, Number(cfg.rollsPerCarton) || 1), cartonPrice = Number(cfg.cartonPrice) || 0, corePrice = Number(cfg.corePrice) || 0, deliveryRollsMo = Math.max(0, Number(cfg.deliveryRollsMo) || 0);
    const drInfo = prodAgg[product] || { rolls: 0, nettKg: 0 };
    const avgNetRollKg = drInfo.rolls > 0 ? drInfo.nettKg / drInfo.rolls : 1.65;
    const cartonPerRoll = cartonPrice / rollsPerCarton, totalPackPerRoll = corePrice + cartonPerRoll, packCostMo = deliveryRollsMo * totalPackPerRoll;
    packTotCostMo += packCostMo; packTotEstNettKgMo += deliveryRollsMo * avgNetRollKg;
    return { product, rollsPerCarton, cartonPrice, corePrice, cartonPerRoll, totalPackPerRoll, packCostMo, avgNetRollKg };
  });

  const avgPackPerRoll = packagingRows.length > 0 ? packagingRows.reduce((s, p) => s + p.totalPackPerRoll, 0) / packagingRows.length : 0;
  const avgPackPerKg = packTotEstNettKgMo > 0 ? packTotCostMo / packTotEstNettKgMo : 0;

  return {
    totNettKg, totRolls, totWasteKg, totRuntimeMin, drShiftCount, drWastePct, wasteTheoryPct, drAvgOutHr,
    simBatchKg, empStats, avgEmpKwhHr, drPowerCostPerKg, avgDirectShiftCost, directCostMonth, directCostHour,
    indAllMonth, indProdMonth, indFactoryMonth, indirectCostHour: hoursMo > 0 ? indAllMonth / hoursMo : 0, indirectProdHour: hoursMo > 0 ? indProdMonth / hoursMo : 0,
    bbkAllTotal, bbkMonthTotal, bbkRpPerKg, packagingRows, packTotCostMo, avgPackPerRoll, avgPackPerKg
  };
}

function calcFohAndHpp(layerKey, activeFormObj, opts = {}) {
  const f = calcFormulation(layerKey, activeFormObj, opts.recipeOverride || null);
  const h = state.hpp, drCtx = computeDailyReportCostContext(activeFormObj, f), hoursMo = Number(h.hoursMonth) || 572;
  const drBaseOutHr = drCtx.drAvgOutHr > 0 ? drCtx.drAvgOutHr : (f.output > 0 ? f.output : 200);
  const outAct = opts.outputOverride > 0 ? opts.outputOverride : drBaseOutHr;
  const wasteAct = opts.wasteOverride !== undefined && opts.wasteOverride !== null ? opts.wasteOverride : drCtx.wasteTheoryPct;
  const simBatchKg = Math.max(1, Number(activeFormObj.batchKg) || 1000);
  const simCapKgHr = opts.outputOverride > 0 ? opts.outputOverride : (f.output > 0 ? f.output : drBaseOutHr);
  const simBatchHours = simCapKgHr > 0 ? simBatchKg / simCapKgHr : 0;
  const simBatchShifts = simBatchHours / 8;

  const empMic = getEmpiricalKwhPerKgForMicron(activeFormObj.thickness, drCtx.empStats);
  const powerHr = drCtx.avgEmpKwhHr * h.plnRate;
  const powerMo = powerHr * hoursMo;
  const powerKg = drCtx.drPowerCostPerKg;
  const simPowerKg = empMic.kwhPerKg * h.plnRate;

  const dirMo = drCtx.directCostMonth, dirHr = drCtx.directCostHour, dirKg = outAct > 0 ? dirHr / outAct : 0;
  const dirSimKg = simBatchKg > 0 ? (drCtx.avgDirectShiftCost * simBatchShifts) / simBatchKg : 0;
  const bbkMo = drCtx.bbkMonthTotal || drCtx.bbkAllTotal, bbkHr = hoursMo > 0 ? bbkMo / hoursMo : 0, bbkKg = drCtx.bbkRpPerKg;

  const packMo = h.includePackaging ? drCtx.packTotCostMo : 0, packHr = h.includePackaging ? (packMo / hoursMo) : 0, packKg = h.includePackaging ? drCtx.avgPackPerKg : 0;
  let packSimKg = 0;
  if (h.includePackaging) {
    const rollNet = opts.netRollOverride > 0 ? opts.netRollOverride : f.netRoll, prodKey = opts.productNameForPackaging || activeFormObj.recipe || "";
    const matchedPack = drCtx.packagingRows.find((p) => p.product === prodKey) || drCtx.packagingRows.find((p) => parseMicronFromProduct(p.product) === Math.round(Number(activeFormObj.thickness) || 12));
    if (matchedPack && rollNet > 0) packSimKg = matchedPack.totalPackPerRoll / rollNet;
    else packSimKg = drCtx.avgPackPerKg;
  }

  const indProdMo = drCtx.indProdMonth, indProdHr = drCtx.indirectProdHour, indProdKg = outAct > 0 ? indProdHr / outAct : 0, indProdSimKg = simBatchKg > 0 ? (indProdHr * simBatchHours) / simBatchKg : 0;
  const indFactoryMo = drCtx.indFactoryMonth, indFactoryHr = hoursMo > 0 ? indFactoryMo / hoursMo : 0, indFactoryKg = outAct > 0 ? indFactoryHr / outAct : 0, indFactorySimKg = simBatchKg > 0 ? (indFactoryHr * simBatchHours) / simBatchKg : 0;
  const deprHr = h.deprMonth / hoursMo, ovhHr = h.overheadMonth / hoursMo, deprSimKg = simBatchKg > 0 ? (deprHr * simBatchHours) / simBatchKg : 0, ovhSimKg = simBatchKg > 0 ? (ovhHr * simBatchHours) / simBatchKg : 0;

  const dailyRows = [
    { group: "DAILY", name: "1. Machine & Utility Power [Empiris Real]", mo: powerMo, hr: powerHr, kg: powerKg, simKg: simPowerKg, note: `PLN ${fmtRp(h.plnRate)}/kWh | ${empMic.source}: ${fmtNum(empMic.kwhPerKg, 3)} kWh/kg`, tabLink: "power" },
    { group: "DAILY", name: "2. Direct Labor Rate (Coord + Op + Helper)", mo: dirMo, hr: dirHr, kg: dirKg, simKg: dirSimKg, note: `Avg Shift Cost: ${fmtRp(drCtx.avgDirectShiftCost)}/shift (Proporsional)`, tabLink: "direct" },
    { group: "DAILY", name: "3. Sparepart & Wearpart (BBK Maint.)", mo: bbkMo, hr: bbkHr, kg: bbkKg, simKg: bbkKg, note: `Sinkron Maintenance BBK (${fmtRp(bbkKg)}/kg avg)`, pageJump: "page-maint-bbk" },
    { group: "DAILY", name: "4. Packaging (Core + Carton/Product)", mo: packMo, hr: packHr, kg: packKg, simKg: packSimKg, note: h.includePackaging ? `Aktif (Avg ${fmtRp(drCtx.avgPackPerRoll)}/Roll)` : "Nonaktif", tabLink: "packaging" }
  ];
  const fixedRows = [
    { group: "FIXED_PROD", name: "5. Indirect Cost — Production Dept", mo: indProdMo, hr: indProdHr, kg: indProdKg, simKg: indProdSimKg, note: "Production Cost Report & Executive Report", tabLink: "indirect" },
    { group: "FIXED_FACTORY", name: "6. Indirect Cost — Factory / Other Depts", mo: indFactoryMo, hr: indFactoryHr, kg: indFactoryKg, simKg: indFactorySimKg, note: "Millhead, PPIC, QC, Admin — Executive Only", tabLink: "indirect" },
    { group: "FIXED_FACTORY", name: "7. Machine & Building Depreciation", mo: h.deprMonth, hr: deprHr, kg: deprHr / outAct, simKg: deprSimKg, note: "Fixed Monthly — Executive Only", editMoneyKey: "deprMonth" },
    { group: "FIXED_FACTORY", name: "8. Factory Overhead (Forklift/EHS/GA)", mo: h.overheadMonth, hr: ovhHr, kg: ovhHr / outAct, simKg: ovhSimKg, note: "Fixed Monthly — Executive Only", editMoneyKey: "overheadMonth" }
  ];

  const rows = [...dailyRows, ...fixedRows];
  const totalMo = rows.reduce((s, r) => s + r.mo, 0), totalHr = rows.reduce((s, r) => s + r.hr, 0);
  const totalKg = rows.reduce((s, r) => s + r.kg, 0), totalSimKg = rows.reduce((s, r) => s + r.simKg, 0);
  const totalDailyMo = dailyRows.reduce((s, r) => s + r.mo, 0), totalFixedMo = fixedRows.reduce((s, r) => s + r.mo, 0);
  const prodConvKg = powerKg + dirKg + bbkKg + packKg + indProdKg, prodConvSimKg = simPowerKg + dirSimKg + bbkKg + packSimKg + indProdSimKg;
  const wasteKg = wasteAct < 0.99 ? f.resinNet * (wasteAct / (1 - wasteAct)) : 0;

  return {
    form: f, drCtx, rows, dailyRows, fixedRows, outAct, totalMo, totalHr, totalKg, totalSimKg, totalDailyMo, totalFixedMo,
    prodConvKg, prodConvSimKg, simBatchKg, simBatchHours, simBatchShifts, simEmpKwhKg: empMic.kwhPerKg, simEmpSource: empMic.source, simPowerKg,
    wasteAct, wasteKg, hppAllIn: f.resinNet + wasteKg + totalKg, simHppAllIn: f.resinNet + wasteKg + totalSimKg,
    prodHppAllIn: f.resinNet + wasteKg + prodConvKg, prodSimHppAllIn: f.resinNet + wasteKg + prodConvSimKg
  };
}

function getAllCatalogCalculations() {
  return state.catalog
    .filter((item) => !state.deletedCatalogIds.includes(item.id))
    .map((item) => {
      const baseForm = item.layerKey === "3L" ? state.form3L : state.form5L;
      const tempForm = { ...baseForm, recipe: item.name, shares: [...(item.shares || baseForm.shares)], custom: cloneMatrix(item.matrix), thickness: item.thickness || baseForm.thickness, lineSpeed: Math.min(MAX_LINE_SPEED_MPM, Number(item.lineSpeed) || baseForm.lineSpeed || 150) };
      const wasUnlocked = state.modifyUnlocked[item.layerKey];
      state.modifyUnlocked[item.layerKey] = false;
      const calc = calcFormulation(item.layerKey, tempForm, item.name);
      state.modifyUnlocked[item.layerKey] = wasUnlocked;
      return { ...item, category: item.category || inferCategoryFromName(item.name), calc };
    });
}

function computeProductionMetrics(from, to, lineFilter) {
  const allRows = state.dailyReports;
  const empStats = getEmpiricalPowerStats(null);
  const filtered = allRows.filter((r) => (!from || r.date >= from) && (!to || r.date <= to) && (lineFilter === "ALL" || r.line === lineFilter));
  let totQty = 0, totNett = 0, totTarget = 0, totCap100 = 0, totCap100Run = 0, totRun = 0, totScheduledMin = 0, totWaste = 0, totWasteSupport = 0, totKwh = 0, totManHours = 0;
  let ltProc = 0, ltCo = 0, dtMaint = 0, dtOther = 0, allLtProc = 0, allLtCo = 0, allDtMaint = 0, allDtOther = 0, allNett = 0;

  allRows.forEach((r) => {
    allNett += Math.max(0, ((Number(r.gross) || 0) - (Number(r.core) || 0)) * (Number(r.qty) || 0));
    allLtProc += Number(r.procLt) || 0; allLtCo += Number(r.coLt) || 0; allDtMaint += Number(r.maintDt) || 0; allDtOther += (Number(r.ordDt) || 0) + (Number(r.mpDt) || 0) + (Number(r.extDt) || 0);
  });

  const prodMap = {};
  const lineMap = {
    "Line 1": { nett: 0, target: 0, cap100: 0, kwh: 0, manHours: 0 },
    "Line 2": { nett: 0, target: 0, cap100: 0, kwh: 0, manHours: 0 },
    "Line 3": { nett: 0, target: 0, cap100: 0, kwh: 0, manHours: 0 },
    "Line 4": { nett: 0, target: 0, cap100: 0, kwh: 0, manHours: 0 }
  };
  const shiftMap = {
    1: { shift: 1, coords: new Set(), logs: 0, nett: 0, target: 0, cap100: 0, waste: 0, runtime: 0, manHours: 0 },
    2: { shift: 2, coords: new Set(), logs: 0, nett: 0, target: 0, cap100: 0, waste: 0, runtime: 0, manHours: 0 },
    3: { shift: 3, coords: new Set(), logs: 0, nett: 0, target: 0, cap100: 0, waste: 0, runtime: 0, manHours: 0 }
  };
  const opMap = {};

  filtered.forEach((raw) => {
    const r = normalizeDailyReport(raw), nett = Math.max(0, (r.gross - r.core) * r.qty), runtime = r.runtime;
    const dyn = calcDynamicTargetForLog(r);
    const kwh = getLogPowerKwh(r, empStats).effectiveKwh, mh = calcLogManHours(r);

    totQty += r.qty; totNett += nett;
    totTarget += dyn.scheduledTargetKg; totCap100 += dyn.cap100ScheduledKg; totCap100Run += dyn.cap100RuntimeKg;
    totRun += runtime; totScheduledMin += dyn.scheduledMin; totWaste += r.waste; totWasteSupport += r.wasteSupport; totKwh += kwh; totManHours += mh;
    ltProc += r.procLt; ltCo += r.coLt; dtMaint += r.maintDt; dtOther += r.ordDt + r.mpDt + r.extDt;

    if (r.product) {
      if (!prodMap[r.product]) prodMap[r.product] = { qty: 0, nett: 0, runtime: 0, target: 0, cap100: 0, waste: 0, wasteSupport: 0, kwh: 0, manHours: 0 };
      const pm = prodMap[r.product];
      pm.qty += r.qty; pm.nett += nett; pm.runtime += runtime; pm.target += dyn.scheduledTargetKg; pm.cap100 += dyn.cap100ScheduledKg;
      pm.waste += r.waste; pm.wasteSupport += r.wasteSupport; pm.kwh += kwh; pm.manHours += mh;
    }
    if (r.line) {
      if (!lineMap[r.line]) lineMap[r.line] = { nett: 0, target: 0, cap100: 0, kwh: 0, manHours: 0 };
      lineMap[r.line].nett += nett; lineMap[r.line].target += dyn.scheduledTargetKg; lineMap[r.line].cap100 += dyn.cap100ScheduledKg; lineMap[r.line].kwh += kwh; lineMap[r.line].manHours += mh;
    }
    const sObj = shiftMap[r.shift] || (shiftMap[r.shift] = { shift: r.shift, coords: new Set(), logs: 0, nett: 0, target: 0, cap100: 0, waste: 0, runtime: 0, manHours: 0 });
    if (r.coord && r.coord !== "-") sObj.coords.add(r.coord);
    sObj.logs += 1; sObj.nett += nett; sObj.target += dyn.scheduledTargetKg; sObj.cap100 += dyn.cap100ScheduledKg; sObj.waste += r.waste; sObj.runtime += runtime; sObj.manHours += mh;

    const ops = Array.isArray(r.operators) && r.operators.length ? r.operators : ["-"], shareDiv = ops.length, shiftKey = `${r.date}|${r.line}|S${r.shift}`;
    ops.forEach((opName) => {
      if (!opName || opName === "-") return;
      if (!opMap[opName]) opMap[opName] = { name: opName, shiftKeys: new Set(), nett: 0, target: 0, cap100: 0, waste: 0, manHours: 0 };
      opMap[opName].shiftKeys.add(shiftKey); opMap[opName].nett += nett / shareDiv; opMap[opName].target += dyn.scheduledTargetKg / shareDiv; opMap[opName].cap100 += dyn.cap100ScheduledKg / shareDiv; opMap[opName].waste += r.waste / shareDiv; opMap[opName].manHours += mh / shareDiv;
    });
  });

  const totalDt = dtMaint + dtOther, totalScheduled = Math.max(totScheduledMin, totRun + ltProc + ltCo + totalDt);
  const availability = totalScheduled > 0 ? Math.max(0, (totalScheduled - dtMaint) / totalScheduled) : 0;
  const eff = totCap100 > 0 ? totNett / totCap100 : 0;
  const perf = totCap100Run > 0 ? totNett / totCap100Run : 0;
  const targetEffPct = lineFilter !== "ALL"
    ? getLineTargetProfile(lineFilter).targetPct
    : (totCap100 > 0 ? (totTarget / totCap100) * 100 : getLineTargetProfile("Line 1").targetPct);

  const wastePct = (totNett + totWaste) > 0 ? totWaste / (totNett + totWaste) : 0;
  const wasteSupPct = (totQty + totWasteSupport) > 0 ? totWasteSupport / (totQty + totWasteSupport) : 0;
  const kwhPerTon = totNett > 0 ? totKwh / (totNett / 1000) : 0, manHourPerKg = totNett > 0 ? totManHours / totNett : 0, kgPerManHour = totManHours > 0 ? totNett / totManHours : 0;

  const shiftRows = Object.values(shiftMap).map((s) => ({ shift: s.shift, label: `Shift ${s.shift}`, coord: Array.from(s.coords).join(", ") || "—", logs: s.logs, nett: s.nett, target: s.target, cap100: s.cap100, eff: s.cap100 > 0 ? s.nett / s.cap100 : 0, wastePct: (s.nett + s.waste) > 0 ? s.waste / (s.nett + s.waste) : 0, manHourPerKg: s.nett > 0 ? s.manHours / s.nett : 0 })).filter((s) => s.logs > 0);
  const opRows = Object.values(opMap).map((o) => ({ name: o.name, shifts: o.shiftKeys.size, nett: o.nett, avgPerShift: o.shiftKeys.size > 0 ? o.nett / o.shiftKeys.size : 0, eff: o.cap100 > 0 ? o.nett / o.cap100 : 0, wastePct: (o.nett + o.waste) > 0 ? o.waste / (o.nett + o.waste) : 0, manHourPerKg: o.nett > 0 ? o.manHours / o.nett : 0 })).sort((a, b) => b.nett - a.nett);

  return { totQty, totNett, allNett, totTarget, totCap100, totCap100Run, targetEffPct, totRun, totScheduledMin: totalScheduled, totWaste, totWasteSupport, wasteSupPct, totKwh, totManHours, manHourPerKg, kgPerManHour, totalDt, totalScheduled, availability, eff, perf, wastePct, kwhPerTon, ltProc, ltCo, dtMaint, dtOther, allLtProc, allLtCo, allDtMaint, allDtOther, prodMap, lineMap, shiftRows, opRows };
}

function computeJobOrderStatus(jo) {
  const spkKey = String(jo?.spk || "").trim().toUpperCase();
  if (jo?.isCanceled) {
    return { drProdRolls: 0, ppicAccRolls: 0, fgStockInRolls: 0, hasAccLog: false, hasAccShortage: false, effectiveFulfilledRolls: 0, shortageRolls: 0, lastProdDate: "", status: "CANCELED PO", otd: "CANCELED", logsCount: 0 };
  }
  const matchedLogs = (state.dailyReports || []).filter((r) => String(r?.spk || "").trim().toUpperCase() === spkKey);
  let drProdRolls = 0, drAccRolls = 0, hasDrAcc = false, hasPendingDr = false, hasLogVariance = false, lastProdDate = "";
  matchedLogs.forEach((raw) => {
    const r = normalizeDailyReport(raw);
    drProdRolls += r.qty;
    if (r.date && r.date > lastProdDate) lastProdDate = r.date;
    if (r.ppicAccStatus === "ACC") {
      hasDrAcc = true;
      const aq = Math.max(0, Number(r.ppicAccQty) || 0);
      drAccRolls += aq;
      if (aq < r.qty) hasLogVariance = true;
    } else hasPendingDr = true;
  });

  const fgInv = (state.ppicInventory || []).find((it) => it.type === "fg" && String(it.code || "").trim().toUpperCase() === spkKey);
  const fgStockInRolls = fgInv ? Math.max(0, Number(fgInv.qty) || 0) : 0;
  const actualFgCompletedRolls = hasDrAcc ? drAccRolls : fgStockInRolls;
  const hasActualFg = hasDrAcc || fgStockInRolls > 0;

  const orderRolls = Math.max(0, Number(jo?.qtyRolls) || 0);
  const effectiveFulfilledRolls = hasActualFg ? actualFgCompletedRolls : drProdRolls;
  const remainingToProduce = Math.max(0, orderRolls - effectiveFulfilledRolls);

  const hasAccShortage = orderRolls > 0 && hasActualFg && actualFgCompletedRolls < orderRolls && (hasLogVariance || (!hasPendingDr && drProdRolls >= orderRolls) || !!jo.rescheduleRequestedAt);
  const todayStr = getLocalTodayStr();

  let status = jo.isScheduled ? "PLANNED" : "QUEUE";
  if (hasActualFg && orderRolls > 0 && actualFgCompletedRolls >= orderRolls) status = "COMPLETED";
  else if (hasAccShortage) status = "RESCHEDULE";
  else if (jo.dueDate && todayStr > jo.dueDate) status = "DELAYED";
  else if (drProdRolls > 0 || hasActualFg) status = "IN PROGRESS";

  let otd = "PENDING";
  if (status === "COMPLETED") {
    const finishDate = lastProdDate || todayStr;
    otd = (!jo.dueDate || finishDate <= jo.dueDate) ? "ON TIME" : "LATE";
  } else if (jo.dueDate && todayStr > jo.dueDate) otd = "OVERDUE";

  return {
    drProdRolls, ppicAccRolls: actualFgCompletedRolls, fgStockInRolls, hasAccLog: hasActualFg,
    hasAccShortage, effectiveFulfilledRolls,
    shortageRolls: hasActualFg ? Math.max(0, orderRolls - actualFgCompletedRolls) : remainingToProduce,
    lastProdDate, status, otd, logsCount: matchedLogs.length
  };
}

function computeElectricityCostData() {
  const from = document.getElementById("elecDateFrom")?.value || "";
  const to = document.getElementById("elecDateTo")?.value || "";
  const lineFilter = document.getElementById("elecLineFilter")?.value || "ALL";
  const prodFilter = document.getElementById("elecProductFilter")?.value || "ALL";
  const activePlnRate = Number(state.hpp.plnRate) || 1160;
  const empGlobal = getEmpiricalPowerStats({ from, to, line: lineFilter, product: prodFilter });

  const filtered = (state.dailyReports || []).map((raw) => normalizeDailyReport(raw))
    .filter((r) => (!from || r.date >= from) && (!to || r.date <= to) && (lineFilter === "ALL" || r.line === lineFilter) && (prodFilter === "ALL" || r.product === prodFilter));

  let totNettKg = 0, totRealKwh = 0, totRealCost = 0, totRunHr = 0;
  const prodAgg = {};

  const logs = filtered.map((r) => {
    const nettKg = Math.max(0, (r.gross - r.core) * r.qty);
    const runHr = Math.max(0, Number(r.runtime) || 0) / 60;
    const pwr = getLogPowerKwh(r, empGlobal);
    const snap = getCostSnapshotForDate(r.date);
    const plnRate = Number(snap.plnRate) || activePlnRate;
    const kwhVal = pwr.hasReal ? pwr.kwhReal : pwr.effectiveKwh;
    const costReal = kwhVal * plnRate;
    const rpKgReal = nettKg > 0 ? costReal / nettKg : 0;
    const kwhPerKg = nettKg > 0 ? kwhVal / nettKg : 0;

    totNettKg += nettKg; totRealKwh += kwhVal; totRealCost += costReal; totRunHr += runHr;
    const pKey = `${r.product}|${r.thickness}`;
    if (!prodAgg[pKey]) prodAgg[pKey] = { product: r.product, thickness: r.thickness, logs: 0, runHr: 0, nettKg: 0, realKwh: 0, costReal: 0 };
    const pa = prodAgg[pKey];
    pa.logs += 1; pa.runHr += runHr; pa.nettKg += nettKg; pa.realKwh += kwhVal; pa.costReal += costReal;

    return { ...r, nettKg, runHr, kwhReal: kwhVal, hasReal: pwr.hasReal, plnRate, costReal, rpKgReal, kwhPerKg };
  });

  const productRows = Object.values(prodAgg).map((p) => ({
    ...p,
    kwhPerKg: p.nettKg > 0 ? p.realKwh / p.nettKg : 0,
    kwhPerTon: p.nettKg > 0 ? p.realKwh / (p.nettKg / 1000) : 0,
    rpKgReal: p.nettKg > 0 ? p.costReal / p.nettKg : 0
  })).sort((a, b) => b.nettKg - a.nettKg);

  return {
    activePlnRate, totNettKg, totRealKwh, totRealCost, totRunHr,
    empKwhPerKg: totNettKg > 0 ? totRealKwh / totNettKg : 0,
    empKwhPerTon: totNettKg > 0 ? totRealKwh / (totNettKg / 1000) : 0,
    avgKwhPerHr: totRunHr > 0 ? totRealKwh / totRunHr : 0,
    avgRpKgReal: totNettKg > 0 ? totRealCost / totNettKg : 0,
    micronRows: empGlobal.micronRows,
    productRows, logs
  };
}

function matchInventoryItemForMaterial(materialKey) {
  const rmLedger = getWarehouseLedger("rm"), auxLedger = getWarehouseLedger("aux");
  const all = [...rmLedger, ...auxLedger];
  const matcherMap = {
    c4: (it) => it.type === "rm" && (it.name.toLowerCase().includes("c4") || it.code.toLowerCase().includes("c4")),
    mlldpe: (it) => it.type === "rm" && (it.name.toLowerCase().includes("mlldpe") || it.name.toLowerCase().includes("metallocene") || it.code.toLowerCase().includes("ml")),
    filler: (it) => it.type === "rm" && (it.name.toLowerCase().includes("filler") || it.name.toLowerCase().includes("caco3") || it.name.toLowerCase().includes("oxo") || it.code.toLowerCase().includes("fl")),
    cling: (it) => (it.type === "aux" || it.type === "rm") && (it.name.toLowerCase().includes("cling") || it.name.toLowerCase().includes("pib") || it.code.toLowerCase().includes("cl")),
    core: (it) => it.type === "aux" && (it.name.toLowerCase().includes("core") || it.category.toLowerCase().includes("core") || it.code.toLowerCase().includes("cr")),
    carton: (it) => it.type === "aux" && (it.name.toLowerCase().includes("carton") || it.name.toLowerCase().includes("karton") || it.code.toLowerCase().includes("ct"))
  };
  const fn = matcherMap[materialKey];
  return fn ? all.filter(fn) : [];
}

function getFormulaWeightsForJo(jo) {
  const lk = normalizeLayerKey(jo.layer), allCat = getAllCatalogCalculations();
  const matched = findCatalogMatchForProduct(jo.product, lk);
  const found = matched ? allCat.find((c) => c.id === matched.id) : allCat[0];
  return found ? found.calc.wMap : { c4: 0.65, mlldpe: 0.325, cling: 0.025, filler: 0.0 };
}

function computePpicMrp() {
  const wtPct = Math.min(0.45, Math.max(0, getGlobalWasteTheoryPct()));
  const wasteFactor = wtPct < 0.99 ? (1 / (1 - wtPct)) : 1;
  const demand = { c4: 0, mlldpe: 0, cling: 0, filler: 0, core: 0, carton: 0 };
  (state.ppicJobOrders || []).forEach((rawJo) => {
    const jo = normalizeJobOrder(rawJo), info = computeJobOrderStatus(jo);
    if (jo.isCanceled || info.status === "COMPLETED" || info.shortageRolls <= 0) return;
    const netPerRoll = Math.max(0.2, (jo.grossRoll || 2.0) - (jo.coreRoll || 0.35)), filmKg = info.shortageRolls * netPerRoll * wasteFactor;
    const w = getFormulaWeightsForJo(jo);
    demand.c4 += filmKg * (w.c4 || 0); demand.mlldpe += filmKg * (w.mlldpe || 0); demand.cling += filmKg * (w.cling || 0); demand.filler += filmKg * (w.filler || 0);
    demand.core += info.shortageRolls;
    const lk = normalizeLayerKey(jo.layer);
    const ctnCfg = (state.cartonDb || []).find((c) => c.product.toLowerCase() === String(jo.product || "").toLowerCase() && normalizeLayerKey(c.layerKey) === lk)
      || (state.cartonDb || []).find((c) => c.product.toLowerCase() === String(jo.product || "").toLowerCase());
    const packCfg = state.hpp.packagingByProduct?.[jo.product] || DEFAULT_PACKAGING_BY_PRODUCT[jo.product] || { rollsPerCarton: ctnCfg?.stdRolls || getDefaultStdRollsForCategory(jo.category) };
    demand.carton += Math.ceil(info.shortageRolls / Math.max(1, Number(ctnCfg?.stdRolls || packCfg.rollsPerCarton) || 6));
  });

  const defs = [
    { key: "c4", shortName: "Resin C4", unit: "kg" },
    { key: "mlldpe", shortName: "mLLDPE", unit: "kg" },
    { key: "filler", shortName: "Filler", unit: "kg" },
    { key: "cling", shortName: "Cling", unit: "kg" },
    { key: "core", shortName: "Core", unit: "pcs" },
    { key: "carton", shortName: "Karton", unit: "pcs" }
  ];

  const rows = defs.map((d) => {
    const matched = matchInventoryItemForMaterial(d.key);
    const stockQty = matched.reduce((s, it) => s + (Number(it.actualQty) || 0), 0);
    const minStock = matched.reduce((s, it) => s + (Number(it.minStock) || 0), 0);
    const reqQty = demand[d.key] || 0, remaining = stockQty - reqQty;
    let status = "READY";
    if (stockQty <= 0 && reqQty > 0) status = "HABIS";
    else if (remaining < 0) status = "KURANG";
    else if (minStock > 0 && remaining <= minStock) status = "LOW";
    return { ...d, stockQty, minStock, reqQty, remaining, status, matchedIds: matched.map((m) => m.id) };
  });

  const itemDemandMap = {};
  rows.forEach((r) => { r.matchedIds.forEach((id) => { itemDemandMap[id] = (itemDemandMap[id] || 0) + r.reqQty; }); });
  return { rows, itemDemandMap, demand };
}

function checkJoMaterialReadiness(jo, info, mrpData) {
  const isId = state.lang === "id";
  if (jo.isCanceled) return { label: "Canceled", cls: "pill-neutral" };
  if (info.status === "COMPLETED" || info.shortageRolls <= 0) return { label: isId ? "Selesai" : "Done", cls: "pill-success" };
  const wtPct = Math.min(0.45, Math.max(0, getGlobalWasteTheoryPct()));
  const wasteFactor = wtPct < 0.99 ? (1 / (1 - wtPct)) : 1;
  const netPerRoll = Math.max(0.2, (jo.grossRoll || 2.0) - (jo.coreRoll || 0.35));
  const filmKg = info.shortageRolls * netPerRoll * wasteFactor, w = getFormulaWeightsForJo(jo);
  const lk = normalizeLayerKey(jo.layer);
  const ctnCfg = (state.cartonDb || []).find((c) => c.product.toLowerCase() === String(jo.product || "").toLowerCase() && normalizeLayerKey(c.layerKey) === lk)
    || (state.cartonDb || []).find((c) => c.product.toLowerCase() === String(jo.product || "").toLowerCase());
  const rollsPerCtn = Math.max(1, Number(ctnCfg?.stdRolls) || getDefaultStdRollsForCategory(jo.category));
  const checks = [
    { key: "c4", shortName: "Resin C4", req: filmKg * (w.c4 || 0) },
    { key: "mlldpe", shortName: "mLLDPE", req: filmKg * (w.mlldpe || 0) },
    { key: "filler", shortName: "Filler", req: filmKg * (w.filler || 0) },
    { key: "cling", shortName: "Cling", req: filmKg * (w.cling || 0) },
    { key: "core", shortName: "Core", req: info.shortageRolls },
    { key: "carton", shortName: isId ? "Karton" : "Carton", req: Math.ceil(info.shortageRolls / rollsPerCtn) }
  ];
  const shortNames = [], lowNames = [];
  checks.forEach((ch) => {
    if (ch.req <= 0) return;
    const mRow = mrpData.rows.find((r) => r.key === ch.key);
    if (!mRow || mRow.stockQty < ch.req || mRow.status === "HABIS" || mRow.status === "KURANG") shortNames.push(ch.shortName);
    else if (mRow.status === "LOW") lowNames.push(ch.shortName);
  });
  const prefix = isId ? "Cek" : "Check";
  if (shortNames.length) return { label: `${prefix} ${shortNames.slice(0, 2).join(", ")}${shortNames.length > 2 ? ` +${shortNames.length - 2}` : ""}`, cls: "pill-danger", title: shortNames.join(", ") };
  if (lowNames.length) return { label: `${prefix} ${lowNames.slice(0, 2).join(", ")}${lowNames.length > 2 ? ` +${lowNames.length - 2}` : ""}`, cls: "pill-warning", title: lowNames.join(", ") };
  return { label: "Ready", cls: "pill-success", title: isId ? "Stok RM & Bahan Pembantu cukup" : "RM & Supporting stock sufficient" };
}

/* KALKULATOR MARKETING — TERPISAH (STANDAR BUFFER 70% KAPASITAS & 5% WASTE) */
function computeMarketingCalc() {
  const customer = document.getElementById("mktCustomer")?.value || "DEFAULT";
  const layerKey = document.getElementById("mktLayer")?.value || "3L";
  const lineName = document.getElementById("mktLine")?.value || "Line 1";
  const lineObj = getMachineLineObj(lineName);
  const recipe = document.getElementById("mktRecipe")?.value || getRecipesForLayer(layerKey)[0] || "";
  const batchKg = Math.max(50, parseFloat(document.getElementById("mktBatchKg")?.value) || 1000);
  const thickness = Math.max(8, parseFloat(document.getElementById("mktThickness")?.value) || 12);
  const rollWidth = Math.max(50, parseFloat(document.getElementById("mktRollWidth")?.value) || 500);
  const rollCalcMode = document.getElementById("mktRollCalcMode")?.value || "length";
  const rollLength = Math.max(50, parseFloat(document.getElementById("mktRollLength")?.value) || 300);
  const grossRollIn = Math.max(0.2, parseFloat(document.getElementById("mktGrossRoll")?.value) || 2.0);
  const coreWeight = Math.max(0, parseFloat(document.getElementById("mktCoreWeight")?.value) || 0.35);
  const vatRate = Math.max(0, parseFloat(document.getElementById("mktVatRate")?.value) || 11);

  const baseForm = layerKey === "3L" ? state.form3L : state.form5L, catalogItem = getCatalogItem(layerKey, recipe);
  const speed70 = Math.round(lineObj.maxSpeed * MKT_CAPACITY_FACTOR);
  const tempForm = {
    ...baseForm, recipe: recipe || baseForm.recipe,
    shares: Array.isArray(catalogItem?.shares) && catalogItem.shares.length === 3 ? [...catalogItem.shares] : [...baseForm.shares],
    custom: cloneMatrix(catalogItem?.matrix || getCompositionMatrix(layerKey, baseForm, recipe)),
    lineSpeed: speed70, dieWidth: lineObj.width, batchKg, thickness, rollWidth, rollLength, rollCalcMode, grossRoll: grossRollIn, coreWeight
  };

  const wasUnlocked = state.modifyUnlocked[layerKey];
  state.modifyUnlocked[layerKey] = false;
  const f = calcFormulation(layerKey, tempForm, tempForm.recipe);
  const netRollByLength = (thickness * rollWidth * rollLength * f.density) / 1000000;
  const netRoll = rollCalcMode === "gross" ? Math.max(0.01, grossRollIn - coreWeight) : Math.max(0.01, netRollByLength);
  const grossRoll = netRoll + coreWeight;
  const capKgHr70 = Math.min(f.output, lineObj.maxCap * MKT_CAPACITY_FACTOR);
  const rollsPerHr70 = netRoll > 0 ? capKgHr70 / netRoll : 0, estBatchRolls = netRoll > 0 ? Math.ceil(batchKg / netRoll) : 0, estBatchHours = capKgHr70 > 0 ? batchKg / capKgHr70 : 0;
  const pricingMode = getActivePricingMode();

  let sellMinExclKg = 0, sellMaxExclKg = 0, rangeSource = "";

  if (currentUserRole !== "ADMIN" && state.mktPriceIndex?.formulaPrices) {
    const idxData = state.mktPriceIndex;
    const fKey = `${layerKey}|${tempForm.recipe}`;
    const basePrice = idxData.formulaPrices[fKey] || Object.values(idxData.formulaPrices)[0] || { floorKg: 24000, targetKg: 27000 };
    const cLow = customer.toLowerCase(), pLow = tempForm.recipe.toLowerCase();
    const multObj = (customer !== "DEFAULT" && (idxData.customerMultipliers?.[`${cLow}|${pLow}`] || idxData.customerMultipliers?.[`${cLow}|all`])) || null;
    const fMult = multObj ? Number(multObj.floorMult) || 1 : 1;
    const tMult = multObj ? Number(multObj.targetMult) || 1 : 1;
    sellMinExclKg = basePrice.floorKg * fMult;
    sellMaxExclKg = basePrice.targetKg * tMult;
    rangeSource = multObj ? `${multObj.customer}` : (state.lang === "id" ? "Daftar Harga Standar" : "Standard Price List");
  } else {
    const hppCalc = calcFohAndHpp(layerKey, tempForm, {
      recipeOverride: tempForm.recipe, outputOverride: capKgHr70, wasteOverride: MKT_WASTE_RATE,
      productNameForPackaging: tempForm.recipe, netRollOverride: netRoll
    });
    const baseHppKg = hppCalc.simHppAllIn;
    const marginRange = resolveMarginRange(customer, tempForm.recipe);
    sellMinExclKg = calcSellingPriceFromHpp(baseHppKg, marginRange.minMarginPct, pricingMode);
    sellMaxExclKg = calcSellingPriceFromHpp(baseHppKg, marginRange.maxMarginPct, pricingMode);
    rangeSource = marginRange.source;
  }
  state.modifyUnlocked[layerKey] = wasUnlocked;

  return {
    customer, layerKey, lineName, lineObj, recipe: tempForm.recipe, batchKg, thickness, rollWidth, rollCalcMode, rollLength, coreWeight, vatRate,
    density: f.density, speed70, capKgHr70, rollsPerHr70, netRoll, grossRoll, estBatchRolls, estBatchHours,
    pricingMode, marginRange: { source: rangeSource },
    sellMinExclKg, sellMaxExclKg,
    sellMinInclKg: sellMinExclKg * (1 + vatRate / 100),
    sellMaxInclKg: sellMaxExclKg * (1 + vatRate / 100)
  };
}
/* ============================================================================
   app.js (v11 FULL) — BAGIAN 3 / 5
   - EXECUTIVE PRODUCTION TARGET (1 VERSI TARGET KPI PER LINE)
   - EMPIRICAL ELECTRICITY COST MACHINE
   - PRODUCTION DASHBOARD (BASIS 100% KAPASITAS vs TARGET KPI LINE — TANPA OEE)
   - CAPACITY TARGET, SPEC MACHINE & FORMULATION SIMULATION 3L/5L
   - KALKULATOR BON MATERIAL PER LAYER (A, B, C) + TOTAL WAJIB BON
   - JO MARKETING & KALKULATOR MARKETING (TERPISAH DARI TARGET KPI LINE)
   - EXECUTIVE CONVERSION COST & PRODUCTION COST (WASTE THEORY vs WASTE REAL)
============================================================================ */
function renderSidebarTonnage() {
  const lblToday = document.getElementById("sidebarTonTodayLabel"), valToday = document.getElementById("sidebarTonToday");
  const lblMtd = document.getElementById("sidebarTonMtdLabel"), valMtd = document.getElementById("sidebarTonMtd");
  if (!lblToday && !valToday && !lblMtd && !valMtd) return;
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const yyyy = now.getFullYear(), mm = pad(now.getMonth() + 1), dd = pad(now.getDate()), dayNum = now.getDate();
  const todayStr = `${yyyy}-${mm}-${dd}`, monthStartStr = `${yyyy}-${mm}-01`;
  const monthsEn = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthsId = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const monthLabel = (state.lang === "id" ? monthsId : monthsEn)[now.getMonth()];

  let todayNettKg = 0, mtdNettKg = 0;
  state.dailyReports.forEach((r) => {
    if (!r?.date) return;
    const nettKg = Math.max(0, ((Number(r.gross) || 0) - (Number(r.core) || 0)) * (Number(r.qty) || 0));
    if (r.date === todayStr) todayNettKg += nettKg;
    if (r.date >= monthStartStr && r.date <= todayStr) mtdNettKg += nettKg;
  });

  if (lblToday) lblToday.textContent = state.lang === "id" ? `Hari Ini (${dayNum} ${monthLabel})` : `Today (${dayNum} ${monthLabel})`;
  if (valToday) valToday.textContent = `${fmtNum(todayNettKg / 1000, 2)} Ton`;
  if (lblMtd) lblMtd.textContent = state.lang === "id" ? `Akumulasi (1–${dayNum} ${monthLabel})` : `MTD (1–${dayNum} ${monthLabel})`;
  if (valMtd) valMtd.textContent = `${fmtNum(mtdNettKg / 1000, 2)} Ton`;
}

/* ============================================================================
   EXECUTIVE COSTING — PRODUCTION TARGET (1 VERSI TARGET KPI PER LINE)
============================================================================ */
function renderExecProdTargetPage() {
  const body = document.getElementById("execTkMachineConfigBody");
  if (!body) return;

  const cfg = state.capacityConfig;
  const lines = getMachineLines();
  const hoursDay = Math.min(24, Math.max(1, Number(cfg.hoursDay) || 22));
  const daysMonth = Math.min(31, Math.max(1, Number(cfg.daysMonth) || 26));

  body.innerHTML = lines.map((l, idx) => {
    const prof = getLineTargetProfile(l.name);
    const cap100 = prof.maxCap * (prof.speed / prof.maxSpeed);
    const targetHr = cap100 * prof.targetFactor;
    const targetMonthTon = (targetHr * hoursDay * daysMonth) / 1000;

    return `<tr>
      <td><strong>${escapeHtml(l.name)}</strong></td>
      <td>
        <select class="select-table" data-line-idx="${idx}" data-line-prop="status">
          <option value="ACTIVE" ${l.status === "ACTIVE" ? "selected" : ""}>ACTIVE</option>
          <option value="PLANNED" ${l.status === "PLANNED" ? "selected" : ""}>PLANNED</option>
          <option value="STANDBY" ${l.status === "STANDBY" ? "selected" : ""}>STANDBY</option>
          <option value="MAINTENANCE" ${l.status === "MAINTENANCE" ? "selected" : ""}>MAINTENANCE</option>
        </select>
      </td>
      <td><input type="text" class="input-table lg text-left" data-line-idx="${idx}" data-line-prop="model" value="${escapeHtml(l.model)}" /></td>
      <td><input type="text" class="input-table md text-left" data-line-idx="${idx}" data-line-prop="layer" value="${escapeHtml(l.layer)}" /></td>
      <td class="num"><input type="number" class="input-table sm" data-line-idx="${idx}" data-line-prop="width" value="${l.width}" min="500" max="3500" step="50" /></td>
      <td class="num"><input type="number" class="input-table sm" data-line-idx="${idx}" data-line-prop="maxSpeed" value="${prof.maxSpeed}" min="10" max="300" step="5" /></td>
      <td class="num"><input type="number" class="input-table sm" data-line-idx="${idx}" data-line-prop="maxCap" value="${prof.maxCap}" min="50" max="1500" step="10" /></td>
      <td class="num"><input type="number" class="input-table sm" data-line-tk="${escapeHtml(l.name)}" data-field="speed" value="${prof.speed}" min="10" max="${prof.maxSpeed}" step="5" /></td>
      <td class="num"><strong>${fmtNum(cap100, 1)}</strong></td>
      <td class="num col-sim-highlight"><input type="number" class="input-table sm input-speed-highlight" data-line-tk="${escapeHtml(l.name)}" data-field="targetPct" value="${prof.targetPct}" min="10" max="100" step="0.5" /></td>
      <td class="num col-sim-highlight"><strong>${fmtNum(targetHr, 1)}</strong></td>
      <td class="num col-sim-highlight"><strong>${fmtNum(targetMonthTon, 2)}</strong></td>
    </tr>`;
  }).join("");

  const syncAfterChange = (label, includeMkt = false) => {
    renderExecProdTargetPage(); renderTargetKapasitasPage(); renderDashboard();
    renderDailyReport(); renderSpecMachinePage();
    if (includeMkt) renderMarketingCalcPage();
    renderPpicPlanningPage(); renderPpicMaterialNeedPage("rm"); renderPpicMaterialNeedPage("aux");
    updateSimTechnicalOutputs();
    scheduleSaveConfigToFirebase(label, false, "public");
  };

  body.querySelectorAll("[data-line-prop]").forEach((el) => {
    const idx = parseInt(el.dataset.lineIdx, 10), prop = el.dataset.lineProp;
    el.addEventListener("change", () => {
      if (!state.machineLines[idx]) return;
      if (prop === "status" || prop === "model" || prop === "layer") state.machineLines[idx][prop] = el.value.trim();
      else {
        const val = Math.max(10, parseFloat(el.value) || 10);
        state.machineLines[idx][prop] = val;
        if (prop === "width") state.machineLines[idx].dieWidth = val + 350;
      }
      syncAfterChange(`Machine Spec ${state.machineLines[idx]?.name || ""}`, true);
    });
  });

  body.querySelectorAll("[data-line-tk]").forEach((el) => {
    const ln = el.dataset.lineTk, field = el.dataset.field;
    const apply = () => {
      if (!state.capacityConfig.lineTargets) state.capacityConfig.lineTargets = {};
      const prof = getLineTargetProfile(ln);
      if (!state.capacityConfig.lineTargets[ln]) state.capacityConfig.lineTargets[ln] = { speed: prof.speed, targetPct: prof.targetPct };
      const maxVal = field === "speed" ? prof.maxSpeed : 100;
      state.capacityConfig.lineTargets[ln][field] = Math.min(maxVal, Math.max(10, parseFloat(el.value) || 10));
    };
    el.addEventListener("input", () => { apply(); renderTargetKapasitasPage(); renderDashboard(); });
    el.addEventListener("change", () => { apply(); syncAfterChange(`Target KPI ${ln}`, false); });
  });
}

/* ============================================================================
   EXECUTIVE COSTING — ELECTRICITY COST MACHINE (PURE EMPIRICAL REAL kWh)
============================================================================ */
function renderElectricityCostPage() {
  if (!document.getElementById("page-elec-cost")) return;
  const d = computeElectricityCostData();
  const isId = state.lang === "id";
  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

  setText("elecPlnBanner", `${isId ? "Tarif PLN Aktif" : "Active PLN Rate"}: ${fmtRp(d.activePlnRate)} / kWh (${isId ? "Riwayat ikut tanggal berlaku" : "History follows effective date"})`);
  setText("elecKpiRealKwh", `${fmtNum(d.totRealKwh, 1)} kWh`);
  setText("elecKpiRealCost", `${isId ? "Biaya Real" : "Real Cost"}: ${fmtRp(d.totRealCost)}`);
  setText("elecKpiEmpKwhKg", `${fmtNum(d.empKwhPerKg, 3)} kWh/kg`);
  setText("elecKpiEmpKwhTon", `${fmtNum(d.empKwhPerTon, 1)} kWh/Ton`);
  setText("elecKpiRpKg", `${fmtRp(d.avgRpKgReal)} / kg`);
  setText("elecKpiRpKgSub", `${isId ? "Output Nett" : "Nett Output"}: ${fmtNum(d.totNettKg, 1)} kg (${fmtNum(d.totNettKg / 1000, 2)} T)`);
  setText("elecKpiKwhHr", `${fmtNum(d.avgKwhPerHr, 1)} kWh/${isId ? "Jam" : "Hr"}`);
  setText("elecKpiKwhHrSub", `Total Runtime: ${fmtNum(d.totRunHr, 1)} ${isId ? "Jam" : "Hrs"} (${d.logs.length} Logs)`);

  const mBody = document.getElementById("elecMicronBody"), mFoot = document.getElementById("elecMicronFoot");
  if (mBody) {
    mBody.innerHTML = !d.micronRows.length
      ? `<tr><td colspan="10" class="table-empty">${isId ? "Belum ada data meteran kWh real dari operator pada filter ini." : "No real operator kWh meter logs match this filter."}</td></tr>`
      : d.micronRows.map((m) => `<tr>
          <td><strong>${m.micron} µm</strong></td>
          <td class="num">${fmtNum(m.logs)}</td>
          <td class="num">${fmtNum(m.runHr, 1)}</td>
          <td class="num">${fmtNum(m.nettKg, 1)}</td>
          <td class="num"><strong>${fmtNum(m.realKwh, 1)}</strong></td>
          <td class="num col-sim-highlight"><strong>${fmtNum(m.kwhPerKg, 3)}</strong></td>
          <td class="num">${fmtNum(m.kwhPerTon, 1)}</td>
          <td class="num">${fmtNum(m.kwhPerHr, 1)}</td>
          <td class="num">${fmtRp(m.costRp)}</td>
          <td class="num col-sim-highlight"><strong>${fmtRp(m.rpPerKg)}</strong></td>
        </tr>`).join("");
  }
  if (mFoot) {
    const mTotLogs = d.micronRows.reduce((s, m) => s + m.logs, 0);
    const mTotHr = d.micronRows.reduce((s, m) => s + m.runHr, 0);
    const mTotKg = d.micronRows.reduce((s, m) => s + m.nettKg, 0);
    const mTotKwh = d.micronRows.reduce((s, m) => s + m.realKwh, 0);
    const mTotCost = d.micronRows.reduce((s, m) => s + m.costRp, 0);
    mFoot.innerHTML = `<tr>
      <td>TOTAL (${d.micronRows.length} Mikron)</td>
      <td class="num">${fmtNum(mTotLogs)}</td>
      <td class="num">${fmtNum(mTotHr, 1)}</td>
      <td class="num">${fmtNum(mTotKg, 1)}</td>
      <td class="num">${fmtNum(mTotKwh, 1)}</td>
      <td class="num col-sim-highlight">${fmtNum(mTotKg > 0 ? mTotKwh / mTotKg : 0, 3)}</td>
      <td class="num">${fmtNum(mTotKg > 0 ? mTotKwh / (mTotKg / 1000) : 0, 1)}</td>
      <td class="num">${fmtNum(mTotHr > 0 ? mTotKwh / mTotHr : 0, 1)}</td>
      <td class="num">${fmtRp(mTotCost)}</td>
      <td class="num col-sim-highlight">${fmtRp(mTotKg > 0 ? mTotCost / mTotKg : 0)}</td>
    </tr>`;
  }

  const pBody = document.getElementById("elecProductBody"), pFoot = document.getElementById("elecProductFoot");
  if (pBody) {
    pBody.innerHTML = !d.productRows.length
      ? `<tr><td colspan="10" class="table-empty">${isId ? "Belum ada data log produksi / kWh pada filter ini." : "No production / kWh logs match this filter."}</td></tr>`
      : d.productRows.map((p) => `<tr>
          <td><strong>${escapeHtml(p.product)}</strong></td>
          <td class="num">${p.thickness} µm</td>
          <td class="num">${fmtNum(p.logs)}</td>
          <td class="num">${fmtNum(p.runHr, 1)}</td>
          <td class="num">${fmtNum(p.nettKg, 1)}</td>
          <td class="num"><strong>${fmtNum(p.realKwh, 1)}</strong></td>
          <td class="num">${fmtNum(p.kwhPerKg, 3)}</td>
          <td class="num">${fmtNum(p.kwhPerTon, 1)}</td>
          <td class="num">${fmtRp(p.costReal)}</td>
          <td class="num col-sim-highlight"><strong>${fmtRp(p.rpKgReal)}</strong></td>
        </tr>`).join("");
  }
  if (pFoot) {
    pFoot.innerHTML = `<tr>
      <td colspan="2">TOTAL (${d.productRows.length})</td>
      <td class="num">${fmtNum(d.logs.length)}</td>
      <td class="num">${fmtNum(d.totRunHr, 1)}</td>
      <td class="num">${fmtNum(d.totNettKg, 1)}</td>
      <td class="num">${fmtNum(d.totRealKwh, 1)}</td>
      <td class="num">${fmtNum(d.empKwhPerKg, 3)}</td>
      <td class="num">${fmtNum(d.empKwhPerTon, 1)}</td>
      <td class="num">${fmtRp(d.totRealCost)}</td>
      <td class="num col-sim-highlight">${fmtRp(d.avgRpKgReal)}</td>
    </tr>`;
  }

  const q = (document.getElementById("elecLogSearch")?.value || "").trim().toLowerCase();
  const visLogs = d.logs.filter((l) => !q || l.spk.toLowerCase().includes(q) || l.product.toLowerCase().includes(q) || l.date.toLowerCase().includes(q) || l.line.toLowerCase().includes(q));
  const lBody = document.getElementById("elecLogBody"), lFoot = document.getElementById("elecLogFoot");
  if (lBody) {
    lBody.innerHTML = !visLogs.length
      ? `<tr><td colspan="15" class="table-empty">${isId ? "Tidak ada log kWh yang cocok dengan pencarian." : "No kWh logs match your search."}</td></tr>`
      : [...visLogs].reverse().map((l) => `<tr>
          <td>${escapeHtml(l.date)} <span class="text-muted">(S${l.shift})</span></td>
          <td>${escapeHtml(l.timeStart)}–${escapeHtml(l.timeEnd)}</td>
          <td>${escapeHtml(l.line)}</td>
          <td><strong>${escapeHtml(l.spk)}</strong></td>
          <td>${escapeHtml(l.product)} <span class="text-muted">(${l.thickness}µm)</span></td>
          <td class="num">${fmtNum(l.qty)}</td>
          <td class="num">${fmtNum(l.nettKg, 1)}</td>
          <td class="num">${fmtNum(l.runtime)}</td>
          <td class="num">${l.kwhStart !== null ? fmtNum(l.kwhStart, 1) : "—"}</td>
          <td class="num">${l.kwhEnd !== null ? fmtNum(l.kwhEnd, 1) : "—"}</td>
          <td class="num col-sim-highlight"><strong>${fmtNum(l.kwhReal, 1)}</strong>${l.hasReal ? "" : ` <span class="text-muted" title="Estimasi empiris (meteran belum diisi)">*</span>`}</td>
          <td class="num">${fmtNum(l.kwhPerKg, 3)}</td>
          <td class="num">${fmtRp(l.plnRate)}</td>
          <td class="num">${fmtRp(l.costReal)}</td>
          <td class="num"><strong>${fmtRp(l.rpKgReal)}</strong></td>
        </tr>`).join("");
  }
  if (lFoot) {
    const sNett = visLogs.reduce((s, l) => s + l.nettKg, 0);
    const sReal = visLogs.reduce((s, l) => s + l.kwhReal, 0);
    const sCost = visLogs.reduce((s, l) => s + l.costReal, 0);
    lFoot.innerHTML = `<tr>
      <td colspan="6">TOTAL (${visLogs.length} Logs)</td>
      <td class="num">${fmtNum(sNett, 1)}</td>
      <td class="num">${fmtNum(visLogs.reduce((s, l) => s + l.runtime, 0))}</td>
      <td class="num">—</td>
      <td class="num">—</td>
      <td class="num col-sim-highlight">${fmtNum(sReal, 1)}</td>
      <td class="num">${fmtNum(sNett > 0 ? sReal / sNett : 0, 3)}</td>
      <td class="num">—</td>
      <td class="num">${fmtRp(sCost)}</td>
      <td class="num">${fmtRp(sNett > 0 ? sCost / sNett : 0)}</td>
    </tr>`;
  }

  if (typeof Chart !== "undefined") {
    const c1 = document.getElementById("chartElecKwh");
    if (c1) {
      if (chartElecKwh) chartElecKwh.destroy();
      chartElecKwh = new Chart(c1, {
        type: "bar",
        data: {
          labels: d.micronRows.map((m) => `${m.micron} µm`),
          datasets: [{ label: "Empiris kWh / Ton", data: d.micronRows.map((m) => +m.kwhPerTon.toFixed(1)), backgroundColor: "#7a1735", borderRadius: 6 }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true }, x: { grid: { display: false } } } }
      });
    }
    const c2 = document.getElementById("chartElecRpKg");
    if (c2) {
      const pLabels = d.productRows.map((p) => (p.product.length > 22 ? p.product.slice(0, 20) + "…" : p.product));
      if (chartElecRpKg) chartElecRpKg.destroy();
      chartElecRpKg = new Chart(c2, {
        type: "bar",
        data: {
          labels: pLabels,
          datasets: [{ label: "Biaya Real (Rp/kg)", data: d.productRows.map((p) => Math.round(p.rpKgReal)), backgroundColor: "#0d7a6f", borderRadius: 6 }]
        },
        options: { indexAxis: "y", responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true }, y: { grid: { display: false } } } }
      });
    }
  }
}

/* ============================================================================
   PRODUCTION DEPT — 1. DASHBOARD (BASIS 100% KAPASITAS vs TARGET KPI LINE)
============================================================================ */
function renderDashboard() {
  if (!document.getElementById("page-dashboard")) return;
  const from = document.getElementById("dashDateFrom")?.value || "";
  const to = document.getElementById("dashDateTo")?.value || "";
  const lineFilter = document.getElementById("dashLineFilter")?.value || "Line 1";
  const m = computeProductionMetrics(from, to, lineFilter);
  const isId = state.lang === "id";
  const actLbl = isId ? "Aktual" : "Actual";

  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  const setBadge = (id, ok, okLabel, badLabel) => { const el = document.getElementById(id); if (!el) return; el.className = `pill ${ok ? "pill-success" : "pill-danger"}`; el.textContent = ok ? okLabel : badLabel; };

  setText("dashFilterLabel", `${lineFilter === "ALL" ? (isId ? "SEMUA LINE" : "ALL LINES") : lineFilter} (${from || "All"} – ${to || "All"})`);
  setText("dashAvailability", fmtPct(m.availability));
  setText("dashPerformance", fmtPct(m.perf));

  setText("kpiTarget", `${fmtNum(m.totTarget / 1000, 2)} Ton`);
  setText("kpiTargetSub", `Acuan ${fmtNum(m.targetEffPct, 1)}% (${fmtNum(m.totTarget)} kg) | Cap 100%: ${fmtNum(m.totCap100)} kg`);
  setText("kpiNett", `${fmtNum(m.totNett / 1000, 2)} Ton`);
  setText("kpiNettSub", `${fmtNum(m.totQty)} Rolls | ${isId ? "Akumulasi" : "Todate"}: ${fmtNum(m.allNett / 1000, 2)} Ton`);

  setText("kpiAvail", fmtPct(m.availability));
  setText("kpiAvailSub", `DT Mesin: ${fmtNum(m.dtMaint)} / ${fmtNum(m.totScheduledMin)} mnt`);
  setText("kpiPerf", fmtPct(m.perf));
  setText("kpiPerfSub", `Runtime: ${fmtNum(m.totRun)} mnt (vs Cap 100%)`);
  setText("kpiEff", fmtPct(m.eff));

  const wtCmpPct = getWasteTheoryStats({ from, to, line: lineFilter }).rawGlobalPct;
  setText("kpiWaste", fmtPct(m.wastePct, 2));
  setText("kpiWasteSub", `Timbang: ${fmtNum(m.totWaste, 1)} kg | Pembantu: ${fmtNum(m.totWasteSupport)} pcs | Pembanding Waste Theory: ${fmtPct(wtCmpPct, 2)}`);
  setText("kpiEnergy", `${fmtNum(m.kwhPerTon, 1)} kWh/T`);
  setText("kpiEnergySub", `Total: ${fmtNum(m.totKwh, 0)} kWh | DT Mesin: ${fmtNum(m.dtMaint)} mnt`);
  setText("kpiManHour", `${fmtNum(m.manHourPerKg, 4)} MH/kg`);
  setText("kpiManHourSub", `Total: ${fmtNum(m.totManHours, 1)} Man-Hours | ${fmtNum(m.kgPerManHour, 1)} kg/MH`);

  const tMh = Math.max(0.0001, Number(state.prodTargets?.manHourKg) || 0.015);
  const tEff = Math.max(1, Number(m.targetEffPct) || 85);
  const tWaste = Math.max(0.01, Number(state.prodTargets?.wastePct) || 1.7);
  const tWasteSup = Math.max(0.01, Number(state.prodTargets?.wasteSupPct) || 1.0);
  const hasData = m.totNett > 0;

  setText("dashTargetManHourVal", `${fmtNum(tMh, 3)} MH/kg`);
  setText("dashTargetManHourActual", `${actLbl}: ${fmtNum(m.manHourPerKg, 4)} MH/kg (${fmtNum(m.kgPerManHour, 1)} kg/MH)`);
  setBadge("dashTargetManHourStatus", !hasData || m.manHourPerKg <= tMh, hasData ? "ON TARGET" : "NO DATA", "OVER");

  setText("dashTargetEffVal", `${fmtNum(tEff, 1)}%`);
  setText("dashTargetEffActual", `${actLbl}: ${fmtPct(m.eff)} (vs Cap 100%)`);
  setBadge("dashTargetEffStatus", !hasData || (m.eff * 100) >= tEff, hasData ? "ON TARGET" : "NO DATA", "BELOW");

  setText("dashTargetWasteVal", `${fmtNum(tWaste, 1)}%`);
  setText("dashTargetWasteActual", `${actLbl}: ${fmtPct(m.wastePct, 2)} (${fmtNum(m.totWaste, 1)} kg)`);
  setBadge("dashTargetWasteStatus", !hasData || (m.wastePct * 100) <= tWaste, hasData ? "ON TARGET" : "NO DATA", "HIGH");

  setText("dashTargetWasteSupVal", `${fmtNum(tWasteSup, 1)}%`);
  setText("dashTargetWasteSupActual", `${actLbl}: ${fmtNum(m.totWasteSupport)} pcs (${fmtPct(m.wasteSupPct, 2)})`);
  setBadge("dashTargetWasteSupStatus", !hasData || (m.wasteSupPct * 100) <= tWasteSup, hasData ? "ON TARGET" : "NO DATA", "HIGH");

  const productKeys = Object.keys(m.prodMap).sort((a, b) => m.prodMap[b].nett - m.prodMap[a].nett);
  const prodBody = document.getElementById("dashProductBody");
  if (prodBody) {
    prodBody.innerHTML = !productKeys.length
      ? `<tr><td colspan="11" class="table-empty">${isId ? "Belum ada data produksi pada periode/line ini." : "No production data for this period/line."}</td></tr>`
      : productKeys.map((name) => {
          const d = m.prodMap[name], pEff = d.cap100 > 0 ? d.nett / d.cap100 : 0;
          const pTargetFrac = d.cap100 > 0 ? d.target / d.cap100 : (tEff / 100);
          const pWaste = (d.nett + d.waste) > 0 ? d.waste / (d.nett + d.waste) : 0;
          const pMhKg = d.nett > 0 ? d.manHours / d.nett : 0;
          const effClass = pEff >= pTargetFrac ? "pill-success" : pEff >= (pTargetFrac - 0.1) ? "pill-warning" : "pill-danger";
          return `<tr><td><strong>${escapeHtml(name)}</strong></td><td class="num">${fmtNum(d.qty)}</td><td class="num">${fmtNum(d.target)}</td><td class="num"><strong>${fmtNum(d.nett)}</strong></td><td class="num">${fmtNum(d.nett / 1000, 2)}</td><td class="num">${fmtNum(d.runtime)}</td><td class="num"><span class="pill ${effClass}">${fmtPct(pEff)}</span></td><td class="num">${fmtPct(pWaste, 2)}</td><td class="num">${fmtNum(d.wasteSupport)}</td><td class="num">${fmtNum(d.kwh, 1)}</td><td class="num col-sim-highlight">${fmtNum(pMhKg, 4)}</td></tr>`;
        }).join("");
  }
  const prodFoot = document.getElementById("dashProductFoot");
  if (prodFoot) prodFoot.innerHTML = `<tr><td>TOTAL ${lineFilter === "ALL" ? "ALL LINES" : escapeHtml(lineFilter.toUpperCase())}</td><td class="num">${fmtNum(m.totQty)}</td><td class="num">${fmtNum(m.totTarget)}</td><td class="num">${fmtNum(m.totNett)}</td><td class="num">${fmtNum(m.totNett / 1000, 2)}</td><td class="num">${fmtNum(m.totRun)}</td><td class="num">${fmtPct(m.eff)}</td><td class="num">${fmtPct(m.wastePct, 2)}</td><td class="num">${fmtNum(m.totWasteSupport)}</td><td class="num">${fmtNum(m.totKwh, 1)}</td><td class="num col-sim-highlight">${fmtNum(m.manHourPerKg, 4)}</td></tr>`;

  const machBody = document.getElementById("dashMachineBody");
  if (machBody) machBody.innerHTML = Object.entries(m.lineMap).map(([ln, v]) => `<tr><td><strong>${escapeHtml(ln)}</strong></td><td class="num">${fmtNum(v.nett / 1000, 2)}</td><td class="num">${fmtNum(v.target / 1000, 2)}</td><td class="num">${fmtPct(v.cap100 > 0 ? v.nett / v.cap100 : 0)}</td><td class="num">${fmtNum(v.kwh, 0)}</td><td class="num"><strong>${fmtNum(v.nett > 0 ? v.manHours / v.nett : 0, 4)}</strong></td></tr>`).join("");

  const dtBody = document.getElementById("dashDtBody");
  if (dtBody) dtBody.innerHTML = [["Process (LT)", m.ltProc, m.allLtProc], ["Change Order (LT)", m.ltCo, m.allLtCo], ["Maintenance (DT)", m.dtMaint, m.allDtMaint], ["Order / MP / Ext (DT)", m.dtOther, m.allDtOther]].map(([lbl, mn, td]) => `<tr><td>${lbl}</td><td class="num">${fmtNum(mn)}</td><td class="num">${fmtNum(td)}</td><td class="num">${fmtPct(m.totalScheduled > 0 ? mn / m.totalScheduled : 0)}</td></tr>`).join("");

  const shiftsSorted = [...m.shiftRows].sort((a, b) => b.nett - a.nett);
  const topShift = shiftsSorted[0] || null, lowShift = shiftsSorted.length > 1 ? shiftsSorted[shiftsSorted.length - 1] : null;
  setText("evalTopShift", topShift ? topShift.label : "—");
  setText("evalTopShiftSub", topShift ? `${fmtNum(topShift.nett)} kg | Eff ${fmtPct(topShift.eff)} | MH/kg ${fmtNum(topShift.manHourPerKg, 4)}` : "No data");
  setText("evalLowShift", lowShift ? lowShift.label : (topShift ? topShift.label : "—"));
  setText("evalLowShiftSub", lowShift ? `${fmtNum(lowShift.nett)} kg | Eff ${fmtPct(lowShift.eff)} | MH/kg ${fmtNum(lowShift.manHourPerKg, 4)}` : (topShift ? (isId ? "Hanya 1 shift aktif" : "Only 1 active shift") : "No data"));

  const opsSorted = [...m.opRows].sort((a, b) => b.nett - a.nett);
  const topOp = opsSorted[0] || null, lowOp = opsSorted.length > 1 ? opsSorted[opsSorted.length - 1] : null;
  setText("evalTopOp", topOp ? topOp.name : "—");
  setText("evalTopOpSub", topOp ? `${fmtNum(topOp.nett)} kg | MH/kg ${fmtNum(topOp.manHourPerKg, 4)}` : "No data");
  setText("evalLowOp", lowOp ? lowOp.name : (topOp ? topOp.name : "—"));
  setText("evalLowOpSub", lowOp ? `${fmtNum(lowOp.nett)} kg | MH/kg ${fmtNum(lowOp.manHourPerKg, 4)}` : (topOp ? (isId ? "Hanya 1 operator aktif" : "Only 1 active operator") : "No data"));

  const topTag = isId ? "TERBANYAK" : "HIGHEST", lowTag = isId ? "TERSEDIKIT" : "LOWEST";
  const shiftEvalBody = document.getElementById("dashShiftEvalBody");
  if (shiftEvalBody) {
    shiftEvalBody.innerHTML = !shiftsSorted.length
      ? `<tr><td colspan="8" class="table-empty">${isId ? "Belum ada data shift pada periode ini." : "No shift data for this period."}</td></tr>`
      : shiftsSorted.map((s, idx) => {
          const badge = idx === 0 ? `<span class="pill pill-success">${topTag}</span>` : (shiftsSorted.length > 1 && idx === shiftsSorted.length - 1) ? `<span class="pill pill-danger">${lowTag}</span>` : `<span class="pill pill-neutral">NORMAL</span>`;
          return `<tr><td><strong>${escapeHtml(s.label)}</strong></td><td class="wrap-col">${escapeHtml(s.coord)}</td><td class="num">${fmtNum(s.logs)}</td><td class="num"><strong>${fmtNum(s.nett)}</strong></td><td class="num">${fmtPct(s.eff)}</td><td class="num">${fmtPct(s.wastePct, 2)}</td><td class="num col-sim-highlight">${fmtNum(s.manHourPerKg, 4)}</td><td>${badge}</td></tr>`;
        }).join("");
  }

  const opEvalBody = document.getElementById("dashOpEvalBody");
  if (opEvalBody) {
    opEvalBody.innerHTML = !opsSorted.length
      ? `<tr><td colspan="7" class="table-empty">${isId ? "Belum ada data operator pada periode ini." : "No operator data for this period."}</td></tr>`
      : opsSorted.map((o, idx) => {
          const badge = idx === 0 ? `<span class="pill pill-success">${topTag}</span>` : (opsSorted.length > 1 && idx === opsSorted.length - 1) ? `<span class="pill pill-danger">${lowTag}</span>` : `<span class="pill pill-neutral">NORMAL</span>`;
          return `<tr><td><strong>${escapeHtml(o.name)}</strong></td><td class="num">${fmtNum(o.shifts)}</td><td class="num"><strong>${fmtNum(o.nett)}</strong></td><td class="num">${fmtNum(o.avgPerShift)}</td><td class="num">${fmtPct(o.wastePct, 2)}</td><td class="num col-sim-highlight">${fmtNum(o.manHourPerKg, 4)}</td><td>${badge}</td></tr>`;
        }).join("");
  }
  renderDashboardCharts(m);
}

function renderDashboardCharts(m) {
  if (typeof Chart === "undefined") return;
  const productKeys = Object.keys(m.prodMap), shortLabels = productKeys.map((p) => (p.length > 22 ? p.slice(0, 20) + "…" : p));
  const targets = productKeys.map((p) => Math.round(m.prodMap[p].target)), actuals = productKeys.map((p) => Math.round(m.prodMap[p].nett));
  const effs = productKeys.map((p) => (m.prodMap[p].cap100 > 0 ? +((m.prodMap[p].nett / m.prodMap[p].cap100) * 100).toFixed(1) : 0));

  const c1 = document.getElementById("chartTargetActual");
  if (c1) { if (chartTargetActual) chartTargetActual.destroy(); chartTargetActual = new Chart(c1, { type: "bar", data: { labels: shortLabels, datasets: [{ label: `Target KPI (${fmtNum(m.targetEffPct, 0)}% — kg)`, data: targets, backgroundColor: "#e3a7b8", borderRadius: 6 }, { label: "Actual Nett (kg)", data: actuals, backgroundColor: "#7a1735", borderRadius: 6 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } }, scales: { y: { beginAtZero: true }, x: { grid: { display: false } } } } }); }
  const c2 = document.getElementById("chartEfficiency");
  if (c2) { if (chartEfficiency) chartEfficiency.destroy(); chartEfficiency = new Chart(c2, { type: "bar", data: { labels: shortLabels, datasets: [{ label: "Efficiency (% vs 100% Cap)", data: effs, backgroundColor: effs.map((v) => (v >= m.targetEffPct ? "#0d7a6f" : v >= (m.targetEffPct - 10) ? "#9e2247" : "#b45309")), borderRadius: 6 }] }, options: { indexAxis: "y", responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, max: 120 }, y: { grid: { display: false } } } } }); }
  const c3 = document.getElementById("chartShiftEval");
  if (c3) {
    const sSorted = [...m.shiftRows].sort((a, b) => a.shift - b.shift);
    const maxS = sSorted.reduce((mx, s) => Math.max(mx, s.nett), 0), minS = sSorted.reduce((mn, s) => Math.min(mn, s.nett), sSorted.length ? sSorted[0].nett : 0);
    if (chartShiftEval) chartShiftEval.destroy();
    chartShiftEval = new Chart(c3, { type: "bar", data: { labels: sSorted.map((s) => s.label), datasets: [{ label: "Actual Nett (kg)", data: sSorted.map((s) => Math.round(s.nett)), backgroundColor: sSorted.map((s) => (s.nett === maxS ? "#0d7a6f" : (sSorted.length > 1 && s.nett === minS) ? "#be123c" : "#7a1735")), borderRadius: 6 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true }, x: { grid: { display: false } } } } });
  }
  const c4 = document.getElementById("chartOpEval");
  if (c4) {
    const oSorted = [...m.opRows].sort((a, b) => b.nett - a.nett);
    if (chartOpEval) chartOpEval.destroy();
    chartOpEval = new Chart(c4, { type: "bar", data: { labels: oSorted.map((o) => o.name), datasets: [{ label: "Actual Nett (kg)", data: oSorted.map((o) => Math.round(o.nett)), backgroundColor: oSorted.map((_, i) => (i === 0 ? "#0d7a6f" : (oSorted.length > 1 && i === oSorted.length - 1) ? "#be123c" : "#9e2247")), borderRadius: 6 }] }, options: { indexAxis: "y", responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true }, y: { grid: { display: false } } } } });
  }
}

/* ============================================================================
   PRODUCTION DEPT — 2. CAPACITY TARGET & SPEC MACHINE
============================================================================ */
function computeTargetKapasitasData() {
  const lineName = document.getElementById("tkLineFilter")?.value || "Line 1";
  const prof = getLineTargetProfile(lineName);
  const lineObj = prof.lineObj;
  const cfg = state.capacityConfig || { hoursDay: 22, daysMonth: 26 };

  const maxCap = prof.maxCap;
  const speed = prof.speed;
  const targetPct = prof.targetPct;
  const targetFactor = prof.targetFactor;
  const effWidth = prof.effWidth;
  const hoursDay = Math.min(24, Math.max(1, Number(cfg.hoursDay) || 22));
  const daysMonth = Math.min(31, Math.max(1, Number(cfg.daysMonth) || 26));
  const catFilter = document.getElementById("tkCategoryFilter")?.value || "ALL";
  const layerFilter = document.getElementById("tkLayerFilter")?.value || "ALL";
  const q = (document.getElementById("tkSearch")?.value || "").trim().toLowerCase();

  const productRows = getAllCatalogCalculations()
    .filter((d) => (catFilter === "ALL" || d.category === catFilter) && (layerFilter === "ALL" || d.layerKey === layerFilter) && (!q || d.name.toLowerCase().includes(q) || d.category.toLowerCase().includes(q)))
    .map((d) => {
      const thickness = Number(d.thickness || d.calc?.form?.thickness || 12);
      const density = Number(d.calc?.density || 0.918);
      const rawCap100 = (speed * 60 * thickness * effWidth * density) / 1000000;
      const cap100 = Math.min(maxCap, rawCap100);
      const targetHr = cap100 * targetFactor;
      const targetShift = targetHr * 8;
      const targetDay = targetHr * hoursDay;
      const targetMonthTon = (targetDay * daysMonth) / 1000;
      return {
        line: lineObj.name, model: lineObj.model, status: lineObj.status, effWidth,
        id: d.id, category: d.category, name: d.name, layerKey: d.layerKey, layerLabel: d.layerLabel,
        thickness, density, speed, targetPct, cap100, targetHr, targetShift, targetDay, targetMonthTon
      };
    });

  return { lineObj, speed, targetPct, effWidth, hoursDay, daysMonth, productRows };
}

function renderTargetKapasitasPage() {
  if (!document.getElementById("page-target-kapasitas")) return;
  const d = computeTargetKapasitasData(), isId = state.lang === "id";
  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

  setText("tkKpiLineName", d.lineObj.name);
  setText("tkKpiLineMeta", `${d.lineObj.model} • ${fmtNum(d.effWidth)} mm • ${fmtNum(d.speed)} mpm`);
  setText("tkKpiTargetLabel", `${isId ? "Target KPI" : "Target KPI"} (${fmtNum(d.targetPct, 1)}%)`);
  setText("tkColTargetHr", `Target ${fmtNum(d.targetPct, 1)}% (kg/h)`);
  setText("tkUnifiedTitle", `${isId ? "Katalog Target Kapasitas" : "Capacity Target Catalog"} — ${d.lineObj.name} (${d.lineObj.model})`);

  const stBadge = document.getElementById("tkLineStatusBadge");
  if (stBadge) {
    stBadge.textContent = d.lineObj.status;
    stBadge.className = `pill ${d.lineObj.status === "ACTIVE" ? "pill-success" : "pill-info"}`;
  }

  const avgCap100 = d.productRows.length ? d.productRows.reduce((s, r) => s + r.cap100, 0) / d.productRows.length : 0;
  const avgTargetHr = d.productRows.length ? d.productRows.reduce((s, r) => s + r.targetHr, 0) / d.productRows.length : 0;
  const avgDayTon = (avgTargetHr * d.hoursDay) / 1000;

  setText("tkKpiTargetCap", `${fmtNum(avgTargetHr, 1)} kg/h`);
  setText("tkKpiMaxCapSub", `100% Cap: ${fmtNum(avgCap100, 1)} kg/h (${d.productRows.length} ${isId ? "produk" : "products"})`);
  setText("tkKpiShiftCap", `${fmtNum(avgTargetHr * 8)} kg`);
  setText("tkKpiDayCapSub", `${isId ? "Target / Hari" : "Target / Day"} (${d.hoursDay}h): ${fmtNum(avgDayTon, 2)} Ton`);
  setText("tkKpiMonthCap", `${fmtNum(avgDayTon * d.daysMonth, 2)} Ton`);
  setText("tkKpiMonthCapSub", `${d.daysMonth} ${isId ? "Hari" : "Days"} × ${d.hoursDay} ${isId ? "Jam" : "Hours"}`);

  const uBody = document.getElementById("tkUnifiedBody");
  if (uBody) {
    uBody.innerHTML = !d.productRows.length
      ? `<tr><td colspan="15" class="table-empty">${isId ? "Tidak ada produk yang cocok dengan filter." : "No products match the selected filter."}</td></tr>`
      : d.productRows.map((r) => `<tr>
          <td><strong>${escapeHtml(r.line)}</strong></td>
          <td>${escapeHtml(r.model)}</td>
          <td><span class="pill ${getCategoryPillClass(r.category)}">${escapeHtml(r.category)}</span></td>
          <td><strong>${escapeHtml(r.name)}</strong></td>
          <td><span class="pill ${r.layerKey === "3L" ? "pill-burgundy" : "pill-info"}">${escapeHtml(r.layerKey)}</span></td>
          <td class="num">${fmtNum(r.thickness)}</td>
          <td class="num">${fmtNum(r.effWidth)}</td>
          <td class="num">${fmtNum(r.density, 3)}</td>
          <td class="num">${fmtNum(r.speed)}</td>
          <td class="num">${fmtNum(r.cap100, 1)}</td>
          <td class="num"><span class="pill pill-burgundy">${fmtNum(r.targetPct, 1)}%</span></td>
          <td class="num col-sim-highlight"><strong>${fmtNum(r.targetHr, 1)}</strong></td>
          <td class="num">${fmtNum(r.targetShift)}</td>
          <td class="num">${fmtNum(r.targetDay)}</td>
          <td class="num"><strong>${fmtNum(r.targetMonthTon, 2)}</strong></td>
        </tr>`).join("");
  }
}

function renderSpecMachinePage() {
  const cardsEl = document.getElementById("specMachineCards");
  if (!cardsEl) return;
  const lineName = document.getElementById("specLineFilter")?.value || "Line 1";
  const prof = getLineTargetProfile(lineName);
  const l = prof.lineObj;
  const isId = state.lang === "id";

  const titleEl = document.getElementById("specMachineTitle");
  if (titleEl) titleEl.textContent = `${isId ? "Spesifikasi Mesin" : "Machine Specifications"} — ${l.name} (${l.model})`;
  const pillEl = document.getElementById("specLineStatusPill");
  if (pillEl) {
    pillEl.textContent = l.status;
    pillEl.className = `pill ${l.status === "ACTIVE" ? "pill-success" : "pill-info"}`;
  }

  const dieW = Number(l.dieWidth) || (Number(l.width) + 350);
  const specs = [
    [isId ? "Identitas Mesin" : "Machine Identity", isId ? "Model Mesin" : "Machine Model", l.model, `${isId ? "Status Line" : "Line Status"}: ${l.status}`],
    [isId ? "Struktur Film" : "Film Structure", isId ? "Konfigurasi Layer" : "Layer Configuration", l.layer, "Cast Co-Extrusion Stretch Film"],
    [isId ? "Dimensi Web" : "Web Dimensions", isId ? "Lebar Efektif / Die Width" : "Effective Width / Die Width", `${fmtNum(l.width)} mm / ${fmtNum(dieW)} mm`, `${Math.floor(l.width / 500)} × 500 mm Roll Slitting`],
    [isId ? "Kecepatan & Kapasitas" : "Speed & Capacity", isId ? "Max Speed / Max Kapasitas" : "Max Speed / Max Capacity", `${fmtNum(l.maxSpeed)} m/min • ${fmtNum(l.maxCap)} kg/hr`, `${isId ? "Target KPI Line" : "Line Target KPI"}: ${fmtNum(prof.speed)} m/min (${fmtNum(prof.targetPct, 1)}%)`],
    [isId ? "Unit Extruder" : "Extruder Unit", isId ? "Diameter Screw & L:D" : "Screw Diameter & L:D", l.screws || "Ø65 / Ø90 / Ø65 (30:1)", "Extruder A (Skin), B (Core), C (Cling)"],
    [isId ? "Utilitas & Daya" : "Utilities & Power", isId ? "Beban Daya & Utilitas" : "Power Load & Utilities", `${fmtNum(l.kw)} kW (${fmtNum(l.hours)} hrs/mo)`, l.utility || "PLN 1.730 kVA • Chiller 3×10 HP"]
  ];

  cardsEl.innerHTML = specs.map(([cat, title, val, note]) => `
    <div class="spec-card">
      <div class="spec-cat">${escapeHtml(cat)}</div>
      <h4>${escapeHtml(title)}</h4>
      <div class="spec-val">${escapeHtml(val)}</div>
      <div class="spec-note">${escapeHtml(note)}</div>
    </div>
  `).join("");
}

/* ============================================================================
   PRODUCTION DEPT — 3. FORMULATION SIMULATION 3L & 5L + BON PER LAYER (A/B/C)
============================================================================ */
function buildFormulasiQcRowsHtml(f, formObj) {
  const qcRows = [
    ["Optimum Stretch", f.qc.optStretch, "%", "150 %", f.qc.optStretch >= 150 ? "PASS" : "LOW", `Density: ${fmtNum(f.density, 3)} g/cm³`],
    ["Elongation at Break", f.qc.elongation, "%", "> 180 %", f.qc.elongation >= 180 ? "PASS" : "LOW", `Net Roll: ${fmtNum(f.netRoll, 2)} kg`],
    ["Force at Break (Tensile)", f.qc.tensile, "N", "> 120 N", f.qc.tensile >= 120 ? "PASS" : "LOW", `Gross Roll: ${fmtNum(formObj.grossRoll, 2)} kg`],
    ["Dart Impact", f.qc.dart, "N", "> 12 N", f.qc.dart >= 12 ? "PASS" : "LOW", `Grammage: ${fmtNum(f.gsm, 2)} g/m²`],
    ["Puncture Resistance", f.qc.puncture, "N", "> 14 N", f.qc.puncture >= 14 ? "PASS" : "LOW", `Core: ${fmtNum(formObj.coreWeight, 2)} kg`],
    ["Peel Cling", f.qc.peelCling, "N", "0.20–0.50 N", f.qc.peelCling >= 0.2 && f.qc.peelCling <= 0.5 ? "IDEAL" : "CHECK", `Eff. Film Width: ${fmtNum(formObj.dieWidth)} mm`]
  ];
  return qcRows.map(([n, v, u, ref, st, extra]) => `<tr><td><strong>${n}</strong></td><td class="num"><strong>${v}</strong></td><td>${u}</td><td>${ref}</td><td><span class="pill ${st === "PASS" || st === "IDEAL" ? "pill-success" : "pill-warning"}">${st}</span></td><td>${extra}</td></tr>`).join("");
}

function computeSimBonMaterial() {
  const layerKey = state.activeLayerKey;
  const formObj = layerKey === "3L" ? state.form3L : state.form5L;
  const f = calcFormulation(layerKey, formObj);

  const length = Number(formObj.rollLength) || 300;
  const rollMode = formObj.rollCalcMode || "length";
  const netRollByLength = (formObj.thickness * formObj.rollWidth * length * f.density) / 1000000;
  const netRoll = rollMode === "gross" ? Math.max(0.01, formObj.grossRoll - formObj.coreWeight) : Math.max(0.01, netRollByLength);

  const bonMode = state.simBonMode || "rolls";
  const inputRolls = Math.max(1, parseInt(document.getElementById("simBonOrderRolls")?.value, 10) || 1500);
  const rollsPerCarton = Math.max(1, parseInt(document.getElementById("simBonRollsPerCarton")?.value, 10) || getDefaultStdRollsForCategory(formObj.category));
  const wastePct = Math.min(25, Math.max(0, parseFloat(document.getElementById("simBonWastePct")?.value) || 2.0));
  const wasteFactor = wastePct < 99 ? 1 / (1 - wastePct / 100) : 1;

  const orderRolls = bonMode === "rolls" ? inputRolls : Math.max(1, Math.ceil((Number(formObj.batchKg) || 1000) / netRoll));
  const totalNettKg = bonMode === "rolls" ? (orderRolls * netRoll) : Math.max(1, Number(formObj.batchKg) || 1000);
  const totalResinBonKg = totalNettKg * wasteFactor;
  const totalCorePcs = orderRolls;
  const totalCartonPcs = Math.ceil(orderRolls / rollsPerCarton);

  const resinRows = f.items.map((it) => {
    const pct = it.weighted || 0;
    const nettKg = totalNettKg * pct;
    const bonKg = totalResinBonKg * pct;
    const bonKgA = totalResinBonKg * (it.fracA || 0);
    const bonKgB = totalResinBonKg * (it.fracB || 0);
    const bonKgC = totalResinBonKg * (it.fracC || 0);
    const sacks = bonKg > 0 ? Math.ceil(bonKg / 25) : 0;
    const matched = matchInventoryItemForMaterial(it.key);
    const stockKg = matched.reduce((s, x) => s + (Number(x.actualQty) || 0), 0);
    return {
      key: it.key, kind: "RESIN", name: it.name, ratioText: fmtPct(pct, 1),
      aPct: it.a || 0, bPct: it.b || 0, cPct: it.c || 0,
      bonKgA, bonKgB, bonKgC,
      nettVal: nettKg, bonVal: bonKg, unit: "kg",
      packText: sacks > 0 ? `${fmtNum(sacks)} Sak (${fmtNum(sacks * 25)} kg)` : "0 Sak",
      stockVal: stockKg, enough: bonKg <= 0 || stockKg >= bonKg
    };
  });

  const coreStock = matchInventoryItemForMaterial("core").reduce((s, x) => s + (Number(x.actualQty) || 0), 0);
  const cartonStock = matchInventoryItemForMaterial("carton").reduce((s, x) => s + (Number(x.actualQty) || 0), 0);

  const supportRows = [
    { key: "core", kind: "SUPPORT", name: `Paper Core (${fmtNum(formObj.coreWeight, 2)} kg/Roll)`, ratioText: "1 pcs / Roll", bonKgA: null, bonKgB: null, bonKgC: null, nettVal: totalCorePcs, bonVal: totalCorePcs, unit: "pcs", packText: `${fmtNum(totalCorePcs)} pcs`, stockVal: coreStock, enough: coreStock >= totalCorePcs },
    { key: "carton", kind: "SUPPORT", name: `Karton Box (Isi ${rollsPerCarton} Roll/Box)`, ratioText: `1 Box / ${rollsPerCarton} Rolls`, bonKgA: null, bonKgB: null, bonKgC: null, nettVal: totalCartonPcs, bonVal: totalCartonPcs, unit: "pcs", packText: `${fmtNum(totalCartonPcs)} Box`, stockVal: cartonStock, enough: cartonStock >= totalCartonPcs }
  ];

  const totA = resinRows.reduce((s, r) => s + r.bonKgA, 0);
  const totB = resinRows.reduce((s, r) => s + r.bonKgB, 0);
  const totC = resinRows.reduce((s, r) => s + r.bonKgC, 0);

  return {
    layerKey, formObj, f, netRoll, orderRolls, rollsPerCarton, wastePct,
    totalNettKg, totalResinBonKg, totA, totB, totC, totalCorePcs, totalCartonPcs,
    resinRows, supportRows, allRows: [...resinRows, ...supportRows]
  };
}

function renderSimBonMaterialCard() {
  const body = document.getElementById("simBonTableBody");
  const foot = document.getElementById("simBonTableFoot");
  if (!body) return;

  const isRollsMode = (state.simBonMode || "rolls") === "rolls";
  document.getElementById("btnSimBonByRolls")?.classList.toggle("active", isRollsMode);
  document.getElementById("btnSimBonByKg")?.classList.toggle("active", !isRollsMode);
  const rollsInp = document.getElementById("simBonOrderRolls");
  if (rollsInp) {
    rollsInp.readOnly = !isRollsMode;
    rollsInp.classList.toggle("locked-cell", !isRollsMode);
  }

  const bon = computeSimBonMaterial();
  if (rollsInp && !isRollsMode) rollsInp.value = String(bon.orderRolls);

  const prevEl = document.getElementById("simBonTotalNettPreview");
  if (prevEl) prevEl.value = `${fmtNum(bon.totalNettKg, 1)} kg (${fmtNum(bon.totalNettKg / 1000, 2)} Ton) | ${fmtNum(bon.orderRolls)} Rolls`;

  body.innerHTML = bon.allRows.map((row) => {
    const isResin = row.kind === "RESIN", dec = isResin ? 1 : 0, isUnused = row.bonVal <= 0, diff = row.stockVal - row.bonVal;
    let stHtml = `<span class="pill pill-neutral">Tidak Dipakai (0%)</span>`;
    if (!isUnused) {
      stHtml = row.enough
        ? `<span class="pill pill-success">CUKUP (Sisa ${fmtNum(diff, dec)} ${row.unit})</span>`
        : `<span class="pill pill-danger">KURANG ${fmtNum(Math.abs(diff), dec)} ${row.unit}</span>`;
    }
    const colA = isResin ? `<strong>${fmtNum(row.bonKgA, 1)}</strong> <span class="text-muted">(${fmtPct(row.aPct, 0)})</span>` : "—";
    const colB = isResin ? `<strong>${fmtNum(row.bonKgB, 1)}</strong> <span class="text-muted">(${fmtPct(row.bPct, 0)})</span>` : "—";
    const colC = isResin ? `<strong>${fmtNum(row.bonKgC, 1)}</strong> <span class="text-muted">(${fmtPct(row.cPct, 0)})</span>` : "—";

    return `<tr class="${!isUnused && !row.enough ? "row-low-stock" : ""}">
      <td><strong>${escapeHtml(row.name)}</strong></td>
      <td><span class="pill ${isResin ? "pill-burgundy" : "pill-info"}">${escapeHtml(row.ratioText)}</span></td>
      <td class="num">${colA}</td>
      <td class="num">${colB}</td>
      <td class="num">${colC}</td>
      <td class="num">${fmtNum(row.nettVal, dec)} ${row.unit}</td>
      <td class="num col-sim-highlight"><strong>${fmtNum(row.bonVal, dec)} ${row.unit}</strong></td>
      <td class="num">${escapeHtml(row.packText)}</td>
      <td class="num">${fmtNum(row.stockVal, dec)} ${row.unit}</td>
      <td>${stHtml}</td>
    </tr>`;
  }).join("");

  if (foot) {
    foot.innerHTML = `<tr>
      <td colspan="2">TOTAL RESIN + ADITIF (INCL. WASTE ${fmtNum(bon.wastePct, 1)}%)</td>
      <td class="num">${fmtNum(bon.totA, 1)} kg</td>
      <td class="num">${fmtNum(bon.totB, 1)} kg</td>
      <td class="num">${fmtNum(bon.totC, 1)} kg</td>
      <td class="num">${fmtNum(bon.totalNettKg, 1)} kg</td>
      <td class="num col-sim-highlight"><strong>${fmtNum(bon.totalResinBonKg, 1)} kg</strong></td>
      <td class="num">${fmtNum(Math.ceil(bon.totalResinBonKg / 25))} Sak</td>
      <td colspan="2">Core: <strong>${fmtNum(bon.totalCorePcs)} pcs</strong> | Karton: <strong>${fmtNum(bon.totalCartonPcs)} Box</strong></td>
    </tr>`;
  }
}

function buildSimBonWaText() {
  const bon = computeSimBonMaterial();
  const f = bon.formObj;
  const lines = [
    `*PERMINTAAN BON MATERIAL — PT. SURYA PACKAGING SENTOSA*`,
    `Produk : ${f.recipe} (${bon.layerKey})`,
    `Spek   : ${f.thickness} µm × ${f.rollWidth} mm × ${f.rollLength} m (Nett ${fmtNum(bon.netRoll, 2)} kg/Roll)`,
    `Order  : ${fmtNum(bon.orderRolls)} Rolls | Total Film Nett: ${fmtNum(bon.totalNettKg, 1)} kg`,
    `Waste Allowance : ${fmtNum(bon.wastePct, 1)}%`,
    `--------------------------------`,
    `*1. RESIN & ADITIF FILM (PER LAYER A / B / C):*`
  ];
  bon.resinRows.filter((r) => r.bonVal > 0).forEach((r) => {
    lines.push(`• ${r.name} (${r.ratioText}): *${fmtNum(r.bonVal, 1)} kg* (${r.packText}) | A: ${fmtNum(r.bonKgA, 1)} kg, B: ${fmtNum(r.bonKgB, 1)} kg, C: ${fmtNum(r.bonKgC, 1)} kg`);
  });
  lines.push(`*Total Bon Resin:* ${fmtNum(bon.totalResinBonKg, 1)} kg (±${fmtNum(Math.ceil(bon.totalResinBonKg / 25))} Sak)`);
  lines.push(`  → Layer A: ${fmtNum(bon.totA, 1)} kg | Layer B: ${fmtNum(bon.totB, 1)} kg | Layer C: ${fmtNum(bon.totC, 1)} kg`);
  lines.push(`--------------------------------`);
  lines.push(`*2. BAHAN PEMBANTU:*`);
  lines.push(`• Paper Core (${fmtNum(f.coreWeight, 2)} kg): *${fmtNum(bon.totalCorePcs)} pcs*`);
  lines.push(`• Karton Box (Isi ${bon.rollsPerCarton} R): *${fmtNum(bon.totalCartonPcs)} Box*`);
  return lines.join("\n");
}

function updateSimTechnicalOutputs() {
  const layerKey = state.activeLayerKey, formObj = layerKey === "3L" ? state.form3L : state.form5L;
  const lineName = document.getElementById("simLine")?.value || "Line 1", lineObj = getMachineLineObj(lineName);
  const length = Number(formObj.rollLength) || 300, rollMode = formObj.rollCalcMode || "length";
  const f = calcFormulation(layerKey, formObj), drCtx = computeDailyReportCostContext(formObj, f);
  const netRollByLength = (formObj.thickness * formObj.rollWidth * length * f.density) / 1000000;
  const netRoll = rollMode === "gross" ? f.netRoll : Math.max(0.01, netRollByLength), grossRoll = netRoll + formObj.coreWeight;

  const capKgHr = f.output, rollsPerHr = netRoll > 0 ? capKgHr / netRoll : 0, batchKg = Math.max(1, Number(formObj.batchKg) || 1000);
  const batchRolls = netRoll > 0 ? Math.ceil(batchKg / netRoll) : 0, batchHours = capKgHr > 0 ? batchKg / capKgHr : 0;
  const wasteRate = drCtx.drWastePct, resinWithWasteFactor = wasteRate < 0.99 ? 1 / (1 - wasteRate) : 1;
  const resinPerBatchKg = batchKg * resinWithWasteFactor, wastePerBatchKg = Math.max(0, resinPerBatchKg - batchKg);

  const emp = getEmpiricalKwhPerKgForMicron(formObj.thickness, drCtx.empStats);
  const kwhPerKg = emp.kwhPerKg;
  const kwhPerTon = kwhPerKg * 1000;
  const kwhPerBatch = batchKg * kwhPerKg;
  const kwhPerHr = capKgHr * kwhPerKg;
  const kwhPerRoll = netRoll * kwhPerKg;
  const hoursMo = Number(state.hpp.hoursMonth) || 572;
  const isId = state.lang === "id";

  const specEl = document.getElementById("simActiveLineSpec"); if (specEl) specEl.textContent = `${lineObj.status} — ${lineObj.model} (Max ${lineObj.maxSpeed} mpm)`;
  const stripEl = document.getElementById("simSyncedSpecStrip");
  if (stripEl) stripEl.innerHTML = `<span>Synced Spec: [${escapeHtml(formObj.category || "HG")}] ${formObj.thickness} µm × ${formObj.rollWidth} mm | Speed: ${fmtNum(f.lineSpeed, 1)} m/min | Batch: ${fmtNum(batchKg)} kg</span><strong id="simSyncedDensity">${fmtNum(f.density, 3)} g/cm³</strong>`;

  const simCards = [
    { label: isId ? "Kapasitas (Berdasarkan Speed)" : "Speed-Driven Capacity", value: `${fmtNum(capKgHr, 1)} kg/h`, sub: `Shift (8h): ${fmtNum(capKgHr * 8)} kg | Daily (22h): ${fmtNum(capKgHr * 22)} kg`, cls: "sim-featured" },
    { label: isId ? "Output / Jam (Roll)" : "Output / Hour (Rolls)", value: `${fmtNum(rollsPerHr, 1)} Rolls/h`, sub: `Daily (22h): ${fmtNum(rollsPerHr * 22)} Rolls`, cls: "sim-featured" },
    { label: isId ? "Berat Netto / Roll" : "Net Weight / Roll", value: `${fmtNum(netRoll, 2)} kg`, sub: rollMode === "gross" ? `Gross (${fmtNum(formObj.grossRoll, 2)} kg) − Core (${fmtNum(formObj.coreWeight, 2)} kg)` : `${fmtNum(length)} m × ${formObj.rollWidth} mm × ${formObj.thickness} µm`, cls: "" },
    { label: isId ? "Berat Gross (+Core)" : "Gross Weight (+Core)", value: `${fmtNum(grossRoll, 2)} kg`, sub: `Core: ${fmtNum(formObj.coreWeight, 2)} kg`, cls: "" },
    { label: isId ? "Estimasi Durasi Batch" : "Est. Batch Duration", value: `${fmtNum(batchHours, 1)} ${isId ? "Jam" : "Hrs"}`, sub: `≈ ${fmtNum(batchHours / 8, 2)} Shift (8h) | ~${fmtNum(batchRolls)} Rolls`, cls: "" },
    { label: isId ? "Kebutuhan Resin (Incl. Waste Real)" : "Resin Requirement (Incl. Waste Real)", value: `${fmtNum(resinPerBatchKg, 1)} kg`, sub: `DR Waste Real: ${fmtPct(wasteRate, 2)} (~${fmtNum(wastePerBatchKg, 1)} kg/batch)`, cls: "" },
    { label: `Empiris Energi (${formObj.thickness} µm)`, value: `${fmtNum(kwhPerKg, 3)} kWh/kg`, sub: `${emp.source} | Est. Batch: ${fmtNum(kwhPerBatch, 0)} kWh`, cls: "" },
    { label: isId ? "Intensitas Energi Empiris" : "Empirical Energy Intensity", value: `${fmtNum(kwhPerTon, 1)} kWh/Ton`, sub: `Grammage: ${fmtNum(f.gsm, 2)} g/m² | Density: ${fmtNum(f.density, 3)} g/cm³`, cls: "" }
  ];
  const gridEl = document.getElementById("simResultGrid");
  if (gridEl) gridEl.innerHTML = simCards.map((c) => `<div class="mini-metric ${c.cls}"><span>${c.label}</span><strong>${c.value}</strong>${c.sub ? `<small>${c.sub}</small>` : ""}</div>`).join("");

  const tElong = parseFloat(document.getElementById("qcTargetElong")?.value) || 0, tTens = parseFloat(document.getElementById("qcTargetTensile")?.value) || 0;
  const tDart = parseFloat(document.getElementById("qcTargetDart")?.value) || 0, tPunc = parseFloat(document.getElementById("qcTargetPuncture")?.value) || 0, tCling = parseFloat(document.getElementById("qcTargetCling")?.value) || 0;
  const rec = getAllCatalogCalculations().filter((d) => d.layerKey === layerKey && d.calc.qc.elongation >= tElong && d.calc.qc.tensile >= tTens && d.calc.qc.dart >= tDart && d.calc.qc.puncture >= tPunc && d.calc.qc.peelCling >= tCling).sort((a, b) => a.calc.wMap.mlldpe - b.calc.wMap.mlldpe || a.calc.density - b.calc.density)[0] || null;
  const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setT("qcRecName", rec ? `[${rec.category}] ${rec.name}` : "Custom mLLDPE Required (Above catalog)");
  setT("qcRecDensity", rec ? `${fmtNum(rec.calc.density, 3)} g/cm³` : "—");
  setT("qcRecStretch", rec ? `${rec.calc.qc.optStretch}% / ${rec.calc.qc.elongation}%` : "—");

  setT("simTechProjTitle", `F. ${isId ? "Proyeksi Output Teknis, Resin & Energi Empiris" : "Technical Output, Resin & Empirical Energy Projection"} — ${lineName} (${layerKey}, ${formObj.thickness} µm)`);
  const projBody = document.getElementById("simTechProjBody");
  if (projBody) {
    const resinHr = capKgHr * resinWithWasteFactor, wasteHr = Math.max(0, resinHr - capKgHr);
    projBody.innerHTML = [
      ["Film Output Nett (kg)", fmtNum(netRoll, 2), fmtNum(batchKg, 1), fmtNum(capKgHr, 1), fmtNum(capKgHr * 8, 0), fmtNum(capKgHr * 22, 0), fmtNum(capKgHr * hoursMo, 0)],
      ["Output Qty (Rolls)", "1", fmtNum(batchRolls), fmtNum(rollsPerHr, 1), fmtNum(rollsPerHr * 8, 0), fmtNum(rollsPerHr * 22, 0), fmtNum(rollsPerHr * hoursMo, 0)],
      ["Resin Requirement (kg, incl. waste)", fmtNum(netRoll * resinWithWasteFactor, 2), fmtNum(resinPerBatchKg, 1), fmtNum(resinHr, 1), fmtNum(resinHr * 8, 0), fmtNum(resinHr * 22, 0), fmtNum(resinHr * hoursMo, 0)],
      ["Est. Waste Real Resin (kg)", fmtNum(netRoll * (resinWithWasteFactor - 1), 2), fmtNum(wastePerBatchKg, 1), fmtNum(wasteHr, 1), fmtNum(wasteHr * 8, 1), fmtNum(wasteHr * 22, 0), fmtNum(wasteHr * hoursMo, 0)],
      ["Core / Paper Tube (pcs)", "1", fmtNum(batchRolls), fmtNum(rollsPerHr, 1), fmtNum(rollsPerHr * 8, 0), fmtNum(rollsPerHr * 22, 0), fmtNum(rollsPerHr * hoursMo, 0)],
      ["Est. Empirical Energy (kWh)", fmtNum(kwhPerRoll, 2), fmtNum(kwhPerBatch, 1), fmtNum(kwhPerHr, 1), fmtNum(kwhPerHr * 8, 0), fmtNum(kwhPerHr * 22, 0), fmtNum(kwhPerHr * hoursMo, 0)],
      ["Production Time (Hours)", fmtNum(rollsPerHr > 0 ? 1 / rollsPerHr : 0, 3), fmtNum(batchHours, 1), "1,0", "8,0", "22,0", fmtNum(hoursMo, 0)]
    ].map((r) => `<tr><td><strong>${r[0]}</strong></td><td class="num">${r[1]}</td><td class="num"><strong>${r[2]}</strong></td><td class="num">${r[3]}</td><td class="num">${r[4]}</td><td class="num">${r[5]}</td><td class="num col-sim-highlight"><strong>${r[6]}</strong></td></tr>`).join("");
  }

  renderSimBonMaterialCard();
}

function updateFormSimLiveNumbers(layerKey) {
  const formObj = layerKey === "3L" ? state.form3L : state.form5L, f = calcFormulation(layerKey, formObj);
  formObj.output = Number(f.output.toFixed(1));
  const machPill = document.getElementById(`formMachinePill_${layerKey}`);
  if (machPill) { machPill.className = `pill ${f.machineReady ? "pill-success" : "pill-danger"}`; machPill.textContent = f.machineReady ? "Machine Status: READY" : (!f.speedSafe ? "SPEED > 150 MPM LIMIT" : "CHECK LOAD / SHARE"); }
  const outInput = document.getElementById(`formCalcOutInput_${layerKey}`); if (outInput) outInput.value = f.output.toFixed(1);
  f.layers.forEach((l, idx) => {
    const tEl = document.getElementById(`formLayerThick_${layerKey}_${idx}`), oEl = document.getElementById(`formLayerOut_${layerKey}_${idx}`), sEl = document.getElementById(`formLayerLoad_${layerKey}_${idx}`);
    if (tEl) tEl.textContent = fmtNum(l.thick, 2); if (oEl) oEl.textContent = fmtNum(l.out, 1); if (sEl) sEl.innerHTML = `<span class="pill ${l.status === "SAFE" ? "pill-success" : "pill-danger"}">${l.status}</span>`;
  });
  const setTxt = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  const speedEl = document.getElementById(`formLineSpeed_${layerKey}`);
  if (speedEl) speedEl.innerHTML = `${fmtNum(f.lineSpeed, 1)} m/min<div style="font-size:10.5px;margin-top:3px;color:${f.speedSafe ? "var(--success)" : "var(--danger)"}">${f.speedSafe ? "≤ 150 mpm OK" : "OVER 150 MPM"}</div>`;
  setTxt(`formShareTot_${layerKey}`, fmtPct(f.shareTotal)); setTxt(`formThickTot_${layerKey}`, `${fmtNum(formObj.thickness, 1)} µm`);
  setTxt(`formOutTot_${layerKey}`, fmtNum(f.output, 1)); setTxt(`formReadyTot_${layerKey}`, f.machineReady ? "READY" : (!f.speedSafe ? "OVER SPEED" : "CHECK LOAD"));
  const compPill = document.getElementById(`formCompPill_${layerKey}`);
  if (compPill) { compPill.className = `pill ${f.validComp ? "pill-success" : "pill-danger"}`; compPill.textContent = f.validComp ? "VALID COMPOSITION (100%)" : "CHECK ≠ 100%"; }
  f.items.forEach((it) => {
    const aKgEl = document.getElementById(`formMatKgA_${layerKey}_${it.key}`);
    const bKgEl = document.getElementById(`formMatKgB_${layerKey}_${it.key}`);
    const cKgEl = document.getElementById(`formMatKgC_${layerKey}_${it.key}`);
    const wEl = document.getElementById(`formMatWeighted_${layerKey}_${it.key}`);
    const bEl = document.getElementById(`formMatBatch_${layerKey}_${it.key}`);
    const hEl = document.getElementById(`formMatHr_${layerKey}_${it.key}`);
    if (aKgEl) aKgEl.textContent = `${fmtNum(it.batchKgA, 1)} kg`;
    if (bKgEl) bKgEl.textContent = `${fmtNum(it.batchKgB, 1)} kg`;
    if (cKgEl) cKgEl.textContent = `${fmtNum(it.batchKgC, 1)} kg`;
    if (wEl) wEl.innerHTML = `<strong>${fmtPct(it.weighted)}</strong>`;
    if (bEl) bEl.textContent = fmtNum(it.batchKg, 1);
    if (hEl) hEl.textContent = fmtNum(it.weighted * f.output, 1);
  });
  setTxt(`formSumA_${layerKey}`, `${fmtPct(f.sumA)} (${fmtNum(f.items.reduce((s, i) => s + i.batchKgA, 0), 1)} kg)`);
  setTxt(`formSumB_${layerKey}`, `${fmtPct(f.sumB)} (${fmtNum(f.items.reduce((s, i) => s + i.batchKgB, 0), 1)} kg)`);
  setTxt(`formSumC_${layerKey}`, `${fmtPct(f.sumC)} (${fmtNum(f.items.reduce((s, i) => s + i.batchKgC, 0), 1)} kg)`);
  setTxt(`formSumW_${layerKey}`, fmtPct(f.items.reduce((s, i) => s + i.weighted, 0)));
  setTxt(`formSumBatch_${layerKey}`, fmtNum(formObj.batchKg, 1));
  setTxt(`formSumHr_${layerKey}`, fmtNum(f.output, 1));
  setTxt(`formDensityPill_${layerKey}`, `Density: ${fmtNum(f.density, 3)} g/cm³`);
  const qcBody = document.getElementById(`formQcBody_${layerKey}`); if (qcBody) qcBody.innerHTML = buildFormulasiQcRowsHtml(f, formObj);

  updateSimTechnicalOutputs(); renderDashboard(); renderTargetKapasitasPage(); renderMarketingCalcPage(); renderCostReportPage(); renderExecCostReportPage(); renderDatabaseQc();
}

function renderFormulationSimulationPage() {
  const layerKey = state.activeLayerKey, is3L = layerKey === "3L", formObj = is3L ? state.form3L : state.form5L;
  const container = document.getElementById("formSimBuilderContainer"); if (!container) return;

  document.getElementById("simLayerToggle3L")?.classList.toggle("active", is3L);
  document.getElementById("simLayerToggle5L")?.classList.toggle("active", !is3L);
  const simLayerSel = document.getElementById("simLayer"); if (simLayerSel) simLayerSel.value = is3L ? "3 Layer (ABC)" : "5 Layer (CABAC)";

  const activeEl = document.activeElement;
  const activeKey = activeEl?.dataset?.mat || activeEl?.dataset?.share || activeEl?.dataset?.prop || (activeEl?.id === `newProdName_${layerKey}` ? "draft" : null);
  const activeLayerAttr = activeEl?.dataset?.f;

  ensureValidActiveRecipes();
  const categories = state.productCategories || DEFAULT_PRODUCT_CATEGORIES, activeCat = formObj.category || "HG";
  const recipeOptions = getRecipesForLayer(layerKey, activeCat);
  if (recipeOptions.length && !recipeOptions.includes(formObj.recipe)) formObj.recipe = recipeOptions[0];

  const f = calcFormulation(layerKey, formObj); formObj.output = Number(f.output.toFixed(1));
  const isEditing = !!state.modifyUnlocked[layerKey], activeMatrix = getCompositionMatrix(layerKey, formObj, formObj.recipe);
  const layerNames = is3L
    ? ["Extruder A — Layer A (Cling / Outer)", "Extruder B — Layer B (Core Main)", "Extruder C — Layer C (Skin / Release)"]
    : ["Extruder A — Layer A (Cling Sub-Skin 2x)", "Extruder B — Layer B (Core Main)", "Extruder C — Layer C (Outer Skin 2x)"];

  const sumA = RESIN_LIST.reduce((s, r) => s + (activeMatrix[r.key]?.[0] || 0), 0);
  const sumB = RESIN_LIST.reduce((s, r) => s + (activeMatrix[r.key]?.[1] || 0), 0);
  const sumC = RESIN_LIST.reduce((s, r) => s + (activeMatrix[r.key]?.[2] || 0), 0);
  const compOk = Math.abs(sumA - 1) < 0.001 && Math.abs(sumB - 1) < 0.001 && Math.abs(sumC - 1) < 0.001;
  const rollLengthVal = Number(formObj.rollLength) || 300, rollCalcModeVal = formObj.rollCalcMode || "length";

  const rollBasisBubbleHtml = rollCalcModeVal === "gross"
    ? `<div class="roll-basis-bubble span-2"><div class="roll-basis-bubble-title">Gross Weight Basis Input</div><div class="roll-basis-inputs"><div class="field"><label>Gross Target (kg)</label><input type="number" data-f="${layerKey}" data-prop="grossRoll" value="${formObj.grossRoll}" min="0.1" step="0.05" /></div><div class="field"><label>Core Weight (kg)</label><input type="number" data-f="${layerKey}" data-prop="coreWeight" value="${formObj.coreWeight}" min="0" step="0.01" /></div></div></div>`
    : `<div class="roll-basis-bubble span-2"><div class="roll-basis-bubble-title">Roll Length Basis Input</div><div class="roll-basis-inputs"><div class="field"><label>Roll Length (m)</label><input type="number" data-f="${layerKey}" data-prop="rollLength" value="${rollLengthVal}" min="50" max="5000" step="10" /></div><div class="field"><label>Core Weight (kg)</label><input type="number" data-f="${layerKey}" data-prop="coreWeight" value="${formObj.coreWeight}" min="0" step="0.05" /></div></div></div>`;

  const sumKgA = f.items.reduce((s, i) => s + i.batchKgA, 0);
  const sumKgB = f.items.reduce((s, i) => s + i.batchKgB, 0);
  const sumKgC = f.items.reduce((s, i) => s + i.batchKgC, 0);

  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:16px;">
      <div class="card">
        <div class="card-header">
          <div>
            <h3>A. ${is3L ? "ABC (3-Layer)" : "CABAC (5-Layer)"} Structure, Product Category (HG / MG / EC) &amp; Roll Setup</h3>
            <p class="muted">Pilih Kategori Produk (Hand / Machine / Economy) lalu pilih Tipe Formula (C4 + mLLDPE + Cling + Filler — Tanpa C6). Simpan produk baru otomatis membuat barcode SUR-...-${layerKey} (1–6 Roll).</p>
          </div>
          <span class="pill ${f.machineReady ? "pill-success" : "pill-danger"}" id="formMachinePill_${layerKey}">${f.machineReady ? "Machine Status: READY" : (!f.speedSafe ? "SPEED > 150 MPM LIMIT" : "CHECK LOAD / SHARE")}</span>
        </div>

        <div class="create-product-bar">
          <input type="text" id="newProdName_${layerKey}" value="${escapeHtml(state.newProductDraft[layerKey] || "")}" placeholder="New product name in [${escapeHtml(activeCat)}]..." style="flex:1;min-width:220px;" />
          <button type="button" class="btn-primary" id="btnCreateSave_${layerKey}">+ Create &amp; Save to Catalog</button>
          <button type="button" class="btn-ghost" id="btnSaveCurrent_${layerKey}">Save Active Product</button>
        </div>

        <div class="form-grid cols-4 mb-16">
          <div class="field">
            <label>${t("lbl_category", "Product Category")}</label>
            <div class="field-with-action">
              <select data-f="${layerKey}" data-prop="category">${categories.map((c) => `<option value="${escapeHtml(c.code)}" ${c.code === activeCat ? "selected" : ""}>${escapeHtml(c.label)}</option>`).join("")}</select>
              <button type="button" class="btn-burgundy-ghost btn-sm" id="btnOpenCatModal_${layerKey}" title="Add / Manage Categories">+</button>
            </div>
          </div>
          <div class="field span-2">
            <label>${t("th_prod_formula", "Product / Blend Type")} (${escapeHtml(getCategoryMeta(activeCat).label)} — ${is3L ? "3L ABC" : "5L CABAC"})</label>
            <select data-f="${layerKey}" data-prop="recipe">${recipeOptions.length ? recipeOptions.map((r) => `<option value="${escapeHtml(r)}" ${r === formObj.recipe ? "selected" : ""}>${escapeHtml(r)}</option>`).join("") : `<option value="">-- No formula --</option>`}</select>
          </div>
          <div class="field"><label>Line Speed (m/min — Max 150)</label><input type="number" class="input-speed-highlight" data-f="${layerKey}" data-prop="lineSpeed" value="${formObj.lineSpeed}" min="10" max="150" step="1" /></div>

          <div class="field"><label>Film Thickness (µm)</label><input type="number" data-f="${layerKey}" data-prop="thickness" value="${formObj.thickness}" min="8" max="50" step="1" /></div>
          <div class="field"><label>Calculated Capacity (kg/hr)</label><input type="number" id="formCalcOutInput_${layerKey}" class="locked-cell" value="${f.output.toFixed(1)}" readonly /></div>
          <div class="field"><label>Effective Film Width (mm)</label><input type="number" data-f="${layerKey}" data-prop="dieWidth" value="${formObj.dieWidth}" step="50" /></div>
          <div class="field"><label>Roll Width (mm)</label><input type="number" data-f="${layerKey}" data-prop="rollWidth" value="${formObj.rollWidth}" step="10" /></div>

          <div class="field"><label>Total Batch / Order (kg)</label><input type="number" data-f="${layerKey}" data-prop="batchKg" value="${formObj.batchKg}" min="1" step="50" /></div>
          <div class="field"><label>Roll Weight Basis</label><select data-f="${layerKey}" data-prop="rollCalcMode"><option value="length" ${rollCalcModeVal === "length" ? "selected" : ""}>Roll Length (L × W × µm)</option><option value="gross" ${rollCalcModeVal === "gross" ? "selected" : ""}>Gross (Gross − Core)</option></select></div>
          ${rollBasisBubbleHtml}
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Extruder &amp; Layer Position</th><th class="num">Ø Screw</th><th class="num">Layer Share (%)</th><th class="num">Thickness <span style="text-transform:none;">(µm)</span></th><th class="num">Calc Output (kg/h)</th><th class="num">Max Safe</th><th>Load</th><th class="num">Line Speed (Max 150)</th></tr></thead>
            <tbody>
              ${f.layers.map((l, idx) => `<tr><td><strong>${layerNames[idx]}</strong></td><td class="num">${l.screw}</td><td class="num"><input type="number" class="input-table" data-f="${layerKey}" data-share="${idx}" value="${(l.share * 100).toFixed(1)}" step="0.5" /></td><td class="num" id="formLayerThick_${layerKey}_${idx}">${fmtNum(l.thick, 2)}</td><td class="num" id="formLayerOut_${layerKey}_${idx}"><strong>${fmtNum(l.out, 1)}</strong></td><td class="num">${fmtNum(l.maxSafe)}</td><td id="formLayerLoad_${layerKey}_${idx}"><span class="pill ${l.status === "SAFE" ? "pill-success" : "pill-danger"}">${l.status}</span></td>${idx === 0 ? `<td class="num" id="formLineSpeed_${layerKey}" rowspan="3" style="vertical-align:middle;background:var(--burgundy-50);font-weight:800;color:var(--burgundy-900);">${fmtNum(f.lineSpeed, 1)} m/min<div style="font-size:10.5px;margin-top:3px;color:${f.speedSafe ? "var(--success)" : "var(--danger)"}">${f.speedSafe ? "≤ 150 mpm OK" : "OVER 150 MPM"}</div></td>` : ""}</tr>`).join("")}
            </tbody>
            <tfoot><tr><td>TOTAL ${is3L ? "ABC" : "CABAC"}</td><td class="num">—</td><td class="num" id="formShareTot_${layerKey}">${fmtPct(f.shareTotal)}</td><td class="num" id="formThickTot_${layerKey}">${fmtNum(formObj.thickness, 1)} µm</td><td class="num" id="formOutTot_${layerKey}">${fmtNum(f.output, 1)}</td><td class="num">350</td><td colspan="2" id="formReadyTot_${layerKey}">${f.machineReady ? "READY" : (!f.speedSafe ? "OVER SPEED" : "CHECK LOAD")}</td></tr></tfoot>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3>B. Resin &amp; Additive Composition per Layer (A, B, C — % &amp; kg/Batch) — [${escapeHtml(activeCat)}] ${escapeHtml(formObj.recipe)}</h3>
            <p class="muted">${isEditing ? "Modify mode ACTIVE: edit Layer A/B/C %, then click Save to Catalog." : "Menampilkan % komposisi sekaligus berat kg per Layer A, B, C untuk batch " + fmtNum(formObj.batchKg) + " kg."}</p>
          </div>
          <div class="toolbar-actions">
            <span class="pill ${compOk ? "pill-success" : "pill-danger"}" id="formCompPill_${layerKey}">${compOk ? "VALID COMPOSITION (100%)" : "CHECK ≠ 100%"}</span>
            ${!isEditing ? `<button type="button" class="btn-ghost" id="btnModif_${layerKey}">Modify</button>` : `<button type="button" class="btn-primary" id="btnSaveModif_${layerKey}">Save to Catalog</button><button type="button" class="btn-ghost" id="btnCancelModif_${layerKey}">Cancel</button>`}
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Resin / Additive Type (No C6)</th><th class="num">Layer A (% | kg)</th><th class="num">Layer B (% | kg)</th><th class="num">Layer C (% | kg)</th><th class="num">Weighted %</th><th class="num col-sim-highlight">Total Batch (kg)</th><th class="num">Rate (kg/h)</th></tr></thead>
            <tbody>
              ${f.items.map((it) => `<tr>
                <td><strong>${escapeHtml(it.name)}</strong></td>
                <td class="num"><input type="number" class="input-table sm ${isEditing ? "" : "locked-cell"}" ${isEditing ? "" : "disabled"} data-f="${layerKey}" data-mat="${it.key}:0" value="${(it.a * 100).toFixed(1)}" step="0.5" /> <span class="text-muted" id="formMatKgA_${layerKey}_${it.key}">${fmtNum(it.batchKgA, 1)} kg</span></td>
                <td class="num"><input type="number" class="input-table sm ${isEditing ? "" : "locked-cell"}" ${isEditing ? "" : "disabled"} data-f="${layerKey}" data-mat="${it.key}:1" value="${(it.b * 100).toFixed(1)}" step="0.5" /> <span class="text-muted" id="formMatKgB_${layerKey}_${it.key}">${fmtNum(it.batchKgB, 1)} kg</span></td>
                <td class="num"><input type="number" class="input-table sm ${isEditing ? "" : "locked-cell"}" ${isEditing ? "" : "disabled"} data-f="${layerKey}" data-mat="${it.key}:2" value="${(it.c * 100).toFixed(1)}" step="0.5" /> <span class="text-muted" id="formMatKgC_${layerKey}_${it.key}">${fmtNum(it.batchKgC, 1)} kg</span></td>
                <td class="num" id="formMatWeighted_${layerKey}_${it.key}"><strong>${fmtPct(it.weighted)}</strong></td>
                <td class="num col-sim-highlight" id="formMatBatch_${layerKey}_${it.key}"><strong>${fmtNum(it.batchKg, 1)}</strong></td>
                <td class="num" id="formMatHr_${layerKey}_${it.key}">${fmtNum(it.weighted * f.output, 1)}</td>
              </tr>`).join("")}
            </tbody>
            <tfoot><tr><td>TOTAL COMPOSITION</td><td class="num" id="formSumA_${layerKey}">${fmtPct(sumA)} (${fmtNum(sumKgA, 1)} kg)</td><td class="num" id="formSumB_${layerKey}">${fmtPct(sumB)} (${fmtNum(sumKgB, 1)} kg)</td><td class="num" id="formSumC_${layerKey}">${fmtPct(sumC)} (${fmtNum(sumKgC, 1)} kg)</td><td class="num" id="formSumW_${layerKey}">${fmtPct(f.items.reduce((s, i) => s + i.weighted, 0))}</td><td class="num col-sim-highlight" id="formSumBatch_${layerKey}">${fmtNum(formObj.batchKg, 1)}</td><td class="num" id="formSumHr_${layerKey}">${fmtNum(f.output, 1)}</td></tr></tfoot>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><div><h3>C. QC Prediction, Classification &amp; Blend Density</h3></div><span class="pill pill-burgundy" id="formDensityPill_${layerKey}">Density: ${fmtNum(f.density, 3)} g/cm³</span></div>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>QC Test Parameter</th><th class="num">Estimate</th><th>Unit</th><th>CoA Reference</th><th>Status</th><th>Roll Info</th></tr></thead><tbody id="formQcBody_${layerKey}">${buildFormulasiQcRowsHtml(f, formObj)}</tbody></table></div>
      </div>
    </div>
  `;

  if (activeLayerAttr === layerKey && activeKey) {
    const restore = activeKey === "draft" ? document.getElementById(`newProdName_${layerKey}`) : container.querySelector(`[data-mat="${activeKey}"], [data-share="${activeKey}"], [data-prop="${activeKey}"]`);
    if (restore && !restore.disabled) restore.focus();
  }

  document.getElementById(`btnOpenCatModal_${layerKey}`)?.addEventListener("click", openCategoryModal);
  const draftInput = document.getElementById(`newProdName_${layerKey}`);
  if (draftInput) draftInput.addEventListener("input", (e) => { state.newProductDraft[layerKey] = e.target.value; });
  document.getElementById(`btnCreateSave_${layerKey}`)?.addEventListener("click", async () => {
    const val = (state.newProductDraft[layerKey] || "").trim();
    if (!val) { showToast("warning", state.lang === "id" ? "Nama Produk Kosong" : "Empty Product Name", state.lang === "id" ? "Masukkan nama produk baru." : "Please enter a new product name."); return; }
    state.newProductDraft[layerKey] = "";
    await saveCurrentFormToCatalog(layerKey, val, "New Product", activeCat);
  });
  document.getElementById(`btnSaveCurrent_${layerKey}`)?.addEventListener("click", async () => saveCurrentFormToCatalog(layerKey, formObj.recipe, "Saved", activeCat));
  document.getElementById(`btnModif_${layerKey}`)?.addEventListener("click", () => { formObj.custom = cloneMatrix(activeMatrix); state.modifyUnlocked[layerKey] = true; renderFormulationSimulationPage(); });
  document.getElementById(`btnSaveModif_${layerKey}`)?.addEventListener("click", async () => saveCurrentFormToCatalog(layerKey, formObj.recipe, "Modified", activeCat));
  document.getElementById(`btnCancelModif_${layerKey}`)?.addEventListener("click", () => { state.modifyUnlocked[layerKey] = false; formObj.custom = cloneMatrix(getCompositionMatrix(layerKey, formObj, formObj.recipe)); refreshAllCalculatedViews(); });

  container.querySelectorAll("[data-prop]").forEach((el) => {
    const prop = el.dataset.prop;
    if (prop === "category") {
      el.addEventListener("change", () => {
        formObj.category = el.value; state.modifyUnlocked[layerKey] = false;
        const ctnInp = document.getElementById("simBonRollsPerCarton");
        if (ctnInp) ctnInp.value = String(getDefaultStdRollsForCategory(formObj.category));
        const catRecipes = getRecipesForLayer(layerKey, formObj.category);
        if (catRecipes.length) {
          formObj.recipe = catRecipes[0];
          const saved = getCatalogItem(layerKey, formObj.recipe);
          if (saved) { if (Array.isArray(saved.shares) && saved.shares.length === 3) formObj.shares = [...saved.shares]; if (saved.thickness) formObj.thickness = Number(saved.thickness) || formObj.thickness; if (saved.lineSpeed) formObj.lineSpeed = Math.min(MAX_LINE_SPEED_MPM, Number(saved.lineSpeed) || 150); formObj.custom = cloneMatrix(saved.matrix); }
        }
        refreshAllCalculatedViews(); scheduleSaveConfigToFirebase(`Product Category ${formObj.category}`, false, "public");
      });
    } else if (prop === "recipe") {
      el.addEventListener("change", () => {
        formObj.recipe = el.value; state.modifyUnlocked[layerKey] = false;
        const saved = getCatalogItem(layerKey, formObj.recipe);
        if (saved) { if (Array.isArray(saved.shares) && saved.shares.length === 3) formObj.shares = [...saved.shares]; if (saved.thickness) formObj.thickness = Number(saved.thickness) || formObj.thickness; if (saved.lineSpeed) formObj.lineSpeed = Math.min(MAX_LINE_SPEED_MPM, Number(saved.lineSpeed) || 150); }
        formObj.custom = cloneMatrix(getCompositionMatrix(layerKey, formObj, formObj.recipe));
        refreshAllCalculatedViews(); scheduleSaveConfigToFirebase(`Active Product ${layerKey}`, false, "public");
      });
    } else if (prop === "rollCalcMode") {
      el.addEventListener("change", () => { formObj.rollCalcMode = el.value; renderFormulationSimulationPage(); updateFormSimLiveNumbers(layerKey); scheduleSaveConfigToFirebase(`Roll Basis ${layerKey}`, false, "public"); });
    } else {
      const applyVal = (enforceCap) => { let v = parseFloat(el.value) || 0; if (prop === "lineSpeed" && enforceCap && v > MAX_LINE_SPEED_MPM) { v = MAX_LINE_SPEED_MPM; el.value = MAX_LINE_SPEED_MPM; } if (prop === "batchKg" && enforceCap && v < 1) { v = 1; el.value = 1; } formObj[prop] = v; updateFormSimLiveNumbers(layerKey); };
      el.addEventListener("input", () => applyVal(false));
      el.addEventListener("change", () => { applyVal(true); scheduleSaveConfigToFirebase(`Formulation ${layerKey}`, false, "public"); });
    }
  });
  container.querySelectorAll("[data-share]").forEach((el) => {
    const idx = parseInt(el.dataset.share, 10);
    el.addEventListener("input", () => { formObj.shares[idx] = (parseFloat(el.value) || 0) / 100; updateFormSimLiveNumbers(layerKey); });
    el.addEventListener("change", () => { formObj.shares[idx] = (parseFloat(el.value) || 0) / 100; updateFormSimLiveNumbers(layerKey); scheduleSaveConfigToFirebase(`Layer Share ${layerKey}`, false, "public"); });
  });
  container.querySelectorAll("[data-mat]").forEach((el) => {
    const [key, idx] = el.dataset.mat.split(":"), colIdx = parseInt(idx, 10);
    const syncMat = () => { formObj.custom[key][colIdx] = (parseFloat(el.value) || 0) / 100; updateFormSimLiveNumbers(layerKey); };
    el.addEventListener("input", syncMat); el.addEventListener("change", syncMat);
  });
  updateSimTechnicalOutputs();
}

function openCategoryModal() { renderCategoryList(); document.getElementById("categoryModal")?.classList.add("open"); }
function closeCategoryModal() { document.getElementById("categoryModal")?.classList.remove("open"); }
function renderCategoryList() {
  const body = document.getElementById("categoryListBody"); if (!body) return;
  body.innerHTML = (state.productCategories || DEFAULT_PRODUCT_CATEGORIES).map((c) => `<tr><td><span class="pill ${getCategoryPillClass(c.code)}">${escapeHtml(c.code)}</span></td><td><strong>${escapeHtml(c.label)}</strong></td><td>${c.isDefault ? `<span class="text-muted">Default</span>` : `<button type="button" class="btn-danger-ghost btn-sm" data-del-cat="${escapeHtml(c.code)}">Del</button>`}</td></tr>`).join("");
  body.querySelectorAll("[data-del-cat]").forEach((btn) => btn.addEventListener("click", () => {
    state.productCategories = state.productCategories.filter((c) => c.code !== btn.dataset.delCat);
    renderCategoryList(); refreshAllCalculatedViews(); scheduleSaveConfigToFirebase(`Delete Category ${btn.dataset.delCat}`, false, "public");
  }));
}

/* ============================================================================
   MARKETING DEPT — 1. JO MARKETING & 2. MARKETING CALCULATOR (CLEAN)
============================================================================ */
function computeMktJoLiveTracking(mjo) {
  const norm = normalizeMktJobOrder(mjo);
  const isId = state.lang === "id";
  const ppicJo = state.ppicJobOrders.find((j) => j.spk === norm.spk) || null;
  const ppicInfo = ppicJo ? computeJobOrderStatus(ppicJo) : null;
  const shippedRolls = getShippedRollsForSpk(norm.spk);
  const accProdRolls = ppicInfo ? ppicInfo.ppicAccRolls : 0;
  const totalReadyForOrder = norm.readyFgRolls + accProdRolls;

  if (norm.isCanceled || ppicJo?.isCanceled) {
    return {
      ...norm, isCanceled: true, ppicJo, ppicInfo, shippedRolls,
      statusToPpic: "CANCELED PO", statusPpicCls: "pill-neutral",
      estShipText: isId ? "Dibatalkan" : "Canceled", estShipCls: "text-muted",
      statusBarang: "CANCELED PO", statusBarangCls: "pill-danger",
      isCompleted: false, isReadyKirim: false
    };
  }

  let statusToPpic = "FULL — SENT TO PPIC", statusPpicCls = "pill-info";
  if (norm.needProdRolls === 0) { statusToPpic = "READY STOCK"; statusPpicCls = "pill-success"; }
  else if (norm.readyFgRolls > 0) { statusToPpic = "PARTIAL — SENT TO PPIC"; statusPpicCls = "pill-warning"; }

  let estShipText = isId ? "Belum ditentukan PPIC" : "Not set by PPIC";
  let estShipCls = "text-muted";
  if (norm.needProdRolls === 0) {
    estShipText = isId ? "Ready Stock (Siap Kirim)" : "Ready Stock"; estShipCls = "text-success";
  } else if (ppicInfo?.status === "RESCHEDULE") {
    estShipText = isId ? `Reschedule (Kurang ${fmtNum(ppicInfo.shortageRolls)} R)` : `Reschedule (-${fmtNum(ppicInfo.shortageRolls)} R)`; estShipCls = "text-danger";
  } else if (ppicJo && ppicJo.isScheduled && (ppicJo.finishDate || ppicJo.scheduleDate)) {
    const finDate = ppicJo.finishDate || ppicJo.scheduleDate;
    estShipText = `${formatReadableDate(finDate, state.lang)} (S${ppicJo.finishShift || ppicJo.scheduleShift || 1})`; estShipCls = "text-burgundy";
  }

  let statusBarang = isId ? "Belum Dijadwalkan" : "Unscheduled";
  let statusBarangCls = "pill-warning";
  let isCompleted = false, isReadyKirim = false;

  if (norm.qtyRolls > 0 && shippedRolls >= norm.qtyRolls) {
    statusBarang = isId ? "PO Selesai" : "PO Completed"; statusBarangCls = "pill-success"; isCompleted = true;
  } else if (shippedRolls > 0) {
    statusBarang = isId ? `Terkirim ${fmtNum(shippedRolls)} / ${fmtNum(norm.qtyRolls)} Roll` : `Shipped ${fmtNum(shippedRolls)} / ${fmtNum(norm.qtyRolls)} Rolls`; statusBarangCls = "pill-info";
  } else if (ppicInfo?.status === "RESCHEDULE") {
    statusBarang = isId ? `Kurang ACC ${fmtNum(ppicInfo.shortageRolls)} R (ACC ${fmtNum(accProdRolls)}/${fmtNum(norm.needProdRolls)})` : `Shortage ${fmtNum(ppicInfo.shortageRolls)} R (ACC ${fmtNum(accProdRolls)}/${fmtNum(norm.needProdRolls)})`; statusBarangCls = "pill-danger";
  } else if (norm.needProdRolls === 0 || (norm.qtyRolls > 0 && totalReadyForOrder >= norm.qtyRolls)) {
    statusBarang = isId ? "Ready Kirim" : "Ready to Ship"; statusBarangCls = "pill-success"; isReadyKirim = true;
  } else if (ppicJo && ppicJo.isScheduled && ppicJo.scheduleDate) {
    if (ppicInfo && ppicInfo.drProdRolls > 0) {
      statusBarang = isId ? `Produksi (${fmtNum(ppicInfo.drProdRolls)}/${fmtNum(norm.needProdRolls)} R)` : `In Prod (${fmtNum(ppicInfo.drProdRolls)}/${fmtNum(norm.needProdRolls)} R)`; statusBarangCls = "pill-info";
    } else {
      statusBarang = isId ? `Dijadwalkan tgl ${formatReadableDate(ppicJo.scheduleDate, "id")}` : `Scheduled ${formatReadableDate(ppicJo.scheduleDate, "en")}`; statusBarangCls = "pill-info";
    }
  }

  return { ...norm, ppicJo, ppicInfo, shippedRolls, statusToPpic, statusPpicCls, estShipText, estShipCls, statusBarang, statusBarangCls, isCompleted, isReadyKirim };
}

function renderMktJoPage() {
  const body = document.getElementById("mktJoBody"); if (!body) return;
  const isId = state.lang === "id";
  const q = (document.getElementById("mjoSearch")?.value || "").trim().toLowerCase();
  const statusFilter = document.getElementById("mjoStatusFilter")?.value || "ALL";
  const isCanceledTab = state.mjoViewMode === "CANCELED";

  const all = (state.mktJobOrders || []).map((m) => computeMktJoLiveTracking(m));
  const activeAll = all.filter((m) => !m.isCanceled);
  const canceledAll = all.filter((m) => m.isCanceled);

  document.getElementById("btnMjoViewActive")?.classList.toggle("active", !isCanceledTab);
  document.getElementById("btnMjoViewCanceled")?.classList.toggle("active", isCanceledTab);
  const cancCnt = document.getElementById("mjoCanceledCount");
  if (cancCnt) cancCnt.textContent = String(canceledAll.length);

  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  const totalRolls = activeAll.reduce((s, m) => s + m.qtyRolls, 0);
  const readyOrDone = activeAll.filter((m) => m.isCompleted || m.isReadyKirim);
  const sentPpic = activeAll.filter((m) => m.needProdRolls > 0 && !m.isCompleted);
  const urgentList = activeAll.filter((m) => m.dueDate && !m.isCompleted).sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  setText("mjoKpiTotal", fmtNum(activeAll.length));
  setText("mjoKpiTotalRolls", `${fmtNum(totalRolls)} Rolls ${isId ? "Dipesan" : "Ordered"}`);
  setText("mjoKpiReady", fmtNum(readyOrDone.length));
  setText("mjoKpiReadyRolls", `${fmtNum(activeAll.reduce((s, m) => s + m.readyFgRolls, 0))} Rolls ${isId ? "Dialokasi dari FG" : "Allocated from FG"}`);
  setText("mjoKpiToPpic", fmtNum(sentPpic.length));
  setText("mjoKpiNeedProdRolls", `${fmtNum(sentPpic.reduce((s, m) => s + m.needProdRolls, 0))} Rolls ${isId ? "Perlu Produksi" : "Need Prod"}`);
  setText("mjoKpiUrgent", urgentList.length ? urgentList[0].spk : "—");
  setText("mjoKpiUrgentSub", urgentList.length ? `Due: ${urgentList[0].dueDate} (${urgentList[0].customer})` : (isId ? "Tidak ada PO urgent" : "No urgent PO"));

  const pool = isCanceledTab ? canceledAll : activeAll;
  const visible = pool.filter((m) =>
    (isCanceledTab || statusFilter === "ALL" || m.statusToPpic === statusFilter) &&
    (!q || m.spk.toLowerCase().includes(q) || m.customer.toLowerCase().includes(q) || m.product.toLowerCase().includes(q) || m.statusBarang.toLowerCase().includes(q))
  );

  body.innerHTML = !visible.length
    ? `<tr><td colspan="16" class="table-empty">${isCanceledTab ? (isId ? "Tidak ada PO yang dibatalkan (Canceled PO)." : "No Canceled POs.") : (isId ? "Belum ada data PO / JO Marketing aktif." : "No active PO / JO Marketing records found.")}</td></tr>`
    : visible.map((m) => {
        const basisTag = m.specMode === "gross" ? `<span class="pill pill-burgundy" style="font-size:10px;">Basis Gross</span>` : `<span class="pill pill-neutral" style="font-size:10px;">Basis Panjang</span>`;
        const specLine = m.specMode === "gross" ? `${m.micron}µm × ${m.width}mm • Gross ${fmtNum(m.grossRoll, 2)}kg (~${fmtNum(m.length)}m)` : `${m.micron}µm × ${m.width}mm × ${fmtNum(m.length)}m`;
        const rowCls = m.isCanceled ? "row-canceled" : (m.ppicInfo?.status === "RESCHEDULE" ? "row-reschedule" : m.isCompleted ? "row-completed" : "");
        const actionBtns = m.isCanceled
          ? `<button type="button" class="btn-success-ghost btn-sm" data-restore-mjo="${escapeHtml(m.id)}">Restore</button><button type="button" class="btn-danger-ghost btn-sm" data-permdel-mjo="${escapeHtml(m.id)}">Hapus</button>`
          : `<button type="button" class="btn-burgundy-ghost btn-sm" data-edit-mjo="${escapeHtml(m.id)}">Edit</button><button type="button" class="btn-danger-ghost btn-sm" data-cancel-mjo="${escapeHtml(m.id)}">Cancel PO</button>`;

        return `<tr class="${rowCls}">
          <td>${escapeHtml(m.poDate)}</td>
          <td><strong>${escapeHtml(m.spk)}</strong></td>
          <td>${escapeHtml(m.customer)}</td>
          <td><span class="pill ${getCategoryPillClass(m.category)}">${escapeHtml(m.category)}</span></td>
          <td><strong>${escapeHtml(m.product)}</strong> <span class="text-muted">(${escapeHtml(m.layer)})</span></td>
          <td>${basisTag}<div style="font-size:11.5px;margin-top:2px;">${specLine}</div></td>
          <td class="num">${fmtNum(m.grossRoll, 2)} / ${fmtNum(m.coreRoll, 2)} kg</td>
          <td class="num"><strong>${fmtNum(m.qtyRolls)}</strong></td>
          <td class="num text-success"><strong>${fmtNum(m.readyFgRolls)}</strong></td>
          <td class="num col-sim-highlight"><strong>${fmtNum(m.needProdRolls)}</strong></td>
          <td>${m.dueDate ? `<strong>${escapeHtml(m.dueDate)}</strong>` : `<span class="text-muted">${isId ? "Opsional" : "Optional"}</span>`}</td>
          <td class="${m.estShipCls}"><strong>${escapeHtml(m.estShipText)}</strong></td>
          <td><span class="pill ${m.statusPpicCls}">${escapeHtml(m.statusToPpic)}</span></td>
          <td><span class="pill ${m.statusBarangCls}">${escapeHtml(m.statusBarang)}</span></td>
          <td class="wrap-col">${escapeHtml(m.notes || "—")}</td>
          <td><div class="action-group">${actionBtns}</div></td>
        </tr>`;
      }).join("");

  body.querySelectorAll("[data-edit-mjo]").forEach((btn) => btn.addEventListener("click", () => {
    const target = state.mktJobOrders.find((m) => m.id === btn.dataset.editMjo);
    if (target) openMktJoModal(target);
  }));
  body.querySelectorAll("[data-cancel-mjo]").forEach((btn) => btn.addEventListener("click", async () => {
    const id = btn.dataset.cancelMjo;
    if (confirm(isId ? `Batalkan (Cancel) PO "${id}"?` : `Cancel PO "${id}"?`)) await cancelMktJoAndSyncPpic(id);
  }));
  body.querySelectorAll("[data-restore-mjo]").forEach((btn) => btn.addEventListener("click", async () => {
    await restoreMktJoAndSyncPpic(btn.dataset.restoreMjo);
  }));
  body.querySelectorAll("[data-permdel-mjo]").forEach((btn) => btn.addEventListener("click", async () => {
    const id = btn.dataset.permdelMjo;
    if (confirm(isId ? `Hapus PERMANEN Canceled PO "${id}"?` : `Permanently delete Canceled PO "${id}"?`)) await deleteMktJoPermanentlyFromFirebase(id);
  }));
}

function updateMktJoSpecModeUI() {
  const mode = document.getElementById("mjoSpecMode")?.value || "length";
  const lenEl = document.getElementById("mjoLength"), grossEl = document.getElementById("mjoGrossRoll");
  const coreEl = document.getElementById("mjoCoreRoll"), mEl = document.getElementById("mjoMicron"), wEl = document.getElementById("mjoWidth");
  const prod = document.getElementById("mjoProduct")?.value || "", layer = document.getElementById("mjoLayer")?.value || "3L";
  if (!lenEl || !grossEl) return;

  const density = getProductDensityForSpec(prod, layer);
  const spec = calcOrderRollSpecs(mode, mEl?.value, wEl?.value, lenEl.value, grossEl.value, coreEl?.value, density);

  if (mode === "gross") {
    grossEl.readOnly = false; grossEl.classList.remove("locked-cell"); grossEl.classList.add("input-speed-highlight");
    lenEl.readOnly = true; lenEl.classList.add("locked-cell"); lenEl.classList.remove("input-speed-highlight");
    lenEl.value = spec.lengthM;
  } else {
    lenEl.readOnly = false; lenEl.classList.remove("locked-cell"); lenEl.classList.add("input-speed-highlight");
    grossEl.readOnly = true; grossEl.classList.add("locked-cell"); grossEl.classList.remove("input-speed-highlight");
    grossEl.value = +spec.grossPerRoll.toFixed(2);
  }
}

function updateMktJoFgCheckPreview(autoSuggestAlloc = false) {
  const product = document.getElementById("mjoProduct")?.value || "";
  const micron = parseFloat(document.getElementById("mjoMicron")?.value) || 12;
  const qtyOrdered = Math.max(0, parseInt(document.getElementById("mjoQtyRolls")?.value, 10) || 0);
  const editId = document.getElementById("mjoEditId")?.value || document.getElementById("mjoSpk")?.value || "";
  const isId = state.lang === "id";

  const avail = getProductFgAvailability(product, micron, editId);
  const maxUsable = Math.min(avail.freeFgRolls, qtyOrdered);
  const allocEl = document.getElementById("mjoAllocFgRolls");

  if (allocEl) {
    allocEl.max = String(maxUsable);
    if (autoSuggestAlloc) allocEl.value = String(maxUsable);
    const curVal = Math.max(0, parseInt(allocEl.value, 10) || 0);
    if (curVal > maxUsable) allocEl.value = String(maxUsable);
  }

  const usedFg = allocEl ? Math.min(maxUsable, Math.max(0, parseInt(allocEl.value, 10) || 0)) : 0;
  const needProd = Math.max(0, qtyOrdered - usedFg);

  const txtEl = document.getElementById("mjoFgCheckText"), actEl = document.getElementById("mjoFgActionBadge");
  if (txtEl) {
    txtEl.textContent = isId
      ? `Total FG Gudang: ${fmtNum(avail.totalFgRolls)} | Terpakai PO lain: ${fmtNum(avail.allocatedByOthers)} | Sisa Bebas: ${fmtNum(avail.freeFgRolls)} Rolls`
      : `Warehouse FG Total: ${fmtNum(avail.totalFgRolls)} | Reserved: ${fmtNum(avail.allocatedByOthers)} | Free FG: ${fmtNum(avail.freeFgRolls)} Rolls`;
  }
  if (actEl) {
    if (qtyOrdered === 0) { actEl.textContent = isId ? "Masukkan Qty Order (Rolls)" : "Enter Order Qty"; actEl.className = "text-muted"; }
    else if (needProd === 0) { actEl.textContent = isId ? `READY STOCK (${fmtNum(usedFg)} Roll)` : `READY STOCK (${fmtNum(usedFg)} Rolls)`; actEl.className = "text-success"; }
    else if (usedFg > 0) { actEl.textContent = isId ? `PARTIAL — SENT TO PPIC (FG ${fmtNum(usedFg)} -> Prod ${fmtNum(needProd)} R)` : `PARTIAL — SENT TO PPIC (FG ${fmtNum(usedFg)} -> Prod ${fmtNum(needProd)} R)`; actEl.className = "text-warning"; }
    else { actEl.textContent = isId ? `FULL — SENT TO PPIC (Produksi Penuh ${fmtNum(needProd)} Roll)` : `FULL — SENT TO PPIC (Full Prod ${fmtNum(needProd)} Rolls)`; actEl.className = "text-info"; }
  }
}

function openMktJoModal(mjo = null) {
  syncProductSelectOptions();
  const norm = mjo ? normalizeMktJobOrder(mjo) : null, today = getLocalTodayStr();
  document.getElementById("mktJoModalTitle").textContent = norm ? `Edit PO / JO Marketing — ${norm.spk}` : t("mjo_modal_title", "New Purchase Order (PO) / JO Marketing");
  document.getElementById("mjoEditId").value = norm ? norm.id : "";
  document.getElementById("mjoSpk").value = norm ? norm.spk : `SPK-${today.replace(/-/g, "").slice(4)}-${String((state.mktJobOrders.length % 99) + 1).padStart(2, "0")}`;
  document.getElementById("mjoSpk").readOnly = !!norm;
  document.getElementById("mjoPoDate").value = norm ? norm.poDate : today;
  document.getElementById("mjoDueDate").value = norm ? (norm.dueDate || "") : "";
  document.getElementById("mjoCustomer").value = norm ? norm.customer : "";
  document.getElementById("mjoCategory").value = norm ? norm.category : "HG";
  document.getElementById("mjoProduct").value = norm ? norm.product : (getAllKnownProducts()[0] || PRODUCT_CATALOG[0]);
  document.getElementById("mjoLayer").value = norm ? norm.layer : "3L";
  const mVal = norm ? norm.micron : parseMicronFromProduct(document.getElementById("mjoProduct").value);
  document.getElementById("mjoMicron").value = mVal;
  document.getElementById("mjoWidth").value = norm ? norm.width : 500;
  document.getElementById("mjoSpecMode").value = norm ? norm.specMode : "length";
  document.getElementById("mjoLength").value = norm ? norm.length : (mVal >= 20 ? 1500 : 300);
  document.getElementById("mjoGrossRoll").value = norm ? norm.grossRoll : (mVal >= 20 ? 16.2 : (mVal <= 12 ? 2.0 : 2.5));
  document.getElementById("mjoCoreRoll").value = norm ? norm.coreRoll : (mVal >= 20 ? 1.2 : (mVal <= 12 ? 0.35 : 0.5));
  document.getElementById("mjoQtyRolls").value = norm ? norm.qtyRolls : 600;
  document.getElementById("mjoAllocFgRolls").value = norm ? norm.readyFgRolls : 0;
  document.getElementById("mjoNotes").value = norm ? (norm.notes || "") : "";

  updateMktJoSpecModeUI();
  updateMktJoFgCheckPreview(!norm);
  document.getElementById("mktJoModal").classList.add("open");
}
function closeMktJoModal() { document.getElementById("mktJoModal")?.classList.remove("open"); }

/* MARKETING CALCULATOR — BERSIH TANPA MENAMPILKAN KOMPONEN COSTING INTERNAL */
function renderMarketingCalcPage() {
  if (!document.getElementById("page-mkt-calc")) return;
  const rollMode = document.getElementById("mktRollCalcMode")?.value || "length", isId = state.lang === "id";
  const lenWrap = document.getElementById("mktLengthFieldWrap"), grossWrap = document.getElementById("mktGrossFieldWrap");
  if (lenWrap) lenWrap.style.display = rollMode === "gross" ? "none" : "";
  if (grossWrap) grossWrap.style.display = rollMode === "gross" ? "" : "none";

  const c = computeMarketingCalc();
  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setText("mktCalcMetaBanner", isId ? "Kalkulator Penawaran Harga Marketing" : "Marketing Quotation Price Calculator");
  setText("mktFloorNotice", isId ? `Harga Terendah ${fmtRp(c.sellMinExclKg)}/kg — di bawah batas ini wajib konfirmasi Direktur` : `Floor Price ${fmtRp(c.sellMinExclKg)}/kg — below floor requires Director approval`);
  setText("mktDensityBadge", `${fmtNum(c.density, 3)} g/cm³`);

  const specDesc = c.rollCalcMode === "gross" ? `${c.thickness} µm × ${c.rollWidth} mm | Gross ${fmtNum(c.grossRoll, 2)} kg` : `${c.thickness} µm × ${c.rollWidth} mm × ${fmtNum(c.rollLength)} m`;
  const stripEl = document.getElementById("mktSpecStrip");
  if (stripEl) stripEl.innerHTML = `<span>Spek Order: ${specDesc} | Volume: ${fmtNum(c.batchKg)} kg | ${escapeHtml(c.lineName)}</span><strong id="mktDensityBadge">${fmtNum(c.density, 3)} g/cm³</strong>`;
  setText("mktResultSubtitle", `${isId ? "Acuan Daftar Harga" : "Price List Ref"}: ${c.marginRange.source}`);

  const gridEl = document.getElementById("mktResultGrid");
  if (gridEl) {
    gridEl.innerHTML = [
      { label: isId ? "Range Harga Jual / kg (Excl. PPN)" : "Selling Price Range / kg (Excl. VAT)", value: `${fmtRp(c.sellMinExclKg)} – ${fmtRp(c.sellMaxExclKg)}`, sub: `Incl. ${fmtNum(c.vatRate, 0)}%: ${fmtRp(c.sellMinInclKg)} – ${fmtRp(c.sellMaxInclKg)} / kg`, cls: "sim-featured" },
      { label: isId ? "Range Harga Jual / Roll (Excl. PPN)" : "Selling Price Range / Roll (Excl. VAT)", value: `${fmtRp(c.sellMinExclKg * c.netRoll)} – ${fmtRp(c.sellMaxExclKg * c.netRoll)}`, sub: `Incl. ${fmtNum(c.vatRate, 0)}%: ${fmtRp(c.sellMinInclKg * c.netRoll)} – ${fmtRp(c.sellMaxInclKg * c.netRoll)} / Roll`, cls: "sim-featured" },
      { label: `${isId ? "Total Nilai Order" : "Total Order Value"} ${fmtNum(c.batchKg)} kg (Excl.)`, value: `${fmtRp(c.sellMinExclKg * c.batchKg)} – ${fmtRp(c.sellMaxExclKg * c.batchKg)}`, sub: `≈ ${fmtNum(c.estBatchRolls)} Rolls (@ ${fmtNum(c.netRoll, 2)} kg nett)`, cls: "" },
      { label: `${isId ? "Total Nilai Order (Incl. PPN" : "Total Order Value (Incl. VAT"} ${fmtNum(c.vatRate, 0)}%)`, value: `${fmtRp(c.sellMinInclKg * c.batchKg)} – ${fmtRp(c.sellMaxInclKg * c.batchKg)}`, sub: isId ? "Rentang harga bawah hingga penawaran standar" : "Floor price up to recommended quotation", cls: "" },
      { label: isId ? "Estimasi Durasi Produksi Order" : "Est. Order Production Time", value: `${fmtNum(c.estBatchHours, 1)} ${isId ? "Jam" : "Hrs"}`, sub: `≈ ${fmtNum(c.estBatchHours / 8, 2)} Shift (8j)`, cls: "" },
      { label: isId ? "Estimasi Jumlah Roll" : "Estimated Roll Count", value: `${fmtNum(c.estBatchRolls)} Rolls`, sub: `Per Jam: ~${fmtNum(c.rollsPerHr70, 1)} Rolls/j`, cls: "" },
      { label: isId ? "Berat Netto / Roll" : "Net Weight / Roll", value: `${fmtNum(c.netRoll, 2)} kg`, sub: `Gross (+Core): ${fmtNum(c.grossRoll, 2)} kg | Core: ${fmtNum(c.coreWeight, 2)} kg`, cls: "" },
      { label: isId ? "Batas Harga Terendah (Floor)" : "Floor Price Limit", value: `${fmtRp(c.sellMinExclKg)} / kg`, sub: isId ? "Di bawah harga ini wajib konfirmasi Direktur" : "Offers below floor require Director approval", cls: "" }
    ].map((card) => `<div class="mini-metric ${card.cls}"><span>${card.label}</span><strong>${card.value}</strong><small>${card.sub}</small></div>`).join("");
  }

  const sumBody = document.getElementById("mktSummaryBody");
  if (sumBody) {
    sumBody.innerHTML = [
      [isId ? "Harga Terendah / Floor (Excl. PPN)" : "Floor Price (Excl. VAT)", fmtRp(c.sellMinExclKg), fmtRp(c.sellMinExclKg * c.netRoll), fmtRp(c.sellMinExclKg * c.batchKg), fmtRp(c.sellMinExclKg * c.capKgHr70), fmtRp(c.sellMinExclKg * c.capKgHr70 * 22), isId ? "Batas penawaran terendah — wajib konfirmasi Direktur bila di bawah ini" : "Floor limit — Director approval required if below", "text-warning"],
      [isId ? "Harga Penawaran Rekomendasi (Excl. PPN)" : "Recommended Price (Excl. VAT)", fmtRp(c.sellMaxExclKg), fmtRp(c.sellMaxExclKg * c.netRoll), fmtRp(c.sellMaxExclKg * c.batchKg), fmtRp(c.sellMaxExclKg * c.capKgHr70), fmtRp(c.sellMaxExclKg * c.capKgHr70 * 22), isId ? "Harga penawaran standar" : "Standard quotation price", "text-success"],
      [`${isId ? "Harga Terendah / Floor (Incl. PPN" : "Floor Price (Incl. VAT"} ${fmtNum(c.vatRate, 0)}%)`, fmtRp(c.sellMinInclKg), fmtRp(c.sellMinInclKg * c.netRoll), fmtRp(c.sellMinInclKg * c.batchKg), fmtRp(c.sellMinInclKg * c.capKgHr70), fmtRp(c.sellMinInclKg * c.capKgHr70 * 22), isId ? "Batas bawah final + PPN" : "Final floor + VAT", ""],
      [`${isId ? "Harga Penawaran Rekomendasi (Incl. PPN" : "Recommended Price (Incl. VAT"} ${fmtNum(c.vatRate, 0)}%)`, fmtRp(c.sellMaxInclKg), fmtRp(c.sellMaxInclKg * c.netRoll), fmtRp(c.sellMaxInclKg * c.batchKg), fmtRp(c.sellMaxInclKg * c.capKgHr70), fmtRp(c.sellMaxInclKg * c.capKgHr70 * 22), isId ? "Harga penawaran final + PPN" : "Final recommended price + VAT", "text-burgundy"],
      [isId ? "Estimasi Output Produksi" : "Estimated Production Output", "1,00 kg", `${fmtNum(c.netRoll, 2)} kg`, `${fmtNum(c.batchKg)} kg`, `${fmtNum(c.capKgHr70, 1)} kg`, `${fmtNum(c.capKgHr70 * 22)} kg`, `${fmtNum(c.estBatchRolls)} Rolls (~${fmtNum(c.estBatchHours, 1)} jam)`, ""]
    ].map(([label, pKg, pRoll, pBatch, pHr, pDay, note, cls]) => `<tr><td><strong>${label}</strong></td><td class="num ${cls}"><strong>${pKg}</strong></td><td class="num ${cls}">${pRoll}</td><td class="num ${cls}"><strong>${pBatch}</strong></td><td class="num ${cls}">${pHr}</td><td class="num ${cls}">${pDay}</td><td class="wrap-col">${note}</td></tr>`).join("");
  }
}

/* ============================================================================
   EXECUTIVE COSTING — CONVERSION COST & PRODUCTION COST REPORTS
   (WASTE THEORY BASIS HPP + PEMBANDING WASTE REAL)
============================================================================ */
function getPackPerRollFromSnapshot(productName, snap) {
  if (!snap || !snap.includePackaging) return 0;
  const map = snap.packagingByProduct || DEFAULT_PACKAGING_BY_PRODUCT;
  const cfg = map[productName] || DEFAULT_PACKAGING_BY_PRODUCT[productName];
  if (cfg) {
    const rpc = Math.max(1, Number(cfg.rollsPerCarton) || 6);
    return (Number(cfg.corePrice) || 0) + ((Number(cfg.cartonPrice) || 0) / rpc);
  }
  const vals = Object.values(map);
  if (!vals.length) return 0;
  return vals.reduce((s, c) => s + (Number(c.corePrice) || 0) + ((Number(c.cartonPrice) || 0) / Math.max(1, Number(c.rollsPerCarton) || 6)), 0) / vals.length;
}

function computeCostReportData(scope = "EXEC") {
  const isExec = scope === "EXEC", prefix = isExec ? "execCr" : "cr";
  const mode = document.getElementById(`${prefix}PeriodMode`)?.value || "daily";
  const from = document.getElementById(`${prefix}DateFrom`)?.value || "";
  const to = document.getElementById(`${prefix}DateTo`)?.value || "";
  const lineFilter = document.getElementById(`${prefix}LineFilter`)?.value || "ALL";
  const jobFilter = document.getElementById(`${prefix}JobFilter`)?.value || "ALL";

  const nettDeductionPct = Math.min(50, Math.max(0, Number(state.hpp.nettDeductionPct) || 0));
  const pricingMode = getActivePricingMode();
  const wtStats = getWasteTheoryStats(null);
  const empStats = getEmpiricalPowerStats(null);

  const allNormalizedLogs = (state.dailyReports || []).map((raw) => normalizeDailyReport(raw));
  const allLinesDayNettMap = {}, lineDayNettMap = {};
  allNormalizedLogs.forEach((r) => {
    const nettKg = Math.max(0, (r.gross - r.core) * r.qty);
    allLinesDayNettMap[r.date] = (allLinesDayNettMap[r.date] || 0) + nettKg;
    lineDayNettMap[`${r.date}|${r.line}`] = (lineDayNettMap[`${r.date}|${r.line}`] || 0) + nettKg;
  });

  const bbkLineDayMap = {}, bbkGeneralDayMap = {};
  (state.maintBbk || []).forEach((rawB) => {
    const b = normalizeMaintBbk(rawB);
    if (b.line === "Utility / General") bbkGeneralDayMap[b.date] = (bbkGeneralDayMap[b.date] || 0) + b.totalCost;
    else bbkLineDayMap[`${b.date}|${b.line}`] = (bbkLineDayMap[`${b.date}|${b.line}`] || 0) + b.totalCost;
  });

  const filteredLogs = allNormalizedLogs.filter((r) =>
    (!from || r.date >= from) && (!to || r.date <= to) &&
    (lineFilter === "ALL" || r.line === lineFilter) && (jobFilter === "ALL" || r.spk === jobFilter)
  );

  const shiftRunMap = {}, shiftCntMap = {};
  filteredLogs.forEach((r) => {
    const sKey = `${r.date}|${r.line}|S${r.shift}`;
    shiftRunMap[sKey] = (shiftRunMap[sKey] || 0) + Math.max(0, r.runtime);
    shiftCntMap[sKey] = (shiftCntMap[sKey] || 0) + 1;
  });

  const periodMap = {}, jobMap = {}, prodTonMap = {}, joLookup = {};
  (state.ppicJobOrders || []).forEach((jo) => { joLookup[String(jo.spk || "").trim().toUpperCase()] = jo; });

  const ensurePeriod = (pKey) => {
    if (!periodMap[pKey]) periodMap[pKey] = { key: pKey, logs: 0, rolls: 0, nettKg: 0, wasteKg: 0, resinWaste: 0, fohDaily: 0, fohFixed: 0, foh: 0, hpp: 0, sales: 0, profit: 0, nettProfit: 0, kwh: 0, powerCost: 0, dirCost: 0, bbkCost: 0, packCost: 0, indCost: 0, deprOvhCost: 0 };
    return periodMap[pKey];
  };

  let totLogs = 0, totRolls = 0, totNettKg = 0, totWasteKg = 0, totResinWaste = 0, totFohDaily = 0, totFohFixed = 0, totFoh = 0, totHpp = 0, totSales = 0, totProfit = 0, totNettProfit = 0;

  filteredLogs.forEach((r) => {
    const snap = getCostSnapshotForDate(r.date);
    const snapPlnRate = Number(snap.plnRate) || Number(state.hpp.plnRate) || 1160;
    const fixedIndDayPool = isExec
      ? (getTotalIndirectMonthly("ALL", snap).totalMonth / WORK_DAYS_MONTH)
      : (getTotalIndirectMonthly("PROD", snap).totalMonth / WORK_DAYS_MONTH);
    const fixedDeprOvhDayPool = isExec
      ? (((Number(snap.deprMonth) || 0) + (Number(snap.overheadMonth) || 0)) / WORK_DAYS_MONTH)
      : 0;

    const nettKg = Math.max(0, (r.gross - r.core) * r.qty), spkUpper = String(r.spk || "-").trim().toUpperCase();
    const matchedJo = joLookup[spkUpper] || null;
    let wasteTheoryKg = 0;
    const spkWt = wtStats.bySpk[spkUpper];
    if (spkWt && spkWt.outputKg > 0) {
      wasteTheoryKg = Math.max(0, spkWt.wasteKg * (nettKg / spkWt.outputKg));
    } else {
      const pKeyLow = String(r.product || "").toLowerCase();
      const wtPct = wtStats.productPctMap[pKeyLow] !== undefined ? wtStats.productPctMap[pKeyLow] : wtStats.globalPct;
      const safePct = Math.min(0.5, Math.max(0, wtPct));
      wasteTheoryKg = safePct < 0.99 ? nettKg * (safePct / (1 - safePct)) : 0;
    }

    const { resinNet: prodResinPerKg } = getProductResinCostPerKg(r.product, matchedJo?.layer || null, snap.resinPrices);
    const resinPlusWaste = (nettKg + wasteTheoryKg) * prodResinPerKg;

    const kwh = getLogPowerKwh(r, empStats).effectiveKwh;
    const powerCost = kwh * snapPlnRate;
    const sKey = `${r.date}|${r.line}|S${r.shift}`, sRun = shiftRunMap[sKey] || 0;
    const shiftShare = sRun > 0 ? (r.runtime / sRun) : (1 / (shiftCntMap[sKey] || 1));
    const directLaborCost = calcDirectShiftCostForLog(r, snap).cost * shiftShare;

    const ldKey = `${r.date}|${r.line}`, ldNett = lineDayNettMap[ldKey] || 0, allDayNett = allLinesDayNettMap[r.date] || 0;
    const lineBbkShare = ldNett > 0 ? (nettKg / ldNett) : 0, allDayShare = allDayNett > 0 ? (nettKg / allDayNett) : 0;
    const bbkCost = ((bbkLineDayMap[ldKey] || 0) * lineBbkShare) + ((bbkGeneralDayMap[r.date] || 0) * allDayShare);
    const packCost = r.qty * getPackPerRollFromSnapshot(r.product, snap);

    const fohDaily = powerCost + directLaborCost + bbkCost + packCost;
    const indCost = fixedIndDayPool * allDayShare, deprOvhCost = fixedDeprOvhDayPool * allDayShare;
    const fohFixed = indCost + deprOvhCost, fohActual = fohDaily + fohFixed, totalHpp = resinPlusWaste + fohActual;

    const customerName = matchedJo ? matchedJo.customer : "Unscheduled / Direct";
    const marginPct = resolveMarginPct(customerName, r.product, null);
    const estSales = isExec ? calcSellingPriceFromHpp(totalHpp, marginPct, pricingMode) : 0;
    const estProfit = isExec ? (estSales - totalHpp) : 0;
    const nettProfit = isExec ? (estProfit * (1 - nettDeductionPct / 100)) : 0;

    totLogs += 1; totRolls += r.qty; totNettKg += nettKg; totWasteKg += wasteTheoryKg;
    totResinWaste += resinPlusWaste; totFohDaily += fohDaily; totFohFixed += fohFixed; totFoh += fohActual;
    totHpp += totalHpp; totSales += estSales; totProfit += estProfit; totNettProfit += nettProfit;

    const pKey = mode === "yearly" ? (r.date || "Unknown").slice(0, 4) : mode === "monthly" ? (r.date || "Unknown").slice(0, 7) : (r.date || "Unknown");
    const p = ensurePeriod(pKey);
    p.logs += 1; p.rolls += r.qty; p.nettKg += nettKg; p.wasteKg += wasteTheoryKg;
    p.resinWaste += resinPlusWaste; p.fohDaily += fohDaily; p.fohFixed += fohFixed; p.foh += fohActual;
    p.hpp += totalHpp; p.sales += estSales; p.profit += estProfit; p.nettProfit += nettProfit;
    p.kwh += kwh; p.powerCost += powerCost; p.dirCost += directLaborCost; p.bbkCost += bbkCost; p.packCost += packCost; p.indCost += indCost; p.deprOvhCost += deprOvhCost;

    const jKey = r.spk || "-";
    if (!jobMap[jKey]) {
      const ppicStatus = matchedJo ? computeJobOrderStatus(matchedJo).status : "NO JO";
      jobMap[jKey] = { spk: jKey, customer: customerName, product: matchedJo ? matchedJo.product : r.product, marginPct, orderRolls: matchedJo ? matchedJo.qtyRolls : 0, ppicStatus, drRolls: 0, nettKg: 0, hpp: 0, sales: 0, profit: 0 };
    }
    const j = jobMap[jKey];
    j.drRolls += r.qty; j.nettKg += nettKg; j.hpp += totalHpp; j.sales += estSales; j.profit += estProfit;
    prodTonMap[r.product] = (prodTonMap[r.product] || 0) + (nettKg / 1000);
  });

  const avgWasteTheoryPct = (totNettKg + totWasteKg) > 0 ? totWasteKg / (totNettKg + totWasteKg) : 0;
  return {
    scope, mode, pricingMode, from, to, lineFilter, jobFilter, nettDeductionPct, avgWasteTheoryPct,
    totLogs, totRolls, totNettKg, totWasteKg, totResinWaste, totFohDaily, totFohFixed, totFoh, totHpp, totSales, totProfit, totNettProfit,
    periodRows: Object.values(periodMap).sort((a, b) => a.key.localeCompare(b.key)),
    jobRows: Object.values(jobMap).sort((a, b) => b.nettKg - a.nettKg),
    prodTonMap
  };
}

function syncSubFiltersFor(prefix, jobRows) {
  const custSel = document.getElementById(`${prefix}JobCustomerFilter`);
  if (custSel) {
    const prev = custSel.value || "ALL", customers = [...new Set(jobRows.map((j) => j.customer).filter(Boolean))].sort();
    custSel.innerHTML = `<option value="ALL">${state.lang === "id" ? "Semua Customer" : "All Customers"}</option>` + customers.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    custSel.value = (prev === "ALL" || customers.includes(prev)) ? prev : "ALL";
  }
  const prodSel = document.getElementById(`${prefix}JobProductFilter`);
  if (prodSel) {
    const prev = prodSel.value || "ALL", products = [...new Set(jobRows.map((j) => j.product).filter(Boolean))].sort();
    prodSel.innerHTML = `<option value="ALL">${state.lang === "id" ? "Semua Produk" : "All Products"}</option>` + products.map((p) => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join("");
    prodSel.value = (prev === "ALL" || products.includes(prev)) ? prev : "ALL";
  }
}

function renderExecCostReportPage() {
  if (!document.getElementById("page-exec-cost-report")) return;
  const d = computeCostReportData("EXEC"); syncSubFiltersFor("execCr", d.jobRows);
  const modeLbl = d.pricingMode === "markup" ? "Markup" : "Gross Margin";
  const histCount = getSortedPriceHistory().length;
  const banner = document.getElementById("execPricingModeBanner");
  if (banner) banner.textContent = `Harga Historis (${histCount} Snapshot Tanggal) • Empiris kWh Real • Basis: ${modeLbl}`;

  const execWrCmp = getWasteRealStats({ from: d.from, to: d.to, line: d.lineFilter });
  document.getElementById("execCrKpiTon").textContent = `${fmtNum(d.totNettKg / 1000, 2)} Ton`;
  document.getElementById("execCrKpiTonSub").textContent = `${fmtNum(d.totRolls)} Rolls | ${fmtNum(d.totLogs)} Logs`;
  document.getElementById("execCrKpiResinCost").textContent = fmtRp(d.totResinWaste);
  document.getElementById("execCrKpiResinSub").textContent = `Basis HPP: Waste Theory ${fmtPct(d.avgWasteTheoryPct, 2)} (${fmtNum(d.totWasteKg, 1)} kg) | Pembanding Waste Real: ${fmtPct(execWrCmp.globalPct, 2)} (${fmtNum(execWrCmp.totWasteKg, 1)} kg)`;
  document.getElementById("execCrKpiFohCost").textContent = fmtRp(d.totFoh);
  document.getElementById("execCrKpiFohSub").textContent = `Daily: ${fmtRp(d.totFohDaily)} | Fixed All-Dept: ${fmtRp(d.totFohFixed)}`;
  document.getElementById("execCrKpiTotalHpp").textContent = fmtRp(d.totHpp);
  document.getElementById("execCrKpiHppKg").textContent = `Avg HPP: ${fmtRp(d.totNettKg > 0 ? d.totHpp / d.totNettKg : 0)} / kg`;
  document.getElementById("execCrKpiProfit").textContent = fmtRp(d.totProfit);
  document.getElementById("execCrKpiProfitSub").textContent = `Sales: ${fmtRp(d.totSales)} | Realized GM: ${fmtPct(d.totSales > 0 ? d.totProfit / d.totSales : 0)}`;
  document.getElementById("execCrKpiNettProfit").textContent = fmtRp(d.totNettProfit);
  document.getElementById("execCrKpiNettProfitSub").textContent = d.nettDeductionPct > 0 ? `After ${fmtNum(d.nettDeductionPct, 1)}% Deduction` : `Nett Margin: ${fmtPct(d.totSales > 0 ? d.totNettProfit / d.totSales : 0)}`;

  const pQuery = (document.getElementById("execCrPeriodSearch")?.value || "").trim().toLowerCase(), pSort = document.getElementById("execCrPeriodSort")?.value || "date_asc";
  const visiblePeriods = d.periodRows.filter((p) => !pQuery || p.key.toLowerCase().includes(pQuery));
  visiblePeriods.sort((a, b) => pSort === "date_desc" ? b.key.localeCompare(a.key) : pSort === "ton_desc" ? b.nettKg - a.nettKg : pSort === "hpp_desc" ? b.hpp - a.hpp : pSort === "profit_desc" ? b.profit - a.profit : a.key.localeCompare(b.key));
  document.getElementById("execCrPeriodBody").innerHTML = !visiblePeriods.length ? `<tr><td colspan="12" class="table-empty">No logs match this filter.</td></tr>` : visiblePeriods.map((p) => `<tr><td><strong>${escapeHtml(p.key)}</strong></td><td class="num">${fmtNum(p.logs)}</td><td class="num">${fmtNum(p.rolls)}</td><td class="num"><strong>${fmtNum(p.nettKg / 1000, 2)}</strong></td><td class="num">${fmtNum(p.wasteKg, 1)}</td><td class="num">${fmtRp(p.resinWaste)}</td><td class="num">${fmtRp(p.foh)}</td><td class="num"><strong>${fmtRp(p.hpp)}</strong></td><td class="num">${fmtRp(p.nettKg > 0 ? p.hpp / p.nettKg : 0)}</td><td class="num">${fmtRp(p.sales)}</td><td class="num text-success"><strong>${fmtRp(p.profit)}</strong></td><td class="num text-burgundy"><strong>${fmtRp(p.nettProfit)}</strong></td></tr>`).join("");
  const pTot = visiblePeriods.reduce((a, p) => ({ logs: a.logs + p.logs, rolls: a.rolls + p.rolls, nettKg: a.nettKg + p.nettKg, wasteKg: a.wasteKg + p.wasteKg, resinWaste: a.resinWaste + p.resinWaste, foh: a.foh + p.foh, hpp: a.hpp + p.hpp, sales: a.sales + p.sales, profit: a.profit + p.profit, nettProfit: a.nettProfit + p.nettProfit }), { logs: 0, rolls: 0, nettKg: 0, wasteKg: 0, resinWaste: 0, foh: 0, hpp: 0, sales: 0, profit: 0, nettProfit: 0 });
  document.getElementById("execCrPeriodFoot").innerHTML = `<tr><td>TOTAL (${visiblePeriods.length})</td><td class="num">${fmtNum(pTot.logs)}</td><td class="num">${fmtNum(pTot.rolls)}</td><td class="num">${fmtNum(pTot.nettKg / 1000, 2)}</td><td class="num">${fmtNum(pTot.wasteKg, 1)}</td><td class="num">${fmtRp(pTot.resinWaste)}</td><td class="num">${fmtRp(pTot.foh)}</td><td class="num">${fmtRp(pTot.hpp)}</td><td class="num">${fmtRp(pTot.nettKg > 0 ? pTot.hpp / pTot.nettKg : 0)}</td><td class="num">${fmtRp(pTot.sales)}</td><td class="num text-success">${fmtRp(pTot.profit)}</td><td class="num text-burgundy">${fmtRp(pTot.nettProfit)}</td></tr>`;

  const jQuery = (document.getElementById("execCrJobSearch")?.value || "").trim().toLowerCase(), jC = document.getElementById("execCrJobCustomerFilter")?.value || "ALL", jP = document.getElementById("execCrJobProductFilter")?.value || "ALL", jS = document.getElementById("execCrJobStatusFilter")?.value || "ALL";
  const visJobs = d.jobRows.filter((j) => (jC === "ALL" || j.customer === jC) && (jP === "ALL" || j.product === jP) && (jS === "ALL" || j.ppicStatus === jS) && (!jQuery || j.spk.toLowerCase().includes(jQuery) || j.customer.toLowerCase().includes(jQuery) || j.product.toLowerCase().includes(jQuery)));
  document.getElementById("execCrJobBody").innerHTML = !visJobs.length ? `<tr><td colspan="12" class="table-empty">No Job Order logs match this filter.</td></tr>` : visJobs.map((j) => { const cls = j.ppicStatus === "COMPLETED" ? "pill-success" : j.ppicStatus === "DELAYED" || j.ppicStatus === "RESCHEDULE" ? "pill-danger" : j.ppicStatus === "IN PROGRESS" ? "pill-info" : "pill-neutral"; const effM = j.sales > 0 ? (j.profit / j.sales) * 100 : j.marginPct; return `<tr><td><strong>${escapeHtml(j.spk)}</strong></td><td>${escapeHtml(j.customer)}</td><td>${escapeHtml(j.product)}</td><td class="num"><span class="pill pill-burgundy">${fmtNum(effM, 1)}%</span></td><td class="num">${j.orderRolls > 0 ? fmtNum(j.orderRolls) : "—"}</td><td class="num">${fmtNum(j.drRolls)}</td><td class="num"><strong>${fmtNum(j.nettKg / 1000, 2)}</strong></td><td class="num">${fmtRp(j.nettKg > 0 ? j.hpp / j.nettKg : 0)}</td><td class="num"><strong>${fmtRp(j.hpp)}</strong></td><td class="num">${fmtRp(j.sales)}</td><td class="num text-success"><strong>${fmtRp(j.profit)}</strong></td><td><span class="pill ${cls}">${j.ppicStatus}</span></td></tr>`; }).join("");
  const jTot = visJobs.reduce((a, j) => ({ drRolls: a.drRolls + j.drRolls, nettKg: a.nettKg + j.nettKg, hpp: a.hpp + j.hpp, sales: a.sales + j.sales, profit: a.profit + j.profit }), { drRolls: 0, nettKg: 0, hpp: 0, sales: 0, profit: 0 });
  document.getElementById("execCrJobFoot").innerHTML = `<tr><td colspan="3">TOTAL (${visJobs.length} SPK)</td><td class="num">${fmtPct(jTot.sales > 0 ? jTot.profit / jTot.sales : 0)}</td><td class="num">—</td><td class="num">${fmtNum(jTot.drRolls)}</td><td class="num">${fmtNum(jTot.nettKg / 1000, 2)}</td><td class="num">${fmtRp(jTot.nettKg > 0 ? jTot.hpp / jTot.nettKg : 0)}</td><td class="num">${fmtRp(jTot.hpp)}</td><td class="num">${fmtRp(jTot.sales)}</td><td class="num text-success">${fmtRp(jTot.profit)}</td><td>—</td></tr>`;

  const fQuery = (document.getElementById("execCrFohSearch")?.value || "").trim().toLowerCase(), fSort = document.getElementById("execCrFohSort")?.value || "date_asc";
  const visFoh = d.periodRows.filter((p) => !fQuery || p.key.toLowerCase().includes(fQuery));
  visFoh.sort((a, b) => fSort === "date_desc" ? b.key.localeCompare(a.key) : fSort === "foh_desc" ? b.foh - a.foh : fSort === "fohkg_desc" ? ((b.nettKg > 0 ? b.foh / b.nettKg : 0) - (a.nettKg > 0 ? a.foh / a.nettKg : 0)) : a.key.localeCompare(b.key));
  document.getElementById("execCrFohDetailBody").innerHTML = !visFoh.length ? `<tr><td colspan="12" class="table-empty">No FOH records found.</td></tr>` : visFoh.map((p) => `<tr><td><strong>${escapeHtml(p.key)}</strong></td><td class="num"><strong>${fmtNum(p.nettKg / 1000, 2)}</strong></td><td class="num">${fmtNum(p.kwh, 0)} kWh / <strong>${fmtRp(p.powerCost)}</strong></td><td class="num"><strong>${fmtRp(p.dirCost)}</strong></td><td class="num">${fmtRp(p.bbkCost)}</td><td class="num">${fmtRp(p.packCost)}</td><td class="num"><strong>${fmtRp(p.fohDaily)}</strong> <span class="text-muted">(${fmtRp(p.nettKg > 0 ? p.fohDaily / p.nettKg : 0)}/kg)</span></td><td class="num">${fmtRp(p.indCost)}</td><td class="num">${fmtRp(p.deprOvhCost)}</td><td class="num"><strong>${fmtRp(p.fohFixed)}</strong> <span class="text-muted">(${fmtRp(p.nettKg > 0 ? p.fohFixed / p.nettKg : 0)}/kg)</span></td><td class="num"><strong>${fmtRp(p.foh)}</strong></td><td class="num col-sim-highlight"><strong>${fmtRp(p.nettKg > 0 ? p.foh / p.nettKg : 0)}</strong></td></tr>`).join("");
  const fTot = visFoh.reduce((a, p) => ({ nettKg: a.nettKg + p.nettKg, kwh: a.kwh + p.kwh, powerCost: a.powerCost + p.powerCost, dirCost: a.dirCost + p.dirCost, bbkCost: a.bbkCost + p.bbkCost, packCost: a.packCost + p.packCost, fohDaily: a.fohDaily + p.fohDaily, indCost: a.indCost + p.indCost, deprOvhCost: a.deprOvhCost + p.deprOvhCost, fohFixed: a.fohFixed + p.fohFixed, foh: a.foh + p.foh }), { nettKg: 0, kwh: 0, powerCost: 0, dirCost: 0, bbkCost: 0, packCost: 0, fohDaily: 0, indCost: 0, deprOvhCost: 0, fohFixed: 0, foh: 0 });
  document.getElementById("execCrFohDetailFoot").innerHTML = `<tr><td>TOTAL (${visFoh.length})</td><td class="num">${fmtNum(fTot.nettKg / 1000, 2)}</td><td class="num">${fmtNum(fTot.kwh, 0)} kWh / ${fmtRp(fTot.powerCost)}</td><td class="num">${fmtRp(fTot.dirCost)}</td><td class="num">${fmtRp(fTot.bbkCost)}</td><td class="num">${fmtRp(fTot.packCost)}</td><td class="num">${fmtRp(fTot.fohDaily)} (${fmtRp(fTot.nettKg > 0 ? fTot.fohDaily / fTot.nettKg : 0)}/kg)</td><td class="num">${fmtRp(fTot.indCost)}</td><td class="num">${fmtRp(fTot.deprOvhCost)}</td><td class="num">${fmtRp(fTot.fohFixed)} (${fmtRp(fTot.nettKg > 0 ? fTot.fohFixed / fTot.nettKg : 0)}/kg)</td><td class="num">${fmtRp(fTot.foh)}</td><td class="num col-sim-highlight">${fmtRp(fTot.nettKg > 0 ? fTot.foh / fTot.nettKg : 0)}</td></tr>`;

  const c1 = document.getElementById("chartExecCostPeriod"), c2 = document.getElementById("chartExecCostProduct");
  if (c1 && c2 && typeof Chart !== "undefined") {
    if (chartExecCostPeriod) chartExecCostPeriod.destroy();
    chartExecCostPeriod = new Chart(c1, { type: "bar", data: { labels: d.periodRows.map((p) => p.key), datasets: [{ label: "Actual HPP (Rp)", data: d.periodRows.map((p) => Math.round(p.hpp)), backgroundColor: "#7a1735", borderRadius: 6 }, { label: "Gross Profit (Rp)", data: d.periodRows.map((p) => Math.round(p.profit)), backgroundColor: "#0d7a6f", borderRadius: 6 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } }, scales: { y: { beginAtZero: true }, x: { grid: { display: false } } } } });
    const prodLabels = Object.keys(d.prodTonMap);
    if (chartExecCostProduct) chartExecCostProduct.destroy();
    chartExecCostProduct = new Chart(c2, { type: "bar", data: { labels: prodLabels, datasets: [{ label: "Actual Tonnage (Ton)", data: prodLabels.map((k) => +d.prodTonMap[k].toFixed(2)), backgroundColor: "#9e2247", borderRadius: 6 }] }, options: { indexAxis: "y", responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true }, y: { grid: { display: false } } } } });
  }
}

function renderCostReportPage() {
  if (!document.getElementById("page-cost-report")) return;
  const d = computeCostReportData("PROD"); syncSubFiltersFor("cr", d.jobRows);
  const prodWrCmp = getWasteRealStats({ from: d.from, to: d.to, line: d.lineFilter });

  document.getElementById("crKpiTon").textContent = `${fmtNum(d.totNettKg / 1000, 2)} Ton`;
  document.getElementById("crKpiTonSub").textContent = `${fmtNum(d.totRolls)} Rolls | ${fmtNum(d.totLogs)} Logs`;
  document.getElementById("crKpiResinCost").textContent = fmtRp(d.totResinWaste);
  document.getElementById("crKpiResinSub").textContent = `Basis HPP: Waste Theory ${fmtPct(d.avgWasteTheoryPct, 2)} (${fmtNum(d.totWasteKg, 1)} kg) | Pembanding Waste Real: ${fmtPct(prodWrCmp.globalPct, 2)} (${fmtNum(prodWrCmp.totWasteKg, 1)} kg)`;
  document.getElementById("crKpiFohCost").textContent = fmtRp(d.totFoh);
  document.getElementById("crKpiFohSub").textContent = `Daily: ${fmtRp(d.totFohDaily)} | Prod. Indirect: ${fmtRp(d.totFohFixed)}`;
  document.getElementById("crKpiTotalHpp").textContent = fmtRp(d.totHpp);
  document.getElementById("crKpiHppKg").textContent = `Avg Prod. HPP: ${fmtRp(d.totNettKg > 0 ? d.totHpp / d.totNettKg : 0)} / kg`;

  const pQuery = (document.getElementById("crPeriodSearch")?.value || "").trim().toLowerCase(), pSort = document.getElementById("crPeriodSort")?.value || "date_asc";
  const visiblePeriods = d.periodRows.filter((p) => !pQuery || p.key.toLowerCase().includes(pQuery));
  visiblePeriods.sort((a, b) => pSort === "date_desc" ? b.key.localeCompare(a.key) : pSort === "ton_desc" ? b.nettKg - a.nettKg : pSort === "hpp_desc" ? b.hpp - a.hpp : a.key.localeCompare(b.key));
  document.getElementById("crPeriodBody").innerHTML = !visiblePeriods.length ? `<tr><td colspan="9" class="table-empty">No logs match this filter.</td></tr>` : visiblePeriods.map((p) => `<tr><td><strong>${escapeHtml(p.key)}</strong></td><td class="num">${fmtNum(p.logs)}</td><td class="num">${fmtNum(p.rolls)}</td><td class="num"><strong>${fmtNum(p.nettKg / 1000, 2)}</strong></td><td class="num">${fmtNum(p.wasteKg, 1)}</td><td class="num">${fmtRp(p.resinWaste)}</td><td class="num">${fmtRp(p.foh)}</td><td class="num"><strong>${fmtRp(p.hpp)}</strong></td><td class="num col-sim-highlight"><strong>${fmtRp(p.nettKg > 0 ? p.hpp / p.nettKg : 0)}</strong></td></tr>`).join("");
  const pTot = visiblePeriods.reduce((a, p) => ({ logs: a.logs + p.logs, rolls: a.rolls + p.rolls, nettKg: a.nettKg + p.nettKg, wasteKg: a.wasteKg + p.wasteKg, resinWaste: a.resinWaste + p.resinWaste, foh: a.foh + p.foh, hpp: a.hpp + p.hpp }), { logs: 0, rolls: 0, nettKg: 0, wasteKg: 0, resinWaste: 0, foh: 0, hpp: 0 });
  document.getElementById("crPeriodFoot").innerHTML = `<tr><td>TOTAL (${visiblePeriods.length})</td><td class="num">${fmtNum(pTot.logs)}</td><td class="num">${fmtNum(pTot.rolls)}</td><td class="num">${fmtNum(pTot.nettKg / 1000, 2)}</td><td class="num">${fmtNum(pTot.wasteKg, 1)}</td><td class="num">${fmtRp(pTot.resinWaste)}</td><td class="num">${fmtRp(pTot.foh)}</td><td class="num">${fmtRp(pTot.hpp)}</td><td class="num col-sim-highlight">${fmtRp(pTot.nettKg > 0 ? pTot.hpp / pTot.nettKg : 0)}</td></tr>`;

  const jQuery = (document.getElementById("crJobSearch")?.value || "").trim().toLowerCase(), jC = document.getElementById("crJobCustomerFilter")?.value || "ALL", jP = document.getElementById("crJobProductFilter")?.value || "ALL", jS = document.getElementById("crJobStatusFilter")?.value || "ALL";
  const visJobs = d.jobRows.filter((j) => (jC === "ALL" || j.customer === jC) && (jP === "ALL" || j.product === jP) && (jS === "ALL" || j.ppicStatus === jS) && (!jQuery || j.spk.toLowerCase().includes(jQuery) || j.customer.toLowerCase().includes(jQuery) || j.product.toLowerCase().includes(jQuery)));
  document.getElementById("crJobBody").innerHTML = !visJobs.length ? `<tr><td colspan="9" class="table-empty">No Job Order logs match this filter.</td></tr>` : visJobs.map((j) => { const cls = j.ppicStatus === "COMPLETED" ? "pill-success" : j.ppicStatus === "DELAYED" || j.ppicStatus === "RESCHEDULE" ? "pill-danger" : j.ppicStatus === "IN PROGRESS" ? "pill-info" : "pill-neutral"; return `<tr><td><strong>${escapeHtml(j.spk)}</strong></td><td>${escapeHtml(j.customer)}</td><td>${escapeHtml(j.product)}</td><td class="num">${j.orderRolls > 0 ? fmtNum(j.orderRolls) : "—"}</td><td class="num">${fmtNum(j.drRolls)}</td><td class="num"><strong>${fmtNum(j.nettKg / 1000, 2)}</strong></td><td class="num">${fmtRp(j.nettKg > 0 ? j.hpp / j.nettKg : 0)}</td><td class="num"><strong>${fmtRp(j.hpp)}</strong></td><td><span class="pill ${cls}">${j.ppicStatus}</span></td></tr>`; }).join("");
  const jTot = visJobs.reduce((a, j) => ({ drRolls: a.drRolls + j.drRolls, nettKg: a.nettKg + j.nettKg, hpp: a.hpp + j.hpp }), { drRolls: 0, nettKg: 0, hpp: 0 });
  document.getElementById("crJobFoot").innerHTML = `<tr><td colspan="3">TOTAL (${visJobs.length} SPK)</td><td class="num">—</td><td class="num">${fmtNum(jTot.drRolls)}</td><td class="num">${fmtNum(jTot.nettKg / 1000, 2)}</td><td class="num">${fmtRp(jTot.nettKg > 0 ? jTot.hpp / jTot.nettKg : 0)}</td><td class="num">${fmtRp(jTot.hpp)}</td><td>—</td></tr>`;

  const fQuery = (document.getElementById("crFohSearch")?.value || "").trim().toLowerCase(), fSort = document.getElementById("crFohSort")?.value || "date_asc";
  const visFoh = d.periodRows.filter((p) => !fQuery || p.key.toLowerCase().includes(fQuery));
  visFoh.sort((a, b) => fSort === "date_desc" ? b.key.localeCompare(a.key) : fSort === "foh_desc" ? b.foh - a.foh : fSort === "fohkg_desc" ? ((b.nettKg > 0 ? b.foh / b.nettKg : 0) - (a.nettKg > 0 ? a.foh / a.nettKg : 0)) : a.key.localeCompare(b.key));
  document.getElementById("crFohDetailBody").innerHTML = !visFoh.length ? `<tr><td colspan="10" class="table-empty">No conversion cost records found.</td></tr>` : visFoh.map((p) => `<tr><td><strong>${escapeHtml(p.key)}</strong></td><td class="num"><strong>${fmtNum(p.nettKg / 1000, 2)}</strong></td><td class="num">${fmtNum(p.kwh, 0)} kWh / <strong>${fmtRp(p.powerCost)}</strong></td><td class="num"><strong>${fmtRp(p.dirCost)}</strong></td><td class="num">${fmtRp(p.bbkCost)}</td><td class="num">${fmtRp(p.packCost)}</td><td class="num"><strong>${fmtRp(p.fohDaily)}</strong> <span class="text-muted">(${fmtRp(p.nettKg > 0 ? p.fohDaily / p.nettKg : 0)}/kg)</span></td><td class="num">${fmtRp(p.indCost)}</td><td class="num"><strong>${fmtRp(p.foh)}</strong></td><td class="num col-sim-highlight"><strong>${fmtRp(p.nettKg > 0 ? p.foh / p.nettKg : 0)}</strong></td></tr>`).join("");
  const fTot = visFoh.reduce((a, p) => ({ nettKg: a.nettKg + p.nettKg, kwh: a.kwh + p.kwh, powerCost: a.powerCost + p.powerCost, dirCost: a.dirCost + p.dirCost, bbkCost: a.bbkCost + p.bbkCost, packCost: a.packCost + p.packCost, fohDaily: a.fohDaily + p.fohDaily, indCost: a.indCost + p.indCost, foh: a.foh + p.foh }), { nettKg: 0, kwh: 0, powerCost: 0, dirCost: 0, bbkCost: 0, packCost: 0, fohDaily: 0, indCost: 0, foh: 0 });
  document.getElementById("crFohDetailFoot").innerHTML = `<tr><td>TOTAL (${visFoh.length})</td><td class="num">${fmtNum(fTot.nettKg / 1000, 2)}</td><td class="num">${fmtNum(fTot.kwh, 0)} kWh / ${fmtRp(fTot.powerCost)}</td><td class="num">${fmtRp(fTot.dirCost)}</td><td class="num">${fmtRp(fTot.bbkCost)}</td><td class="num">${fmtRp(fTot.packCost)}</td><td class="num">${fmtRp(fTot.fohDaily)} (${fmtRp(fTot.nettKg > 0 ? fTot.fohDaily / fTot.nettKg : 0)}/kg)</td><td class="num">${fmtRp(fTot.indCost)}</td><td class="num">${fmtRp(fTot.foh)}</td><td class="num col-sim-highlight">${fmtRp(fTot.nettKg > 0 ? fTot.foh / fTot.nettKg : 0)}</td></tr>`;

  const c1 = document.getElementById("chartCostReportPeriod"), c2 = document.getElementById("chartCostReportProduct");
  if (c1 && c2 && typeof Chart !== "undefined") {
    if (chartCostReportPeriod) chartCostReportPeriod.destroy();
    chartCostReportPeriod = new Chart(c1, { type: "bar", data: { labels: d.periodRows.map((p) => p.key), datasets: [{ label: "Resin + Waste Theory (Rp)", data: d.periodRows.map((p) => Math.round(p.resinWaste)), backgroundColor: "#7a1735", borderRadius: 6 }, { label: "Prod. Conv. Cost (Rp)", data: d.periodRows.map((p) => Math.round(p.foh)), backgroundColor: "#e3a7b8", borderRadius: 6 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } }, scales: { y: { beginAtZero: true }, x: { grid: { display: false } } } } });
    const prodLabels = Object.keys(d.prodTonMap);
    if (chartCostReportProduct) chartCostReportProduct.destroy();
    chartCostReportProduct = new Chart(c2, { type: "bar", data: { labels: prodLabels, datasets: [{ label: "Actual Tonnage (Ton)", data: prodLabels.map((k) => +d.prodTonMap[k].toFixed(2)), backgroundColor: "#9e2247", borderRadius: 6 }] }, options: { indexAxis: "y", responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true }, y: { grid: { display: false } } } } });
  }
}
/* ============================================================================
   app.js (v11 FULL) — BAGIAN 4 / 5
   - AUDIT TRAIL LOG, CUSTOMER MARGIN & PPIC ALAMAT CUSTOMER
   - ALL COST REFERENCE (EFFECTIVE-DATE SNAPSHOT + EMPIRICAL POWER)
   - FORMULA CATALOG + OPERATOR MIXER GUIDE MODAL (LAYER A/B/C & 1 SHIFT 100%)
   - OPERATOR DAILY REPORT (BASIS 100%, FORM SIMPEL TANPA ISI 0 & FORMAT WA BARU)
   - PPIC PLANNING, WASTE THEORY vs WASTE REAL
   - PPIC KEBUTUHAN RM & BP PER PRODUK (BON 4 SHIFT, SAK 25 KG -> AUTO BBK)
   - WAREHOUSE BBM / BBK INTERNAL BERSIH (PER SAK 25 KG) + PRINT BON NCR
============================================================================ */
function renderAuditLogPage() {
  const body = document.getElementById("auditLogBody"); if (!body) return;
  const isId = state.lang === "id";
  const q = (document.getElementById("auditSearch")?.value || "").trim().toLowerCase();
  const actFilter = document.getElementById("auditActionFilter")?.value || "ALL";
  const all = state.auditLogs || [];

  const cntEl = document.getElementById("auditCountBadge");
  if (cntEl) cntEl.textContent = `${fmtNum(all.length)} Logs`;

  const visible = all.filter((log) => {
    if (actFilter !== "ALL" && String(log.actionType || "") !== actFilter) return false;
    if (q) {
      const hay = `${log.email || ""} ${log.role || ""} ${log.actionType || ""} ${log.moduleName || ""} ${log.targetDoc || ""} ${log.details || ""} ${log.reason || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const actionMeta = {
    PRICE_SNAPSHOT: { label: "UPDATE HARGA", cls: "pill-burgundy" },
    SJ_SCAN_MODIF: { label: "MODIF QTY SCAN SJ", cls: "pill-warning" },
    SJ_OVERSTOCK: { label: "OVER-STOCK SJ FG", cls: "pill-danger" },
    PO_CANCEL: { label: "CANCEL / RESTORE PO", cls: "pill-info" },
    DELETE: { label: "HAPUS PERMANEN", cls: "pill-danger" }
  };

  body.innerHTML = !visible.length
    ? `<tr><td colspan="6" class="table-empty">${isId ? "Belum ada catatan Audit Trail yang cocok dengan filter." : "No Audit Trail logs match this filter."}</td></tr>`
    : visible.map((log) => {
        const dt = log.timestamp ? new Date(log.timestamp) : (log.isoTime ? new Date(log.isoTime) : null);
        const timeText = dt && !Number.isNaN(dt.getTime()) ? formatLiveDateTime(dt) : "—";
        const meta = actionMeta[log.actionType] || { label: log.actionType || "INFO", cls: "pill-neutral" };
        const reasonHtml = log.reason ? `<div style="margin-top:3px;color:var(--burgundy-800);font-weight:700;">Catatan: ${escapeHtml(log.reason)}</div>` : "";
        return `<tr>
          <td style="font-size:12px;">${escapeHtml(timeText)}</td>
          <td><strong>${escapeHtml(log.email || "-")}</strong></td>
          <td><span class="pill pill-burgundy">${escapeHtml(log.role || "-")}</span></td>
          <td><span class="pill ${meta.cls}">${escapeHtml(meta.label)}</span></td>
          <td><strong>${escapeHtml(log.moduleName || "-")}</strong><div class="text-muted" style="font-size:11.5px;">${escapeHtml(log.targetDoc || "-")}</div></td>
          <td class="wrap-col">${escapeHtml(log.details || "-")}${reasonHtml}</td>
        </tr>`;
      }).join("");
}

/* ============================================================================
   EXECUTIVE — CUSTOMER MARGIN
============================================================================ */
function renderCustomerMarginPage() {
  const body = document.getElementById("cmTableBody"); if (!body) return;
  const isId = state.lang === "id";
  const q = (document.getElementById("cmSearch")?.value || "").trim().toLowerCase();
  const all = (state.customerMargins || []).map((c) => normalizeCustomerMargin(c));
  const badge = document.getElementById("cmCountBadge");
  if (badge) badge.textContent = `${all.length} ${isId ? "Data Customer Tersimpan" : "Customer Rules Saved"}`;

  const visible = all.filter((cm) =>
    !q || cm.customer.toLowerCase().includes(q) || cm.product.toLowerCase().includes(q) || (cm.notes || "").toLowerCase().includes(q)
  );

  body.innerHTML = !visible.length
    ? `<tr><td colspan="7" class="table-empty">${isId ? "Belum ada data margin customer." : "No customer margin records found."}</td></tr>`
    : visible.map((cm) => `<tr>
        <td><strong>${escapeHtml(cm.customer)}</strong></td>
        <td><span class="pill ${cm.product === "ALL" ? "pill-info" : "pill-burgundy"}">${escapeHtml(cm.product === "ALL" ? (isId ? "SEMUA PRODUK" : "ALL PRODUCTS") : cm.product)}</span></td>
        <td class="num"><span class="pill pill-warning"><strong>${fmtNum(cm.minMarginPct, 1)}%</strong></span></td>
        <td class="num"><span class="pill pill-success"><strong>${fmtNum(cm.maxMarginPct, 1)}%</strong></span></td>
        <td class="wrap-col">${escapeHtml(cm.notes || "—")}</td>
        <td>${cm.updatedAt ? new Date(cm.updatedAt).toLocaleDateString("id-ID") : "—"}</td>
        <td><div class="action-group"><button type="button" class="btn-burgundy-ghost btn-sm" data-edit-cm="${escapeHtml(cm.id)}">Edit</button><button type="button" class="btn-danger-ghost btn-sm" data-del-cm="${escapeHtml(cm.id)}">Del</button></div></td>
      </tr>`).join("");

  body.querySelectorAll("[data-edit-cm]").forEach((btn) => btn.addEventListener("click", () => {
    const target = state.customerMargins.find((c) => c.id === btn.dataset.editCm);
    if (target) openCustomerMarginModal(target);
  }));
  body.querySelectorAll("[data-del-cm]").forEach((btn) => btn.addEventListener("click", async () => {
    if (confirm(isId ? "Hapus aturan Margin Customer ini secara permanen?" : "Permanently delete this Customer Margin rule?")) {
      await deleteCustomerMarginFromFirebase(btn.dataset.delCm);
    }
  }));
}

function openCustomerMarginModal(cm = null) {
  syncProductSelectOptions();
  const norm = cm ? normalizeCustomerMargin(cm) : null, isId = state.lang === "id";
  document.getElementById("customerMarginModalTitle").textContent = norm ? "Edit Customer Margin" : (isId ? "Tambah Customer Margin" : "Add Customer Margin");
  document.getElementById("cmEditId").value = norm ? norm.id : "";
  document.getElementById("cmCustomerInput").value = norm ? norm.customer : "";
  document.getElementById("cmProductSelect").value = norm ? norm.product : "ALL";
  document.getElementById("cmMinMarginInput").value = norm ? norm.minMarginPct : (state.hpp.defaultMinMarginPct ?? 10);
  document.getElementById("cmMaxMarginInput").value = norm ? norm.maxMarginPct : (state.hpp.defaultMaxMarginPct ?? 20);
  document.getElementById("cmNotesInput").value = norm ? (norm.notes || "") : "";
  document.getElementById("customerMarginModal").classList.add("open");
}
function closeCustomerMarginModal() { document.getElementById("customerMarginModal")?.classList.remove("open"); }

/* ============================================================================
   PPIC — ALAMAT CUSTOMER DATABASE
============================================================================ */
function renderCustomerAddressPage() {
  const body = document.getElementById("custAddrTableBody"); if (!body) return;
  const isId = state.lang === "id";
  const q = (document.getElementById("custAddrSearch")?.value || "").trim().toLowerCase();
  const all = (state.customerAddressesList || []).map((c) => normalizeCustomerAddress(c));

  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setText("custAddrKpiTotal", fmtNum(all.length));
  setText("custAddrKpiComplete", fmtNum(all.filter((c) => c.alamat && c.kirimKe).length));

  const visible = all.filter((c) =>
    !q || c.customer.toLowerCase().includes(q) || (c.alamat || "").toLowerCase().includes(q) || (c.kirimKe || "").toLowerCase().includes(q) || (c.pic || "").toLowerCase().includes(q) || (c.notes || "").toLowerCase().includes(q)
  );

  body.innerHTML = !visible.length
    ? `<tr><td colspan="7" class="table-empty">${isId ? "Belum ada data alamat customer. Klik '+ Tambah Alamat Customer' untuk menambah database." : "No customer addresses yet."}</td></tr>`
    : visible.map((c) => `<tr>
        <td><strong>${escapeHtml(c.customer)}</strong></td>
        <td class="wrap-col">${escapeHtml(c.alamat || "—")}</td>
        <td class="wrap-col">${escapeHtml(c.kirimKe || c.alamat || "—")}</td>
        <td>${escapeHtml(c.pic || "—")}</td>
        <td class="wrap-col">${escapeHtml(c.notes || "—")}</td>
        <td>${c.updatedAt ? new Date(c.updatedAt).toLocaleDateString("id-ID") : "—"}</td>
        <td><div class="action-group">
          <button type="button" class="btn-burgundy-ghost btn-sm" data-edit-ca="${escapeHtml(c.id)}">Edit</button>
          <button type="button" class="btn-danger-ghost btn-sm" data-del-ca="${escapeHtml(c.id)}">Del</button>
        </div></td>
      </tr>`).join("");

  body.querySelectorAll("[data-edit-ca]").forEach((btn) => btn.addEventListener("click", () => {
    const target = state.customerAddressesList.find((c) => c.id === btn.dataset.editCa);
    if (target) openCustomerAddressModal(target);
  }));
  body.querySelectorAll("[data-del-ca]").forEach((btn) => btn.addEventListener("click", async () => {
    if (confirm(isId ? `Hapus data alamat customer "${btn.dataset.delCa}"?` : `Delete customer address "${btn.dataset.delCa}"?`)) {
      await deleteCustomerAddressFromFirebase(btn.dataset.delCa);
    }
  }));
}

function openCustomerAddressModal(ca = null) {
  syncProductSelectOptions();
  const norm = ca ? normalizeCustomerAddress(ca) : null, isId = state.lang === "id";
  document.getElementById("custAddrModalTitle").textContent = norm
    ? (isId ? `Edit Alamat Customer — ${norm.customer}` : `Edit Customer Address — ${norm.customer}`)
    : (isId ? "Tambah Alamat Customer (PPIC)" : "Add Customer Address (PPIC)");
  document.getElementById("caEditId").value = norm ? norm.id : "";
  document.getElementById("caCustomerInput").value = norm ? norm.customer : "";
  document.getElementById("caAlamatInput").value = norm ? (norm.alamat || "") : "";
  document.getElementById("caKirimKeInput").value = norm ? (norm.kirimKe || "") : "";
  document.getElementById("caPicInput").value = norm ? (norm.pic || "") : "";
  document.getElementById("caNotesInput").value = norm ? (norm.notes || "") : "";
  document.getElementById("custAddrModal").classList.add("open");
}
function closeCustomerAddressModal() { document.getElementById("custAddrModal")?.classList.remove("open"); }

/* ============================================================================
   EXECUTIVE — ALL COST REFERENCE (EFFECTIVE-DATE SNAPSHOT + EMPIRICAL POWER)
============================================================================ */
function loadPriceSnapshotIntoEditor(effDate) {
  const snap = getSortedPriceHistory().find((s) => s.effectiveDate === effDate);
  if (!snap) return;
  applyResinPricesFromCloud(snap.resinPrices);
  state.hpp.plnRate = snap.plnRate;
  state.hpp.hoursMonth = snap.hoursMonth;
  state.hpp.fallbackKwhKg = snap.fallbackKwhKg;
  state.hpp.laborRates = JSON.parse(JSON.stringify(snap.laborRates));
  state.hpp.directRoles = JSON.parse(JSON.stringify(snap.directRoles));
  state.hpp.indirectRoles = JSON.parse(JSON.stringify(snap.indirectRoles));
  state.hpp.deprMonth = snap.deprMonth;
  state.hpp.overheadMonth = snap.overheadMonth;
  state.hpp.includePackaging = snap.includePackaging;
  state.hpp.packagingByProduct = JSON.parse(JSON.stringify(snap.packagingByProduct));

  const dEl = document.getElementById("hppEffectiveDate"), nEl = document.getElementById("hppSnapshotNote");
  if (dEl) dEl.value = snap.effectiveDate;
  if (nEl) nEl.value = snap.note || "";
  syncStaticInputsFromState();
  renderHppPage();
  showToast("success", "Snapshot Dimuat", `Menampilkan harga berlaku mulai ${snap.effectiveDate}.`);
}

async function deletePriceSnapshot(effDate) {
  const list = getSortedPriceHistory();
  if (list.length <= 1) {
    showToast("warning", "Tidak Bisa Dihapus", "Minimal harus ada 1 snapshot harga acuan.");
    return;
  }
  state.hpp.priceHistory = list.filter((s) => s.effectiveDate !== effDate);
  const latest = state.hpp.priceHistory[state.hpp.priceHistory.length - 1];
  if (latest) {
    applyResinPricesFromCloud(latest.resinPrices);
    state.hpp.plnRate = latest.plnRate;
    state.hpp.deprMonth = latest.deprMonth;
    state.hpp.overheadMonth = latest.overheadMonth;
  }
  await writeAuditLog("DELETE", "All Cost Reference", `Snapshot ${effDate}`, `Deleted price snapshot effective ${effDate}`);
  refreshAllCalculatedViews();
  await saveExecConfigToFirebase(`Hapus Snapshot Harga ${effDate}`, false);
}

function renderHppPriceHistoryTable() {
  const body = document.getElementById("hppPriceHistoryBody");
  const badge = document.getElementById("hppActiveSnapshotBadge");
  if (!body) return;

  const history = getSortedPriceHistory();
  const latest = history[history.length - 1] || null;
  if (badge) badge.textContent = latest ? `Aktif Terakhir: ${latest.effectiveDate} (${history.length} Snapshot)` : "Belum ada snapshot";

  const curEffDate = document.getElementById("hppEffectiveDate")?.value || getLocalTodayStr();
  const revHistory = [...history].reverse();

  body.innerHTML = !revHistory.length
    ? `<tr><td colspan="9" class="table-empty">Belum ada riwayat harga. Klik "Simpan Harga Berlaku Mulai Tanggal Ini".</td></tr>`
    : revHistory.map((s) => {
        const fixedTotal = getTotalIndirectMonthly("ALL", s).totalMonth + (Number(s.deprMonth) || 0) + (Number(s.overheadMonth) || 0);
        const isCurrentSelected = s.effectiveDate === curEffDate;
        return `<tr class="${isCurrentSelected ? "row-scheduled" : ""}">
          <td><strong>${escapeHtml(s.effectiveDate)}</strong>${s === latest ? ` <span class="pill pill-success" style="font-size:10px;">TERBARU</span>` : ""}</td>
          <td class="num">${fmtRp(s.resinPrices.c4)}</td>
          <td class="num">${fmtRp(s.resinPrices.mlldpe)}</td>
          <td class="num">${fmtRp(s.resinPrices.cling)}</td>
          <td class="num">${fmtRp(s.resinPrices.filler)}</td>
          <td class="num">${fmtRp(s.plnRate)}</td>
          <td class="num">${fmtRp(fixedTotal)}</td>
          <td class="wrap-col">${escapeHtml(s.note || "—")}</td>
          <td><div class="action-group">
            <button type="button" class="btn-burgundy-ghost btn-sm" data-load-snap="${escapeHtml(s.effectiveDate)}">Muat</button>
            ${history.length > 1 ? `<button type="button" class="btn-danger-ghost btn-sm" data-del-snap="${escapeHtml(s.effectiveDate)}">Del</button>` : ""}
          </div></td>
        </tr>`;
      }).join("");

  body.querySelectorAll("[data-load-snap]").forEach((btn) => btn.addEventListener("click", () => loadPriceSnapshotIntoEditor(btn.dataset.loadSnap)));
  body.querySelectorAll("[data-del-snap]").forEach((btn) => btn.addEventListener("click", async () => {
    if (confirm(`Hapus snapshot harga berlaku mulai ${btn.dataset.delSnap}?`)) await deletePriceSnapshot(btn.dataset.delSnap);
  }));
}

function renderHppSubModules(calc) {
  const drCtx = calc.drCtx, isId = state.lang === "id";
  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

  const emp = drCtx.empStats;
  setText("hppPowerDrSummary", `${isId ? "Acuan Empiris kWh Real" : "Empirical Real kWh Ref"}: ${emp.realLogCount} Log | Rata-rata: ${fmtNum(emp.globalKwhPerKg, 3)} kWh/kg | PLN ${fmtRp(state.hpp.plnRate)}/kWh`);
  const mpBody = document.getElementById("hppMicronPowerBody");
  if (mpBody) {
    mpBody.innerHTML = !emp.micronRows.length
      ? `<tr><td colspan="9" class="table-empty">${isId ? "Belum ada data meteran kWh Real dari Laporan Harian Operator. Simulasi sementara menggunakan Default Fallback (" + fmtNum(emp.fallbackKwhKg, 2) + " kWh/kg)." : "No operator kWh meter logs yet."}</td></tr>`
      : emp.micronRows.map((row) => `<tr>
          <td><strong>${row.micron} µm</strong></td>
          <td class="num">${fmtNum(row.logs)}</td>
          <td class="num">${fmtNum(row.runHr, 1)}</td>
          <td class="num">${fmtNum(row.nettKg, 1)}</td>
          <td class="num"><strong>${fmtNum(row.realKwh, 1)}</strong></td>
          <td class="num col-sim-highlight"><strong>${fmtNum(row.kwhPerKg, 3)} kWh/kg</strong></td>
          <td class="num">${fmtNum(row.kwhPerHr, 1)} kWh/j</td>
          <td class="num">${fmtRp(state.hpp.plnRate)}</td>
          <td class="num col-sim-highlight"><strong>${fmtRp(row.kwhPerKg * state.hpp.plnRate)}</strong></td>
        </tr>`).join("");
  }

  const dRoles = state.hpp.directRoles || DEFAULT_DIRECT_ROLES;
  setText("hppDirectLaborSummary", `${isId ? "Referensi Tarif Shift" : "Pure Shift Rate Reference"} | Avg Shift (DR): ${fmtRp(drCtx.avgDirectShiftCost)}/shift`);
  const dlBody = document.getElementById("hppDirectLaborBody");
  if (dlBody) {
    dlBody.innerHTML = dRoles.map((r, idx) => {
      const rate = getTierDailyRate(r.tier, r.customRate), isCustom = String(r.tier).toUpperCase() === "CUSTOM";
      return `<tr><td><strong>${escapeHtml(r.label)}</strong></td><td><select class="select-compact" data-dir-idx="${idx}" data-dir-field="tier"><option value="OS" ${r.tier === "OS" ? "selected" : ""}>OS</option><option value="HL1" ${r.tier === "HL1" ? "selected" : ""}>HL1</option><option value="HL2" ${r.tier === "HL2" ? "selected" : ""}>HL2</option><option value="CUSTOM" ${isCustom ? "selected" : ""}>Custom</option></select></td><td class="num">${isCustom ? `<input type="number" class="input-table wide" data-dir-idx="${idx}" data-dir-field="customRate" value="${r.customRate || rate}" step="1000" />` : `<strong>${fmtRp(rate)}</strong>`}</td><td class="wrap-col">${escapeHtml(r.note || "")}</td></tr>`;
    }).join("");
    dlBody.querySelectorAll("[data-dir-idx]").forEach((el) => {
      const idx = parseInt(el.dataset.dirIdx, 10), field = el.dataset.dirField;
      const applyDir = () => { if (field === "tier") state.hpp.directRoles[idx].tier = el.value; else if (field === "customRate") state.hpp.directRoles[idx].customRate = Math.max(0, parseFloat(el.value) || 0); };
      el.addEventListener("input", () => { if (field !== "tier") { applyDir(); updateHppLiveNumbers(true); } });
      el.addEventListener("change", () => { applyDir(); renderHppPage(); scheduleSaveConfigToFirebase("Direct Labor Rate", false, "exec"); });
    });
  }
  const dlFoot = document.getElementById("hppDirectLaborFoot");
  if (dlFoot) dlFoot.innerHTML = `<tr><td>AVG DIRECT SHIFT COST (BASE FROM DAILY REPORT)</td><td>—</td><td class="num">${fmtRp(drCtx.avgDirectShiftCost)}</td><td>${isId ? "Referensi tarif murni tanpa jumlah orang" : "Pure rate reference without headcount"}</td></tr>`;

  const iRoles = state.hpp.indirectRoles || DEFAULT_INDIRECT_ROLES;
  const totAll = getTotalIndirectMonthly("ALL").totalMonth, totProd = getTotalIndirectMonthly("PROD").totalMonth, totFact = getTotalIndirectMonthly("FACTORY").totalMonth;
  setText("hppIndirectLaborSummary", `Total Indirect: ${fmtRp(totAll)}/${isId ? "Bln" : "Mo"} (Prod: ${fmtRp(totProd)} | Factory: ${fmtRp(totFact)})`);
  const ilBody = document.getElementById("hppIndirectLaborBody");
  if (ilBody) {
    ilBody.innerHTML = iRoles.map((it, idx) => {
      const sc = inferIndirectScope(it), costMo = getIndirectRoleMonthlyCost(it), isCustom = String(it.tier || "CUSTOM").toUpperCase() === "CUSTOM";
      return `<tr><td><input type="text" style="width:230px;" data-ind-idx="${idx}" data-ind-field="role" value="${escapeHtml(it.role)}" /></td><td><select class="select-compact" data-ind-idx="${idx}" data-ind-field="scope"><option value="PROD" ${sc === "PROD" ? "selected" : ""}>Production Dept</option><option value="FACTORY" ${sc === "FACTORY" ? "selected" : ""}>Factory / Other Dept</option></select></td><td><select class="select-compact" data-ind-idx="${idx}" data-ind-field="tier"><option value="CUSTOM" ${isCustom ? "selected" : ""}>Custom (Rp/Mo)</option><option value="OS" ${it.tier === "OS" ? "selected" : ""}>OS (×26 d)</option><option value="HL1" ${it.tier === "HL1" ? "selected" : ""}>HL1 (×26 d)</option><option value="HL2" ${it.tier === "HL2" ? "selected" : ""}>HL2 (×26 d)</option></select></td><td class="num">${isCustom ? `<input type="number" class="input-table wide" data-ind-idx="${idx}" data-ind-field="customSalary" value="${it.customSalary}" min="0" step="100000" />` : `<strong>${fmtRp(costMo)}</strong>`}</td><td><button type="button" class="btn-danger-ghost btn-sm" data-del-ind="${idx}">Del</button></td></tr>`;
    }).join("");
    ilBody.querySelectorAll("[data-ind-idx]").forEach((el) => {
      const idx = parseInt(el.dataset.indIdx, 10), field = el.dataset.indField;
      const applyInd = () => { if (field === "role") state.hpp.indirectRoles[idx].role = el.value; else if (field === "scope") state.hpp.indirectRoles[idx].scope = el.value; else if (field === "tier") state.hpp.indirectRoles[idx].tier = el.value; else if (field === "customSalary") state.hpp.indirectRoles[idx].customSalary = Math.max(0, parseFloat(el.value) || 0); };
      el.addEventListener("input", () => { if (field === "customSalary") { applyInd(); updateHppLiveNumbers(true); } });
      el.addEventListener("change", () => { applyInd(); renderHppPage(); scheduleSaveConfigToFirebase("Indirect Monthly Cost", false, "exec"); });
    });
    ilBody.querySelectorAll("[data-del-ind]").forEach((btn) => btn.addEventListener("click", () => { state.hpp.indirectRoles.splice(parseInt(btn.dataset.delInd, 10), 1); renderHppPage(); scheduleSaveConfigToFirebase("Delete Indirect Cost", false, "exec"); }));
  }
  const ilFoot = document.getElementById("hppIndirectLaborFoot");
  if (ilFoot) ilFoot.innerHTML = `<tr><td>TOTAL INDIRECT COST (FIXED / MONTH)</td><td>Prod: ${fmtRp(totProd)}</td><td>Factory: ${fmtRp(totFact)}</td><td class="num">${fmtRp(totAll)}</td><td>—</td></tr>`;

  setText("hppPackDrSummary", `${isId ? "Harga Packaging Harian" : "Daily Variable Packaging Unit Price"} | Avg: ${fmtRp(drCtx.avgPackPerRoll)} / Roll`);
  const pkBody = document.getElementById("hppPackBody");
  if (pkBody) {
    pkBody.innerHTML = drCtx.packagingRows.map((p, idx) => `<tr><td><strong>${escapeHtml(p.product)}</strong></td><td class="num"><input type="number" class="input-table sm" data-pack-prod="${idx}" data-pack-field="rollsPerCarton" value="${p.rollsPerCarton}" min="1" step="1" /></td><td class="num"><input type="number" class="input-table" data-pack-prod="${idx}" data-pack-field="cartonPrice" value="${p.cartonPrice}" min="0" step="500" /></td><td class="num"><input type="number" class="input-table" data-pack-prod="${idx}" data-pack-field="corePrice" value="${p.corePrice}" min="0" step="100" /></td><td class="num">${fmtRp(p.cartonPerRoll)}</td><td class="num"><strong>${fmtRp(p.totalPackPerRoll)}</strong></td></tr>`).join("");
    pkBody.querySelectorAll("[data-pack-prod]").forEach((el) => {
      const idx = parseInt(el.dataset.packProd, 10), field = el.dataset.packField, prodName = drCtx.packagingRows[idx]?.product;
      if (!prodName) return;
      const applyPack = () => { if (!state.hpp.packagingByProduct[prodName]) state.hpp.packagingByProduct[prodName] = { rollsPerCarton: 6, cartonPrice: 12000, corePrice: 2200, deliveryRollsMo: 5000 }; state.hpp.packagingByProduct[prodName][field] = Math.max(field === "rollsPerCarton" ? 1 : 0, parseFloat(el.value) || 0); };
      el.addEventListener("input", () => { applyPack(); updateHppLiveNumbers(true); });
      el.addEventListener("change", () => { applyPack(); renderHppPage(); scheduleSaveConfigToFirebase(`Packaging ${prodName}`, false, "exec"); });
    });
  }
  const pkFoot = document.getElementById("hppPackFoot");
  if (pkFoot) pkFoot.innerHTML = `<tr><td>AVERAGE PACKAGING PRICE</td><td class="num">—</td><td class="num">—</td><td class="num">—</td><td class="num">—</td><td class="num">${fmtRp(drCtx.avgPackPerRoll)} / Roll</td></tr>`;
}

function updateHppLiveNumbers(skipSubModuleRebuild = false) {
  const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L;
  const calc = calcFohAndHpp(state.activeLayerKey, activeForm);
  calc.rows.forEach((r, idx) => {
    const moEl = document.getElementById(`hppFohMo_${idx}`), hrEl = document.getElementById(`hppFohHr_${idx}`);
    if (moEl && !r.editMoneyKey) moEl.textContent = fmtRp(r.mo);
    if (hrEl) hrEl.textContent = fmtRp(r.hr);
  });
  const fohFoot = document.getElementById("hppFohFoot");
  if (fohFoot) fohFoot.innerHTML = `<tr><td>TOTAL ALL COST REFERENCE (DAILY + FIXED)</td><td>—</td><td class="num">${fmtRp(calc.totalMo)}</td><td class="num">${fmtRp(calc.totalHr)}</td><td>Daily: ${fmtRp(calc.totalDailyMo)} | Fixed: ${fmtRp(calc.totalFixedMo)}</td></tr>`;
  if (!skipSubModuleRebuild) renderHppSubModules(calc);
  renderHppPriceHistoryTable();
  updateSimTechnicalOutputs(); renderMarketingCalcPage(); renderElectricityCostPage(); renderDashboard(); renderCostReportPage(); renderExecCostReportPage();
}

function renderHppPage() {
  const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L;
  const calc = calcFohAndHpp(state.activeLayerKey, activeForm);
  renderHppPriceHistoryTable();

  const resinBody = document.getElementById("hppResinBody");
  if (resinBody) resinBody.innerHTML = RESIN_LIST.map((r) => `<tr><td><strong>${escapeHtml(r.name)}</strong></td><td class="num"><input type="number" class="input-table wide" data-resin-key="${r.key}" value="${r.price}" step="100" /></td></tr>`).join("");

  const renderRowHtml = (r, idx) => {
    const badge = r.group === "DAILY" ? `<span class="pill pill-info">DAILY (Variable)</span>` : r.group === "FIXED_PROD" ? `<span class="pill pill-success">FIXED (Prod. Dept)</span>` : `<span class="pill pill-burgundy">FIXED (Executive All-Lines)</span>`;
    const btnHtml = r.tabLink ? ` <button type="button" class="btn-ghost btn-sm" data-jump-foh="${r.tabLink}" style="margin-left:6px;">Configure</button>` : r.pageJump ? ` <button type="button" class="btn-burgundy-ghost btn-sm" data-jump-page="${r.pageJump}" style="margin-left:6px;">Open BBK</button>` : "";
    return `<tr><td><strong>${r.name}</strong>${btnHtml}</td><td>${badge}</td><td class="num" id="hppFohMo_${idx}">${r.editMoneyKey ? `<input type="number" class="input-table wide" data-hpp-key="${r.editMoneyKey}" value="${r.mo}" step="500000" />` : fmtRp(r.mo)}</td><td class="num" id="hppFohHr_${idx}">${fmtRp(r.hr)}</td><td class="wrap-col">${r.note}</td></tr>`;
  };
  const fohBody = document.getElementById("hppFohBody");
  if (fohBody) {
    fohBody.innerHTML = `<tr class="foh-group-row"><td colspan="5">A. DAILY VARIABLE COSTS — Compared vs Product Tonnage (Rp/kg)</td></tr>` +
      calc.dailyRows.map((r, i) => renderRowHtml(r, i)).join("") +
      `<tr class="foh-group-row"><td colspan="5">B. FIXED MONTHLY COSTS — Production Dept vs Factory All-Lines</td></tr>` +
      calc.fixedRows.map((r, i) => renderRowHtml(r, calc.dailyRows.length + i)).join("");
  }
  const fohFoot = document.getElementById("hppFohFoot");
  if (fohFoot) fohFoot.innerHTML = `<tr><td>TOTAL ALL COST REFERENCE (DAILY + FIXED)</td><td>—</td><td class="num">${fmtRp(calc.totalMo)}</td><td class="num">${fmtRp(calc.totalHr)}</td><td>Daily: ${fmtRp(calc.totalDailyMo)} | Fixed: ${fmtRp(calc.totalFixedMo)}</td></tr>`;

  renderHppSubModules(calc);
  document.querySelectorAll("[data-jump-foh]").forEach((btn) => btn.addEventListener("click", () => switchFohTab(btn.dataset.jumpFoh)));
  document.querySelectorAll("[data-jump-page]").forEach((btn) => btn.addEventListener("click", () => navigateToPage(btn.dataset.jumpPage)));
  document.querySelectorAll("[data-resin-key]").forEach((el) => {
    el.addEventListener("input", () => { const target = RESIN_LIST.find((r) => r.key === el.dataset.resinKey); if (target) target.price = parseFloat(el.value) || 0; updateHppLiveNumbers(true); });
    el.addEventListener("change", () => { const target = RESIN_LIST.find((r) => r.key === el.dataset.resinKey); if (target) target.price = parseFloat(el.value) || 0; scheduleSaveConfigToFirebase("Raw Material Price", false, "exec"); refreshAllCalculatedViews(); });
  });
  document.querySelectorAll("[data-hpp-key]").forEach((el) => {
    el.addEventListener("input", () => { state.hpp[el.dataset.hppKey] = parseFloat(el.value) || 0; updateHppLiveNumbers(true); });
    el.addEventListener("change", () => { state.hpp[el.dataset.hppKey] = parseFloat(el.value) || 0; scheduleSaveConfigToFirebase("Fixed Monthly FOH", false, "exec"); updateHppLiveNumbers(false); });
  });
}

function switchFohTab(tabKey) {
  state.fohTab = tabKey;
  document.querySelectorAll("#hppFohTabs .pill-tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.fohTab === tabKey));
  const map = { summary: "hppFohPanelSummary", power: "hppFohPanelPower", direct: "hppFohPanelDirect", indirect: "hppFohPanelIndirect", packaging: "hppFohPanelPack" };
  Object.entries(map).forEach(([k, id]) => document.getElementById(id)?.classList.toggle("active", k === tabKey));
}

/* ============================================================================
   FORMULA CATALOG + OPERATOR MIXER GUIDE MODAL (LAYER A/B/C & 1 SHIFT 100%)
============================================================================ */
function renderDatabaseQc() {
  const catFilter = document.getElementById("dbCategoryFilter")?.value || "ALL", layerFilter = document.getElementById("dbLayerFilter")?.value || "ALL", q = (document.getElementById("dbSearch")?.value || "").toLowerCase();
  const rows = getAllCatalogCalculations().filter((d) => (catFilter === "ALL" || d.category === catFilter) && (layerFilter === "ALL" || d.layerLabel === layerFilter) && (!q || d.name.toLowerCase().includes(q) || d.category.toLowerCase().includes(q) || d.layerLabel.toLowerCase().includes(q)));
  document.getElementById("catalogSubtitle").textContent = `${rows.length} ${state.lang === "id" ? "formula standar industri & kustom — setiap tambah/edit nama otomatis sinkron ke Database Barcode SUR-...-3L / -5L (1–6 Roll)" : "industrial & custom formulas — auto-syncs Barcode SUR-...-3L / -5L (1–6 Rolls)"}`;
  document.getElementById("dbRecipeBody").innerHTML = !rows.length
    ? `<tr><td colspan="16" class="table-empty">${state.lang === "id" ? "Tidak ada formula yang cocok." : "No formulas match the selected filter."}</td></tr>`
    : rows.map((d) => `<tr>
        <td><span class="pill ${getCategoryPillClass(d.category)}">${escapeHtml(d.category)}</span></td>
        <td><strong>${escapeHtml(d.name)}</strong></td>
        <td><span class="pill ${d.layerKey === "3L" ? "pill-burgundy" : "pill-info"}">${escapeHtml(d.layerLabel)}</span></td>
        <td><span class="pill pill-neutral">${escapeHtml(d.source)}</span></td>
        <td class="num"><strong>${fmtPct(d.calc.wMap.c4 || 0)}</strong></td>
        <td class="num"><strong>${fmtPct(d.calc.wMap.mlldpe || 0)}</strong></td>
        <td class="num">${fmtPct(d.calc.wMap.cling || 0)}</td>
        <td class="num">${fmtPct(d.calc.wMap.filler || 0)}</td>
        <td class="num">${fmtNum(d.calc.density, 3)}</td>
        <td class="num">${d.calc.qc.optStretch}%</td>
        <td class="num">${d.calc.qc.elongation}%</td>
        <td class="num">${d.calc.qc.tensile} N</td>
        <td class="num">${d.calc.qc.dart} N</td>
        <td class="num">${d.calc.qc.puncture} N</td>
        <td class="num">${d.calc.qc.peelCling} N</td>
        <td><div class="action-group">
          <button type="button" class="btn-info-ghost btn-sm" data-calc-catalog="${escapeHtml(d.id)}" title="Panduan Mixer Layer A, B, C">Mixer / Layer</button>
          <button type="button" class="btn-primary btn-sm" data-load-catalog="${escapeHtml(d.id)}">Load</button>
          <button type="button" class="btn-burgundy-ghost btn-sm" data-rename-catalog="${escapeHtml(d.id)}">Edit</button>
          <button type="button" class="btn-danger-ghost btn-sm" data-delete-catalog="${escapeHtml(d.id)}">Del</button>
        </div></td>
      </tr>`).join("");

  document.querySelectorAll("[data-calc-catalog]").forEach((btn) => btn.addEventListener("click", () => {
    const item = state.catalog.find((c) => c.id === btn.dataset.calcCatalog);
    if (item) openUnifiedBonFormulaModal({ source: "CATALOG", catalogItem: item });
  }));
  document.querySelectorAll("[data-rename-catalog]").forEach((btn) => btn.addEventListener("click", () => openRenameCatalogModal(btn.dataset.renameCatalog)));
  document.querySelectorAll("[data-load-catalog]").forEach((btn) => btn.addEventListener("click", () => {
    const item = state.catalog.find((c) => c.id === btn.dataset.loadCatalog); if (!item) return;
    state.activeLayerKey = item.layerKey; const formObj = item.layerKey === "3L" ? state.form3L : state.form5L;
    formObj.category = item.category || inferCategoryFromName(item.name); formObj.recipe = item.name;
    if (Array.isArray(item.shares) && item.shares.length === 3) formObj.shares = [...item.shares];
    if (item.thickness) formObj.thickness = Number(item.thickness) || formObj.thickness;
    if (item.lineSpeed) formObj.lineSpeed = Math.min(MAX_LINE_SPEED_MPM, Number(item.lineSpeed) || 150);
    formObj.custom = cloneMatrix(item.matrix); state.modifyUnlocked[item.layerKey] = false;
    const ctnInp = document.getElementById("simBonRollsPerCarton");
    if (ctnInp) ctnInp.value = String(getDefaultStdRollsForCategory(formObj.category));
    syncStaticInputsFromState(); refreshAllCalculatedViews();
    scheduleSaveConfigToFirebase(`Load Formula "${item.name}"`, false, "public");
    navigateToPage("page-simulasi");
    showToast("success", "Formula Dimuat", `"${item.name}" siap disimulasikan.`);
  }));
  document.querySelectorAll("[data-delete-catalog]").forEach((btn) => btn.addEventListener("click", () => openDeleteCatalogModal(btn.dataset.deleteCatalog)));
}

/* OPERATOR MIXER GUIDE MODAL — SETTING LAYER A/B/C & KEBUTUHAN 1 SHIFT (100%) */
function openUnifiedBonFormulaModal(opts = {}) {
  const isSpk = opts.source === "SPK";
  let ctx = null;

  if (isSpk) {
    const spk = (document.getElementById("mrSpk")?.value || document.getElementById("mrJobOrder")?.value || "").trim();
    if (!spk) {
      showToast("warning", "SPK Belum Dipilih", "Pilih SPK aktif PPIC terlebih dahulu di bagian 1 untuk melihat Panduan Formula Mixer.");
      return;
    }
    const joRaw = state.ppicJobOrders.find((j) => j.spk === spk);
    const jo = joRaw ? normalizeJobOrder(joRaw) : null;
    const product = jo?.product || (document.getElementById("mrProduct")?.value || PRODUCT_CATALOG[0]);
    const layerKey = normalizeLayerKey(jo?.layer || "3L");
    const lineName = document.getElementById("mrLine")?.value || jo?.line || "Line 1";
    const shiftNum = parseInt(document.getElementById("mrShift")?.value, 10) || 1;
    const timeStart = document.getElementById("mrTimeStart")?.value || "07:00";
    const timeEnd = document.getElementById("mrTimeEnd")?.value || "15:00";
    const scheduledMin = calcShiftDurationMinutes(timeStart, timeEnd);
    const scheduledHr = scheduledMin / 60;

    const micron = parseFloat(document.getElementById("mrThickness")?.value) || jo?.micron || parseMicronFromProduct(product);
    const width = parseFloat(document.getElementById("mrWidth")?.value) || jo?.width || 500;
    const length = parseFloat(document.getElementById("mrLength")?.value) || jo?.length || 300;
    const gross = parseFloat(document.getElementById("mrGross")?.value) || jo?.grossRoll || 2.0;
    const core = parseFloat(document.getElementById("mrCore")?.value) || jo?.coreRoll || 0.35;
    const netPerRoll = Math.max(0.05, gross - core);
    const targetSpkRolls = jo ? jo.qtyRolls : (parseInt(document.getElementById("mrTargetRolls")?.value, 10) || 600);
    const info = jo ? computeJobOrderStatus(jo) : { shortageRolls: targetSpkRolls, drProdRolls: 0 };
    const remSpkRolls = info.shortageRolls > 0 ? info.shortageRolls : targetSpkRolls;

    const dyn = calcDynamicTargetForLog({ line: lineName, product, thickness: micron, width, length, gross, core, timeStart, timeEnd, runtime: scheduledMin, qty: 0 });
    const shiftMax100Rolls = Math.max(1, Math.round((dyn.cap100KgHr * scheduledHr) / netPerRoll));
    const recommendedShiftRolls = Math.min(remSpkRolls, shiftMax100Rolls);

    const catalogItem = findCatalogMatchForProduct(product, layerKey) || getAllCatalogCalculations()[0];
    ctx = {
      isSpk: true, spk, customer: jo?.customer || "-", product, layerKey,
      lineName, shiftNum, timeStart, timeEnd, scheduledMin, scheduledHr,
      micron, width, length, gross, core, netPerRoll,
      targetSpkRolls, remSpkRolls, prevRolls: info.drProdRolls || 0,
      cap100KgHr: dyn.cap100KgHr, shiftMax100Rolls, recommendedShiftRolls, catalogItem
    };

    activeUbfMode = "shift";
    document.getElementById("ubfModalTitle").textContent = `Panduan Formula Mixer & Kebutuhan 1 Shift — ${spk} (${lineName} S${shiftNum})`;
    document.getElementById("ubfActiveRolls").value = String(recommendedShiftRolls);
    document.getElementById("ubfBatchKg").value = String(Math.round(recommendedShiftRolls * netPerRoll));
    document.getElementById("ubfWastePct").value = "0";
  } else {
    const item = opts.catalogItem;
    if (!item) { showToast("warning", "Formula Tidak Ditemukan", "Pilih formula dari Katalog Formula."); return; }
    const product = item.name;
    const layerKey = normalizeLayerKey(item.layerKey);
    const lineName = "Line 1";
    const micron = Number(item.thickness) || 12;
    const width = 500;
    const length = micron >= 20 ? 1500 : 300;
    const core = micron >= 20 ? 1.2 : (micron <= 12 ? 0.35 : 0.5);
    const dens = getProductDensityForSpec(product, layerKey);
    const netPerRoll = Math.max(0.05, (micron * width * length * dens) / 1000000);
    const gross = +(netPerRoll + core).toFixed(2);
    const dyn = calcDynamicTargetForLog({ line: lineName, product, thickness: micron, width, length, gross, core, timeStart: "07:00", timeEnd: "15:00", runtime: 480, qty: 0 });
    const shiftMax100Rolls = Math.max(1, Math.round((dyn.cap100KgHr * 8) / netPerRoll));

    ctx = {
      isSpk: false, spk: "-", customer: "Simulasi Katalog", product, layerKey,
      lineName, shiftNum: 1, timeStart: "07:00", timeEnd: "15:00", scheduledMin: 480, scheduledHr: 8,
      micron, width, length, gross, core, netPerRoll,
      targetSpkRolls: shiftMax100Rolls, remSpkRolls: shiftMax100Rolls, prevRolls: 0,
      cap100KgHr: dyn.cap100KgHr, shiftMax100Rolls, recommendedShiftRolls: shiftMax100Rolls, catalogItem: item
    };

    activeUbfMode = "shift";
    document.getElementById("ubfModalTitle").textContent = `Panduan Formula Mixer & Simulasi Layer — ${product} (${layerKey})`;
    document.getElementById("ubfActiveRolls").value = String(shiftMax100Rolls);
    document.getElementById("ubfBatchKg").value = "1000";
    document.getElementById("ubfWastePct").value = "0";
  }

  activeUbfContext = ctx;
  ["ubfMicron", "ubfWidth", "ubfLength"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.readOnly = ctx.isSpk;
    el.classList.toggle("locked-cell", ctx.isSpk);
  });
  document.getElementById("ubfMicron").value = String(ctx.micron);
  document.getElementById("ubfWidth").value = String(ctx.width);
  document.getElementById("ubfLength").value = String(ctx.length);

  renderUnifiedBonFormulaModal();
  document.getElementById("unifiedBonFormulaModal").classList.add("open");
}

function closeUnifiedBonFormulaModal() {
  document.getElementById("unifiedBonFormulaModal")?.classList.remove("open");
}

function setUbfMode(newMode) {
  if (!activeUbfContext) return;
  activeUbfMode = newMode;
  const rollsEl = document.getElementById("ubfActiveRolls");
  if (newMode === "shift" && rollsEl) rollsEl.value = String(activeUbfContext.recommendedShiftRolls);
  else if (newMode === "spk" && rollsEl) rollsEl.value = String(activeUbfContext.remSpkRolls);
  renderUnifiedBonFormulaModal();
}

function computeUnifiedBonFormulaData() {
  const ctx = activeUbfContext;
  if (!ctx) return null;

  const item = ctx.catalogItem;
  const lk = normalizeLayerKey(item?.layerKey || ctx.layerKey);
  const baseForm = lk === "5L" ? state.form5L : state.form3L;
  const shares = Array.isArray(item?.shares) && item.shares.length === 3 ? [...item.shares] : [...baseForm.shares];
  const tempForm = { ...baseForm, recipe: item?.name || ctx.product, shares, custom: cloneMatrix(item?.matrix || MARKET_FORMULA_PRESETS[0].matrix), batchKg: 1000 };
  const wasUnl = state.modifyUnlocked[lk];
  state.modifyUnlocked[lk] = false;
  const f = calcFormulation(lk, tempForm, tempForm.recipe);
  state.modifyUnlocked[lk] = wasUnl;

  const micron = Math.max(8, parseFloat(document.getElementById("ubfMicron")?.value) || ctx.micron);
  const width = Math.max(50, parseFloat(document.getElementById("ubfWidth")?.value) || ctx.width);
  const length = Math.max(50, parseFloat(document.getElementById("ubfLength")?.value) || ctx.length);
  const netPerRoll = ctx.isSpk ? ctx.netPerRoll : Math.max(0.05, (micron * width * length * f.density) / 1000000);
  const wastePct = Math.min(25, Math.max(0, parseFloat(document.getElementById("ubfWastePct")?.value) || 0));
  const wasteFactor = wastePct < 99 ? (1 / (1 - wastePct / 100)) : 1;

  const dyn = calcDynamicTargetForLog({
    line: ctx.lineName, product: ctx.product, thickness: micron, width, length,
    gross: netPerRoll + ctx.core, core: ctx.core, timeStart: ctx.timeStart, timeEnd: ctx.timeEnd, runtime: ctx.scheduledMin, qty: 0
  });
  ctx.shiftMax100Rolls = Math.max(1, Math.round((dyn.cap100KgHr * ctx.scheduledHr) / netPerRoll));
  ctx.recommendedShiftRolls = ctx.isSpk ? Math.min(ctx.remSpkRolls, ctx.shiftMax100Rolls) : ctx.shiftMax100Rolls;

  let activeRolls = 0, activeNettKg = 0;
  if (activeUbfMode === "kg") {
    activeNettKg = Math.max(10, parseFloat(document.getElementById("ubfBatchKg")?.value) || 1000);
    activeRolls = Math.max(1, Math.ceil(activeNettKg / netPerRoll));
  } else {
    activeRolls = Math.max(1, parseInt(document.getElementById("ubfActiveRolls")?.value, 10) || ctx.recommendedShiftRolls);
    activeNettKg = activeRolls * netPerRoll;
  }
  const activeGrossFilmKg = activeNettKg * wasteFactor;
  const fullSpkRolls = ctx.isSpk ? ctx.remSpkRolls : activeRolls;
  const fullSpkGrossFilmKg = fullSpkRolls * netPerRoll * wasteFactor;

  const rmRows = f.items.map((it) => {
    const pct = it.weighted || 0;
    const needA = activeGrossFilmKg * (it.fracA || 0);
    const needB = activeGrossFilmKg * (it.fracB || 0);
    const needC = activeGrossFilmKg * (it.fracC || 0);
    const needTotal = activeGrossFilmKg * pct;
    return {
      key: it.key, name: it.name,
      aPct: it.a || 0, bPct: it.b || 0, cPct: it.c || 0, pct,
      needA, needB, needC, needTotal, sacks: needTotal / 25
    };
  });

  const cat = inferCategoryFromName(ctx.product);
  const ctnCfg = (state.cartonDb || []).find((c) => c.product.toLowerCase() === ctx.product.toLowerCase() && normalizeLayerKey(c.layerKey) === lk)
    || (state.cartonDb || []).find((c) => c.product.toLowerCase() === ctx.product.toLowerCase());
  const rollsPerCarton = Math.max(1, Number(ctnCfg?.stdRolls) || getDefaultStdRollsForCategory(cat));

  return {
    ctx, lk, shares, f, micron, width, length, netPerRoll, wastePct, dyn,
    activeRolls, activeNettKg, activeGrossFilmKg, fullSpkRolls, fullSpkGrossFilmKg,
    rmRows, rollsPerCarton,
    coreActive: activeRolls, cartonActive: Math.ceil(activeRolls / rollsPerCarton),
    coreFullSpk: fullSpkRolls, cartonFullSpk: Math.ceil(fullSpkRolls / rollsPerCarton),
    totA: rmRows.reduce((s, r) => s + r.needA, 0),
    totB: rmRows.reduce((s, r) => s + r.needB, 0),
    totC: rmRows.reduce((s, r) => s + r.needC, 0)
  };
}

function renderUnifiedBonFormulaModal() {
  const d = computeUnifiedBonFormulaData();
  if (!d) return;
  const ctx = d.ctx;
  const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

  document.getElementById("btnUbfModeShift")?.classList.toggle("active", activeUbfMode === "shift");
  document.getElementById("btnUbfModeSpk")?.classList.toggle("active", activeUbfMode === "spk");
  document.getElementById("btnUbfModeKg")?.classList.toggle("active", activeUbfMode === "kg");
  const rWrap = document.getElementById("ubfRollsWrap"), kWrap = document.getElementById("ubfKgWrap");
  if (rWrap) rWrap.style.display = activeUbfMode === "kg" ? "none" : "";
  if (kWrap) kWrap.style.display = activeUbfMode === "kg" ? "" : "none";

  const rollsLbl = document.getElementById("ubfRollsLabel");
  if (rollsLbl) {
    rollsLbl.textContent = activeUbfMode === "shift"
      ? `Target 100% Shift ${ctx.shiftNum} (${fmtNum(ctx.scheduledHr, 1)} jam — Roll)`
      : (ctx.isSpk ? "Full Sisa SPK (Roll)" : "Total Simulasi (Roll)");
  }

  const prevEl = document.getElementById("ubfNettRollPreview");
  if (prevEl) prevEl.value = `${fmtNum(d.netPerRoll, 2)} kg/R`;
  setT("ubfDensityPill", `Density: ${fmtNum(d.f.density, 3)} | Share A/B/C: ${d.shares.map((s) => fmtPct(s, 0)).join("/")}`);

  const hdr = document.getElementById("ubfHeaderStrip");
  if (hdr) {
    hdr.innerHTML = `<div class="sj-sum-grid">
      <div><small>${ctx.isSpk ? "SPK & Customer:" : "Mode:"}</small> <strong>${ctx.isSpk ? `${escapeHtml(ctx.spk)} — ${escapeHtml(ctx.customer)}` : "Simulasi Katalog Formula"}</strong></div>
      <div><small>Produk &amp; Formula:</small> <strong>${escapeHtml(ctx.product)} (${d.lk})</strong></div>
      <div><small>Kapasitas 100% Mesin:</small> <strong>${escapeHtml(ctx.lineName)} — ${fmtNum(d.dyn.cap100KgHr, 1)} kg/jam (≈ ${fmtNum(ctx.shiftMax100Rolls)} Roll / Shift)</strong></div>
      <div><small>Pengadaan Bahan:</small> <strong>Pengebonan ke gudang dilakukan oleh PPIC/Gudang per 1 hari (4 shift, bulat Sak 25 kg)</strong></div>
    </div>`;
  }

  setT("ubfHubShiftTitle", activeUbfMode === "shift" ? `KEBUTUHAN 1 SHIFT (TARGET 100%)` : activeUbfMode === "spk" ? "KEBUTUHAN FULL SISA SPK" : "KEBUTUHAN BATCH MIXER");
  setT("ubfShiftResinVal", `${fmtNum(d.activeGrossFilmKg, 1)} kg`);
  setT("ubfShiftResinSub", `Setara ±${fmtNum(d.activeGrossFilmKg / 25, 1)} Sak (25 kg)`);
  setT("ubfShiftRollsVal", `${fmtNum(d.activeRolls)} Roll`);
  setT("ubfShiftBpSub", `Core: ${fmtNum(d.coreActive)} pcs | Karton: ${fmtNum(d.cartonActive)} Box`);

  setT("ubfSpkRollsVal", `${fmtNum(d.fullSpkRolls)} Roll`);
  setT("ubfSpkEstSub", `Order ${fmtNum(ctx.targetSpkRolls)} R • Sisa ±${fmtNum(d.fullSpkRolls / Math.max(1, ctx.shiftMax100Rolls), 1)} Shift`);
  setT("ubfSpkResinVal", `${fmtNum(d.fullSpkGrossFilmKg, 1)} kg`);
  setT("ubfSpkResinSub", `Share Layer A/B/C: ${d.shares.map((s) => fmtPct(s, 0)).join(" / ")}`);

  const noteBar = document.getElementById("ubfShiftNoteBar");
  if (noteBar) {
    noteBar.innerHTML = `<span><strong>Panduan Operator Mixer:</strong> Campur bahan sesuai persen (%) dan kg masing-masing Layer A, B, dan C di tabel bawah. Pengebonan bahan ke gudang dilakukan PPIC/Gudang setiap Shift 1 (paket 4 shift).</span><span class="pill pill-info">Target 100%: ${fmtNum(ctx.shiftMax100Rolls)} R/Shift</span>`;
  }

  const rmBody = document.getElementById("ubfRmBody"), rmFoot = document.getElementById("ubfRmFoot");
  if (rmBody) {
    rmBody.innerHTML = d.rmRows.map((r) => `<tr>
      <td><strong>${escapeHtml(r.name)}</strong></td>
      <td class="num col-sim-highlight"><span class="text-muted">${fmtPct(r.aPct, 0)}</span> | <strong>${fmtNum(r.needA, 1)} kg</strong></td>
      <td class="num col-sim-highlight"><span class="text-muted">${fmtPct(r.bPct, 0)}</span> | <strong>${fmtNum(r.needB, 1)} kg</strong></td>
      <td class="num col-sim-highlight"><span class="text-muted">${fmtPct(r.cPct, 0)}</span> | <strong>${fmtNum(r.needC, 1)} kg</strong></td>
      <td class="num"><span class="pill pill-burgundy">${fmtPct(r.pct, 1)}</span></td>
      <td class="num"><strong>${fmtNum(r.needTotal, 1)} kg</strong></td>
      <td class="num">${fmtNum(r.sacks, 1)} Sak</td>
    </tr>`).join("");
  }
  if (rmFoot) {
    rmFoot.innerHTML = `<tr>
      <td>TOTAL CAMPURAN MIXER</td>
      <td class="num col-sim-highlight"><strong>${fmtNum(d.totA, 1)} kg</strong> (${fmtPct(d.shares[0], 0)})</td>
      <td class="num col-sim-highlight"><strong>${fmtNum(d.totB, 1)} kg</strong> (${fmtPct(d.shares[1], 0)})</td>
      <td class="num col-sim-highlight"><strong>${fmtNum(d.totC, 1)} kg</strong> (${fmtPct(d.shares[2], 0)})</td>
      <td class="num">100,0%</td>
      <td class="num"><strong>${fmtNum(d.activeGrossFilmKg, 1)} kg</strong></td>
      <td class="num"><strong>${fmtNum(d.activeGrossFilmKg / 25, 1)} Sak</strong></td>
    </tr>`;
  }

  const bpBody = document.getElementById("ubfBpBody");
  if (bpBody) {
    bpBody.innerHTML = `
      <tr><td><strong>Paper Core (${fmtNum(ctx.core, 2)} kg/Roll)</strong></td><td>1 pcs / Roll</td><td class="num col-sim-highlight"><strong>${fmtNum(d.coreActive)} pcs</strong></td><td class="num">${fmtNum(d.coreFullSpk)} pcs</td></tr>
      <tr><td><strong>Karton Box (Isi ${d.rollsPerCarton} Roll/Box)</strong></td><td>1 Box / ${d.rollsPerCarton} Rolls</td><td class="num col-sim-highlight"><strong>${fmtNum(d.cartonActive)} Box</strong></td><td class="num">${fmtNum(d.cartonFullSpk)} Box</td></tr>
    `;
  }
}

function buildUnifiedBonWaText() {
  const d = computeUnifiedBonFormulaData();
  if (!d) return "";
  const ctx = d.ctx;
  const lines = [
    `*PANDUAN FORMULA MIXER (1 SHIFT) — PT. SURYA PACKAGING SENTOSA*`,
    ctx.isSpk ? `SPK / Line : *${ctx.spk}* (${ctx.lineName} — Shift ${ctx.shiftNum})` : `Simulasi : ${ctx.lineName}`,
    `Produk  : ${ctx.product} (${d.lk})`,
    `Target  : *${fmtNum(d.activeRolls)} Rolls* (${fmtNum(d.activeGrossFilmKg, 1)} kg) | Share A/B/C: ${d.shares.map((s) => fmtPct(s, 0)).join("/")}`,
    `--------------------------------`,
    `*SETTING CAMPURAN PER LAYER:*`
  ];
  d.rmRows.filter((r) => r.pct > 0).forEach((r) => {
    lines.push(`• ${r.name} (${fmtPct(r.pct, 1)}) = *${fmtNum(r.needTotal, 1)} kg*`);
    lines.push(`  Layer A (${fmtPct(r.aPct, 0)}): ${fmtNum(r.needA, 1)} kg | B (${fmtPct(r.bPct, 0)}): ${fmtNum(r.needB, 1)} kg | C (${fmtPct(r.cPct, 0)}): ${fmtNum(r.needC, 1)} kg`);
  });
  lines.push(`--------------------------------`);
  lines.push(`*Bahan Pembantu 1 Shift:* Core ${fmtNum(d.coreActive)} pcs | Karton ${fmtNum(d.cartonActive)} Box`);
  return lines.join("\n");
}

/* ============================================================================
   OPERATOR DAILY REPORT — FORM SIMPEL TANPA ISI 0, REVIEW & FORMAT WA BARU
============================================================================ */
function syncDirectOpsAutoCount() {
  const opCount = Array.from(document.querySelectorAll("#mrOperatorList input[type='text']")).filter((i) => i.value.trim() !== "").length;
  const helperCount = Array.from(document.querySelectorAll("#mrHelperList input[type='text']")).filter((i) => i.value.trim() !== "").length;
  const coordCount = (document.getElementById("mrCoord")?.value || "").trim() ? 1 : 0;
  const setT = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = String(v); };
  setT("mrOpCount", opCount); setT("mrHelperCount", helperCount);
  const directEl = document.getElementById("mrDirectOps"); if (directEl) directEl.value = String(coordCount + opCount + helperCount);
}

function addCrewInputRow(listId, placeholder, value = "") {
  const list = document.getElementById(listId); if (!list) return;
  const row = document.createElement("div"); row.className = "crew-row";
  row.innerHTML = `<input type="text" class="manual-input" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(value)}" /><button type="button" class="crew-remove-btn" title="Remove">&times;</button>`;
  row.querySelector("input").addEventListener("input", syncDirectOpsAutoCount);
  row.querySelector(".crew-remove-btn").addEventListener("click", () => { row.remove(); syncDirectOpsAutoCount(); });
  list.appendChild(row); syncDirectOpsAutoCount();
}

function setCrewListValues(listId, placeholder, values) {
  const list = document.getElementById(listId); if (!list) return; list.innerHTML = "";
  (Array.isArray(values) && values.length ? values : [""]).forEach((v) => addCrewInputRow(listId, placeholder, v));
}

function collectCrewListValues(listId) {
  return Array.from(document.querySelectorAll(`#${listId} input[type='text']`)).map((i) => i.value.trim()).filter(Boolean);
}

function validateOperatorTimeBalance() {
  const tStart = document.getElementById("mrTimeStart")?.value || "07:00";
  const tEnd = document.getElementById("mrTimeEnd")?.value || "15:00";
  const scheduledMin = calcShiftDurationMinutes(tStart, tEnd);

  const dispEl = document.getElementById("mrScheduledMinDisplay");
  if (dispEl) dispEl.value = `${scheduledMin} mnt`;

  const runtime = Math.max(0, parseInt(document.getElementById("mrRuntime")?.value, 10) || 0);
  const procLt = Math.max(0, parseInt(document.getElementById("mrProcLt")?.value, 10) || 0);
  const coLt = Math.max(0, parseInt(document.getElementById("mrCoLt")?.value, 10) || 0);
  const maintDt = Math.max(0, parseInt(document.getElementById("mrMaintDt")?.value, 10) || 0);
  const otherDt = Math.max(0, parseInt(document.getElementById("mrOtherDt")?.value, 10) || 0);

  const lostTotal = procLt + coLt + maintDt + otherDt;
  const usedMin = runtime + lostTotal;
  const diff = usedMin - scheduledMin;
  const valid = scheduledMin > 0 && diff === 0;

  const bar = document.getElementById("mrTimeBalanceBar");
  const txt = document.getElementById("mrTimeBalanceText");
  const badge = document.getElementById("mrTimeBalanceBadge");

  if (bar) { bar.classList.toggle("is-valid", valid); bar.classList.toggle("is-invalid", !valid); }
  if (txt) {
    if (valid) txt.textContent = `Menit Klop: Runtime (${runtime}) + Lost Time & DT (${lostTotal}) = ${usedMin} mnt / Target Durasi (${tStart}–${tEnd}): ${scheduledMin} mnt`;
    else if (diff < 0) txt.textContent = `Belum Klop (Kurang ${Math.abs(diff)} mnt): Runtime (${runtime}) + Lost Time & DT (${lostTotal}) = ${usedMin} mnt dari target ${scheduledMin} mnt (${tStart}–${tEnd}).`;
    else txt.textContent = `Melebihi Durasi (+${diff} mnt): Runtime (${runtime}) + Lost Time & DT (${lostTotal}) = ${usedMin} mnt melebihi ${scheduledMin} mnt (${tStart}–${tEnd}).`;
  }
  if (badge) {
    badge.className = `pill ${valid ? "pill-success" : "pill-danger"}`;
    badge.textContent = valid ? "KLOP (0 mnt)" : (diff < 0 ? `KURANG ${Math.abs(diff)} mnt` : `LEBIH +${diff} mnt`);
  }

  return { valid, scheduledMin, runtime, procLt, coLt, maintDt, otherDt, lostTotal, usedMin, diff };
}

function autoFillOperatorRuntime() {
  const tStart = document.getElementById("mrTimeStart")?.value || "07:00";
  const tEnd = document.getElementById("mrTimeEnd")?.value || "15:00";
  const scheduledMin = calcShiftDurationMinutes(tStart, tEnd);
  const procLt = Math.max(0, parseInt(document.getElementById("mrProcLt")?.value, 10) || 0);
  const coLt = Math.max(0, parseInt(document.getElementById("mrCoLt")?.value, 10) || 0);
  const maintDt = Math.max(0, parseInt(document.getElementById("mrMaintDt")?.value, 10) || 0);
  const otherDt = Math.max(0, parseInt(document.getElementById("mrOtherDt")?.value, 10) || 0);
  const rtEl = document.getElementById("mrRuntime");
  if (rtEl) rtEl.value = String(Math.max(0, scheduledMin - (procLt + coLt + maintDt + otherDt)));
  validateOperatorTimeBalance();
}

function buildDailyReportWaText(r) {
  const norm = normalizeDailyReport(r);
  const jo = state.ppicJobOrders.find((j) => String(j.spk || "").trim().toUpperCase() === String(norm.spk || "").trim().toUpperCase());
  const customer = jo?.customer || "-";
  const dyn = calcDynamicTargetForLog(norm);
  const nettKg = dyn.actualNettKg;
  const wastePct = (nettKg + norm.waste) > 0 ? (norm.waste / (nettKg + norm.waste)) * 100 : 0;
  const wasteSupPct = (norm.qty + norm.wasteSupport) > 0 ? (norm.wasteSupport / (norm.qty + norm.wasteSupport)) * 100 : 0;
  const wasteSupPctStr = wasteSupPct === 0 ? "0 %" : `${fmtNum(wasteSupPct, 2)}%`;

  const availMin = Math.max(0, dyn.scheduledMin - norm.maintDt);

  const groupParts = [];
  if (norm.coord && norm.coord !== "-") groupParts.push(`${norm.coord}/_Karu_`);
  (norm.operators || []).forEach((op) => { if (op && op !== "-") groupParts.push(`${op}/_Operator_`); });
  (norm.helpers || []).forEach((hlp) => { if (hlp && hlp !== "-") groupParts.push(`${hlp}/_Helper_`); });
  const groupText = groupParts.length ? groupParts.join(", ") : "-";

  const snap = getCostSnapshotForDate(norm.date);
  const plnRate = Number(snap?.plnRate) || Number(state.hpp?.plnRate) || 1160;
  const kwhRealVal = norm.kwhReal !== null && Number.isFinite(Number(norm.kwhReal)) ? Number(norm.kwhReal) : null;
  const kwhRealStr = kwhRealVal !== null ? `${fmtNum(kwhRealVal, 1)} kWh` : "-";
  const elecRpKgStr = (kwhRealVal !== null && nettKg > 0) ? `${fmtRp((kwhRealVal * plnRate) / nettKg)} / kg` : "-";

  const targetRollRound = Math.round(dyn.scheduledTargetRolls);

  return [
    `*LAPORAN HASIL PRODUKSI SHIFT — PT. SURYA PACKAGING SENTOSA*`,
    ``,
    `•Tanggal  : *${formatReadableDate(norm.date, "id")} (${norm.date})*`,
    `•Line / Shift : *${norm.line} — Shift ${norm.shift} (${norm.timeStart} – ${norm.timeEnd} | ${dyn.scheduledMin} mnt)*`,
    `•Group (${norm.directOps} Orang): ${groupText}`,
    `--------------------------------`,
    `• No. SPK  : *${norm.spk}*`,
    `• Customer : ${customer}`,
    `• Produk   : ${norm.product}`,
    `• Spek     : ${norm.thickness} µm × ${norm.width} mm × ${fmtNum(norm.length)} m (Gross ${fmtNum(norm.gross, 2)} kg / Core ${fmtNum(norm.core, 2)} kg)`,
    `--------------------------------`,
    `• EFF Mesin      : *${fmtPct(dyn.efficiencyPct, 1)}* (${fmtNum(norm.qty)} Rolls / ${fmtNum(nettKg, 1)} kg | Target ${fmtNum(dyn.targetPct, 0)}%: ${fmtNum(targetRollRound)} Rolls / ${fmtNum(dyn.scheduledTargetKg, 1)} kg)`,
    `• Availability     : *${fmtPct(dyn.availabilityPct, 1)}* (${availMin} Menit)`,
    `• Performance : *${fmtPct(dyn.performancePct, 1)}* (${norm.runtime} Menit)`,
    `--------------------------------`,
    `*WASTE & REJECT:*`,
    `• Waste Resin             : *${fmtNum(norm.waste, 1)} kg (${fmtNum(wastePct, 2)}%)*`,
    `• Waste Core/Karton : *${fmtNum(norm.wasteSupport)} pcs (${wasteSupPctStr})*`,
    `--------------------------------`,
    `*LISTRIK MESIN:*`,
    `• Pemakaian Real : *${kwhRealStr}* (*${elecRpKgStr}*)`,
    `--------------------------------`,
    `*Kendala / Catatan:* ${norm.problem || "Normal operation"}`
  ].join("\n");
}

const GAS_WA_CONFIG = {
  proxyUrl: "https://script.google.com/macros/s/AKfycbwcsuZZ3T6I20BhifMAYtJ1_p_vTdtuPDkP4U7DBR2dxKlHlE1y5uzMiZW3YlRtSvcI/exec",
  groupId: "120363414888179030@g.us",
  autoSendOnSave: true
};

async function sendWhatsAppViaFonnte(message, targetOverride = null) {
  const target = targetOverride || GAS_WA_CONFIG.groupId;
  try {
    const res = await fetch(GAS_WA_CONFIG.proxyUrl, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ target, message })
    });
    const text = await res.text();
    let data = {};
    try { data = JSON.parse(text); } catch (_) {}

    if (res.ok && data.status !== false) {
      showToast("success", "WhatsApp Terkirim (Fonnte)", "Laporan produksi berhasil dikirim otomatis ke Grup WA.");
      return { ok: true, data };
    }
    const reason = data.reason || data.detail || text || `HTTP ${res.status}`;
    console.warn("Fonnte rejected:", reason, data);
    showToast("warning", "WA Fonnte Gagal", `Data aman di Firebase, tetapi Fonnte menolak: ${reason}`, 7500);
    return { ok: false, reason };
  } catch (err) {
    console.error("GAS WA proxy error:", err);
    showToast("warning", "WA Gagal Terkirim", `Data aman di Firebase, namun koneksi proxy WA bermasalah: ${err.message}`, 7500);
    return { ok: false, reason: err.message };
  }
}


function copyTextToClipboard(text, successMsg) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(
      () => showToast("success", "Berhasil Disalin", successMsg),
      () => { window.prompt("Salin teks berikut (Ctrl+C):", text); }
    );
  } else window.prompt("Salin teks berikut (Ctrl+C):", text);
}

function refreshOperatorPrevKwh() {
  const line = document.getElementById("mrLine")?.value || "Line 1";
  const editId = document.getElementById("mrEditId")?.value || null;
  const editIdx = document.getElementById("mrEditIdx")?.value;
  const prevEnd = getPreviousKwhEndForLine(line, editId, editIdx !== "" ? editIdx : null);
  const sEl = document.getElementById("mrKwhStart");
  if (sEl) sEl.value = prevEnd > 0 ? prevEnd : 0;
  syncOperatorKwhCalc();
}

function syncOperatorKwhCalc() {
  const sEl = document.getElementById("mrKwhStart"), eEl = document.getElementById("mrKwhEnd"), rEl = document.getElementById("mrKwhReal"), hint = document.getElementById("mrKwhHint");
  const isId = state.lang === "id";
  const sVal = parseFloat(sEl?.value) || 0;
  const eRaw = eEl?.value ?? "";
  if (eRaw === "") {
    if (rEl) rEl.value = "";
    if (hint) hint.textContent = t("dr_kwh_hint");
    return;
  }
  const eVal = parseFloat(eRaw);
  if (!Number.isFinite(eVal)) return;
  if (eVal >= sVal) {
    const diff = +(eVal - sVal).toFixed(2);
    if (rEl) rEl.value = diff;
    if (hint) hint.textContent = isId
      ? `kWh Real Terhitung: ${fmtNum(diff, 1)} kWh (${fmtNum(eVal, 1)} − ${fmtNum(sVal, 1)}). Tersinkron ke Analisa Empiris Listrik.`
      : `Computed kWh Real: ${fmtNum(diff, 1)} kWh (${fmtNum(eVal, 1)} − ${fmtNum(sVal, 1)}).`;
  } else {
    if (rEl) rEl.value = 0;
    if (hint) hint.textContent = isId
      ? `kWh Akhir (${fmtNum(eVal, 1)}) lebih kecil dari kWh laporan sebelumnya (${fmtNum(sVal, 1)}) — periksa meteran.`
      : `End kWh (${fmtNum(eVal, 1)}) is lower than previous report kWh (${fmtNum(sVal, 1)}).`;
  }
}

function applyJobOrderSpecsToOperatorModal(spk) {
  const jo = state.ppicJobOrders.find((j) => j.spk === spk && !j.isCanceled);
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  if (!jo) {
    setVal("mrSpk", ""); setVal("mrProduct", ""); setVal("mrDueDate", "");
    setVal("mrThickness", 12); setVal("mrWidth", 500); setVal("mrLength", 300);
    setVal("mrGross", 2.0); setVal("mrCore", 0.35); setVal("mrTargetRolls", 0);
    return;
  }
  const info = computeJobOrderStatus(jo);
  setVal("mrSpk", jo.spk);
  setVal("mrLine", jo.line || "Line 1");
  setVal("mrProduct", jo.product);
  setVal("mrDueDate", jo.dueDate || "");
  setVal("mrThickness", jo.micron || parseMicronFromProduct(jo.product));
  setVal("mrWidth", jo.width || 500);
  setVal("mrLength", jo.length || 300);
  setVal("mrGross", jo.grossRoll || 2.0);
  setVal("mrCore", jo.coreRoll || 0.35);
  setVal("mrTargetRolls", info.shortageRolls > 0 ? info.shortageRolls : jo.qtyRolls);
  refreshOperatorPrevKwh();
}

function openDailyReportModal(origIdx = null) {
  syncProductSelectOptions();
  const modal = document.getElementById("reportModal"), isEdit = origIdx !== null && state.dailyReports[origIdx], r = isEdit ? normalizeDailyReport(state.dailyReports[origIdx]) : null;
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  const isId = state.lang === "id";
  document.getElementById("reportModalTitle").textContent = isEdit
    ? `${isId ? "Ubah Laporan Harian" : "Modify Daily Report"} — ${r.spk}`
    : t("add_log_title", "Form Input Laporan Produksi Shift (Operator)");
  setVal("mrEditId", isEdit ? (state.dailyReports[origIdx]._id || "") : "");
  setVal("mrEditIdx", isEdit ? String(origIdx) : "");

  if (isEdit && r) {
    setVal("mrDate", r.date || getLocalTodayStr()); setVal("mrLine", r.line || "Line 1"); setVal("mrShift", String(r.shift || 1));
    setVal("mrTimeStart", r.timeStart || "07:00"); setVal("mrTimeEnd", r.timeEnd || "15:00");
    populateOperatorJobOrderDropdown(r.spk);
    setVal("mrCoord", r.coord === "-" ? "" : r.coord);
    setCrewListValues("mrOperatorList", "wajib diisi!", r.operators);
    setCrewListValues("mrHelperList", "wajib diisi!", r.helpers);
    setVal("mrSpk", r.spk); setVal("mrProduct", r.product); setVal("mrDueDate", r.dueDate || "");
    setVal("mrThickness", r.thickness); setVal("mrWidth", r.width || 500); setVal("mrLength", r.length || 300);
    setVal("mrGross", r.gross); setVal("mrCore", r.core);
    const matchedJo = state.ppicJobOrders.find((j) => j.spk === r.spk);
    setVal("mrTargetRolls", matchedJo ? matchedJo.qtyRolls : r.qty);
    setVal("mrQty", r.qty); setVal("mrWaste", r.waste); setVal("mrWasteSupport", r.wasteSupport || 0);
    setVal("mrRuntime", r.runtime || ""); setVal("mrProcLt", r.procLt || ""); setVal("mrCoLt", r.coLt || ""); setVal("mrMaintDt", r.maintDt || ""); setVal("mrOtherDt", r.otherDt || "");
    setVal("mrKwhStart", r.kwhStart !== null ? r.kwhStart : getPreviousKwhEndForLine(r.line, state.dailyReports[origIdx]._id || null, origIdx));
    setVal("mrKwhEnd", r.kwhEnd !== null ? r.kwhEnd : "");
    setVal("mrProblem", r.problem === "-" || r.problem === "Normal operation" ? "" : r.problem);
    syncOperatorKwhCalc();
  } else {
    const today = getLocalTodayStr();
    setVal("mrDate", today); setVal("mrLine", "Line 1"); setVal("mrShift", "1");
    setVal("mrTimeStart", "07:00"); setVal("mrTimeEnd", "15:00");
    setVal("mrCoord", "");
    setCrewListValues("mrOperatorList", "wajib diisi!", [""]);
    setCrewListValues("mrHelperList", "wajib diisi!", [""]);
    setVal("mrQty", ""); setVal("mrWaste", ""); setVal("mrWasteSupport", "");
    setVal("mrRuntime", ""); setVal("mrProcLt", ""); setVal("mrCoLt", ""); setVal("mrMaintDt", ""); setVal("mrOtherDt", "");
    setVal("mrKwhEnd", ""); setVal("mrKwhReal", ""); setVal("mrProblem", "");

    populateOperatorJobOrderDropdown("");
    const topActive = getPrioritizedJobOrdersForOperator(today, "Line 1", "1")[0] || null;
    if (topActive) {
      setVal("mrJobOrder", topActive.jo.spk);
      applyJobOrderSpecsToOperatorModal(topActive.jo.spk);
    } else {
      setVal("mrJobOrder", "");
      applyJobOrderSpecsToOperatorModal("");
      refreshOperatorPrevKwh();
    }
  }
  syncDirectOpsAutoCount();
  validateOperatorTimeBalance();
  modal.classList.add("open");
}

function openReportReviewModal(draftData) {
  pendingReportReviewData = draftData;
  const norm = draftData.payload;
  const dyn = calcDynamicTargetForLog(norm);
  const waText = buildDailyReportWaText(norm);

  const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setT("revTargetRolls", `${fmtNum(Math.round(dyn.scheduledTargetRolls))} Roll`);
  setT("revTargetKgSub", `Acuan ${fmtNum(dyn.targetPct, 1)}%: ${fmtNum(dyn.scheduledTargetKg, 1)} kg (Cap 100%: ${fmtNum(dyn.cap100ScheduledKg, 1)} kg)`);
  setT("revActualRolls", `${fmtNum(norm.qty)} Roll`);
  setT("revActualKgSub", `${fmtNum(dyn.actualNettKg, 1)} kg nett (${fmtNum(dyn.actualNettKg / 1000, 2)} Ton)`);
  setT("revAvailPct", fmtPct(dyn.availabilityPct, 1));
  setT("revAvailSub", `DT Mesin: ${norm.maintDt} / ${dyn.scheduledMin} mnt`);
  setT("revPerfPct", fmtPct(dyn.performancePct, 1));
  setT("revEffPct", fmtPct(dyn.efficiencyPct, 1));

  const snap = getCostSnapshotForDate(norm.date);
  const plnRate = Number(snap?.plnRate) || Number(state.hpp?.plnRate) || 1160;
  const elecRpKgStr = (norm.kwhReal !== null && dyn.actualNettKg > 0) ? `${fmtRp((norm.kwhReal * plnRate) / dyn.actualNettKg)} / kg` : "-";

  const detailBox = document.getElementById("reviewDetailBox");
  if (detailBox) {
    detailBox.innerHTML = `
      <div class="review-detail-card">
        <h4>Identitas Shift &amp; SPK</h4>
        <div class="review-row"><span>Tanggal / Shift</span><strong>${escapeHtml(norm.date)} • ${escapeHtml(norm.line)} (S${norm.shift})</strong></div>
        <div class="review-row"><span>Jam Kerja</span><strong>${escapeHtml(norm.timeStart)} – ${escapeHtml(norm.timeEnd)} (${dyn.scheduledMin} mnt)</strong></div>
        <div class="review-row"><span>No. SPK</span><strong>${escapeHtml(norm.spk)}</strong></div>
        <div class="review-row"><span>Produk</span><strong>${escapeHtml(norm.product)}</strong></div>
        <div class="review-row"><span>Kru (${norm.directOps} Org)</span><strong>${escapeHtml(norm.coord)} / ${escapeHtml(norm.op)} / ${escapeHtml(norm.helper)}</strong></div>
      </div>
      <div class="review-detail-card">
        <h4>Waktu, Waste &amp; Listrik</h4>
        <div class="review-row"><span>Runtime / LT / DT</span><strong>${norm.runtime} / ${norm.procLt + norm.coLt} / ${norm.maintDt + norm.otherDt} mnt</strong></div>
        <div class="review-row"><span>Waste Real Resin</span><strong>${fmtNum(norm.waste, 1)} kg</strong></div>
        <div class="review-row"><span>Waste Core / Karton</span><strong>${fmtNum(norm.wasteSupport)} pcs</strong></div>
        <div class="review-row"><span>Listrik Real / Biaya</span><strong>${norm.kwhReal !== null ? fmtNum(norm.kwhReal, 1) + " kWh" : "-"} (${elecRpKgStr})</strong></div>
        <div class="review-row"><span>Kendala / Catatan</span><strong>${escapeHtml(norm.problem)}</strong></div>
      </div>
    `;
  }

  const prevEl = document.getElementById("reviewWaPreview");
  if (prevEl) prevEl.textContent = waText;
  document.getElementById("reportReviewModal").classList.add("open");
}

function closeReportReviewModal() {
  document.getElementById("reportReviewModal")?.classList.remove("open");
}

async function confirmFinalDailyReportSubmit(sendToWa) {
  if (!pendingReportReviewData) return;
  const { payload, isEdit, editId, editIdx } = pendingReportReviewData;
  const bOnly = document.getElementById("btnReviewSaveOnly");
  const bWa = document.getElementById("btnReviewConfirmSubmitWa");
  const bBack = document.getElementById("btnReviewBackEdit");
  if (bOnly) bOnly.disabled = true;
  if (bWa) bWa.disabled = true;
  if (bBack) bBack.disabled = true;

  const saved = isEdit
    ? await updateDailyReportInFirebase(editId, editIdx, payload)
    : await saveDailyReportToFirebase(payload);

  if (bOnly) bOnly.disabled = false;
  if (bWa) bWa.disabled = false;
  if (bBack) bBack.disabled = false;
  if (!saved) return;

  if (!isEdit && !db) state.dailyReports.push(payload);
  pendingReportReviewData = null;
  closeReportReviewModal();
  document.getElementById("reportModal")?.classList.remove("open");
  refreshAllCalculatedViews();

  if (sendToWa) await sendWhatsAppViaFonnte(buildDailyReportWaText(payload));
}

function openDeleteReportModal(origIdx) {
  const raw = state.dailyReports[origIdx]; if (!raw) return; const r = normalizeDailyReport(raw);
  pendingDeleteReport = { docId: raw._id || null, idx: origIdx, label: `${r.spk} (${r.date} S${r.shift})` };
  document.getElementById("deleteReportTargetSpk").textContent = `${r.date} • Shift ${r.shift} (${r.timeStart}–${r.timeEnd}) • ${r.spk}`;
  document.getElementById("deleteReportTargetDetail").textContent = `${r.product} (${fmtNum(r.qty)} Rolls)`;
  document.getElementById("deleteReportModal").classList.add("open");
}
function closeDeleteReportModal() { pendingDeleteReport = null; document.getElementById("deleteReportModal")?.classList.remove("open"); }

function renderDailyReport() {
  const shiftFilter = document.getElementById("drShiftFilter")?.value || "ALL", q = (document.getElementById("drSearch")?.value || "").trim().toLowerCase(), group = state.drColumnGroup, isId = state.lang === "id";
  const empStats = getEmpiricalPowerStats(null);
  let grossTodate = 0, nettTodate = 0;
  const enriched = state.dailyReports.map((raw, origIdx) => {
    const r = normalizeDailyReport(raw), totGross = r.gross * r.qty, totNett = Math.max(0, (r.gross - r.core) * r.qty);
    grossTodate += totGross; nettTodate += totNett;
    const wastePct = (totNett + r.waste) > 0 ? r.waste / (totNett + r.waste) : 0;
    const dynTarget = calcDynamicTargetForLog(r);
    const targetKg = dynTarget.scheduledTargetKg, targetRolls = Math.round(dynTarget.scheduledTargetRolls);
    const totalDt = r.maintDt + r.ordDt + r.mpDt + r.extDt, totalLt = r.procLt + r.coLt;
    const schedMin = dynTarget.scheduledMin;
    const pwr = getLogPowerKwh(r, empStats), manHours = calcLogManHours(r), manHourPerKg = totNett > 0 ? manHours / totNett : 0;
    return { ...r, origIdx, totGross, grossTodate, totNett, nettTodate, wastePct, targetRolls, targetKg, targetPct: dynTarget.targetPct, availPct: dynTarget.availabilityPct, totalDt, totalLt, ltPct: schedMin > 0 ? totalLt / schedMin : 0, dtPct: schedMin > 0 ? totalDt / schedMin : 0, speedKgHr: r.runtime > 0 ? totNett / (r.runtime / 60) : 0, eff: dynTarget.efficiencyPct, perf: dynTarget.performancePct, kwhReal: pwr.effectiveKwh, hasRealKwh: pwr.hasReal, kwhPerKg: pwr.kwhPerKg, manHours, manHourPerKg };
  }).filter((r) => (shiftFilter === "ALL" || String(r.shift) === shiftFilter) && (!q || r.date.toLowerCase().includes(q) || r.spk.toLowerCase().includes(q) || r.product.toLowerCase().includes(q) || r.coord.toLowerCase().includes(q) || r.op.toLowerCase().includes(q) || r.line.toLowerCase().includes(q)));

  const head = document.getElementById("drHead"), body = document.getElementById("drBody"); if (!head || !body) return;
  const canDelete = currentUserRole === "ADMIN" || currentUserRole === "PRODUCTION";
  const actionCell = (idx) => `<td><div class="action-group"><button type="button" class="btn-success-ghost btn-sm" data-wa-dr="${idx}" title="Kirim Ringkasan ke Grup WhatsApp (Fonnte)">WA</button><button type="button" class="btn-burgundy-ghost btn-sm" data-edit-dr="${idx}">Modif</button>${canDelete ? `<button type="button" class="btn-danger-ghost btn-sm" data-del-dr="${idx}">Del</button>` : ""}</div></td>`;
  if (!enriched.length) { head.innerHTML = `<tr><th>${t("th_date")}</th><th>Line</th><th>Shift</th><th>${t("th_time_range")}</th><th>SPK</th><th>${t("col_product")}</th><th>${t("th_action")}</th></tr>`; body.innerHTML = `<tr><td colspan="7" class="table-empty">${isId ? "Tidak ada data Laporan Harian." : "No Daily Report logs found."}</td></tr>`; return; }

  if (group === "all") {
    head.innerHTML = `<tr><th>${t("th_date")}</th><th>Line</th><th>Shift</th><th>${t("th_time_range")}</th><th>${t("th_coord")}</th><th>SPK</th><th>${t("th_prod_spec")}</th><th class="num">Target KPI (R)</th><th class="num">${t("col_qty")}</th><th class="num">${t("col_nett_kg")}</th><th class="num">${t("th_wr_pct")}</th><th class="num">Avail.</th><th class="num">Perf.</th><th class="num">Efisiensi</th><th class="num">Power Real (kWh)</th><th>${t("th_problems")}</th><th>${t("th_action")}</th></tr>`;
    body.innerHTML = enriched.map((r) => {
      const tFrac = (r.targetPct || 85) / 100;
      const effCls = r.eff >= tFrac ? "pill-success" : r.eff >= (tFrac - 0.1) ? "pill-warning" : "pill-danger";
      return `<tr><td>${escapeHtml(r.date)}</td><td>${escapeHtml(r.line)}</td><td>S${r.shift}</td><td><strong>${escapeHtml(r.timeStart)}–${escapeHtml(r.timeEnd)}</strong></td><td>${escapeHtml(r.coord)}</td><td><strong>${escapeHtml(r.spk)}</strong></td><td>${escapeHtml(r.product)} <span class="text-muted">(${r.thickness}µm×${r.width}mm×${r.length}m)</span></td><td class="num">${fmtNum(r.targetRolls)}</td><td class="num"><strong>${fmtNum(r.qty)}</strong></td><td class="num"><strong>${fmtNum(r.totNett, 1)}</strong></td><td class="num">${fmtPct(r.wastePct, 2)}</td><td class="num"><span class="pill ${r.availPct >= 0.9 ? "pill-success" : "pill-warning"}">${fmtPct(r.availPct)}</span></td><td class="num"><span class="pill ${r.perf >= tFrac ? "pill-info" : "pill-warning"}">${fmtPct(r.perf)}</span></td><td class="num"><span class="pill ${effCls}">${fmtPct(r.eff)}</span></td><td class="num"><strong>${fmtNum(r.kwhReal, 1)}</strong></td><td class="wrap-col">${escapeHtml(r.problem)}</td>${actionCell(r.origIdx)}</tr>`;
    }).join("");
  } else if (group === "weight") {
    head.innerHTML = `<tr><th>${t("th_date")}</th><th>${t("th_time_range")}</th><th>SPK</th><th>${t("col_product")}</th><th class="num">Gross/Roll</th><th class="num">Core/Roll</th><th class="num">Qty</th><th class="num">Gross (kg)</th><th class="num">Nett (kg)</th><th class="num">Nett Todate</th><th class="num">Waste Real (kg)</th><th class="num">Waste (%)</th><th class="num">${t("th_wsup_pcs")}</th><th>${t("th_action")}</th></tr>`;
    body.innerHTML = enriched.map((r) => `<tr><td>${escapeHtml(r.date)}</td><td>${escapeHtml(r.timeStart)}–${escapeHtml(r.timeEnd)}</td><td><strong>${escapeHtml(r.spk)}</strong></td><td>${escapeHtml(r.product)}</td><td class="num">${fmtNum(r.gross, 2)}</td><td class="num">${fmtNum(r.core, 2)}</td><td class="num">${fmtNum(r.qty)}</td><td class="num">${fmtNum(r.totGross, 1)}</td><td class="num"><strong>${fmtNum(r.totNett, 1)}</strong></td><td class="num">${fmtNum(r.nettTodate, 1)}</td><td class="num">${fmtNum(r.waste, 1)}</td><td class="num">${fmtPct(r.wastePct, 2)}</td><td class="num">${fmtNum(r.wasteSupport)}</td>${actionCell(r.origIdx)}</tr>`).join("");
  } else if (group === "target") {
    head.innerHTML = `<tr><th>${t("th_date")}</th><th>Shift</th><th>${t("th_time_range")}</th><th>Operators / Helpers</th><th>SPK</th><th>${t("col_product")}</th><th class="num">Crew</th><th class="num">Runtime</th><th class="num">Man-Hours</th><th class="num">Target KPI (kg)</th><th class="num">Actual Nett</th><th class="num col-sim-highlight">MH / kg</th><th>${t("th_action")}</th></tr>`;
    body.innerHTML = enriched.map((r) => `<tr><td>${escapeHtml(r.date)}</td><td>S${r.shift}</td><td>${escapeHtml(r.timeStart)}–${escapeHtml(r.timeEnd)}</td><td class="wrap-col"><strong>Op:</strong> ${escapeHtml(r.op)}<br/><strong>Hlp:</strong> ${escapeHtml(r.helper)}</td><td><strong>${escapeHtml(r.spk)}</strong></td><td>${escapeHtml(r.product)}</td><td class="num">${r.directOps}</td><td class="num">${r.runtime}</td><td class="num">${fmtNum(r.manHours, 1)}</td><td class="num">${fmtNum(r.targetKg, 1)}</td><td class="num"><strong>${fmtNum(r.totNett, 1)}</strong></td><td class="num col-sim-highlight"><strong>${fmtNum(r.manHourPerKg, 4)}</strong></td>${actionCell(r.origIdx)}</tr>`).join("");
  } else if (group === "dt") {
    head.innerHTML = `<tr><th>${t("th_date")}</th><th>Shift</th><th>${t("th_time_range")}</th><th>${t("th_coord")}</th><th>SPK</th><th class="num">Runtime</th><th class="num">Proc LT</th><th class="num">CO LT</th><th class="num">LT (%)</th><th class="num">Maint DT</th><th class="num">Other DT</th><th class="num">Avail. (%)</th><th>${t("th_action")}</th></tr>`;
    body.innerHTML = enriched.map((r) => `<tr><td>${escapeHtml(r.date)}</td><td>S${r.shift}</td><td>${escapeHtml(r.timeStart)}–${escapeHtml(r.timeEnd)}</td><td>${escapeHtml(r.coord)}</td><td><strong>${escapeHtml(r.spk)}</strong></td><td class="num"><strong>${r.runtime}</strong></td><td class="num">${r.procLt}</td><td class="num">${r.coLt}</td><td class="num">${fmtPct(r.ltPct)}</td><td class="num">${r.maintDt}</td><td class="num">${r.otherDt}</td><td class="num"><strong>${fmtPct(r.availPct)}</strong></td>${actionCell(r.origIdx)}</tr>`).join("");
  } else {
    head.innerHTML = `<tr><th>${t("th_date")}</th><th>${t("th_time_range")}</th><th>SPK</th><th>${t("col_product")}</th><th class="num">${t("th_kwh_prev")}</th><th class="num">${t("th_kwh_end")}</th><th class="num col-sim-highlight">kWh Real</th><th class="num">Empiris (kWh/kg)</th><th class="num">Output (kg/h)</th><th class="num">${t("col_eff")}</th><th>${t("th_problems")}</th><th>${t("th_action")}</th></tr>`;
    body.innerHTML = enriched.map((r) => `<tr><td>${escapeHtml(r.date)}</td><td>${escapeHtml(r.timeStart)}–${escapeHtml(r.timeEnd)}</td><td><strong>${escapeHtml(r.spk)}</strong></td><td>${escapeHtml(r.product)}</td><td class="num">${r.kwhStart !== null ? fmtNum(r.kwhStart, 1) : "—"}</td><td class="num">${r.kwhEnd !== null ? fmtNum(r.kwhEnd, 1) : "—"}</td><td class="num col-sim-highlight"><strong>${fmtNum(r.kwhReal, 1)}</strong></td><td class="num">${fmtNum(r.kwhPerKg, 3)}</td><td class="num">${fmtNum(r.speedKgHr, 1)}</td><td class="num"><strong>${fmtPct(r.eff)}</strong></td><td class="wrap-col">${escapeHtml(r.problem)}</td>${actionCell(r.origIdx)}</tr>`).join("");
  }

  body.querySelectorAll("[data-wa-dr]").forEach((btn) => btn.addEventListener("click", async () => {
    const raw = state.dailyReports[parseInt(btn.dataset.waDr, 10)];
    if (!raw) return;
    btn.disabled = true;
    await sendWhatsAppViaFonnte(buildDailyReportWaText(raw));
    btn.disabled = false;
  }));
  body.querySelectorAll("[data-edit-dr]").forEach((btn) => btn.addEventListener("click", () => openDailyReportModal(parseInt(btn.dataset.editDr, 10))));
  body.querySelectorAll("[data-del-dr]").forEach((btn) => btn.addEventListener("click", () => openDeleteReportModal(parseInt(btn.dataset.delDr, 10))));
}

/* ============================================================================
   PPIC DEPT — 1. PLANNING PRODUCTION (AUTO-FINISH DATE/SHIFT + RESCHEDULE)
============================================================================ */
function dateStrToUtcDayNum(dateStr) {
  if (!dateStr) return null;
  const p = String(dateStr).slice(0, 10).split("-").map((n) => parseInt(n, 10));
  if (p.length !== 3 || p.some((x) => !Number.isFinite(x))) return null;
  return Math.floor(Date.UTC(p[0], p[1] - 1, p[2]) / 86400000);
}

function renderPpicCalendar(scheduledEnriched) {
  const grid = document.getElementById("ppicCalGrid"), lbl = document.getElementById("ppicCalMonthLabel");
  if (!grid) return;

  const year = state.ppicCalYear, month = state.ppicCalMonth, isId = state.lang === "id";
  const mEn = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const mId = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  if (lbl) lbl.textContent = `${(isId ? mId : mEn)[month]} ${year}`;

  const jobSlots = scheduledEnriched
    .filter(({ jo }) => !jo.isCanceled && !!jo.scheduleDate)
    .map(({ jo, info }) => {
      const sDay = dateStrToUtcDayNum(jo.scheduleDate);
      const sShift = Math.min(3, Math.max(1, parseInt(jo.scheduleShift, 10) || 1));
      const est = estimateJobOrderDuration(jo, jo.line, info.shortageRolls > 0 ? info.shortageRolls : jo.qtyRolls);
      const planned = Math.max(1, parseInt(jo.plannedShifts, 10) || est.minShifts || 1);
      const fallbackFin = computeFinishDateShift(jo.scheduleDate, sShift, planned);
      const fDate = jo.finishDate || fallbackFin.finishDate;
      const fShift = Math.min(3, Math.max(1, parseInt(jo.finishShift, 10) || fallbackFin.finishShift));
      const fDay = dateStrToUtcDayNum(fDate);
      const startSlot = sDay !== null ? sDay * 3 + (sShift - 1) : null;
      let endSlot = fDay !== null ? fDay * 3 + (fShift - 1) : startSlot;
      if (startSlot !== null && (endSlot === null || endSlot < startSlot)) endSlot = startSlot + (planned - 1);
      return { jo, info, startSlot, endSlot, planned };
    })
    .filter((x) => x.startSlot !== null);

  const pad = (n) => String(n).padStart(2, "0"), todayStr = getLocalTodayStr();
  const firstDay = new Date(year, month, 1), startDow = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate(), prevMonthLast = new Date(year, month, 0).getDate();
  const totalCells = Math.ceil((startDow + daysInMonth) / 7) * 7;

  const cells = [];
  for (let i = 0; i < totalCells; i++) {
    let cYear = year, cMonth = month, cDay = 0, isOther = false;
    if (i < startDow) { cDay = prevMonthLast - startDow + i + 1; cMonth = month - 1; isOther = true; if (cMonth < 0) { cMonth = 11; cYear -= 1; } }
    else if (i >= startDow + daysInMonth) { cDay = i - (startDow + daysInMonth) + 1; cMonth = month + 1; isOther = true; if (cMonth > 11) { cMonth = 0; cYear += 1; } }
    else cDay = i - startDow + 1;

    const dStr = `${cYear}-${pad(cMonth + 1)}-${pad(cDay)}`;
    const dayNum = dateStrToUtcDayNum(dStr);

    const shiftRowsHtml = [1, 2, 3].map((sNum) => {
      const curSlot = dayNum * 3 + (sNum - 1);
      const matches = jobSlots.filter((js) => curSlot >= js.startSlot && curSlot <= js.endSlot);
      const hasFinish = matches.some((js) => curSlot === js.endSlot && js.info.status !== "COMPLETED");

      const chipsHtml = matches.map(({ jo, info, endSlot, planned }) => {
        const isFinalSlot = curSlot === endSlot, isDone = info.status === "COMPLETED";
        const lineCls = jo.line === "Line 2" ? "line-2" : jo.line === "Line 3" ? "line-3" : jo.line === "Line 4" ? "line-4" : "line-1";
        const chipCls = isDone ? "is-done" : (isFinalSlot ? "is-finish" : lineCls);
        const finishTag = isFinalSlot ? (isDone ? "[OK] " : "[END] ") : "";
        return `<button type="button" class="cal-event-chip ${chipCls}" data-cal-edit-jo="${escapeHtml(jo.id)}" title="${escapeHtml(jo.line)} | ${escapeHtml(jo.spk)} — ${escapeHtml(jo.customer)} (${escapeHtml(jo.product)} | Sisa: ${fmtNum(info.shortageRolls)} Rolls | ${planned} Shift)">${finishTag}<strong>${escapeHtml(jo.line.replace("Line ", "L"))}</strong> ${escapeHtml(jo.spk)}</button>`;
      }).join("");

      return `<div class="cal-shift-row ${hasFinish ? "has-finish" : ""}"><span class="cal-shift-label">S${sNum}</span><div class="cal-shift-events">${chipsHtml}</div></div>`;
    }).join("");

    cells.push(`<div class="ppic-cal-cell ${isOther ? "is-other-month" : ""} ${dStr === todayStr ? "is-today" : ""}"><div class="cal-day-num"><span>${cDay}</span>${dStr === todayStr ? `<span class="cal-day-today-tag">${isId ? "Hari Ini" : "Today"}</span>` : ""}</div><div class="cal-shift-slots">${shiftRowsHtml}</div></div>`);
  }

  grid.innerHTML = cells.join("");
  grid.querySelectorAll("[data-cal-edit-jo]").forEach((btn) => btn.addEventListener("click", () => {
    const target = state.ppicJobOrders.find((j) => j.id === btn.dataset.calEditJo);
    if (target) openJobOrderModal(target);
  }));
}

function renderPpicPlanningPage() {
  const recapBody = document.getElementById("ppicRecapBody"), schedBody = document.getElementById("ppicPlanningBody");
  if (!recapBody || !schedBody) return;

  const isId = state.lang === "id", mrpData = computePpicMrp();
  const isCanceledTab = state.ppicRecapMode === "CANCELED";

  const allEnriched = (state.ppicJobOrders || []).map((raw) => {
    const jo = normalizeJobOrder(raw), info = computeJobOrderStatus(jo), mat = checkJoMaterialReadiness(jo, info, mrpData);
    const estRolls = info.shortageRolls > 0 ? info.shortageRolls : jo.qtyRolls;
    const est = estimateJobOrderDuration(jo, jo.line, estRolls);
    return { jo, info, mat, est };
  });

  const activeEnriched = allEnriched.filter((x) => !x.jo.isCanceled);
  const canceledEnriched = allEnriched.filter((x) => x.jo.isCanceled);

  document.getElementById("btnPpicRecapActive")?.classList.toggle("active", !isCanceledTab);
  document.getElementById("btnPpicRecapCanceled")?.classList.toggle("active", isCanceledTab);
  const cCntEl = document.getElementById("ppicCanceledCount");
  if (cCntEl) cCntEl.textContent = String(canceledEnriched.length);
  const legEl = document.getElementById("ppicRecapLegend");
  if (legEl) legEl.style.display = isCanceledTab ? "none" : "flex";
  const fEl = document.getElementById("ppicRecapFilter");
  if (fEl) fEl.style.display = isCanceledTab ? "none" : "";

  const needSchedOrResched = activeEnriched.filter((x) => (!x.jo.isScheduled || x.info.status === "RESCHEDULE") && x.info.status !== "COMPLETED");
  const reschedCount = activeEnriched.filter((x) => x.info.status === "RESCHEDULE").length;
  const scheduledAll = activeEnriched.filter((x) => x.jo.isScheduled);
  const delayed = activeEnriched.filter((x) => x.info.status === "DELAYED");
  const activeRemainingRolls = activeEnriched.filter((x) => x.info.status !== "COMPLETED").reduce((s, x) => s + x.info.shortageRolls, 0);

  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setText("ppicKpiQueueCount", fmtNum(needSchedOrResched.length));
  setText("ppicKpiQueueSub", `${reschedCount} Kurang ACC (Reschedule) • ${fmtNum(activeEnriched.length)} Total PO Aktif`);
  setText("ppicKpiScheduledCount", fmtNum(scheduledAll.length));
  setText("ppicKpiScheduledSub", `${scheduledAll.filter((x) => x.info.status === "COMPLETED").length} ${isId ? "Selesai" : "Done"} • ${scheduledAll.filter((x) => x.info.status !== "COMPLETED").length} ${isId ? "Aktif" : "Active"}`);
  setText("ppicKpiLate", fmtNum(delayed.length));
  setText("ppicKpiActiveRolls", `${fmtNum(activeRemainingRolls)} Rolls`);

  const rSearch = (document.getElementById("ppicRecapSearch")?.value || "").trim().toLowerCase(), rFilter = document.getElementById("ppicRecapFilter")?.value || "ALL";
  const recapPool = isCanceledTab ? canceledEnriched : activeEnriched;

  const recapList = [...recapPool]
    .filter(({ jo, info }) => {
      if (!isCanceledTab) {
        if (rFilter === "RESCHEDULE" && info.status !== "RESCHEDULE") return false;
        if (rFilter === "UNSCHEDULED" && (jo.isScheduled || info.status === "COMPLETED" || info.status === "RESCHEDULE")) return false;
        if (rFilter === "SCHEDULED" && (!jo.isScheduled || info.status === "COMPLETED" || info.status === "RESCHEDULE")) return false;
        if (rFilter === "COMPLETED" && info.status !== "COMPLETED") return false;
      }
      if (rSearch && !jo.spk.toLowerCase().includes(rSearch) && !jo.customer.toLowerCase().includes(rSearch) && !jo.product.toLowerCase().includes(rSearch)) return false;
      return true;
    })
    .sort((a, b) => {
      const rankOf = (x) => (x.info.status === "RESCHEDULE" ? 0 : x.info.status === "COMPLETED" ? 3 : x.jo.isScheduled ? 2 : 1);
      return rankOf(a) - rankOf(b) || (a.jo.dueDate || "9999-99-99").localeCompare(b.jo.dueDate || "9999-99-99") || (a.jo.poDate || "9999-99-99").localeCompare(b.jo.poDate || "9999-99-99");
    });

  recapBody.innerHTML = !recapList.length
    ? `<tr><td colspan="12" class="table-empty">${isCanceledTab ? (isId ? "Tidak ada PO yang dibatalkan (Canceled PO)." : "No Canceled POs.") : (isId ? "Belum ada PO aktif pada filter ini." : "No active POs match this filter.")}</td></tr>`
    : recapList.map(({ jo, info, mat, est }, idx) => {
        let rowCls = "row-unsched", statusBadge = `<span class="pill pill-warning">${isId ? "Belum Dijadwalkan" : "Unscheduled"}</span>`;
        if (jo.isCanceled) { rowCls = "row-canceled"; statusBadge = `<span class="pill pill-danger">CANCELED PO</span>`; }
        else if (info.status === "COMPLETED") { rowCls = "row-completed"; statusBadge = `<span class="pill pill-success">Selesai (ACC ${fmtNum(info.ppicAccRolls)} R)</span>`; }
        else if (info.status === "RESCHEDULE") { rowCls = "row-reschedule"; statusBadge = `<span class="pill pill-danger">PERLU RESCHEDULE (Kurang ${fmtNum(info.shortageRolls)} R)</span>`; }
        else if (info.status === "DELAYED") { rowCls = "row-delayed"; statusBadge = `<span class="pill pill-danger">${isId ? "Terlambat" : "Delayed"}${jo.isScheduled ? ` (${escapeHtml(jo.line)} • ${escapeHtml(jo.scheduleDate)})` : ""}</span>`; }
        else if (jo.isScheduled) { rowCls = "row-scheduled"; statusBadge = `<span class="pill pill-info">${isId ? "Sudah Dijadwalkan" : "Scheduled"} (${escapeHtml(jo.line)} • ${escapeHtml(jo.scheduleDate)} S${jo.scheduleShift})</span>`; }

        const schedBtnLbl = info.status === "RESCHEDULE" ? "Jadwal Ulang" : jo.isScheduled ? (isId ? "Ubah Jadwal" : "Edit Sched") : (isId ? "Jadwalkan" : "Schedule");
        const schedBtnCls = info.status === "RESCHEDULE" || !jo.isScheduled ? "btn-primary" : "btn-burgundy-ghost";
        const actionBtns = jo.isCanceled
          ? `<button type="button" class="btn-success-ghost btn-sm" data-restore-jo="${escapeHtml(jo.id)}">Restore</button><button type="button" class="btn-danger-ghost btn-sm" data-permdel-jo="${escapeHtml(jo.id)}">Hapus</button>`
          : `<button type="button" class="${schedBtnCls} btn-sm" data-sched-jo="${escapeHtml(jo.id)}">${schedBtnLbl}</button><button type="button" class="btn-danger-ghost btn-sm" data-del-jo="${escapeHtml(jo.id)}">${jo.source === "MARKETING" ? "Cancel" : "Del"}</button>`;

        return `<tr class="${rowCls}">
          <td class="num"><strong>#${idx + 1}</strong></td>
          <td>${escapeHtml(jo.poDate)}</td>
          <td><strong>${escapeHtml(jo.spk)}</strong></td>
          <td>${escapeHtml(jo.customer)}</td>
          <td class="wrap-col"><strong>${escapeHtml(jo.product)}</strong><div style="font-size:11.5px;color:var(--text-muted);">${jo.micron}µm × ${jo.width}mm × ${fmtNum(jo.length)}m (${escapeHtml(jo.layer)})</div></td>
          <td class="num">${fmtNum(jo.orderRolls)} <span class="text-success">/ FG ${fmtNum(jo.fgReadyRolls)}</span></td>
          <td class="num col-sim-highlight"><strong>${fmtNum(jo.qtyRolls)}</strong><div style="font-size:11px;">ACC: <strong class="text-success">${fmtNum(info.ppicAccRolls)}</strong> | Sisa: <strong class="${info.shortageRolls > 0 ? "text-danger" : "text-success"}">${fmtNum(info.shortageRolls)}</strong></div></td>
          <td><span class="pill pill-burgundy">Min ${est.minShifts} Shift</span><div style="font-size:11px;color:var(--text-muted);margin-top:2px;">~${fmtNum(est.estHours, 1)} ${isId ? "jam" : "hrs"} (${fmtNum(est.estDays, 1)} ${isId ? "hr" : "d"})</div></td>
          <td>${jo.dueDate ? `<strong>${escapeHtml(jo.dueDate)}</strong>` : `<span class="text-muted">${isId ? "Tidak Ditentukan" : "Not Set"}</span>`}</td>
          <td><span class="pill ${mat.cls}" title="${escapeHtml(mat.title || "")}">${escapeHtml(mat.label)}</span></td>
          <td>${statusBadge}</td>
          <td><div class="action-group">${actionBtns}</div></td>
        </tr>`;
      }).join("");

  const lineFilter = document.getElementById("ppicLineFilter")?.value || "ALL", rangeFilter = document.getElementById("ppicSchedRangeFilter")?.value || "ALL", statusFilter = document.getElementById("ppicPlanStatusFilter")?.value || "ALL";
  const dFromEl = document.getElementById("ppicDateFrom"), dToEl = document.getElementById("ppicDateTo");
  if (dFromEl) dFromEl.style.display = rangeFilter === "CUSTOM" ? "" : "none";
  if (dToEl) dToEl.style.display = rangeFilter === "CUSTOM" ? "" : "none";

  const today = getLocalTodayStr();
  let rangeFrom = "", rangeTo = "";
  if (rangeFilter === "TODAY") { rangeFrom = today; rangeTo = today; }
  else if (rangeFilter === "THIS_WEEK") { const d = new Date(today + "T00:00:00"), day = d.getDay() || 7; rangeFrom = addDaysToDateStr(today, -(day - 1)); rangeTo = addDaysToDateStr(rangeFrom, 6); }
  else if (rangeFilter === "NEXT_WEEK") { const d = new Date(today + "T00:00:00"), day = d.getDay() || 7; rangeFrom = addDaysToDateStr(addDaysToDateStr(today, -(day - 1)), 7); rangeTo = addDaysToDateStr(rangeFrom, 6); }
  else if (rangeFilter === "THIS_MONTH") { rangeFrom = today.slice(0, 7) + "-01"; rangeTo = today.slice(0, 7) + "-31"; }
  else if (rangeFilter === "CUSTOM") { rangeFrom = dFromEl?.value || ""; rangeTo = dToEl?.value || ""; }

  const scheduledFiltered = scheduledAll
    .filter(({ jo, info }) => {
      if (lineFilter !== "ALL" && jo.line !== lineFilter) return false;
      if (statusFilter !== "ALL" && info.status !== statusFilter) return false;
      if (rangeFilter !== "ALL" && (rangeFrom || rangeTo)) {
        const s = jo.scheduleDate || "", e = jo.finishDate || s;
        if (rangeFrom && e && e < rangeFrom) return false;
        if (rangeTo && s && s > rangeTo) return false;
      }
      return true;
    })
    .sort((a, b) => (a.jo.scheduleDate || "9999-99-99").localeCompare(b.jo.scheduleDate || "9999-99-99") || (a.jo.scheduleShift - b.jo.scheduleShift) || a.jo.line.localeCompare(b.jo.line) || (a.jo.priorityOrder - b.jo.priorityOrder));

  schedBody.innerHTML = !scheduledFiltered.length
    ? `<tr><td colspan="14" class="table-empty">${isId ? "Belum ada order yang dijadwalkan pada filter ini." : "No scheduled orders match this filter."}</td></tr>`
    : scheduledFiltered.map(({ jo, info, mat, est }) => {
        const rowCls = info.status === "RESCHEDULE" ? "row-reschedule" : info.status === "DELAYED" ? "row-delayed" : info.status === "COMPLETED" ? "row-completed" : "row-scheduled";
        const statusCls = info.status === "COMPLETED" ? "pill-success" : info.status === "DELAYED" || info.status === "RESCHEDULE" ? "pill-danger" : info.status === "IN PROGRESS" ? "pill-info" : "pill-burgundy";
        const statusTxt = info.status === "RESCHEDULE" ? `RESCHEDULE (-${fmtNum(info.shortageRolls)} R)` : info.status;
        const planned = Math.max(1, jo.plannedShifts || est.minShifts);
        const extraBuf = planned > est.minShifts ? ` (+${planned - est.minShifts}S)` : "";
        return `<tr class="${rowCls}">
          <td><strong>${escapeHtml(jo.line)}</strong></td>
          <td><strong>${escapeHtml(jo.scheduleDate)}</strong> <span class="pill pill-burgundy">S${jo.scheduleShift}</span></td>
          <td><span class="pill pill-finish">${escapeHtml(jo.finishDate || jo.scheduleDate)} • S${jo.finishShift}</span></td>
          <td><strong>${planned} Shift</strong>${extraBuf}<div style="font-size:11px;color:var(--text-muted);">Min ${est.minShifts}S (~${fmtNum(est.estHours, 1)} j)</div></td>
          <td>${jo.dueDate ? `<strong>${escapeHtml(jo.dueDate)}</strong>` : "—"}</td>
          <td><strong>${escapeHtml(jo.spk)}</strong></td>
          <td>${escapeHtml(jo.customer)}</td>
          <td class="wrap-col"><strong>${escapeHtml(jo.product)}</strong><div style="font-size:11.5px;color:var(--text-muted);">${jo.micron}µm × ${jo.width}mm × ${fmtNum(jo.length)}m (${escapeHtml(jo.layer)})</div></td>
          <td class="num"><strong>${fmtNum(jo.qtyRolls)}</strong></td>
          <td class="num">DR: ${fmtNum(info.drProdRolls)}<div style="font-size:11px;">ACC: <strong class="text-success">${fmtNum(info.ppicAccRolls)}</strong> | Sisa: <strong class="${info.shortageRolls > 0 ? "text-danger" : "text-success"}">${fmtNum(info.shortageRolls)}</strong></div></td>
          <td><span class="pill ${mat.cls}" title="${escapeHtml(mat.title || "")}">${escapeHtml(mat.label)}</span></td>
          <td><span class="pill ${statusCls}">${statusTxt}</span></td>
          <td class="wrap-col">${escapeHtml(jo.notes || "—")}</td>
          <td><div class="action-group"><button type="button" class="btn-burgundy-ghost btn-sm" data-sched-jo="${escapeHtml(jo.id)}">Edit</button><button type="button" class="btn-danger-ghost btn-sm" data-del-jo="${escapeHtml(jo.id)}">Del</button></div></td>
        </tr>`;
      }).join("");

  const isCal = state.ppicSchedView === "calendar";
  document.getElementById("btnPpicViewTable")?.classList.toggle("active", !isCal);
  document.getElementById("btnPpicViewCal")?.classList.toggle("active", isCal);
  const tWrap = document.getElementById("ppicScheduleTableWrap"), cWrap = document.getElementById("ppicCalendarWrap");
  if (tWrap) tWrap.style.display = isCal ? "none" : "";
  if (cWrap) cWrap.style.display = isCal ? "" : "none";
  if (isCal) renderPpicCalendar(scheduledAll.filter(({ jo, info }) => (lineFilter === "ALL" || jo.line === lineFilter) && (statusFilter === "ALL" || info.status === statusFilter)));

  document.querySelectorAll("[data-sched-jo]").forEach((btn) => btn.addEventListener("click", () => {
    const target = state.ppicJobOrders.find((j) => j.id === btn.dataset.schedJo);
    if (target) openJobOrderModal(target);
  }));
  document.querySelectorAll("[data-del-jo]").forEach((btn) => btn.addEventListener("click", async () => {
    const id = btn.dataset.delJo, target = state.ppicJobOrders.find((j) => j.id === id);
    if (target && target.source === "MARKETING") {
      if (confirm(isId ? `Batalkan (Cancel) PO "${id}"?` : `Cancel PO "${id}"?`)) await cancelMktJoAndSyncPpic(id);
    } else if (confirm(`${isId ? "Hapus permanen" : "Permanently delete"} Job Order "${id}"?`)) {
      await deleteJobOrderFromFirebase(id);
    }
  }));
  document.querySelectorAll("[data-restore-jo]").forEach((btn) => btn.addEventListener("click", async () => { await restoreMktJoAndSyncPpic(btn.dataset.restoreJo); }));
  document.querySelectorAll("[data-permdel-jo]").forEach((btn) => btn.addEventListener("click", async () => {
    const id = btn.dataset.permdelJo;
    if (confirm(isId ? `Hapus PERMANEN Canceled PO "${id}"?` : `Permanently delete Canceled PO "${id}"?`)) await deleteMktJoPermanentlyFromFirebase(id);
  }));
}

function updateJobOrderDurationPreview(autoSetToMin = false) {
  const product = document.getElementById("joProduct")?.value || PRODUCT_CATALOG[0];
  const line = document.getElementById("joLine")?.value || "Line 1";
  const micron = parseFloat(document.getElementById("joMicron")?.value) || 12;
  const width = parseFloat(document.getElementById("joWidth")?.value) || 500;
  const length = parseFloat(document.getElementById("joLength")?.value) || 300;
  const qtyRolls = parseInt(document.getElementById("joQtyRolls")?.value, 10) || 0;
  const grossRoll = parseFloat(document.getElementById("joGrossRoll")?.value) || 2.0;
  const coreRoll = parseFloat(document.getElementById("joCoreRoll")?.value) || 0.35;
  const schedDate = document.getElementById("joScheduleDate")?.value || getLocalTodayStr();
  const schedShift = parseInt(document.getElementById("joScheduleShift")?.value, 10) || 1;
  const editId = document.getElementById("joEditId")?.value || "";
  const existing = editId ? state.ppicJobOrders.find((j) => j.id === editId) : null;
  const existingInfo = existing ? computeJobOrderStatus(existing) : null;
  const isRescheduleShortage = !!(existingInfo && existingInfo.status === "RESCHEDULE" && existingInfo.shortageRolls > 0);
  const rollsForEst = isRescheduleShortage ? existingInfo.shortageRolls : qtyRolls;
  const isId = state.lang === "id";

  const est = estimateJobOrderDuration({
    product, line, layer: existing?.layer || "3L", specMode: existing?.specMode || "length",
    micron, width, length, qtyRolls: rollsForEst, grossRoll, coreRoll
  }, line, rollsForEst);

  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  setVal("joEstTotalKg", `${fmtNum(est.totalNettKg, 1)} kg (${fmtNum(est.totalNettKg / 1000, 2)} T)${isRescheduleShortage ? ` [Sisa ${fmtNum(rollsForEst)} R]` : ""}`);
  setVal("joEstCapHr", `${fmtNum(est.targetKgHr, 1)} kg/h (KPI ${fmtNum(est.targetPct, 1)}%)`);
  setVal("joEstMinSummary", `Min ${est.minShifts} Shift (${fmtNum(est.estHours, 1)} ${isId ? "j" : "h"} / ${fmtNum(est.estDays, 1)} ${isId ? "hr" : "d"})`);
  setVal("joMinShiftsHidden", String(est.minShifts));

  const plannedEl = document.getElementById("joPlannedShifts");
  if (plannedEl) {
    plannedEl.min = "1";
    let curPlanned = parseInt(plannedEl.value, 10) || est.minShifts;
    if (autoSetToMin || curPlanned < 1) { curPlanned = est.minShifts; plannedEl.value = String(curPlanned); }
    const fin = computeFinishDateShift(schedDate, schedShift, curPlanned);
    setVal("joFinishDate", fin.finishDate);
    setVal("joFinishShift", String(fin.finishShift));

    const hintEl = document.getElementById("joEstHint");
    if (hintEl) {
      const extra = curPlanned - est.minShifts;
      const prefix = isRescheduleShortage ? `RESCHEDULE SISA ${fmtNum(rollsForEst)} ROLL: ` : "";
      hintEl.textContent = isId
        ? `${prefix}Estimasi minimum ${est.minShifts} shift (~${fmtNum(est.estHours, 1)} jam). Alokasi ${curPlanned} shift${extra > 0 ? ` (+${extra} shift buffer)` : ""} → Auto Selesai: ${formatReadableDate(fin.finishDate, "id")} (Shift ${fin.finishShift}).`
        : `${prefix}Min estimate: ${est.minShifts} shifts (~${fmtNum(est.estHours, 1)} hrs). Allocated: ${curPlanned} shifts → Auto Finish: ${formatReadableDate(fin.finishDate, "en")} (Shift ${fin.finishShift}).`;
    }
  }
}

function setJobOrderMarketingSpecsLocked(locked) {
  ["joSpk", "joCustomer", "joMicron", "joWidth", "joLength", "joQtyRolls", "joGrossRoll", "joCoreRoll", "joDueDate"].forEach((id) => {
    const el = document.getElementById(id); if (!el) return;
    el.readOnly = locked; el.classList.toggle("locked-cell", locked);
  });
  const prodSel = document.getElementById("joProduct");
  if (prodSel) { prodSel.disabled = locked; prodSel.classList.toggle("locked-cell", locked); }
  const badge = document.getElementById("joLockBadge");
  if (badge) badge.style.display = locked ? "inline-flex" : "none";
}

function openJobOrderModal(jo = null) {
  syncProductSelectOptions();
  const norm = jo ? normalizeJobOrder(jo) : null, today = getLocalTodayStr();
  const info = norm ? computeJobOrderStatus(norm) : null;
  const isReschedule = !!(info && info.status === "RESCHEDULE");
  const isFromMarketing = !!(norm && norm.source === "MARKETING");

  document.getElementById("jobOrderModalTitle").textContent = norm
    ? (isReschedule ? `Jadwal Ulang Kurang ACC (${fmtNum(info.shortageRolls)} Roll) — ${norm.spk}` : `${state.lang === "id" ? "Atur Jadwal Produksi" : "Schedule Production"} — ${norm.spk}`)
    : t("jo_modal_title");
  document.getElementById("joEditId").value = norm ? norm.id : "";
  document.getElementById("joSource").value = norm ? norm.source : "MANUAL";
  document.getElementById("joSpk").value = norm ? norm.spk : `SPK-${today.replace(/-/g, "").slice(4)}-01`;
  document.getElementById("joCustomer").value = norm ? norm.customer : "";
  document.getElementById("joProduct").value = norm ? norm.product : (getAllKnownProducts()[0] || PRODUCT_CATALOG[0]);
  document.getElementById("joLine").value = norm ? norm.line : "Line 1";
  const mVal = norm ? norm.micron : parseMicronFromProduct(document.getElementById("joProduct").value);
  document.getElementById("joMicron").value = mVal;
  document.getElementById("joWidth").value = norm ? norm.width : 500;
  document.getElementById("joLength").value = norm ? norm.length : (mVal >= 20 ? 1500 : 300);
  document.getElementById("joQtyRolls").value = norm ? norm.qtyRolls : 600;
  document.getElementById("joGrossRoll").value = norm ? norm.grossRoll : (mVal >= 20 ? 16.2 : (mVal <= 12 ? 2.0 : 2.5));
  document.getElementById("joCoreRoll").value = norm ? norm.coreRoll : (mVal >= 20 ? 1.2 : (mVal <= 12 ? 0.35 : 0.5));
  document.getElementById("joScheduleDate").value = isReschedule ? today : (norm?.scheduleDate || today);
  document.getElementById("joScheduleShift").value = String(norm?.scheduleShift || 1);
  document.getElementById("joDueDate").value = norm?.dueDate || "";
  document.getElementById("joPriorityOrder").value = isReschedule ? 1 : (norm?.priorityOrder || 1);
  document.getElementById("joNotes").value = norm ? (norm.notes || "") : "";

  setJobOrderMarketingSpecsLocked(isFromMarketing);
  if (norm && !isFromMarketing) document.getElementById("joSpk").readOnly = true;

  const rollsForEst = isReschedule ? info.shortageRolls : (parseInt(document.getElementById("joQtyRolls").value, 10) || 0);
  const est = estimateJobOrderDuration({
    product: document.getElementById("joProduct").value, line: document.getElementById("joLine").value,
    layer: norm?.layer || "3L", specMode: norm?.specMode || "length",
    micron: mVal, width: parseFloat(document.getElementById("joWidth").value) || 500,
    length: parseFloat(document.getElementById("joLength").value) || 300,
    qtyRolls: rollsForEst, grossRoll: parseFloat(document.getElementById("joGrossRoll").value) || 2.0,
    coreRoll: parseFloat(document.getElementById("joCoreRoll").value) || 0.35
  }, null, rollsForEst);

  document.getElementById("joPlannedShifts").value = String((norm?.isScheduled && !isReschedule) ? Math.max(est.minShifts, norm.plannedShifts || est.minShifts) : est.minShifts);
  updateJobOrderDurationPreview(false);
  document.getElementById("jobOrderModal").classList.add("open");
}
function closeJobOrderModal() { document.getElementById("jobOrderModal")?.classList.remove("open"); }

/* ============================================================================
   PPIC DEPT — 2. FILM WASTE THEORY (COSTING) vs WASTE REAL (TIMBANG PRODUKSI)
============================================================================ */
function renderWasteTheoryPage() {
  if (!document.getElementById("page-ppic-waste-theory")) return;
  const from = document.getElementById("wtDateFrom")?.value || "", to = document.getElementById("wtDateTo")?.value || "";
  const line = document.getElementById("wtLineFilter")?.value || "ALL", product = document.getElementById("wtProductFilter")?.value || "ALL";
  const q = (document.getElementById("wtSearch")?.value || "").trim().toLowerCase(), isId = state.lang === "id";

  const stats = getWasteTheoryStats({ from, to, line, product });
  const realStats = getWasteRealStats({ from, to, line, product });
  const targetWastePct = Math.max(0.1, Number(state.prodTargets?.wastePct) || 1.7);
  const liveResin = getLiveResinBbmBbkSummary();
  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

  setText("wtKpiBbmStockKg", `${fmtNum(liveResin.totActualStock, 1)} kg`);
  setText("wtKpiBbmStockSub", `BBM: ${fmtNum(liveResin.totBbm, 0)} | BBK: ${fmtNum(liveResin.totBbk, 0)} kg`);
  setText("wtKpiInputKg", `${fmtNum(stats.totNettInput, 1)} kg`);
  setText("wtKpiInputSub", `WIP Awal ${fmtNum(stats.totWipStart, 0)} + BBK ${fmtNum(stats.totBonRm + stats.totBonAux, 0)} − WIP Akhir ${fmtNum(stats.totWipEnd, 0)}`);
  setText("wtKpiOutputKg", `${fmtNum(stats.totOutput, 1)} kg`);
  setText("wtKpiOutputSub", `${fmtNum(stats.totOutput / 1000, 2)} Ton | ${fmtNum(stats.logs.length)} SPK`);
  setText("wtKpiWastePct", fmtPct(stats.rawGlobalPct, 2));
  setText("wtKpiWasteKg", `${fmtNum(stats.totWasteKg, 1)} kg • Dipakai di Executive Costing`);

  const diffGlobalPct = stats.rawGlobalPct - realStats.globalPct;
  setText("wtKpiWasteRealPct", fmtPct(realStats.globalPct, 2));
  setText("wtKpiWasteRealSub", `${fmtNum(realStats.totWasteKg, 1)} kg (Timbang) • Selisih WT−WR: ${diffGlobalPct >= 0 ? "+" : ""}${fmtPct(diffGlobalPct, 2)}`);

  const pBody = document.getElementById("wtProductBody"), pFoot = document.getElementById("wtProductFoot");
  if (pBody) {
    pBody.innerHTML = !stats.productRows.length
      ? `<tr><td colspan="12" class="table-empty">${isId ? "Belum ada data Waste Theory pada periode ini." : "No Waste Theory records match this filter."}</td></tr>`
      : stats.productRows.map((p) => {
          const wr = realStats.byProduct[p.product.toLowerCase()] || { wasteKg: 0, wastePct: 0 };
          const diffKg = p.wasteKg - wr.wasteKg;
          const diffPct = p.wastePct - wr.wastePct;
          const ok = (p.wastePct * 100) <= targetWastePct;
          return `<tr>
            <td><strong>${escapeHtml(p.product)}</strong></td>
            <td class="num">${fmtNum(p.count)}</td>
            <td class="num">${fmtNum(p.wipStartKg, 1)}</td>
            <td class="num">${fmtNum(p.bonRmKg, 1)}</td>
            <td class="num">${fmtNum(p.bonAuxKg, 1)}</td>
            <td class="num"><strong>${fmtNum(p.nettInputKg, 1)}</strong></td>
            <td class="num">${fmtNum(p.outputKg, 1)}</td>
            <td class="num">${fmtNum(p.wipEndKg, 1)}</td>
            <td class="num col-sim-highlight"><div class="waste-cmp-cell"><strong>${fmtPct(p.wastePct, 2)}</strong><small>${fmtNum(p.wasteKg, 1)} kg</small></div></td>
            <td class="num"><div class="waste-cmp-cell"><strong>${fmtPct(wr.wastePct, 2)}</strong><small>${fmtNum(wr.wasteKg, 1)} kg</small></div></td>
            <td class="num"><div class="waste-cmp-cell"><strong class="${Math.abs(diffPct) > 0.01 ? "text-warning" : "text-success"}">${diffPct >= 0 ? "+" : ""}${fmtPct(diffPct, 2)}</strong><small>${diffKg >= 0 ? "+" : ""}${fmtNum(diffKg, 1)} kg</small></div></td>
            <td><span class="pill ${ok ? "pill-success" : "pill-danger"}">${ok ? "ON TARGET" : "OVER TARGET"}</span></td>
          </tr>`;
        }).join("");
  }
  if (pFoot) {
    const totDiffKg = stats.totWasteKg - realStats.totWasteKg;
    pFoot.innerHTML = `<tr>
      <td>TOTAL (${stats.productRows.length})</td><td class="num">${fmtNum(stats.logs.length)}</td>
      <td class="num">${fmtNum(stats.totWipStart, 1)}</td><td class="num">${fmtNum(stats.totBonRm, 1)}</td><td class="num">${fmtNum(stats.totBonAux, 1)}</td>
      <td class="num">${fmtNum(stats.totNettInput, 1)}</td><td class="num">${fmtNum(stats.totOutput, 1)}</td><td class="num">${fmtNum(stats.totWipEnd, 1)}</td>
      <td class="num col-sim-highlight">${fmtPct(stats.rawGlobalPct, 2)} (${fmtNum(stats.totWasteKg, 1)} kg)</td>
      <td class="num">${fmtPct(realStats.globalPct, 2)} (${fmtNum(realStats.totWasteKg, 1)} kg)</td>
      <td class="num">${diffGlobalPct >= 0 ? "+" : ""}${fmtPct(diffGlobalPct, 2)} (${totDiffKg >= 0 ? "+" : ""}${fmtNum(totDiffKg, 1)} kg)</td>
      <td>—</td>
    </tr>`;
  }

  const visLogs = stats.logs.filter((w) => !q || w.spk.toLowerCase().includes(q) || w.product.toLowerCase().includes(q) || w.date.toLowerCase().includes(q) || w.line.toLowerCase().includes(q));
  const lBody = document.getElementById("wtLogBody"), lFoot = document.getElementById("wtLogFoot");
  if (lBody) {
    lBody.innerHTML = !visLogs.length
      ? `<tr><td colspan="14" class="table-empty">${isId ? "Belum ada catatan Waste Theory aktual." : "No matching WIP & Issued records."}</td></tr>`
      : visLogs.map((w) => {
          const wr = realStats.bySpk[String(w.spk || "").toUpperCase()] || { wasteKg: 0, wastePct: 0 };
          const diffKg = w.wasteKg - wr.wasteKg;
          const isOver = (w.wastePct * 100) > targetWastePct;
          return `<tr class="${isOver ? "row-low-stock" : ""}">
            <td>${escapeHtml(w.date)}</td><td><strong>${escapeHtml(w.spk)}</strong></td><td>${escapeHtml(w.line)}</td><td>${escapeHtml(w.product)}</td>
            <td class="num">${fmtNum(w.wipStartKg, 1)}</td><td class="num">${fmtNum(w.bonRmKg, 1)}</td><td class="num">${fmtNum(w.bonAuxKg, 1)}</td>
            <td class="num"><strong>${fmtNum(w.outputKg, 1)}</strong></td><td class="num">${fmtNum(w.wipEndKg, 1)}</td>
            <td class="num col-sim-highlight"><div class="waste-cmp-cell"><span class="pill ${isOver ? "pill-danger" : "pill-success"}">${fmtPct(w.wastePct, 2)}</span><small>${fmtNum(w.wasteKg, 1)} kg</small></div></td>
            <td class="num"><div class="waste-cmp-cell"><strong>${fmtPct(wr.wastePct, 2)}</strong><small>${fmtNum(wr.wasteKg, 1)} kg</small></div></td>
            <td class="num">${diffKg >= 0 ? "+" : ""}${fmtNum(diffKg, 1)} kg</td>
            <td class="wrap-col">${escapeHtml(w.notes || "—")}</td>
            <td><div class="action-group"><button type="button" class="btn-burgundy-ghost btn-sm" data-edit-wt="${escapeHtml(w.id)}">Edit</button><button type="button" class="btn-danger-ghost btn-sm" data-del-wt="${escapeHtml(w.id)}">Del</button></div></td>
          </tr>`;
        }).join("");
    lBody.querySelectorAll("[data-edit-wt]").forEach((btn) => btn.addEventListener("click", () => {
      const target = stats.logs.find((w) => w.id === btn.dataset.editWt) || state.wasteTheory.find((w) => w.id === btn.dataset.editWt);
      if (target) openWasteTheoryModal(target);
    }));
    lBody.querySelectorAll("[data-del-wt]").forEach((btn) => btn.addEventListener("click", async () => { if (confirm(`${isId ? "Hapus" : "Delete"} Waste Theory "${btn.dataset.delWt}"?`)) await deleteWasteTheoryFromFirebase(btn.dataset.delWt); }));
  }
  if (lFoot) {
    const sIn = visLogs.reduce((s, w) => s + w.nettInputKg, 0), sWaste = visLogs.reduce((s, w) => s + w.wasteKg, 0);
    lFoot.innerHTML = visLogs.length ? `<tr><td colspan="4">TOTAL (${visLogs.length} Logs)</td><td class="num">${fmtNum(visLogs.reduce((s, w) => s + w.wipStartKg, 0), 1)}</td><td class="num">${fmtNum(visLogs.reduce((s, w) => s + w.bonRmKg, 0), 1)}</td><td class="num">${fmtNum(visLogs.reduce((s, w) => s + w.bonAuxKg, 0), 1)}</td><td class="num">${fmtNum(visLogs.reduce((s, w) => s + w.outputKg, 0), 1)}</td><td class="num">${fmtNum(visLogs.reduce((s, w) => s + w.wipEndKg, 0), 1)}</td><td class="num col-sim-highlight">${fmtPct(sIn > 0 ? sWaste / sIn : 0, 2)} (${fmtNum(sWaste, 1)} kg)</td><td class="num">${fmtPct(realStats.globalPct, 2)} (${fmtNum(realStats.totWasteKg, 1)} kg)</td><td colspan="3">—</td></tr>` : "";
  }

  if (typeof Chart !== "undefined") {
    const c1 = document.getElementById("chartWtProduct");
    if (c1) {
      if (chartWtProduct) chartWtProduct.destroy();
      const labels = stats.productRows.map((p) => (p.product.length > 22 ? p.product.slice(0, 20) + "…" : p.product));
      chartWtProduct = new Chart(c1, {
        type: "bar",
        data: {
          labels,
          datasets: [
            { label: "Waste Theory (% — Costing)", data: stats.productRows.map((p) => +(p.wastePct * 100).toFixed(2)), backgroundColor: "#7a1735", borderRadius: 6 },
            { label: "Waste Real (% — Timbang)", data: stats.productRows.map((p) => +(((realStats.byProduct[p.product.toLowerCase()]?.wastePct) || 0) * 100).toFixed(2)), backgroundColor: "#0d7a6f", borderRadius: 6 }
          ]
        },
        options: { indexAxis: "y", responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } }, scales: { x: { beginAtZero: true }, y: { grid: { display: false } } } }
      });
    }
    const c2 = document.getElementById("chartWtTrend");
    if (c2) {
      if (chartWtTrend) chartWtTrend.destroy();
      const ordered = [...visLogs].reverse();
      chartWtTrend = new Chart(c2, {
        type: "bar",
        data: {
          labels: ordered.map((w) => w.spk),
          datasets: [
            { label: "FG ACC PPIC (kg)", data: ordered.map((w) => +w.outputKg.toFixed(1)), backgroundColor: "#7a1735", borderRadius: 6 },
            { label: "Waste Theory (kg)", data: ordered.map((w) => +w.wasteKg.toFixed(1)), backgroundColor: "#b45309", borderRadius: 6 },
            { label: "Waste Real Timbang (kg)", data: ordered.map((w) => +((realStats.bySpk[String(w.spk || "").toUpperCase()]?.wasteKg) || 0).toFixed(1)), backgroundColor: "#0d7a6f", borderRadius: 6 }
          ]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } }, scales: { y: { beginAtZero: true }, x: { grid: { display: false } } } }
      });
    }
  }
}

function updateWtModalPreview() {
  const wipStart = Math.max(0, parseFloat(document.getElementById("wtWipStartKg")?.value) || 0);
  const bonRm = Math.max(0, parseFloat(document.getElementById("wtBonRmKg")?.value) || 0);
  const bonAux = Math.max(0, parseFloat(document.getElementById("wtBonAuxKg")?.value) || 0);
  const output = Math.max(0, parseFloat(document.getElementById("wtOutputKg")?.value) || 0);
  const wipEnd = Math.max(0, parseFloat(document.getElementById("wtWipEndKg")?.value) || 0);
  const nettInput = wipStart + bonRm + bonAux - wipEnd, wasteKg = nettInput - output, wastePct = nettInput > 0 ? wasteKg / nettInput : 0;
  const txt = document.getElementById("wtPreviewFormulaText"), badge = document.getElementById("wtPreviewPctBadge");
  if (txt) txt.textContent = `Nett Input Film: ${fmtNum(nettInput, 1)} kg | Waste Theory: ${fmtNum(wasteKg, 1)} kg`;
  if (badge) { badge.textContent = fmtPct(wastePct, 2); badge.className = (wastePct * 100) <= (state.prodTargets?.wastePct || 1.7) ? "text-success" : "text-danger"; }
}

function openWasteTheoryModal(wt = null) {
  syncProductSelectOptions();
  const norm = wt ? normalizeWasteTheory(wt) : null, today = getLocalTodayStr();
  document.getElementById("wasteTheoryModalTitle").textContent = norm ? `Edit Waste Theory — ${norm.spk}` : t("wt_modal_title");
  document.getElementById("wtEditId").value = norm ? norm.id : "";
  document.getElementById("wtSpkSelect").value = "";
  document.getElementById("wtDate").value = norm ? norm.date : today;
  document.getElementById("wtSpk").value = norm ? norm.spk : "";
  document.getElementById("wtLine").value = norm ? norm.line : "Line 1";
  document.getElementById("wtProduct").value = norm ? norm.product : (getAllKnownProducts()[0] || PRODUCT_CATALOG[0]);
  document.getElementById("wtOutputKg").value = norm ? norm.outputKg : 0;
  const lastWt = (state.wasteTheory || [])[0];
  document.getElementById("wtWipStartKg").value = norm ? norm.wipStartKg : (lastWt ? lastWt.wipEndKg : 0);
  document.getElementById("wtBonRmKg").value = norm ? norm.bonRmKg : 0;
  document.getElementById("wtBonAuxKg").value = norm ? norm.bonAuxKg : 0;
  document.getElementById("wtWipEndKg").value = norm ? norm.wipEndKg : 0;
  document.getElementById("wtNotes").value = norm ? (norm.notes || "") : "";
  updateWtModalPreview();
  document.getElementById("wasteTheoryModal").classList.add("open");
}
function closeWasteTheoryModal() { document.getElementById("wasteTheoryModal")?.classList.remove("open"); }

/* ============================================================================
   PPIC — KEBUTUHAN RM & BP PER PRODUK (BON 4 SHIFT, SAK 25 KG -> AUTO BBK)
============================================================================ */
function renderPpicMaterialNeedPage(warehouse) {
  const isRm = warehouse === "rm";
  const body = document.getElementById(isRm ? "ppicRmNeedBody" : "ppicAuxNeedBody");
  if (!body) return;

  const q = (document.getElementById(isRm ? "rmNeedSearch" : "auxNeedSearch")?.value || "").trim().toLowerCase();
  const lineFilter = document.getElementById(isRm ? "rmNeedLineFilter" : "auxNeedLineFilter")?.value || "ALL";
  const statusFilter = document.getElementById(isRm ? "rmNeedStatusFilter" : "auxNeedStatusFilter")?.value || "PENDING";
  const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  const toSak = (kg) => (kg > 0 ? Math.ceil(kg / 25) : 0);

  const plans = (state.ppicJobOrders || [])
    .map((raw) => computeSpkMaterialPlan(raw, 4, 0))
    .filter((p) => !p.jo.isCanceled)
    .sort((a, b) =>
      (a.jo.scheduleDate || "9999-99-99").localeCompare(b.jo.scheduleDate || "9999-99-99") ||
      (a.jo.scheduleShift - b.jo.scheduleShift) ||
      (a.jo.priorityOrder - b.jo.priorityOrder)
    );

  if (isRm) {
    const pendingList = plans.filter((p) => !p.rmDone);
    const todayBonSak = pendingList.reduce((s, p) => s + toSak(p.rmPack.c4Kg) + toSak(p.rmPack.mlldpeKg) + toSak(p.rmPack.fillerKg), 0);
    const todayBonKg = todayBonSak * 25;
    const totalRemKg = pendingList.reduce((s, p) => s + p.remSpkRmKg, 0);
    const totalIssuedKg = plans.reduce((s, p) => s + p.issued.rmTotalKg, 0);
    const liveRmStock = getWarehouseLedger("rm").reduce((s, it) => s + it.actualQty, 0);

    setT("rmNeedKpiCount", `${fmtNum(pendingList.length)} SPK`);
    setT("rmNeedKpiSub", `Total ${fmtNum(plans.length)} SPK aktif di PPIC`);
    setT("rmNeedKpiTodayKg", `${fmtNum(todayBonSak)} Sak (${fmtNum(todayBonKg)} kg)`);
    setT("rmNeedKpiTodaySak", `Bulat kelipatan 25 kg/Sak • Paket 4 Shift`);
    setT("rmNeedKpiRemKg", `${fmtNum(totalRemKg, 1)} kg`);
    setT("rmNeedKpiIssuedSub", `Sudah BBK RM: ${fmtNum(totalIssuedKg, 0)} kg (${fmtNum(Math.round(totalIssuedKg / 25))} Sak)`);
    setT("rmNeedKpiStockKg", `${fmtNum(liveRmStock, 0)} kg`);
  } else {
    const pendingList = plans.filter((p) => !p.bpDone);
    const todayCore = pendingList.reduce((s, p) => s + p.bpPack.corePcs, 0);
    const todayCtn = pendingList.reduce((s, p) => s + p.bpPack.cartonBox, 0);
    const todayClingSak = pendingList.reduce((s, p) => s + toSak(p.bpPack.clingKg), 0);
    const remCore = pendingList.reduce((s, p) => s + p.remSpkBpRolls, 0);
    const issuedCore = plans.reduce((s, p) => s + p.issued.core, 0);

    const coreStock = matchInventoryItemForMaterial("core").reduce((s, x) => s + x.actualQty, 0);
    const ctnStock = matchInventoryItemForMaterial("carton").reduce((s, x) => s + x.actualQty, 0);
    const clingStock = matchInventoryItemForMaterial("cling").reduce((s, x) => s + x.actualQty, 0);

    setT("auxNeedKpiCount", `${fmtNum(pendingList.length)} SPK`);
    setT("auxNeedKpiSub", `Total ${fmtNum(plans.length)} SPK aktif di PPIC`);
    setT("auxNeedKpiTodayCore", `${fmtNum(todayCore)} pcs`);
    setT("auxNeedKpiTodayCtn", `Karton: ${fmtNum(todayCtn)} Box | Cling: ${fmtNum(todayClingSak)} Sak (${fmtNum(todayClingSak * 25)} kg)`);
    setT("auxNeedKpiRemCore", `${fmtNum(remCore)} pcs`);
    setT("auxNeedKpiIssuedSub", `Sudah BBK Core: ${fmtNum(issuedCore)} pcs`);
    setT("auxNeedKpiStockSummary", `Core ${fmtNum(coreStock)} | Box ${fmtNum(ctnStock)}`);
    setT("auxNeedKpiStockSub", `Cling Masterbatch: ${fmtNum(clingStock, 0)} kg (${fmtNum(Math.floor(clingStock / 25))} Sak)`);
  }

  const visible = plans.filter((p) => {
    const done = isRm ? p.rmDone : p.bpDone;
    if (statusFilter === "PENDING" && done) return false;
    if (statusFilter === "DONE" && !done) return false;
    if (lineFilter !== "ALL" && p.jo.line !== lineFilter) return false;
    if (q) {
      const hay = `${p.jo.spk} ${p.jo.customer} ${p.jo.product} ${p.jo.scheduleDate || ""} ${p.jo.line}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  body.innerHTML = !visible.length
    ? `<tr><td colspan="11" class="table-empty">Tidak ada SPK yang perlu dibon pada filter ini.</td></tr>`
    : visible.map((p) => {
        const done = isRm ? p.rmDone : p.bpDone;
        const schedBadge = p.jo.isScheduled
          ? `<strong>${escapeHtml(p.jo.scheduleDate)}</strong> <span class="pill pill-burgundy">S${p.jo.scheduleShift}</span>`
          : `<span class="pill pill-warning">Antrean PPIC</span>`;

        if (isRm) {
          const pk = p.rmPack;
          const c4Sak = toSak(pk.c4Kg), mlSak = toSak(pk.mlldpeKg), flSak = toSak(pk.fillerKg);
          const totSak = c4Sak + mlSak + flSak;
          const stPill = done
            ? `<span class="pill pill-success">SUDAH BON PENUH</span>`
            : p.issued.rmTotalKg > 0
              ? `<span class="pill pill-info">PARSIAL (Sisa ${fmtNum(p.remSpkRmRolls)} R)</span>`
              : `<span class="pill pill-warning">BELUM BON</span>`;
          return `<tr class="${done ? "row-completed" : ""}">
            <td>${schedBadge}</td>
            <td><strong>${escapeHtml(p.jo.line)}</strong></td>
            <td><strong>${escapeHtml(p.jo.spk)}</strong><div class="text-muted">${escapeHtml(p.jo.customer)}</div></td>
            <td class="wrap-col"><strong>${escapeHtml(p.jo.product)}</strong><div class="text-muted">${p.jo.micron}µm × ${p.jo.width}mm × ${fmtNum(p.jo.length)}m (${p.lk})</div></td>
            <td class="num"><strong>${fmtNum(p.jo.qtyRolls)} R</strong><div class="text-muted">Sisa Bon: ${fmtNum(p.remSpkRmRolls)} R</div></td>
            <td class="num"><strong>${fmtNum(p.cap100ShiftRolls)} R</strong><div class="text-muted">${fmtNum(p.cap100ShiftKg, 0)} kg/S</div></td>
            <td class="num col-sim-highlight"><strong>${fmtNum(totSak)} Sak (${fmtNum(totSak * 25)} kg)</strong><div class="text-muted">Paket ${fmtNum(pk.rolls)} R</div></td>
            <td class="num"><div class="need-breakdown-list">
              <span><em>C4:</em><strong>${fmtNum(c4Sak)} Sak (${fmtNum(c4Sak * 25)} kg)</strong></span>
              ${mlSak > 0 ? `<span><em>mLLDPE:</em><strong>${fmtNum(mlSak)} Sak (${fmtNum(mlSak * 25)} kg)</strong></span>` : ""}
              ${flSak > 0 ? `<span><em>Filler:</em><strong>${fmtNum(flSak)} Sak (${fmtNum(flSak * 25)} kg)</strong></span>` : ""}
            </div></td>
            <td class="num"><strong>${fmtNum(p.issued.rmTotalKg, 0)} kg</strong><div class="text-muted">${fmtNum(Math.round(p.issued.rmTotalKg / 25))} Sak (${p.issued.txCountRm} BBK)</div></td>
            <td>${stPill}</td>
            <td><button type="button" class="${done ? "btn-ghost" : "btn-primary"} btn-sm" data-auto-bon="rm|${escapeHtml(p.jo.spk)}">${done ? "Bon Tambahan" : "Proses Bon → BBK"}</button></td>
          </tr>`;
        } else {
          const pk = p.bpPack;
          const clSak = toSak(pk.clingKg);
          const stPill = done
            ? `<span class="pill pill-success">SUDAH BON PENUH</span>`
            : p.issued.core > 0
              ? `<span class="pill pill-info">PARSIAL (Sisa ${fmtNum(p.remSpkBpRolls)} R)</span>`
              : `<span class="pill pill-warning">BELUM BON</span>`;
          return `<tr class="${done ? "row-completed" : ""}">
            <td>${schedBadge}</td>
            <td><strong>${escapeHtml(p.jo.line)}</strong></td>
            <td><strong>${escapeHtml(p.jo.spk)}</strong><div class="text-muted">${escapeHtml(p.jo.customer)}</div></td>
            <td class="wrap-col"><strong>${escapeHtml(p.jo.product)}</strong><div class="text-muted">${p.jo.micron}µm × ${p.jo.width}mm × ${fmtNum(p.jo.length)}m (Isi ${p.rollsPerCarton}R/Box)</div></td>
            <td class="num"><strong>${fmtNum(p.jo.qtyRolls)} R</strong><div class="text-muted">Sisa Bon: ${fmtNum(p.remSpkBpRolls)} R</div></td>
            <td class="num"><strong>${fmtNum(p.cap100ShiftRolls)} R</strong><div class="text-muted">Core ${fmtNum(p.cap100ShiftRolls)}/S</div></td>
            <td class="num col-sim-highlight"><strong>${fmtNum(pk.rolls)} R</strong><div class="text-muted">Paket 4 Shift</div></td>
            <td class="num"><div class="need-breakdown-list">
              ${clSak > 0 ? `<span><em>Cling:</em><strong>${fmtNum(clSak)} Sak (${fmtNum(clSak * 25)} kg)</strong></span>` : ""}
              <span><em>Core:</em><strong>${fmtNum(pk.corePcs)} pcs</strong></span>
              <span><em>Karton:</em><strong>${fmtNum(pk.cartonBox)} Box</strong></span>
            </div></td>
            <td class="num"><strong>${fmtNum(p.issued.core)} Core</strong><div class="text-muted">Box: ${fmtNum(p.issued.carton)} | Cling: ${fmtNum(p.issued.cling, 0)}kg</div></td>
            <td>${stPill}</td>
            <td><button type="button" class="${done ? "btn-ghost" : "btn-primary"} btn-sm" data-auto-bon="aux|${escapeHtml(p.jo.spk)}">${done ? "Bon Tambahan" : "Proses Bon → BBK"}</button></td>
          </tr>`;
        }
      }).join("");

  body.querySelectorAll("[data-auto-bon]").forEach((btn) => btn.addEventListener("click", () => {
    const [wh, spk] = btn.dataset.autoBon.split("|");
    openPpicAutoBonModal(wh, spk);
  }));
}

function openPpicAutoBonModal(warehouse, spk) {
  const joRaw = state.ppicJobOrders.find((j) => j.spk === spk);
  if (!joRaw) return;
  const isRm = warehouse === "rm";
  const plan = computeSpkMaterialPlan(joRaw, 4, 0);
  activePpicBonPlan = { warehouse, spk, joRaw, plan };

  document.getElementById("pabWarehouse").value = warehouse;
  document.getElementById("pabSpk").value = spk;
  document.getElementById("pabModalTitle").textContent = isRm
    ? `Proses Bon Raw Material (Auto BBK RM — per Sak 25 kg) — ${spk}`
    : `Proses Bon Bahan Pembantu (Auto BBK BP) — ${spk}`;
  document.getElementById("pabTableSectionTitle").textContent = isRm
    ? "DAFTAR RAW MATERIAL — WAJIB PER SAK (25 KG/SAK) → AUTO BBK RM & POTONG STOK"
    : "DAFTAR BAHAN PEMBANTU — CLING PER SAK (25 KG), CORE & KARTON → AUTO BBK BP";

  document.getElementById("pabDate").value = plan.jo.scheduleDate || getLocalTodayStr();
  document.getElementById("pabShiftCount").value = "4";
  document.getElementById("pabWastePct").value = "0";
  const defRolls = isRm
    ? (plan.recBonRollsRm > 0 ? plan.recBonRollsRm : Math.min(plan.jo.qtyRolls, plan.cap100ShiftRolls * 4))
    : (plan.recBonRollsBp > 0 ? plan.recBonRollsBp : Math.min(plan.jo.qtyRolls, plan.cap100ShiftRolls * 4));
  document.getElementById("pabRollsQty").value = String(Math.max(1, defRolls));
  document.getElementById("pabNotes").value = `Keperluan Produksi ${spk} (${plan.jo.line} • Jadwal ${plan.jo.scheduleDate || getLocalTodayStr()} • Paket 4 Shift / ${fmtNum(defRolls)} Roll)`;

  renderPpicAutoBonModalTable();
  document.getElementById("ppicAutoBonModal").classList.add("open");
}

function closePpicAutoBonModal() {
  activePpicBonPlan = null;
  document.getElementById("ppicAutoBonModal")?.classList.remove("open");
}

function renderPpicAutoBonModalTable() {
  if (!activePpicBonPlan) return;
  const { warehouse, joRaw } = activePpicBonPlan;
  const isRm = warehouse === "rm";
  const wastePct = Math.min(20, Math.max(0, parseFloat(document.getElementById("pabWastePct")?.value) || 0));
  const rolls = Math.max(1, parseInt(document.getElementById("pabRollsQty")?.value, 10) || 1);
  const plan = computeSpkMaterialPlan(joRaw, 4, wastePct);
  const pack = plan.calcPackForRolls(rolls);
  activePpicBonPlan.plan = plan;
  activePpicBonPlan.pack = pack;

  const sumBox = document.getElementById("pabSpkSummary");
  if (sumBox) {
    sumBox.innerHTML = `<div class="sj-sum-grid">
      <div><small>SPK &amp; Customer:</small> <strong>${escapeHtml(plan.jo.spk)} — ${escapeHtml(plan.jo.customer)}</strong></div>
      <div><small>Produk &amp; Line:</small> <strong>${escapeHtml(plan.jo.product)} (${escapeHtml(plan.jo.line)} • Jadwal ${escapeHtml(plan.jo.scheduleDate || "Antrean")})</strong></div>
      <div><small>Kapasitas 100% / Shift:</small> <strong>${fmtNum(plan.cap100ShiftRolls)} Roll/Shift (${fmtNum(plan.cap100ShiftKg, 1)} kg) → 4 Shift = ${fmtNum(plan.cap100ShiftRolls * 4)} Roll</strong></div>
      <div><small>Progress Bon SPK:</small> <strong>Order ${fmtNum(plan.jo.qtyRolls)} R • Sisa Belum Bon: ${fmtNum(isRm ? plan.remSpkRmRolls : plan.remSpkBpRolls)} R</strong></div>
    </div>`;
  }

  const hintEl = document.getElementById("pabRuleHint");
  if (hintEl) {
    hintEl.innerHTML = `<span>Bon material (kg) otomatis dibulatkan ke <strong>Sak utuh (kelipatan 25 kg/Sak, tidak ecer)</strong> untuk target <strong>${fmtNum(rolls)} Roll</strong>.</span><span class="pill pill-burgundy">1 Sak = 25 kg</span>`;
  }

  const defs = isRm
    ? [
        { key: "c4", label: "LLDPE C4 (Butene)", calcQty: pack.c4Kg, unit: "kg", fallbackCode: "RM-C4-01", fallbackPrice: RESIN_LIST[0].price },
        { key: "mlldpe", label: "mLLDPE (Metallocene)", calcQty: pack.mlldpeKg, unit: "kg", fallbackCode: "RM-ML-01", fallbackPrice: RESIN_LIST[1].price },
        { key: "filler", label: "Filler CaCO3 / Oxo-Bio", calcQty: pack.fillerKg, unit: "kg", fallbackCode: "RM-FL-01", fallbackPrice: RESIN_LIST[3].price }
      ]
    : [
        { key: "cling", label: "Cling Masterbatch / PIB", calcQty: pack.clingKg, unit: "kg", fallbackCode: "AUX-CL-01", fallbackPrice: RESIN_LIST[2].price },
        { key: "core", label: `Paper Core (${fmtNum(plan.jo.coreRoll, 2)} kg)`, calcQty: pack.corePcs, unit: "pcs", fallbackCode: "AUX-CR-01", fallbackPrice: 2200 },
        { key: "carton", label: `Carton Box (Isi ${plan.rollsPerCarton}R)`, calcQty: pack.cartonBox, unit: "pcs", fallbackCode: "AUX-CT-01", fallbackPrice: 12000 }
      ];

  const rows = defs.filter((d) => d.calcQty > 0).map((d) => {
    const matched = matchInventoryItemForMaterial(d.key)[0] || null;
    const stock = matchInventoryItemForMaterial(d.key).reduce((s, x) => s + (Number(x.actualQty) || 0), 0);
    const unit = matched?.unit || d.unit;
    const isSackMode = unit.toLowerCase() === "kg";
    const sacks = isSackMode ? Math.ceil(d.calcQty / 25) : 0;
    const actualQty = isSackMode ? sacks * 25 : Math.ceil(d.calcQty);
    return {
      key: d.key,
      code: matched?.code || d.fallbackCode,
      name: matched?.name || d.label,
      unit, isSackMode, sacks,
      price: Number(matched?.price) || d.fallbackPrice,
      calcQty: d.calcQty,
      actualQty,
      stock
    };
  });
  activePpicBonPlan.rows = rows;

  const body = document.getElementById("pabItemsBody");
  if (body) {
    body.innerHTML = !rows.length
      ? `<tr><td colspan="7" class="table-empty">Tidak ada item material yang dibutuhkan (&gt; 0).</td></tr>`
      : rows.map((r, idx) => {
          const dec = r.isSackMode ? 1 : 0;
          const ok = r.stock >= r.actualQty;
          const inputCell = r.isSackMode
            ? `<div class="sak-input-wrap"><input type="number" class="input-table sm" data-pab-sak-idx="${idx}" value="${r.sacks}" min="0" step="1" /><span class="sak-unit-tag">Sak</span></div>`
            : `<div class="sak-input-wrap"><input type="number" class="input-table sm" data-pab-qty-idx="${idx}" value="${r.actualQty}" min="0" step="1" /><span class="sak-unit-tag">${escapeHtml(r.unit)}</span></div>`;
          const totalCell = r.isSackMode
            ? `<strong id="pabTotalCell_${idx}">${fmtNum(r.actualQty)} kg</strong><div class="text-muted">${fmtNum(r.sacks)} × 25 kg</div>`
            : `<strong id="pabTotalCell_${idx}">${fmtNum(r.actualQty)} ${escapeHtml(r.unit)}</strong>`;
          return `<tr id="pabRow_${idx}" class="${!ok ? "row-low-stock" : ""}">
            <td><strong>${escapeHtml(r.code)}</strong></td>
            <td><strong>${escapeHtml(r.name)}</strong></td>
            <td class="num">${fmtNum(r.calcQty, dec)} ${escapeHtml(r.unit)}</td>
            <td class="num col-sim-highlight">${inputCell}</td>
            <td class="num col-sim-highlight">${totalCell}</td>
            <td class="num">${fmtNum(r.stock, dec)} ${escapeHtml(r.unit)}</td>
            <td id="pabStatusCell_${idx}"><span class="pill ${ok ? "pill-success" : "pill-danger"}">${ok ? "CUKUP" : "STOK KURANG"}</span></td>
          </tr>`;
        }).join("");

    const updateRowLive = (i) => {
      const r = activePpicBonPlan?.rows?.[i]; if (!r) return;
      const totEl = document.getElementById(`pabTotalCell_${i}`);
      const stEl = document.getElementById(`pabStatusCell_${i}`);
      const trEl = document.getElementById(`pabRow_${i}`);
      const ok = r.stock >= r.actualQty;
      if (totEl) {
        totEl.textContent = r.isSackMode ? `${fmtNum(r.actualQty)} kg` : `${fmtNum(r.actualQty)} ${r.unit}`;
        const sub = totEl.nextElementSibling;
        if (sub && r.isSackMode) sub.textContent = `${fmtNum(r.sacks)} × 25 kg`;
      }
      if (stEl) stEl.innerHTML = `<span class="pill ${ok ? "pill-success" : "pill-danger"}">${ok ? "CUKUP" : "STOK KURANG"}</span>`;
      if (trEl) trEl.classList.toggle("row-low-stock", !ok);
    };

    body.querySelectorAll("[data-pab-sak-idx]").forEach((inp) => inp.addEventListener("input", () => {
      const i = parseInt(inp.dataset.pabSakIdx, 10), r = activePpicBonPlan?.rows?.[i];
      if (!r) return;
      r.sacks = Math.max(0, Math.round(parseFloat(inp.value) || 0));
      r.actualQty = r.sacks * 25;
      updateRowLive(i);
    }));
    body.querySelectorAll("[data-pab-qty-idx]").forEach((inp) => inp.addEventListener("input", () => {
      const i = parseInt(inp.dataset.pabQtyIdx, 10), r = activePpicBonPlan?.rows?.[i];
      if (!r) return;
      r.actualQty = Math.max(0, Math.round(parseFloat(inp.value) || 0));
      updateRowLive(i);
    }));
  }
}

function buildPpicAutoBonWaText() {
  if (!activePpicBonPlan) return "";
  const { warehouse, plan, rows } = activePpicBonPlan;
  const isRm = warehouse === "rm";
  const rolls = parseInt(document.getElementById("pabRollsQty")?.value, 10) || 0;
  const dateStr = document.getElementById("pabDate")?.value || getLocalTodayStr();
  const lines = [
    `*INFO BON ${isRm ? "RAW MATERIAL" : "BAHAN PEMBANTU"} — PPIC / GUDANG PT. SPS*`,
    `Tanggal : ${dateStr}`,
    `SPK / Line : *${plan.jo.spk}* (${plan.jo.customer}) — ${plan.jo.line}`,
    `Produk  : ${plan.jo.product} (${plan.jo.micron}µm × ${plan.jo.width}mm × ${fmtNum(plan.jo.length)}m)`,
    `Kebutuhan Bon : *${fmtNum(rolls)} Rolls* (Kapasitas 100%: ${fmtNum(plan.cap100ShiftRolls)} R/Shift)`,
    `--------------------------------`
  ];
  (rows || []).filter((r) => r.actualQty > 0).forEach((r) => {
    const qtyText = r.isSackMode ? `*${fmtNum(r.sacks)} Sak (${fmtNum(r.actualQty)} kg)*` : `*${fmtNum(r.actualQty)} ${r.unit}*`;
    lines.push(`• ${r.name} [${r.code}] : ${qtyText}`);
  });
  lines.push(`--------------------------------`);
  lines.push(`Catatan: ${document.getElementById("pabNotes")?.value || "-"}`);
  return lines.join("\n");
}

/* ============================================================================
   WAREHOUSE BBM / BBK INTERNAL BERSIH (PER SAK 25 KG) + PRINT BON NCR
============================================================================ */
function renderWhTxPage(warehouse, direction) {
  const prefix = `${warehouse}${direction === "BBM" ? "Bbm" : "Bbk"}`;
  const body = document.getElementById(`${prefix}Body`);
  if (!body) return;

  const isId = state.lang === "id";
  const q = (document.getElementById(`${prefix}Search`)?.value || "").trim().toLowerCase();
  const allTx = (state.whTransactions || []).map((x) => normalizeWhTx(x)).filter((x) => x.warehouse === warehouse && x.direction === direction);

  const curMonth = getLocalTodayStr().slice(0, 7);
  const totQty = allTx.reduce((s, x) => s + x.qty, 0);
  const monthQty = allTx.filter((x) => x.date.startsWith(curMonth)).reduce((s, x) => s + x.qty, 0);
  const totVal = allTx.reduce((s, x) => s + x.totalCost, 0);
  const unitSuffix = warehouse === "rm" ? " kg" : "";

  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setText(`${prefix}KpiCount`, fmtNum(allTx.length));
  setText(`${prefix}KpiQty`, `${fmtNum(totQty, warehouse === "rm" ? 1 : 0)}${unitSuffix}`);
  setText(`${prefix}KpiMonthQty`, `${fmtNum(monthQty, warehouse === "rm" ? 1 : 0)}${unitSuffix}`);
  setText(`${prefix}KpiVal`, fmtRp(totVal));

  const visible = allTx.filter((x) => !q || x.docNo.toLowerCase().includes(q) || x.code.toLowerCase().includes(q) || x.name.toLowerCase().includes(q) || x.supplier.toLowerCase().includes(q) || x.spk.toLowerCase().includes(q) || x.line.toLowerCase().includes(q));
  const isBbk = direction === "BBK", colSpan = isBbk ? 12 : 11;
  body.innerHTML = !visible.length
    ? `<tr><td colspan="${colSpan}" class="table-empty">${isId ? `Belum ada transaksi ${direction} ${warehouse.toUpperCase()}.` : `No ${direction} ${warehouse.toUpperCase()} transactions found.`}</td></tr>`
    : visible.map((x) => {
        const isKg = x.unit.toLowerCase() === "kg";
        const dec = isKg ? 1 : 0;
        const sakSub = (isBbk && isKg) ? `<div class="text-muted">${fmtNum(Math.round(x.qty / 25))} Sak</div>` : "";
        const midCols = isBbk
          ? `<td><strong>${escapeHtml(x.spk || "—")}</strong></td><td>${escapeHtml(x.line || "—")}</td><td>${escapeHtml(x.code)}</td><td><strong>${escapeHtml(x.name)}</strong></td>`
          : `<td>${escapeHtml(x.code)}</td><td><strong>${escapeHtml(x.name)}</strong></td><td>${escapeHtml(x.supplier || "—")}</td>`;
        return `<tr>
          <td>${escapeHtml(x.date)}</td><td><strong>${escapeHtml(x.docNo)}</strong></td>${midCols}
          <td class="num"><strong>${fmtNum(x.qty, dec)}</strong>${sakSub}</td><td>${escapeHtml(x.unit)}</td>
          <td class="num">${fmtRp(x.price)}</td><td class="num"><strong>${fmtRp(x.totalCost)}</strong></td>
          <td class="wrap-col">${escapeHtml(x.notes || "—")}</td>
          <td><div class="action-group">
            <button type="button" class="btn-info-ghost btn-sm" data-print-tx="${escapeHtml(x.id)}" title="Print Bon ${direction}">Print</button>
            <button type="button" class="btn-burgundy-ghost btn-sm" data-edit-tx="${escapeHtml(x.id)}">Edit</button>
            <button type="button" class="btn-danger-ghost btn-sm" data-del-tx="${escapeHtml(x.id)}">Del</button>
          </div></td>
        </tr>`;
      }).join("");

  body.querySelectorAll("[data-print-tx]").forEach((btn) => btn.addEventListener("click", () => {
    const target = state.whTransactions.find((x) => x.id === btn.dataset.printTx);
    if (target) printWhBonDocument(normalizeWhTx(target));
  }));
  body.querySelectorAll("[data-edit-tx]").forEach((btn) => btn.addEventListener("click", () => {
    const target = state.whTransactions.find((x) => x.id === btn.dataset.editTx);
    if (target) openWhTxModal(target.warehouse, target.direction, target);
  }));
  body.querySelectorAll("[data-del-tx]").forEach((btn) => btn.addEventListener("click", async () => {
    if (confirm(`${isId ? "Hapus permanen transaksi" : "Permanently delete transaction"} "${btn.dataset.delTx}"?`)) await deleteWhTxFromFirebase(btn.dataset.delTx);
  }));
}

function syncWhTxSakMode() {
  const dir = document.getElementById("whTxDirection")?.value || "BBM";
  const unit = (document.getElementById("whTxUnit")?.value || "").trim().toLowerCase();
  const isBbkKg = dir === "BBK" && unit === "kg";
  const sacksWrap = document.getElementById("whTxSacksWrap");
  const sacksEl = document.getElementById("whTxSacks");
  const qtyEl = document.getElementById("whTxQty");
  const qtyLbl = document.getElementById("whTxQtyLabel");

  if (sacksWrap) sacksWrap.style.display = isBbkKg ? "" : "none";
  if (qtyEl) {
    qtyEl.readOnly = isBbkKg;
    qtyEl.classList.toggle("locked-cell", isBbkKg);
  }
  if (qtyLbl) qtyLbl.textContent = isBbkKg ? "Total Qty (kg — Auto ×25)" : t("lbl_qty", "Jumlah (Qty)");

  if (isBbkKg && sacksEl && qtyEl) {
    const sacks = Math.max(0, Math.round(parseFloat(sacksEl.value) || 0));
    qtyEl.value = String(sacks * 25);
  }
}

function openWhTxModal(warehouse, direction, tx = null) {
  syncProductSelectOptions();
  const isBbk = direction === "BBK", isId = state.lang === "id";
  const whNames = { rm: "RM", aux: isId ? "Bahan Pembantu" : "Supporting", tech: isId ? "Gutek" : "Tech" };
  const today = getLocalTodayStr(), norm = tx ? normalizeWhTx(tx, warehouse, direction) : null;

  document.getElementById("whTxModalTitle").textContent = norm ? `Edit ${direction} ${whNames[warehouse]} — ${norm.docNo}` : `${isId ? "Tambah" : "Add"} ${direction} ${whNames[warehouse]}`;
  document.getElementById("whTxEditId").value = norm ? norm.id : "";
  document.getElementById("whTxWarehouse").value = warehouse;
  document.getElementById("whTxDirection").value = direction;
  document.getElementById("whTxDocLabel").textContent = isBbk ? t("th_bbk_no", "No. BBK") : t("th_doc_no", "No. BBM");

  document.querySelectorAll("#whTxModal .bbm-only-field").forEach((el) => {
    el.style.display = isBbk ? "none" : "";
  });
  document.getElementById("whTxSpkWrap").style.display = isBbk ? "" : "none";
  document.getElementById("whTxLineWrap").style.display = isBbk ? "" : "none";

  const pickSel = document.getElementById("whTxItemPick");
  if (pickSel) {
    const ledger = getWarehouseLedger(warehouse);
    pickSel.innerHTML = `<option value="">${isId ? "-- Pilih Item dari Stok (Opsional) --" : "-- Pick Item from Stock (Optional) --"}</option>` +
      ledger.map((it) => `<option value="${escapeHtml(it.id)}">${escapeHtml(it.code)} — ${escapeHtml(it.name)} (${isId ? "Stok" : "Stock"}: ${fmtNum(it.actualQty, it.unit === "kg" ? 1 : 0)} ${escapeHtml(it.unit)} | ${fmtRp(it.price)})</option>`).join("");
    pickSel.value = "";
  }

  document.getElementById("whTxDate").value = norm ? norm.date : today;
  document.getElementById("whTxDocNo").value = norm ? norm.docNo : `${direction}-${warehouse.toUpperCase()}-${today.replace(/-/g, "").slice(4)}-${String((state.whTransactions.length % 99) + 1).padStart(2, "0")}`;
  document.getElementById("whTxSupplier").value = (!isBbk && norm) ? norm.supplier : "";
  document.getElementById("whTxSpk").value = norm ? norm.spk : "";
  document.getElementById("whTxLine").value = norm ? (norm.line || "Line 1") : "Line 1";
  document.getElementById("whTxCode").value = norm ? norm.code : "";
  document.getElementById("whTxName").value = norm ? norm.name : "";
  const unitVal = norm ? norm.unit : (warehouse === "rm" ? "kg" : "pcs");
  document.getElementById("whTxUnit").value = unitVal;
  const initQty = norm ? norm.qty : (isBbk && unitVal.toLowerCase() === "kg" ? 25 : 0);
  document.getElementById("whTxSacks").value = String(Math.max(1, Math.ceil(initQty / 25)));
  document.getElementById("whTxQty").value = initQty;
  document.getElementById("whTxPrice").value = norm ? norm.price : 0;
  document.getElementById("whTxAlamat").value = (!isBbk && norm) ? norm.alamat : "";
  document.getElementById("whTxKota").value = (!isBbk && norm) ? norm.kota : "Mojokerto";
  document.getElementById("whTxNoOp").value = (!isBbk && norm) ? norm.noOp : "";
  document.getElementById("whTxNoOpb").value = (!isBbk && norm) ? norm.noOpb : "";
  document.getElementById("whTxTglJt").value = (!isBbk && norm) ? norm.tglJt : (isBbk ? "" : "30 Hari");
  document.getElementById("whTxDiscount").value = (!isBbk && norm) ? norm.discount : 0;
  document.getElementById("whTxBiayaLain").value = (!isBbk && norm) ? norm.biayaLain : 0;
  document.getElementById("whTxNotes").value = norm ? norm.notes : "";

  syncWhTxSakMode();
  document.getElementById("whTxModal").classList.add("open");
}
function closeWhTxModal() { document.getElementById("whTxModal")?.classList.remove("open"); }

function printWhBonDocument(tx) {
  const isBbk = tx.direction === "BBK";
  const deptMap = { rm: "RAW MATERIAL", aux: "BAHAN PEMBANTU", tech: "GUDANG TEKNIK" };
  const deptLabel = deptMap[tx.warehouse] || tx.warehouse.toUpperCase();
  const titleText = isBbk ? "BON BARANG KELUAR (INTERNAL)" : "BON BARANG MASUK";

  const ledgerItem = getWarehouseLedger(tx.warehouse).find((it) => it.code.toUpperCase() === String(tx.code || "").toUpperCase());
  const curStock = ledgerItem ? ledgerItem.actualQty : tx.qty;
  const grossVal = tx.qty * tx.price;
  const nettoVal = Math.max(0, grossVal - (isBbk ? 0 : (tx.discount || 0)));
  const finalVal = nettoVal + (isBbk ? 0 : (tx.biayaLain || 0));
  const fmtDec = (n) => (Number(n) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const dateDisplay = formatDmySlash(tx.date);
  const isKg = String(tx.unit || "").toLowerCase() === "kg";
  const sakText = isKg ? `${fmtNum(Math.round(tx.qty / 25))} Sak` : "—";

  const metaLeft = isBbk
    ? `<tr><td class="lbl">Tujuan Line</td><td class="sep">:</td><td><strong>${escapeHtml(tx.line || "Line 1")}</strong></td></tr>
       <tr><td class="lbl">No. SPK</td><td class="sep">:</td><td><strong>${escapeHtml(tx.spk || "-")}</strong></td></tr>
       <tr><td class="lbl">Keperluan</td><td class="sep">:</td><td>${escapeHtml(tx.notes || "-")}</td></tr>`
    : `<tr><td class="lbl">Supplier</td><td class="sep">:</td><td><strong>${escapeHtml(tx.supplier || "-")}</strong></td></tr>
       <tr><td class="lbl">Alamat</td><td class="sep">:</td><td>${escapeHtml(tx.alamat || "-")}</td></tr>
       <tr><td class="lbl">Kota</td><td class="sep">:</td><td>${escapeHtml(tx.kota || "MOJOKERTO")}</td></tr>
       <tr><td class="lbl">Keterangan</td><td class="sep">:</td><td>${escapeHtml(tx.notes || "-")}</td></tr>`;

  const metaRight = isBbk
    ? `<tr><td class="lbl">No. BBK</td><td class="sep">:</td><td><strong>${escapeHtml(tx.docNo)}</strong></td></tr>
       <tr><td class="lbl">Tanggal</td><td class="sep">:</td><td>${escapeHtml(dateDisplay)}</td></tr>
       <tr><td class="lbl">Gudang</td><td class="sep">:</td><td><strong>${escapeHtml(deptLabel)}</strong></td></tr>`
    : `<tr><td class="lbl">Nomor</td><td class="sep">:</td><td><strong>${escapeHtml(tx.docNo)}</strong></td></tr>
       <tr><td class="lbl">Tanggal</td><td class="sep">:</td><td>${escapeHtml(dateDisplay)}</td></tr>
       <tr><td class="lbl">Tanggal JT</td><td class="sep">:</td><td>${escapeHtml(tx.tglJt || "-")}</td></tr>
       <tr><td class="lbl">Departemen</td><td class="sep">:</td><td><strong>${escapeHtml(deptLabel)}</strong></td></tr>`;

  const tableHtml = isBbk
    ? `<table class="item-table">
        <thead><tr><th style="width:28px;">No.</th><th style="width:110px;">Kd Barang</th><th>Nama Barang</th><th class="num">Kemasan</th><th class="num">Qty Keluar</th><th>Satuan</th><th class="num">Stock Skrg</th><th class="num">Total Nilai</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>${escapeHtml(tx.code)}</td><td><strong>${escapeHtml(tx.name)}</strong></td><td class="num"><strong>${sakText}</strong></td><td class="num"><strong>${fmtDec(tx.qty)}</strong></td><td>${escapeHtml(tx.unit.toUpperCase())}</td><td class="num">${fmtDec(curStock)}</td><td class="num"><strong>Rp ${fmtDec(grossVal)}</strong></td></tr>
        </tbody>
      </table>`
    : `<table class="item-table">
        <thead><tr><th style="width:26px;">No.</th><th style="width:105px;">Kd Barang</th><th>Nama</th><th class="num">Qty</th><th class="num">Disc</th><th>No. OP</th><th>No. OPB</th><th class="num">Stock Skrg</th><th>Satuan</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>${escapeHtml(tx.code)}</td><td><strong>${escapeHtml(tx.name)}</strong></td><td class="num">${fmtDec(tx.qty)}</td><td class="num">${fmtDec(tx.discount || 0)}</td><td>${escapeHtml(tx.noOp || "-")}</td><td>${escapeHtml(tx.noOpb || "-")}</td><td class="num">${fmtDec(curStock)}</td><td>${escapeHtml(tx.unit.toUpperCase())}</td></tr>
          <tr class="price-row"><td colspan="3"><em>Departemen: ${escapeHtml(deptLabel)}</em></td><td colspan="3" class="num">@ Rp ${fmtDec(tx.price)} / ${escapeHtml(tx.unit.toUpperCase())}</td><td colspan="3" class="num"><strong>= Rp ${fmtDec(grossVal)}</strong></td></tr>
        </tbody>
      </table>`;

  const summaryRight = isBbk
    ? `<table class="sum-table">
        <tr><td>Jumlah Kemasan</td><td class="num"><strong>${sakText}</strong></td></tr>
        <tr><td>Total Qty Keluar</td><td class="num"><strong>${fmtDec(tx.qty)} ${escapeHtml(tx.unit.toUpperCase())}</strong></td></tr>
        <tr class="total-line"><td>Nilai Pengeluaran</td><td class="num">Rp ${fmtDec(grossVal)}</td></tr>
      </table>`
    : `<table class="sum-table">
        <tr><td>Gross</td><td class="num">${fmtDec(grossVal)}</td></tr>
        <tr><td>Discount</td><td class="num">${fmtDec(tx.discount || 0)}</td></tr>
        <tr><td>Netto</td><td class="num">${fmtDec(nettoVal)}</td></tr>
        <tr><td>Biaya Lain-Lain</td><td class="num">${fmtDec(tx.biayaLain || 0)}</td></tr>
        <tr class="total-line"><td>Nilai</td><td class="num">Rp ${fmtDec(finalVal)}</td></tr>
      </table>`;

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(titleText)} — ${escapeHtml(tx.docNo)}</title>
  <style>
    @page { size: 215mm 140mm; margin: 8mm 10mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: "Courier New", Courier, monospace; font-size: 11px; color: #111; background: #fff; line-height: 1.35; }
    .toolbar-noprint { background: #2b0913; color: #fff; padding: 10px 16px; display: flex; justify-content: space-between; align-items: center; font-family: sans-serif; margin-bottom: 12px; }
    .toolbar-noprint button { background: #fff; color: #2b0913; border: none; padding: 6px 14px; border-radius: 6px; font-weight: 700; cursor: pointer; margin-left: 8px; }
    .sheet { width: 100%; max-width: 790px; margin: 0 auto; padding: 6px 10px; }
    .top-bar { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px; }
    .co-box { display: flex; align-items: center; gap: 10px; }
    .co-box img { width: 38px; height: 38px; object-fit: contain; }
    .co-name { font-size: 13px; font-weight: 700; letter-spacing: 0.5px; }
    .doc-title { font-size: 15px; font-weight: 700; letter-spacing: 1px; text-align: center; flex: 1; padding-top: 4px; }
    .meta-grid { display: grid; grid-template-columns: 1.35fr 1fr; gap: 16px; margin-bottom: 10px; font-size: 10.5px; }
    .meta-table { width: 100%; border-collapse: collapse; }
    .meta-table td { padding: 1.5px 3px; vertical-align: top; }
    .meta-table td.lbl { width: 92px; }
    .meta-table td.sep { width: 10px; }
    .item-table { width: 100%; border-collapse: collapse; margin-top: 4px; font-size: 10.5px; }
    .item-table th { border-top: 1px solid #111; border-bottom: 1px solid #111; padding: 4px 4px; text-align: left; font-weight: 700; }
    .item-table td { padding: 5px 4px; vertical-align: top; }
    .item-table .num { text-align: right; }
    .price-row td { padding-top: 2px; padding-bottom: 10px; }
    .summary-area { display: grid; grid-template-columns: 1.4fr 1fr; gap: 16px; border-top: 1px solid #111; padding-top: 8px; margin-top: 24px; }
    .sum-table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
    .sum-table td { padding: 2px 4px; }
    .sum-table td.num { text-align: right; }
    .sum-table tr.total-line td { font-weight: 700; border-top: 1px solid #111; padding-top: 4px; }
    .sig-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 16px; text-align: center; font-size: 10.5px; }
    .sig-box { display: flex; flex-direction: column; justify-content: space-between; min-height: 76px; }
    .sig-line { margin-top: 44px; }
    @media print { .toolbar-noprint { display: none !important; } .sheet { max-width: none; padding: 0; } }
  </style>
</head>
<body>
  <div class="toolbar-noprint">
    <span><strong>${escapeHtml(titleText)}</strong> — ${escapeHtml(tx.docNo)} (${escapeHtml(deptLabel)})</span>
    <div><button onclick="window.print()">Cetak Sekarang</button><button onclick="window.close()">Tutup</button></div>
  </div>
  <div class="sheet">
    <div class="top-bar">
      <div class="co-box"><img src="./logosps.jpeg" alt="SPS" onerror="this.style.display='none';" /><div><div class="co-name">PT. SURYA PACKAGING SENTOSA</div><div style="font-size:10px;">Divisi Stretch Film — Ngoro, Mojokerto</div></div></div>
      <div class="doc-title">${escapeHtml(titleText)}</div>
      <div style="width:110px;text-align:right;font-size:10px;">${escapeHtml(dateDisplay)}</div>
    </div>
    <div class="meta-grid">
      <table class="meta-table">${metaLeft}</table>
      <table class="meta-table">${metaRight}</table>
    </div>
    ${tableHtml}
    <div class="summary-area">
      <div class="sig-grid">
        <div class="sig-box"><div>${isBbk ? "Produksi / Peminta" : "PPIC"}</div><div class="sig-line">( ..................... )</div></div>
        <div class="sig-box"><div>Mengetahui</div><div class="sig-line">( ..................... )</div></div>
        <div class="sig-box"><div>Gudang, ${escapeHtml(dateDisplay)}</div><div class="sig-line">( ..................... )</div></div>
      </div>
      ${summaryRight}
    </div>
  </div>
</body>
</html>`;

  const w = window.open("", "_blank", "width=880,height=620");
  if (!w) { showToast("warning", "Popup Diblokir", "Izinkan popup browser untuk membuka tampilan Print Bon."); return; }
  w.document.open(); w.document.write(html); w.document.close();
}
/* ============================================================================
   app.js (v11 FULL) — BAGIAN 5 / 5 (PENUTUP TERAKHIR)
   - DATABASE BARCODE TERPISAH 3L & 5L (SUR-...-3L / -5L • 1–6 ROLL) + PRINT STIKER
   - SURAT JALAN FG (SJ FG) — SCANNER BARCODE (VALIDASI PRODUK, LAYER 3L/5L & STOK)
   - PPIC INVENTORY LEDGER & FG STOCK (ACC PPIC + AUTO-RESCHEDULE SELISIH)
   - UPLOAD / DOWNLOAD TEMPLATE .TXT & EXCELJS EXPORT / IMPORT
   - MAINTENANCE DEPT (BBK & PM SCHEDULE)
   - MASTER REFRESH, EVENT WIRING (v11), HELPER PO 4100085971 & APP BOOTSTRAP
============================================================================ */

/* ============================================================================
   PPIC — DATABASE BARCODE SUR-...-3L / -5L (1–6 ROLL) & PRINT STIKER
============================================================================ */
function renderCartonDbPage() {
  const body = document.getElementById("ppicCartonDbBody"); if (!body) return;
  const isId = state.lang === "id";
  const catFilter = document.getElementById("ctnCategoryFilter")?.value || "ALL";
  const layerFilter = document.getElementById("ctnLayerFilter")?.value || "ALL";
  const q = (document.getElementById("ctnSearch")?.value || "").trim().toLowerCase();
  const all = (state.cartonDb || []).map((c) => normalizeCartonDbItem(c));

  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  const totLabels = all.reduce((s, c) => s + getCartonRollTiers(c.stdRolls).length, 0);
  setText("ctnKpiProducts", fmtNum(all.length));
  setText("ctnKpiLabels", fmtNum(totLabels));

  const visible = all
    .filter((c) =>
      (catFilter === "ALL" || c.category === catFilter) &&
      (layerFilter === "ALL" || c.layerKey === layerFilter) &&
      (!q || c.prefix.toLowerCase().includes(q) || c.product.toLowerCase().includes(q) || c.category.toLowerCase().includes(q) || c.layerKey.toLowerCase().includes(q))
    )
    .sort((a, b) => (a.category || "").localeCompare(b.category || "") || (a.product || "").localeCompare(b.product || "") || (a.layerKey || "").localeCompare(b.layerKey || ""));

  body.innerHTML = !visible.length
    ? `<tr><td colspan="7" class="table-empty">${isId ? "Belum ada data barcode. Klik 'Sync Formula Catalog' atau '+ Tambah Barcode'." : "No barcode items found."}</td></tr>`
    : visible.map((c) => {
        const tiers = getCartonRollTiers(c.stdRolls);
        const btnStrip = tiers.map((r) => `<button type="button" class="btn-bc-roll ${r === c.stdRolls ? "is-std" : ""}" data-print-ctn-one="${escapeHtml(c.id)}|${r}" title="Cetak stiker ${makeCartonRollBarcode(c.prefix, r)}">${r}R</button>`).join("")
          + `<button type="button" class="btn-info-ghost btn-xs" data-print-ctn-all="${escapeHtml(c.id)}" style="margin-left:4px;">Print Semua</button>`;
        return `<tr>
          <td><strong>${escapeHtml(c.prefix)}</strong> <span class="pill ${c.layerKey === "3L" ? "pill-burgundy" : "pill-info"}" style="margin-left:4px;">${escapeHtml(c.layerKey)}</span></td>
          <td><span class="pill ${getCategoryPillClass(c.category)}">${escapeHtml(c.category)}</span></td>
          <td class="wrap-col"><strong>${escapeHtml(c.product)}</strong></td>
          <td class="num col-sim-highlight"><strong>Isi ${c.stdRolls} Roll</strong></td>
          <td class="num">${fmtNum(c.nettPerRoll, 2)} kg/R</td>
          <td><div class="carton-btn-strip">${btnStrip}</div></td>
          <td><div class="action-group">
            <button type="button" class="btn-burgundy-ghost btn-sm" data-edit-ctn="${escapeHtml(c.id)}">Edit</button>
            <button type="button" class="btn-danger-ghost btn-sm" data-del-ctn="${escapeHtml(c.id)}">Del</button>
          </div></td>
        </tr>`;
      }).join("");

  body.querySelectorAll("[data-print-ctn-one]").forEach((btn) => btn.addEventListener("click", () => {
    const [id, rStr] = btn.dataset.printCtnOne.split("|");
    const target = state.cartonDb.find((c) => c.id === id);
    if (target) printCartonBarcodeLabels(normalizeCartonDbItem(target), [parseInt(rStr, 10) || 1]);
  }));
  body.querySelectorAll("[data-print-ctn-all]").forEach((btn) => btn.addEventListener("click", () => {
    const target = state.cartonDb.find((c) => c.id === btn.dataset.printCtnAll);
    if (target) {
      const norm = normalizeCartonDbItem(target);
      printCartonBarcodeLabels(norm, getCartonRollTiers(norm.stdRolls));
    }
  }));
  body.querySelectorAll("[data-edit-ctn]").forEach((btn) => btn.addEventListener("click", () => {
    const target = state.cartonDb.find((c) => c.id === btn.dataset.editCtn);
    if (target) openCartonDbModal(target);
  }));
  body.querySelectorAll("[data-del-ctn]").forEach((btn) => btn.addEventListener("click", async () => {
    if (confirm(`Hapus master barcode "${btn.dataset.delCtn}"?`)) await deleteCartonDbItemFromFirebase(btn.dataset.delCtn);
  }));
}

function updateCartonModalPreview() {
  const grid = document.getElementById("ctnModalPreviewGrid"); if (!grid) return;
  const lk = normalizeLayerKey(document.getElementById("ctnLayer")?.value || "3L");
  const prefix = (document.getElementById("ctnPrefix")?.value || `SUR-HG01-${lk}`).trim().toUpperCase().replace(/[^A-Z0-9\-]/g, "") || `SUR-HG01-${lk}`;
  const stdRolls = Math.max(1, parseInt(document.getElementById("ctnStdRolls")?.value, 10) || 6);
  const nettPerRoll = Math.max(0.05, parseFloat(document.getElementById("ctnNettPerRoll")?.value) || 1.65);
  const tiers = getCartonRollTiers(stdRolls);

  grid.innerHTML = tiers.map((r) => {
    const code = makeCartonRollBarcode(prefix, r);
    const isStd = r === stdRolls;
    return `<div class="carton-bc-card ${isStd ? "is-std" : ""}">
      <div class="bc-card-title">${lk} &bull; Isi: ${r} Roll &bull; ${fmtNum(r * nettPerRoll, 1)} kg</div>
      <svg id="ctnSvgPrev_${r}"></svg>
      <div style="font-size:10.5px;font-weight:700;margin-top:2px;">${escapeHtml(code)}</div>
    </div>`;
  }).join("");

  if (typeof JsBarcode !== "undefined") {
    tiers.forEach((r) => {
      try {
        JsBarcode(`#ctnSvgPrev_${r}`, makeCartonRollBarcode(prefix, r), { format: "CODE128", width: 1.35, height: 34, displayValue: false, margin: 2 });
      } catch (_) {}
    });
  }
}

function openCartonDbModal(item = null) {
  syncProductSelectOptions();
  const norm = item ? normalizeCartonDbItem(item) : null;
  const lk = norm ? norm.layerKey : "3L";
  document.getElementById("cartonDbModalTitle").textContent = norm ? `Edit Barcode — ${norm.prefix} (${lk})` : "Tambah Master Barcode";
  document.getElementById("ctnEditId").value = norm ? norm.id : "";
  const layerEl = document.getElementById("ctnLayer");
  if (layerEl) layerEl.value = lk;
  document.getElementById("ctnPrefix").value = norm ? norm.prefix : makeCartonPrefix("HG", state.cartonDb.length + 1, "HG", lk);
  document.getElementById("ctnCategory").value = norm ? norm.category : "HG";
  document.getElementById("ctnStdRolls").value = norm ? norm.stdRolls : 6;
  document.getElementById("ctnNettPerRoll").value = norm ? norm.nettPerRoll : 1.65;
  document.getElementById("ctnProduct").value = norm ? norm.product : "";
  updateCartonModalPreview();
  document.getElementById("cartonDbModal").classList.add("open");
}
function closeCartonDbModal() { document.getElementById("cartonDbModal")?.classList.remove("open"); }

function printCartonBarcodeLabels(item, tiers) {
  const lk = normalizeLayerKey(item.layerKey);
  const cleanTitle = formatLabelTitle(item.product);
  const micron = parseMicronFromProduct(item.product);
  const rollLen = item.category === "MG" ? 1500 : 300;
  const specText = `${micron} µm × 500 mm × ${rollLen} m (${lk})`;

  const cards = (tiers || [item.stdRolls]).map((r, i) => {
    const code = makeCartonRollBarcode(item.prefix, r);
    return `<div class="lbl-card">
      <div class="lbl-head">
        <div class="lbl-brand">
          <img src="./logosps.jpeg" alt="SPS" onerror="this.style.display='none';" />
          <div class="lbl-co">SURYA<br/>PACKAGING<br/>SENTOSA</div>
        </div>
      </div>
      <div class="lbl-body">
        <div class="lbl-prod">${escapeHtml(cleanTitle)}</div>
        <div class="lbl-meta">Spek: ${escapeHtml(specText)}</div>
        <div class="lbl-meta">Isi: <strong>${r} Roll</strong></div>
      </div>
      <div class="lbl-bc-wrap">
        <svg id="bc_${i}"></svg>
        <div class="lbl-code">${escapeHtml(code)}</div>
      </div>
    </div>`;
  }).join("");

  const scripts = (tiers || [item.stdRolls]).map((r, i) =>
    `JsBarcode("#bc_${i}", ${JSON.stringify(makeCartonRollBarcode(item.prefix, r))}, { format: "CODE128", width: 2.0, height: 54, displayValue: false, margin: 4 });`
  ).join("\n");

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Stiker Barcode — ${escapeHtml(item.prefix)}</title>
  <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js"><\/script>
  <style>
    @page { size: A4; margin: 10mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: Arial, Helvetica, sans-serif; background: #fff; color: #161d40; }
    .bar { background: #3a0918; color: #fff; padding: 10px 16px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
    .bar button { background: #fff; color: #3a0918; border: none; padding: 6px 14px; border-radius: 6px; font-weight: 700; cursor: pointer; margin-left: 8px; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; padding: 0 10px 16px; }
    .lbl-card { border: 3px solid #161d40; padding: 12px 14px; text-align: left; page-break-inside: avoid; background: #fff; }
    .lbl-head { display: flex; align-items: center; border-bottom: 2.5px solid #161d40; padding-bottom: 8px; margin-bottom: 10px; }
    .lbl-brand { display: flex; align-items: center; gap: 10px; }
    .lbl-brand img { height: 40px; width: auto; object-fit: contain; }
    .lbl-co { font-size: 11px; font-weight: 900; line-height: 1.15; letter-spacing: 0.6px; color: #161d40; }
    .lbl-body { border-bottom: 2.5px solid #161d40; padding-bottom: 10px; margin-bottom: 10px; }
    .lbl-prod { font-size: 18px; font-weight: 800; color: #161d40; margin-bottom: 4px; }
    .lbl-meta { font-size: 13px; color: #161d40; line-height: 1.45; }
    .lbl-bc-wrap { text-align: center; }
    .lbl-bc-wrap svg { max-width: 100%; height: auto; }
    .lbl-code { font-family: "Courier New", monospace; font-size: 15px; font-weight: 800; letter-spacing: 1.2px; color: #000; margin-top: 2px; }
    @media print { .bar { display: none !important; } .grid { padding: 0; } }
  </style>
</head>
<body>
  <div class="bar">
    <span>Stiker Barcode CODE128 — <strong>${escapeHtml(cleanTitle)} (${escapeHtml(item.prefix)})</strong></span>
    <div><button onclick="window.print()">Print Stiker</button><button onclick="window.close()">Tutup</button></div>
  </div>
  <div class="grid">${cards}</div>
  <script>window.onload = function () { ${scripts} };<\/script>
</body>
</html>`;

  const w = window.open("", "_blank", "width=840,height=720");
  if (!w) { showToast("warning", "Popup Diblokir", "Izinkan popup browser untuk mencetak stiker barcode."); return; }
  w.document.open(); w.document.write(html); w.document.close();
}

/* ============================================================================
   PPIC — SURAT JALAN FINISH GOOD (SJ FG) SCANNER & NCR 3-PLY PRINT
============================================================================ */
function renderFgSjPage() {
  const body = document.getElementById("fgSjBody"); if (!body) return;
  const isId = state.lang === "id";
  const q = (document.getElementById("fgSjSearch")?.value || "").trim().toLowerCase();
  const all = (state.fgSuratJalan || []).map((s) => normalizeFgSj(s));
  const today = getLocalTodayStr();

  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  const totRolls = all.reduce((s, x) => s + x.qtyRolls, 0);
  const totKg = all.reduce((s, x) => s + x.nettKg, 0);
  const todayRolls = all.filter((x) => x.date === today).reduce((s, x) => s + x.qtyRolls, 0);

  setText("fgSjKpiCount", fmtNum(all.length));
  setText("fgSjKpiRolls", `${fmtNum(totRolls)} Rolls`);
  setText("fgSjKpiTon", `${fmtNum(totKg / 1000, 2)} Ton`);
  setText("fgSjKpiToday", `${fmtNum(todayRolls)} Rolls`);

  const visible = all.filter((x) => !q || x.sjNo.toLowerCase().includes(q) || x.spk.toLowerCase().includes(q) || x.customer.toLowerCase().includes(q) || x.product.toLowerCase().includes(q) || x.noPol.toLowerCase().includes(q));
  body.innerHTML = !visible.length
    ? `<tr><td colspan="11" class="table-empty">${isId ? "Belum ada Surat Jalan Finish Good (SJ FG)." : "No Finish Good Delivery Orders found."}</td></tr>`
    : visible.map((x) => `<tr>
        <td>${escapeHtml(x.date)}</td>
        <td><strong>${escapeHtml(x.sjNo)}</strong><div class="text-muted">${escapeHtml(x.piPo || "BY PO")}</div></td>
        <td><strong>${escapeHtml(x.spk)}</strong></td>
        <td class="wrap-col"><strong>${escapeHtml(x.customer)}</strong><div class="text-muted" style="font-size:11px;">${escapeHtml(x.kirimKe || x.alamat || "—")}</div></td>
        <td class="wrap-col">${escapeHtml(x.product)}</td>
        <td class="num">${fmtNum(x.crtQty)} Crt${x.ecrQty ? ` / ${fmtNum(x.ecrQty)} Ecr` : ""}</td>
        <td class="num col-sim-highlight"><strong>${fmtNum(x.qtyRolls)}</strong></td>
        <td class="num">${fmtNum(x.nettKg, 1)}</td>
        <td><strong>${escapeHtml(x.noPol || x.vehicle || "—")}</strong><div class="text-muted">${escapeHtml(x.expedisi || "—")}</div></td>
        <td class="wrap-col">${escapeHtml(x.notes || "—")}</td>
        <td><div class="action-group">
          <button type="button" class="btn-info-ghost btn-sm" data-print-sj="${escapeHtml(x.id)}">Print NCR</button>
          <button type="button" class="btn-burgundy-ghost btn-sm" data-edit-sj="${escapeHtml(x.id)}">Edit</button>
          <button type="button" class="btn-danger-ghost btn-sm" data-del-sj="${escapeHtml(x.id)}">Del</button>
        </div></td>
      </tr>`).join("");

  body.querySelectorAll("[data-print-sj]").forEach((btn) => btn.addEventListener("click", () => {
    const target = state.fgSuratJalan.find((s) => s.id === btn.dataset.printSj);
    if (target) printFgSjNcrDocument(normalizeFgSj(target));
  }));
  body.querySelectorAll("[data-edit-sj]").forEach((btn) => btn.addEventListener("click", () => {
    const target = state.fgSuratJalan.find((s) => s.id === btn.dataset.editSj);
    if (target) openFgSjModal(target);
  }));
  body.querySelectorAll("[data-del-sj]").forEach((btn) => btn.addEventListener("click", async () => {
    if (confirm(`Hapus permanen Surat Jalan "${btn.dataset.delSj}"?`)) await deleteFgSjFromFirebase(btn.dataset.delSj);
  }));
}

function updateSjScannerConnStatus() {
  const pill = document.getElementById("sjScannerConnPill");
  const txt = document.getElementById("sjScannerConnText");
  if (!pill || !txt) return;
  const online = typeof navigator === "undefined" || navigator.onLine;
  pill.classList.toggle("disconnected", !online);
  txt.textContent = online ? "Scanner USB / Bluetooth Ready (Auto-Capture)" : "Offline — Scanner Tetap Aktif (Lokal)";
}

function getSjAvailableStockForSelectedSpk() {
  const spk = (document.getElementById("sjSpk")?.value || "").trim().toUpperCase();
  const product = (document.getElementById("sjProduct")?.value || "").trim();
  const editId = document.getElementById("sjEditId")?.value || null;
  const fgLedger = getFgLedger(editId);
  const bySpk = fgLedger.find((f) => f.code.toUpperCase() === spk);
  const spkAvail = bySpk ? bySpk.availRolls : 0;
  const prodAvail = getAvailableFgStockRolls(product, null, editId);
  const maxAvail = Math.max(spkAvail, prodAvail);
  return { spkAvail, prodAvail, maxAvail };
}

function applySpkToSjModal(spk) {
  const key = String(spk || "").trim();
  const mjo = (state.mktJobOrders || []).map((m) => normalizeMktJobOrder(m)).find((m) => m.spk === key);
  const jo = (state.ppicJobOrders || []).map((j) => normalizeJobOrder(j)).find((j) => j.spk === key);
  const fg = getFgLedger(document.getElementById("sjEditId")?.value || null).find((f) => f.code === key);

  const customer = mjo?.customer || jo?.customer || "-";
  const product = mjo?.product || jo?.product || fg?.name || PRODUCT_CATALOG[0];
  const addr = resolveCustomerAddress(customer);
  const specStr = mjo
    ? `${mjo.micron}µm × ${mjo.width}mm × ${fmtNum(mjo.length)}m (${mjo.layer})`
    : jo
      ? `${jo.micron}µm × ${jo.width}mm × ${fmtNum(jo.length)}m (${jo.layer})`
      : (fg?.category || "-");

  const orderRolls = mjo?.qtyRolls || jo?.orderRolls || fg?.inRolls || 0;
  const shipped = getShippedRollsForSpk(key, document.getElementById("sjEditId")?.value || null);
  const remOrder = Math.max(0, orderRolls - shipped);

  document.getElementById("sjSpk").value = key;
  document.getElementById("sjCustomer").value = customer;
  document.getElementById("sjAlamat").value = addr.alamat;
  document.getElementById("sjKirimKe").value = addr.kirimKe;
  document.getElementById("sjProduct").value = product;

  const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setT("sjSummarySpkBadge", key || "Belum Pilih SPK");
  setT("sjSumCustomer", customer);
  setT("sjSumProductSpec", `${product} (${specStr})`);
  setT("sjSumTargetOrder", key ? `Order: ${fmtNum(orderRolls)} R | Terkirim: ${fmtNum(shipped)} R | Sisa: ${fmtNum(remOrder)} R` : "—");
  setT("sjSumAlamat", addr.alamat);
  setT("sjSumKirimKe", addr.kirimKe);

  renderSjScanList();
}

function renderSjScanList() {
  const body = document.getElementById("sjScanListBody"); if (!body) return;
  const actHead = document.getElementById("sjScanActionColHead");
  const clearBtn = document.getElementById("btnSjClearScans");
  const modifBtn = document.getElementById("btnSjUnlockModif");

  if (actHead) actHead.style.display = sjScanModifUnlocked ? "" : "none";
  if (clearBtn) clearBtn.style.display = sjScanModifUnlocked ? "" : "none";
  if (modifBtn) modifBtn.textContent = sjScanModifUnlocked ? "Kunci Modif Scan" : "Modif Qty Scan";

  let totScans = 0, totRolls = 0, totKg = 0;
  sjActiveScans.forEach((s) => {
    s.totalRolls = s.scanQty * s.rollsPerUnit;
    totScans += s.scanQty; totRolls += s.totalRolls; totKg += s.nettKg;
  });

  document.getElementById("sjQtyRolls").value = String(totRolls);
  document.getElementById("sjNettKg").value = String(+totKg.toFixed(1));
  const stEl = document.getElementById("sjScanLiveStatus"), totEl = document.getElementById("sjScanLiveTotal");
  if (stEl) stEl.textContent = `Hasil Scan: ${fmtNum(totScans)} Kemasan (${sjActiveScans.length} Kode Barcode)`;
  if (totEl) totEl.textContent = `Total: ${fmtNum(totRolls)} Rolls (${fmtNum(totKg, 1)} kg)`;

  const alertBar = document.getElementById("sjStockAlert"), alertTxt = document.getElementById("sjStockAlertText"), alertBadge = document.getElementById("sjStockAlertBadge");
  const spk = (document.getElementById("sjSpk")?.value || "").trim();
  if (alertBar && spk) {
    const stk = getSjAvailableStockForSelectedSpk();
    const isOver = totRolls > stk.maxAvail;
    alertBar.classList.add("show");
    alertBar.classList.toggle("is-ok", !isOver);
    if (alertTxt) alertTxt.textContent = isOver
      ? `PERINGATAN STOK KURANG: Total scan (${fmtNum(totRolls)} R) melebihi saldo FG Ready (${fmtNum(stk.maxAvail)} R).`
      : `Saldo FG Ready Tersedia: ${fmtNum(stk.maxAvail)} Roll (SPK: ${fmtNum(stk.spkAvail)} R | Produk: ${fmtNum(stk.prodAvail)} R).`;
    if (alertBadge) alertBadge.textContent = isOver ? `MINUS -${fmtNum(totRolls - stk.maxAvail)} R` : `AMAN (Sisa ${fmtNum(stk.maxAvail - totRolls)} R)`;
  } else if (alertBar) {
    alertBar.classList.remove("show");
  }

  body.innerHTML = !sjActiveScans.length
    ? `<tr><td colspan="${sjScanModifUnlocked ? 8 : 7}" class="table-empty">Belum ada barcode yang discan. Arahkan scanner ke stiker CODE128 (misal SUR-HG01-3L-6R).</td></tr>`
    : sjActiveScans.map((s, idx) => `<tr>
        <td><strong>${escapeHtml(s.code)}</strong></td>
        <td class="wrap-col">${escapeHtml(s.product)}</td>
        <td><span class="pill ${s.type === "CARTON_STD" ? "pill-burgundy" : "pill-warning"}">${s.type === "CARTON_STD" ? "Standar" : "Eceran"}</span></td>
        <td class="num">${sjScanModifUnlocked ? `<input type="number" class="input-table sm" data-sj-scan-idx="${idx}" value="${s.scanQty}" min="1" step="1" />` : `<strong>${fmtNum(s.scanQty)}</strong>`}</td>
        <td class="num">${fmtNum(s.rollsPerUnit)} R</td>
        <td class="num col-sim-highlight"><strong>${fmtNum(s.totalRolls)} R</strong></td>
        <td class="num">${fmtNum(s.nettKg, 1)} kg</td>
        ${sjScanModifUnlocked ? `<td><button type="button" class="btn-danger-ghost btn-xs" data-sj-del-idx="${idx}">&times;</button></td>` : ""}
      </tr>`).join("");

  if (sjScanModifUnlocked) {
    body.querySelectorAll("[data-sj-scan-idx]").forEach((inp) => inp.addEventListener("change", () => {
      const i = parseInt(inp.dataset.sjScanIdx, 10), item = sjActiveScans[i];
      if (!item) return;
      const oldRolls = Math.max(1, item.totalRolls);
      const kgPerRoll = item.nettKg / oldRolls;
      item.scanQty = Math.max(1, parseInt(inp.value, 10) || 1);
      item.totalRolls = item.scanQty * item.rollsPerUnit;
      item.nettKg = +(item.totalRolls * kgPerRoll).toFixed(2);
      renderSjScanList();
    }));
    body.querySelectorAll("[data-sj-del-idx]").forEach((btn) => btn.addEventListener("click", () => {
      sjActiveScans.splice(parseInt(btn.dataset.sjDelIdx, 10), 1);
      renderSjScanList();
    }));
  }
}

function processScannedSjBarcode(rawCode) {
  const feed = document.getElementById("sjScannerLiveFeed"), msg = document.getElementById("sjLastScanMsg");
  const flash = (ok, text) => {
    playScanBeep(ok);
    if (msg) msg.innerHTML = text;
    if (feed) {
      feed.classList.remove("scan-flash-ok", "scan-flash-err");
      void feed.offsetWidth;
      feed.classList.add(ok ? "scan-flash-ok" : "scan-flash-err");
      setTimeout(() => feed.classList.remove("scan-flash-ok", "scan-flash-err"), 550);
    }
  };

  const spk = (document.getElementById("sjSpk")?.value || "").trim();
  if (!spk) { flash(false, `<strong class="text-danger">Pilih SPK terlebih dahulu sebelum scan barcode!</strong>`); return; }

  const resolved = resolveBarcodeFromCartonDb(rawCode);
  if (!resolved) {
    flash(false, `<strong class="text-danger">Barcode "${escapeHtml(rawCode)}" tidak terdaftar di Database Barcode.</strong>`);
    return;
  }

  const targetProd = (document.getElementById("sjProduct")?.value || "").trim().toLowerCase();
  const scanProd = resolved.product.toLowerCase();
  if (targetProd && scanProd !== targetProd && !scanProd.includes(targetProd) && !targetProd.includes(scanProd)) {
    flash(false, `<strong class="text-danger">SALAH PRODUK! Barcode ini untuk "${escapeHtml(resolved.product)}", sedangkan SPK ${escapeHtml(spk)} meminta "${escapeHtml(document.getElementById("sjProduct").value)}".</strong>`);
    return;
  }

  const jo = (state.ppicJobOrders || []).find((j) => j.spk === spk) || (state.mktJobOrders || []).find((m) => m.spk === spk);
  const targetLayer = jo?.layer ? normalizeLayerKey(jo.layer) : null;
  if (targetLayer && resolved.layerKey && resolved.layerKey !== targetLayer) {
    flash(false, `<strong class="text-danger">SALAH LAYER! Barcode ini untuk ${escapeHtml(resolved.layerKey)}, sedangkan SPK ${escapeHtml(spk)} meminta ${escapeHtml(targetLayer)}.</strong>`);
    return;
  }

  const netPerRoll = jo ? Math.max(0.05, (Number(jo.grossRoll) || 2.0) - (Number(jo.coreRoll) || 0.35)) : resolved.nettPerRoll;

  const existing = sjActiveScans.find((s) => s.code === resolved.code);
  if (existing) {
    existing.scanQty += 1;
    existing.totalRolls = existing.scanQty * existing.rollsPerUnit;
    existing.nettKg = +(existing.totalRolls * netPerRoll).toFixed(2);
  } else {
    sjActiveScans.push({
      code: resolved.code, product: resolved.product, type: resolved.type,
      scanQty: 1, rollsPerUnit: resolved.rollsPerUnit,
      totalRolls: resolved.rollsPerUnit, nettKg: +(resolved.rollsPerUnit * netPerRoll).toFixed(2)
    });
  }

  renderSjScanList();
  flash(true, `<strong class="text-success">BERHASIL SCAN:</strong> ${escapeHtml(resolved.code)} (+${resolved.rollsPerUnit} Roll / ${fmtNum(resolved.rollsPerUnit * netPerRoll, 1)} kg)`);
}

function handleGlobalSjScannerKeydown(e) {
  const modal = document.getElementById("fgSjModal");
  if (!modal || !modal.classList.contains("open")) return;
  const tag = (document.activeElement?.tagName || "").toUpperCase();
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

  const now = Date.now();
  if (now - sjScanLastKeyTime > 260) sjScanKeyBuffer = "";
  sjScanLastKeyTime = now;

  if (e.key === "Enter") {
    const code = sjScanKeyBuffer.trim();
    sjScanKeyBuffer = "";
    if (code.length >= 4) {
      e.preventDefault();
      processScannedSjBarcode(code);
    }
  } else if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
    sjScanKeyBuffer += e.key;
  }
}

function openFgSjModal(sj = null) {
  syncProductSelectOptions();
  updateSjScannerConnStatus();
  const norm = sj ? normalizeFgSj(sj) : null, today = getLocalTodayStr();
  sjScanModifUnlocked = false;
  sjScanModifReason = "";
  sjActiveScans = norm?.scans?.length ? JSON.parse(JSON.stringify(norm.scans)) : [];
  sjOriginalScansSnapshot = JSON.parse(JSON.stringify(sjActiveScans));

  document.getElementById("fgSjModalTitle").textContent = norm ? `Edit Surat Jalan FG — ${norm.sjNo}` : t("sj_modal_title");
  document.getElementById("sjEditId").value = norm ? norm.id : "";
  document.getElementById("sjDate").value = norm ? norm.date : today;
  document.getElementById("sjNo").value = norm ? norm.sjNo : `CT-${today.replace(/-/g, "").slice(2)}${String((state.fgSuratJalan.length % 99) + 1).padStart(2, "0")}`;
  document.getElementById("sjPiPo").value = norm ? (norm.piPo || "BY PO") : "BY PO";
  document.getElementById("sjNoPol").value = norm ? (norm.noPol === "-" ? "" : norm.noPol) : "";
  document.getElementById("sjExpedisi").value = norm ? (norm.expedisi || "") : "";
  document.getElementById("sjNoSeal").value = norm ? (norm.noSeal || "") : "";
  document.getElementById("sjNotes").value = norm ? (norm.notes || "") : "";

  const spkPick = document.getElementById("sjSpkPick");
  if (spkPick) spkPick.value = norm ? norm.spk : "";
  applySpkToSjModal(norm ? norm.spk : "");
  if (norm && !sjActiveScans.length && norm.qtyRolls > 0) {
    document.getElementById("sjQtyRolls").value = String(norm.qtyRolls);
    document.getElementById("sjNettKg").value = String(norm.nettKg);
  }
  document.getElementById("fgSjModal").classList.add("open");
}
function closeFgSjModal() { document.getElementById("fgSjModal")?.classList.remove("open"); }

function printFgSjNcrDocument(sj) {
  const dateDisplay = formatDmySlash(sj.date);
  const plies = [
    { name: "LEMBAR 1 — ASLI (CUSTOMER)", bg: "#ffffff", accent: "#111111" },
    { name: "LEMBAR 2 — MERAH (FINANCE / ARSIP)", bg: "#fff5f7", accent: "#9f1239" },
    { name: "LEMBAR 3 — KUNING (GUDANG / EKSPEDISI)", bg: "#fffdf0", accent: "#92400e" }
  ];

  const rowsHtml = (sj.scans && sj.scans.length)
    ? sj.scans.map((s, idx) => `<tr><td>${idx + 1}</td><td>${escapeHtml(s.code)}</td><td><strong>${escapeHtml(s.product)}</strong></td><td class="num">${fmtNum(s.scanQty)}</td><td class="num">${fmtNum(s.rollsPerUnit)} R</td><td class="num"><strong>${fmtNum(s.totalRolls)} Roll</strong></td><td class="num">${fmtNum(s.nettKg, 1)} kg</td></tr>`).join("")
    : `<tr><td>1</td><td>${escapeHtml(sj.spk)}</td><td><strong>${escapeHtml(sj.product)}</strong></td><td class="num">${fmtNum(sj.crtQty || 0)}</td><td class="num">—</td><td class="num"><strong>${fmtNum(sj.qtyRolls)} Roll</strong></td><td class="num">${fmtNum(sj.nettKg, 1)} kg</td></tr>`;

  const pagesHtml = plies.map((ply) => `
    <div class="ncr-sheet" style="background:${ply.bg};border-top:3px solid ${ply.accent};">
      <div class="top-row">
        <div class="co-wrap"><img src="./logosps.jpeg" alt="SPS" onerror="this.style.display='none';" /><div><div class="co-title">PT. SURYA PACKAGING SENTOSA</div><div class="co-sub">Divisi Cast Stretch Film — Kawasan Ngoro Industri Persada, Mojokerto</div></div></div>
        <div class="doc-head"><div class="doc-name" style="color:${ply.accent};">SURAT JALAN FINISH GOOD</div><div class="ply-tag" style="color:${ply.accent};">${ply.name}</div></div>
      </div>
      <div class="meta-grid">
        <table>
          <tr><td class="lbl">Customer</td><td>: <strong>${escapeHtml(sj.customer)}</strong></td></tr>
          <tr><td class="lbl">Alamat</td><td>: ${escapeHtml(sj.alamat || "-")}</td></tr>
          <tr><td class="lbl">Kirim Ke</td><td>: <strong>${escapeHtml(sj.kirimKe || sj.alamat || "-")}</strong></td></tr>
          <tr><td class="lbl">Catatan</td><td>: ${escapeHtml(sj.notes || "-")}</td></tr>
        </table>
        <table>
          <tr><td class="lbl">No. SJ</td><td>: <strong>${escapeHtml(sj.sjNo)}</strong></td></tr>
          <tr><td class="lbl">Tanggal</td><td>: ${escapeHtml(dateDisplay)}</td></tr>
          <tr><td class="lbl">SPK / PO</td><td>: <strong>${escapeHtml(sj.spk)}</strong> (${escapeHtml(sj.piPo || "BY PO")})</td></tr>
          <tr><td class="lbl">Kendaraan</td><td>: <strong>${escapeHtml(sj.noPol || "-")}</strong> ${sj.expedisi ? `(${escapeHtml(sj.expedisi)})` : ""} ${sj.noSeal ? `| Seal: ${escapeHtml(sj.noSeal)}` : ""}</td></tr>
        </table>
      </div>
      <table class="items">
        <thead><tr><th>No</th><th>Kode / Barcode</th><th>Nama Produk</th><th class="num">Qty Pack</th><th class="num">Isi</th><th class="num">Total Rolls</th><th class="num">Nett (kg)</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
        <tfoot><tr><td colspan="3"><strong>TOTAL PENGIRIMAN</strong></td><td class="num"><strong>${fmtNum(sj.crtQty)}</strong></td><td class="num">—</td><td class="num"><strong>${fmtNum(sj.qtyRolls)} Rolls</strong></td><td class="num"><strong>${fmtNum(sj.nettKg, 1)} kg</strong></td></tr></tfoot>
      </table>
      <div class="sigs">
        <div><div>Penerima / Customer</div><div class="ln">( ..................... )</div></div>
        <div><div>Supir / Ekspedisi</div><div class="ln">( ..................... )</div></div>
        <div><div>Security / Pos</div><div class="ln">( ..................... )</div></div>
        <div><div>Hormat Kami (PPIC / Gudang)</div><div class="ln">( ..................... )</div></div>
      </div>
    </div>
  `).join("");

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>SJ FG NCR 3 Lapis — ${escapeHtml(sj.sjNo)}</title>
  <style>
    @page { size: 215mm 140mm; margin: 7mm 9mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: "Courier New", Courier, monospace; font-size: 10.8px; color: #111; background: #eee; }
    .toolbar-noprint { background: #3a0918; color: #fff; padding: 10px 16px; display: flex; justify-content: space-between; align-items: center; font-family: sans-serif; }
    .toolbar-noprint button { background: #fff; color: #3a0918; border: none; padding: 6px 14px; border-radius: 6px; font-weight: 700; cursor: pointer; margin-left: 8px; }
    .ncr-sheet { width: 100%; max-width: 790px; margin: 12px auto; padding: 10px 14px; border: 1px solid #ccc; page-break-after: always; }
    .ncr-sheet:last-child { page-break-after: auto; }
    .top-row { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px; }
    .co-wrap { display: flex; align-items: center; gap: 9px; }
    .co-wrap img { width: 34px; height: 34px; object-fit: contain; }
    .co-title { font-size: 13px; font-weight: 700; }
    .co-sub { font-size: 9.5px; color: #444; }
    .doc-head { text-align: right; }
    .doc-name { font-size: 14px; font-weight: 700; letter-spacing: 0.8px; }
    .ply-tag { font-size: 9.5px; font-weight: 700; margin-top: 2px; }
    .meta-grid { display: grid; grid-template-columns: 1.25fr 1fr; gap: 14px; margin-bottom: 8px; font-size: 10.2px; }
    .meta-grid table { width: 100%; border-collapse: collapse; }
    .meta-grid td { padding: 1.5px 2px; vertical-align: top; }
    .meta-grid td.lbl { width: 72px; }
    .items { width: 100%; border-collapse: collapse; font-size: 10.3px; }
    .items th, .items td { border-bottom: 1px solid #333; padding: 4px; text-align: left; }
    .items thead th { border-top: 1.5px solid #111; border-bottom: 1.5px solid #111; }
    .items .num { text-align: right; }
    .sigs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; text-align: center; margin-top: 16px; font-size: 10px; }
    .sigs .ln { margin-top: 38px; }
    @media print { body { background: #fff; } .toolbar-noprint { display: none !important; } .ncr-sheet { margin: 0; border: none; max-width: none; } }
  </style>
</head>
<body>
  <div class="toolbar-noprint">
    <span><strong>Surat Jalan Finish Good (3 Lapis NCR)</strong> — ${escapeHtml(sj.sjNo)} (${escapeHtml(sj.customer)})</span>
    <div><button onclick="window.print()">Cetak 3 Lapis</button><button onclick="window.close()">Tutup</button></div>
  </div>
  ${pagesHtml}
</body>
</html>`;

  const w = window.open("", "_blank", "width=900,height=680");
  if (!w) { showToast("warning", "Popup Diblokir", "Izinkan popup browser untuk membuka tampilan Print NCR 3 Lapis."); return; }
  w.document.open(); w.document.write(html); w.document.close();
}

/* ============================================================================
   PPIC INVENTORY LEDGERS (RM, AUX, TECH) & FG STOCK + ACC VERIFICATION
============================================================================ */
function renderPpicInventoryPage(type) {
  const map = { rm: { body: "ppicRmBody", search: "rmSearch", prefix: "rm" }, aux: { body: "ppicAuxBody", search: "auxSearch", prefix: "aux" }, tech: { body: "ppicTechBody", search: "techSearch", prefix: "tech" } };
  const cfg = map[type]; if (!cfg) return;
  const body = document.getElementById(cfg.body); if (!body) return;
  const q = (document.getElementById(cfg.search)?.value || "").trim().toLowerCase();
  const ledger = getWarehouseLedger(type), mrp = type !== "tech" ? computePpicMrp() : null;

  const totQty = ledger.reduce((s, it) => s + it.actualQty, 0);
  const totVal = ledger.reduce((s, it) => s + (it.actualQty * it.price), 0);
  const lowCnt = ledger.filter((it) => it.actualQty <= it.minStock).length;
  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

  setText(`${cfg.prefix}KpiItems`, fmtNum(ledger.length));
  setText(`${cfg.prefix}KpiLow`, fmtNum(lowCnt));
  setText(`${cfg.prefix}KpiValue`, fmtRp(totVal));
  if (type === "rm") {
    setText("rmKpiTotalQty", `${fmtNum(totQty, 1)} kg`);
    setText("rmKpiTotalTon", `${fmtNum(totQty / 1000, 2)} Ton`);
  } else {
    setText(`${cfg.prefix}KpiTotalQty`, fmtNum(totQty, 0));
  }

  const visible = ledger.filter((it) => !q || it.code.toLowerCase().includes(q) || it.name.toLowerCase().includes(q) || it.category.toLowerCase().includes(q) || it.supplier.toLowerCase().includes(q));
  const colSpan = type === "tech" ? 14 : 15;

  body.innerHTML = !visible.length
    ? `<tr><td colspan="${colSpan}" class="table-empty">Belum ada data stok ${type.toUpperCase()}.</td></tr>`
    : visible.map((it) => {
        const dec = it.unit.toLowerCase() === "kg" ? 1 : 0;
        const reqJo = mrp ? (mrp.itemDemandMap[it.id] || 0) : 0;
        const isLow = it.actualQty <= it.minStock || (reqJo > 0 && it.actualQty < reqJo);
        const stHtml = it.actualQty <= 0
          ? `<span class="pill pill-danger">HABIS</span>`
          : isLow
            ? `<span class="pill pill-warning">LOW / CEK</span>`
            : `<span class="pill pill-success">AMAN</span>`;
        const demandCol = type === "tech" ? "" : `<td class="num">${reqJo > 0 ? `<strong>${fmtNum(reqJo, dec)}</strong>` : "—"}</td>`;
        return `<tr class="${isLow ? "row-low-stock" : ""}">
          <td><strong>${escapeHtml(it.code)}</strong></td>
          <td><strong>${escapeHtml(it.name)}</strong></td>
          <td>${escapeHtml(it.category)}</td>
          <td>${escapeHtml(it.supplier)}</td>
          <td class="num">${fmtNum(it.openQty, dec)}</td>
          <td class="num text-success">+${fmtNum(it.bbmQty, dec)}</td>
          <td class="num text-danger">−${fmtNum(it.bbkQty, dec)}</td>
          <td class="num col-sim-highlight"><strong>${fmtNum(it.actualQty, dec)}</strong></td>
          ${demandCol}
          <td>${escapeHtml(it.unit)}</td>
          <td class="num">${fmtNum(it.minStock, dec)}</td>
          <td class="num">${fmtRp(it.price)}</td>
          <td class="num"><strong>${fmtRp(it.actualQty * it.price)}</strong></td>
          <td>${stHtml}</td>
          <td><div class="action-group">
            <button type="button" class="btn-burgundy-ghost btn-sm" data-edit-inv="${escapeHtml(it.id)}">Edit</button>
            <button type="button" class="btn-danger-ghost btn-sm" data-del-inv="${escapeHtml(it.id)}">Del</button>
          </div></td>
        </tr>`;
      }).join("");

  body.querySelectorAll("[data-edit-inv]").forEach((btn) => btn.addEventListener("click", () => {
    const target = state.ppicInventory.find((it) => it.id === btn.dataset.editInv);
    if (target) openInvItemModal(type, target);
  }));
  body.querySelectorAll("[data-del-inv]").forEach((btn) => btn.addEventListener("click", async () => {
    if (confirm(`Hapus permanen item stok "${btn.dataset.delInv}"?`)) await deleteInvItemFromFirebase(btn.dataset.delInv);
  }));
}

function renderPpicFgPage() {
  const accBody = document.getElementById("ppicFgAccBody"), fgBody = document.getElementById("ppicFgBody");
  if (!accBody || !fgBody) return;
  const q = (document.getElementById("fgSearch")?.value || "").trim().toLowerCase();
  const fgLed = getFgLedger();

  const totReadyRolls = fgLed.reduce((s, it) => s + it.availRolls, 0);
  const totReadyKg = fgLed.reduce((s, it) => s + it.availNettKg, 0);
  const totShippedRolls = fgLed.reduce((s, it) => s + it.sjRolls, 0);

  const reports = (state.dailyReports || []).map((raw, idx) => ({ raw, r: normalizeDailyReport(raw), idx }));
  const pendingLogs = reports.filter(({ r }) => r.ppicAccStatus !== "ACC");
  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

  setText("fgKpiRolls", `${fmtNum(totReadyRolls)} Rolls`);
  setText("fgKpiTon", `${fmtNum(totReadyKg / 1000, 2)} Ton`);
  setText("fgKpiPending", `${fmtNum(pendingLogs.length)} Logs`);
  setText("fgKpiShipped", `${fmtNum(totShippedRolls)} Rolls`);
  setText("fgKpiItems", fmtNum(fgLed.length));
  setText("fgPendingCountPill", `${pendingLogs.length} Pending ACC`);

  const orderedLogs = [...reports].reverse();
  accBody.innerHTML = !orderedLogs.length
    ? `<tr><td colspan="9" class="table-empty">Belum ada hasil produksi dari Laporan Harian.</td></tr>`
    : orderedLogs.map(({ raw, r, idx }) => {
        const nettKg = Math.max(0, (r.gross - r.core) * r.qty);
        const isAcc = r.ppicAccStatus === "ACC";
        const accVal = isAcc && r.ppicAccQty !== null ? r.ppicAccQty : r.qty;
        const diff = accVal - r.qty;
        return `<tr class="${isAcc ? "row-completed" : "row-unsched"}">
          <td>${escapeHtml(r.date)} <span class="text-muted">(S${r.shift} • ${escapeHtml(r.line)})</span></td>
          <td><strong>${escapeHtml(r.spk)}</strong></td>
          <td>${escapeHtml(r.product)}</td>
          <td class="num"><strong>${fmtNum(r.qty)}</strong></td>
          <td class="num">${fmtNum(nettKg, 1)} kg</td>
          <td class="num"><input type="number" class="input-table sm acc-input" id="fgAccInp_${idx}" value="${accVal}" min="0" step="1" /></td>
          <td class="num ${diff < 0 ? "text-danger" : "text-success"}"><strong>${diff > 0 ? "+" : ""}${fmtNum(diff)}</strong></td>
          <td><span class="pill ${isAcc ? "pill-success" : "pill-warning"}">${isAcc ? "ACC OK" : "PENDING"}</span></td>
          <td><button type="button" class="${isAcc ? "btn-burgundy-ghost" : "btn-success"} btn-sm" data-acc-dr-idx="${idx}">${isAcc ? "Update ACC" : "ACC Masuk FG"}</button></td>
        </tr>`;
      }).join("");

  accBody.querySelectorAll("[data-acc-dr-idx]").forEach((btn) => btn.addEventListener("click", async () => {
    const idx = parseInt(btn.dataset.accDrIdx, 10), raw = state.dailyReports[idx];
    if (!raw) return;
    const val = Math.max(0, parseInt(document.getElementById(`fgAccInp_${idx}`)?.value, 10) || 0);
    btn.disabled = true;
    await updateDailyReportAccInFirebase(raw._id || null, val, normalizeDailyReport(raw));
    btn.disabled = false;
  }));

  const visibleFg = fgLed.filter((it) => !q || it.code.toLowerCase().includes(q) || it.name.toLowerCase().includes(q) || it.category.toLowerCase().includes(q) || it.supplier.toLowerCase().includes(q));
  fgBody.innerHTML = !visibleFg.length
    ? `<tr><td colspan="11" class="table-empty">Belum ada persediaan Finish Good.</td></tr>`
    : visibleFg.map((it) => {
        const isOut = it.availRolls <= 0;
        return `<tr class="${isOut ? "row-low-stock" : ""}">
          <td><strong>${escapeHtml(it.code)}</strong></td>
          <td><strong>${escapeHtml(it.name)}</strong></td>
          <td>${escapeHtml(it.category)}</td>
          <td>${escapeHtml(it.supplier)}</td>
          <td class="num text-success">+${fmtNum(it.inRolls)}</td>
          <td class="num text-danger">−${fmtNum(it.sjRolls)}</td>
          <td class="num col-sim-highlight"><strong>${fmtNum(it.availRolls)}</strong></td>
          <td class="num">${fmtNum(it.availNettKg, 1)} kg</td>
          <td class="num">${fmtNum(it.minStock)}</td>
          <td><span class="pill ${isOut ? "pill-neutral" : "pill-success"}">${isOut ? "TERKIRIM HABIS" : "READY"}</span></td>
          <td><div class="action-group">
            <button type="button" class="btn-burgundy-ghost btn-sm" data-edit-fg="${escapeHtml(it.id)}">Edit</button>
            <button type="button" class="btn-danger-ghost btn-sm" data-del-fg="${escapeHtml(it.id)}">Del</button>
          </div></td>
        </tr>`;
      }).join("");

  fgBody.querySelectorAll("[data-edit-fg]").forEach((btn) => btn.addEventListener("click", () => {
    const target = state.ppicInventory.find((it) => it.id === btn.dataset.editFg);
    if (target) openInvItemModal("fg", target);
  }));
  fgBody.querySelectorAll("[data-del-fg]").forEach((btn) => btn.addEventListener("click", async () => {
    if (confirm(`Hapus permanen stok FG "${btn.dataset.delFg}"?`)) await deleteInvItemFromFirebase(btn.dataset.delFg);
  }));
}

function openInvItemModal(type, item = null) {
  const norm = item ? normalizeInvItem(item, type) : null;
  const titles = { rm: "Raw Material", aux: "Bahan Pembantu", fg: "Finish Good", tech: "Gudang Teknik" };
  document.getElementById("invItemModalTitle").textContent = norm ? `Edit Stok ${titles[type]} — ${norm.code}` : `Tambah Item Stok ${titles[type]}`;
  document.getElementById("invModalType").value = type;
  document.getElementById("invEditId").value = norm ? norm.id : "";
  document.getElementById("invCode").value = norm ? norm.code : "";
  document.getElementById("invCode").readOnly = !!norm;
  document.getElementById("invName").value = norm ? norm.name : "";
  document.getElementById("invCatLabel").textContent = type === "fg" ? "Spek / Line" : "Kategori";
  document.getElementById("invSupLabel").textContent = type === "fg" ? "Lokasi / Rak" : (type === "tech" ? "Mesin / Rak" : "Supplier");
  document.getElementById("invPriceLabel").textContent = type === "fg" ? "Total Nett (kg)" : "Harga Satuan (Rp)";
  document.getElementById("invCategory").value = norm ? norm.category : "";
  document.getElementById("invSupplier").value = norm ? norm.supplier : "";
  document.getElementById("invQty").value = norm ? norm.qty : 0;
  document.getElementById("invUnit").value = norm ? norm.unit : (type === "rm" ? "kg" : type === "fg" ? "Rolls" : "pcs");
  document.getElementById("invMinStock").value = norm ? norm.minStock : 0;
  document.getElementById("invPrice").value = norm ? norm.price : 0;
  document.getElementById("invItemModal").classList.add("open");
}
function closeInvItemModal() { document.getElementById("invItemModal")?.classList.remove("open"); }

/* ============================================================================
   .TXT FILE TEMPLATE & PARSER UTILITIES
============================================================================ */
function triggerDownloadTextFile(content, filename) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
}

function downloadTxtTemplate(type) {
  const templates = {
    rm: ["Code|Name|Category|Supplier|Qty|Unit|Min_Stock|Price_Rp", "RM-C4-01|LLDPE C4 (Butene)|Base Resin|PT Chandra Asri|10000|kg|3000|17500", "RM-ML-01|mLLDPE (Metallocene)|Elastic & Puncture|ExxonMobil|5000|kg|1500|21500"],
    aux: ["Code|Name|Category|Supplier|Qty|Unit|Min_Stock|Price_Rp", "AUX-CL-01|Cling Masterbatch / PIB|Additive Film|PT Poly Additif|500|kg|150|24500", "AUX-CR-01|Paper Core 2 inch (ID 51mm x 515mm)|Paper Core|PT Core Indo|9000|pcs|3000|2200"],
    fg: ["SPK|Product|Spec|Location|Qty_Rolls|Unit|Min_Stock|Nett_kg", `4100085971|${PRODUCT_CATALOG[0]}|12um / Line 1|Rack A1|600|Rolls|100|990`],
    tech: ["Code|Name|Category|Rack|Qty|Unit|Min_Stock|Price_Rp", "SP-BRG-01|Bearing 6205|Sparepart|Rack T1|10|pcs|4|75000"]
  };
  triggerDownloadTextFile((templates[type] || templates.rm).join("\n"), `Template_PPIC_${type.toUpperCase()}.txt`);
}

function downloadWhTxTxtTemplate(wh, dir) {
  const today = getLocalTodayStr();
  const isBbk = dir === "BBK", u = wh === "rm" ? "kg" : "pcs";
  const lines = isBbk
    ? ["Date|BBK_No|SPK|Line|Code|Name|Qty|Unit|Price_Rp|Notes", `${today}|BBK-${wh.toUpperCase()}-01|4100085971|Line 1|${wh === "rm" ? "RM-C4-01|LLDPE C4 (Butene)|1000" : "AUX-CR-01|Paper Core 2 inch|600"}|${u}|${wh === "rm" ? "17500" : "2200"}|Bon produksi`]
    : ["Date|BBM_No|Code|Name|Supplier|Qty|Unit|Price_Rp|Notes", `${today}|BBM-${wh.toUpperCase()}-01|${wh === "rm" ? "RM-C4-01|LLDPE C4 (Butene)|PT Chandra Asri|5000" : "AUX-CR-01|Paper Core 2 inch|PT Core Indo|2000"}|${u}|${wh === "rm" ? "17500" : "2200"}|Terima barang`];
  triggerDownloadTextFile(lines.join("\n"), `Template_${dir}_${wh.toUpperCase()}.txt`);
}

function splitDelimitedLines(text) {
  return String(text || "").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).map((l) => {
    const sep = l.includes("|") ? "|" : (l.includes("\t") ? "\t" : (l.includes(";") ? ";" : ","));
    return l.split(sep).map((c) => c.trim());
  });
}

function readTxtInventoryFile(file, type, onParsed) {
  const r = new FileReader();
  r.onload = (e) => {
    const rows = splitDelimitedLines(e.target.result);
    if (rows.length <= 1) { showToast("warning", "File Kosong", "Tidak ada baris data pada file .TXT."); return; }
    const defUnit = type === "rm" ? "kg" : (type === "fg" ? "Rolls" : "pcs");
    const parsed = rows.slice(1).map((c) => ({
      type, code: c[0] || "", name: c[1] || c[0] || "", category: c[2] || "-", supplier: c[3] || "-",
      qty: parseFloat(c[4]) || 0, unit: c[5] || defUnit, minStock: parseFloat(c[6]) || 0, price: parseFloat(c[7]) || 0
    })).filter((x) => x.code && !isLegacyC6Item(x));
    onParsed(parsed);
  };
  r.readAsText(file);
}

function readTxtWhTxFile(file, wh, dir, onParsed) {
  const r = new FileReader();
  r.onload = (e) => {
    const rows = splitDelimitedLines(e.target.result);
    if (rows.length <= 1) { showToast("warning", "File Kosong", "Tidak ada baris data pada file .TXT."); return; }
    const isBbk = dir === "BBK", defUnit = wh === "rm" ? "kg" : "pcs";
    const parsed = rows.slice(1).map((c) => isBbk ? {
      warehouse: wh, direction: dir, date: parseExcelDateValue(c[0]), docNo: c[1], spk: c[2], line: c[3] || "Line 1",
      code: c[4], name: c[5] || c[4], qty: parseFloat(c[6]) || 0, unit: c[7] || defUnit, price: parseFloat(c[8]) || 0, notes: c[9] || ""
    } : {
      warehouse: wh, direction: dir, date: parseExcelDateValue(c[0]), docNo: c[1], code: c[2], name: c[3] || c[2],
      supplier: c[4] || "-", qty: parseFloat(c[5]) || 0, unit: c[6] || defUnit, price: parseFloat(c[7]) || 0, notes: c[8] || ""
    }).filter((x) => x.code && x.qty > 0);
    onParsed(parsed);
  };
  r.readAsText(file);
}

function readTxtPpicPlanningFile(file, onParsed) {
  const r = new FileReader();
  r.onload = (e) => {
    const rows = splitDelimitedLines(e.target.result);
    if (rows.length <= 1) return;
    const parsed = rows.slice(1).map((c) => ({
      spk: c[0], customer: c[1] || "-", product: c[2] || PRODUCT_CATALOG[0], line: c[3] || "Line 1",
      micron: parseFloat(c[4]) || 12, width: parseFloat(c[5]) || 500, length: parseFloat(c[6]) || 300,
      qtyRolls: parseInt(c[7], 10) || 0, scheduleDate: c[8] ? parseExcelDateValue(c[8]) : "", scheduleShift: parseInt(c[9], 10) || 1,
      finishDate: c[10] ? parseExcelDateValue(c[10]) : "", finishShift: parseInt(c[11], 10) || 1,
      dueDate: c[12] ? parseExcelDateValue(c[12]) : "", isScheduled: !!c[8], notes: c[13] || ""
    })).filter((x) => x.spk);
    onParsed(parsed);
  };
  r.readAsText(file);
}

function readTxtWasteTheoryFile(file, onParsed) {
  const r = new FileReader();
  r.onload = (e) => {
    const rows = splitDelimitedLines(e.target.result);
    if (rows.length <= 1) return;
    const parsed = rows.slice(1).map((c) => ({
      id: `WT-${c[1]}`, date: parseExcelDateValue(c[0]), spk: c[1], line: c[2] || "Line 1", product: c[3] || PRODUCT_CATALOG[0],
      wipStartKg: parseFloat(c[4]) || 0, bonRmKg: parseFloat(c[5]) || 0, bonAuxKg: parseFloat(c[6]) || 0,
      outputKg: parseFloat(c[7]) || 0, wipEndKg: parseFloat(c[8]) || 0, notes: c[9] || ""
    })).filter((x) => x.spk);
    onParsed(parsed);
  };
  r.readAsText(file);
}

function readTxtFgSjFile(file, onParsed) {
  const r = new FileReader();
  r.onload = (e) => {
    const rows = splitDelimitedLines(e.target.result);
    if (rows.length <= 1) return;
    const parsed = rows.slice(1).map((c) => ({
      date: parseExcelDateValue(c[0]), sjNo: c[1], spk: c[2], customer: c[3] || "-",
      product: c[4] || PRODUCT_CATALOG[0], qtyRolls: parseInt(c[5], 10) || 0,
      nettKg: parseFloat(c[6]) || 0, noPol: c[7] || "-", notes: c[8] || ""
    })).filter((x) => x.sjNo && x.qtyRolls > 0);
    onParsed(parsed);
  };
  r.readAsText(file);
}

/* ============================================================================
   MAINTENANCE DEPT — BBK & SCHEDULE PM
============================================================================ */
function renderMaintBbkPage() {
  const body = document.getElementById("maintBbkBody"), foot = document.getElementById("maintBbkFoot");
  const mBody = document.getElementById("maintMonthlyBody"), mFoot = document.getElementById("maintMonthlyFoot");
  if (!body) return;
  const q = (document.getElementById("maintBbkSearch")?.value || "").trim().toLowerCase();
  const lineF = document.getElementById("maintBbkLineFilter")?.value || "ALL";
  const all = (state.maintBbk || []).map((b) => normalizeMaintBbk(b));
  const today = getLocalTodayStr(), curMo = today.slice(0, 7);

  const monthCost = all.filter((b) => b.date.startsWith(curMo)).reduce((s, b) => s + b.totalCost, 0);
  const todayCost = all.filter((b) => b.date === today).reduce((s, b) => s + b.totalCost, 0);
  const totCost = all.reduce((s, b) => s + b.totalCost, 0);
  const totNettKg = (state.dailyReports || []).reduce((s, r) => s + Math.max(0, ((Number(r.gross) || 0) - (Number(r.core) || 0)) * (Number(r.qty) || 0)), 0);

  const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setT("maintKpiMonthCost", fmtRp(monthCost));
  setT("maintKpiTodayCost", fmtRp(todayCost));
  setT("maintKpiRpKg", `${fmtRp(totNettKg > 0 ? totCost / totNettKg : 0)} / kg`);
  setT("maintKpiCount", fmtNum(all.length));

  const visible = all.filter((b) => (lineF === "ALL" || b.line === lineF) && (!q || b.bbkNo.toLowerCase().includes(q) || b.code.toLowerCase().includes(q) || b.name.toLowerCase().includes(q) || b.notes.toLowerCase().includes(q)));
  body.innerHTML = !visible.length
    ? `<tr><td colspan="12" class="table-empty">Belum ada data BBK Maintenance.</td></tr>`
    : visible.map((b) => `<tr>
        <td>${escapeHtml(b.date)}</td><td><strong>${escapeHtml(b.bbkNo)}</strong></td><td>${escapeHtml(b.line)}</td>
        <td>${escapeHtml(b.code)}</td><td><strong>${escapeHtml(b.name)}</strong></td><td><span class="pill pill-neutral">${escapeHtml(b.category)}</span></td>
        <td class="num"><strong>${fmtNum(b.qty, 1)}</strong></td><td>${escapeHtml(b.unit)}</td>
        <td class="num">${fmtRp(b.price)}</td><td class="num"><strong>${fmtRp(b.totalCost)}</strong></td>
        <td class="wrap-col">${escapeHtml(b.notes || "—")}</td>
        <td><div class="action-group"><button type="button" class="btn-burgundy-ghost btn-sm" data-edit-bbk="${escapeHtml(b.id)}">Edit</button><button type="button" class="btn-danger-ghost btn-sm" data-del-bbk="${escapeHtml(b.id)}">Del</button></div></td>
      </tr>`).join("");

  if (foot) foot.innerHTML = visible.length ? `<tr><td colspan="9">TOTAL (${visible.length} BBK)</td><td class="num">${fmtRp(visible.reduce((s, b) => s + b.totalCost, 0))}</td><td colspan="2">—</td></tr>` : "";

  body.querySelectorAll("[data-edit-bbk]").forEach((btn) => btn.addEventListener("click", () => {
    const target = state.maintBbk.find((b) => b.id === btn.dataset.editBbk);
    if (target) openBbkModal(target);
  }));
  body.querySelectorAll("[data-del-bbk]").forEach((btn) => btn.addEventListener("click", async () => {
    if (confirm(`Hapus permanen BBK Maintenance "${btn.dataset.delBbk}"?`)) await deleteMaintBbkFromFirebase(btn.dataset.delBbk);
  }));

  if (mBody) {
    const moMap = {};
    all.forEach((b) => {
      const m = (b.date || "Unknown").slice(0, 7);
      if (!moMap[m]) moMap[m] = { month: m, count: 0, spare: 0, wear: 0, oil: 0, total: 0, nettKg: 0 };
      moMap[m].count += 1; moMap[m].total += b.totalCost;
      const cat = b.category.toLowerCase();
      if (cat.includes("wear")) moMap[m].wear += b.totalCost;
      else if (cat.includes("oil") || cat.includes("consum")) moMap[m].oil += b.totalCost;
      else moMap[m].spare += b.totalCost;
    });
    (state.dailyReports || []).forEach((r) => {
      const m = String(r.date || "").slice(0, 7);
      if (moMap[m]) moMap[m].nettKg += Math.max(0, ((Number(r.gross) || 0) - (Number(r.core) || 0)) * (Number(r.qty) || 0));
    });
    const mRows = Object.values(moMap).sort((a, b) => b.month.localeCompare(a.month));
    mBody.innerHTML = !mRows.length
      ? `<tr><td colspan="8" class="table-empty">Belum ada rekap bulanan.</td></tr>`
      : mRows.map((m) => `<tr><td><strong>${escapeHtml(m.month)}</strong></td><td class="num">${fmtNum(m.count)}</td><td class="num">${fmtRp(m.spare)}</td><td class="num">${fmtRp(m.wear)}</td><td class="num">${fmtRp(m.oil)}</td><td class="num"><strong>${fmtRp(m.total)}</strong></td><td class="num">${fmtNum(m.nettKg / 1000, 2)}</td><td class="num col-sim-highlight"><strong>${fmtRp(m.nettKg > 0 ? m.total / m.nettKg : 0)}</strong></td></tr>`).join("");
    if (mFoot) {
      const sTot = mRows.reduce((s, m) => s + m.total, 0), sKg = mRows.reduce((s, m) => s + m.nettKg, 0);
      mFoot.innerHTML = mRows.length ? `<tr><td>TOTAL</td><td class="num">${fmtNum(all.length)}</td><td class="num">${fmtRp(mRows.reduce((s, m) => s + m.spare, 0))}</td><td class="num">${fmtRp(mRows.reduce((s, m) => s + m.wear, 0))}</td><td class="num">${fmtRp(mRows.reduce((s, m) => s + m.oil, 0))}</td><td class="num">${fmtRp(sTot)}</td><td class="num">${fmtNum(sKg / 1000, 2)}</td><td class="num col-sim-highlight">${fmtRp(sKg > 0 ? sTot / sKg : 0)}</td></tr>` : "";
    }
  }
}

function openBbkModal(b = null) {
  syncProductSelectOptions();
  const norm = b ? normalizeMaintBbk(b) : null, today = getLocalTodayStr();
  document.getElementById("bbkModalTitle").textContent = norm ? `Edit BBK Maintenance — ${norm.bbkNo}` : "Tambah BBK Maintenance";
  document.getElementById("bbkEditId").value = norm ? norm.id : "";
  document.getElementById("bbkPartPick").value = "";
  document.getElementById("bbkDate").value = norm ? norm.date : today;
  document.getElementById("bbkNo").value = norm ? norm.bbkNo : `BBK-${today.replace(/-/g, "").slice(4)}-${String((state.maintBbk.length % 99) + 1).padStart(2, "0")}`;
  document.getElementById("bbkLine").value = norm ? norm.line : "Line 1";
  document.getElementById("bbkCategory").value = norm ? norm.category : "Sparepart";
  document.getElementById("bbkCode").value = norm ? norm.code : "";
  document.getElementById("bbkName").value = norm ? norm.name : "";
  document.getElementById("bbkQty").value = norm ? norm.qty : 1;
  document.getElementById("bbkUnit").value = norm ? norm.unit : "pcs";
  document.getElementById("bbkPrice").value = norm ? norm.price : 0;
  document.getElementById("bbkNotes").value = norm ? norm.notes : "";
  document.getElementById("bbkModal").classList.add("open");
}
function closeBbkModal() { document.getElementById("bbkModal")?.classList.remove("open"); }

function renderMaintSchedulePage() {
  const pmBody = document.getElementById("maintPmBody"), dtBody = document.getElementById("maintDtBody");
  if (!pmBody) return;
  const stFilter = document.getElementById("maintPmStatusFilter")?.value || "ALL", today = getLocalTodayStr();
  const allPm = (state.maintSchedules || []).map((s) => {
    const norm = normalizeMaintSchedule(s);
    const effStatus = norm.status === "DONE" ? "DONE" : (norm.nextDate && norm.nextDate < today ? "OVERDUE" : "SCHEDULED");
    return { ...norm, effStatus };
  });

  const doneCnt = allPm.filter((s) => s.effStatus === "DONE").length;
  const overdueCnt = allPm.filter((s) => s.effStatus === "OVERDUE").length;
  const compPct = allPm.length > 0 ? doneCnt / allPm.length : 0;
  const totMaintDt = (state.dailyReports || []).reduce((s, r) => s + (Number(r.maintDt) || 0), 0);

  const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setT("maintKpiPmComp", fmtPct(compPct));
  setT("maintKpiPmTotal", fmtNum(allPm.length));
  setT("maintKpiPmSub", `${doneCnt} Selesai • ${allPm.length - doneCnt} Aktif`);
  setT("maintKpiDtMin", `${fmtNum(totMaintDt)} min`);
  setT("maintKpiPmOverdue", fmtNum(overdueCnt));

  const visPm = allPm.filter((s) => stFilter === "ALL" || s.effStatus === stFilter);
  pmBody.innerHTML = !visPm.length
    ? `<tr><td colspan="9" class="table-empty">Belum ada jadwal PM pada filter ini.</td></tr>`
    : visPm.map((s) => {
        const cls = s.effStatus === "DONE" ? "pill-success" : s.effStatus === "OVERDUE" ? "pill-danger" : "pill-info";
        return `<tr class="${s.effStatus === "OVERDUE" ? "row-delayed" : s.effStatus === "DONE" ? "row-completed" : ""}">
          <td><strong>${escapeHtml(s.line)}</strong></td><td class="wrap-col"><strong>${escapeHtml(s.task)}</strong></td>
          <td>${escapeHtml(s.type)}</td><td>${escapeHtml(s.freq)}</td><td>${escapeHtml(s.lastDate || "—")}</td>
          <td><strong>${escapeHtml(s.nextDate)}</strong></td><td>${escapeHtml(s.pic)}</td>
          <td><span class="pill ${cls}">${s.effStatus}</span></td>
          <td><div class="action-group">
            ${s.effStatus !== "DONE" ? `<button type="button" class="btn-success-ghost btn-sm" data-done-pm="${escapeHtml(s.id)}">Done</button>` : ""}
            <button type="button" class="btn-burgundy-ghost btn-sm" data-edit-pm="${escapeHtml(s.id)}">Edit</button>
            <button type="button" class="btn-danger-ghost btn-sm" data-del-pm="${escapeHtml(s.id)}">Del</button>
          </div></td>
        </tr>`;
      }).join("");

  pmBody.querySelectorAll("[data-done-pm]").forEach((btn) => btn.addEventListener("click", async () => {
    const target = state.maintSchedules.find((s) => s.id === btn.dataset.donePm);
    if (target) await saveMaintScheduleToFirebase({ ...target, lastDate: today, status: "DONE", updatedAt: Date.now() });
  }));
  pmBody.querySelectorAll("[data-edit-pm]").forEach((btn) => btn.addEventListener("click", () => {
    const target = state.maintSchedules.find((s) => s.id === btn.dataset.editPm);
    if (target) openPmModal(target);
  }));
  pmBody.querySelectorAll("[data-del-pm]").forEach((btn) => btn.addEventListener("click", async () => {
    if (confirm(`Hapus jadwal PM "${btn.dataset.delPm}"?`)) await deleteMaintScheduleFromFirebase(btn.dataset.delPm);
  }));

  if (dtBody) {
    const dtLogs = (state.dailyReports || []).map((raw) => normalizeDailyReport(raw)).filter((r) => r.maintDt > 0 || r.procLt > 0 || r.coLt > 0).reverse();
    dtBody.innerHTML = !dtLogs.length
      ? `<tr><td colspan="9" class="table-empty">Belum ada catatan downtime pada Laporan Harian.</td></tr>`
      : dtLogs.map((r) => `<tr><td>${escapeHtml(r.date)}</td><td><strong>${escapeHtml(r.line)}</strong></td><td>S${r.shift}</td><td><strong>${escapeHtml(r.spk)}</strong></td><td>${escapeHtml(r.product)}</td><td class="num text-danger"><strong>${fmtNum(r.maintDt)} mnt</strong></td><td class="num">${fmtNum(r.procLt)} mnt</td><td class="num">${fmtNum(r.coLt)} mnt</td><td class="wrap-col">${escapeHtml(r.problem)}</td></tr>`).join("");
  }
}

function openPmModal(pm = null) {
  const norm = pm ? normalizeMaintSchedule(pm) : null, today = getLocalTodayStr();
  document.getElementById("pmModalTitle").textContent = norm ? `Edit Jadwal PM — ${norm.line}` : "Tambah Jadwal Maintenance (PM)";
  document.getElementById("pmEditId").value = norm ? norm.id : "";
  document.getElementById("pmLine").value = norm ? norm.line : "Line 1";
  document.getElementById("pmType").value = norm ? norm.type : "Preventive";
  document.getElementById("pmTask").value = norm ? norm.task : "";
  document.getElementById("pmFreq").value = norm ? norm.freq : "Monthly";
  document.getElementById("pmPic").value = norm ? norm.pic : "Mech & Elec Team";
  document.getElementById("pmLastDate").value = norm ? (norm.lastDate || "") : today;
  document.getElementById("pmNextDate").value = norm ? norm.nextDate : addDaysToDateStr(today, 30);
  document.getElementById("pmStatus").value = norm ? norm.status : "SCHEDULED";
  document.getElementById("pmModal").classList.add("open");
}
function closePmModal() { document.getElementById("pmModal")?.classList.remove("open"); }

/* ============================================================================
   EXCELJS EXPORT & SHEETJS IMPORT / TEMPLATE UTILITIES
============================================================================ */
function parseExcelDateValue(v) {
  if (!v) return getLocalTodayStr();
  if (typeof v === "number" && v > 20000) {
    const dt = new Date(Math.round((v - 25569) * 86400 * 1000));
    return !Number.isNaN(dt.getTime()) ? dt.toISOString().slice(0, 10) : getLocalTodayStr();
  }
  const s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  const dt = new Date(s);
  return !Number.isNaN(dt.getTime()) ? getLocalTodayStr(dt) : getLocalTodayStr();
}

function addStyledSheet(wb, name, title, subtitle, headers, rows, opts = {}) {
  const ws = wb.addWorksheet(String(name || "Sheet").slice(0, 31).replace(/[\\/*?:[\]]/g, "_"));
  const colCount = Math.max(1, headers.length);
  ws.addRow([title]);
  ws.mergeCells(1, 1, 1, colCount);
  ws.getCell(1, 1).font = { bold: true, size: 13, color: { argb: "FFFFFFFF" } };
  ws.getCell(1, 1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF3A0918" } };
  ws.getRow(1).height = 24;

  ws.addRow([subtitle || `PT. Surya Packaging Sentosa — Exported ${getLocalTodayStr()}`]);
  ws.mergeCells(2, 1, 2, colCount);
  ws.getCell(2, 1).font = { italic: true, size: 10, color: { argb: "FF591026" } };
  ws.getCell(2, 1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFDF3F6" } };

  const hdrRow = ws.addRow(headers);
  hdrRow.eachCell((cell) => {
    cell.font = { bold: true, size: 10.5, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF7A1735" } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = { top: { style: "thin" }, bottom: { style: "thin" }, left: { style: "thin" }, right: { style: "thin" } };
  });
  hdrRow.height = 22;

  const numCols = new Set(opts.numCols || []), decCols = new Set(opts.decCols || []), rpCols = new Set(opts.rpCols || []), pctCols = new Set(opts.pctCols || []);
  rows.forEach((r) => {
    const rowObj = ws.addRow(r);
    rowObj.eachCell((cell, colNum) => {
      const idx = colNum - 1;
      cell.border = { top: { style: "thin", color: { argb: "FFE5D8DE" } }, bottom: { style: "thin", color: { argb: "FFE5D8DE" } }, left: { style: "thin", color: { argb: "FFE5D8DE" } }, right: { style: "thin", color: { argb: "FFE5D8DE" } } };
      if (rpCols.has(idx)) { cell.numFmt = '"Rp "#,##0'; cell.alignment = { horizontal: "right" }; }
      else if (pctCols.has(idx)) { cell.numFmt = "0.0%"; cell.alignment = { horizontal: "right" }; }
      else if (decCols.has(idx)) { cell.numFmt = "#,##0.00"; cell.alignment = { horizontal: "right" }; }
      else if (numCols.has(idx)) { cell.numFmt = "#,##0"; cell.alignment = { horizontal: "right" }; }
    });
  });

  ws.columns.forEach((col, i) => {
    let maxLen = String(headers[i] || "").length + 4;
    rows.slice(0, 60).forEach((r) => { maxLen = Math.max(maxLen, String(r[i] ?? "").length + 3); });
    col.width = Math.min(42, Math.max(11, maxLen));
  });
  return ws;
}

async function downloadExcelJsWorkbook(wb, filename) {
  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a"); a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
  showToast("success", "Excel Diunduh", filename);
}

function readExcelFileRows(file, onParsed) {
  if (typeof XLSX === "undefined") { showToast("error", "Library XLSX Belum Siap", "Muat ulang halaman."); return; }
  const r = new FileReader();
  r.onload = (e) => {
    try {
      const wb = XLSX.read(new Uint8Array(e.target.result), { type: "array" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, { defval: "" });
      onParsed(rows);
    } catch (err) {
      showToast("error", "Gagal Baca Excel", err.message);
    }
  };
  r.readAsArrayBuffer(file);
}

function appendDailyReportSheet(wb) {
  const emp = getEmpiricalPowerStats(null);
  const rows = state.dailyReports.map((raw) => {
    const r = normalizeDailyReport(raw), dyn = calcDynamicTargetForLog(r), pwr = getLogPowerKwh(r, emp);
    return [r.date, r.line, r.shift, `${r.timeStart}-${r.timeEnd}`, r.spk, r.product, r.thickness, r.width, r.length, r.coord, r.op, r.helper, r.qty, +dyn.actualNettKg.toFixed(1), r.waste, r.wasteSupport, r.runtime, r.procLt, r.coLt, r.maintDt, r.otherDt, dyn.availabilityPct, dyn.performancePct, dyn.efficiencyPct, +pwr.effectiveKwh.toFixed(1), r.problem];
  });
  addStyledSheet(wb, "Daily_Report", "PT. SURYA PACKAGING SENTOSA — DAILY PRODUCTION REPORT", `Total ${rows.length} Shift Logs`, ["Tanggal", "Line", "Shift", "Jam", "SPK", "Produk", "Mikron", "Lebar", "Panjang", "Koordinator", "Operator", "Helper", "Qty (R)", "Nett (kg)", "Waste Resin (kg)", "Waste BP (pcs)", "Runtime", "Proc LT", "CO LT", "Maint DT", "Other DT", "Availability %", "Performance %", "Efisiensi %", "kWh Real", "Kendala"], rows, { numCols: [6, 7, 8, 12, 15, 16, 17, 18, 19, 20], decCols: [13, 14, 24], pctCols: [21, 22, 23] });
}

async function exportPpicNeedExcel(warehouse) {
  if (typeof ExcelJS === "undefined") return;
  const isRm = warehouse === "rm", wb = new ExcelJS.Workbook();
  const plans = (state.ppicJobOrders || []).map((raw) => computeSpkMaterialPlan(raw, 4, 0)).filter((p) => !p.jo.isCanceled);
  if (isRm) {
    const rows = plans.map((p) => [p.jo.scheduleDate || "Antrean", p.jo.line, p.jo.spk, p.jo.customer, p.jo.product, p.jo.qtyRolls, p.cap100ShiftRolls, p.rmPack.rolls, p.rmPack.c4Kg, p.rmPack.mlldpeKg, p.rmPack.fillerKg, p.rmPack.rmTotalKg, p.issued.rmTotalKg, p.remSpkRmKg]);
    addStyledSheet(wb, "Kebutuhan_RM", "PPIC — KEBUTUHAN RM PER PRODUK (BON 4 SHIFT / 1 HARI)", "Auto dari Jadwal PPIC", ["Tgl Jadwal", "Line", "SPK", "Customer", "Produk", "Order (R)", "100%/Shift (R)", "Bon 4 Shift (R)", "C4 (kg)", "mLLDPE (kg)", "Filler (kg)", "Total Bon 4S (kg)", "Sudah BBK (kg)", "Sisa SPK (kg)"], rows, { numCols: [5, 6, 7], decCols: [8, 9, 10, 11, 12, 13] });
    await downloadExcelJsWorkbook(wb, `SPS_Kebutuhan_RM_per_Produk_${getLocalTodayStr()}.xlsx`);
  } else {
    const rows = plans.map((p) => [p.jo.scheduleDate || "Antrean", p.jo.line, p.jo.spk, p.jo.customer, p.jo.product, p.jo.qtyRolls, p.cap100ShiftRolls, p.bpPack.rolls, p.bpPack.clingKg, p.bpPack.corePcs, p.bpPack.cartonBox, p.issued.core, p.remSpkBpRolls]);
    addStyledSheet(wb, "Kebutuhan_BP", "PPIC — KEBUTUHAN BP PER PRODUK (BON 4 SHIFT / 1 HARI)", "Auto dari Jadwal PPIC", ["Tgl Jadwal", "Line", "SPK", "Customer", "Produk", "Order (R)", "100%/Shift (R)", "Bon 4 Shift (R)", "Cling (kg)", "Core (pcs)", "Karton (Box)", "Sudah BBK Core", "Sisa SPK (R)"], rows, { numCols: [5, 6, 7, 9, 10, 11, 12], decCols: [8] });
    await downloadExcelJsWorkbook(wb, `SPS_Kebutuhan_BP_per_Produk_${getLocalTodayStr()}.xlsx`);
  }
}

async function exportWhTxExcel(wh, dir) {
  if (typeof ExcelJS === "undefined") return;
  const wb = new ExcelJS.Workbook();
  const rows = (state.whTransactions || []).map((x) => normalizeWhTx(x)).filter((x) => x.warehouse === wh && x.direction === dir).map((x) => [x.date, x.docNo, x.spk || "-", x.line || "-", x.supplier || "-", x.code, x.name, x.qty, x.unit, x.price, x.totalCost, x.notes]);
  addStyledSheet(wb, `${dir}_${wh.toUpperCase()}`, `PT. SPS — ${dir} ${wh.toUpperCase()}`, `Total ${rows.length} Transaksi`, ["Tanggal", "No. Dok", "SPK", "Line", "Supplier", "Kode", "Nama Item", "Qty", "Unit", "Harga", "Total", "Catatan"], rows, { decCols: [7], rpCols: [9, 10] });
  await downloadExcelJsWorkbook(wb, `SPS_${dir}_${wh.toUpperCase()}_${getLocalTodayStr()}.xlsx`);
}

async function exportInvExcel(type) {
  if (typeof ExcelJS === "undefined") return;
  const wb = new ExcelJS.Workbook();
  if (type === "fg") {
    const rows = getFgLedger().map((it) => [it.code, it.name, it.category, it.supplier, it.inRolls, it.sjRolls, it.availRolls, +it.availNettKg.toFixed(1), it.minStock]);
    addStyledSheet(wb, "FG_Stock", "PT. SPS — FINISH GOOD STOCK", `Total ${rows.length} Batch SPK`, ["SPK", "Produk", "Spek", "Lokasi", "ACC Masuk", "SJ Keluar", "Ready (R)", "Nett (kg)", "Min"], rows, { numCols: [4, 5, 6, 8], decCols: [7] });
  } else {
    const rows = getWarehouseLedger(type).map((it) => [it.code, it.name, it.category, it.supplier, it.openQty, it.bbmQty, it.bbkQty, it.actualQty, it.unit, it.minStock, it.price, it.actualQty * it.price]);
    addStyledSheet(wb, `${type.toUpperCase()}_Stock`, `PT. SPS — ${type.toUpperCase()} STOCK LEDGER`, `Total ${rows.length} SKU`, ["Kode", "Nama", "Kategori", "Supplier/Rak", "Awal", "BBM", "BBK", "Aktual", "Unit", "Min", "Harga", "Nilai"], rows, { decCols: [4, 5, 6, 7, 9], rpCols: [10, 11] });
  }
  await downloadExcelJsWorkbook(wb, `SPS_${type.toUpperCase()}_Stock_${getLocalTodayStr()}.xlsx`);
}

async function downloadExcelTemplate(kind) {
  if (typeof ExcelJS === "undefined") return;
  const wb = new ExcelJS.Workbook(), today = getLocalTodayStr();
  const map = {
    cm: { name: "Template_Customer_Margin", headers: ["Customer", "Product", "Min_Margin_Pct", "Max_Margin_Pct", "Notes"], rows: [["PT Contoh Jaya", "ALL", 14, 18, "Kontrak tahunan"]] },
    cust_addr: { name: "Template_Alamat_Customer", headers: ["Customer", "Alamat_Langganan", "Alamat_Kirim", "PIC", "Notes"], rows: [["PT Contoh Jaya", "Jl. Industri No. 1, Surabaya", "Gudang Dock 2, Mojokerto", "Bpk. Budi / 0812xxx", "Buka 08:00-16:00"]] },
    hpp: { name: "Template_Resin_Prices", headers: ["Key", "Material_Name", "Price_Rp_Kg"], rows: RESIN_LIST.map((r) => [r.key, r.name, r.price]) },
    catalog: { name: "Template_Formula_Catalog", headers: ["Category", "Name", "Layer", "Thickness_um", "LineSpeed", "C4_A", "C4_B", "C4_C", "mLLDPE_A", "mLLDPE_B", "mLLDPE_C", "Cling_A", "Cling_B", "Cling_C", "Filler_A", "Filler_B", "Filler_C"], rows: [["HG", "HG-99. Custom Hand Wrap (12 µm)", "3L", 12, 150, 70, 60, 70, 20, 40, 30, 10, 0, 0, 0, 0, 0]] },
    dr: { name: "Template_Daily_Report", headers: ["Date", "Line", "Shift", "TimeStart", "TimeEnd", "SPK", "Product", "Thickness", "Width", "Length", "Gross", "Core", "Qty", "Waste_kg", "WasteSupport_pcs", "Runtime", "ProcLT", "CoLT", "MaintDT", "OtherDT", "KwhStart", "KwhEnd", "Coord", "Operators", "Helpers", "Problem"], rows: [[today, "Line 1", 1, "07:00", "15:00", "4100085971", PRODUCT_CATALOG[0], 12, 500, 300, 2.00, 0.35, 550, 8.5, 2, 460, 10, 0, 10, 0, 1000, 1450, "Andi", "Budi", "Candra", "Normal operation"]] },
    mjo: { name: "Template_JO_Marketing", headers: ["SPK", "PO_Date", "Due_Date", "Customer", "Category", "Product", "Layer", "SpecMode", "Micron", "Width", "Length", "GrossRoll", "CoreRoll", "QtyRolls", "AllocFG", "Notes"], rows: [["4100085971", today, addDaysToDateStr(today, 7), "PT. Sun Paper Source (SUN LOKAL)", "HG", PRODUCT_CATALOG[0], "3L", "length", 12, 500, 300, 2.00, 0.35, 1500, 0, "SUN LOKAL"]] },
    ppic_plan: { name: "Template_PPIC_Planning", headers: ["SPK", "Customer", "Product", "Line", "Micron", "Width", "Length", "QtyRolls", "ScheduleDate", "ScheduleShift", "DueDate", "Notes"], rows: [["4100085971", "PT. Sun Paper Source (SUN LOKAL)", PRODUCT_CATALOG[0], "Line 1", 12, 500, 300, 1500, today, 1, addDaysToDateStr(today, 7), "Planned"]] },
    wt: { name: "Template_Waste_Theory", headers: ["Date", "SPK", "Line", "Product", "WIP_Awal_kg", "BBK_RM_kg", "BBK_Cling_kg", "FG_ACC_kg", "WIP_Akhir_kg", "Notes"], rows: [[today, "4100085971", "Line 1", PRODUCT_CATALOG[0], 0, 1000, 25, 950, 48, "Hitung Shift 1"]] },
    bbk: { name: "Template_Maint_BBK", headers: ["Date", "BBK_No", "Line", "Code", "Name", "Category", "Qty", "Unit", "Price", "Notes"], rows: [[today, "BBK-MNT-01", "Line 1", "SP-SCR-40", "Screen Changer Mesh", "Wearpart", 2, "pcs", 85000, "PM rutin"]] },
    pm: { name: "Template_Maint_PM", headers: ["Line", "Task", "Type", "Freq", "LastDate", "NextDate", "PIC", "Status"], rows: [["Line 1", "Die lip cleaning", "Preventive", "Weekly", today, addDaysToDateStr(today, 7), "Mech Team", "SCHEDULED"]] },
    rm: { name: "Template_RM_Stock", headers: ["Code", "Name", "Category", "Supplier", "Qty", "Unit", "MinStock", "Price"], rows: [["RM-C4-01", "LLDPE C4 (Butene)", "Base Resin", "PT Chandra Asri", 10000, "kg", 3000, 17500]] },
    aux: { name: "Template_Aux_Stock", headers: ["Code", "Name", "Category", "Supplier", "Qty", "Unit", "MinStock", "Price"], rows: [["AUX-CR-01", "Paper Core 2 inch (ID 51mm x 515mm)", "Paper Core", "PT Core Indo", 5000, "pcs", 1000, 2200]] },
    fg: { name: "Template_FG_Stock", headers: ["Code", "Name", "Category", "Supplier", "Qty", "Unit", "MinStock", "Price"], rows: [["4100085971", PRODUCT_CATALOG[0], "12um / Line 1", "Rack A1", 600, "Rolls", 0, 990]] },
    tech: { name: "Template_Tech_Stock", headers: ["Code", "Name", "Category", "Supplier", "Qty", "Unit", "MinStock", "Price"], rows: [["SP-SCR-40", "Screen Changer Mesh", "Wearpart", "Rack T-01", 30, "pcs", 10, 85000]] }
  };
  const cfg = map[kind]; if (!cfg) return;
  addStyledSheet(wb, cfg.name, `PT. SPS — ${cfg.name.replace(/_/g, " ").toUpperCase()}`, "Isi mulai baris ke-4 lalu Upload Excel", cfg.headers, cfg.rows);
  await downloadExcelJsWorkbook(wb, `${cfg.name}.xlsx`);
}

async function exportFullExcelReport() {
  if (typeof ExcelJS === "undefined") return;
  const wb = new ExcelJS.Workbook();
  appendDailyReportSheet(wb);
  const execD = computeCostReportData("EXEC");
  addStyledSheet(wb, "Exec_Conversion_Cost", "EXECUTIVE CONVERSION COST REPORT", `Periode ${execD.from || "All"} - ${execD.to || "All"}`, ["Periode", "Logs", "Rolls", "Nett (Ton)", "Waste Theory (kg)", "Resin+WT", "FOH", "Total HPP", "HPP/kg", "Est. Sales", "Gross Profit", "Nett Profit"], execD.periodRows.map((p) => [p.key, p.logs, p.rolls, +(p.nettKg / 1000).toFixed(2), +p.wasteKg.toFixed(1), p.resinWaste, p.foh, p.hpp, p.nettKg > 0 ? p.hpp / p.nettKg : 0, p.sales, p.profit, p.nettProfit]), { numCols: [1, 2], decCols: [3, 4], rpCols: [5, 6, 7, 8, 9, 10, 11] });
  const wtS = getWasteTheoryStats(null), wrS = getWasteRealStats(null);
  addStyledSheet(wb, "Waste_Theory_vs_Real", "WASTE THEORY (COSTING) vs WASTE REAL (TIMBANG)", "Perbandingan per SPK", ["Tanggal", "SPK", "Line", "Produk", "WIP Awal", "BBK RM", "BBK Cling", "FG ACC", "WIP Akhir", "Waste Theory (kg)", "Waste Theory %", "Waste Real (kg)", "Waste Real %"], wtS.logs.map((w) => { const wr = wrS.bySpk[w.spk.toUpperCase()] || { wasteKg: 0, wastePct: 0 }; return [w.date, w.spk, w.line, w.product, w.wipStartKg, w.bonRmKg, w.bonAuxKg, w.outputKg, w.wipEndKg, +w.wasteKg.toFixed(1), w.wastePct, +wr.wasteKg.toFixed(1), wr.wastePct]; }), { decCols: [4, 5, 6, 7, 8, 9, 11], pctCols: [10, 12] });
  await downloadExcelJsWorkbook(wb, `SPS_MES_Full_Report_${getLocalTodayStr()}.xlsx`);
}

/* ============================================================================
   MASTER REFRESH & EVENT WIRING
============================================================================ */
function refreshAllCalculatedViews() {
  syncProductSelectOptions();
  renderSidebarTonnage();
  const active = document.querySelector(".page.active")?.id || "page-home";
  if (active === "page-exec-cost-report") renderExecCostReportPage();
  if (active === "page-cost-report") renderCostReportPage();
  if (active === "page-elec-cost") renderElectricityCostPage();
  if (active === "page-prod-target") renderExecProdTargetPage();
  if (active === "page-customer-margin") renderCustomerMarginPage();
  if (active === "page-hpp") renderHppPage();
  if (active === "page-audit-log") renderAuditLogPage();
  if (active === "page-dashboard") renderDashboard();
  if (active === "page-target-kapasitas") renderTargetKapasitasPage();
  if (active === "page-simulasi") renderFormulationSimulationPage();
  if (active === "page-database-qc") renderDatabaseQc();
  if (active === "page-daily-report") renderDailyReport();
  if (active === "page-spec-machine") renderSpecMachinePage();
  if (active === "page-mkt-jo") renderMktJoPage();
  if (active === "page-mkt-calc") renderMarketingCalcPage();
  if (active === "page-ppic-planning") renderPpicPlanningPage();
  if (active === "page-ppic-waste-theory") renderWasteTheoryPage();
  if (active === "page-ppic-customers") renderCustomerAddressPage();
  if (active === "page-ppic-rm-need") renderPpicMaterialNeedPage("rm");
  if (active === "page-ppic-rm-bbm") renderWhTxPage("rm", "BBM");
  if (active === "page-ppic-rm-bbk") renderWhTxPage("rm", "BBK");
  if (active === "page-ppic-rm") renderPpicInventoryPage("rm");
  if (active === "page-ppic-aux-need") renderPpicMaterialNeedPage("aux");
  if (active === "page-ppic-aux-bbm") renderWhTxPage("aux", "BBM");
  if (active === "page-ppic-aux-bbk") renderWhTxPage("aux", "BBK");
  if (active === "page-ppic-aux") renderPpicInventoryPage("aux");
  if (active === "page-ppic-aux-carton") renderCartonDbPage();
  if (active === "page-ppic-fg-sj") renderFgSjPage();
  if (active === "page-ppic-fg") renderPpicFgPage();
  if (active === "page-ppic-tech-bbm") renderWhTxPage("tech", "BBM");
  if (active === "page-ppic-tech-bbk") renderWhTxPage("tech", "BBK");
  if (active === "page-ppic-tech") renderPpicInventoryPage("tech");
  if (active === "page-maint-bbk") renderMaintBbkPage();
  if (active === "page-maint-schedule") renderMaintSchedulePage();
}

function setupEvents() {
  // Sidebar & Navigation Accordions
  document.getElementById("openSidebar")?.addEventListener("click", () => document.getElementById("sidebar")?.classList.add("open"));
  document.getElementById("closeSidebar")?.addEventListener("click", () => document.getElementById("sidebar")?.classList.remove("open"));
  document.querySelectorAll(".nav-group-toggle").forEach((btn) => btn.addEventListener("click", () => {
    const grp = btn.closest(".nav-group");
    const isCollapsed = grp.classList.toggle("collapsed");
    btn.setAttribute("aria-expanded", String(!isCollapsed));
  }));
  document.querySelectorAll(".nav-subtoggle").forEach((btn) => btn.addEventListener("click", () => {
    const sub = btn.closest(".nav-subaccordion");
    const isCollapsed = sub.classList.toggle("collapsed");
    btn.setAttribute("aria-expanded", String(!isCollapsed));
  }));
  document.querySelectorAll(".nav-item[data-page]").forEach((btn) => btn.addEventListener("click", () => navigateToPage(btn.dataset.page)));
  document.querySelectorAll("[data-jump]").forEach((btn) => btn.addEventListener("click", () => navigateToPage(btn.dataset.jump)));

  // Topbar & Direct Operator Bar
  document.getElementById("globalLangSwitch")?.addEventListener("change", (e) => {
    state.lang = e.target.value; applyLanguage(); refreshAllCalculatedViews();
    scheduleSaveConfigToFirebase("Language", true, "public");
  });
  document.getElementById("btnExportFullExcel")?.addEventListener("click", exportFullExcelReport);
  document.getElementById("btnDirectOpenReport")?.addEventListener("click", () => openDailyReportModal(null));
  document.getElementById("btnExitOperatorDirect")?.addEventListener("click", () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("mode"); url.searchParams.delete("form");
    window.location.href = url.toString();
  });

  // Executive Cost Report & Production Cost Report
  ["execCrPeriodMode", "execCrDateFrom", "execCrDateTo", "execCrLineFilter", "execCrJobFilter", "execCrPeriodSearch", "execCrPeriodSort", "execCrJobSearch", "execCrJobCustomerFilter", "execCrJobProductFilter", "execCrJobStatusFilter", "execCrFohSearch", "execCrFohSort"].forEach((id) => {
    const ev = id.includes("Search") ? "input" : "change";
    document.getElementById(id)?.addEventListener(ev, () => {
      if (id === "execCrDateFrom" || id === "execCrDateTo") userTouchedExecCrDateFilter = true;
      renderExecCostReportPage();
    });
  });
  document.getElementById("btnExportExecCostReport")?.addEventListener("click", async () => {
    const wb = new ExcelJS.Workbook(), d = computeCostReportData("EXEC");
    addStyledSheet(wb, "Exec_Conversion_Cost", "EXECUTIVE CONVERSION COST REPORT", `${d.from || "All"} - ${d.to || "All"}`, ["Periode", "Logs", "Rolls", "Nett (Ton)", "Waste Theory (kg)", "Resin+WT", "FOH", "Total HPP", "HPP/kg", "Est. Sales", "Gross Profit", "Nett Profit"], d.periodRows.map((p) => [p.key, p.logs, p.rolls, +(p.nettKg / 1000).toFixed(2), +p.wasteKg.toFixed(1), p.resinWaste, p.foh, p.hpp, p.nettKg > 0 ? p.hpp / p.nettKg : 0, p.sales, p.profit, p.nettProfit]), { numCols: [1, 2], decCols: [3, 4], rpCols: [5, 6, 7, 8, 9, 10, 11] });
    await downloadExcelJsWorkbook(wb, `SPS_Exec_Conversion_Cost_${getLocalTodayStr()}.xlsx`);
  });

  ["crPeriodMode", "crDateFrom", "crDateTo", "crLineFilter", "crJobFilter", "crPeriodSearch", "crPeriodSort", "crJobSearch", "crJobCustomerFilter", "crJobProductFilter", "crJobStatusFilter", "crFohSearch", "crFohSort"].forEach((id) => {
    const ev = id.includes("Search") ? "input" : "change";
    document.getElementById(id)?.addEventListener(ev, () => {
      if (id === "crDateFrom" || id === "crDateTo") userTouchedCrDateFilter = true;
      renderCostReportPage();
    });
  });
  document.getElementById("btnExportCostReport")?.addEventListener("click", async () => {
    const wb = new ExcelJS.Workbook(), d = computeCostReportData("PROD");
    addStyledSheet(wb, "Prod_Cost_Report", "PRODUCTION COST REPORT", `${d.from || "All"} - ${d.to || "All"}`, ["Periode", "Logs", "Rolls", "Nett (Ton)", "Waste Theory (kg)", "Resin+WT", "Prod. Conv.", "Total Prod. HPP", "Prod. HPP/kg"], d.periodRows.map((p) => [p.key, p.logs, p.rolls, +(p.nettKg / 1000).toFixed(2), +p.wasteKg.toFixed(1), p.resinWaste, p.foh, p.hpp, p.nettKg > 0 ? p.hpp / p.nettKg : 0]), { numCols: [1, 2], decCols: [3, 4], rpCols: [5, 6, 7, 8] });
    await downloadExcelJsWorkbook(wb, `SPS_Prod_Cost_Report_${getLocalTodayStr()}.xlsx`);
  });

  // Electricity Cost Machine
  ["elecDateFrom", "elecDateTo", "elecLineFilter", "elecProductFilter", "elecLogSearch"].forEach((id) => {
    document.getElementById(id)?.addEventListener(id === "elecLogSearch" ? "input" : "change", () => {
      if (id === "elecDateFrom" || id === "elecDateTo") userTouchedElecDateFilter = true;
      renderElectricityCostPage();
    });
  });
  document.getElementById("btnExportElecCost")?.addEventListener("click", async () => {
    const wb = new ExcelJS.Workbook(), d = computeElectricityCostData();
    addStyledSheet(wb, "Elec_By_Micron", "EMPIRICAL ELECTRICITY COST BY MICRON", `Tarif PLN ${fmtRp(d.activePlnRate)}/kWh`, ["Mikron", "Logs", "Runtime (Jam)", "Nett (kg)", "kWh Real", "kWh/kg", "kWh/Ton", "kWh/Jam", "Biaya Real", "Rp/kg"], d.micronRows.map((m) => [m.micron, m.logs, +m.runHr.toFixed(1), +m.nettKg.toFixed(1), +m.realKwh.toFixed(1), +m.kwhPerKg.toFixed(3), +m.kwhPerTon.toFixed(1), +m.kwhPerHr.toFixed(1), m.costRp, m.rpPerKg]), { numCols: [0, 1], decCols: [2, 3, 4, 5, 6, 7], rpCols: [8, 9] });
    await downloadExcelJsWorkbook(wb, `SPS_Electricity_Cost_${getLocalTodayStr()}.xlsx`);
  });

  // Executive Production Target (1 Versi Target KPI per Line di Tabel)
  [["execTargetManHour", "manHourKg"], ["execTargetWaste", "wastePct"], ["execTargetWasteSup", "wasteSupPct"]].forEach(([id, key]) => {
    document.getElementById(id)?.addEventListener("change", (e) => {
      state.prodTargets[key] = parseFloat(e.target.value) || state.prodTargets[key];
      renderDashboard(); renderWasteTheoryPage();
      scheduleSaveConfigToFirebase("Production KPI Target", false, "public");
    });
  });
  [["execTkHoursDay", "hoursDay"], ["execTkDaysMonth", "daysMonth"]].forEach(([id, key]) => {
    document.getElementById(id)?.addEventListener("change", (e) => {
      state.capacityConfig[key] = parseFloat(e.target.value) || state.capacityConfig[key];
      renderExecProdTargetPage(); renderTargetKapasitasPage(); renderDashboard();
      scheduleSaveConfigToFirebase("Global Working Hours Config", false, "public");
    });
  });

  // Customer Margin
  [["cmPricingMode", "pricingMode", false], ["cmDefaultMinMargin", "defaultMinMarginPct", true], ["cmDefaultMaxMargin", "defaultMaxMarginPct", true], ["cmNettDeduction", "nettDeductionPct", true]].forEach(([id, key, isNum]) => {
    document.getElementById(id)?.addEventListener("change", (e) => {
      state.hpp[key] = isNum ? (parseFloat(e.target.value) || 0) : e.target.value;
      renderExecCostReportPage(); renderMarketingCalcPage();
      scheduleSaveConfigToFirebase("Customer Margin Config", false, "exec");
    });
  });
  document.getElementById("cmSearch")?.addEventListener("input", renderCustomerMarginPage);
  document.getElementById("btnDlTplCm")?.addEventListener("click", () => downloadExcelTemplate("cm"));
  document.getElementById("btnUploadCm")?.addEventListener("click", () => document.getElementById("uploadCmExcel")?.click());
  document.getElementById("uploadCmExcel")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0]; if (!f) return; e.target.value = "";
    readExcelFileRows(f, (rows) => batchSaveCustomerMarginsToFirebase(rows.map((r) => ({ customer: r.Customer || r.customer, product: r.Product || r.product || "ALL", minMarginPct: r.Min_Margin_Pct ?? r.Min ?? 10, maxMarginPct: r.Max_Margin_Pct ?? r.Max ?? 20, notes: r.Notes || "" }))));
  });
  document.getElementById("btnExportCm")?.addEventListener("click", async () => {
    const wb = new ExcelJS.Workbook();
    addStyledSheet(wb, "Customer_Margin", "CUSTOMER MARGIN RANGE", `Total ${state.customerMargins.length}`, ["Customer", "Product", "Min (%)", "Max (%)", "Notes"], state.customerMargins.map((c) => [c.customer, c.product, c.minMarginPct, c.maxMarginPct, c.notes]), { decCols: [2, 3] });
    await downloadExcelJsWorkbook(wb, `SPS_Customer_Margin_${getLocalTodayStr()}.xlsx`);
  });
  document.getElementById("btnOpenAddCustomerMargin")?.addEventListener("click", () => openCustomerMarginModal(null));
  document.getElementById("closeCustomerMarginModal")?.addEventListener("click", closeCustomerMarginModal);
  document.getElementById("cancelCustomerMarginModal")?.addEventListener("click", closeCustomerMarginModal);
  document.getElementById("customerMarginForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const oldId = document.getElementById("cmEditId").value || null;
    const minM = parseFloat(document.getElementById("cmMinMarginInput").value) || 0;
    const maxM = Math.max(minM, parseFloat(document.getElementById("cmMaxMarginInput").value) || minM);
    const ok = await saveCustomerMarginToFirebase({ customer: document.getElementById("cmCustomerInput").value, product: document.getElementById("cmProductSelect").value, minMarginPct: minM, maxMarginPct: maxM, marginPct: maxM, notes: document.getElementById("cmNotesInput").value }, oldId);
    if (ok) closeCustomerMarginModal();
  });

  // All Cost Reference (HPP + Effective-Date Price Snapshot)
  document.getElementById("btnSavePriceSnapshot")?.addEventListener("click", async () => {
    const effDate = document.getElementById("hppEffectiveDate")?.value || getLocalTodayStr();
    const note = document.getElementById("hppSnapshotNote")?.value || "";
    const snap = upsertCurrentToPriceHistory(effDate, note);
    await writeAuditLog("PRICE_SNAPSHOT", "All Cost Reference", `Snapshot ${effDate}`, `C4=${fmtRp(snap.resinPrices.c4)}, mLLDPE=${fmtRp(snap.resinPrices.mlldpe)}, PLN=${fmtRp(snap.plnRate)}`, note);
    renderHppPage(); renderExecCostReportPage(); renderCostReportPage(); renderElectricityCostPage();
    await saveExecConfigToFirebase(`Snapshot Harga Mulai ${effDate}`, false);
  });
  document.getElementById("btnDlTplHpp")?.addEventListener("click", () => downloadExcelTemplate("hpp"));
  document.getElementById("btnUploadHpp")?.addEventListener("click", () => document.getElementById("uploadHppExcel")?.click());
  document.getElementById("uploadHppExcel")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0]; if (!f) return; e.target.value = "";
    readExcelFileRows(f, (rows) => {
      rows.forEach((r) => { const target = RESIN_LIST.find((x) => x.key === String(r.Key || r.key || "").trim().toLowerCase()); if (target && Number(r.Price_Rp_Kg || r.Price) >= 0) target.price = Number(r.Price_Rp_Kg || r.Price); });
      renderHppPage(); scheduleSaveConfigToFirebase("Upload Resin Prices", false, "exec");
    });
  });
  document.getElementById("btnExportHpp")?.addEventListener("click", async () => {
    const wb = new ExcelJS.Workbook();
    addStyledSheet(wb, "Resin_Prices", "RAW MATERIAL & ADDITIVE PRICES", `Tarif PLN ${fmtRp(state.hpp.plnRate)}/kWh`, ["Key", "Material", "Price (Rp/kg)"], RESIN_LIST.map((r) => [r.key, r.name, r.price]), { rpCols: [2] });
    await downloadExcelJsWorkbook(wb, `SPS_Cost_Reference_${getLocalTodayStr()}.xlsx`);
  });
  [["hppHoursMonth", "hoursMonth"], ["hppPlnRate", "plnRate"], ["hppFallbackKwhKg", "fallbackKwhKg"]].forEach(([id, key]) => {
    document.getElementById(id)?.addEventListener("change", (e) => {
      state.hpp[key] = parseFloat(e.target.value) || state.hpp[key];
      renderHppPage(); scheduleSaveConfigToFirebase(`Update ${key}`, false, "exec");
    });
  });
  document.querySelectorAll("#hppFohTabs .pill-tab").forEach((tab) => tab.addEventListener("click", () => switchFohTab(tab.dataset.fohTab)));
  [["rateOs", "os"], ["rateHl1", "hl1"], ["rateHl2", "hl2"], ["rateCustomDefault", "custom"]].forEach(([id, key]) => {
    document.getElementById(id)?.addEventListener("change", (e) => {
      state.hpp.laborRates[key] = Math.max(0, parseFloat(e.target.value) || 0);
      renderHppPage(); scheduleSaveConfigToFirebase("Labor Tier Rate", false, "exec");
    });
  });
  document.getElementById("btnAddIndirectRole")?.addEventListener("click", () => {
    const role = (document.getElementById("newIndRole")?.value || "").trim(); if (!role) return;
    state.hpp.indirectRoles.push({ id: `ind_${Date.now()}`, role, scope: document.getElementById("newIndScope")?.value || "FACTORY", tier: document.getElementById("newIndTier")?.value || "CUSTOM", customSalary: Math.max(0, parseFloat(document.getElementById("newIndSalary")?.value) || 0) });
    document.getElementById("newIndRole").value = "";
    renderHppPage(); scheduleSaveConfigToFirebase("Add Indirect Cost", false, "exec");
  });
  document.getElementById("hppIncludePackaging")?.addEventListener("change", (e) => {
    state.hpp.includePackaging = !!e.target.checked;
    renderHppPage(); scheduleSaveConfigToFirebase("Packaging Toggle", false, "exec");
  });

  // Audit Log
  ["auditSearch", "auditActionFilter"].forEach((id) => document.getElementById(id)?.addEventListener(id === "auditSearch" ? "input" : "change", renderAuditLogPage));
  document.getElementById("btnExportAuditLog")?.addEventListener("click", async () => {
    const wb = new ExcelJS.Workbook();
    addStyledSheet(wb, "Audit_Log", "AUDIT TRAIL LOG", `Total ${state.auditLogs.length} Records`, ["Waktu", "Email", "Role", "Tipe Aksi", "Modul", "Dokumen", "Detail", "Alasan"], state.auditLogs.map((l) => [l.isoTime || "", l.email, l.role, l.actionType, l.moduleName, l.targetDoc, l.details, l.reason || ""]));
    await downloadExcelJsWorkbook(wb, `SPS_Audit_Trail_${getLocalTodayStr()}.xlsx`);
  });

  // Production Dashboard
  ["dashDateFrom", "dashDateTo", "dashLineFilter"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", () => {
      if (id === "dashDateFrom" || id === "dashDateTo") userTouchedDashDateFilter = true;
      renderDashboard();
    });
  });
  document.getElementById("btnDashToday")?.addEventListener("click", () => {
    const tdy = getLocalTodayStr(); userTouchedDashDateFilter = true;
    document.getElementById("dashDateFrom").value = tdy; document.getElementById("dashDateTo").value = tdy;
    renderDashboard();
  });
  document.getElementById("btnExportDashboard")?.addEventListener("click", async () => {
    const wb = new ExcelJS.Workbook();
    appendDailyReportSheet(wb);
    await downloadExcelJsWorkbook(wb, `SPS_Production_Dashboard_${getLocalTodayStr()}.xlsx`);
  });

  // Target Kapasitas & Spec Machine
  ["tkLineFilter", "tkCategoryFilter", "tkLayerFilter", "tkSearch"].forEach((id) => document.getElementById(id)?.addEventListener(id === "tkSearch" ? "input" : "change", renderTargetKapasitasPage));
  document.getElementById("btnExportTargetKapasitas")?.addEventListener("click", async () => {
    const wb = new ExcelJS.Workbook(), d = computeTargetKapasitasData();
    addStyledSheet(wb, "Target_Kapasitas", `TARGET KAPASITAS — ${d.lineObj.name}`, d.lineObj.model, ["Line", "Cat", "Produk", "Layer", "Mikron", "Width", "Dens", "Speed", "100% Cap", "Target KPI %", "Target (kg/h)", "Shift (kg)", "Day (kg)", "Month (Ton)"], d.productRows.map((r) => [r.line, r.category, r.name, r.layerKey, r.thickness, r.effWidth, +r.density.toFixed(3), r.speed, +r.cap100.toFixed(1), r.targetPct, +r.targetHr.toFixed(1), Math.round(r.targetShift), Math.round(r.targetDay), +r.targetMonthTon.toFixed(2)]), { numCols: [4, 5, 7, 9, 11, 12], decCols: [6, 8, 10, 13] });
    await downloadExcelJsWorkbook(wb, `SPS_Target_Kapasitas_${d.lineObj.name}_${getLocalTodayStr()}.xlsx`);
  });
  document.getElementById("specLineFilter")?.addEventListener("change", renderSpecMachinePage);
  document.getElementById("btnExportSpecMachine")?.addEventListener("click", async () => {
    const wb = new ExcelJS.Workbook();
    addStyledSheet(wb, "Spec_Machine", "MACHINE SPECIFICATIONS", "Line 1 - Line 4", ["Line", "Status", "Model", "Layer", "Width", "Max Speed", "Max Cap", "kW", "Screws", "Utility"], getMachineLines().map((l) => [l.name, l.status, l.model, l.layer, l.width, l.maxSpeed, l.maxCap, l.kw, l.screws, l.utility]));
    await downloadExcelJsWorkbook(wb, `SPS_Spec_Machine_${getLocalTodayStr()}.xlsx`);
  });

  // Formulation Simulation 3L & 5L + Bon Material
  document.getElementById("simLayerToggle3L")?.addEventListener("click", () => { state.activeLayerKey = "3L"; renderFormulationSimulationPage(); scheduleSaveConfigToFirebase("Layer 3L", true, "public"); });
  document.getElementById("simLayerToggle5L")?.addEventListener("click", () => { state.activeLayerKey = "5L"; renderFormulationSimulationPage(); scheduleSaveConfigToFirebase("Layer 5L", true, "public"); });
  ["simLine", "qcTargetElong", "qcTargetTensile", "qcTargetDart", "qcTargetPuncture", "qcTargetCling"].forEach((id) => document.getElementById(id)?.addEventListener("input", updateSimTechnicalOutputs));
  document.getElementById("btnSimBonByRolls")?.addEventListener("click", () => { state.simBonMode = "rolls"; renderSimBonMaterialCard(); });
  document.getElementById("btnSimBonByKg")?.addEventListener("click", () => { state.simBonMode = "kg"; renderSimBonMaterialCard(); });
  ["simBonOrderRolls", "simBonRollsPerCarton", "simBonWastePct"].forEach((id) => document.getElementById(id)?.addEventListener("input", renderSimBonMaterialCard));
  document.getElementById("btnCopyBonWa")?.addEventListener("click", () => copyTextToClipboard(buildSimBonWaText(), "Teks WA Bon Material Simulasi disalin."));
  document.getElementById("btnExportSimulasi")?.addEventListener("click", async () => {
    const wb = new ExcelJS.Workbook(), bon = computeSimBonMaterial();
    addStyledSheet(wb, "Simulasi_Bon", `SIMULASI & BON MATERIAL — ${bon.formObj.recipe}`, `Layer ${bon.layerKey} | ${bon.orderRolls} Rolls`, ["Material", "Rasio", "Layer A (kg)", "Layer B (kg)", "Layer C (kg)", "Nett", "Wajib Bon", "Unit", "Kemasan", "Stok"], bon.allRows.map((r) => [r.name, r.ratioText, r.bonKgA ?? "-", r.bonKgB ?? "-", r.bonKgC ?? "-", +r.nettVal.toFixed(1), +r.bonVal.toFixed(1), r.unit, r.packText, +r.stockVal.toFixed(1)]));
    await downloadExcelJsWorkbook(wb, `SPS_Simulasi_Formulasi_${getLocalTodayStr()}.xlsx`);
  });

  // Formula Catalog + Category / Rename / Delete Modals (Auto-Syncs Barcode SUR- 3L & 5L)
  ["dbCategoryFilter", "dbLayerFilter", "dbSearch"].forEach((id) => document.getElementById(id)?.addEventListener(id === "dbSearch" ? "input" : "change", renderDatabaseQc));
  document.getElementById("btnManageCategories")?.addEventListener("click", openCategoryModal);
  document.getElementById("closeCategoryModal")?.addEventListener("click", closeCategoryModal);
  document.getElementById("cancelCategoryModal")?.addEventListener("click", closeCategoryModal);
  document.getElementById("btnAddCategory")?.addEventListener("click", () => {
    const code = (document.getElementById("newCatCode")?.value || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    const label = (document.getElementById("newCatLabel")?.value || "").trim() || code;
    if (!code) return;
    if (!state.productCategories.some((c) => c.code === code)) state.productCategories.push({ code, label, isDefault: false });
    document.getElementById("newCatCode").value = ""; document.getElementById("newCatLabel").value = "";
    renderCategoryList(); refreshAllCalculatedViews(); scheduleSaveConfigToFirebase(`Add Category ${code}`, false, "public");
  });
  document.getElementById("closeRenameCatalogModal")?.addEventListener("click", closeRenameCatalogModal);
  document.getElementById("cancelRenameCatalogModal")?.addEventListener("click", closeRenameCatalogModal);
  document.getElementById("renameCatalogForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (pendingRenameCatalogId && await renameCatalogEntryInFirebase(pendingRenameCatalogId, document.getElementById("renameCatalogInput").value, document.getElementById("renameCatalogCategory").value)) closeRenameCatalogModal();
  });
  document.getElementById("closeDeleteCatalogModal")?.addEventListener("click", closeDeleteCatalogModal);
  document.getElementById("cancelDeleteCatalogModal")?.addEventListener("click", closeDeleteCatalogModal);
  document.getElementById("confirmDeleteCatalogBtn")?.addEventListener("click", async () => {
    if (pendingDeleteCatalogId && await deleteCatalogEntryFromFirebase(pendingDeleteCatalogId)) closeDeleteCatalogModal();
  });
  document.getElementById("btnDlTplCatalog")?.addEventListener("click", () => downloadExcelTemplate("catalog"));
  document.getElementById("btnUploadCatalog")?.addEventListener("click", () => document.getElementById("uploadCatalogExcel")?.click());
  document.getElementById("uploadCatalogExcel")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0]; if (!f) return; e.target.value = "";
    readExcelFileRows(f, (rows) => {
      const entries = rows.filter((r) => r.Name || r.name).map((r) => {
        const lk = String(r.Layer || "3L").includes("5") ? "5L" : "3L", nm = String(r.Name || r.name).trim();
        const cat = String(r.Category || inferCategoryFromName(nm)).toUpperCase();
        const toF = (v) => { const n = Number(v) || 0; return n > 1 ? n / 100 : n; };
        return { id: `${lk}|${nm}`, name: nm, category: cat, layerKey: lk, layerLabel: lk === "5L" ? "5 Layer (CABAC)" : "3 Layer (ABC)", source: "Excel Upload", shares: lk === "5L" ? [0.223, 0.554, 0.223] : [0.25, 0.50, 0.25], thickness: Number(r.Thickness_um) || 12, lineSpeed: Math.min(150, Number(r.LineSpeed) || 150), matrix: { c4: [toF(r.C4_A), toF(r.C4_B), toF(r.C4_C)], mlldpe: [toF(r.mLLDPE_A), toF(r.mLLDPE_B), toF(r.mLLDPE_C)], cling: [toF(r.Cling_A), toF(r.Cling_B), toF(r.Cling_C)], filler: [toF(r.Filler_A), toF(r.Filler_B), toF(r.Filler_C)] }, updatedAt: Date.now() };
      });
      batchSaveCatalogToFirebase(entries);
    });
  });
  document.getElementById("btnExportCatalog")?.addEventListener("click", async () => {
    const wb = new ExcelJS.Workbook(), rows = getAllCatalogCalculations();
    addStyledSheet(wb, "Formula_Catalog", "FORMULA CATALOG (3L & 5L)", `Total ${rows.length} Formulas`, ["Cat", "Nama", "Layer", "C4 %", "mLLDPE %", "Cling %", "Filler %", "Dens", "Stretch", "Elong", "Tensile", "Dart", "Puncture", "Cling N"], rows.map((d) => [d.category, d.name, d.layerLabel, d.calc.wMap.c4, d.calc.wMap.mlldpe, d.calc.wMap.cling, d.calc.wMap.filler, +d.calc.density.toFixed(3), d.calc.qc.optStretch, d.calc.qc.elongation, d.calc.qc.tensile, d.calc.qc.dart, d.calc.qc.puncture, d.calc.qc.peelCling]), { pctCols: [3, 4, 5, 6], decCols: [7, 11, 12, 13] });
    await downloadExcelJsWorkbook(wb, `SPS_Formula_Catalog_${getLocalTodayStr()}.xlsx`);
  });

  // Daily Report & Operator Modal + Review Modal
  document.getElementById("drSearch")?.addEventListener("input", renderDailyReport);
  document.getElementById("drShiftFilter")?.addEventListener("change", renderDailyReport);
  document.querySelectorAll("#drColumnTabs .pill-tab").forEach((tab) => tab.addEventListener("click", () => {
    state.drColumnGroup = tab.dataset.group;
    document.querySelectorAll("#drColumnTabs .pill-tab").forEach((tEl) => tEl.classList.toggle("active", tEl === tab));
    renderDailyReport();
  }));
  document.getElementById("btnCopyOperatorLink")?.addEventListener("click", () => {
    const u = new URL(window.location.href); u.searchParams.set("mode", "operator");
    copyTextToClipboard(u.toString(), "Link langsung Form Operator (?mode=operator) disalin.");
  });
  document.getElementById("btnDlTplDr")?.addEventListener("click", () => downloadExcelTemplate("dr"));
  document.getElementById("btnUploadDr")?.addEventListener("click", () => document.getElementById("uploadDrExcel")?.click());
  document.getElementById("uploadDrExcel")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0]; if (!f) return; e.target.value = "";
    readExcelFileRows(f, (rows) => batchSaveDailyReportsToFirebase(rows.map((r) => ({ date: parseExcelDateValue(r.Date), line: r.Line || "Line 1", shift: r.Shift || 1, timeStart: r.TimeStart || "07:00", timeEnd: r.TimeEnd || "15:00", spk: r.SPK, product: r.Product || PRODUCT_CATALOG[0], thickness: r.Thickness || 12, width: r.Width || 500, length: r.Length || 300, gross: r.Gross || 2.00, core: r.Core || 0.35, qty: r.Qty || 0, waste: r.Waste_kg || 0, wasteSupport: r.WasteSupport_pcs || 0, runtime: r.Runtime || 480, procLt: r.ProcLT || 0, coLt: r.CoLT || 0, maintDt: r.MaintDT || 0, otherDt: r.OtherDT || 0, kwhStart: r.KwhStart, kwhEnd: r.KwhEnd, coord: r.Coord || "-", op: r.Operators || "-", helper: r.Helpers || "-", problem: r.Problem || "Normal operation" }))));
  });
  document.getElementById("btnExportDr")?.addEventListener("click", async () => { const wb = new ExcelJS.Workbook(); appendDailyReportSheet(wb); await downloadExcelJsWorkbook(wb, `SPS_Daily_Report_${getLocalTodayStr()}.xlsx`); });
  document.getElementById("btnOpenAddReport")?.addEventListener("click", () => openDailyReportModal(null));
  document.getElementById("closeReportModal")?.addEventListener("click", () => document.getElementById("reportModal")?.classList.remove("open"));
  document.getElementById("cancelReportModal")?.addEventListener("click", () => document.getElementById("reportModal")?.classList.remove("open"));
  document.getElementById("mrShift")?.addEventListener("change", (e) => {
    const [s, en] = defaultShiftTimes(e.target.value);
    document.getElementById("mrTimeStart").value = s; document.getElementById("mrTimeEnd").value = en;
    populateOperatorJobOrderDropdown(); validateOperatorTimeBalance();
  });
  ["mrDate", "mrLine"].forEach((id) => document.getElementById(id)?.addEventListener("change", () => { populateOperatorJobOrderDropdown(); refreshOperatorPrevKwh(); }));
  document.getElementById("mrJobOrder")?.addEventListener("change", (e) => applyJobOrderSpecsToOperatorModal(e.target.value));
  document.getElementById("mrCoord")?.addEventListener("input", syncDirectOpsAutoCount);
  document.getElementById("btnAddMrOperator")?.addEventListener("click", () => addCrewInputRow("mrOperatorList", "wajib diisi!"));
  document.getElementById("btnAddMrHelper")?.addEventListener("click", () => addCrewInputRow("mrHelperList", "wajib diisi!"));
  ["mrTimeStart", "mrTimeEnd", "mrRuntime", "mrProcLt", "mrCoLt", "mrMaintDt", "mrOtherDt"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", validateOperatorTimeBalance);
    document.getElementById(id)?.addEventListener("change", validateOperatorTimeBalance);
  });
  document.getElementById("btnMrAutoFillRuntime")?.addEventListener("click", autoFillOperatorRuntime);
  document.getElementById("mrKwhEnd")?.addEventListener("input", syncOperatorKwhCalc);

  document.getElementById("addReportForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const spk = (document.getElementById("mrSpk")?.value || document.getElementById("mrJobOrder")?.value || "").trim();
    if (!spk) { showToast("warning", "SPK Wajib Dipilih", "Pilih SPK aktif PPIC terlebih dahulu."); return; }
    const ops = collectCrewListValues("mrOperatorList"), hlps = collectCrewListValues("mrHelperList");
    if (!ops.length || !hlps.length) { showToast("warning", "Data Kru Belum Lengkap", "Isi minimal 1 nama Operator dan 1 nama Helper."); return; }
    const tb = validateOperatorTimeBalance();
    if (!tb.valid) { showToast("warning", "Durasi Menit Belum Klop", `Runtime + Lost Time (${tb.usedMin} mnt) harus sama persis dengan durasi kerja (${tb.scheduledMin} mnt). Klik Auto-Klop Runtime bila perlu.`); return; }

    const kStart = parseFloat(document.getElementById("mrKwhStart")?.value) || 0;
    const kEnd = parseFloat(document.getElementById("mrKwhEnd")?.value);
    if (!Number.isFinite(kEnd) || kEnd < kStart) { showToast("warning", "Cek Meteran kWh", `kWh Akhir harus angka ≥ kWh sebelumnya (${fmtNum(kStart, 1)}).`); return; }

    const payload = normalizeDailyReport({
      date: document.getElementById("mrDate").value,
      line: document.getElementById("mrLine").value,
      shift: parseInt(document.getElementById("mrShift").value, 10) || 1,
      timeStart: document.getElementById("mrTimeStart").value,
      timeEnd: document.getElementById("mrTimeEnd").value,
      spk, product: document.getElementById("mrProduct").value,
      dueDate: document.getElementById("mrDueDate").value,
      thickness: parseFloat(document.getElementById("mrThickness").value) || 12,
      width: parseFloat(document.getElementById("mrWidth").value) || 500,
      length: parseFloat(document.getElementById("mrLength").value) || 300,
      gross: parseFloat(document.getElementById("mrGross").value) || 2.00,
      core: parseFloat(document.getElementById("mrCore").value) || 0.35,
      coord: document.getElementById("mrCoord").value.trim(),
      operators: ops, helpers: hlps,
      qty: parseInt(document.getElementById("mrQty").value, 10) || 0,
      waste: parseFloat(document.getElementById("mrWaste").value) || 0,
      wasteSupport: parseInt(document.getElementById("mrWasteSupport").value, 10) || 0,
      runtime: tb.runtime, procLt: tb.procLt, coLt: tb.coLt, maintDt: tb.maintDt, otherDt: tb.otherDt,
      kwhStart: kStart, kwhEnd: kEnd, kwhReal: +(kEnd - kStart).toFixed(2),
      problem: (document.getElementById("mrProblem").value || "").trim() || "Normal operation"
    });

    const editId = document.getElementById("mrEditId").value || null;
    const editIdxStr = document.getElementById("mrEditIdx").value;
    openReportReviewModal({ payload, isEdit: editIdxStr !== "", editId, editIdx: editIdxStr !== "" ? parseInt(editIdxStr, 10) : -1 });
  });

  document.getElementById("closeReportReviewModal")?.addEventListener("click", closeReportReviewModal);
  document.getElementById("btnReviewBackEdit")?.addEventListener("click", closeReportReviewModal);
  document.getElementById("btnReviewSaveOnly")?.addEventListener("click", () => confirmFinalDailyReportSubmit(false));
  document.getElementById("btnReviewConfirmSubmitWa")?.addEventListener("click", () => confirmFinalDailyReportSubmit(true));
  document.getElementById("closeDeleteReportModal")?.addEventListener("click", closeDeleteReportModal);
  document.getElementById("cancelDeleteReportModal")?.addEventListener("click", closeDeleteReportModal);
  document.getElementById("confirmDeleteReportBtn")?.addEventListener("click", async () => {
    if (pendingDeleteReport && await deleteDailyReportFromFirebase(pendingDeleteReport.docId, pendingDeleteReport.idx, pendingDeleteReport.label)) closeDeleteReportModal();
  });

  // OPERATOR MIXER GUIDE MODAL
  document.getElementById("btnOpenUnifiedBonFormula")?.addEventListener("click", () => openUnifiedBonFormulaModal({ source: "SPK" }));
  document.getElementById("closeUbfModal")?.addEventListener("click", closeUnifiedBonFormulaModal);
  document.getElementById("closeUbfModalBtn")?.addEventListener("click", closeUnifiedBonFormulaModal);
  document.getElementById("btnUbfModeShift")?.addEventListener("click", () => setUbfMode("shift"));
  document.getElementById("btnUbfModeSpk")?.addEventListener("click", () => setUbfMode("spk"));
  document.getElementById("btnUbfModeKg")?.addEventListener("click", () => setUbfMode("kg"));
  ["ubfActiveRolls", "ubfBatchKg", "ubfMicron", "ubfWidth", "ubfLength", "ubfWastePct"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", renderUnifiedBonFormulaModal);
    document.getElementById(id)?.addEventListener("change", renderUnifiedBonFormulaModal);
  });
  document.getElementById("btnUbfCopyWaShift")?.addEventListener("click", () => copyTextToClipboard(buildUnifiedBonWaText(), "Panduan Formula Mixer 1 Shift disalin untuk WhatsApp."));

  // PPIC — KEBUTUHAN RM & BP PER PRODUK + MODAL AUTO-BON (PER SAK 25 KG -> AUTO BBK)
  ["rmNeedSearch", "rmNeedLineFilter", "rmNeedStatusFilter"].forEach((id) => {
    document.getElementById(id)?.addEventListener(id.includes("Search") ? "input" : "change", () => renderPpicMaterialNeedPage("rm"));
  });
  ["auxNeedSearch", "auxNeedLineFilter", "auxNeedStatusFilter"].forEach((id) => {
    document.getElementById(id)?.addEventListener(id.includes("Search") ? "input" : "change", () => renderPpicMaterialNeedPage("aux"));
  });
  document.getElementById("btnExportRmNeed")?.addEventListener("click", () => exportPpicNeedExcel("rm"));
  document.getElementById("btnExportAuxNeed")?.addEventListener("click", () => exportPpicNeedExcel("aux"));
  document.getElementById("closePabModal")?.addEventListener("click", closePpicAutoBonModal);
  document.getElementById("cancelPabModal")?.addEventListener("click", closePpicAutoBonModal);
  document.getElementById("pabShiftCount")?.addEventListener("change", (e) => {
    if (!activePpicBonPlan) return;
    const { warehouse, joRaw } = activePpicBonPlan, val = e.target.value;
    const plan = computeSpkMaterialPlan(joRaw, val, parseFloat(document.getElementById("pabWastePct")?.value) || 0);
    const rolls = warehouse === "rm"
      ? (plan.recBonRollsRm > 0 ? plan.recBonRollsRm : plan.cap100ShiftRolls * (parseInt(val, 10) || 4))
      : (plan.recBonRollsBp > 0 ? plan.recBonRollsBp : plan.cap100ShiftRolls * (parseInt(val, 10) || 4));
    document.getElementById("pabRollsQty").value = String(Math.max(1, rolls));
    document.getElementById("pabNotes").value = `Keperluan Produksi ${plan.jo.spk} (${plan.jo.line} • ${val === "FULL" ? "Full Sisa SPK" : `Paket ${val} Shift`} / ${fmtNum(rolls)} Roll)`;
    renderPpicAutoBonModalTable();
  });
  ["pabRollsQty", "pabWastePct"].forEach((id) => document.getElementById(id)?.addEventListener("input", renderPpicAutoBonModalTable));
  document.getElementById("btnPabCopyWa")?.addEventListener("click", () => copyTextToClipboard(buildPpicAutoBonWaText(), "Info Bon Material PPIC/Gudang disalin untuk WhatsApp."));
  document.getElementById("ppicAutoBonForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!activePpicBonPlan) return;
    const { warehouse, plan, rows } = activePpicBonPlan;
    const validRows = (rows || []).filter((r) => Number(r.actualQty) > 0);
    if (!validRows.length) { showToast("warning", "Qty Kosong", "Masukkan minimal 1 item material dengan jumlah > 0."); return; }
    const btn = document.getElementById("btnPabConfirmSubmit"); if (btn) btn.disabled = true;
    const dateStr = document.getElementById("pabDate").value || getLocalTodayStr();
    const notes = document.getElementById("pabNotes").value.trim() || `Keperluan Produksi ${plan.jo.spk}`;
    const tag = warehouse === "rm" ? "RM" : "BP";
    const baseNo = `BBK-${tag}-${dateStr.replace(/-/g, "").slice(4)}-${String((state.whTransactions.length % 99) + 1).padStart(2, "0")}`;
    const txList = validRows.map((r, i) => ({
      id: `${warehouse}_BBK_${baseNo}-${i + 1}`, warehouse, direction: "BBK", date: dateStr,
      docNo: `${baseNo}-${i + 1}`, code: r.code, name: r.name, spk: plan.jo.spk,
      line: plan.jo.line || "Line 1", qty: Number(r.actualQty), unit: r.unit, price: Number(r.price) || 0,
      notes: r.isSackMode ? `[${r.sacks} Sak × 25 kg] ${notes}` : notes
    }));
    const ok = await batchSaveWhTxToFirebase(txList, warehouse, "BBK", `Auto-Bon ${tag} (${plan.jo.spk})`);
    if (ok) { await autoSyncWasteTheoryFromActuals([plan.jo.spk], true); closePpicAutoBonModal(); }
    if (btn) btn.disabled = false;
  });

  // JO Marketing & Marketing Calculator
  document.getElementById("btnMjoViewActive")?.addEventListener("click", () => { state.mjoViewMode = "ACTIVE"; renderMktJoPage(); });
  document.getElementById("btnMjoViewCanceled")?.addEventListener("click", () => { state.mjoViewMode = "CANCELED"; renderMktJoPage(); });
  document.getElementById("mjoSearch")?.addEventListener("input", renderMktJoPage);
  document.getElementById("mjoStatusFilter")?.addEventListener("change", renderMktJoPage);
  document.getElementById("btnDlTplMjo")?.addEventListener("click", () => downloadExcelTemplate("mjo"));
  document.getElementById("btnUploadMjo")?.addEventListener("click", () => document.getElementById("uploadMjoExcel")?.click());
  document.getElementById("uploadMjoExcel")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0]; if (!f) return; e.target.value = "";
    readExcelFileRows(f, async (rows) => { for (const r of rows) { if (r.SPK) await saveMktJoAndAutoQueuePpic({ spk: r.SPK, poDate: parseExcelDateValue(r.PO_Date), dueDate: r.Due_Date ? parseExcelDateValue(r.Due_Date) : "", customer: r.Customer || "-", category: r.Category || "HG", product: r.Product || PRODUCT_CATALOG[0], layer: r.Layer || "3L", specMode: r.SpecMode || "length", micron: r.Micron || 12, width: r.Width || 500, length: r.Length || 300, grossRoll: r.GrossRoll || 2.00, coreRoll: r.CoreRoll || 0.35, qtyRolls: r.QtyRolls || 0, readyFgRolls: r.AllocFG || 0, notes: r.Notes || "" }); } });
  });
  document.getElementById("btnExportMjo")?.addEventListener("click", async () => {
    const wb = new ExcelJS.Workbook();
    addStyledSheet(wb, "JO_Marketing", "JO MARKETING / PURCHASE ORDERS", `Total ${state.mktJobOrders.length} PO`, ["Tgl PO", "SPK", "Customer", "Produk", "Mikron", "Width", "Length", "Order (R)", "Alokasi FG", "Need Prod", "Due Date", "Status"], state.mktJobOrders.map((m) => [m.poDate, m.spk, m.customer, m.product, m.micron, m.width, m.length, m.qtyRolls, m.readyFgRolls, m.needProdRolls, m.dueDate, m.status]), { numCols: [4, 5, 6, 7, 8, 9] });
    await downloadExcelJsWorkbook(wb, `SPS_JO_Marketing_${getLocalTodayStr()}.xlsx`);
  });
  document.getElementById("btnOpenAddMktJo")?.addEventListener("click", () => openMktJoModal(null));
  document.getElementById("closeMktJoModal")?.addEventListener("click", closeMktJoModal);
  document.getElementById("cancelMktJoModal")?.addEventListener("click", closeMktJoModal);
  ["mjoSpecMode", "mjoProduct", "mjoLayer", "mjoMicron", "mjoWidth", "mjoLength", "mjoGrossRoll", "mjoCoreRoll"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", () => { updateMktJoSpecModeUI(); updateMktJoFgCheckPreview(false); });
    document.getElementById(id)?.addEventListener("input", updateMktJoSpecModeUI);
  });
  ["mjoQtyRolls", "mjoAllocFgRolls"].forEach((id) => document.getElementById(id)?.addEventListener("input", () => updateMktJoFgCheckPreview(false)));
  document.getElementById("btnMjoAllocMaxFg")?.addEventListener("click", () => updateMktJoFgCheckPreview(true));
  document.getElementById("btnMjoAllocZeroFg")?.addEventListener("click", () => { document.getElementById("mjoAllocFgRolls").value = "0"; updateMktJoFgCheckPreview(false); });
  document.getElementById("mktJoForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const ok = await saveMktJoAndAutoQueuePpic({
      spk: document.getElementById("mjoSpk").value.trim(), poDate: document.getElementById("mjoPoDate").value,
      dueDate: document.getElementById("mjoDueDate").value, customer: document.getElementById("mjoCustomer").value.trim(),
      category: document.getElementById("mjoCategory").value, product: document.getElementById("mjoProduct").value,
      layer: document.getElementById("mjoLayer").value, specMode: document.getElementById("mjoSpecMode").value,
      micron: parseFloat(document.getElementById("mjoMicron").value) || 12, width: parseFloat(document.getElementById("mjoWidth").value) || 500,
      length: parseFloat(document.getElementById("mjoLength").value) || 300, grossRoll: parseFloat(document.getElementById("mjoGrossRoll").value) || 2.00,
      coreRoll: parseFloat(document.getElementById("mjoCoreRoll").value) || 0.35, qtyRolls: parseInt(document.getElementById("mjoQtyRolls").value, 10) || 0,
      readyFgRolls: parseInt(document.getElementById("mjoAllocFgRolls").value, 10) || 0, notes: document.getElementById("mjoNotes").value.trim()
    }, document.getElementById("mjoEditId").value || null);
    if (ok) closeMktJoModal();
  });

  ["mktLayer", "mktCategory"].forEach((id) => document.getElementById(id)?.addEventListener("change", () => { syncProductSelectOptions(); renderMarketingCalcPage(); }));
  ["mktCustomer", "mktLine", "mktRecipe", "mktBatchKg", "mktThickness", "mktRollWidth", "mktRollCalcMode", "mktRollLength", "mktGrossRoll", "mktCoreWeight", "mktVatRate"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", renderMarketingCalcPage);
    document.getElementById(id)?.addEventListener("change", renderMarketingCalcPage);
  });
  document.getElementById("btnExportMktCalc")?.addEventListener("click", async () => {
    const wb = new ExcelJS.Workbook(), c = computeMarketingCalc();
    addStyledSheet(wb, "Quotation_Calc", `MARKETING QUOTATION — ${c.recipe}`, `Customer: ${c.customer} | Volume: ${c.batchKg} kg`, ["Item", "/ kg", "/ Roll", "/ Batch"], [["Floor (Excl. PPN)", c.sellMinExclKg, c.sellMinExclKg * c.netRoll, c.sellMinExclKg * c.batchKg], ["Recommended (Excl. PPN)", c.sellMaxExclKg, c.sellMaxExclKg * c.netRoll, c.sellMaxExclKg * c.batchKg], ["Floor (Incl. PPN)", c.sellMinInclKg, c.sellMinInclKg * c.netRoll, c.sellMinInclKg * c.batchKg], ["Recommended (Incl. PPN)", c.sellMaxInclKg, c.sellMaxInclKg * c.netRoll, c.sellMaxInclKg * c.batchKg]], { rpCols: [1, 2, 3] });
    await downloadExcelJsWorkbook(wb, `SPS_Marketing_Quotation_${getLocalTodayStr()}.xlsx`);
  });

  // PPIC Planning & Calendar
  document.getElementById("btnPpicRecapActive")?.addEventListener("click", () => { state.ppicRecapMode = "ACTIVE"; renderPpicPlanningPage(); });
  document.getElementById("btnPpicRecapCanceled")?.addEventListener("click", () => { state.ppicRecapMode = "CANCELED"; renderPpicPlanningPage(); });
  ["ppicRecapSearch", "ppicRecapFilter", "ppicLineFilter", "ppicSchedRangeFilter", "ppicDateFrom", "ppicDateTo", "ppicPlanStatusFilter"].forEach((id) => document.getElementById(id)?.addEventListener(id.includes("Search") ? "input" : "change", renderPpicPlanningPage));
  document.getElementById("btnPpicViewTable")?.addEventListener("click", () => { state.ppicSchedView = "table"; renderPpicPlanningPage(); });
  document.getElementById("btnPpicViewCal")?.addEventListener("click", () => { state.ppicSchedView = "calendar"; renderPpicPlanningPage(); });
  document.getElementById("btnPpicCalPrev")?.addEventListener("click", () => { state.ppicCalMonth -= 1; if (state.ppicCalMonth < 0) { state.ppicCalMonth = 11; state.ppicCalYear -= 1; } renderPpicPlanningPage(); });
  document.getElementById("btnPpicCalNext")?.addEventListener("click", () => { state.ppicCalMonth += 1; if (state.ppicCalMonth > 11) { state.ppicCalMonth = 0; state.ppicCalYear += 1; } renderPpicPlanningPage(); });
  document.getElementById("btnPpicCalToday")?.addEventListener("click", () => { const n = new Date(); state.ppicCalYear = n.getFullYear(); state.ppicCalMonth = n.getMonth(); renderPpicPlanningPage(); });
  document.getElementById("btnDlTxtPpicPlan")?.addEventListener("click", () => triggerDownloadTextFile(["SPK|Customer|Product|Line|Micron|Width|Length|QtyRolls|ScheduleDate|ScheduleShift|FinishDate|FinishShift|DueDate|Notes", `4100085971|PT. Sun Paper Source (SUN LOKAL)|${PRODUCT_CATALOG[0]}|Line 1|12|500|300|1500|${getLocalTodayStr()}|1|${addDaysToDateStr(getLocalTodayStr(), 1)}|1|${addDaysToDateStr(getLocalTodayStr(), 5)}|Planned`].join("\n"), "Template_PPIC_Planning.txt"));
  document.getElementById("btnUploadPpicPlanTxt")?.addEventListener("click", () => document.getElementById("uploadPpicPlanTxt")?.click());
  document.getElementById("uploadPpicPlanTxt")?.addEventListener("change", (e) => { const f = e.target.files?.[0]; if (!f) return; e.target.value = ""; readTxtPpicPlanningFile(f, (list) => batchSaveJobOrdersToFirebase(list, "TXT")); });
  document.getElementById("btnDlTplPpicPlan")?.addEventListener("click", () => downloadExcelTemplate("ppic_plan"));
  document.getElementById("btnUploadPpicPlan")?.addEventListener("click", () => document.getElementById("uploadPpicPlanExcel")?.click());
  document.getElementById("uploadPpicPlanExcel")?.addEventListener("change", (e) => { const f = e.target.files?.[0]; if (!f) return; e.target.value = ""; readExcelFileRows(f, (rows) => batchSaveJobOrdersToFirebase(rows.map((r) => ({ spk: r.SPK, customer: r.Customer, product: r.Product, line: r.Line || "Line 1", micron: r.Micron || 12, width: r.Width || 500, length: r.Length || 300, qtyRolls: r.QtyRolls || 0, scheduleDate: r.ScheduleDate ? parseExcelDateValue(r.ScheduleDate) : "", scheduleShift: r.ScheduleShift || 1, dueDate: r.DueDate ? parseExcelDateValue(r.DueDate) : "", isScheduled: !!r.ScheduleDate, notes: r.Notes || "" })))); });
  document.getElementById("btnExportPpicPlan")?.addEventListener("click", async () => {
    const wb = new ExcelJS.Workbook();
    addStyledSheet(wb, "PPIC_Planning", "PPIC PRODUCTION PLANNING", `Total ${state.ppicJobOrders.length} JO`, ["SPK", "Line", "Start", "Shift", "Finish", "Customer", "Produk", "Target (R)", "Due Date", "Status"], state.ppicJobOrders.map((j) => [j.spk, j.line, j.scheduleDate, j.scheduleShift, j.finishDate, j.customer, j.product, j.qtyRolls, j.dueDate, computeJobOrderStatus(j).status]), { numCols: [3, 7] });
    await downloadExcelJsWorkbook(wb, `SPS_PPIC_Planning_${getLocalTodayStr()}.xlsx`);
  });
  document.getElementById("btnOpenAddJobOrder")?.addEventListener("click", () => openJobOrderModal(null));
  document.getElementById("closeJobOrderModal")?.addEventListener("click", closeJobOrderModal);
  document.getElementById("cancelJobOrderModal")?.addEventListener("click", closeJobOrderModal);
  ["joProduct", "joLine", "joMicron", "joWidth", "joLength", "joQtyRolls", "joGrossRoll", "joCoreRoll", "joScheduleDate", "joScheduleShift", "joPlannedShifts"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", () => updateJobOrderDurationPreview(id === "joLine" || id === "joQtyRolls"));
    document.getElementById(id)?.addEventListener("input", () => updateJobOrderDurationPreview(false));
  });
  document.getElementById("jobOrderForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const editId = document.getElementById("joEditId").value || "";
    const existing = editId ? state.ppicJobOrders.find((j) => j.id === editId) : null;
    const spk = document.getElementById("joSpk").value.trim();
    const startDate = document.getElementById("joScheduleDate").value, startShift = parseInt(document.getElementById("joScheduleShift").value, 10) || 1;
    const plannedShifts = Math.max(1, parseInt(document.getElementById("joPlannedShifts").value, 10) || 1);
    const fin = computeFinishDateShift(startDate, startShift, plannedShifts);
    const ok = await saveJobOrderToFirebase({
      ...(existing || {}), id: spk, spk,
      customer: document.getElementById("joCustomer").value.trim(),
      product: document.getElementById("joProduct").value,
      line: document.getElementById("joLine").value,
      micron: parseFloat(document.getElementById("joMicron").value) || 12,
      width: parseFloat(document.getElementById("joWidth").value) || 500,
      length: parseFloat(document.getElementById("joLength").value) || 300,
      qtyRolls: parseInt(document.getElementById("joQtyRolls").value, 10) || 0,
      grossRoll: parseFloat(document.getElementById("joGrossRoll").value) || 2.00,
      coreRoll: parseFloat(document.getElementById("joCoreRoll").value) || 0.35,
      dueDate: document.getElementById("joDueDate").value,
      minShifts: parseInt(document.getElementById("joMinShiftsHidden").value, 10) || 1,
      plannedShifts, scheduleDate: startDate, scheduleShift: startShift,
      finishDate: fin.finishDate, finishShift: fin.finishShift,
      priorityOrder: parseInt(document.getElementById("joPriorityOrder").value, 10) || 1,
      isScheduled: true, isCanceled: false, rescheduleRequestedAt: null,
      source: document.getElementById("joSource").value || "MANUAL",
      notes: document.getElementById("joNotes").value.trim(), updatedAt: Date.now()
    });
    if (ok) closeJobOrderModal();
  });

  // Waste Theory
  ["wtPeriodMode", "wtDateFrom", "wtDateTo", "wtLineFilter", "wtProductFilter", "wtSearch"].forEach((id) => document.getElementById(id)?.addEventListener(id === "wtSearch" ? "input" : "change", () => {
    if (id === "wtDateFrom" || id === "wtDateTo") userTouchedWtDateFilter = true;
    renderWasteTheoryPage();
  }));
  document.getElementById("btnWtAutoSyncAll")?.addEventListener("click", () => autoSyncWasteTheoryFromActuals(null, false));
  document.getElementById("btnDlTxtWt")?.addEventListener("click", () => triggerDownloadTextFile(["Date|SPK|Line|Product|WIP_Awal|BBK_RM|BBK_Cling|FG_ACC|WIP_Akhir|Notes", `${getLocalTodayStr()}|4100085971|Line 1|${PRODUCT_CATALOG[0]}|0|1000|25|950|48|WIP Shift 1`].join("\n"), "Template_Waste_Theory.txt"));
  document.getElementById("btnUploadWtTxt")?.addEventListener("click", () => document.getElementById("uploadWtTxt")?.click());
  document.getElementById("uploadWtTxt")?.addEventListener("change", (e) => { const f = e.target.files?.[0]; if (!f) return; e.target.value = ""; readTxtWasteTheoryFile(f, (list) => batchSaveWasteTheoryToFirebase(list, "TXT")); });
  document.getElementById("btnDlTplWt")?.addEventListener("click", () => downloadExcelTemplate("wt"));
  document.getElementById("btnUploadWt")?.addEventListener("click", () => document.getElementById("uploadWtExcel")?.click());
  document.getElementById("uploadWtExcel")?.addEventListener("change", (e) => { const f = e.target.files?.[0]; if (!f) return; e.target.value = ""; readExcelFileRows(f, (rows) => batchSaveWasteTheoryToFirebase(rows.map((r) => ({ id: `WT-${r.SPK}`, date: parseExcelDateValue(r.Date), spk: r.SPK, line: r.Line || "Line 1", product: r.Product || PRODUCT_CATALOG[0], wipStartKg: r.WIP_Awal_kg || 0, bonRmKg: r.BBK_RM_kg || 0, bonAuxKg: r.BBK_Cling_kg || 0, outputKg: r.FG_ACC_kg || 0, wipEndKg: r.WIP_Akhir_kg || 0, notes: r.Notes || "" })))); });
  document.getElementById("btnExportWt")?.addEventListener("click", async () => {
    const wb = new ExcelJS.Workbook(), s = getWasteTheoryStats(null), wrS = getWasteRealStats(null);
    addStyledSheet(wb, "Waste_Theory", "WASTE THEORY vs WASTE REAL", `Total ${s.logs.length} SPK`, ["Tanggal", "SPK", "Line", "Produk", "WIP Awal", "BBK RM", "BBK Cling", "FG ACC", "WIP Akhir", "Waste Theory (kg)", "Waste Theory %", "Waste Real (kg)", "Waste Real %"], s.logs.map((w) => { const wr = wrS.bySpk[w.spk.toUpperCase()] || { wasteKg: 0, wastePct: 0 }; return [w.date, w.spk, w.line, w.product, w.wipStartKg, w.bonRmKg, w.bonAuxKg, w.outputKg, w.wipEndKg, +w.wasteKg.toFixed(1), w.wastePct, +wr.wasteKg.toFixed(1), wr.wastePct]; }), { decCols: [4, 5, 6, 7, 8, 9, 11], pctCols: [10, 12] });
    await downloadExcelJsWorkbook(wb, `SPS_Waste_Theory_vs_Real_${getLocalTodayStr()}.xlsx`);
  });
  document.getElementById("btnOpenAddWt")?.addEventListener("click", () => openWasteTheoryModal(null));
  document.getElementById("closeWasteTheoryModal")?.addEventListener("click", closeWasteTheoryModal);
  document.getElementById("cancelWasteTheoryModal")?.addEventListener("click", closeWasteTheoryModal);
  document.getElementById("wtSpkSelect")?.addEventListener("change", (e) => {
    const spk = e.target.value; if (!spk) return;
    const acc = getActualFgAccForSpk(spk), bbk = getBbkTotalsForSpk(spk);
    document.getElementById("wtDate").value = acc.lastDate; document.getElementById("wtSpk").value = spk;
    document.getElementById("wtLine").value = acc.line; document.getElementById("wtProduct").value = acc.product;
    document.getElementById("wtBonRmKg").value = bbk.bonRmKg; document.getElementById("wtBonAuxKg").value = bbk.bonAuxKg;
    document.getElementById("wtOutputKg").value = acc.accNettKg;
    updateWtModalPreview();
  });
  ["wtWipStartKg", "wtBonRmKg", "wtBonAuxKg", "wtOutputKg", "wtWipEndKg"].forEach((id) => document.getElementById(id)?.addEventListener("input", updateWtModalPreview));
  document.getElementById("wasteTheoryForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const ok = await saveWasteTheoryToFirebase({
      id: document.getElementById("wtEditId").value || `WT-${document.getElementById("wtSpk").value.trim()}`,
      date: document.getElementById("wtDate").value, spk: document.getElementById("wtSpk").value.trim(),
      line: document.getElementById("wtLine").value, product: document.getElementById("wtProduct").value,
      wipStartKg: parseFloat(document.getElementById("wtWipStartKg").value) || 0,
      bonRmKg: parseFloat(document.getElementById("wtBonRmKg").value) || 0,
      bonAuxKg: parseFloat(document.getElementById("wtBonAuxKg").value) || 0,
      outputKg: parseFloat(document.getElementById("wtOutputKg").value) || 0,
      wipEndKg: parseFloat(document.getElementById("wtWipEndKg").value) || 0,
      notes: document.getElementById("wtNotes").value.trim()
    }, document.getElementById("wtEditId").value || null);
    if (ok) closeWasteTheoryModal();
  });

  // PPIC Customer Address
  document.getElementById("custAddrSearch")?.addEventListener("input", renderCustomerAddressPage);
  document.getElementById("btnDlTplCustAddr")?.addEventListener("click", () => downloadExcelTemplate("cust_addr"));
  document.getElementById("btnUploadCustAddr")?.addEventListener("click", () => document.getElementById("uploadCustAddrExcel")?.click());
  document.getElementById("uploadCustAddrExcel")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0]; if (!f) return; e.target.value = "";
    readExcelFileRows(f, (rows) => batchSaveCustomerAddressesToFirebase(rows.map((r) => ({ customer: r.Customer || r.customer, alamat: r.Alamat_Langganan || r.Alamat || "", kirimKe: r.Alamat_Kirim || r.Kirim_Ke || r.Alamat || "", pic: r.PIC || "", notes: r.Notes || "" }))));
  });
  document.getElementById("btnExportCustAddr")?.addEventListener("click", async () => {
    const wb = new ExcelJS.Workbook();
    addStyledSheet(wb, "Alamat_Customer", "DATABASE ALAMAT CUSTOMER (PPIC)", `Total ${state.customerAddressesList.length}`, ["Customer", "Alamat Langganan", "Alamat Kirim", "PIC", "Catatan"], state.customerAddressesList.map((c) => [c.customer, c.alamat, c.kirimKe, c.pic, c.notes]));
    await downloadExcelJsWorkbook(wb, `SPS_Alamat_Customer_${getLocalTodayStr()}.xlsx`);
  });
  document.getElementById("btnOpenAddCustAddr")?.addEventListener("click", () => openCustomerAddressModal(null));
  document.getElementById("closeCustAddrModal")?.addEventListener("click", closeCustomerAddressModal);
  document.getElementById("cancelCustAddrModal")?.addEventListener("click", closeCustomerAddressModal);
  document.getElementById("custAddrForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const ok = await saveCustomerAddressToFirebase({
      customer: document.getElementById("caCustomerInput").value.trim(),
      alamat: document.getElementById("caAlamatInput").value.trim(),
      kirimKe: document.getElementById("caKirimKeInput").value.trim() || document.getElementById("caAlamatInput").value.trim(),
      pic: document.getElementById("caPicInput").value.trim(),
      notes: document.getElementById("caNotesInput").value.trim()
    }, document.getElementById("caEditId").value || null);
    if (ok) closeCustomerAddressModal();
  });

  // Warehouse BBM / BBK & Stock Ledgers
  [["rmBbmSearch", "rm", "BBM"], ["rmBbkSearch", "rm", "BBK"], ["auxBbmSearch", "aux", "BBM"], ["auxBbkSearch", "aux", "BBK"], ["techBbmSearch", "tech", "BBM"], ["techBbkSearch", "tech", "BBK"]].forEach(([id, wh, dir]) => document.getElementById(id)?.addEventListener("input", () => renderWhTxPage(wh, dir)));
  [["rmSearch", "rm"], ["auxSearch", "aux"], ["techSearch", "tech"]].forEach(([id, tKey]) => document.getElementById(id)?.addEventListener("input", () => renderPpicInventoryPage(tKey)));
  document.getElementById("fgSearch")?.addEventListener("input", renderPpicFgPage);

  document.querySelectorAll("[data-dl-tx-txt]").forEach((b) => b.addEventListener("click", () => { const [wh, dir] = b.dataset.dlTxTxt.split("|"); downloadWhTxTxtTemplate(wh, dir); }));
  document.querySelectorAll("[data-export-tx]").forEach((b) => b.addEventListener("click", () => { const [wh, dir] = b.dataset.exportTx.split("|"); exportWhTxExcel(wh, dir); }));
  document.querySelectorAll("[data-add-tx]").forEach((b) => b.addEventListener("click", () => { const [wh, dir] = b.dataset.addTx.split("|"); openWhTxModal(wh, dir, null); }));
  document.querySelectorAll("[data-dl-txt-tpl]").forEach((b) => b.addEventListener("click", () => downloadTxtTemplate(b.dataset.dlTxtTpl)));
  document.querySelectorAll("[data-dl-tpl]").forEach((b) => b.addEventListener("click", () => downloadExcelTemplate(b.dataset.dlTpl)));
  document.querySelectorAll("[data-export-inv]").forEach((b) => b.addEventListener("click", () => exportInvExcel(b.dataset.exportInv)));
  document.querySelectorAll("[data-add-inv]").forEach((b) => b.addEventListener("click", () => openInvItemModal(b.dataset.addInv, null)));
  document.querySelectorAll("[data-trigger-upload]").forEach((b) => b.addEventListener("click", () => document.getElementById(b.dataset.triggerUpload)?.click()));

  const bindTxUploads = (txtId, xlsId, wh, dir) => {
    document.getElementById(txtId)?.addEventListener("change", (e) => { const f = e.target.files?.[0]; if (!f) return; e.target.value = ""; readTxtWhTxFile(f, wh, dir, (list) => batchSaveWhTxToFirebase(list, wh, dir, "TXT")); });
    document.getElementById(xlsId)?.addEventListener("change", (e) => { const f = e.target.files?.[0]; if (!f) return; e.target.value = ""; readExcelFileRows(f, (rows) => batchSaveWhTxToFirebase(rows.map((r) => ({ date: parseExcelDateValue(r.Date || r.Tanggal), docNo: r.BBM_No || r.BBK_No || r.DocNo || r.No_Dok, spk: r.SPK || "", line: r.Line || "Line 1", supplier: r.Supplier || "", code: r.Code || r.Kode, name: r.Name || r.Nama || r.Code, qty: r.Qty || 0, unit: r.Unit || (wh === "rm" ? "kg" : "pcs"), price: r.Price || r.Harga || 0, notes: r.Notes || r.Catatan || "" })), wh, dir, "Excel")); });
  };
  bindTxUploads("uploadRmBbmTxt", "uploadRmBbmExcel", "rm", "BBM");
  bindTxUploads("uploadRmBbkTxt", "uploadRmBbkExcel", "rm", "BBK");
  bindTxUploads("uploadAuxBbmTxt", "uploadAuxBbmExcel", "aux", "BBM");
  bindTxUploads("uploadAuxBbkTxt", "uploadAuxBbkExcel", "aux", "BBK");
  bindTxUploads("uploadTechBbmTxt", "uploadTechBbmExcel", "tech", "BBM");
  bindTxUploads("uploadTechBbkTxt", "uploadTechBbkExcel", "tech", "BBK");

  [["uploadRmTxt", "uploadRmExcel", "rm"], ["uploadAuxTxt", "uploadAuxExcel", "aux"], ["uploadFgTxt", "uploadFgExcel", "fg"], ["uploadTechTxt", "uploadTechExcel", "tech"]].forEach(([txtId, xlsId, tKey]) => {
    document.getElementById(txtId)?.addEventListener("change", (e) => { const f = e.target.files?.[0]; if (!f) return; e.target.value = ""; readTxtInventoryFile(f, tKey, (list) => batchSaveInvItemsToFirebase(list, tKey, "TXT")); });
    document.getElementById(xlsId)?.addEventListener("change", (e) => { const f = e.target.files?.[0]; if (!f) return; e.target.value = ""; readExcelFileRows(f, (rows) => batchSaveInvItemsToFirebase(rows.map((r) => ({ code: r.Code || r.SPK || r.Kode, name: r.Name || r.Product || r.Nama, category: r.Category || r.Spec || "-", supplier: r.Supplier || r.Location || "-", qty: r.Qty || r.Qty_Rolls || 0, unit: r.Unit || (tKey === "rm" ? "kg" : tKey === "fg" ? "Rolls" : "pcs"), minStock: r.MinStock || r.Min_Stock || 0, price: r.Price || r.Nett_kg || 0 })), tKey, "Excel")); });
  });

  document.getElementById("closeWhTxModal")?.addEventListener("click", closeWhTxModal);
  document.getElementById("cancelWhTxModal")?.addEventListener("click", closeWhTxModal);
  document.getElementById("whTxItemPick")?.addEventListener("change", (e) => {
    const it = state.ppicInventory.find((x) => x.id === e.target.value); if (!it) return;
    document.getElementById("whTxCode").value = it.code; document.getElementById("whTxName").value = it.name;
    document.getElementById("whTxUnit").value = it.unit; document.getElementById("whTxPrice").value = it.price;
    if (document.getElementById("whTxDirection").value === "BBM") document.getElementById("whTxSupplier").value = it.supplier || "";
    syncWhTxSakMode();
  });
  ["whTxSacks", "whTxUnit"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", syncWhTxSakMode);
    document.getElementById(id)?.addEventListener("change", syncWhTxSakMode);
  });
  document.getElementById("whTxForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const dir = document.getElementById("whTxDirection").value;
    const isBbk = dir === "BBK";
    const unit = document.getElementById("whTxUnit").value.trim();
    const isBbkKg = isBbk && unit.toLowerCase() === "kg";
    const sacks = Math.max(0, Math.round(parseFloat(document.getElementById("whTxSacks")?.value) || 0));
    const qtyVal = isBbkKg ? sacks * 25 : (parseFloat(document.getElementById("whTxQty").value) || 0);
    if (qtyVal <= 0) { showToast("warning", "Jumlah Kosong", isBbkKg ? "Isi minimal 1 Sak (25 kg)." : "Isi jumlah (Qty) lebih dari 0."); return; }
    const rawNote = document.getElementById("whTxNotes").value.trim();
    const finalNote = isBbkKg && !rawNote.includes("Sak") ? `[${sacks} Sak × 25 kg]${rawNote ? " " + rawNote : ""}` : rawNote;

    const ok = await saveWhTxToFirebase({
      warehouse: document.getElementById("whTxWarehouse").value, direction: dir,
      date: document.getElementById("whTxDate").value, docNo: document.getElementById("whTxDocNo").value.trim(),
      supplier: isBbk ? "" : document.getElementById("whTxSupplier").value.trim(),
      spk: isBbk ? document.getElementById("whTxSpk").value : "",
      line: isBbk ? document.getElementById("whTxLine").value : "",
      code: document.getElementById("whTxCode").value.trim(),
      name: document.getElementById("whTxName").value.trim(),
      qty: qtyVal, unit, price: parseFloat(document.getElementById("whTxPrice").value) || 0,
      noOp: isBbk ? "" : document.getElementById("whTxNoOp").value.trim(),
      noOpb: isBbk ? "" : document.getElementById("whTxNoOpb").value.trim(),
      alamat: isBbk ? "" : document.getElementById("whTxAlamat").value.trim(),
      kota: isBbk ? "" : document.getElementById("whTxKota").value.trim(),
      tglJt: isBbk ? "" : document.getElementById("whTxTglJt").value.trim(),
      discount: isBbk ? 0 : (parseFloat(document.getElementById("whTxDiscount").value) || 0),
      biayaLain: isBbk ? 0 : (parseFloat(document.getElementById("whTxBiayaLain").value) || 0),
      notes: finalNote
    }, document.getElementById("whTxEditId").value || null);
    if (ok) closeWhTxModal();
  });

  document.getElementById("closeInvItemModal")?.addEventListener("click", closeInvItemModal);
  document.getElementById("cancelInvItemModal")?.addEventListener("click", closeInvItemModal);
  document.getElementById("invItemForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const ok = await saveInvItemToFirebase({
      id: document.getElementById("invEditId").value || undefined, type: document.getElementById("invModalType").value,
      code: document.getElementById("invCode").value.trim(), name: document.getElementById("invName").value.trim(),
      category: document.getElementById("invCategory").value.trim(), supplier: document.getElementById("invSupplier").value.trim(),
      qty: parseFloat(document.getElementById("invQty").value) || 0, unit: document.getElementById("invUnit").value.trim(),
      minStock: parseFloat(document.getElementById("invMinStock").value) || 0, price: parseFloat(document.getElementById("invPrice").value) || 0
    });
    if (ok) closeInvItemModal();
  });

  // Barcode DB (SUR- 3L & 5L • 1–6 Roll)
  ["ctnCategoryFilter", "ctnLayerFilter", "ctnSearch"].forEach((id) => document.getElementById(id)?.addEventListener(id === "ctnSearch" ? "input" : "change", renderCartonDbPage));
  document.getElementById("btnSyncCartonFromCatalog")?.addEventListener("click", syncCartonDbFromFormulaCatalog);
  document.getElementById("btnOpenAddCarton")?.addEventListener("click", () => openCartonDbModal(null));
  document.getElementById("closeCartonDbModal")?.addEventListener("click", closeCartonDbModal);
  document.getElementById("cancelCartonDbModal")?.addEventListener("click", closeCartonDbModal);
  document.getElementById("ctnLayer")?.addEventListener("change", (e) => {
    const lk = normalizeLayerKey(e.target.value);
    const prefEl = document.getElementById("ctnPrefix");
    if (prefEl) {
      const base = (prefEl.value || "SUR-HG01").trim().toUpperCase().replace(/-[35]L$/i, "");
      prefEl.value = `${base}-${lk}`;
    }
    updateCartonModalPreview();
  });
  ["ctnPrefix", "ctnStdRolls", "ctnNettPerRoll"].forEach((id) => document.getElementById(id)?.addEventListener("input", updateCartonModalPreview));
  document.getElementById("btnPrintAllCartonLabels")?.addEventListener("click", () => {
    const item = normalizeCartonDbItem({
      prefix: document.getElementById("ctnPrefix").value,
      layerKey: document.getElementById("ctnLayer")?.value || "3L",
      category: document.getElementById("ctnCategory").value,
      product: document.getElementById("ctnProduct").value,
      stdRolls: document.getElementById("ctnStdRolls").value,
      nettPerRoll: document.getElementById("ctnNettPerRoll").value
    });
    printCartonBarcodeLabels(item, getCartonRollTiers(item.stdRolls));
  });
  document.getElementById("cartonDbForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const ok = await saveCartonDbItemToFirebase({
      prefix: document.getElementById("ctnPrefix").value,
      layerKey: document.getElementById("ctnLayer")?.value || "3L",
      category: document.getElementById("ctnCategory").value,
      product: document.getElementById("ctnProduct").value,
      stdRolls: document.getElementById("ctnStdRolls").value,
      nettPerRoll: document.getElementById("ctnNettPerRoll").value
    }, document.getElementById("ctnEditId").value || null);
    if (ok) closeCartonDbModal();
  });

  // Surat Jalan FG (Scanner + Print NCR 3 Lapis + Audit Re-Auth)
  document.getElementById("fgSjSearch")?.addEventListener("input", renderFgSjPage);
  document.getElementById("btnDlTxtFgSj")?.addEventListener("click", () => triggerDownloadTextFile(["Date|SJ_No|SPK|Customer|Product|Qty_Rolls|Nett_kg|No_Pol|Notes", `${getLocalTodayStr()}|CT-27010101|4100085971|PT. Sun Paper Source (SUN LOKAL)|${PRODUCT_CATALOG[0]}|600|990|L 1234 AB|SUN LOKAL`].join("\n"), "Template_SJ_FG.txt"));
  document.getElementById("btnUploadFgSjTxt")?.addEventListener("click", () => document.getElementById("uploadFgSjTxt")?.click());
  document.getElementById("uploadFgSjTxt")?.addEventListener("change", (e) => { const f = e.target.files?.[0]; if (!f) return; e.target.value = ""; readTxtFgSjFile(f, (list) => batchSaveFgSjToFirebase(list, "TXT")); });
  document.getElementById("btnExportFgSj")?.addEventListener("click", async () => {
    const wb = new ExcelJS.Workbook();
    addStyledSheet(wb, "SJ_FG", "SURAT JALAN FINISH GOOD", `Total ${state.fgSuratJalan.length} SJ`, ["Tanggal", "No. SJ", "SPK", "Customer", "Produk", "Pack", "Qty (Rolls)", "Nett (kg)", "No. Pol", "Ekspedisi", "Catatan"], state.fgSuratJalan.map((s) => [s.date, s.sjNo, s.spk, s.customer, s.product, s.crtQty, s.qtyRolls, s.nettKg, s.noPol, s.expedisi, s.notes]), { numCols: [5, 6], decCols: [7] });
    await downloadExcelJsWorkbook(wb, `SPS_Surat_Jalan_FG_${getLocalTodayStr()}.xlsx`);
  });
  document.getElementById("btnOpenAddFgSj")?.addEventListener("click", () => openFgSjModal(null));
  document.getElementById("closeFgSjModal")?.addEventListener("click", closeFgSjModal);
  document.getElementById("cancelFgSjModal")?.addEventListener("click", closeFgSjModal);
  document.getElementById("sjSpkPick")?.addEventListener("change", (e) => applySpkToSjModal(e.target.value));
  document.getElementById("btnSjUnlockModif")?.addEventListener("click", () => {
    if (sjScanModifUnlocked) { sjScanModifUnlocked = false; renderSjScanList(); return; }
    openReauthModal({
      title: "Verifikasi Modif Qty Scan SJ FG",
      hint: "Mengubah atau menghapus hasil scan barcode akan dicatat permanen di Audit Trail Log.",
      requireReason: true,
      onSuccess: (reason) => { sjScanModifUnlocked = true; sjScanModifReason = reason; renderSjScanList(); }
    });
  });
  document.getElementById("btnSjClearScans")?.addEventListener("click", () => { sjActiveScans = []; renderSjScanList(); });
  window.addEventListener("keydown", handleGlobalSjScannerKeydown);
  window.addEventListener("online", updateSjScannerConnStatus);
  window.addEventListener("offline", updateSjScannerConnStatus);

  const handleSaveFgSj = async (andPrint = false) => {
    const spk = (document.getElementById("sjSpk")?.value || "").trim();
    const sjNo = (document.getElementById("sjNo")?.value || "").trim();
    const qtyRolls = parseInt(document.getElementById("sjQtyRolls")?.value, 10) || 0;
    const nettKg = parseFloat(document.getElementById("sjNettKg")?.value) || 0;
    if (!spk || !sjNo) { showToast("warning", "Data Belum Lengkap", "Pilih SPK dan isi No. Surat Jalan."); return; }
    if (qtyRolls <= 0) { showToast("warning", "Belum Ada Scan Barcode", "Scan minimal 1 barcode sebelum menyimpan Surat Jalan."); return; }

    const doCommit = async (overrideReason = "") => {
      const crtQty = sjActiveScans.reduce((s, x) => s + (x.type === "CARTON_STD" ? x.scanQty : 0), 0);
      const ecrQty = sjActiveScans.reduce((s, x) => s + (x.type !== "CARTON_STD" ? x.scanQty : 0), 0);
      const saved = await saveFgSjToFirebase({
        date: document.getElementById("sjDate").value, sjNo, spk,
        customer: document.getElementById("sjCustomer").value, piPo: document.getElementById("sjPiPo").value.trim(),
        alamat: document.getElementById("sjAlamat").value, kirimKe: document.getElementById("sjKirimKe").value,
        noPol: document.getElementById("sjNoPol").value.trim(), expedisi: document.getElementById("sjExpedisi").value.trim(),
        noSeal: document.getElementById("sjNoSeal").value.trim(), product: document.getElementById("sjProduct").value,
        crtQty, ecrQty, scans: sjActiveScans, qtyRolls, nettKg, notes: document.getElementById("sjNotes").value.trim()
      }, document.getElementById("sjEditId").value || null);

      if (saved) {
        if (sjScanModifReason) await writeAuditLog("SJ_SCAN_MODIF", "SJ FG", sjNo, `Modified scan qty on SJ ${sjNo} (${qtyRolls} Rolls)`, sjScanModifReason);
        if (overrideReason) await writeAuditLog("SJ_OVERSTOCK", "SJ FG", sjNo, `Over-stock dispatch override (${qtyRolls} Rolls)`, overrideReason);
        closeFgSjModal();
        if (andPrint) printFgSjNcrDocument(saved);
      }
    };

    const stk = getSjAvailableStockForSelectedSpk();
    if (qtyRolls > stk.maxAvail) {
      openReauthModal({
        title: "Override Stok FG Minus (Audit Trail)",
        hint: `Total kirim (${fmtNum(qtyRolls)} R) melebihi stok ready (${fmtNum(stk.maxAvail)} R). Masukkan password Firebase & alasan override.`,
        requireReason: true,
        onSuccess: (reason) => doCommit(reason)
      });
      return;
    }
    await doCommit("");
  };
  document.getElementById("fgSjForm")?.addEventListener("submit", (e) => { e.preventDefault(); handleSaveFgSj(false); });
  document.getElementById("saveAndPrintFgSjBtn")?.addEventListener("click", () => handleSaveFgSj(true));

  // Maintenance BBK & PM
  ["maintBbkSearch", "maintBbkLineFilter"].forEach((id) => document.getElementById(id)?.addEventListener(id.includes("Search") ? "input" : "change", renderMaintBbkPage));
  document.getElementById("btnDlTplBbk")?.addEventListener("click", () => downloadExcelTemplate("bbk"));
  document.getElementById("btnUploadBbk")?.addEventListener("click", () => document.getElementById("uploadMaintBbkExcel")?.click());
  document.getElementById("uploadMaintBbkExcel")?.addEventListener("change", (e) => { const f = e.target.files?.[0]; if (!f) return; e.target.value = ""; readExcelFileRows(f, (rows) => batchSaveMaintBbkToFirebase(rows.map((r) => ({ date: parseExcelDateValue(r.Date), bbkNo: r.BBK_No, line: r.Line || "Line 1", code: r.Code, name: r.Name, category: r.Category || "Sparepart", qty: r.Qty || 0, unit: r.Unit || "pcs", price: r.Price || 0, notes: r.Notes || "" })))); });
  document.getElementById("btnExportBbk")?.addEventListener("click", async () => {
    const wb = new ExcelJS.Workbook();
    addStyledSheet(wb, "Maint_BBK", "MAINTENANCE BBK EXPENSE", `Total ${state.maintBbk.length}`, ["Tanggal", "No. BBK", "Line", "Kode", "Nama Part", "Kategori", "Qty", "Unit", "Harga", "Total", "Catatan"], state.maintBbk.map((b) => [b.date, b.bbkNo, b.line, b.code, b.name, b.category, b.qty, b.unit, b.price, b.totalCost, b.notes]), { decCols: [6], rpCols: [8, 9] });
    await downloadExcelJsWorkbook(wb, `SPS_Maintenance_BBK_${getLocalTodayStr()}.xlsx`);
  });
  document.getElementById("btnOpenAddBbk")?.addEventListener("click", () => openBbkModal(null));
  document.getElementById("closeBbkModal")?.addEventListener("click", closeBbkModal);
  document.getElementById("cancelBbkModal")?.addEventListener("click", closeBbkModal);
  document.getElementById("bbkPartPick")?.addEventListener("change", (e) => {
    const it = state.ppicInventory.find((x) => x.id === e.target.value); if (!it) return;
    document.getElementById("bbkCode").value = it.code; document.getElementById("bbkName").value = it.name;
    document.getElementById("bbkUnit").value = it.unit; document.getElementById("bbkPrice").value = it.price;
  });
  document.getElementById("bbkForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const ok = await saveMaintBbkToFirebase({ date: document.getElementById("bbkDate").value, bbkNo: document.getElementById("bbkNo").value.trim(), line: document.getElementById("bbkLine").value, category: document.getElementById("bbkCategory").value, code: document.getElementById("bbkCode").value.trim(), name: document.getElementById("bbkName").value.trim(), qty: parseFloat(document.getElementById("bbkQty").value) || 0, unit: document.getElementById("bbkUnit").value.trim(), price: parseFloat(document.getElementById("bbkPrice").value) || 0, notes: document.getElementById("bbkNotes").value.trim() }, document.getElementById("bbkEditId").value || null);
    if (ok) closeBbkModal();
  });

  document.getElementById("maintPmStatusFilter")?.addEventListener("change", renderMaintSchedulePage);
  document.getElementById("btnDlTplPm")?.addEventListener("click", () => downloadExcelTemplate("pm"));
  document.getElementById("btnUploadPm")?.addEventListener("click", () => document.getElementById("uploadPmExcel")?.click());
  document.getElementById("uploadPmExcel")?.addEventListener("change", (e) => { const f = e.target.files?.[0]; if (!f) return; e.target.value = ""; readExcelFileRows(f, (rows) => batchSaveMaintSchedulesToFirebase(rows.map((r) => ({ line: r.Line || "Line 1", task: r.Task, type: r.Type || "Preventive", freq: r.Freq || "Monthly", lastDate: r.LastDate ? parseExcelDateValue(r.LastDate) : "", nextDate: parseExcelDateValue(r.NextDate), pic: r.PIC || "-", status: r.Status || "SCHEDULED" })))); });
  document.getElementById("btnExportPm")?.addEventListener("click", async () => {
    const wb = new ExcelJS.Workbook();
    addStyledSheet(wb, "Maint_PM", "PREVENTIVE MAINTENANCE SCHEDULE", `Total ${state.maintSchedules.length}`, ["Line", "Tugas PM", "Tipe", "Frekuensi", "Terakhir", "Berikutnya", "PIC", "Status"], state.maintSchedules.map((s) => [s.line, s.task, s.type, s.freq, s.lastDate, s.nextDate, s.pic, s.status]));
    await downloadExcelJsWorkbook(wb, `SPS_Maintenance_PM_${getLocalTodayStr()}.xlsx`);
  });
  document.getElementById("btnOpenAddPm")?.addEventListener("click", () => openPmModal(null));
  document.getElementById("closePmModal")?.addEventListener("click", closePmModal);
  document.getElementById("cancelPmModal")?.addEventListener("click", closePmModal);
  document.getElementById("pmForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const ok = await saveMaintScheduleToFirebase({ id: document.getElementById("pmEditId").value || `PM-${Date.now()}`, line: document.getElementById("pmLine").value.trim(), type: document.getElementById("pmType").value, task: document.getElementById("pmTask").value.trim(), freq: document.getElementById("pmFreq").value, pic: document.getElementById("pmPic").value.trim(), lastDate: document.getElementById("pmLastDate").value, nextDate: document.getElementById("pmNextDate").value, status: document.getElementById("pmStatus").value });
    if (ok) closePmModal();
  });

  // Firebase Re-Auth Password Modal
  document.getElementById("closePasswordModal")?.addEventListener("click", closePasswordModal);
  document.getElementById("cancelPasswordModal")?.addEventListener("click", closePasswordModal);
  document.getElementById("passwordForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("passwordError"), btn = document.getElementById("submitPasswordModalBtn");
    const pwd = document.getElementById("passwordInput").value;
    const reason = (document.getElementById("passwordReasonInput")?.value || "").trim();
    if (pendingReauthCallback?.requireReason && !reason) { errEl.textContent = "Alasan wajib diisi untuk Audit Trail Log."; errEl.style.display = "block"; return; }
    errEl.style.display = "none"; if (btn) btn.disabled = true;
    try {
      if (auth?.currentUser && typeof firebase !== "undefined" && firebase.auth?.EmailAuthProvider) {
        const cred = firebase.auth.EmailAuthProvider.credential(auth.currentUser.email, pwd);
        await auth.currentUser.reauthenticateWithCredential(cred);
      }
      const cb = pendingReauthCallback?.onSuccess;
      closePasswordModal();
      if (typeof cb === "function") cb(reason);
    } catch (_) {
      errEl.textContent = t("pwd_err", "Password Firebase salah!");
      errEl.style.display = "block";
    } finally {
      if (btn) btn.disabled = false;
    }
  });
}

/* ============================================================================
   ONE-TIME IMPORT HELPER: PO PERTAMA PT SUN PAPER SOURCE (PO 4100085971)
   Jalankan sekali dari Browser Console (F12): seedFirstPoSunLokal4100085971()
============================================================================ */
async function seedFirstPoSunLokal4100085971() {
  const prodName = "HG-01. Standar Hand Wrap";
  const custName = "PT. Sun Paper Source (SUN LOKAL)";
  const formulaMatrix = { c4: [0.70, 0.60, 0.70], mlldpe: [0.20, 0.40, 0.30], cling: [0.10, 0.00, 0.00], filler: [0.00, 0.00, 0.00] };

  const oldNames = ["HG-01. Standard Hand Wrap (17–20 µm)", "HG-06. 03.11.08.0082 STRETCH FILM 12 MIKRON 50 CM 300 M"];
  for (const oldN of oldNames) {
    for (const lk of ["3L", "5L"]) {
      const oldId = `${lk}|${oldN}`;
      if (!state.deletedCatalogIds.includes(oldId)) state.deletedCatalogIds.push(oldId);
      state.catalog = state.catalog.filter((c) => c.id !== oldId);
      if (db) await deleteFirestoreDocReliable("formula_catalog", oldId);
    }
  }

  await batchSaveCatalogToFirebase([
    { id: `3L|${prodName}`, name: prodName, category: "HG", layerKey: "3L", layerLabel: "3 Layer (ABC)", source: "Industry Standard", shares: [0.25, 0.50, 0.25], matrix: formulaMatrix, thickness: 12, lineSpeed: 150, updatedAt: Date.now() },
    { id: `5L|${prodName}`, name: prodName, category: "HG", layerKey: "5L", layerLabel: "5 Layer (CABAC)", source: "Industry Standard", shares: [0.223, 0.554, 0.223], matrix: formulaMatrix, thickness: 12, lineSpeed: 150, updatedAt: Date.now() }
  ]);
  await savePublicConfigToFirebase("Replace HG-01 Standar Hand Wrap", true);

  await saveCustomerAddressToFirebase({
    id: custName,
    customer: custName,
    alamat: "Desa ManduroManggungGajah, Kec. Ngoro, Mojokerto 61385 (Telp: 0321-6818800)",
    kirimKe: "SUN LOKAL — PT. Sun Paper Source, Desa ManduroManggungGajah, Kec. Ngoro, Mojokerto",
    pic: "ELISA / Receiving SUN LOKAL",
    notes: "SJ WAJIB cantumkan 'SUN LOKAL', No. PO 4100085971, Copy PO & Faktur Pajak. Nama barang wajib sama persis dengan PO."
  });

  for (const oldPref of ["SPS-HG01", "SPS-HG06", "SUR-HG01"]) {
    state.cartonDb = state.cartonDb.filter((c) => c.id !== oldPref);
    if (db) await deleteFirestoreDocReliable("fg_barcodes", oldPref);
  }
  await Promise.all([
    saveCartonDbItemToFirebase({ id: "SUR-HG01-3L", prefix: "SUR-HG01-3L", layerKey: "3L", category: "HG", product: prodName, stdRolls: 6, nettPerRoll: 1.65 }),
    saveCartonDbItemToFirebase({ id: "SUR-HG01-5L", prefix: "SUR-HG01-5L", layerKey: "5L", category: "HG", product: prodName, stdRolls: 6, nettPerRoll: 1.65 })
  ]);

  await saveMktJoAndAutoQueuePpic({
    spk: "4100085971",
    poDate: "2026-12-28",
    dueDate: "2027-01-11",
    customer: custName,
    category: "HG",
    product: prodName,
    layer: "3L",
    specMode: "length",
    micron: 12,
    width: 500,
    length: 300,
    grossRoll: 2.00,
    coreRoll: 0.35,
    qtyRolls: 1500,
    readyFgRolls: 0,
    notes: "SUN LOKAL | 03.11.08.0082 STRETCH FILM 12 MIKRON 50 CM 300 M | Harga Rp 58.500/Roll (Excl. PPN) | Core 2\" ID 51mm × 515mm"
  });

  showToast("success", "Sinkronisasi Selesai", "HG-01. Standar Hand Wrap (SUR-HG01-3L & SUR-HG01-5L • 1R–6R) & PO 4100085971 sudah aktif.");
}
window.seedFirstPoSunLokal4100085971 = seedFirstPoSunLokal4100085971;

function initApp() {
  ensureValidActiveRecipes();
  syncStaticInputsFromState();
  applyLanguage();
  startLiveClock();
  setupEvents();
  refreshAllCalculatedViews();
  initFirebaseAuth();
}

document.addEventListener("DOMContentLoaded", initApp);
