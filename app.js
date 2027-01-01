/* ============================================================================
   PT SURYA PACKAGING SENTOSA — MANUFACTURING EXECUTIVE SYSTEM (MES)
   app.js (v6) — BAGIAN 1 / 5
   - LOGIN WAJIB DI LINK UTAMA, LANGSUNG MASUK TANPA PASSWORD DI ?mode=operator
   - RESTRICTED SIDEBAR STATE & ZERO-C6 ARCHITECTURE
   - EFFECTIVE-DATE PRICE SNAPSHOTS & EMPIRICAL REAL kWh ENGINE
   - REVIEW MODAL + TARGET/EFISIENSI/PERFORMANCE (WA FONNTE)
   - KEBUTUHAN RM & BP OPERATOR + KATALOG FORMULA PER LAYER (A/B/C)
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
    sub_ppic_rm: "Raw Material", nav_ppic_rm_bbm: "BBM RM", nav_ppic_rm_bbk: "BBK RM", nav_ppic_rm_stock: "RM Stock",
    sub_ppic_aux: "Supporting Materials", nav_ppic_aux_bbm: "BBM Supporting", nav_ppic_aux_bbk: "BBK Supporting",
    nav_ppic_aux_stock: "Supporting Stock", nav_ppic_aux_carton: "Carton & Barcode DB",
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
    lbl_default_speed: "Default Reference Speed (m/min)", lbl_default_target: "Default Target Achievement (%)",
    lbl_hours_day: "Working Hours / Day", lbl_days_month: "Working Days / Month",
    lbl_pricing_mode: "Selling Price Basis (Default: Gross Margin)",
    lbl_def_min_margin: "Default Floor / Min (%)", lbl_def_max_margin: "Default Target / Max (%)",
    lbl_nett_deduct: "Nett Deduction — Tax/Opex (%)", lbl_hrs_mo: "Hrs/Month",
    lbl_pln_rate: "PLN Rate (Rp/kWh)", lbl_inc_pack: "Include Packaging & Carton Cost in Daily Costing",
    lbl_t_mh: "Target Man-Hour / kg (Max)", lbl_t_eff: "Target Production Efficiency (Min %)",
    lbl_t_waste: "Target Waste Resin (Max %)", lbl_t_wastesup: "Target Waste Supporting Material (Max %)",
    hint_t_mh: "Lower is more efficient (Maximum limit)", hint_t_eff: "Minimum shift/daily efficiency achievement",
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
    sub_ppic_rm: "Raw Material", nav_ppic_rm_bbm: "BBM RM", nav_ppic_rm_bbk: "BBK RM", nav_ppic_rm_stock: "RM Stock",
    sub_ppic_aux: "Bahan Pembantu", nav_ppic_aux_bbm: "BBM Bahan Pembantu", nav_ppic_aux_bbk: "BBK Bahan Pembantu",
    nav_ppic_aux_stock: "Bahan Pembantu Stock", nav_ppic_aux_carton: "Database Karton & Barcode",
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
    lbl_default_speed: "Speed Acuan Default (m/min)", lbl_default_target: "Target Pencapaian Default (%)",
    lbl_hours_day: "Jam Kerja / Hari", lbl_days_month: "Hari Kerja / Bulan",
    lbl_pricing_mode: "Basis Harga Jual (Default: Gross Margin)",
    lbl_def_min_margin: "Default Floor / Min (%)", lbl_def_max_margin: "Default Target / Max (%)",
    lbl_nett_deduct: "Potongan Nett — Pajak/Opex (%)", lbl_hrs_mo: "Jam/Bulan",
    lbl_pln_rate: "Tarif PLN (Rp/kWh)", lbl_inc_pack: "Sertakan Biaya Packaging & Karton pada Biaya Harian",
    lbl_t_mh: "Target Man-Hour / kg (Maks)", lbl_t_eff: "Target Efisiensi Produksi (Min %)",
    lbl_t_waste: "Target Waste Resin (Maks %)", lbl_t_wastesup: "Target Waste Bahan Pembantu (Maks %)",
    hint_t_mh: "Semakin kecil semakin efisien (Batas maksimal)", hint_t_eff: "Minimal pencapaian efisiensi shift/harian",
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
    "page-exec-cost-report": ["Executive — Conversion Cost Report", "Per-Product Resin (Effective-Date Prices) + Waste Theory, Sales, Gross & Nett Profit"],
    "page-cost-report": ["Executive — Production Cost Report", "Production Dept Scope: Effective-Date Resin + Waste Theory + Direct & Prod. Indirect"],
    "page-elec-cost": ["Executive — Electricity Cost Machine", "Empirical Real kWh Analysis by Micron & Product (Operator Meter ÷ Nett Output)"],
    "page-prod-target": ["Executive — Production Target", "Master KPI Benchmarks & Editable Line 1–4 Machine Capacity Config (Admin Only)"],
    "page-customer-margin": ["Executive — Customer Margin", "Pricing Basis (Gross Margin / Markup) & Customer Margin Range (Director Only)"],
    "page-hpp": ["Executive — All Cost Reference", "Effective-Date Master Prices (Resin, PLN, Labor, FOH) & Empirical Power Summary"],
    "page-audit-log": ["Executive — Audit Trail Log", "Immutable Append-Only Log of Sensitive Actions & Price Updates"],
    "page-dashboard": ["Production KPI Dashboard", "Dynamic Line/Micron Target, OEE, Waste Real, Power, Man-Hour/kg & Shift/Op Eval"],
    "page-target-kapasitas": ["Capacity Target", "Read-Only Unified Capacity Target Catalog Filtered per Machine Line & Product"],
    "page-simulasi": ["Formulation Simulation 3L & 5L + Bon Material", "C4 + mLLDPE + Cling + Filler Formulation per Layer (A/B/C), Bon Calculator & QC Prediction"],
    "page-database-qc": ["Formula Catalog (HG / MG / EC)", "Industrial Cast Stretch Film Database & Layer-by-Layer Bon Material Calculator"],
    "page-daily-report": ["Daily Production & Capacity Report", "Operator Shift Input, Review Confirmation, Material Need Helper & WhatsApp Auto-Send"],
    "page-spec-machine": ["Spec Machine", "Machine Specifications Filtered per Production Line (Line 1 – Line 4)"],
    "page-mkt-jo": ["Marketing — JO Marketing", "PO Basis (Length/Gross), Manual FG Allocation, Status to PPIC & Canceled PO Archive"],
    "page-mkt-calc": ["Marketing — Quotation Calculator", "Official Selling Price Range per kg, per Roll, and per Batch"],
    "page-ppic-planning": ["PPIC — Planning Production", "A: PO Recap + Auto-Reschedule Shortage ACC | B: Schedule Table & Shift 1–3 Calendar"],
    "page-ppic-waste-theory": ["PPIC — Film Waste Theory", "Synced Actual BBM/BBK (C4, mLLDPE, Cling, Filler) vs Actual FG ACC PPIC"],
    "page-ppic-customers": ["PPIC — Customer Address Database", "Centralized Customer Billing & Shipping Addresses for SJ FG Delivery Orders"],
    "page-ppic-rm-bbm": ["PPIC — BBM RM", "Incoming Raw Material Receipts (Auto-adds to RM Stock • Print Bon & Upload .TXT)"],
    "page-ppic-rm-bbk": ["PPIC — BBK RM", "Raw Material Issued per SPK / Machine Line (Deducts Stock, Syncs Waste Theory & Print Bon)"],
    "page-ppic-rm": ["PPIC — RM Stock", "Live Raw Material Stock Balance (C4, mLLDPE, Filler — No C6)"],
    "page-ppic-aux-bbm": ["PPIC — BBM Supporting", "Incoming Supporting Materials Receipts (Auto-adds to Stock • Print Bon & Upload .TXT)"],
    "page-ppic-aux-bbk": ["PPIC — BBK Supporting", "Supporting Materials Issued per SPK / Line (kg Cling Syncs Waste Theory)"],
    "page-ppic-aux": ["PPIC — Supporting Stock", "Live Supporting Materials Stock Balance (Cling, Core, Carton)"],
    "page-ppic-aux-carton": ["PPIC — Carton & Barcode Database", "1–6 Rolls/Carton Labels per Formula Product • Synced to SJ FG Scanner"],
    "page-ppic-fg-sj": ["PPIC — SJ FG", "Auto-Scan Carton Barcodes (Strict Product & Stock Validation) & Print NCR 3-Ply Delivery Order"],
    "page-ppic-fg": ["PPIC — FG Stock", "Pending PPIC ACC (Auto-Reschedule Variance) & Live Finish Good Inventory"],
    "page-ppic-tech-bbm": ["PPIC — BBM Tech", "Incoming Technical Warehouse Spareparts (Auto-adds to Tech Stock • Print Bon)"],
    "page-ppic-tech-bbk": ["PPIC — BBK Tech", "Technical Spareparts Issued per Machine / Line (Auto-deducts Tech Stock • Print Bon)"],
    "page-ppic-tech": ["PPIC — Tech Stock", "Live Technical Warehouse Stock Balance (Opening + BBM − BBK)"],
    "page-maint-bbk": ["Maintenance — BBK & Monthly Expense", "Bon Barang Keluar (Sparepart/Wearpart) Synced to Daily Cost & Monthly Report"],
    "page-maint-schedule": ["Maintenance — Downtime & Schedule PM", "Preventive Maintenance Schedule & Machine Downtime History"],
    "page-qc": ["QC Dept", "Quality Control Department"]
  },
  id: {
    "page-home": ["", "PT Surya Packaging Sentosa — Manufacturing Executive System"],
    "page-exec-cost-report": ["Executive — Laporan Conversion Cost", "Resin per Produk (Harga Sesuai Tanggal Berlaku) + Waste Theory, Sales, Gross & Nett Profit"],
    "page-cost-report": ["Executive — Laporan Biaya Produksi", "Lingkup Produksi: Harga Historis Resin + Waste Theory + Direct & Indirect Produksi"],
    "page-elec-cost": ["Executive — Biaya Listrik Mesin", "Analisa Empiris kWh Real per Mikron & Produk (Meteran Operator ÷ Output Nett)"],
    "page-prod-target": ["Executive — Target Produksi", "Master Target KPI & Pengaturan Line 1–4 (Model Mesin, Lebar Efektif, Speed & Target %)"],
    "page-customer-margin": ["Executive — Customer Margin", "Basis Harga (Gross Margin / Markup) & Range Margin Customer (Khusus Direktur)"],
    "page-hpp": ["Executive — Referensi Semua Biaya", "Harga Berlaku per Tanggal (Resin, PLN, Tenaga Kerja, FOH) & Empiris Listrik Real"],
    "page-audit-log": ["Executive — Audit Trail Log", "Rekam Jejak Permanen Aktivitas Sensitif & Riwayat Update Harga"],
    "page-dashboard": ["Dasbor KPI Produksi", "Target Dinamis per Line & Mikron, OEE, Waste Real, Listrik, Man-Hour/kg & Evaluasi Shift/Op"],
    "page-target-kapasitas": ["Target Kapasitas", "Katalog Output Target Kapasitas Gabungan per Line Mesin & Produk (Read-Only)"],
    "page-simulasi": ["Simulasi Formulasi 3L & 5L + Kalkulator Bon", "Formulasi C4 + mLLDPE + Cling + Filler per Layer (A/B/C), Hitung Bon & Prediksi QC"],
    "page-database-qc": ["Katalog Formula (Hand / Machine / Economy)", "Database Formula Industri & Kalkulator Kebutuhan Material per Screw / Layer (A, B, C)"],
    "page-daily-report": ["Laporan Produksi & Kapasitas Harian", "Form Operator, Review sebelum Submit, Cek Kebutuhan RM/BP & Katalog Formula SPK"],
    "page-spec-machine": ["Spek Mesin", "Spesifikasi Teknis Mesin Difilter per Line Produksi (Line 1 – Line 4)"],
    "page-mkt-jo": ["Marketing — JO Marketing", "Basis Order (Panjang/Gross), Alokasi FG Manual, Status to PPIC & Arsip Canceled PO"],
    "page-mkt-calc": ["Marketing — Kalkulator Penawaran Harga", "Simulasi Harga Jual Resmi per kg, per Roll, dan per Batch"],
    "page-ppic-planning": ["PPIC — Perencanaan Produksi", "A: Rekapan PO + Auto-Reschedule Kurang ACC | B: Tabel Jadwal & Kalender Shift 1–3"],
    "page-ppic-waste-theory": ["PPIC — Waste Theory Film Aktual", "Sinkron Aktual BBM/BBK (C4, mLLDPE, Cling, Filler) vs Hasil Finish Good ACC PPIC"],
    "page-ppic-customers": ["PPIC — Alamat Customer", "Database Alamat Langganan & Alamat Kirim Gudang Customer untuk Surat Jalan FG"],
    "page-ppic-rm-bbm": ["PPIC — BBM RM", "Bon Barang Masuk Raw Material (Auto-Tambah RM Stock • Print Bon & Upload .TXT)"],
    "page-ppic-rm-bbk": ["PPIC — BBK RM", "Bon Barang Keluar Raw Material per SPK / Line (Potong Stok, Sinkron Waste Theory & Print Bon)"],
    "page-ppic-rm": ["PPIC — RM Stock", "Saldo Aktual Raw Material (C4, mLLDPE, Filler — Tanpa C6)"],
    "page-ppic-aux-bbm": ["PPIC — BBM Bahan Pembantu", "Bon Barang Masuk Bahan Pembantu (Auto-Tambah Stok • Print Bon & Upload .TXT)"],
    "page-ppic-aux-bbk": ["PPIC — BBK Bahan Pembantu", "Bon Barang Keluar Bahan Pembantu per SPK / Line (Aditif Cling kg Sinkron Waste Theory)"],
    "page-ppic-aux": ["PPIC — Bahan Pembantu Stock", "Saldo Aktual Bahan Pembantu (Cling, Core, Karton)"],
    "page-ppic-aux-carton": ["PPIC — Database Karton & Barcode", "Label Karton Isi 1–6 Roll per Produk Katalog • Sinkron Scanner SJ FG"],
    "page-ppic-fg-sj": ["PPIC — SJ FG", "Auto-Scan Barcode Karton (Validasi Produk & Anti-Stok Minus) & Cetak Surat Jalan NCR 3 Lapis"],
    "page-ppic-fg": ["PPIC — FG Stock", "Pending ACC Roll Produksi (Selisih Auto-Reschedule) & Persediaan Aktual Finish Good"],
    "page-ppic-tech-bbm": ["PPIC — BBM Gutek", "Bon Barang Masuk Gudang Teknik (Auto-Tambah Stock Gutek • Print Bon)"],
    "page-ppic-tech-bbk": ["PPIC — BBK Gutek", "Bon Barang Keluar Gudang Teknik per Mesin / Line (Potong Stock Gutek • Print Bon)"],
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
  "page-ppic-rm-bbm": "PPIC",
  "page-ppic-rm-bbk": "PPIC",
  "page-ppic-rm": "PPIC",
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
  if (target === "page-ppic-rm-bbm") renderWhTxPage("rm", "BBM");
  if (target === "page-ppic-rm-bbk") renderWhTxPage("rm", "BBK");
  if (target === "page-ppic-rm") renderPpicInventoryPage("rm");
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
  { category: "HG", name: "HG-01. Standard Hand Wrap (17–20 µm)", thickness: 17, lineSpeed: 150, matrix: { c4: [0.85, 0.85, 0.90], mlldpe: [0.10, 0.15, 0.10], cling: [0.05, 0.00, 0.00], filler: [0.00, 0.00, 0.00] } },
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

const PRODUCT_CATALOG = [
  "HG-01. Standard Hand Wrap (17–20 µm)",
  "HG-03. Thin Down-Gauge Hand (10–12 µm)",
  "MG-01. Standard Machine Wrap 150–200% (20–23 µm)",
  "MG-02. Power Pre-Stretch 250% (20–23 µm)",
  "EC-01. Economy Filler 10% Core (17–20 µm)",
  "HG-05. Baby Roll / Bundling Hand (15 µm)"
];

function getDefaultStdRollsForCategory(catCode) {
  return String(catCode || "HG").toUpperCase() === "MG" ? 3 : 6;
}

function makeCartonPrefix(name, fallbackIdx = 1) {
  const codeMatch = String(name || "").match(/^([A-Z]{2,4}-\d{2})/i);
  if (codeMatch) return `SPS-${codeMatch[1].toUpperCase().replace(/[^A-Z0-9]/g, "")}`;
  const clean = String(name || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  const m = parseMicronFromProduct(name);
  return `SPS-${clean.slice(0, 4) || ("P" + fallbackIdx)}${m}`;
}

function buildDefaultCartonDb() {
  const names = new Set([...PRODUCT_CATALOG, ...MARKET_FORMULA_PRESETS.map((p) => p.name)]);
  const usedPrefix = new Set();
  const list = [];
  let idx = 1;
  names.forEach((prodName) => {
    const cat = inferCategoryFromName(prodName);
    const stdRolls = getDefaultStdRollsForCategory(cat);
    let prefix = makeCartonPrefix(prodName, idx);
    while (usedPrefix.has(prefix)) { prefix = `${prefix}${idx}`; }
    usedPrefix.add(prefix);
    const nettPerRoll = cat === "MG" ? 15.0 : prodName.toLowerCase().includes("baby") ? 0.95 : 2.0;
    list.push({ id: prefix, prefix, category: cat, product: prodName, stdRolls, nettPerRoll, updatedAt: idx });
    idx++;
  });
  return list;
}

const DEFAULT_PACKAGING_BY_PRODUCT = {
  "HG-01. Standard Hand Wrap (17–20 µm)": { rollsPerCarton: 6, cartonPrice: 12000, corePrice: 2200, deliveryRollsMo: 18000 },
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
  { id: "SPK-1229-01", spk: "SPK-1229-01", poDate: "2026-12-29", dueDate: "2027-01-11", customer: "CVT - PT. Sun Paper Source", category: "HG", product: "HG-01. Standard Hand Wrap (17–20 µm)", layer: "3L", specMode: "length", micron: 12, width: 500, length: 300, qtyRolls: 1800, grossRoll: 2.15, coreRoll: 0.5, readyFgRolls: 0, needProdRolls: 1800, status: "FULL — SENT TO PPIC", isCanceled: false, notes: "PO Marketing (Full Prod 1.800 Roll)", updatedAt: 1 }
];

const DEFAULT_JOB_ORDERS = [
  { id: "SPK-1229-01", spk: "SPK-1229-01", poDate: "2026-12-29", customer: "CVT - PT. Sun Paper Source", category: "HG", product: "HG-01. Standard Hand Wrap (17–20 µm)", layer: "3L", line: "Line 1", specMode: "length", micron: 12, width: 500, length: 300, orderRolls: 1800, fgReadyRolls: 0, qtyRolls: 1800, grossRoll: 2.15, coreRoll: 0.5, plannedShifts: 4, minShifts: 4, scheduleDate: "2027-01-04", scheduleShift: 1, finishDate: "2027-01-05", finishShift: 1, dueDate: "2027-01-11", priorityOrder: 1, isScheduled: true, isCanceled: false, source: "MARKETING", notes: "PO Marketing (Full Prod 1.800 Roll)", updatedAt: 1 }
];

const DEFAULT_WASTE_THEORY = [];

const DEFAULT_INVENTORY = [
  { id: "rm__RM-C4-01", type: "rm", code: "RM-C4-01", name: "LLDPE C4 (Butene)", category: "Base Resin", supplier: "PT Chandra Asri", qty: 10000, unit: "kg", minStock: 3000, price: 17500, updatedAt: 1 },
  { id: "rm__RM-ML-01", type: "rm", code: "RM-ML-01", name: "mLLDPE (Metallocene)", category: "Elastic & Puncture", supplier: "ExxonMobil", qty: 5000, unit: "kg", minStock: 1500, price: 21500, updatedAt: 2 },
  { id: "rm__RM-FL-01", type: "rm", code: "RM-FL-01", name: "Filler CaCO3 / Oxo-Bio", category: "Filler Economy", supplier: "PT Mineral Jaya", qty: 1000, unit: "kg", minStock: 500, price: 9500, updatedAt: 3 },
  { id: "aux__AUX-CL-01", type: "aux", code: "AUX-CL-01", name: "Cling Masterbatch / PIB", category: "Additive Film", supplier: "PT Poly Additif", qty: 500, unit: "kg", minStock: 150, price: 24500, updatedAt: 4 },
  { id: "aux__AUX-CR-01", type: "aux", code: "AUX-CR-01", name: "Paper Core 3\" (Hand Roll 0.5kg)", category: "Paper Core", supplier: "PT Core Indo", qty: 9200, unit: "pcs", minStock: 3000, price: 2200, updatedAt: 5 },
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
  const m = String(productName || "").match(/(\d+(?:\.\d+)?)\s*(?:µm|um|mikron|micron)/i);
  return m ? Math.round(parseFloat(m[1])) : 17;
}

/* EFFECTIVE-DATE PRICE SNAPSHOT HELPERS */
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

/* CUSTOMER MARGIN (ADMIN ONLY) */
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

/* PPIC CUSTOMER ADDRESS DATABASE */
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
  const prefix = String(item?.prefix || item?.id || makeCartonPrefix(product)).trim().toUpperCase().replace(/[^A-Z0-9\-]/g, "");
  const id = String(item?.id || prefix);
  const stdRolls = Math.max(1, parseInt(item?.stdRolls, 10) || getDefaultStdRollsForCategory(category));
  const nettPerRoll = Math.max(0.05, Number(item?.nettPerRoll) || (category === "MG" ? 15.0 : 2.0));
  return { _id: item?._id || makeSafeDocId(id), id, prefix, category, product, stdRolls, nettPerRoll, updatedAt: Number(item?.updatedAt) || Date.now() };
}

function getCartonRollTiers(stdRolls = 6) {
  const tiers = [1, 2, 3, 4, 5, 6];
  const s = Math.max(1, parseInt(stdRolls, 10) || 6);
  if (s > 6 && !tiers.includes(s)) tiers.push(s);
  return tiers;
}

function makeCartonRollBarcode(prefix, rollsCount) {
  return `${String(prefix || "SPS").trim().toUpperCase()}-${Math.max(1, parseInt(rollsCount, 10) || 1)}R`;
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
        code: makeCartonRollBarcode(ctn.prefix, rolls), prefix: ctn.prefix, product: ctn.product, category: ctn.category,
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
    kwhStart, kwhEnd, kwhReal, coeff: Number(r?.coeff) || 0.45, problem: String(r?.problem || "-"),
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
  const discount = Math.max(0, Number(tx?.discount) || 0);
  const biayaLain = Math.max(0, Number(tx?.biayaLain) || 0);
  const defaultUnit = warehouse === "rm" ? "kg" : "pcs";
  return {
    _id: tx?._id || makeSafeDocId(id), id, warehouse, direction,
    date: String(tx?.date || getLocalTodayStr()).trim(), docNo,
    code: String(tx?.code || "-").trim(), name: String(tx?.name || tx?.code || "-").trim(),
    supplier: String(tx?.supplier || "").trim(),
    alamat: String(tx?.alamat || "").trim(), kota: String(tx?.kota || "").trim(),
    noOp: String(tx?.noOp || "").trim(), noOpb: String(tx?.noOpb || "").trim(), tglJt: String(tx?.tglJt || "").trim(),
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
    product, layer: String(mjo?.layer || "3L").toUpperCase().includes("5") ? "5L" : "3L",
    specMode, micron, width: Number(mjo?.width) || 500, length: Number(mjo?.length) || (micron >= 20 ? 1500 : 300),
    qtyRolls, grossRoll: Number(mjo?.grossRoll) || (micron >= 20 ? 16.0 : 2.5), coreRoll: Number(mjo?.coreRoll) || (micron >= 20 ? 1.2 : 0.5),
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
    product, layer: String(jo?.layer || "3L").toUpperCase().includes("5") ? "5L" : "3L",
    line: String(jo?.line || "Line 1").trim(),
    specMode, micron, width: Number(jo?.width) || 500, length: Number(jo?.length) || (micron >= 20 ? 1500 : 300),
    orderRolls, fgReadyRolls, qtyRolls,
    grossRoll: Number(jo?.grossRoll) || (micron >= 20 ? 16.0 : 2.5), coreRoll: Number(jo?.coreRoll) || (micron >= 20 ? 1.2 : 0.5),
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
   LIVE STOCK LEDGERS, ACTUAL FG ACC & SHIFT KPI METRICS (TARGET/EFF/PERF)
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

/* DYNAMIC TARGET + SHIFT KPI METRICS (TARGET JAM KERJA, EFISIENSI %, PERFORMANCE %) */
function calcDynamicTargetForLog(r) {
  const lineObj = getMachineLineObj(r.line || "Line 1");
  const cfg = state.capacityConfig || { speed: 150, targetPct: 80, lineTargets: {} };
  const lt = cfg.lineTargets?.[lineObj.name] || {};
  const maxSpd = Math.max(10, Number(lineObj.maxSpeed) || 150);
  const maxCap = Math.max(10, Number(lineObj.maxCap) || 350);
  const targetSpd = Math.min(maxSpd, Math.max(10, Number(lt.speed || cfg.speed) || maxSpd));
  const targetPct = Math.min(100, Math.max(10, Number(lt.targetPct || cfg.targetPct) || 80));
  const effWidth = Math.max(500, Number(lineObj.width) || 1500);
  const thickness = Math.max(8, Number(r.thickness) || parseMicronFromProduct(r.product));
  const density = getProductDensityForSpec(r.product, "3L");

  const cap100KgHr = Math.min(maxCap, (targetSpd * 60 * thickness * effWidth * density) / 1000000);
  const targetKgHr = Math.max(10, cap100KgHr * (targetPct / 100));
  const targetShiftKg = targetKgHr * 8;

  const scheduledMin = calcShiftDurationMinutes(r.timeStart, r.timeEnd);
  const scheduledHr = scheduledMin / 60;
  const runtimeMin = Math.max(0, Number(r.runtime) || 0);
  const runtimeHr = runtimeMin / 60;
  const maintDtMin = Math.max(0, Number(r.maintDt) || 0);

  const netPerRoll = Math.max(0.01, (Number(r.gross) || 0) - (Number(r.core) || 0)) || Math.max(0.05, (thickness * (Number(r.width) || 500) * (Number(r.length) || 300) * density) / 1000000);
  const targetRollsPerHr = targetKgHr / netPerRoll;

  const scheduledTargetKg = targetKgHr * scheduledHr;
  const scheduledTargetRolls = scheduledTargetKg / netPerRoll;
  const runtimeTargetKg = targetKgHr * runtimeHr;
  const runtimeTargetRolls = runtimeTargetKg / netPerRoll;

  const actualRolls = Math.max(0, Number(r.qty) || 0);
  const actualNettKg = actualRolls * netPerRoll;

  // Availability = (Jam Pengerjaan Full − Downtime Kerusakan Mesin) ÷ Jam Pengerjaan Full
  const availabilityPct = scheduledMin > 0 ? Math.max(0, (scheduledMin - maintDtMin) / scheduledMin) : 0;
  // Efisiensi = Hasil Aktual ÷ Target Lama Pengerjaan (Jam Kerja Full)
  const efficiencyPct = scheduledTargetRolls > 0 ? actualRolls / scheduledTargetRolls : 0;
  // Performance = Hasil Aktual ÷ (Target kg/jam × Runtime) — tidak menghitung LT & DT
  const performancePct = runtimeTargetKg > 0 ? actualNettKg / runtimeTargetKg : 0;

  return {
    cap100KgHr, targetKgHr, targetRollsPerHr, targetShiftKg, netPerRoll,
    scheduledMin, scheduledHr, runtimeMin, runtimeHr, maintDtMin,
    scheduledTargetKg, scheduledTargetRolls,
    runtimeTargetKg, runtimeTargetRolls,
    propTargetKg: scheduledTargetKg,
    actualRolls, actualNettKg,
    availabilityPct, efficiencyPct, performancePct,
    targetSpd, targetPct
  };
}


function calcOrderRollSpecs(specMode, micron, widthMm, lengthM, grossKgIn, coreKgIn, density = 0.918) {
  const m = Math.max(8, Number(micron) || 17);
  const w = Math.max(50, Number(widthMm) || 500);
  const core = Math.max(0, Number(coreKgIn) || 0);
  if (specMode === "gross") {
    const gross = Math.max(core + 0.05, Number(grossKgIn) || 2.5);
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
  const lineName = lineOverride || jo.line || "Line 1";
  const lineObj = getMachineLineObj(lineName);
  const cfg = state.capacityConfig || { speed: 150, targetPct: 80, hoursDay: 22, daysMonth: 26, lineTargets: {} };
  const lt = cfg.lineTargets?.[lineObj.name] || {};
  const maxSpd = Math.max(10, Number(lineObj.maxSpeed) || 150);
  const maxCap = Math.max(10, Number(lineObj.maxCap) || 350);
  const speed = Math.min(maxSpd, Math.max(10, Number(lt.speed || cfg.speed) || maxSpd));
  const targetPct = Math.min(100, Math.max(10, Number(lt.targetPct || cfg.targetPct) || 80));
  const effWidth = Math.max(500, Number(lineObj.width) || 1500);
  const density = getProductDensityForSpec(jo.product, jo.layer || "3L");
  const thickness = Math.max(8, Number(jo.micron) || parseMicronFromProduct(jo.product));

  const rawCap100 = (speed * 60 * thickness * effWidth * density) / 1000000;
  const cap100 = Math.min(maxCap, rawCap100);
  const targetKgHr = Math.max(10, cap100 * (targetPct / 100));

  const rollSpec = calcOrderRollSpecs(jo.specMode || "length", thickness, jo.width || 500, jo.length || 300, jo.grossRoll || 2.5, jo.coreRoll || 0.5, density);
  const netPerRoll = Math.max(0.05, jo.specMode === "gross" ? ((Number(jo.grossRoll) || 2.5) - (Number(jo.coreRoll) || 0.5)) : rollSpec.nettPerRoll);
  const qtyRolls = rollsOverride !== null ? Math.max(0, Number(rollsOverride) || 0) : Math.max(0, Number(jo.qtyRolls) || 0);
  const totalNettKg = qtyRolls * netPerRoll;
  const estHours = targetKgHr > 0 ? totalNettKg / targetKgHr : 0;
  const minShifts = Math.max(1, Math.ceil(estHours / 8));
  const estDays = +(minShifts / 3).toFixed(1);

  return { lineName, targetKgHr, netPerRoll, totalNettKg, estHours, minShifts, estDays, density };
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
  prodTargets: { manHourKg: 0.015, effPct: 85, wastePct: 1.7, wasteSupPct: 1.0 },
  capacityConfig: {
    speed: 150, targetPct: 80, dieWidth: 1500, hoursDay: 22, daysMonth: 26,
    lineTargets: {
      "Line 1": { speed: 150, targetPct: 80 },
      "Line 2": { speed: 150, targetPct: 80 },
      "Line 3": { speed: 150, targetPct: 80 },
      "Line 4": { speed: 150, targetPct: 80 }
    }
  },
  form3L: {
    category: "HG", recipe: "HG-01. Standard Hand Wrap (17–20 µm)", lineSpeed: 150, output: 210.7,
    dieWidth: 1500, batchKg: 1000, thickness: 12, rollWidth: 500, rollLength: 300, rollCalcMode: "length",
    grossRoll: 2.15, coreWeight: 0.5, targetMargin: 15, vatRate: 11,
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
   app.js (v6) — BAGIAN 2 / 5
   - CLOCK, FORMATTERS, BILINGUAL SWITCHER & OPERATOR SPK PRIORITY QUEUE
   - CATALOG HELPERS & 3-TIER FIRESTORE SYNC / CRUD
   - CUSTOMER ADDRESS CRUD (PPIC) & EFFECTIVE-DATE PRICE SNAPSHOT SYNC
   - EMPIRICAL kWh REAL ENGINE & CORE CALCULATION ENGINES (LAYER A/B/C KG)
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
      spkOptions.set(m.spk, `${m.spk} — ${m.customer} | ${m.product} (Order: ${fmtNum(m.qtyRolls)} R • Sisa Kirim: ${fmtNum(rem)} R)`);
    });
    (state.ppicJobOrders || []).map((j) => normalizeJobOrder(j)).filter((j) => !j.isCanceled && !spkOptions.has(j.spk)).forEach((j) => {
      spkOptions.set(j.spk, `${j.spk} — ${j.customer} | ${j.product} (Target: ${fmtNum(j.qtyRolls)} R)`);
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
   CATALOG & FORMULATION HELPERS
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

async function saveCurrentFormToCatalog(layerKey, customName = null, sourceLabel = "Saved", customCategory = null) {
  const is3L = layerKey === "3L", formObj = is3L ? state.form3L : state.form5L;
  const targetName = (customName || formObj.recipe || "").trim(); if (!targetName) return false;
  const matrixToSave = cloneMatrix(state.modifyUnlocked[layerKey] ? formObj.custom : getCompositionMatrix(layerKey, formObj, formObj.recipe));
  formObj.custom = cloneMatrix(matrixToSave);
  const catCode = String(customCategory || formObj.category || inferCategoryFromName(targetName)).toUpperCase();
  const calc = calcFormulation(layerKey, formObj, formObj.recipe);
  const entry = { id: `${layerKey}|${targetName}`, name: targetName, category: catCode, layerKey, layerLabel: is3L ? "3 Layer (ABC)" : "5 Layer (CABAC)", source: sourceLabel, shares: [...formObj.shares], matrix: matrixToSave, thickness: Number(formObj.thickness) || 17, lineSpeed: Math.min(MAX_LINE_SPEED_MPM, Number(formObj.lineSpeed) || 150), output: Number(calc.output.toFixed(1)), updatedAt: Date.now() };
  state.deletedCatalogIds = state.deletedCatalogIds.filter((id) => id !== entry.id);
  const idx = state.catalog.findIndex((c) => c.id === entry.id);
  if (idx >= 0) state.catalog[idx] = entry; else state.catalog.push(entry);
  formObj.category = catCode; formObj.recipe = targetName; state.modifyUnlocked[layerKey] = false;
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
  ensureValidActiveRecipes(); refreshAllCalculatedViews();
  await writeAuditLog("DELETE", "Formula Catalog", catalogId, `Deleted formula ${item.name} (${item.layerKey})`);
  if (!db) { notifyDeleteSuccess(label + " (Local)"); return true; }
  try { setSyncStatus("Saving..."); await Promise.all([deleteFirestoreDocReliable("formula_catalog", catalogId, item), savePublicConfigToFirebase(label, true)]); setSyncStatus("Firestore Synced"); notifyDeleteSuccess(label); return true; }
  catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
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
  setVal("execTargetManHour", state.prodTargets.manHourKg); setVal("execTargetEff", state.prodTargets.effPct);
  setVal("execTargetWaste", state.prodTargets.wastePct); setVal("execTargetWasteSup", state.prodTargets.wasteSupPct);
  setVal("execTkSpeed", state.capacityConfig.speed); setVal("execTkTargetPct", state.capacityConfig.targetPct);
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
    const thickness = Number(item.thickness) || 17;
    const tempForm = {
      ...baseForm, recipe: item.name,
      shares: Array.isArray(item.shares) && item.shares.length === 3 ? [...item.shares] : [...baseForm.shares],
      custom: cloneMatrix(item.matrix), lineSpeed: speed70, dieWidth: lineObj.width,
      batchKg: 1000, thickness, rollWidth: 500, rollLength: thickness >= 20 ? 1500 : 300,
      rollCalcMode: "length", grossRoll: thickness >= 20 ? 16.0 : 2.5, coreWeight: thickness >= 20 ? 1.2 : 0.5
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
    if (currentUserRole === "ADMIN" && (lLow.includes("machine") || lLow.includes("capacity"))) {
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
  const label = `Excel Upload (${entries.length} Formulas)`, map = new Map(state.catalog.map((c) => [c.id, c]));
  entries.forEach((e) => { state.deletedCatalogIds = state.deletedCatalogIds.filter((id) => id !== e.id); map.set(e.id, { ...e, matrix: cloneMatrix(e.matrix) }); });
  state.catalog = Array.from(map.values()); refreshAllCalculatedViews();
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
  const norm = normalizeCartonDbItem(ctnObj), label = `Karton & Barcode "${norm.prefix}" (${norm.product})`;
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
  const target = state.cartonDb.find((c) => c.id === ctnId), label = target ? `Karton "${target.prefix}"` : ctnId;
  state.cartonDb = state.cartonDb.filter((c) => c.id !== ctnId); refreshAllCalculatedViews();
  await writeAuditLog("DELETE", "Carton & Barcode DB", ctnId, `Deleted carton master ${target?.prefix || ctnId} (${target?.product || ""})`);
  if (!db) { notifyDeleteSuccess(label + " (Local)"); return true; }
  try { setSyncStatus("Saving..."); await deleteFirestoreDocReliable("fg_barcodes", ctnId, target); setSyncStatus("Firestore Synced"); notifyDeleteSuccess(label); return true; }
  catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); return false; }
}

async function syncCartonDbFromFormulaCatalog() {
  const existingProdSet = new Set((state.cartonDb || []).map((c) => c.product.toLowerCase()));
  const usedPrefix = new Set((state.cartonDb || []).map((c) => c.prefix.toUpperCase()));
  const allProducts = getAllKnownProducts();
  const toAdd = [];
  let idx = state.cartonDb.length + 1;

  allProducts.forEach((prodName) => {
    if (existingProdSet.has(prodName.toLowerCase())) return;
    const cat = inferCategoryFromName(prodName);
    let pref = makeCartonPrefix(prodName, idx);
    while (usedPrefix.has(pref)) { pref = `${pref}${idx}`; idx++; }
    usedPrefix.add(pref);
    const stdRolls = getDefaultStdRollsForCategory(cat);
    const nettPerRoll = cat === "MG" ? 15.0 : prodName.toLowerCase().includes("baby") ? 0.95 : 2.0;
    toAdd.push(normalizeCartonDbItem({ id: pref, prefix: pref, category: cat, product: prodName, stdRolls, nettPerRoll, updatedAt: Date.now() + idx }));
    idx++;
  });

  if (!toAdd.length) {
    showToast("success", "Sudah Lengkap", "Semua produk dari Formula Catalog sudah terdaftar di Database Karton & Barcode.");
    return;
  }
  state.cartonDb.push(...toAdd);
  refreshAllCalculatedViews();
  const label = `Sync ${toAdd.length} Produk ke Database Karton & Barcode`;
  if (!db) { notifySaveSuccess(label + " (Local)"); return; }
  try {
    setSyncStatus("Saving...");
    for (let i = 0; i < toAdd.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = db.batch();
      toAdd.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((item) => {
        batch.set(db.collection("fg_barcodes").doc(makeSafeDocId(item.id)), sanitizeForFirestore({ ...item, isCartonMaster: true, updatedBy: SESSION_CLIENT_ID }), { merge: true });
      });
      await writeWithTimeout(batch.commit());
    }
    setSyncStatus("Firestore Synced"); notifySaveSuccess(label);
  } catch (err) { console.error(err); setSyncStatus("Firestore Save Error"); notifySaveError(label, getFirebaseErrorReason(err)); }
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
  const label = `${sourceTag} Upload ${dir} ${wh.toUpperCase()} (${clean.length} items)`;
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
        rows.sort((a, b) => (a.category || "").localeCompare(b.category || "") || (a.product || "").localeCompare(b.product || ""));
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
   CORE CALCULATION ENGINES — EMPIRICAL REAL kWh, LAYER BREAKDOWN & COSTING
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
  const m = Math.round(Number(micron) || 17);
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
    const avgNetRollKg = drInfo.rolls > 0 ? drInfo.nettKg / drInfo.rolls : 2.0;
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
    const matchedPack = drCtx.packagingRows.find((p) => p.product === prodKey) || drCtx.packagingRows.find((p) => parseMicronFromProduct(p.product) === Math.round(Number(activeFormObj.thickness) || 17));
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
  let totQty = 0, totNett = 0, totTarget = 0, totRuntimeTarget = 0, totRun = 0, totScheduledMin = 0, totWaste = 0, totWasteSupport = 0, totKwh = 0, totManHours = 0;
  let ltProc = 0, ltCo = 0, dtMaint = 0, dtOther = 0, allLtProc = 0, allLtCo = 0, allDtMaint = 0, allDtOther = 0, allNett = 0;

  allRows.forEach((r) => {
    allNett += Math.max(0, ((Number(r.gross) || 0) - (Number(r.core) || 0)) * (Number(r.qty) || 0));
    allLtProc += Number(r.procLt) || 0; allLtCo += Number(r.coLt) || 0; allDtMaint += Number(r.maintDt) || 0; allDtOther += (Number(r.ordDt) || 0) + (Number(r.mpDt) || 0) + (Number(r.extDt) || 0);
  });

  const prodMap = {}, lineMap = { "Line 1": { nett: 0, target: 0, kwh: 0, manHours: 0 }, "Line 2": { nett: 0, target: 0, kwh: 0, manHours: 0 }, "Line 3": { nett: 0, target: 0, kwh: 0, manHours: 0 }, "Line 4": { nett: 0, target: 0, kwh: 0, manHours: 0 } };
  const shiftMap = { 1: { shift: 1, coords: new Set(), logs: 0, nett: 0, target: 0, waste: 0, runtime: 0, manHours: 0 }, 2: { shift: 2, coords: new Set(), logs: 0, nett: 0, target: 0, waste: 0, runtime: 0, manHours: 0 }, 3: { shift: 3, coords: new Set(), logs: 0, nett: 0, target: 0, waste: 0, runtime: 0, manHours: 0 } };
  const opMap = {};

  filtered.forEach((raw) => {
    const r = normalizeDailyReport(raw), nett = Math.max(0, (r.gross - r.core) * r.qty), runtime = r.runtime;
    const dyn = calcDynamicTargetForLog(r);
    const dynTarget = dyn.scheduledTargetKg;
    const kwh = getLogPowerKwh(r, empStats).effectiveKwh, mh = calcLogManHours(r);

    totQty += r.qty; totNett += nett; totTarget += dynTarget; totRuntimeTarget += dyn.runtimeTargetKg;
    totRun += runtime; totScheduledMin += dyn.scheduledMin; totWaste += r.waste; totWasteSupport += r.wasteSupport; totKwh += kwh; totManHours += mh;
    ltProc += r.procLt; ltCo += r.coLt; dtMaint += r.maintDt; dtOther += r.ordDt + r.mpDt + r.extDt;
    if (r.product) {
      if (!prodMap[r.product]) prodMap[r.product] = { qty: 0, nett: 0, runtime: 0, target: 0, waste: 0, wasteSupport: 0, kwh: 0, manHours: 0 };
      const pm = prodMap[r.product];
      pm.qty += r.qty; pm.nett += nett; pm.runtime += runtime; pm.target += dynTarget; pm.waste += r.waste; pm.wasteSupport += r.wasteSupport; pm.kwh += kwh; pm.manHours += mh;
    }
    if (r.line) {
      if (!lineMap[r.line]) lineMap[r.line] = { nett: 0, target: 0, kwh: 0, manHours: 0 };
      lineMap[r.line].nett += nett; lineMap[r.line].target += dynTarget; lineMap[r.line].kwh += kwh; lineMap[r.line].manHours += mh;
    }
    const sObj = shiftMap[r.shift] || (shiftMap[r.shift] = { shift: r.shift, coords: new Set(), logs: 0, nett: 0, target: 0, waste: 0, runtime: 0, manHours: 0 });
    if (r.coord && r.coord !== "-") sObj.coords.add(r.coord);
    sObj.logs += 1; sObj.nett += nett; sObj.target += dynTarget; sObj.waste += r.waste; sObj.runtime += runtime; sObj.manHours += mh;

    const ops = Array.isArray(r.operators) && r.operators.length ? r.operators : ["-"], shareDiv = ops.length, shiftKey = `${r.date}|${r.line}|S${r.shift}`;
    ops.forEach((opName) => {
      if (!opName || opName === "-") return;
      if (!opMap[opName]) opMap[opName] = { name: opName, shiftKeys: new Set(), nett: 0, target: 0, waste: 0, manHours: 0 };
      opMap[opName].shiftKeys.add(shiftKey); opMap[opName].nett += nett / shareDiv; opMap[opName].target += dynTarget / shareDiv; opMap[opName].waste += r.waste / shareDiv; opMap[opName].manHours += mh / shareDiv;
    });
  });

  const totalDt = dtMaint + dtOther, totalScheduled = Math.max(totScheduledMin, totRun + ltProc + ltCo + totalDt);
  const availability = totalScheduled > 0 ? Math.max(0, (totalScheduled - dtMaint) / totalScheduled) : 0;
  const eff = totTarget > 0 ? totNett / totTarget : 0;
  const perf = totRuntimeTarget > 0 ? totNett / totRuntimeTarget : 0;
  const wastePct = (totNett + totWaste) > 0 ? totWaste / (totNett + totWaste) : 0;
  const wasteSupPct = (totQty + totWasteSupport) > 0 ? totWasteSupport / (totQty + totWasteSupport) : 0;
  const kwhPerTon = totNett > 0 ? totKwh / (totNett / 1000) : 0, manHourPerKg = totNett > 0 ? totManHours / totNett : 0, kgPerManHour = totManHours > 0 ? totNett / totManHours : 0;

  const shiftRows = Object.values(shiftMap).map((s) => ({ shift: s.shift, label: `Shift ${s.shift}`, coord: Array.from(s.coords).join(", ") || "—", logs: s.logs, nett: s.nett, target: s.target, eff: s.target > 0 ? s.nett / s.target : 0, wastePct: (s.nett + s.waste) > 0 ? s.waste / (s.nett + s.waste) : 0, manHourPerKg: s.nett > 0 ? s.manHours / s.nett : 0 })).filter((s) => s.logs > 0);
  const opRows = Object.values(opMap).map((o) => ({ name: o.name, shifts: o.shiftKeys.size, nett: o.nett, avgPerShift: o.shiftKeys.size > 0 ? o.nett / o.shiftKeys.size : 0, eff: o.target > 0 ? o.nett / o.target : 0, wastePct: (o.nett + o.waste) > 0 ? o.waste / (o.nett + o.waste) : 0, manHourPerKg: o.nett > 0 ? o.manHours / o.nett : 0 })).sort((a, b) => b.nett - a.nett);

  return { totQty, totNett, allNett, totTarget, totRuntimeTarget, totRun, totScheduledMin: totalScheduled, totWaste, totWasteSupport, wasteSupPct, totKwh, totManHours, manHourPerKg, kgPerManHour, totalDt, totalScheduled, availability, eff, perf, wastePct, kwhPerTon, ltProc, ltCo, dtMaint, dtOther, allLtProc, allLtCo, allDtMaint, allDtOther, prodMap, lineMap, shiftRows, opRows };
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
  const lk = jo.layer === "5L" ? "5L" : "3L", allCat = getAllCatalogCalculations();
  const matched = findCatalogMatchForProduct(jo.product, lk);
  const found = matched ? allCat.find((c) => c.id === matched.id) : allCat[0];
  return found ? found.calc.wMap : { c4: 0.85, mlldpe: 0.1375, cling: 0.0125, filler: 0.0 };
}

function computePpicMrp() {
  const wtPct = Math.min(0.45, Math.max(0, getGlobalWasteTheoryPct()));
  const wasteFactor = wtPct < 0.99 ? (1 / (1 - wtPct)) : 1;
  const demand = { c4: 0, mlldpe: 0, cling: 0, filler: 0, core: 0, carton: 0 };
  (state.ppicJobOrders || []).forEach((rawJo) => {
    const jo = normalizeJobOrder(rawJo), info = computeJobOrderStatus(jo);
    if (jo.isCanceled || info.status === "COMPLETED" || info.shortageRolls <= 0) return;
    const netPerRoll = Math.max(0.2, (jo.grossRoll || 2.5) - (jo.coreRoll || 0.5)), filmKg = info.shortageRolls * netPerRoll * wasteFactor;
    const w = getFormulaWeightsForJo(jo);
    demand.c4 += filmKg * (w.c4 || 0); demand.mlldpe += filmKg * (w.mlldpe || 0); demand.cling += filmKg * (w.cling || 0); demand.filler += filmKg * (w.filler || 0);
    demand.core += info.shortageRolls;
    const ctnCfg = (state.cartonDb || []).find((c) => c.product.toLowerCase() === String(jo.product || "").toLowerCase());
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
  const netPerRoll = Math.max(0.2, (jo.grossRoll || 2.5) - (jo.coreRoll || 0.5));
  const filmKg = info.shortageRolls * netPerRoll * wasteFactor, w = getFormulaWeightsForJo(jo);
  const ctnCfg = (state.cartonDb || []).find((c) => c.product.toLowerCase() === String(jo.product || "").toLowerCase());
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

function computeMarketingCalc() {
  const customer = document.getElementById("mktCustomer")?.value || "DEFAULT";
  const layerKey = document.getElementById("mktLayer")?.value || "3L";
  const lineName = document.getElementById("mktLine")?.value || "Line 1";
  const lineObj = getMachineLineObj(lineName);
  const recipe = document.getElementById("mktRecipe")?.value || getRecipesForLayer(layerKey)[0] || "";
  const batchKg = Math.max(50, parseFloat(document.getElementById("mktBatchKg")?.value) || 1000);
  const thickness = Math.max(8, parseFloat(document.getElementById("mktThickness")?.value) || 17);
  const rollWidth = Math.max(50, parseFloat(document.getElementById("mktRollWidth")?.value) || 500);
  const rollCalcMode = document.getElementById("mktRollCalcMode")?.value || "length";
  const rollLength = Math.max(50, parseFloat(document.getElementById("mktRollLength")?.value) || 300);
  const grossRollIn = Math.max(0.2, parseFloat(document.getElementById("mktGrossRoll")?.value) || 2.5);
  const coreWeight = Math.max(0, parseFloat(document.getElementById("mktCoreWeight")?.value) || 0.5);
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
   app.js (v6) — BAGIAN 3 / 5
   - EXECUTIVE PRODUCTION TARGET & EMPIRICAL ELECTRICITY COST
   - PRODUCTION DASHBOARD (EFISIENSI JAM KERJA & PERFORMANCE RUNTIME)
   - CAPACITY TARGET, SPEC MACHINE & FORMULATION SIMULATION 3L/5L
   - KALKULATOR BON MATERIAL PER LAYER (A, B, C) + TOTAL WAJIB BON
   - JO MARKETING & KALKULATOR MARKETING (TANPA KOMPONEN INTERNAL COSTING)
   - EXECUTIVE CONVERSION COST & PRODUCTION COST (EFFECTIVE-DATE HISTORY)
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
   EXECUTIVE COSTING — PRODUCTION TARGET
============================================================================ */
function renderExecProdTargetPage() {
  const body = document.getElementById("execTkMachineConfigBody");
  if (!body) return;

  const cfg = state.capacityConfig;
  const lines = getMachineLines();
  const hoursDay = Math.min(24, Math.max(1, Number(cfg.hoursDay) || 22));
  const daysMonth = Math.min(31, Math.max(1, Number(cfg.daysMonth) || 26));

  body.innerHTML = lines.map((l, idx) => {
    const lt = cfg.lineTargets?.[l.name] || { speed: cfg.speed || l.maxSpeed || 150, targetPct: cfg.targetPct || 80 };
    const maxSpd = Math.max(10, Number(l.maxSpeed) || 150);
    const maxCap = Math.max(10, Number(l.maxCap) || 350);
    const spd = Math.min(maxSpd, Math.max(10, Number(lt.speed) || cfg.speed || maxSpd));
    const pct = Math.min(100, Math.max(10, Number(lt.targetPct) || cfg.targetPct || 80));
    const cap100 = maxCap * (spd / maxSpd);
    const targetHr = cap100 * (pct / 100);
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
      <td class="num"><input type="number" class="input-table sm" data-line-idx="${idx}" data-line-prop="maxSpeed" value="${maxSpd}" min="10" max="300" step="5" /></td>
      <td class="num"><input type="number" class="input-table sm" data-line-idx="${idx}" data-line-prop="maxCap" value="${maxCap}" min="50" max="1500" step="10" /></td>
      <td class="num"><input type="number" class="input-table sm" data-line-tk="${escapeHtml(l.name)}" data-field="speed" value="${spd}" min="10" max="${maxSpd}" step="5" /></td>
      <td class="num"><input type="number" class="input-table sm" data-line-tk="${escapeHtml(l.name)}" data-field="targetPct" value="${pct}" min="10" max="100" step="1" /></td>
      <td class="num"><strong>${fmtNum(targetHr, 1)}</strong></td>
      <td class="num col-sim-highlight"><strong>${fmtNum(targetMonthTon, 2)}</strong></td>
    </tr>`;
  }).join("");

  body.querySelectorAll("[data-line-prop]").forEach((el) => {
    const idx = parseInt(el.dataset.lineIdx, 10), prop = el.dataset.lineProp;
    const applyProp = () => {
      if (!state.machineLines[idx]) return;
      if (prop === "status" || prop === "model" || prop === "layer") {
        state.machineLines[idx][prop] = el.value.trim();
      } else {
        const val = Math.max(10, parseFloat(el.value) || 10);
        state.machineLines[idx][prop] = val;
        if (prop === "width") state.machineLines[idx].dieWidth = val + 350;
      }
    };
    el.addEventListener("change", () => {
      applyProp();
      renderExecProdTargetPage(); renderDashboard(); renderDailyReport();
      renderTargetKapasitasPage(); renderSpecMachinePage(); renderMarketingCalcPage();
      renderPpicPlanningPage(); updateSimTechnicalOutputs();
      scheduleSaveConfigToFirebase(`Machine Spec ${state.machineLines[idx]?.name || ""}`, false, "public");
    });
  });

  body.querySelectorAll("[data-line-tk]").forEach((el) => {
    const ln = el.dataset.lineTk, field = el.dataset.field;
    const apply = () => {
      if (!state.capacityConfig.lineTargets) state.capacityConfig.lineTargets = {};
      const lineObj = getMachineLineObj(ln);
      if (!state.capacityConfig.lineTargets[ln]) state.capacityConfig.lineTargets[ln] = { speed: state.capacityConfig.speed || lineObj.maxSpeed || 150, targetPct: state.capacityConfig.targetPct || 80 };
      const maxVal = field === "speed" ? (Number(lineObj.maxSpeed) || 300) : 100;
      state.capacityConfig.lineTargets[ln][field] = Math.min(maxVal, Math.max(10, parseFloat(el.value) || 10));
    };
    el.addEventListener("input", () => { apply(); renderTargetKapasitasPage(); renderDashboard(); });
    el.addEventListener("change", () => { apply(); renderExecProdTargetPage(); renderTargetKapasitasPage(); renderDashboard(); renderDailyReport(); renderPpicPlanningPage(); scheduleSaveConfigToFirebase(`Capacity Target ${ln}`, false, "public"); });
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
   PRODUCTION DEPT — 1. DASHBOARD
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
  setText("kpiTargetSub", `${fmtNum(m.totTarget)} kg (Jam Kerja: ${fmtNum(m.totScheduledMin)} mnt)`);
  setText("kpiNett", `${fmtNum(m.totNett / 1000, 2)} Ton`);
  setText("kpiNettSub", `${fmtNum(m.totQty)} Rolls | ${isId ? "Akumulasi" : "Todate"}: ${fmtNum(m.allNett / 1000, 2)} Ton`);

  setText("kpiAvail", fmtPct(m.availability));
  setText("kpiAvailSub", `DT Mesin: ${fmtNum(m.dtMaint)} / ${fmtNum(m.totScheduledMin)} mnt`);
  setText("kpiPerf", fmtPct(m.perf));
  setText("kpiPerfSub", `Runtime: ${fmtNum(m.totRun)} mnt`);
  setText("kpiEff", fmtPct(m.eff));

  setText("kpiWaste", fmtPct(m.wastePct, 2));
  setText("kpiWasteSub", `Resin: ${fmtNum(m.totWaste, 1)} kg | ${isId ? "Pembantu" : "Supporting"}: ${fmtNum(m.totWasteSupport)} pcs (${fmtPct(m.wasteSupPct, 2)})`);
  setText("kpiEnergy", `${fmtNum(m.kwhPerTon, 1)} kWh/T`);
  setText("kpiEnergySub", `Total: ${fmtNum(m.totKwh, 0)} kWh | DT Mesin: ${fmtNum(m.dtMaint)} mnt`);
  setText("kpiManHour", `${fmtNum(m.manHourPerKg, 4)} MH/kg`);
  setText("kpiManHourSub", `Total: ${fmtNum(m.totManHours, 1)} Man-Hours | ${fmtNum(m.kgPerManHour, 1)} kg/MH`);

  const tMh = Math.max(0.0001, Number(state.prodTargets?.manHourKg) || 0.015);
  const tEff = Math.max(1, Number(state.prodTargets?.effPct) || 85);
  const tWaste = Math.max(0.01, Number(state.prodTargets?.wastePct) || 1.7);
  const tWasteSup = Math.max(0.01, Number(state.prodTargets?.wasteSupPct) || 1.0);
  const hasData = m.totNett > 0;

  setText("dashTargetManHourVal", `${fmtNum(tMh, 3)} MH/kg`);
  setText("dashTargetManHourActual", `${actLbl}: ${fmtNum(m.manHourPerKg, 4)} MH/kg (${fmtNum(m.kgPerManHour, 1)} kg/MH)`);
  setBadge("dashTargetManHourStatus", !hasData || m.manHourPerKg <= tMh, hasData ? "ON TARGET" : "NO DATA", "OVER");

  setText("dashTargetEffVal", `${fmtNum(tEff, 1)}%`);
  setText("dashTargetEffActual", `${actLbl}: ${fmtPct(m.eff)} (vs Jam Kerja)`);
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
          const d = m.prodMap[name], pEff = d.target > 0 ? d.nett / d.target : 0;
          const pWaste = (d.nett + d.waste) > 0 ? d.waste / (d.nett + d.waste) : 0;
          const pMhKg = d.nett > 0 ? d.manHours / d.nett : 0;
          const effClass = pEff >= (tEff / 100) ? "pill-success" : pEff >= 0.75 ? "pill-warning" : "pill-danger";
          return `<tr><td><strong>${escapeHtml(name)}</strong></td><td class="num">${fmtNum(d.qty)}</td><td class="num">${fmtNum(d.target)}</td><td class="num"><strong>${fmtNum(d.nett)}</strong></td><td class="num">${fmtNum(d.nett / 1000, 2)}</td><td class="num">${fmtNum(d.runtime)}</td><td class="num"><span class="pill ${effClass}">${fmtPct(pEff)}</span></td><td class="num">${fmtPct(pWaste, 2)}</td><td class="num">${fmtNum(d.wasteSupport)}</td><td class="num">${fmtNum(d.kwh, 1)}</td><td class="num col-sim-highlight">${fmtNum(pMhKg, 4)}</td></tr>`;
        }).join("");
  }
  const prodFoot = document.getElementById("dashProductFoot");
  if (prodFoot) prodFoot.innerHTML = `<tr><td>TOTAL ${lineFilter === "ALL" ? "ALL LINES" : escapeHtml(lineFilter.toUpperCase())}</td><td class="num">${fmtNum(m.totQty)}</td><td class="num">${fmtNum(m.totTarget)}</td><td class="num">${fmtNum(m.totNett)}</td><td class="num">${fmtNum(m.totNett / 1000, 2)}</td><td class="num">${fmtNum(m.totRun)}</td><td class="num">${fmtPct(m.eff)}</td><td class="num">${fmtPct(m.wastePct, 2)}</td><td class="num">${fmtNum(m.totWasteSupport)}</td><td class="num">${fmtNum(m.totKwh, 1)}</td><td class="num col-sim-highlight">${fmtNum(m.manHourPerKg, 4)}</td></tr>`;

  const machBody = document.getElementById("dashMachineBody");
  if (machBody) machBody.innerHTML = Object.entries(m.lineMap).map(([ln, v]) => `<tr><td><strong>${escapeHtml(ln)}</strong></td><td class="num">${fmtNum(v.nett / 1000, 2)}</td><td class="num">${fmtNum(v.target / 1000, 2)}</td><td class="num">${fmtPct(v.target > 0 ? v.nett / v.target : 0)}</td><td class="num">${fmtNum(v.kwh, 0)}</td><td class="num"><strong>${fmtNum(v.nett > 0 ? v.manHours / v.nett : 0, 4)}</strong></td></tr>`).join("");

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
  const effs = productKeys.map((p) => (m.prodMap[p].target > 0 ? +((m.prodMap[p].nett / m.prodMap[p].target) * 100).toFixed(1) : 0));

  const c1 = document.getElementById("chartTargetActual");
  if (c1) { if (chartTargetActual) chartTargetActual.destroy(); chartTargetActual = new Chart(c1, { type: "bar", data: { labels: shortLabels, datasets: [{ label: "Target (kg)", data: targets, backgroundColor: "#e3a7b8", borderRadius: 6 }, { label: "Actual Nett (kg)", data: actuals, backgroundColor: "#7a1735", borderRadius: 6 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } }, scales: { y: { beginAtZero: true }, x: { grid: { display: false } } } } }); }
  const c2 = document.getElementById("chartEfficiency");
  if (c2) { if (chartEfficiency) chartEfficiency.destroy(); chartEfficiency = new Chart(c2, { type: "bar", data: { labels: shortLabels, datasets: [{ label: "Efficiency (%)", data: effs, backgroundColor: effs.map((v) => (v >= 90 ? "#0d7a6f" : v >= 75 ? "#9e2247" : "#b45309")), borderRadius: 6 }] }, options: { indexAxis: "y", responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, max: 130 }, y: { grid: { display: false } } } } }); }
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
  const lineObj = getMachineLineObj(lineName);
  const cfg = state.capacityConfig || { speed: 150, targetPct: 80, hoursDay: 22, daysMonth: 26, lineTargets: {} };
  const lineOverride = cfg.lineTargets?.[lineObj.name] || {};

  const maxSpeed = Math.max(10, Number(lineObj.maxSpeed) || 150);
  const maxCap = Math.max(10, Number(lineObj.maxCap) || 350);
  const speed = Math.min(maxSpeed, Math.max(10, Number(lineOverride.speed || cfg.speed) || maxSpeed));
  const targetPct = Math.min(100, Math.max(10, Number(lineOverride.targetPct || cfg.targetPct) || 80));
  const targetFactor = targetPct / 100;
  const effWidth = Math.max(500, Number(lineObj.width) || 1500);
  const hoursDay = Math.min(24, Math.max(1, Number(cfg.hoursDay) || 22));
  const daysMonth = Math.min(31, Math.max(1, Number(cfg.daysMonth) || 26));
  const catFilter = document.getElementById("tkCategoryFilter")?.value || "ALL";
  const layerFilter = document.getElementById("tkLayerFilter")?.value || "ALL";
  const q = (document.getElementById("tkSearch")?.value || "").trim().toLowerCase();

  const productRows = getAllCatalogCalculations()
    .filter((d) => (catFilter === "ALL" || d.category === catFilter) && (layerFilter === "ALL" || d.layerKey === layerFilter) && (!q || d.name.toLowerCase().includes(q) || d.category.toLowerCase().includes(q)))
    .map((d) => {
      const thickness = Number(d.thickness || d.calc?.form?.thickness || 17);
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
  setText("tkKpiTargetLabel", `${isId ? "Target Kapasitas" : "Target Capacity"} (${fmtNum(d.targetPct)}%)`);
  setText("tkColTargetHr", `Target ${fmtNum(d.targetPct)}% (kg/h)`);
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
          <td class="num"><span class="pill pill-burgundy">${fmtNum(r.targetPct)}%</span></td>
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
  const l = getMachineLineObj(lineName);
  const isId = state.lang === "id";
  const cfg = state.capacityConfig || {};
  const lt = cfg.lineTargets?.[l.name] || { speed: cfg.speed || l.maxSpeed || 150, targetPct: cfg.targetPct || 80 };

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
    [isId ? "Kecepatan & Kapasitas" : "Speed & Capacity", isId ? "Max Speed / Max Kapasitas" : "Max Speed / Max Capacity", `${fmtNum(l.maxSpeed)} m/min • ${fmtNum(l.maxCap)} kg/hr`, `${isId ? "Target Acuan" : "Target Ref"}: ${fmtNum(lt.speed)} m/min (${fmtNum(lt.targetPct)}%)`],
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
  const inputRolls = Math.max(1, parseInt(document.getElementById("simBonOrderRolls")?.value, 10) || 1800);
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
    const sacks = bonKg / 25;
    const matched = matchInventoryItemForMaterial(it.key);
    const stockKg = matched.reduce((s, x) => s + (Number(x.actualQty) || 0), 0);
    return {
      key: it.key, kind: "RESIN", name: it.name, ratioText: fmtPct(pct, 1),
      aPct: it.a || 0, bPct: it.b || 0, cPct: it.c || 0,
      bonKgA, bonKgB, bonKgC,
      nettVal: nettKg, bonVal: bonKg, unit: "kg",
      packText: bonKg > 0 ? `${fmtNum(sacks, 1)} Sak (25 kg)` : "0 Sak",
      stockVal: stockKg, enough: bonKg <= 0 || stockKg >= bonKg
    };
  });

  const coreStock = matchInventoryItemForMaterial("core").reduce((s, x) => s + (Number(x.actualQty) || 0), 0);
  const cartonStock = matchInventoryItemForMaterial("carton").reduce((s, x) => s + (Number(x.actualQty) || 0), 0);

  const supportRows = [
    { key: "core", kind: "SUPPORT", name: `Paper Core (${fmtNum(formObj.coreWeight, 2)} kg/Roll)`, ratioText: "1 pcs / Roll", bonKgA: null, bonKgB: null, bonKgC: null, nettVal: totalCorePcs, bonVal: totalCorePcs, unit: "pcs", packText: `${fmtNum(totalCorePcs)} pcs`, stockVal: coreStock, enough: coreStock >= totalCorePcs },
    { key: "carton", kind: "SUPPORT", name: `Karton Box (Isi ${rollsPerCarton} Roll/Karton)`, ratioText: `1 Box / ${rollsPerCarton} Rolls`, bonKgA: null, bonKgB: null, bonKgC: null, nettVal: totalCartonPcs, bonVal: totalCartonPcs, unit: "pcs", packText: `${fmtNum(totalCartonPcs)} Box`, stockVal: cartonStock, enough: cartonStock >= totalCartonPcs }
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
      <td class="num">${fmtNum(bon.totalResinBonKg / 25, 1)} Sak</td>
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
  lines.push(`*Total Bon Resin:* ${fmtNum(bon.totalResinBonKg, 1)} kg (${fmtNum(bon.totalResinBonKg / 25, 1)} Sak)`);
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
            <p class="muted">Pilih Kategori Produk (Hand / Machine / Economy) lalu pilih Tipe Formula (C4 + mLLDPE + Cling + Filler — Tanpa C6)</p>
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
   MARKETING DEPT — 1. JO MARKETING & 2. MARKETING CALCULATOR (CLEAN — NO INTERNAL COSTING)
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
  const micron = parseFloat(document.getElementById("mjoMicron")?.value) || 17;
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
  document.getElementById("mjoGrossRoll").value = norm ? norm.grossRoll : (mVal >= 20 ? 16.2 : 2.5);
  document.getElementById("mjoCoreRoll").value = norm ? norm.coreRoll : (mVal >= 20 ? 1.2 : 0.5);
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
   (EFFECTIVE-DATE HISTORICAL PRICE LOOKUP PER LOG DATE)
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

  document.getElementById("execCrKpiTon").textContent = `${fmtNum(d.totNettKg / 1000, 2)} Ton`;
  document.getElementById("execCrKpiTonSub").textContent = `${fmtNum(d.totRolls)} Rolls | ${fmtNum(d.totLogs)} Logs`;
  document.getElementById("execCrKpiResinCost").textContent = fmtRp(d.totResinWaste);
  document.getElementById("execCrKpiResinSub").textContent = `Avg ${fmtRp(d.totNettKg > 0 ? d.totResinWaste / d.totNettKg : 0)}/kg | Waste Theory: ${fmtPct(d.avgWasteTheoryPct, 2)} (${fmtNum(d.totWasteKg, 1)} kg)`;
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

  document.getElementById("crKpiTon").textContent = `${fmtNum(d.totNettKg / 1000, 2)} Ton`;
  document.getElementById("crKpiTonSub").textContent = `${fmtNum(d.totRolls)} Rolls | ${fmtNum(d.totLogs)} Logs`;
  document.getElementById("crKpiResinCost").textContent = fmtRp(d.totResinWaste);
  document.getElementById("crKpiResinSub").textContent = `Avg ${fmtRp(d.totNettKg > 0 ? d.totResinWaste / d.totNettKg : 0)}/kg | Waste Theory: ${fmtPct(d.avgWasteTheoryPct, 2)} (${fmtNum(d.totWasteKg, 1)} kg)`;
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
   app.js (v6) — BAGIAN 4 / 5
   - AUDIT TRAIL LOG, CUSTOMER MARGIN & PPIC ALAMAT CUSTOMER
   - ALL COST REFERENCE (EFFECTIVE-DATE SNAPSHOT + EMPIRICAL POWER)
   - FORMULA CATALOG + MODAL KALKULATOR LAYER (A, B, C) & BON MATERIAL
   - OPERATOR DAILY REPORT: WAJIB DIISI! ITALIC, TARGET/EFISIENSI/PERFORMANCE,
     MODAL KEBUTUHAN RM & BP SHIFT, REVIEW KONFIRMASI & WA FONNTE
   - PPIC PLANNING, WASTE THEORY & WAREHOUSE BBM/BBK + PRINT BON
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
    !q ||
    cm.customer.toLowerCase().includes(q) ||
    cm.product.toLowerCase().includes(q) ||
    (cm.notes || "").toLowerCase().includes(q)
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
  document.getElementById("customerMarginModalTitle").textContent = norm
    ? (isId ? "Edit Customer Margin" : "Edit Customer Margin")
    : (isId ? "Tambah Customer Margin" : "Add Customer Margin");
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
    !q ||
    c.customer.toLowerCase().includes(q) ||
    (c.alamat || "").toLowerCase().includes(q) ||
    (c.kirimKe || "").toLowerCase().includes(q) ||
    (c.pic || "").toLowerCase().includes(q) ||
    (c.notes || "").toLowerCase().includes(q)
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

  const dEl = document.getElementById("hppEffectiveDate");
  const nEl = document.getElementById("hppSnapshotNote");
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
    if (confirm(`Hapus snapshot harga berlaku mulai ${btn.dataset.delSnap}?`)) {
      await deletePriceSnapshot(btn.dataset.delSnap);
    }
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
   FORMULA CATALOG + MODAL KALKULATOR KEBUTUHAN PER LAYER / SCREW (A, B, C)
============================================================================ */
function renderDatabaseQc() {
  const catFilter = document.getElementById("dbCategoryFilter")?.value || "ALL", layerFilter = document.getElementById("dbLayerFilter")?.value || "ALL", q = (document.getElementById("dbSearch")?.value || "").toLowerCase();
  const rows = getAllCatalogCalculations().filter((d) => (catFilter === "ALL" || d.category === catFilter) && (layerFilter === "ALL" || d.layerLabel === layerFilter) && (!q || d.name.toLowerCase().includes(q) || d.category.toLowerCase().includes(q) || d.layerLabel.toLowerCase().includes(q)));
  document.getElementById("catalogSubtitle").textContent = `${rows.length} ${state.lang === "id" ? "formula standar industri & kustom — klik 'Bon / Layer' untuk menghitung kebutuhan kg per Screw A, B, C & total bon" : "industrial & custom formulas — click 'Bon / Layer' to calculate per-layer kg & material request"}`;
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
          <button type="button" class="btn-info-ghost btn-sm" data-calc-catalog="${escapeHtml(d.id)}" title="Hitung kebutuhan kg Layer A, B, C & Total Bon">Bon / Layer</button>
          <button type="button" class="btn-primary btn-sm" data-load-catalog="${escapeHtml(d.id)}">Load</button>
          <button type="button" class="btn-burgundy-ghost btn-sm" data-rename-catalog="${escapeHtml(d.id)}">Edit</button>
          <button type="button" class="btn-danger-ghost btn-sm" data-delete-catalog="${escapeHtml(d.id)}">Del</button>
        </div></td>
      </tr>`).join("");

  document.querySelectorAll("[data-calc-catalog]").forEach((btn) => btn.addEventListener("click", () => {
    const item = state.catalog.find((c) => c.id === btn.dataset.calcCatalog);
    openUnifiedBonFormulaModal({ source: "CATALOG", catalogItem: item });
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
    showToast("success", "Formula Dimuat", `"${item.name}" siap disimulasikan & dihitung Bon Materialnya.`);
  }));
  document.querySelectorAll("[data-delete-catalog]").forEach((btn) => btn.addEventListener("click", () => openDeleteCatalogModal(btn.dataset.deleteCatalog)));
}

/* ============================================================================
   UNIFIED MODAL — FORMULA SCREW A/B/C & BON MATERIAL (SHIFT INI vs FULL SPK)
============================================================================ */
function openUnifiedBonFormulaModal(opts = {}) {
  const isSpk = opts.source === "SPK";
  let ctx = null;

  if (isSpk) {
    const spk = (document.getElementById("mrSpk")?.value || document.getElementById("mrJobOrder")?.value || "").trim();
    if (!spk) {
      showToast("warning", "SPK Belum Dipilih", "Pilih SPK aktif PPIC terlebih dahulu di bagian 1 agar Formula & Kebutuhan Bon dapat dihitung.");
      return;
    }
    const joRaw = state.ppicJobOrders.find((j) => j.spk === spk);
    const jo = joRaw ? normalizeJobOrder(joRaw) : null;
    const product = jo?.product || (document.getElementById("mrProduct")?.value || PRODUCT_CATALOG[0]);
    const layerKey = jo?.layer || "3L";
    const lineName = document.getElementById("mrLine")?.value || jo?.line || "Line 1";
    const shiftNum = parseInt(document.getElementById("mrShift")?.value, 10) || 1;
    const timeStart = document.getElementById("mrTimeStart")?.value || "07:00";
    const timeEnd = document.getElementById("mrTimeEnd")?.value || "15:00";
    const scheduledMin = calcShiftDurationMinutes(timeStart, timeEnd);
    const scheduledHr = scheduledMin / 60;

    const micron = parseFloat(document.getElementById("mrThickness")?.value) || jo?.micron || parseMicronFromProduct(product);
    const width = parseFloat(document.getElementById("mrWidth")?.value) || jo?.width || 500;
    const length = parseFloat(document.getElementById("mrLength")?.value) || jo?.length || 300;
    const gross = parseFloat(document.getElementById("mrGross")?.value) || jo?.grossRoll || 2.15;
    const core = parseFloat(document.getElementById("mrCore")?.value) || jo?.coreRoll || 0.5;
    const netPerRoll = Math.max(0.05, gross - core);
    const targetSpkRolls = jo ? jo.qtyRolls : (parseInt(document.getElementById("mrTargetRolls")?.value, 10) || 600);

    // Hitung riwayat shift sebelumnya untuk SPK ini
    const editDocId = document.getElementById("mrEditId")?.value || null;
    const prevLogs = (state.dailyReports || [])
      .filter((raw) => String(raw?.spk || "").trim().toUpperCase() === spk.toUpperCase() && (!editDocId || raw._id !== editDocId))
      .map((raw) => normalizeDailyReport(raw));

    let prevRolls = 0, prevNettKg = 0, prevWasteKg = 0, prevWasteSup = 0;
    prevLogs.forEach((r) => {
      prevRolls += r.qty;
      prevNettKg += Math.max(0, (r.gross - r.core) * r.qty);
      prevWasteKg += r.waste;
      prevWasteSup += r.wasteSupport;
    });

    const bbkFilm = getBbkTotalsForSpk(spk);
    const totalBbkFilmKg = bbkFilm.bonRmKg + bbkFilm.bonAuxKg;
    let bbkCorePcs = 0;
    (state.whTransactions || []).forEach((tx) => {
      if (tx.direction === "BBK" && tx.warehouse === "aux" && String(tx.spk || "").trim().toUpperCase() === spk.toUpperCase()) {
        if (String(tx.name || "").toLowerCase().includes("core")) bbkCorePcs += Number(tx.qty) || 0;
      }
    });

    const estLeftoverResinKg = totalBbkFilmKg > 0 ? Math.max(0, +(totalBbkFilmKg - (prevNettKg + prevWasteKg)).toFixed(1)) : 0;
    const estLeftoverCorePcs = bbkCorePcs > 0 ? Math.max(0, Math.round(bbkCorePcs - (prevRolls + prevWasteSup))) : 0;
    const remSpkRolls = Math.max(0, targetSpkRolls - prevRolls) || targetSpkRolls;

    // Hitung kapasitas mesin untuk 1 shift ini
    const dyn = calcDynamicTargetForLog({ line: lineName, product, thickness: micron, width, length, gross, core, timeStart, timeEnd, runtime: scheduledMin, qty: 0 });
    const shiftTargetRolls = Math.max(1, Math.round(dyn.scheduledTargetRolls));
    const shiftMax100Rolls = Math.max(1, Math.round((dyn.cap100KgHr * scheduledHr) / netPerRoll));
    const recommendedShiftRolls = Math.min(remSpkRolls, shiftTargetRolls);
    const recommendedMaxRolls = Math.min(remSpkRolls, shiftMax100Rolls);

    const histWastePct = (prevNettKg + prevWasteKg) > 0
      ? +((prevWasteKg / (prevNettKg + prevWasteKg)) * 100).toFixed(1)
      : +(Math.max(1.0, getGlobalWasteTheoryPct() * 100)).toFixed(1);

    const catalogItem = findCatalogMatchForProduct(product, layerKey) || getAllCatalogCalculations()[0];
    ctx = {
      isSpk: true, spk, customer: jo?.customer || "-", product, layerKey,
      lineName, shiftNum, timeStart, timeEnd, scheduledMin, scheduledHr,
      micron, width, length, gross, core, netPerRoll,
      targetSpkRolls, remSpkRolls,
      prevLogsCount: prevLogs.length, prevRolls, prevNettKg, prevWasteKg, prevWasteSup, totalBbkFilmKg,
      targetKgHr: dyn.targetKgHr, cap100KgHr: dyn.cap100KgHr,
      shiftTargetRolls, shiftMax100Rolls, recommendedShiftRolls, recommendedMaxRolls,
      catalogItem
    };

    activeUbfMode = "shift";
    document.getElementById("ubfModalTitle").textContent = `Formula & Bon Material — ${spk} (${lineName} S${shiftNum})`;
    document.getElementById("ubfActiveRolls").value = String(recommendedShiftRolls);
    document.getElementById("ubfBatchKg").value = String(Math.round(recommendedShiftRolls * netPerRoll));
    document.getElementById("ubfWastePct").value = String(Math.min(20, Math.max(0, histWastePct)));
    document.getElementById("ubfCarryResin").value = String(estLeftoverResinKg);
    document.getElementById("ubfCarryCore").value = String(estLeftoverCorePcs);
    document.getElementById("ubfCarryCarton").value = "0";
  } else {
    const item = opts.catalogItem;
    if (!item) { showToast("warning", "Formula Tidak Ditemukan", "Pilih formula dari Katalog Formula."); return; }
    const product = item.name;
    const layerKey = item.layerKey === "5L" ? "5L" : "3L";
    const lineName = "Line 1";
    const micron = Number(item.thickness) || 17;
    const width = 500;
    const length = micron >= 20 ? 1500 : 300;
    const core = micron >= 20 ? 1.2 : 0.5;
    const dens = getProductDensityForSpec(product, layerKey);
    const netPerRoll = Math.max(0.05, (micron * width * length * dens) / 1000000);
    const gross = +(netPerRoll + core).toFixed(2);
    const dyn = calcDynamicTargetForLog({ line: lineName, product, thickness: micron, width, length, gross, core, timeStart: "07:00", timeEnd: "15:00", runtime: 480, qty: 0 });
    const shiftTargetRolls = Math.max(1, Math.round(dyn.scheduledTargetRolls));
    const shiftMax100Rolls = Math.max(1, Math.round((dyn.cap100KgHr * 8) / netPerRoll));
    const wtDef = +(Math.max(1.0, getGlobalWasteTheoryPct() * 100)).toFixed(1);

    ctx = {
      isSpk: false, spk: "-", customer: "Simulasi Katalog", product, layerKey,
      lineName, shiftNum: 1, timeStart: "07:00", timeEnd: "15:00", scheduledMin: 480, scheduledHr: 8,
      micron, width, length, gross, core, netPerRoll,
      targetSpkRolls: shiftTargetRolls, remSpkRolls: shiftTargetRolls,
      prevLogsCount: 0, prevRolls: 0, prevNettKg: 0, prevWasteKg: 0, prevWasteSup: 0, totalBbkFilmKg: 0,
      targetKgHr: dyn.targetKgHr, cap100KgHr: dyn.cap100KgHr,
      shiftTargetRolls, shiftMax100Rolls, recommendedShiftRolls: shiftTargetRolls, recommendedMaxRolls: shiftMax100Rolls,
      catalogItem: item
    };

    activeUbfMode = "shift";
    document.getElementById("ubfModalTitle").textContent = `Formula & Kalkulator Bon — ${product}`;
    document.getElementById("ubfActiveRolls").value = String(shiftTargetRolls);
    document.getElementById("ubfBatchKg").value = "1000";
    document.getElementById("ubfWastePct").value = String(wtDef);
    document.getElementById("ubfCarryResin").value = "0";
    document.getElementById("ubfCarryCore").value = "0";
    document.getElementById("ubfCarryCarton").value = "0";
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
  const ctx = activeUbfContext;
  const rollsEl = document.getElementById("ubfActiveRolls");
  if (newMode === "shift" && rollsEl) {
    rollsEl.value = String(ctx.recommendedShiftRolls);
  } else if (newMode === "spk" && rollsEl) {
    rollsEl.value = String(ctx.remSpkRolls);
  }
  renderUnifiedBonFormulaModal();
}

function computeUnifiedBonFormulaData() {
  const ctx = activeUbfContext;
  if (!ctx) return null;

  const item = ctx.catalogItem;
  const lk = item?.layerKey === "5L" ? "5L" : "3L";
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
  const netPerRoll = ctx.isSpk
    ? ctx.netPerRoll
    : Math.max(0.05, (micron * width * length * f.density) / 1000000);

  const wastePct = Math.min(25, Math.max(0, parseFloat(document.getElementById("ubfWastePct")?.value) || 0));
  const wasteFactor = wastePct < 99 ? (1 / (1 - wastePct / 100)) : 1;
  const carryResinKg = Math.max(0, parseFloat(document.getElementById("ubfCarryResin")?.value) || 0);
  const carryCorePcs = Math.max(0, parseInt(document.getElementById("ubfCarryCore")?.value, 10) || 0);
  const carryCartonBox = Math.max(0, parseInt(document.getElementById("ubfCarryCarton")?.value, 10) || 0);

  // Recalculate shift capacity if specs edited in Catalog mode
  const dyn = calcDynamicTargetForLog({
    line: ctx.lineName, product: ctx.product, thickness: micron, width, length,
    gross: netPerRoll + ctx.core, core: ctx.core,
    timeStart: ctx.timeStart, timeEnd: ctx.timeEnd, runtime: ctx.scheduledMin, qty: 0
  });
  const shiftTargetRolls = Math.max(1, Math.round(dyn.scheduledTargetRolls));
  const shiftMax100Rolls = Math.max(1, Math.round((dyn.cap100KgHr * ctx.scheduledHr) / netPerRoll));
  ctx.shiftTargetRolls = shiftTargetRolls;
  ctx.shiftMax100Rolls = shiftMax100Rolls;
  ctx.recommendedShiftRolls = ctx.isSpk ? Math.min(ctx.remSpkRolls, shiftTargetRolls) : shiftTargetRolls;
  ctx.recommendedMaxRolls = ctx.isSpk ? Math.min(ctx.remSpkRolls, shiftMax100Rolls) : shiftMax100Rolls;

  // Hitung kebutuhan aktif (sesuai mode: Shift Ini / Full Sisa SPK / Batch kg)
  let activeRolls = 0, activeNettKg = 0;
  if (activeUbfMode === "kg") {
    activeNettKg = Math.max(10, parseFloat(document.getElementById("ubfBatchKg")?.value) || 1000);
    activeRolls = Math.max(1, Math.ceil(activeNettKg / netPerRoll));
  } else {
    activeRolls = Math.max(1, parseInt(document.getElementById("ubfActiveRolls")?.value, 10) || ctx.recommendedShiftRolls);
    activeNettKg = activeRolls * netPerRoll;
  }
  const activeGrossFilmKg = activeNettKg * wasteFactor;

  // Hitung referensi Full Sisa SPK (untuk perbandingan & cadangan gudang)
  const fullSpkRolls = ctx.isSpk ? ctx.remSpkRolls : activeRolls;
  const fullSpkNettKg = fullSpkRolls * netPerRoll;
  const fullSpkGrossFilmKg = fullSpkNettKg * wasteFactor;
  const estTotalShiftsSpk = shiftTargetRolls > 0 ? +(fullSpkRolls / shiftTargetRolls).toFixed(1) : 1;

  const rmRows = f.items.map((it) => {
    const pct = it.weighted || 0;
    const needA = activeGrossFilmKg * (it.fracA || 0);
    const needB = activeGrossFilmKg * (it.fracB || 0);
    const needC = activeGrossFilmKg * (it.fracC || 0);
    const needActive = activeGrossFilmKg * pct;
    const needFullSpk = fullSpkGrossFilmKg * pct;
    const carryShare = carryResinKg * pct;
    const mustBon = Math.max(0, needActive - carryShare);
    const exactSacks = mustBon / 25;
    const roundSacks = mustBon > 0 ? Math.ceil(exactSacks) : 0;
    const roundSacksKg = roundSacks * 25;
    const fullSpkMustBon = Math.max(0, needFullSpk - carryShare);
    const fullSpkRoundSacks = fullSpkMustBon > 0 ? Math.ceil(fullSpkMustBon / 25) : 0;
    const stockKg = matchInventoryItemForMaterial(it.key).reduce((s, x) => s + (Number(x.actualQty) || 0), 0);
    return {
      key: it.key, name: it.name,
      aPct: it.a || 0, bPct: it.b || 0, cPct: it.c || 0, pct,
      needA, needB, needC, needActive, needFullSpk, carryShare,
      mustBon, exactSacks, roundSacks, roundSacksKg,
      fullSpkMustBon, fullSpkRoundSacks,
      stockKg, enough: mustBon <= 0 || stockKg >= mustBon
    };
  });

  const cat = inferCategoryFromName(ctx.product);
  const ctnCfg = (state.cartonDb || []).find((c) => c.product.toLowerCase() === ctx.product.toLowerCase());
  const rollsPerCarton = Math.max(1, Number(ctnCfg?.stdRolls) || getDefaultStdRollsForCategory(cat));

  const coreFullSpk = fullSpkRolls;
  const coreActive = activeRolls;
  const coreMustBon = Math.max(0, coreActive - carryCorePcs);
  const cartonFullSpk = Math.ceil(fullSpkRolls / rollsPerCarton);
  const cartonActive = Math.ceil(activeRolls / rollsPerCarton);
  const cartonMustBon = Math.max(0, cartonActive - carryCartonBox);

  const coreStock = matchInventoryItemForMaterial("core").reduce((s, x) => s + (Number(x.actualQty) || 0), 0);
  const cartonStock = matchInventoryItemForMaterial("carton").reduce((s, x) => s + (Number(x.actualQty) || 0), 0);

  return {
    ctx, lk, shares, f, micron, width, length, netPerRoll, wastePct,
    carryResinKg, carryCorePcs, carryCartonBox,
    dyn, shiftTargetRolls, shiftMax100Rolls,
    activeRolls, activeNettKg, activeGrossFilmKg,
    fullSpkRolls, fullSpkNettKg, fullSpkGrossFilmKg, estTotalShiftsSpk,
    rmRows, rollsPerCarton,
    coreFullSpk, coreActive, coreMustBon, coreStock,
    cartonFullSpk, cartonActive, cartonMustBon, cartonStock,
    totA: rmRows.reduce((s, r) => s + r.needA, 0),
    totB: rmRows.reduce((s, r) => s + r.needB, 0),
    totC: rmRows.reduce((s, r) => s + r.needC, 0),
    totMustBonKg: rmRows.reduce((s, r) => s + r.mustBon, 0),
    totRoundSacks: rmRows.reduce((s, r) => s + r.roundSacks, 0),
    totFullSpkMustBonKg: rmRows.reduce((s, r) => s + r.fullSpkMustBon, 0),
    totFullSpkRoundSacks: rmRows.reduce((s, r) => s + r.fullSpkRoundSacks, 0)
  };
}

function renderUnifiedBonFormulaModal() {
  const d = computeUnifiedBonFormulaData();
  if (!d) return;
  const ctx = d.ctx;
  const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

  // Mode Tabs & Preset Buttons
  document.getElementById("btnUbfModeShift")?.classList.toggle("active", activeUbfMode === "shift");
  document.getElementById("btnUbfModeSpk")?.classList.toggle("active", activeUbfMode === "spk");
  document.getElementById("btnUbfModeKg")?.classList.toggle("active", activeUbfMode === "kg");

  const rWrap = document.getElementById("ubfRollsWrap"), kWrap = document.getElementById("ubfKgWrap");
  if (rWrap) rWrap.style.display = activeUbfMode === "kg" ? "none" : "";
  if (kWrap) kWrap.style.display = activeUbfMode === "kg" ? "" : "none";

  const rollsLbl = document.getElementById("ubfRollsLabel");
  if (rollsLbl) {
    rollsLbl.textContent = activeUbfMode === "shift"
      ? `Target Shift Ini (${fmtNum(ctx.scheduledHr, 1)} jam — Roll)`
      : (ctx.isSpk ? "Full Sisa SPK (Roll)" : "Total Order Simulasi (Roll)");
  }

  const btnTgt = document.getElementById("btnUbfUseTargetCap");
  const btnMax = document.getElementById("btnUbfUseMaxCap");
  if (btnTgt && btnMax) {
    const showPresets = activeUbfMode === "shift";
    btnTgt.style.display = showPresets ? "" : "none";
    btnMax.style.display = showPresets ? "" : "none";
    btnTgt.textContent = `Target Shift (${fmtNum(ctx.recommendedShiftRolls)} R)`;
    btnMax.textContent = `Maks 100% (${fmtNum(ctx.recommendedMaxRolls)} R)`;
  }

  const prevEl = document.getElementById("ubfNettRollPreview");
  if (prevEl) prevEl.value = `${fmtNum(d.netPerRoll, 2)} kg/R`;
  setT("ubfDensityPill", `Density: ${fmtNum(d.f.density, 3)} | Share A/B/C: ${d.shares.map((s) => fmtPct(s, 0)).join("/")}`);

  // Header Summary Box
  const hdr = document.getElementById("ubfHeaderStrip");
  if (hdr) {
    hdr.innerHTML = `<div class="sj-sum-grid">
      <div><small>${ctx.isSpk ? "SPK & Customer:" : "Mode:"}</small> <strong>${ctx.isSpk ? `${escapeHtml(ctx.spk)} — ${escapeHtml(ctx.customer)}` : "Simulasi Katalog Formula"}</strong></div>
      <div><small>Produk &amp; Formula:</small> <strong>${escapeHtml(ctx.product)} (${ctx.layerKey})</strong></div>
      <div><small>Line &amp; Kapasitas Mesin:</small> <strong>${escapeHtml(ctx.lineName)} (Target ${fmtNum(d.dyn.targetKgHr, 1)} kg/j • Maks 100%: ${fmtNum(d.dyn.cap100KgHr, 1)} kg/j)</strong></div>
      <div><small>${ctx.isSpk ? "Progress SPK:" : "Kapasitas 1 Shift (8 jam):"}</small> <strong>${ctx.isSpk ? `Order ${fmtNum(ctx.targetSpkRolls)} R • Jadi ${fmtNum(ctx.prevRolls)} R • Sisa ${fmtNum(ctx.remSpkRolls)} R` : `Target ${fmtNum(d.shiftTargetRolls)} R | Maks 100%: ${fmtNum(d.shiftMax100Rolls)} R`}</strong></div>
    </div>`;
  }

  // 2 Hub Cards
  const activeModeLabel = activeUbfMode === "shift"
    ? `BON SHIFT ${ctx.shiftNum} (${fmtNum(ctx.scheduledHr, 1)} JAM)`
    : activeUbfMode === "spk"
      ? "BON FULL SISA SPK"
      : "BON BATCH KUSTOM";
  setT("ubfHubShiftTitle", activeModeLabel);
  setT("ubfHubShiftBadge", activeUbfMode === "shift" ? `KAPASITAS ${ctx.lineName.toUpperCase()}` : "PERHITUNGAN AKTIF");
  setT("ubfShiftResinVal", `${fmtNum(d.totMustBonKg, 1)} kg`);
  setT("ubfShiftResinSub", `Gudang siapkan ±${fmtNum(d.totRoundSacks)} Sak (${fmtNum(d.totRoundSacks * 25)} kg) • Sisa mesin: ${fmtNum(d.carryResinKg, 1)} kg`);
  setT("ubfShiftRollsVal", `${fmtNum(d.activeRolls)} Roll`);
  setT("ubfShiftBpSub", `Wajib Bon → Core: ${fmtNum(d.coreMustBon)} pcs | Karton: ${fmtNum(d.cartonMustBon)} Box`);

  setT("ubfSpkResinVal", `${fmtNum(d.fullSpkGrossFilmKg, 1)} kg`);
  setT("ubfSpkResinSub", `±${fmtNum(Math.ceil(d.fullSpkGrossFilmKg / 25))} Sak (25 kg) incl. Waste ${fmtNum(d.wastePct, 1)}%`);
  setT("ubfSpkRollsVal", `${fmtNum(d.fullSpkRolls)} Roll`);
  setT("ubfSpkEstSub", `Estimasi ${fmtNum(d.estTotalShiftsSpk, 1)} Shift • Core ${fmtNum(d.coreFullSpk)} | Karton ${fmtNum(d.cartonFullSpk)} Box`);

  // Strip info shift lalu & penjelasan pembatasan 1 shift
  const noteBar = document.getElementById("ubfShiftNoteBar");
  if (noteBar) {
    const capNote = (ctx.isSpk && activeUbfMode === "shift" && ctx.remSpkRolls > d.shiftTargetRolls)
      ? `SPK masih sisa <strong>${fmtNum(ctx.remSpkRolls)} Roll</strong> (±${fmtNum(d.estTotalShiftsSpk, 1)} shift). Kolom <strong>Wajib Bon</strong> di bawah otomatis dibatasi untuk <strong>${fmtNum(d.activeRolls)} Roll (${fmtNum(ctx.scheduledHr, 1)} jam)</strong> agar area mesin tidak menumpuk bahan.`
      : (ctx.prevLogsCount > 0
          ? `Riwayat ${ctx.prevLogsCount} shift lalu: Output ${fmtNum(ctx.prevRolls)} R (${fmtNum(ctx.prevNettKg, 1)} kg) | Waste: ${fmtNum(ctx.prevWasteKg, 1)} kg | BBK Tercatat: ${fmtNum(ctx.totalBbkFilmKg, 1)} kg.`
          : `Angka <strong>Ambil Gudang (Sak)</strong> dibulatkan ke atas per 25 kg/Sak agar operator & gudang tidak perlu menimbang sak eceran.`);
    noteBar.innerHTML = `<span>${capNote}</span><span class="pill pill-info">Waste: ${fmtNum(d.wastePct, 1)}% (${fmtNum(d.activeGrossFilmKg - d.activeNettKg, 1)} kg)</span>`;
  }

  // Tabel 1: Formula Screw A/B/C + Bon RM
  const rmBody = document.getElementById("ubfRmBody"), rmFoot = document.getElementById("ubfRmFoot");
  if (rmBody) {
    rmBody.innerHTML = d.rmRows.map((r) => {
      const isUnused = r.pct <= 0;
      const stHtml = isUnused
        ? `<span class="pill pill-neutral">0%</span>`
        : r.enough
          ? `<span class="pill pill-success">CUKUP (${fmtNum(r.stockKg, 0)} kg)</span>`
          : `<span class="pill pill-danger">KURANG (${fmtNum(r.stockKg, 0)} kg)</span>`;
      const sakCell = r.mustBon > 0
        ? `<strong>${fmtNum(r.roundSacks)} Sak</strong> <span class="text-muted">(${fmtNum(r.roundSacksKg)} kg)</span>`
        : `<span class="text-muted">0 Sak</span>`;
      return `<tr class="${!isUnused && !r.enough ? "row-low-stock" : ""}">
        <td><strong>${escapeHtml(r.name)}</strong></td>
        <td class="num"><span class="text-muted">${fmtPct(r.aPct, 0)}</span> | <strong>${fmtNum(r.needA, 1)}</strong></td>
        <td class="num"><span class="text-muted">${fmtPct(r.bPct, 0)}</span> | <strong>${fmtNum(r.needB, 1)}</strong></td>
        <td class="num"><span class="text-muted">${fmtPct(r.cPct, 0)}</span> | <strong>${fmtNum(r.needC, 1)}</strong></td>
        <td class="num"><span class="pill pill-burgundy">${fmtPct(r.pct, 1)}</span></td>
        <td class="num">${fmtNum(r.needFullSpk, 1)} kg</td>
        <td class="num text-info">${fmtNum(r.carryShare, 1)} kg</td>
        <td class="num col-sim-highlight"><strong>${fmtNum(r.mustBon, 1)} kg</strong></td>
        <td class="num col-sim-highlight">${sakCell}</td>
        <td>${stHtml}</td>
      </tr>`;
    }).join("");
  }
  if (rmFoot) {
    rmFoot.innerHTML = `<tr>
      <td>TOTAL RESIN &amp; ADITIF</td>
      <td class="num"><strong>${fmtNum(d.totA, 1)} kg</strong> (${fmtPct(d.shares[0], 0)})</td>
      <td class="num"><strong>${fmtNum(d.totB, 1)} kg</strong> (${fmtPct(d.shares[1], 0)})</td>
      <td class="num"><strong>${fmtNum(d.totC, 1)} kg</strong> (${fmtPct(d.shares[2], 0)})</td>
      <td class="num">100,0%</td>
      <td class="num">${fmtNum(d.fullSpkGrossFilmKg, 1)} kg</td>
      <td class="num text-info">${fmtNum(d.carryResinKg, 1)} kg</td>
      <td class="num col-sim-highlight"><strong>${fmtNum(d.totMustBonKg, 1)} kg</strong></td>
      <td class="num col-sim-highlight"><strong>${fmtNum(d.totRoundSacks)} Sak (${fmtNum(d.totRoundSacks * 25)} kg)</strong></td>
      <td>—</td>
    </tr>`;
  }

  // Tabel 2: Bon Bahan Pembantu (Core & Karton)
  const bpBody = document.getElementById("ubfBpBody");
  if (bpBody) {
    const bpRows = [
      { name: `Paper Core (${fmtNum(ctx.core, 2)} kg/Roll)`, ref: "1 pcs / Roll", fullNeed: d.coreFullSpk, actNeed: d.coreActive, carry: d.carryCorePcs, mustBon: d.coreMustBon, unit: "pcs", stock: d.coreStock },
      { name: `Karton Box (Isi ${d.rollsPerCarton} Roll/Box)`, ref: `1 Box / ${d.rollsPerCarton} Rolls`, fullNeed: d.cartonFullSpk, actNeed: d.cartonActive, carry: d.carryCartonBox, mustBon: d.cartonMustBon, unit: "Box", stock: d.cartonStock }
    ];
    bpBody.innerHTML = bpRows.map((b) => {
      const ok = b.stock >= b.mustBon;
      return `<tr class="${!ok ? "row-low-stock" : ""}">
        <td><strong>${escapeHtml(b.name)}</strong></td>
        <td>${escapeHtml(b.ref)}</td>
        <td class="num">${fmtNum(b.fullNeed)} ${b.unit}</td>
        <td class="num">${fmtNum(b.actNeed)} ${b.unit}</td>
        <td class="num text-info">${fmtNum(b.carry)} ${b.unit}</td>
        <td class="num col-sim-highlight"><strong>${fmtNum(b.mustBon)} ${b.unit}</strong></td>
        <td class="num">${fmtNum(b.stock)} ${b.unit}</td>
        <td><span class="pill ${ok ? "pill-success" : "pill-danger"}">${ok ? "CUKUP" : "STOK KURANG"}</span></td>
      </tr>`;
    }).join("");
  }
}

function buildUnifiedBonWaText(useFullSpk = false) {
  const d = computeUnifiedBonFormulaData();
  if (!d) return "";
  const ctx = d.ctx;
  const targetRolls = useFullSpk ? d.fullSpkRolls : d.activeRolls;
  const targetNett = useFullSpk ? d.fullSpkNettKg : d.activeNettKg;
  const titleScope = useFullSpk ? "FULL SISA SPK" : (activeUbfMode === "shift" ? `SHIFT ${ctx.shiftNum} (${fmtNum(ctx.scheduledHr, 1)} JAM)` : "PERHITUNGAN AKTIF");

  const lines = [
    `*PERMINTAAN BON MATERIAL & FORMULA — PT. SURYA PACKAGING SENTOSA*`,
    `Lingkup : *${titleScope}*`,
    ctx.isSpk ? `SPK / Line : *${ctx.spk}* (${ctx.customer}) — ${ctx.lineName}` : `Simulasi : ${ctx.lineName}`,
    `Produk  : ${ctx.product} (${d.lk})`,
    `Spek    : ${d.micron} µm × ${d.width} mm × ${fmtNum(d.length)} m (Nett ${fmtNum(d.netPerRoll, 2)} kg/R)`,
    `Target  : *${fmtNum(targetRolls)} Rolls* (${fmtNum(targetNett, 1)} kg nett | Waste ${fmtNum(d.wastePct, 1)}%)`,
    `Sisa di Mesin : Resin ${fmtNum(d.carryResinKg, 1)} kg | Core ${fmtNum(d.carryCorePcs)} pcs | Karton ${fmtNum(d.carryCartonBox)} Box`,
    `--------------------------------`,
    `*1. BON RAW MATERIAL (SIAPKAN GUDANG):*`
  ];
  d.rmRows.filter((r) => r.pct > 0).forEach((r) => {
    const bonKg = useFullSpk ? r.fullSpkMustBon : r.mustBon;
    const bonSak = useFullSpk ? r.fullSpkRoundSacks : r.roundSacks;
    lines.push(`• ${r.name} (${fmtPct(r.pct, 1)}): *${fmtNum(bonKg, 1)} kg* → Ambil *${fmtNum(bonSak)} Sak* (${fmtNum(bonSak * 25)} kg)`);
    if (!useFullSpk) {
      lines.push(`  Setting Screw → A(${fmtPct(r.aPct, 0)}): ${fmtNum(r.needA, 1)} kg | B(${fmtPct(r.bPct, 0)}): ${fmtNum(r.needB, 1)} kg | C(${fmtPct(r.cPct, 0)}): ${fmtNum(r.needC, 1)} kg`);
    }
  });
  const totKg = useFullSpk ? d.totFullSpkMustBonKg : d.totMustBonKg;
  const totSak = useFullSpk ? d.totFullSpkRoundSacks : d.totRoundSacks;
  lines.push(`*Total Bon Resin:* *${fmtNum(totKg, 1)} kg* (Total *${fmtNum(totSak)} Sak*)`);
  lines.push(`--------------------------------`);
  lines.push(`*2. BON BAHAN PEMBANTU:*`);
  const coreBon = useFullSpk ? Math.max(0, d.coreFullSpk - d.carryCorePcs) : d.coreMustBon;
  const ctnBon = useFullSpk ? Math.max(0, d.cartonFullSpk - d.carryCartonBox) : d.cartonMustBon;
  lines.push(`• Paper Core (${fmtNum(ctx.core, 2)} kg) : *${fmtNum(coreBon)} pcs*`);
  lines.push(`• Karton Box (Isi ${d.rollsPerCarton}R) : *${fmtNum(ctnBon)} Box*`);
  return lines.join("\n");
}

/* ============================================================================
   OPERATOR DAILY REPORT — WAJIB DIISI!, TARGET/EFISIENSI/PERFORMANCE,
   REVIEW KONFIRMASI & WHATSAPP FONNTE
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
  const setIfEmptyZero = (id) => { const el = document.getElementById(id); if (el && el.value === "") el.value = "0"; };
  ["mrProcLt", "mrCoLt", "mrMaintDt", "mrOtherDt"].forEach(setIfEmptyZero);
  const rtEl = document.getElementById("mrRuntime");
  if (rtEl) rtEl.value = String(Math.max(0, scheduledMin - (procLt + coLt + maintDt + otherDt)));
  validateOperatorTimeBalance();
}

/* PESAN WHATSAPP FONNTE — INFORMATIF DENGAN TARGET (ROLL & KG), EFISIENSI (%) & PERFORMANCE (%) */
function buildDailyReportWaText(r) {
  const norm = normalizeDailyReport(r);
  const jo = state.ppicJobOrders.find((j) => String(j.spk || "").trim().toUpperCase() === String(norm.spk || "").trim().toUpperCase());
  const customer = jo?.customer || "-";
  const dyn = calcDynamicTargetForLog(norm);
  const nettKg = dyn.actualNettKg;
  const grossKg = Math.max(0, norm.gross * norm.qty);
  const wastePct = (nettKg + norm.waste) > 0 ? (norm.waste / (nettKg + norm.waste)) * 100 : 0;

  const snap = getCostSnapshotForDate(norm.date);
  const plnRate = Number(snap?.plnRate) || Number(state.hpp?.plnRate) || 1160;
  const kwhRealVal = norm.kwhReal !== null && Number.isFinite(Number(norm.kwhReal)) ? Number(norm.kwhReal) : null;
  const kwhRealStr = kwhRealVal !== null ? `${fmtNum(kwhRealVal, 1)} kWh` : "-";
  const elecRpKgStr = (kwhRealVal !== null && nettKg > 0)
    ? `${fmtRp((kwhRealVal * plnRate) / nettKg)} / kg`
    : "-";

  const targetRollRound = Math.round(dyn.scheduledTargetRolls);
  const runTargetRollRound = Math.round(dyn.runtimeTargetRolls);

  return [
    `*LAPORAN HASIL PRODUKSI SHIFT — PT. SURYA PACKAGING SENTOSA*`,
    `Tanggal  : ${formatReadableDate(norm.date, "id")} (${norm.date})`,
    `Line / Shift : *${norm.line} — Shift ${norm.shift}* (${norm.timeStart} – ${norm.timeEnd} | ${dyn.scheduledMin} mnt / ${fmtNum(dyn.scheduledHr, 1)} jam)`,
    `--------------------------------`,
    `*SPK & ORDER:*`,
    `• No. SPK  : *${norm.spk}*`,
    `• Customer : ${customer}`,
    `• Produk   : ${norm.product}`,
    `• Spek     : ${norm.thickness} µm × ${norm.width} mm × ${fmtNum(norm.length)} m (Gross ${fmtNum(norm.gross, 2)} / Core ${fmtNum(norm.core, 2)} kg)`,
    `--------------------------------`,
    `*KRU PRODUKSI (${norm.directOps} Orang):*`,
    `• Koordinator : ${norm.coord}`,
    `• Operator    : ${norm.op}`,
    `• Helper      : ${norm.helper}`,
    `--------------------------------`,
    `*TARGET, AVAILABILITY, PERFORMANCE & EFISIENSI:*`,
    `• Target (${fmtNum(dyn.scheduledHr, 1)} jam) : *${fmtNum(targetRollRound)} Rolls* (${fmtNum(dyn.scheduledTargetKg, 1)} kg | @ ${fmtNum(dyn.targetKgHr, 1)} kg/jam)`,
    `• Qty Aktual      : *${fmtNum(norm.qty)} Rolls* (${fmtNum(nettKg, 1)} kg Nett / ${fmtNum(nettKg / 1000, 2)} Ton | Gross: ${fmtNum(grossKg, 1)} kg)`,
    `• Availability    : *${fmtPct(dyn.availabilityPct, 1)}* ((${dyn.scheduledMin} − DT Mesin ${norm.maintDt}) ÷ ${dyn.scheduledMin} mnt)`,
    `• Performance Run : *${fmtPct(dyn.performancePct, 1)}* (Aktual ${fmtNum(nettKg, 1)} kg ÷ Target Run ${fmtNum(dyn.runtimeTargetKg, 1)} kg / ${fmtNum(runTargetRollRound)} R)`,
    `• Efisiensi Mesin : *${fmtPct(dyn.efficiencyPct, 1)}* (Aktual ${fmtNum(norm.qty)} R ÷ Target ${fmtNum(targetRollRound)} R)`,
    `--------------------------------`,
    `*WASTE & REJECT:*`,
    `• Waste Resin       : ${fmtNum(norm.waste, 1)} kg (${fmtNum(wastePct, 2)}%)`,
    `• Waste Core/Karton : ${fmtNum(norm.wasteSupport)} pcs`,
    `--------------------------------`,
    `*WAKTU & DOWNTIME (${dyn.scheduledMin} mnt):*`,
    `• Runtime     : ${norm.runtime} mnt (${fmtNum(dyn.runtimeHr, 2)} jam)`,
    `• Process LT  : ${norm.procLt} mnt | Change Order LT: ${norm.coLt} mnt`,
    `• Maint. DT   : ${norm.maintDt} mnt | DT Lainnya: ${norm.otherDt} mnt`,
    `--------------------------------`,
    `*LISTRIK MESIN:*`,
    `• Pemakaian Real : *${kwhRealStr}*`,
    `• Biaya Listrik  : *${elecRpKgStr}*`,
    `--------------------------------`,
    `*Kendala / Catatan:* ${norm.problem || "Normal operation"}`
  ].join("\n");
}


const GAS_WA_CONFIG = {
  proxyUrl: "https://script.google.com/macros/s/AKfycbx1azktMdpHPWdqB-oYhFp-EiD1Yu2NrvDbsVY232NHabSxNv909Y_GZAZNcL18R9E/exec",
  groupId: "120363432718958059@g.us",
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
    setVal("mrThickness", 17); setVal("mrWidth", 500); setVal("mrLength", 300);
    setVal("mrGross", 2.5); setVal("mrCore", 0.5); setVal("mrTargetRolls", 0);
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
  setVal("mrGross", jo.grossRoll || 2.5);
  setVal("mrCore", jo.coreRoll || 0.5);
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
    setVal("mrRuntime", r.runtime); setVal("mrProcLt", r.procLt); setVal("mrCoLt", r.coLt); setVal("mrMaintDt", r.maintDt); setVal("mrOtherDt", r.otherDt || 0);
    setVal("mrKwhStart", r.kwhStart !== null ? r.kwhStart : getPreviousKwhEndForLine(r.line, state.dailyReports[origIdx]._id || null, origIdx));
    setVal("mrKwhEnd", r.kwhEnd !== null ? r.kwhEnd : "");
    setVal("mrProblem", r.problem === "-" ? "" : r.problem);
    syncOperatorKwhCalc();
  } else {
    const today = getLocalTodayStr();
    setVal("mrDate", today); setVal("mrLine", "Line 1"); setVal("mrShift", "1");
    setVal("mrTimeStart", "07:00"); setVal("mrTimeEnd", "15:00");
    setVal("mrCoord", "");
    setCrewListValues("mrOperatorList", "wajib diisi!", [""]);
    setCrewListValues("mrHelperList", "wajib diisi!", [""]);
    // Kosongkan input manual agar placeholder miring "wajib diisi!" terlihat tegas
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

/* STEP REVIEW SEBELUM SUBMIT LAPORAN HARIAN */
function openReportReviewModal(draftData) {
  pendingReportReviewData = draftData;
  const norm = draftData.payload;
  const dyn = calcDynamicTargetForLog(norm);
  const waText = buildDailyReportWaText(norm);

  const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setT("revTargetRolls", `${fmtNum(Math.round(dyn.scheduledTargetRolls))} Roll`);
  setT("revTargetKgSub", `${fmtNum(dyn.scheduledTargetKg, 1)} kg (${fmtNum(dyn.scheduledHr, 1)} jam • @ ${fmtNum(dyn.targetKgHr, 1)} kg/j)`);
  setT("revActualRolls", `${fmtNum(norm.qty)} Roll`);
  setT("revActualKgSub", `${fmtNum(dyn.actualNettKg, 1)} kg nett (${fmtNum(dyn.actualNettKg / 1000, 2)} Ton)`);
  setT("revEffPct", fmtPct(dyn.efficiencyPct, 1));
  setT("revPerfPct", fmtPct(dyn.performancePct, 1));
  setT("revAvailPct", fmtPct(dyn.availabilityPct, 1));
  setT("revAvailSub", `DT Mesin: ${norm.maintDt} / ${dyn.scheduledMin} mnt`);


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
        <div class="review-row"><span>Meteran kWh</span><strong>${norm.kwhStart ?? "-"} → ${norm.kwhEnd ?? "-"} (Real: ${norm.kwhReal ?? "-"} kWh)</strong></div>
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

  if (sendToWa) {
    await sendWhatsAppViaFonnte(buildDailyReportWaText(payload));
  }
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
    return { ...r, origIdx, totGross, grossTodate, totNett, nettTodate, wastePct, targetRolls, targetKg, availPct: schedMin > 0 ? r.runtime / schedMin : 0, totalDt, totalLt, ltPct: schedMin > 0 ? totalLt / schedMin : 0, dtPct: schedMin > 0 ? totalDt / schedMin : 0, speedKgHr: r.runtime > 0 ? totNett / (r.runtime / 60) : 0, eff: dynTarget.efficiencyPct, perf: dynTarget.performancePct, kwhReal: pwr.effectiveKwh, hasRealKwh: pwr.hasReal, kwhPerKg: pwr.kwhPerKg, manHours, manHourPerKg };
  }).filter((r) => (shiftFilter === "ALL" || String(r.shift) === shiftFilter) && (!q || r.date.toLowerCase().includes(q) || r.spk.toLowerCase().includes(q) || r.product.toLowerCase().includes(q) || r.coord.toLowerCase().includes(q) || r.op.toLowerCase().includes(q) || r.line.toLowerCase().includes(q)));

  const head = document.getElementById("drHead"), body = document.getElementById("drBody"); if (!head || !body) return;
  const canDelete = currentUserRole === "ADMIN" || currentUserRole === "PRODUCTION";
  const actionCell = (idx) => `<td><div class="action-group"><button type="button" class="btn-success-ghost btn-sm" data-wa-dr="${idx}" title="Kirim Ringkasan ke Grup WhatsApp (Fonnte)">WA</button><button type="button" class="btn-burgundy-ghost btn-sm" data-edit-dr="${idx}">Modif</button>${canDelete ? `<button type="button" class="btn-danger-ghost btn-sm" data-del-dr="${idx}">Del</button>` : ""}</div></td>`;
  if (!enriched.length) { head.innerHTML = `<tr><th>${t("th_date")}</th><th>Line</th><th>Shift</th><th>${t("th_time_range")}</th><th>SPK</th><th>${t("col_product")}</th><th>${t("th_action")}</th></tr>`; body.innerHTML = `<tr><td colspan="7" class="table-empty">${isId ? "Tidak ada data Laporan Harian." : "No Daily Report logs found."}</td></tr>`; return; }

  if (group === "all") {
    head.innerHTML = `<tr><th>${t("th_date")}</th><th>Line</th><th>Shift</th><th>${t("th_time_range")}</th><th>${t("th_coord")}</th><th>SPK</th><th>${t("th_prod_spec")}</th><th class="num">Target (R)</th><th class="num">${t("col_qty")}</th><th class="num">${t("col_nett_kg")}</th><th class="num">${t("th_wr_pct")}</th><th class="num">Efisiensi</th><th class="num">Perf. (Run)</th><th class="num">Power Real (kWh)</th><th>${t("th_problems")}</th><th>${t("th_action")}</th></tr>`;
    body.innerHTML = enriched.map((r) => `<tr><td>${escapeHtml(r.date)}</td><td>${escapeHtml(r.line)}</td><td>S${r.shift}</td><td><strong>${escapeHtml(r.timeStart)}–${escapeHtml(r.timeEnd)}</strong></td><td>${escapeHtml(r.coord)}</td><td><strong>${escapeHtml(r.spk)}</strong></td><td>${escapeHtml(r.product)} <span class="text-muted">(${r.thickness}µm×${r.width}mm×${r.length}m)</span></td><td class="num">${fmtNum(r.targetRolls)}</td><td class="num"><strong>${fmtNum(r.qty)}</strong></td><td class="num"><strong>${fmtNum(r.totNett, 1)}</strong></td><td class="num">${fmtPct(r.wastePct, 2)}</td><td class="num"><span class="pill ${r.eff >= 0.85 ? "pill-success" : r.eff >= 0.70 ? "pill-warning" : "pill-danger"}">${fmtPct(r.eff)}</span></td><td class="num"><span class="pill ${r.perf >= 0.85 ? "pill-info" : "pill-warning"}">${fmtPct(r.perf)}</span></td><td class="num"><strong>${fmtNum(r.kwhReal, 1)}</strong></td><td class="wrap-col">${escapeHtml(r.problem)}</td>${actionCell(r.origIdx)}</tr>`).join("");
  } else if (group === "weight") {
    head.innerHTML = `<tr><th>${t("th_date")}</th><th>${t("th_time_range")}</th><th>SPK</th><th>${t("col_product")}</th><th class="num">Gross/Roll</th><th class="num">Core/Roll</th><th class="num">Qty</th><th class="num">Gross (kg)</th><th class="num">Nett (kg)</th><th class="num">Nett Todate</th><th class="num">Waste Real (kg)</th><th class="num">Waste (%)</th><th class="num">${t("th_wsup_pcs")}</th><th>${t("th_action")}</th></tr>`;
    body.innerHTML = enriched.map((r) => `<tr><td>${escapeHtml(r.date)}</td><td>${escapeHtml(r.timeStart)}–${escapeHtml(r.timeEnd)}</td><td><strong>${escapeHtml(r.spk)}</strong></td><td>${escapeHtml(r.product)}</td><td class="num">${fmtNum(r.gross, 2)}</td><td class="num">${fmtNum(r.core, 2)}</td><td class="num">${fmtNum(r.qty)}</td><td class="num">${fmtNum(r.totGross, 1)}</td><td class="num"><strong>${fmtNum(r.totNett, 1)}</strong></td><td class="num">${fmtNum(r.nettTodate, 1)}</td><td class="num">${fmtNum(r.waste, 1)}</td><td class="num">${fmtPct(r.wastePct, 2)}</td><td class="num">${fmtNum(r.wasteSupport)}</td>${actionCell(r.origIdx)}</tr>`).join("");
  } else if (group === "target") {
    head.innerHTML = `<tr><th>${t("th_date")}</th><th>Shift</th><th>${t("th_time_range")}</th><th>Operators / Helpers</th><th>SPK</th><th>${t("col_product")}</th><th class="num">Crew</th><th class="num">Runtime</th><th class="num">Man-Hours</th><th class="num">Target Jam Kerja (kg)</th><th class="num">Actual Nett</th><th class="num col-sim-highlight">MH / kg</th><th>${t("th_action")}</th></tr>`;
    body.innerHTML = enriched.map((r) => `<tr><td>${escapeHtml(r.date)}</td><td>S${r.shift}</td><td>${escapeHtml(r.timeStart)}–${escapeHtml(r.timeEnd)}</td><td class="wrap-col"><strong>Op:</strong> ${escapeHtml(r.op)}<br/><strong>Hlp:</strong> ${escapeHtml(r.helper)}</td><td><strong>${escapeHtml(r.spk)}</strong></td><td>${escapeHtml(r.product)}</td><td class="num">${r.directOps}</td><td class="num">${r.runtime}</td><td class="num">${fmtNum(r.manHours, 1)}</td><td class="num">${fmtNum(r.targetKg, 1)}</td><td class="num"><strong>${fmtNum(r.totNett, 1)}</strong></td><td class="num col-sim-highlight"><strong>${fmtNum(r.manHourPerKg, 4)}</strong></td>${actionCell(r.origIdx)}</tr>`).join("");
  } else if (group === "dt") {
    head.innerHTML = `<tr><th>${t("th_date")}</th><th>Shift</th><th>${t("th_time_range")}</th><th>${t("th_coord")}</th><th>SPK</th><th class="num">Runtime</th><th class="num">Proc LT</th><th class="num">CO LT</th><th class="num">LT (%)</th><th class="num">Maint DT</th><th class="num">Other DT</th><th class="num">Total DT</th><th class="num">DT (%)</th><th>${t("th_action")}</th></tr>`;
    body.innerHTML = enriched.map((r) => `<tr><td>${escapeHtml(r.date)}</td><td>S${r.shift}</td><td>${escapeHtml(r.timeStart)}–${escapeHtml(r.timeEnd)}</td><td>${escapeHtml(r.coord)}</td><td><strong>${escapeHtml(r.spk)}</strong></td><td class="num"><strong>${r.runtime}</strong></td><td class="num">${r.procLt}</td><td class="num">${r.coLt}</td><td class="num">${fmtPct(r.ltPct)}</td><td class="num">${r.maintDt}</td><td class="num">${r.otherDt}</td><td class="num"><strong>${r.totalDt}</strong></td><td class="num">${fmtPct(r.dtPct)}</td>${actionCell(r.origIdx)}</tr>`).join("");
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
          <td class="wrap-col"><strong>${escapeHtml(jo.product)}</strong><div style="font-size:11.5px;color:var(--text-muted);">${jo.micron}µm × ${jo.width}mm × ${fmtNum(jo.length)}m</div></td>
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
  const micron = parseFloat(document.getElementById("joMicron")?.value) || 17;
  const width = parseFloat(document.getElementById("joWidth")?.value) || 500;
  const length = parseFloat(document.getElementById("joLength")?.value) || 300;
  const qtyRolls = parseInt(document.getElementById("joQtyRolls")?.value, 10) || 0;
  const grossRoll = parseFloat(document.getElementById("joGrossRoll")?.value) || 2.5;
  const coreRoll = parseFloat(document.getElementById("joCoreRoll")?.value) || 0.5;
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
  setVal("joEstCapHr", `${fmtNum(est.targetKgHr, 1)} kg/h`);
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
  document.getElementById("joGrossRoll").value = norm ? norm.grossRoll : (mVal >= 20 ? 16.2 : 2.5);
  document.getElementById("joCoreRoll").value = norm ? norm.coreRoll : (mVal >= 20 ? 1.2 : 0.5);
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
    qtyRolls: rollsForEst, grossRoll: parseFloat(document.getElementById("joGrossRoll").value) || 2.5,
    coreRoll: parseFloat(document.getElementById("joCoreRoll").value) || 0.5
  }, null, rollsForEst);

  document.getElementById("joPlannedShifts").value = String((norm?.isScheduled && !isReschedule) ? Math.max(est.minShifts, norm.plannedShifts || est.minShifts) : est.minShifts);
  updateJobOrderDurationPreview(false);
  document.getElementById("jobOrderModal").classList.add("open");
}
function closeJobOrderModal() { document.getElementById("jobOrderModal")?.classList.remove("open"); }

/* ============================================================================
   PPIC DEPT — 2. FILM WASTE THEORY
============================================================================ */
function renderWasteTheoryPage() {
  if (!document.getElementById("page-ppic-waste-theory")) return;
  const from = document.getElementById("wtDateFrom")?.value || "", to = document.getElementById("wtDateTo")?.value || "";
  const line = document.getElementById("wtLineFilter")?.value || "ALL", product = document.getElementById("wtProductFilter")?.value || "ALL";
  const q = (document.getElementById("wtSearch")?.value || "").trim().toLowerCase(), isId = state.lang === "id";

  const stats = getWasteTheoryStats({ from, to, line, product }), targetWastePct = Math.max(0.1, Number(state.prodTargets?.wastePct) || 1.7);
  const liveResin = getLiveResinBbmBbkSummary();
  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

  setText("wtKpiBbmStockKg", `${fmtNum(liveResin.totActualStock, 1)} kg`);
  setText("wtKpiBbmStockSub", `BBM Masuk: ${fmtNum(liveResin.totBbm, 0)} kg | BBK Keluar: ${fmtNum(liveResin.totBbk, 0)} kg`);
  setText("wtKpiInputKg", `${fmtNum(stats.totNettInput, 1)} kg`);
  setText("wtKpiInputSub", `WIP Awal: ${fmtNum(stats.totWipStart, 0)} | BBK RM+Cling: ${fmtNum(stats.totBonRm + stats.totBonAux, 0)} | WIP Akhir: ${fmtNum(stats.totWipEnd, 0)}`);
  setText("wtKpiOutputKg", `${fmtNum(stats.totOutput, 1)} kg`);
  setText("wtKpiOutputSub", `${fmtNum(stats.totOutput / 1000, 2)} Ton | ${fmtNum(stats.logs.length)} SPK Terverifikasi ACC`);
  setText("wtKpiWastePct", fmtPct(stats.rawGlobalPct, 2));
  setText("wtKpiWasteKg", `Waste: ${fmtNum(stats.totWasteKg, 1)} kg • Target Maks: ${fmtNum(targetWastePct, 1)}%`);

  const pBody = document.getElementById("wtProductBody"), pFoot = document.getElementById("wtProductFoot");
  if (pBody) {
    pBody.innerHTML = !stats.productRows.length
      ? `<tr><td colspan="11" class="table-empty">${isId ? "Belum ada data Waste Theory pada periode ini." : "No Waste Theory records match this filter."}</td></tr>`
      : stats.productRows.map((p) => {
          const ok = (p.wastePct * 100) <= targetWastePct;
          return `<tr><td><strong>${escapeHtml(p.product)}</strong></td><td class="num">${fmtNum(p.count)}</td><td class="num">${fmtNum(p.wipStartKg, 1)}</td><td class="num">${fmtNum(p.bonRmKg, 1)}</td><td class="num">${fmtNum(p.bonAuxKg, 1)}</td><td class="num"><strong>${fmtNum(p.nettInputKg, 1)}</strong></td><td class="num">${fmtNum(p.outputKg, 1)}</td><td class="num">${fmtNum(p.wipEndKg, 1)}</td><td class="num"><strong>${fmtNum(p.wasteKg, 1)}</strong></td><td class="num col-sim-highlight"><strong>${fmtPct(p.wastePct, 2)}</strong></td><td><span class="pill ${ok ? "pill-success" : "pill-danger"}">${ok ? "ON TARGET" : "OVER TARGET"}</span></td></tr>`;
        }).join("");
  }
  if (pFoot) pFoot.innerHTML = `<tr><td>TOTAL (${stats.productRows.length})</td><td class="num">${fmtNum(stats.logs.length)}</td><td class="num">${fmtNum(stats.totWipStart, 1)}</td><td class="num">${fmtNum(stats.totBonRm, 1)}</td><td class="num">${fmtNum(stats.totBonAux, 1)}</td><td class="num">${fmtNum(stats.totNettInput, 1)}</td><td class="num">${fmtNum(stats.totOutput, 1)}</td><td class="num">${fmtNum(stats.totWipEnd, 1)}</td><td class="num">${fmtNum(stats.totWasteKg, 1)}</td><td class="num col-sim-highlight">${fmtPct(stats.rawGlobalPct, 2)}</td><td>—</td></tr>`;

  const visLogs = stats.logs.filter((w) => !q || w.spk.toLowerCase().includes(q) || w.product.toLowerCase().includes(q) || w.date.toLowerCase().includes(q) || w.line.toLowerCase().includes(q));
  const lBody = document.getElementById("wtLogBody"), lFoot = document.getElementById("wtLogFoot");
  if (lBody) {
    lBody.innerHTML = !visLogs.length
      ? `<tr><td colspan="13" class="table-empty">${isId ? "Belum ada catatan Waste Theory aktual." : "No matching WIP & Issued records."}</td></tr>`
      : visLogs.map((w) => {
          const isOver = (w.wastePct * 100) > targetWastePct;
          return `<tr class="${isOver ? "row-low-stock" : ""}"><td>${escapeHtml(w.date)}</td><td><strong>${escapeHtml(w.spk)}</strong></td><td>${escapeHtml(w.line)}</td><td>${escapeHtml(w.product)}</td><td class="num">${fmtNum(w.wipStartKg, 1)}</td><td class="num">${fmtNum(w.bonRmKg, 1)}</td><td class="num">${fmtNum(w.bonAuxKg, 1)}</td><td class="num"><strong>${fmtNum(w.outputKg, 1)}</strong></td><td class="num">${fmtNum(w.wipEndKg, 1)}</td><td class="num"><strong>${fmtNum(w.wasteKg, 1)}</strong></td><td class="num col-sim-highlight"><span class="pill ${isOver ? "pill-danger" : "pill-success"}">${fmtPct(w.wastePct, 2)}</span></td><td class="wrap-col">${escapeHtml(w.notes || "—")}</td><td><div class="action-group"><button type="button" class="btn-burgundy-ghost btn-sm" data-edit-wt="${escapeHtml(w.id)}">Edit</button><button type="button" class="btn-danger-ghost btn-sm" data-del-wt="${escapeHtml(w.id)}">Del</button></div></td></tr>`;
        }).join("");
    lBody.querySelectorAll("[data-edit-wt]").forEach((btn) => btn.addEventListener("click", () => {
      const target = stats.logs.find((w) => w.id === btn.dataset.editWt) || state.wasteTheory.find((w) => w.id === btn.dataset.editWt);
      if (target) openWasteTheoryModal(target);
    }));
    lBody.querySelectorAll("[data-del-wt]").forEach((btn) => btn.addEventListener("click", async () => { if (confirm(`${isId ? "Hapus" : "Delete"} Waste Theory "${btn.dataset.delWt}"?`)) await deleteWasteTheoryFromFirebase(btn.dataset.delWt); }));
  }
  if (lFoot) {
    const sIn = visLogs.reduce((s, w) => s + w.nettInputKg, 0), sWaste = visLogs.reduce((s, w) => s + w.wasteKg, 0);
    lFoot.innerHTML = visLogs.length ? `<tr><td colspan="4">TOTAL (${visLogs.length} Logs)</td><td class="num">${fmtNum(visLogs.reduce((s, w) => s + w.wipStartKg, 0), 1)}</td><td class="num">${fmtNum(visLogs.reduce((s, w) => s + w.bonRmKg, 0), 1)}</td><td class="num">${fmtNum(visLogs.reduce((s, w) => s + w.bonAuxKg, 0), 1)}</td><td class="num">${fmtNum(visLogs.reduce((s, w) => s + w.outputKg, 0), 1)}</td><td class="num">${fmtNum(visLogs.reduce((s, w) => s + w.wipEndKg, 0), 1)}</td><td class="num">${fmtNum(sWaste, 1)}</td><td class="num col-sim-highlight">${fmtPct(sIn > 0 ? sWaste / sIn : 0, 2)}</td><td colspan="2">—</td></tr>` : "";
  }

  if (typeof Chart !== "undefined") {
    const c1 = document.getElementById("chartWtProduct");
    if (c1) {
      if (chartWtProduct) chartWtProduct.destroy();
      const labels = stats.productRows.map((p) => (p.product.length > 22 ? p.product.slice(0, 20) + "…" : p.product));
      chartWtProduct = new Chart(c1, { type: "bar", data: { labels, datasets: [{ label: "Waste Theory (%)", data: stats.productRows.map((p) => +(p.wastePct * 100).toFixed(2)), backgroundColor: stats.productRows.map((p) => ((p.wastePct * 100) <= targetWastePct ? "#0d7a6f" : "#be123c")), borderRadius: 6 }] }, options: { indexAxis: "y", responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true }, y: { grid: { display: false } } } } });
    }
    const c2 = document.getElementById("chartWtTrend");
    if (c2) {
      if (chartWtTrend) chartWtTrend.destroy();
      const ordered = [...visLogs].reverse();
      chartWtTrend = new Chart(c2, { type: "bar", data: { labels: ordered.map((w) => w.spk), datasets: [{ label: "FG ACC PPIC (kg)", data: ordered.map((w) => +w.outputKg.toFixed(1)), backgroundColor: "#7a1735", borderRadius: 6 }, { label: "Waste Theory (kg)", data: ordered.map((w) => +w.wasteKg.toFixed(1)), backgroundColor: "#b45309", borderRadius: 6 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } }, scales: { y: { beginAtZero: true }, x: { grid: { display: false } } } } });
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
   WAREHOUSE BBM / BBK + PRINT BON NCR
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
        const dec = x.unit.toLowerCase() === "kg" ? 1 : 0;
        const midCols = isBbk
          ? `<td><strong>${escapeHtml(x.spk || "—")}</strong></td><td>${escapeHtml(x.line || "—")}</td><td>${escapeHtml(x.code)}</td><td><strong>${escapeHtml(x.name)}</strong></td>`
          : `<td>${escapeHtml(x.code)}</td><td><strong>${escapeHtml(x.name)}</strong></td><td>${escapeHtml(x.supplier || "—")}</td>`;
        return `<tr>
          <td>${escapeHtml(x.date)}</td><td><strong>${escapeHtml(x.docNo)}</strong></td>${midCols}
          <td class="num"><strong>${fmtNum(x.qty, dec)}</strong></td><td>${escapeHtml(x.unit)}</td>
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

function openWhTxModal(warehouse, direction, tx = null) {
  syncProductSelectOptions();
  const isBbk = direction === "BBK", isId = state.lang === "id";
  const whNames = { rm: "RM", aux: isId ? "Bahan Pembantu" : "Supporting", tech: isId ? "Gutek" : "Tech" };
  const today = getLocalTodayStr(), norm = tx ? normalizeWhTx(tx, warehouse, direction) : null;

  document.getElementById("whTxModalTitle").textContent = norm ? `Edit ${direction} ${whNames[warehouse]} — ${norm.docNo}` : `${isId ? "Tambah" : "Add"} ${direction} ${whNames[warehouse]}`;
  document.getElementById("whTxEditId").value = norm ? norm.id : "";
  document.getElementById("whTxWarehouse").value = warehouse;
  document.getElementById("whTxDirection").value = direction;
  document.getElementById("whTxDocLabel").textContent = isBbk ? t("th_bbk_no", "BBK No.") : t("th_doc_no", "BBM No.");

  const pickSel = document.getElementById("whTxItemPick");
  if (pickSel) {
    const ledger = getWarehouseLedger(warehouse);
    pickSel.innerHTML = `<option value="">${isId ? "-- Pilih Item dari Stok (Opsional) --" : "-- Pick Item from Stock (Optional) --"}</option>` +
      ledger.map((it) => `<option value="${escapeHtml(it.id)}">${escapeHtml(it.code)} — ${escapeHtml(it.name)} (${isId ? "Stok" : "Stock"}: ${fmtNum(it.actualQty, it.unit === "kg" ? 1 : 0)} ${escapeHtml(it.unit)} | ${fmtRp(it.price)})</option>`).join("");
    pickSel.value = "";
  }

  document.getElementById("whTxSupplierWrap").style.display = isBbk ? "none" : "";
  document.getElementById("whTxSpkWrap").style.display = isBbk ? "" : "none";
  document.getElementById("whTxLineWrap").style.display = isBbk ? "" : "none";

  document.getElementById("whTxDate").value = norm ? norm.date : today;
  document.getElementById("whTxDocNo").value = norm ? norm.docNo : `${direction}-${warehouse.toUpperCase()}-${today.replace(/-/g, "").slice(4)}-${String((state.whTransactions.length % 99) + 1).padStart(2, "0")}`;
  document.getElementById("whTxSupplier").value = norm ? norm.supplier : "";
  document.getElementById("whTxSpk").value = norm ? norm.spk : "";
  document.getElementById("whTxLine").value = norm ? (norm.line || "Line 1") : "Line 1";
  document.getElementById("whTxCode").value = norm ? norm.code : "";
  document.getElementById("whTxName").value = norm ? norm.name : "";
  document.getElementById("whTxQty").value = norm ? norm.qty : 0;
  document.getElementById("whTxUnit").value = norm ? norm.unit : (warehouse === "rm" ? "kg" : "pcs");
  document.getElementById("whTxPrice").value = norm ? norm.price : 0;
  document.getElementById("whTxAlamat").value = norm ? norm.alamat : "";
  document.getElementById("whTxKota").value = norm ? norm.kota : "Mojokerto";
  document.getElementById("whTxNoOp").value = norm ? norm.noOp : "";
  document.getElementById("whTxNoOpb").value = norm ? norm.noOpb : "";
  document.getElementById("whTxTglJt").value = norm ? norm.tglJt : (isBbk ? "" : "30 Hari");
  document.getElementById("whTxDiscount").value = norm ? norm.discount : 0;
  document.getElementById("whTxBiayaLain").value = norm ? norm.biayaLain : 0;
  document.getElementById("whTxNotes").value = norm ? norm.notes : "";
  document.getElementById("whTxModal").classList.add("open");
}
function closeWhTxModal() { document.getElementById("whTxModal")?.classList.remove("open"); }

function printWhBonDocument(tx) {
  const isBbk = tx.direction === "BBK";
  const deptMap = { rm: "RAW MATERIAL", aux: "SUPPORTING MATERIAL", tech: "GUDANG TEKNIK" };
  const deptLabel = deptMap[tx.warehouse] || tx.warehouse.toUpperCase();
  const titleText = isBbk ? "BON BARANG KELUAR" : "BON BARANG MASUK";

  const ledgerItem = getWarehouseLedger(tx.warehouse).find((it) => it.code.toUpperCase() === String(tx.code || "").toUpperCase());
  const curStock = ledgerItem ? ledgerItem.actualQty : tx.qty;
  const grossVal = tx.qty * tx.price;
  const nettoVal = Math.max(0, grossVal - (tx.discount || 0));
  const finalVal = nettoVal + (tx.biayaLain || 0);
  const fmtDec = (n) => (Number(n) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const partyLabel = isBbk ? "Tujuan / Line" : "Supplier";
  const partyName = isBbk ? `${tx.line || "Line 1"}${tx.spk ? " — " + tx.spk : ""}` : (tx.supplier || "-");
  const dateDisplay = formatDmySlash(tx.date);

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
    .doc-title { font-size: 15px; font-weight: 700; letter-spacing: 1.2px; text-align: center; flex: 1; padding-top: 4px; }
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
      <div style="width:120px;text-align:right;font-size:10px;">${escapeHtml(dateDisplay)}</div>
    </div>
    <div class="meta-grid">
      <table class="meta-table">
        <tr><td class="lbl">${escapeHtml(partyLabel)}</td><td class="sep">:</td><td><strong>${escapeHtml(partyName)}</strong></td></tr>
        <tr><td class="lbl">Alamat</td><td class="sep">:</td><td>${escapeHtml(tx.alamat || "Kawasan Ngoro Industri Persada")}</td></tr>
        <tr><td class="lbl">Kota</td><td class="sep">:</td><td>${escapeHtml(tx.kota || "MOJOKERTO")}</td></tr>
        <tr><td class="lbl">Keterangan</td><td class="sep">:</td><td>${escapeHtml(tx.notes || "-")}</td></tr>
      </table>
      <table class="meta-table">
        <tr><td class="lbl">Nomor</td><td class="sep">:</td><td><strong>${escapeHtml(tx.docNo)}</strong></td></tr>
        <tr><td class="lbl">Tanggal</td><td class="sep">:</td><td>${escapeHtml(dateDisplay)}</td></tr>
        <tr><td class="lbl">Tanggal JT</td><td class="sep">:</td><td>${escapeHtml(tx.tglJt || "-")}</td></tr>
        <tr><td class="lbl">Departemen</td><td class="sep">:</td><td><strong>${escapeHtml(deptLabel)}</strong></td></tr>
      </table>
    </div>
    <table class="item-table">
      <thead><tr><th style="width:26px;">No.</th><th style="width:105px;">Kd Barang</th><th>Nama</th><th class="num">Qty Primer</th><th class="num">Sekunder</th><th class="num">Disc</th><th>No. OP</th><th>No. OPB</th><th class="num">Stock Skrg</th><th>Satuan</th></tr></thead>
      <tbody>
        <tr><td>1</td><td>${escapeHtml(tx.code)}</td><td><strong>${escapeHtml(tx.name)}</strong></td><td class="num">${fmtDec(tx.qty)}</td><td class="num">${fmtDec(tx.qty)}</td><td class="num">${fmtDec(tx.discount || 0)}</td><td>${escapeHtml(tx.noOp || "-")}</td><td>${escapeHtml(tx.noOpb || tx.spk || "-")}</td><td class="num">${fmtDec(curStock)}</td><td>${escapeHtml(tx.unit.toUpperCase())}</td></tr>
        <tr class="price-row"><td colspan="3"><em>Pemakaian: ${escapeHtml(isBbk ? (tx.line + (tx.spk ? " / " + tx.spk : "")) : deptLabel)}</em></td><td colspan="3" class="num">@ Rp ${fmtDec(tx.price)} / ${escapeHtml(tx.unit.toUpperCase())}</td><td colspan="4" class="num"><strong>= Rp ${fmtDec(grossVal)}</strong></td></tr>
      </tbody>
    </table>
    <div class="summary-area">
      <div class="sig-grid">
        <div class="sig-box"><div>PPIC</div><div class="sig-line">( ..................... )</div></div>
        <div class="sig-box"><div>Mengetahui</div><div class="sig-line">( ..................... )</div></div>
        <div class="sig-box"><div>Gudang, ${escapeHtml(dateDisplay)}</div><div class="sig-line">( ..................... )</div></div>
      </div>
      <table class="sum-table">
        <tr><td>Gross</td><td class="num">${fmtDec(grossVal)}</td></tr>
        <tr><td>Discount</td><td class="num">${fmtDec(tx.discount || 0)}</td></tr>
        <tr><td>Netto</td><td class="num">${fmtDec(nettoVal)}</td></tr>
        <tr><td>Biaya Lain-Lain</td><td class="num">${fmtDec(tx.biayaLain || 0)}</td></tr>
        <tr class="total-line"><td>Nilai</td><td class="num">Rp ${fmtDec(finalVal)}</td></tr>
      </table>
    </div>
  </div>
</body>
</html>`;

  const w = window.open("", "_blank", "width=880,height=620");
  if (!w) { showToast("warning", "Popup Diblokir", "Izinkan popup browser untuk membuka tampilan Print Bon."); return; }
  w.document.open(); w.document.write(html); w.document.close();
}
/* ============================================================================
   app.js (v6) — BAGIAN 5A (1 / 2)
   - BAHAN PEMBANTU: DATABASE KARTON & BARCODE PRODUK (1–6 ROLL)
   - SURAT JALAN FINISH GOOD (SJ FG): AUTO-SCANNER, ALAMAT DARI DB PPIC & NCR 3x
   - PPIC LIVE STOCK LEDGERS (RM, AUX, FG ACC AUTO-RESCHEDULE, TECH)
   - FULL .TXT PARSERS & TEMPLATES
============================================================================ */
function renderCartonDbPage() {
  const body = document.getElementById("ppicCartonDbBody"); if (!body) return;
  const isId = state.lang === "id";
  const catFilter = document.getElementById("ctnCategoryFilter")?.value || "ALL";
  const q = (document.getElementById("ctnSearch")?.value || "").trim().toLowerCase();
  const all = (state.cartonDb || []).map((c) => normalizeCartonDbItem(c));

  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setText("ctnKpiProducts", fmtNum(all.length));
  setText("ctnKpiLabels", fmtNum(all.reduce((s, c) => s + getCartonRollTiers(c.stdRolls).length, 0)));

  const visible = all.filter((c) =>
    (catFilter === "ALL" || c.category === catFilter) &&
    (!q || c.prefix.toLowerCase().includes(q) || c.product.toLowerCase().includes(q) || c.category.toLowerCase().includes(q))
  );

  body.innerHTML = !visible.length
    ? `<tr><td colspan="7" class="table-empty">${isId ? "Belum ada data karton produk. Klik 'Sync Formula Catalog' untuk mengisi otomatis." : "No carton database items. Click 'Sync Formula Catalog' to populate."}</td></tr>`
    : visible.map((c) => {
        const tiers = getCartonRollTiers(c.stdRolls);
        const rollBtns = tiers.map((r) => {
          const isStd = r === c.stdRolls;
          const bcCode = makeCartonRollBarcode(c.prefix, r);
          return `<button type="button" class="btn-bc-roll ${isStd ? "is-std" : ""}" data-print-ctn-tier="${escapeHtml(c.id)}|${r}" title="Print Stiker Barcode: ${escapeHtml(bcCode)} (${r} Roll/Karton)">${r}R${isStd ? "*" : ""}</button>`;
        }).join("");

        return `<tr>
          <td><strong>${escapeHtml(c.prefix)}</strong></td>
          <td><span class="pill ${getCategoryPillClass(c.category)}">${escapeHtml(c.category)}</span></td>
          <td><strong>${escapeHtml(c.product)}</strong></td>
          <td class="num col-sim-highlight"><strong>${fmtNum(c.stdRolls)} Roll / Ctn</strong></td>
          <td class="num">${fmtNum(c.nettPerRoll, 2)} kg</td>
          <td>
            <div class="carton-btn-strip">
              ${rollBtns}
              <button type="button" class="btn-info-ghost btn-sm" data-print-ctn-all="${escapeHtml(c.id)}" title="Print Semua Label 1R–6R">Print 1–6R</button>
            </div>
          </td>
          <td><div class="action-group">
            <button type="button" class="btn-burgundy-ghost btn-sm" data-edit-ctn="${escapeHtml(c.id)}">Edit</button>
            <button type="button" class="btn-danger-ghost btn-sm" data-del-ctn="${escapeHtml(c.id)}">Del</button>
          </div></td>
        </tr>`;
      }).join("");

  body.querySelectorAll("[data-print-ctn-tier]").forEach((btn) => btn.addEventListener("click", () => {
    const [id, rStr] = btn.dataset.printCtnTier.split("|");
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
    if (confirm(isId ? `Hapus permanen database karton "${btn.dataset.delCtn}"?` : `Permanently delete carton database "${btn.dataset.delCtn}"?`)) {
      await deleteCartonDbItemFromFirebase(btn.dataset.delCtn);
    }
  }));
}

function updateCartonModalPreview() {
  const grid = document.getElementById("ctnModalPreviewGrid"); if (!grid) return;
  const prefix = (document.getElementById("ctnPrefix")?.value || "SPS-PROD").trim().toUpperCase().replace(/[^A-Z0-9\-]/g, "") || "SPS-PROD";
  const stdRolls = Math.max(1, parseInt(document.getElementById("ctnStdRolls")?.value, 10) || 6);
  const nett = Math.max(0.05, parseFloat(document.getElementById("ctnNettPerRoll")?.value) || 2.0);
  const tiers = getCartonRollTiers(stdRolls);

  grid.innerHTML = tiers.map((r) => {
    const isStd = r === stdRolls;
    return `<div class="carton-bc-card ${isStd ? "is-std" : ""}">
      <div class="bc-card-title">1 Karton Isi ${r} Roll ${isStd ? "(STD)" : "(Ecer)"}</div>
      <svg id="ctnPrevSvg_${r}"></svg>
      <small class="muted">${fmtNum(r * nett, 2)} kg nett</small>
    </div>`;
  }).join("");

  if (typeof JsBarcode !== "undefined") {
    tiers.forEach((r) => {
      const el = document.getElementById(`ctnPrevSvg_${r}`);
      if (!el) return;
      try {
        JsBarcode(el, makeCartonRollBarcode(prefix, r), { format: "CODE128", width: 1.4, height: 36, displayValue: true, fontSize: 10, margin: 2 });
      } catch (_) {}
    });
  }
}

function openCartonDbModal(item = null) {
  syncProductSelectOptions();
  const norm = item ? normalizeCartonDbItem(item) : null;
  document.getElementById("cartonDbModalTitle").textContent = norm ? `Edit Karton & Barcode — ${norm.prefix}` : "Tambah Produk Database Karton & Barcode";
  document.getElementById("ctnEditId").value = norm ? norm.id : "";
  document.getElementById("ctnPrefix").value = norm ? norm.prefix : `SPS-CTN${String((state.cartonDb.length % 99) + 1).padStart(2, "0")}`;
  document.getElementById("ctnCategory").value = norm ? norm.category : "HG";
  document.getElementById("ctnStdRolls").value = norm ? norm.stdRolls : 6;
  document.getElementById("ctnProduct").value = norm ? norm.product : (getAllKnownProducts()[0] || PRODUCT_CATALOG[0]);
  document.getElementById("ctnNettPerRoll").value = norm ? norm.nettPerRoll : 2.0;
  updateCartonModalPreview();
  document.getElementById("cartonDbModal").classList.add("open");
}
function closeCartonDbModal() { document.getElementById("cartonDbModal")?.classList.remove("open"); }

function printCartonBarcodeLabels(ctn, rollList = [1, 2, 3, 4, 5, 6]) {
  const labels = rollList.map((r) => ({
    rolls: r,
    code: makeCartonRollBarcode(ctn.prefix, r),
    isStd: r === ctn.stdRolls,
    nettKg: +(r * ctn.nettPerRoll).toFixed(2)
  }));

  const cardsHtml = labels.map((lb, idx) => `
    <div class="label-card">
      <div class="lbl-co">PT. SURYA PACKAGING SENTOSA — STRETCH FILM</div>
      <div class="lbl-prod">${escapeHtml(ctn.product)}</div>
      <div class="lbl-meta">1 KARTON ISI ${fmtNum(lb.rolls)} ROLL ${lb.isStd ? "(STANDAR)" : "(ECER / PARTIAL)"} • ${fmtNum(lb.nettKg, 2)} kg</div>
      <div class="svg-wrap"><svg id="printCtnSvg_${idx}"></svg></div>
      <div class="lbl-foot">Kategori: ${escapeHtml(ctn.category)} • Scan langsung pada Surat Jalan FG</div>
    </div>
  `).join("");

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Stiker Barcode Karton — ${escapeHtml(ctn.prefix)}</title>
  <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js"><\/script>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: Arial, Helvetica, sans-serif; background: #f3f4f6; color: #111; padding: 14px; }
    .bar-noprint { background: #2b0913; color: #fff; padding: 10px 16px; border-radius: 8px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; }
    .bar-noprint button { background: #fff; color: #2b0913; border: none; padding: 6px 14px; border-radius: 6px; font-weight: 700; cursor: pointer; margin-left: 8px; }
    .labels-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; max-width: 780px; margin: 0 auto; }
    .label-card { background: #fff; border: 1.8px solid #111; border-radius: 8px; padding: 10px 12px; text-align: center; break-inside: avoid; }
    .lbl-co { font-size: 9.5px; font-weight: 800; letter-spacing: 0.6px; border-bottom: 1px solid #333; padding-bottom: 4px; margin-bottom: 6px; }
    .lbl-prod { font-size: 12px; font-weight: 800; margin-bottom: 4px; min-height: 28px; display: flex; align-items: center; justify-content: center; }
    .lbl-meta { font-size: 10.5px; font-weight: 800; background: #eee; padding: 3px 8px; border-radius: 4px; display: inline-block; margin-bottom: 6px; }
    .svg-wrap svg { max-width: 100%; height: auto; }
    .lbl-foot { font-size: 9px; color: #444; margin-top: 3px; }
    @media print { body { background: #fff; padding: 0; } .bar-noprint { display: none !important; } .labels-grid { max-width: none; } }
  </style>
</head>
<body>
  <div class="bar-noprint">
    <span><strong>Cetak Stiker Barcode Karton</strong> — ${escapeHtml(ctn.product)} (${labels.length} Label)</span>
    <div><button onclick="window.print()">Cetak Stiker Sekarang</button><button onclick="window.close()">Tutup</button></div>
  </div>
  <div class="labels-grid">${cardsHtml}</div>
  <script>
    window.onload = function() {
      var list = ${JSON.stringify(labels)};
      if (typeof JsBarcode !== "undefined") {
        list.forEach(function(lb, idx) {
          JsBarcode("#printCtnSvg_" + idx, lb.code, { format: "CODE128", width: 2, height: 50, displayValue: true, fontSize: 13, margin: 4 });
        });
      }
    };
  <\/script>
</body>
</html>`;

  const w = window.open("", "_blank", "width=860,height=680");
  if (!w) { showToast("warning", "Popup Diblokir", "Izinkan popup browser untuk mencetak stiker barcode."); return; }
  w.document.open(); w.document.write(html); w.document.close();
}

/* ============================================================================
   SURAT JALAN FINISH GOOD (SJ FG) — AUTO-TRIGGER LIVE SCANNER,
   ALAMAT DARI PPIC -> ALAMAT CUSTOMER & PRINT NCR 3 LAPIS
============================================================================ */
function updateSjScannerConnStatus() {
  const pill = document.getElementById("sjScannerConnPill");
  const txt = document.getElementById("sjScannerConnText");
  if (!pill || !txt) return;
  const online = typeof navigator === "undefined" ? true : navigator.onLine;
  if (online) {
    pill.classList.remove("disconnected");
    txt.textContent = db ? "Server Firebase & Scanner Connected — Siap Scan" : "Scanner Ready (Local Mode) — Siap Scan";
  } else {
    pill.classList.add("disconnected");
    txt.textContent = "Server Offline — Cek Koneksi Jaringan";
  }
}

function flashSjLiveFeed(isOk, message) {
  const feed = document.getElementById("sjScannerLiveFeed");
  const msgEl = document.getElementById("sjLastScanMsg");
  if (msgEl) msgEl.textContent = message;
  if (!feed) return;
  feed.classList.remove("scan-flash-ok", "scan-flash-err");
  void feed.offsetWidth;
  feed.classList.add(isOk ? "scan-flash-ok" : "scan-flash-err");
  setTimeout(() => { feed.classList.remove("scan-flash-ok", "scan-flash-err"); }, 1600);
}

function getSjAvailableStockForSelectedSpk() {
  const spk = (document.getElementById("sjSpk")?.value || "").trim();
  const product = (document.getElementById("sjProduct")?.value || "").trim();
  const editId = (document.getElementById("sjEditId")?.value || "").trim() || null;
  if (!spk || !product) return { spkAvail: 0, productAvail: 0, maxAvail: 0 };

  const fgLedger = getFgLedger(editId);
  const spkItem = fgLedger.find((f) => String(f.code || "").trim().toUpperCase() === spk.toUpperCase());
  const spkAvail = spkItem ? Math.max(0, spkItem.availRolls) : 0;
  const productAvail = getAvailableFgStockRolls(product, parseMicronFromProduct(product), editId);
  const maxAvail = Math.max(spkAvail, productAvail);
  return { spkAvail, productAvail, maxAvail };
}

function updateSjStockAlert() {
  const alertEl = document.getElementById("sjStockAlert");
  const txtEl = document.getElementById("sjStockAlertText");
  const badgeEl = document.getElementById("sjStockAlertBadge");
  if (!alertEl || !txtEl || !badgeEl) return;

  const spk = (document.getElementById("sjSpk")?.value || "").trim();
  const scannedRolls = sjActiveScans.reduce((s, x) => s + (Number(x.totalRolls) || 0), 0);
  if (!spk) { alertEl.classList.remove("show", "is-ok"); return; }

  const stockInfo = getSjAvailableStockForSelectedSpk();
  if (scannedRolls > stockInfo.maxAvail) {
    const excess = scannedRolls - stockInfo.maxAvail;
    alertEl.classList.add("show");
    alertEl.classList.remove("is-ok");
    txtEl.textContent = `PERINGATAN STOK MINUS: Total scan (${fmtNum(scannedRolls)} Roll) melebihi saldo FG Stock tersedia (${fmtNum(stockInfo.maxAvail)} Roll).`;
    badgeEl.textContent = `Lebih +${fmtNum(excess)} Roll (Tercatat di Audit Log jika disimpan)`;
  } else if (scannedRolls > 0) {
    alertEl.classList.add("show", "is-ok");
    txtEl.textContent = `Saldo FG Stock mencukupi untuk pengiriman ini (Sisa setelah SJ: ${fmtNum(stockInfo.maxAvail - scannedRolls)} Roll).`;
    badgeEl.textContent = `Stok FG Ready: ${fmtNum(stockInfo.maxAvail)} Roll`;
  } else {
    alertEl.classList.remove("show", "is-ok");
  }
}

function applySpkToSjModal(spk) {
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

  if (!spk) {
    setVal("sjSpk", ""); setVal("sjCustomer", ""); setVal("sjAlamat", ""); setVal("sjKirimKe", ""); setVal("sjProduct", "");
    setTxt("sjSummarySpkBadge", "Belum Pilih SPK");
    setTxt("sjSumCustomer", "—"); setTxt("sjSumProductSpec", "—"); setTxt("sjSumTargetOrder", "—");
    setTxt("sjSumAlamat", "—"); setTxt("sjSumKirimKe", "—");
    updateSjStockAlert();
    return;
  }

  const editId = (document.getElementById("sjEditId")?.value || "").trim() || null;
  const mjo = (state.mktJobOrders || []).map((m) => normalizeMktJobOrder(m)).find((m) => m.spk === spk);
  const jo = (state.ppicJobOrders || []).map((j) => normalizeJobOrder(j)).find((j) => j.spk === spk);
  const fgItem = getFgLedger(editId).find((f) => f.code === spk);

  const customer = mjo?.customer || jo?.customer || "-";
  const product = mjo?.product || jo?.product || fgItem?.name || PRODUCT_CATALOG[0];
  const micron = mjo?.micron || jo?.micron || parseMicronFromProduct(product);
  const width = mjo?.width || jo?.width || 500;
  const length = mjo?.length || jo?.length || 300;
  const layer = mjo?.layer || jo?.layer || "3L";
  const orderRolls = mjo?.qtyRolls || jo?.qtyRolls || fgItem?.availRolls || 0;
  const shipped = getShippedRollsForSpk(spk, editId);
  const remRolls = Math.max(0, orderRolls - shipped);
  const readyFg = Math.max(fgItem ? fgItem.availRolls : 0, getAvailableFgStockRolls(product, micron, editId));
  const addr = resolveCustomerAddress(customer);

  setVal("sjSpk", spk);
  setVal("sjCustomer", customer);
  setVal("sjAlamat", addr.alamat);
  setVal("sjKirimKe", addr.kirimKe);
  setVal("sjProduct", product);

  setTxt("sjSummarySpkBadge", `SPK: ${spk}`);
  setTxt("sjSumCustomer", customer);
  setTxt("sjSumProductSpec", `${product} (${micron}µm × ${width}mm × ${fmtNum(length)}m • ${layer})`);
  setTxt("sjSumTargetOrder", `Order: ${fmtNum(orderRolls)} R | Sisa Kirim: ${fmtNum(remRolls)} R | FG Ready: ${fmtNum(readyFg)} R`);
  setTxt("sjSumAlamat", addr.alamat !== "-" ? addr.alamat : "Belum diisi (lengkapi di menu PPIC — Alamat Customer)");
  setTxt("sjSumKirimKe", addr.kirimKe !== "-" ? addr.kirimKe : (addr.alamat !== "-" ? addr.alamat : "Belum diisi (lengkapi di menu PPIC — Alamat Customer)"));

  document.getElementById("sjSpkPick")?.blur();
  updateSjStockAlert();
  flashSjLiveFeed(true, `SPK ${spk} aktif (${product}). Silakan langsung tembak barcode karton produk ini.`);
}

function processSjAutoBarcodeScan(rawCode) {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) return;

  const selectedSpk = (document.getElementById("sjSpk")?.value || "").trim();
  const selectedProduct = (document.getElementById("sjProduct")?.value || "").trim();
  if (!selectedSpk || !selectedProduct) {
    playScanBeep(false);
    flashSjLiveFeed(false, "Pilih SPK / PO terlebih dahulu di bagian paling atas sebelum melakukan scan.");
    showToast("warning", "SPK Belum Dipilih", "Pilih SPK / PO terlebih dahulu sebelum menembak barcode.");
    return;
  }

  const bc = resolveBarcodeFromCartonDb(code);
  if (!bc) {
    playScanBeep(false);
    flashSjLiveFeed(false, `INVALID BARCODE: Kode "${code}" tidak terdaftar di Database Karton & Barcode.`);
    showToast("error", "Invalid Barcode", `Kode "${code}" tidak ditemukan di Bahan Pembantu — Database Karton & Barcode.`);
    return;
  }

  if (selectedProduct.toLowerCase().trim() !== bc.product.toLowerCase().trim()) {
    playScanBeep(false);
    flashSjLiveFeed(false, `INVALID BARCODE PRODUCT: SPK ini untuk "${selectedProduct}", bukan "${bc.product}" (${code}).`);
    showToast("error", "Invalid Barcode Product", `Barcode ${code} adalah "${bc.product}", tidak sesuai dengan produk SPK "${selectedProduct}".`, 5500);
    return;
  }

  const existing = sjActiveScans.find((s) => s.code.toUpperCase() === bc.code.toUpperCase());
  if (existing) {
    existing.scanQty += 1;
    existing.totalRolls = existing.scanQty * existing.rollsPerUnit;
    existing.nettKg = +(existing.totalRolls * bc.nettPerRoll).toFixed(2);
  } else {
    sjActiveScans.push({
      code: bc.code, product: bc.product, type: bc.type,
      scanQty: 1, rollsPerUnit: bc.rollsPerUnit,
      totalRolls: bc.rollsPerUnit, nettKg: +(bc.rollsPerUnit * bc.nettPerRoll).toFixed(2)
    });
  }

  playScanBeep(true);
  renderSjScanList();
  flashSjLiveFeed(true, `Scan OK: ${bc.code} (+1 Karton = +${bc.rollsPerUnit} Rolls) • ${bc.product}`);
}

function renderSjScanList() {
  const body = document.getElementById("sjScanListBody");
  const stEl = document.getElementById("sjScanLiveStatus"), totEl = document.getElementById("sjScanLiveTotal");
  const actHead = document.getElementById("sjScanActionColHead");
  const btnUnlock = document.getElementById("btnSjUnlockModif");
  const btnReset = document.getElementById("btnSjClearScans");
  if (!body) return;

  if (actHead) actHead.style.display = sjScanModifUnlocked ? "" : "none";
  if (btnReset) btnReset.style.display = sjScanModifUnlocked ? "" : "none";
  if (btnUnlock) {
    btnUnlock.textContent = sjScanModifUnlocked ? "Kunci Modif Qty Scan" : "Modif Qty Scan (Verifikasi Akun)";
    btnUnlock.className = sjScanModifUnlocked ? "btn-success btn-sm" : "btn-burgundy-ghost btn-sm";
  }

  let totCrt = 0, totStdCrt = 0, totEcrCrt = 0, totRolls = 0, totNett = 0;
  sjActiveScans.forEach((s) => {
    totCrt += s.scanQty; totRolls += s.totalRolls; totNett += s.nettKg;
    if (s.type === "CARTON_STD") totStdCrt += s.scanQty;
    else totEcrCrt += s.scanQty;
  });

  if (stEl) stEl.textContent = `Hasil Scan Live: ${fmtNum(totCrt)} Karton (${fmtNum(totStdCrt)} Std • ${fmtNum(totEcrCrt)} Ecer)`;
  if (totEl) totEl.textContent = `Total Aktual Scan: ${fmtNum(totRolls)} Rolls (${fmtNum(totNett, 1)} kg)`;

  const qtyEl = document.getElementById("sjQtyRolls"), kgEl = document.getElementById("sjNettKg");
  if (qtyEl) qtyEl.value = totRolls;
  if (kgEl) kgEl.value = +totNett.toFixed(1);

  updateSjStockAlert();

  const colSpan = sjScanModifUnlocked ? 8 : 7;
  body.innerHTML = !sjActiveScans.length
    ? `<tr><td colspan="${colSpan}" class="table-empty">Belum ada barcode di-scan. Pilih SPK di atas lalu langsung tembak barcode karton produk yang sesuai.</td></tr>`
    : sjActiveScans.map((s, idx) => {
        const isStd = s.type === "CARTON_STD";
        const typeLbl = isStd ? `Karton Std (${s.rollsPerUnit}R)` : `Karton Ecer (${s.rollsPerUnit}R)`;
        const qtyCell = sjScanModifUnlocked
          ? `<input type="number" class="input-table sm" data-scan-qty-idx="${idx}" value="${s.scanQty}" min="1" step="1" />`
          : `<strong>${fmtNum(s.scanQty)}</strong>`;
        const delCell = sjScanModifUnlocked
          ? `<td><button type="button" class="btn-danger-ghost btn-sm" data-scan-del-idx="${idx}">&times;</button></td>`
          : "";
        return `<tr>
          <td><strong>${escapeHtml(s.code)}</strong></td>
          <td>${escapeHtml(s.product)}</td>
          <td><span class="pill ${isStd ? "pill-burgundy" : "pill-warning"}">${typeLbl}</span></td>
          <td class="num">${qtyCell}</td>
          <td class="num">${fmtNum(s.rollsPerUnit)} R</td>
          <td class="num col-sim-highlight"><strong>${fmtNum(s.totalRolls)} R</strong></td>
          <td class="num">${fmtNum(s.nettKg, 1)}</td>
          ${delCell}
        </tr>`;
      }).join("");

  if (sjScanModifUnlocked) {
    body.querySelectorAll("[data-scan-qty-idx]").forEach((inp) => inp.addEventListener("input", () => {
      const i = parseInt(inp.dataset.scanQtyIdx, 10);
      if (!sjActiveScans[i]) return;
      const q = Math.max(1, parseInt(inp.value, 10) || 1);
      const nettPerRoll = sjActiveScans[i].totalRolls > 0 ? sjActiveScans[i].nettKg / sjActiveScans[i].totalRolls : 2.0;
      sjActiveScans[i].scanQty = q;
      sjActiveScans[i].totalRolls = q * sjActiveScans[i].rollsPerUnit;
      sjActiveScans[i].nettKg = +(sjActiveScans[i].totalRolls * nettPerRoll).toFixed(2);
      renderSjScanList();
    }));
    body.querySelectorAll("[data-scan-del-idx]").forEach((btn) => btn.addEventListener("click", () => {
      sjActiveScans.splice(parseInt(btn.dataset.scanDelIdx, 10), 1);
      renderSjScanList();
    }));
  }
}

function handleGlobalSjScannerKeydown(e) {
  const sjModal = document.getElementById("fgSjModal");
  if (!sjModal || !sjModal.classList.contains("open")) return;
  if (document.getElementById("passwordModal")?.classList.contains("open")) return;

  const active = document.activeElement;
  const isTypingField = active && (
    (active.tagName === "INPUT" && !active.readOnly && active.type !== "hidden") ||
    active.tagName === "TEXTAREA"
  );
  if (isTypingField) return;
  if (e.ctrlKey || e.altKey || e.metaKey) return;

  const now = Date.now();
  if (now - sjScanLastKeyTime > 260) sjScanKeyBuffer = "";
  sjScanLastKeyTime = now;

  if (e.key === "Enter") {
    if (sjScanKeyBuffer.length >= 3) {
      e.preventDefault();
      e.stopPropagation();
      const captured = sjScanKeyBuffer;
      sjScanKeyBuffer = "";
      processSjAutoBarcodeScan(captured);
    }
    return;
  }
  if (e.key && e.key.length === 1) sjScanKeyBuffer += e.key;
}

function renderFgSjPage() {
  const body = document.getElementById("fgSjBody"); if (!body) return;
  const isId = state.lang === "id", todayStr = getLocalTodayStr();
  const q = (document.getElementById("fgSjSearch")?.value || "").trim().toLowerCase();
  const all = (state.fgSuratJalan || []).map((s) => normalizeFgSj(s));

  const totRolls = all.reduce((s, x) => s + x.qtyRolls, 0);
  const totKg = all.reduce((s, x) => s + x.nettKg, 0);
  const todayRolls = all.filter((x) => x.date === todayStr).reduce((s, x) => s + x.qtyRolls, 0);

  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setText("fgSjKpiCount", fmtNum(all.length));
  setText("fgSjKpiRolls", `${fmtNum(totRolls)} Rolls`);
  setText("fgSjKpiTon", `${fmtNum(totKg / 1000, 2)} Ton`);
  setText("fgSjKpiToday", `${fmtNum(todayRolls)} Rolls`);

  const visible = all.filter((x) => !q || x.sjNo.toLowerCase().includes(q) || x.spk.toLowerCase().includes(q) || x.customer.toLowerCase().includes(q) || x.product.toLowerCase().includes(q));
  body.innerHTML = !visible.length
    ? `<tr><td colspan="11" class="table-empty">${isId ? "Belum ada data Surat Jalan Finish Good (SJ FG)." : "No Finish Good Delivery Orders (SJ FG) found."}</td></tr>`
    : visible.map((x) => `<tr>
        <td>${escapeHtml(x.date)}</td>
        <td><strong>${escapeHtml(x.sjNo)}</strong></td>
        <td><strong>${escapeHtml(x.spk)}</strong></td>
        <td>${escapeHtml(x.customer)}</td>
        <td>${escapeHtml(x.product)}</td>
        <td class="num">${fmtNum(x.crtQty)} Crt / ${fmtNum(x.ecrQty)} Ecr</td>
        <td class="num col-sim-highlight"><strong>${fmtNum(x.qtyRolls)}</strong></td>
        <td class="num">${fmtNum(x.nettKg, 1)}</td>
        <td>${escapeHtml(x.noPol || x.vehicle)}${x.expedisi ? ` <span class="text-muted">(${escapeHtml(x.expedisi)})</span>` : ""}</td>
        <td class="wrap-col">${escapeHtml(x.notes || "—")}</td>
        <td><div class="action-group">
          <button type="button" class="btn-info-ghost btn-sm" data-print-sj="${escapeHtml(x.id)}" title="Print Surat Jalan NCR 3 Lapis">NCR 3x</button>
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
    if (confirm(`${isId ? "Hapus permanen Surat Jalan" : "Permanently delete Delivery Order"} "${btn.dataset.delSj}"?`)) {
      await deleteFgSjFromFirebase(btn.dataset.delSj);
    }
  }));
}

function openFgSjModal(sj = null) {
  syncProductSelectOptions();
  const norm = sj ? normalizeFgSj(sj) : null, today = getLocalTodayStr();
  sjScanModifUnlocked = false;
  sjScanModifReason = "";
  sjScanKeyBuffer = "";

  document.getElementById("fgSjModalTitle").textContent = norm ? `Edit SJ FG — ${norm.sjNo}` : t("sj_modal_title", "Buat Surat Jalan FG (Auto-Scan & Print NCR 3 Lapis)");
  document.getElementById("sjEditId").value = norm ? norm.id : "";
  document.getElementById("sjDate").value = norm ? norm.date : today;
  document.getElementById("sjNo").value = norm ? norm.sjNo : `CT-${today.replace(/-/g, "").slice(2)}${String((state.fgSuratJalan.length % 99) + 1).padStart(2, "0")}`;
  document.getElementById("sjPiPo").value = norm ? norm.piPo : "BY PO";
  document.getElementById("sjNoPol").value = norm ? (norm.noPol === "-" ? "" : norm.noPol) : "";
  document.getElementById("sjExpedisi").value = norm ? norm.expedisi : "";
  document.getElementById("sjNoSeal").value = norm ? norm.noSeal : "";
  document.getElementById("sjNotes").value = norm ? norm.notes : "";

  const spkSel = document.getElementById("sjSpkPick");
  if (norm && norm.spk) {
    if (spkSel && !Array.from(spkSel.options).some((o) => o.value === norm.spk)) {
      const opt = document.createElement("option");
      opt.value = norm.spk; opt.textContent = `${norm.spk} — ${norm.customer} | ${norm.product}`;
      spkSel.appendChild(opt);
    }
    if (spkSel) spkSel.value = norm.spk;
    applySpkToSjModal(norm.spk);
    if (norm.alamat && document.getElementById("sjAlamat").value === "-") {
      document.getElementById("sjAlamat").value = norm.alamat;
      document.getElementById("sjSumAlamat").textContent = norm.alamat;
    }
    if (norm.kirimKe && document.getElementById("sjKirimKe").value === "-") {
      document.getElementById("sjKirimKe").value = norm.kirimKe;
      document.getElementById("sjSumKirimKe").textContent = norm.kirimKe;
    }
  } else {
    if (spkSel) spkSel.value = "";
    applySpkToSjModal("");
  }

  sjActiveScans = norm && Array.isArray(norm.scans) ? JSON.parse(JSON.stringify(norm.scans)) : [];
  sjOriginalScansSnapshot = JSON.parse(JSON.stringify(sjActiveScans));
  renderSjScanList();
  updateSjScannerConnStatus();
  if (!norm) {
    const msgEl = document.getElementById("sjLastScanMsg");
    if (msgEl) msgEl.textContent = "Pilih SPK di atas, lalu langsung tembak barcode karton (wajib scan minimal 1 karton).";
  }
  document.getElementById("fgSjModal").classList.add("open");
}

function closeFgSjModal() {
  sjScanModifUnlocked = false;
  sjScanModifReason = "";
  sjOriginalScansSnapshot = [];
  sjScanKeyBuffer = "";
  document.getElementById("fgSjModal")?.classList.remove("open");
}

/* PRINT SURAT JALAN NCR 3 LAPIS */
function printFgSjNcrDocument(sj) {
  const dateDisplay = formatDmySlash(sj.date);
  const fmtDec = (n) => (Number(n) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const itemRows = (sj.scans && sj.scans.length)
    ? sj.scans.map((s) => {
        const isStd = s.type === "CARTON_STD";
        const descExtra = isStd ? ` [Karton Std ${s.rollsPerUnit} R]` : ` [Karton Ecer ${s.rollsPerUnit} R]`;
        return { code: s.code, name: `${s.product}${descExtra}`, crt: s.scanQty, ecr: 0, sat: s.totalRolls };
      })
    : [{ code: sj.spk || "FG-STRETCH", name: sj.product, crt: sj.crtQty || 0, ecr: sj.ecrQty || 0, sat: sj.qtyRolls || 0 }];

  const sumCrt = itemRows.reduce((a, r) => a + r.crt, 0);
  const sumEcr = itemRows.reduce((a, r) => a + r.ecr, 0);
  const sumSat = itemRows.reduce((a, r) => a + r.sat, 0);

  const copies = [
    { key: "putih", badge: "ASLI (PUTIH : FINANCE)", tint: "#ffffff" },
    { key: "merah", badge: "COPY 1 (MERAH : ACCOUNTING)", tint: "#fff4f6" },
    { key: "kuning", badge: "COPY 2 (KUNING : CUSTOMER)", tint: "#fffbeb" }
  ];

  const renderSheet = (cp) => `
    <div class="ncr-sheet" style="background:${cp.tint};">
      <div class="sj-header">
        <div class="sj-co"><img src="./logosps.jpeg" alt="SPS" onerror="this.style.display='none';" /><div><div class="sj-co-name">PT. SURYA PACKAGING SENTOSA</div><div class="sj-co-sub">Stretch Film Division — Ngoro, Mojokerto</div></div></div>
        <div class="sj-title-wrap"><div class="sj-title">SURAT JALAN</div><div class="sj-copy-tag">${cp.badge}</div></div>
        <div class="sj-page-no">HAL : 1 of 1</div>
      </div>
      <div class="sj-meta">
        <table class="meta-tbl">
          <tr><td class="lbl">Nama Langganan</td><td class="sep">:</td><td><strong>${escapeHtml(sj.customer)}</strong></td></tr>
          <tr><td class="lbl">Alamat</td><td class="sep">:</td><td>${escapeHtml(sj.alamat || "-")}</td></tr>
          <tr><td class="lbl">No. seal</td><td class="sep">:</td><td>${escapeHtml(sj.noSeal || "-")} &nbsp;&nbsp; Container no. : -</td></tr>
          <tr><td class="lbl">Expedisi</td><td class="sep">:</td><td>${escapeHtml(sj.expedisi || "-")}</td></tr>
          <tr><td class="lbl">Diangkut dengan</td><td class="sep">:</td><td>No. pol : <strong>${escapeHtml(sj.noPol || sj.vehicle || "-")}</strong></td></tr>
        </table>
        <table class="meta-tbl">
          <tr><td class="lbl">Tanggal</td><td class="sep">:</td><td>${escapeHtml(dateDisplay)}</td></tr>
          <tr><td class="lbl">Surat jalan</td><td class="sep">:</td><td><strong>${escapeHtml(sj.sjNo)}</strong></td></tr>
          <tr><td class="lbl">No. MO / SPK</td><td class="sep">:</td><td><strong>${escapeHtml(sj.spk)}</strong></td></tr>
          <tr><td class="lbl">PI / PO</td><td class="sep">:</td><td>${escapeHtml(sj.piPo || "BY PO")}</td></tr>
          <tr><td class="lbl">Kirim ke</td><td class="sep">:</td><td>${escapeHtml(sj.kirimKe || sj.alamat || sj.customer)}</td></tr>
        </table>
      </div>
      <table class="sj-items">
        <thead><tr><th style="width:155px;">Kode Barang</th><th>Jenis Barang</th><th class="num" style="width:74px;">Crt</th><th class="num" style="width:74px;">Ecr</th><th class="num" style="width:92px;">Sat (Rolls)</th></tr></thead>
        <tbody>${itemRows.map((r) => `<tr><td>${escapeHtml(r.code)}</td><td><strong>${escapeHtml(r.name)}</strong></td><td class="num">${fmtDec(r.crt)}</td><td class="num">${fmtDec(r.ecr)}</td><td class="num"><strong>${fmtDec(r.sat)}</strong></td></tr>`).join("")}</tbody>
        <tfoot><tr><td colspan="2" style="text-align:right;padding-right:12px;">Total (Nett: ${fmtNum(sj.nettKg, 1)} kg) :</td><td class="num">${fmtDec(sumCrt)}</td><td class="num">${fmtDec(sumEcr)}</td><td class="num"><strong>${fmtDec(sumSat)}</strong></td></tr></tfoot>
      </table>
      <div class="sj-sigs">
        <div class="sig-col"><div>Gudang</div><div class="sig-space">( &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; )</div></div>
        <div class="sig-col"><div>Ekspedisi</div><div class="sig-space">( &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; )</div></div>
        <div class="sig-col"><div>${escapeHtml(dateDisplay)}<br/>Ka. Administrasi</div><div class="sig-space">( &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; )</div></div>
        <div class="sig-col"><div>Pengangkutan</div><div class="sig-space">( &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; )</div></div>
        <div class="sig-col"><div>Barang telah diterima<br/>dalam keadaan baik &amp; benar</div><div class="sig-space">( &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; )</div></div>
      </div>
      <div class="ncr-strip">
        <span class="${cp.key === "putih" ? "active-ply" : ""}">PUTIH : FINANCE</span>
        <span class="${cp.key === "merah" ? "active-ply" : ""}">MERAH : ACCOUNTING</span>
        <span class="${cp.key === "kuning" ? "active-ply" : ""}">KUNING : CUSTOMER</span>
      </div>
    </div>
  `;

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>SURAT JALAN NCR 3 LAPIS — ${escapeHtml(sj.sjNo)}</title>
  <style>
    @page { size: 215mm 140mm; margin: 7mm 10mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: "Courier New", Courier, monospace; font-size: 11px; color: #111; background: #eee; line-height: 1.35; }
    .toolbar-noprint { background: #2b0913; color: #fff; padding: 10px 18px; display: flex; justify-content: space-between; align-items: center; font-family: sans-serif; position: sticky; top: 0; z-index: 10; }
    .toolbar-noprint button { background: #fff; color: #2b0913; border: none; padding: 6px 14px; border-radius: 6px; font-weight: 700; cursor: pointer; margin-left: 8px; }
    .ncr-sheet { width: 100%; max-width: 790px; margin: 14px auto; padding: 12px 14px; border: 1px dashed #aaa; page-break-after: always; }
    .ncr-sheet:last-child { page-break-after: auto; }
    .sj-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px; }
    .sj-co { display: flex; align-items: center; gap: 8px; }
    .sj-co img { width: 34px; height: 34px; object-fit: contain; }
    .sj-co-name { font-size: 12px; font-weight: 700; }
    .sj-co-sub { font-size: 9.5px; }
    .sj-title-wrap { text-align: center; }
    .sj-title { font-size: 16px; font-weight: 700; letter-spacing: 1.5px; text-decoration: underline; }
    .sj-copy-tag { font-size: 9.5px; font-weight: 700; margin-top: 2px; }
    .sj-page-no { font-size: 10px; font-weight: 700; }
    .sj-meta { display: grid; grid-template-columns: 1.25fr 1fr; gap: 14px; margin-bottom: 8px; font-size: 10.5px; }
    .meta-tbl { width: 100%; border-collapse: collapse; }
    .meta-tbl td { padding: 1.5px 2px; vertical-align: top; }
    .meta-tbl td.lbl { width: 106px; }
    .meta-tbl td.sep { width: 8px; }
    .sj-items { width: 100%; border-collapse: collapse; margin-top: 4px; font-size: 10.5px; }
    .sj-items th { border-top: 1.5px solid #111; border-bottom: 1.5px solid #111; padding: 4px 5px; text-align: left; }
    .sj-items td { padding: 4px 5px; vertical-align: top; }
    .sj-items tbody tr:last-child td { padding-bottom: 16px; }
    .sj-items tfoot td { border-top: 1.5px solid #111; padding-top: 5px; font-weight: 700; }
    .num { text-align: right; }
    .sj-sigs { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; margin-top: 16px; text-align: center; font-size: 9.5px; }
    .sig-col { display: flex; flex-direction: column; justify-content: space-between; min-height: 70px; }
    .sig-space { margin-top: 38px; }
    .ncr-strip { display: flex; justify-content: space-around; margin-top: 10px; padding-top: 6px; border-top: 1px dashed #666; font-size: 9.5px; font-weight: 700; }
    .ncr-strip span { border: 1px solid #333; padding: 2px 10px; }
    .ncr-strip span.active-ply { background: #111; color: #fff; }
    @media print { body { background: #fff; } .toolbar-noprint { display: none !important; } .ncr-sheet { max-width: none; margin: 0; border: none; padding: 0; background: #fff !important; } }
  </style>
</head>
<body>
  <div class="toolbar-noprint">
    <span><strong>SURAT JALAN NCR 3 LAPIS</strong> — ${escapeHtml(sj.sjNo)} (${fmtNum(sumSat)} Rolls | ${fmtNum(sumCrt)} Karton)</span>
    <div>
      <button onclick="document.querySelectorAll('.ncr-sheet').forEach((el,i)=>{el.style.display=i===0?'block':'none';});window.print();document.querySelectorAll('.ncr-sheet').forEach((el)=>{el.style.display='block';});">Print 1 Lembar (Kertas NCR Karbon)</button>
      <button onclick="window.print()">Print 3 Lembar (Putih, Merah, Kuning)</button>
      <button onclick="window.close()">Tutup</button>
    </div>
  </div>
  ${copies.map(renderSheet).join("")}
</body>
</html>`;

  const w = window.open("", "_blank", "width=880,height=680");
  if (!w) { showToast("warning", "Popup Diblokir", "Izinkan popup browser untuk mencetak Surat Jalan NCR."); return; }
  w.document.open(); w.document.write(html); w.document.close();
}

/* ============================================================================
   PPIC LIVE STOCK RENDERERS (RM ZERO-C6, AUX, FG [ACC -> RESCHEDULE], TECH)
============================================================================ */
function renderPpicInventoryPage(type) {
  const cfgMap = {
    rm: { bodyId: "ppicRmBody", searchId: "rmSearch", itemsId: "rmKpiItems", qtyId: "rmKpiTotalQty", tonId: "rmKpiTotalTon", lowId: "rmKpiLow", valId: "rmKpiValue", unitSuffix: " kg", hasMrp: true },
    aux: { bodyId: "ppicAuxBody", searchId: "auxSearch", itemsId: "auxKpiItems", qtyId: "auxKpiTotalQty", tonId: null, lowId: "auxKpiLow", valId: "auxKpiValue", unitSuffix: "", hasMrp: true },
    tech: { bodyId: "ppicTechBody", searchId: "techSearch", itemsId: "techKpiItems", qtyId: "techKpiTotalQty", tonId: null, lowId: "techKpiLow", valId: "techKpiValue", unitSuffix: "", hasMrp: false }
  };
  const cfg = cfgMap[type]; if (!cfg) return;
  const body = document.getElementById(cfg.bodyId); if (!body) return;
  const isId = state.lang === "id";
  const q = (document.getElementById(cfg.searchId)?.value || "").toLowerCase();
  const ledger = getWarehouseLedger(type);
  const mrpMap = cfg.hasMrp ? computePpicMrp().itemDemandMap : {};

  let alertCount = 0;
  ledger.forEach((it) => {
    const req = Number(mrpMap[it.id]) || 0, rem = it.actualQty - req;
    if (it.actualQty <= 0 || (cfg.hasMrp && rem < 0) || (it.minStock > 0 && (cfg.hasMrp ? rem <= it.minStock : it.actualQty <= it.minStock))) alertCount++;
  });

  const totalActual = ledger.reduce((s, it) => s + it.actualQty, 0);
  document.getElementById(cfg.itemsId).textContent = fmtNum(ledger.length);
  document.getElementById(cfg.qtyId).textContent = `${fmtNum(totalActual, 0)}${cfg.unitSuffix}`;
  if (cfg.tonId) document.getElementById(cfg.tonId).textContent = `${fmtNum(totalActual / 1000, 2)} Ton`;
  document.getElementById(cfg.lowId).textContent = fmtNum(alertCount);
  document.getElementById(cfg.valId).textContent = fmtRp(ledger.reduce((s, it) => s + it.actualQty * (Number(it.price) || 0), 0));

  const visible = ledger.filter((it) => !q || it.code.toLowerCase().includes(q) || it.name.toLowerCase().includes(q) || it.category.toLowerCase().includes(q) || it.supplier.toLowerCase().includes(q));
  const colSpan = cfg.hasMrp ? 15 : 14;

  body.innerHTML = !visible.length
    ? `<tr><td colspan="${colSpan}" class="table-empty">${isId ? "Tidak ada item stok ditemukan." : "No stock items found."}</td></tr>`
    : visible.map((it) => {
        const dec = it.unit.toLowerCase() === "kg" ? 1 : 0, req = Number(mrpMap[it.id]) || 0, rem = it.actualQty - req;
        let statusLbl = "READY", statusCls = "pill-success", rowCls = "";
        if (it.actualQty <= 0) { statusLbl = isId ? "HABIS" : "OUT"; statusCls = "pill-danger"; rowCls = "row-delayed"; }
        else if (cfg.hasMrp && rem < 0) { statusLbl = isId ? "KURANG JO" : "SHORT FOR JO"; statusCls = "pill-danger"; rowCls = "row-delayed"; }
        else if (it.minStock > 0 && (cfg.hasMrp ? rem <= it.minStock : it.actualQty <= it.minStock)) { statusLbl = "LOW STOCK"; statusCls = "pill-warning"; rowCls = "row-low-stock"; }

        const reqCell = cfg.hasMrp ? `<td class="num">${req > 0 ? `<strong>${fmtNum(req, dec)}</strong>` : "0"}</td>` : "";
        return `<tr class="${rowCls}">
          <td><strong>${escapeHtml(it.code)}</strong></td>
          <td><strong>${escapeHtml(it.name)}</strong></td>
          <td>${escapeHtml(it.category)}</td>
          <td>${escapeHtml(it.supplier)}</td>
          <td class="num">${fmtNum(it.openQty, dec)}</td>
          <td class="num text-success">${it.bbmQty > 0 ? "+" + fmtNum(it.bbmQty, dec) : "0"}</td>
          <td class="num text-warning">${it.bbkQty > 0 ? "−" + fmtNum(it.bbkQty, dec) : "0"}</td>
          <td class="num col-sim-highlight"><strong>${fmtNum(it.actualQty, dec)}</strong></td>
          ${reqCell}
          <td>${escapeHtml(it.unit)}</td>
          <td class="num">${fmtNum(it.minStock)}</td>
          <td class="num">${fmtRp(it.price)}</td>
          <td class="num">${fmtRp(it.actualQty * (Number(it.price) || 0))}</td>
          <td><span class="pill ${statusCls}">${statusLbl}</span></td>
          <td><div class="action-group"><button type="button" class="btn-burgundy-ghost btn-sm" data-edit-inv="${escapeHtml(it.id)}">Edit</button><button type="button" class="btn-danger-ghost btn-sm" data-del-inv="${escapeHtml(it.id)}">Del</button></div></td>
        </tr>`;
      }).join("");
  bindInvRowActions(body);
}

function renderPpicFgPage() {
  const accBody = document.getElementById("ppicFgAccBody"), fgBody = document.getElementById("ppicFgBody");
  if (!accBody || !fgBody) return;
  const isId = state.lang === "id";

  const drRows = (state.dailyReports || []).map((raw, idx) => ({ raw, r: normalizeDailyReport(raw), idx }));
  const pendingAccRows = drRows
    .filter(({ r }) => r.ppicAccStatus !== "ACC" || (Number(r.ppicAccQty) || 0) !== r.qty)
    .sort((a, b) => (b.r.date || "").localeCompare(a.r.date || ""));

  const pendPill = document.getElementById("fgPendingCountPill");
  if (pendPill) pendPill.textContent = `${pendingAccRows.length} Pending / Variance`;

  accBody.innerHTML = !pendingAccRows.length
    ? `<tr><td colspan="9" class="table-empty">${isId ? "Semua hasil produksi Daily Report sudah di-ACC sesuai jumlah dan masuk ke FG Stock." : "All Daily Report production logs have been verified (ACC) and moved to FG Stock."}</td></tr>`
    : pendingAccRows.map(({ raw, r, idx }) => {
        const isAcc = r.ppicAccStatus === "ACC", valQty = isAcc ? (Number(r.ppicAccQty) || 0) : r.qty, variance = isAcc ? (valQty - r.qty) : 0, docKey = raw._id || `__idx_${idx}`;
        const statusHtml = isAcc
          ? (variance < 0 ? `<span class="pill pill-danger">RESCHEDULE (${fmtNum(Math.abs(variance))} R)</span>` : `<span class="pill pill-warning">VARIANCE (+${fmtNum(variance)})</span>`)
          : `<span class="pill pill-info">PENDING</span>`;
        return `<tr class="${isAcc && variance < 0 ? "row-reschedule" : ""}">
          <td>${escapeHtml(r.date)} <span class="text-muted">(S${r.shift})</span></td>
          <td><strong>${escapeHtml(r.spk)}</strong></td>
          <td>${escapeHtml(r.product)}</td>
          <td class="num"><strong>${fmtNum(r.qty)}</strong></td>
          <td class="num">${fmtNum(Math.max(0, (r.gross - r.core) * r.qty), 1)}</td>
          <td class="num"><input type="number" class="input-table acc-input" id="accQty_${escapeHtml(docKey)}" value="${valQty}" min="0" step="1" /></td>
          <td class="num ${variance < 0 ? "text-danger" : variance > 0 ? "text-info" : "text-muted"}">${isAcc ? `<strong>${variance > 0 ? "+" : ""}${fmtNum(variance)}</strong>` : "—"}</td>
          <td>${statusHtml}</td>
          <td><button type="button" class="btn-success btn-sm" data-acc-key="${escapeHtml(docKey)}" data-acc-idx="${idx}">${isAcc ? "Update ACC" : "ACC"}</button></td>
        </tr>`;
      }).join("");

  accBody.querySelectorAll("[data-acc-key]").forEach((btn) => btn.addEventListener("click", async () => {
    const origRaw = state.dailyReports[parseInt(btn.dataset.accIdx, 10)]; if (!origRaw) return;
    btn.disabled = true;
    await updateDailyReportAccInFirebase(origRaw._id || null, Math.max(0, parseInt(document.getElementById(`accQty_${btn.dataset.accKey}`)?.value, 10) || 0), normalizeDailyReport(origRaw));
    btn.disabled = false;
  }));

  const q = (document.getElementById("fgSearch")?.value || "").toLowerCase();
  const fgLedger = getFgLedger();
  const totAvailRolls = fgLedger.reduce((s, it) => s + it.availRolls, 0);
  const totAvailKg = fgLedger.reduce((s, it) => s + it.availNettKg, 0);
  const totSjRolls = (state.fgSuratJalan || []).reduce((s, x) => s + (Number(x.qtyRolls) || 0), 0);

  document.getElementById("fgKpiRolls").textContent = `${fmtNum(totAvailRolls)} Rolls`;
  document.getElementById("fgKpiTon").textContent = `${fmtNum(totAvailKg / 1000, 2)} Ton`;
  document.getElementById("fgKpiPending").textContent = `${fmtNum(pendingAccRows.length)} Logs`;
  document.getElementById("fgKpiShipped").textContent = `${fmtNum(totSjRolls)} Rolls`;
  document.getElementById("fgKpiItems").textContent = fmtNum(fgLedger.length);

  const visibleFg = fgLedger.filter((it) => !q || it.code.toLowerCase().includes(q) || it.name.toLowerCase().includes(q) || it.category.toLowerCase().includes(q));
  fgBody.innerHTML = !visibleFg.length
    ? `<tr><td colspan="11" class="table-empty">${isId ? "Belum ada stok Finish Good." : "No Finish Good inventory records yet."}</td></tr>`
    : visibleFg.map((it) => {
        const stLbl = it.availRolls <= 0 ? (isId ? "HABIS / TERKIRIM" : "SHIPPED / OUT") : (it.minStock > 0 && it.availRolls <= it.minStock) ? "LOW STOCK" : "READY";
        const stCls = it.availRolls <= 0 ? "pill-neutral" : (it.minStock > 0 && it.availRolls <= it.minStock) ? "pill-warning" : "pill-success";
        return `<tr class="${it.minStock > 0 && it.availRolls <= it.minStock && it.availRolls > 0 ? "row-low-stock" : ""}">
          <td><strong>${escapeHtml(it.code)}</strong></td>
          <td><strong>${escapeHtml(it.name)}</strong></td>
          <td>${escapeHtml(it.category)}</td>
          <td>${escapeHtml(it.supplier)}</td>
          <td class="num">${fmtNum(it.inRolls)}</td>
          <td class="num text-info">${it.sjRolls > 0 ? "−" + fmtNum(it.sjRolls) : "0"}</td>
          <td class="num col-sim-highlight"><strong>${fmtNum(it.availRolls)}</strong></td>
          <td class="num">${fmtNum(it.availNettKg, 1)}</td>
          <td class="num">${fmtNum(it.minStock)}</td>
          <td><span class="pill ${stCls}">${stLbl}</span></td>
          <td><div class="action-group"><button type="button" class="btn-burgundy-ghost btn-sm" data-edit-inv="${escapeHtml(it.id)}">Edit</button><button type="button" class="btn-danger-ghost btn-sm" data-del-inv="${escapeHtml(it.id)}">Del</button></div></td>
        </tr>`;
      }).join("");
  bindInvRowActions(fgBody);
}

function bindInvRowActions(container) {
  container.querySelectorAll("[data-edit-inv]").forEach((btn) => btn.addEventListener("click", () => { const target = state.ppicInventory.find((it) => it.id === btn.dataset.editInv); if (target) openInvItemModal(target.type, target); }));
  container.querySelectorAll("[data-del-inv]").forEach((btn) => btn.addEventListener("click", async () => { if (confirm(state.lang === "id" ? "Hapus permanen item stok ini?" : "Permanently delete this stock item?")) await deleteInvItemFromFirebase(btn.dataset.delInv); }));
}

function openInvItemModal(type, item = null) {
  const titleMap = { rm: "Raw Material Stock", aux: "Supporting Material", fg: "Finish Good Stock", tech: "Technical Stock" };
  const labelMap = { rm: ["Category / Grade", "Supplier", "Unit Price (Rp)"], aux: ["Category", "Supplier", "Unit Price (Rp)"], fg: ["Specs (µm / Grade)", "Location / Rack", "Total Nett Weight (kg)"], tech: ["Category", "Machine / Rack", "Unit Price (Rp)"] };
  const defaultUnits = { rm: "kg", aux: "pcs", fg: "Rolls", tech: "pcs" };
  document.getElementById("invItemModalTitle").textContent = (item ? "Edit " : "Add ") + (titleMap[type] || "Item");
  document.getElementById("invModalType").value = type; document.getElementById("invEditId").value = item ? item.id : "";
  document.getElementById("invCatLabel").textContent = labelMap[type][0]; document.getElementById("invSupLabel").textContent = labelMap[type][1]; document.getElementById("invPriceLabel").textContent = labelMap[type][2];
  document.getElementById("invCode").value = item ? item.code : ""; document.getElementById("invName").value = item ? item.name : "";
  document.getElementById("invCategory").value = item ? item.category : ""; document.getElementById("invSupplier").value = item ? item.supplier : "";
  document.getElementById("invQty").value = item ? item.qty : 0; document.getElementById("invUnit").value = item ? item.unit : defaultUnits[type];
  document.getElementById("invMinStock").value = item ? item.minStock : 0; document.getElementById("invPrice").value = item ? item.price : 0;
  document.getElementById("invItemModal").classList.add("open");
}
function closeInvItemModal() { document.getElementById("invItemModal")?.classList.remove("open"); }

/* ============================================================================
   FULL .TXT PARSERS & TEMPLATES (ZERO C6)
============================================================================ */
function parseSmartNumber(raw) {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : 0;
  let s = String(raw || "").trim().replace(/[^0-9.,\-]/g, ""); if (!s) return 0;
  if (s.includes(".") && s.includes(",")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else if (s.includes(",")) { const parts = s.split(","); s = parts[parts.length - 1].length === 3 ? s.replace(/,/g, "") : s.replace(",", "."); }
  const n = parseFloat(s); return Number.isFinite(n) ? n : 0;
}

function readDelimitedTxtLines(file, onRows) {
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const lines = String(e.target.result || "").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#") && !l.startsWith("//"));
      if (!lines.length) { showToast("warning", "Empty .TXT File", "No data lines found."); return; }
      const firstLine = lines[0], delims = ["\t", "|", ";", ","];
      let sep = "\t", bestCount = 0;
      delims.forEach((d) => { const cnt = firstLine.split(d).length - 1; if (cnt > bestCount) { bestCount = cnt; sep = d; } });
      const splitLine = (line) => line.split(sep).map((c) => c.trim().replace(/^"|"$/g, ""));
      onRows(lines.map(splitLine));
    } catch (err) { console.error(err); showToast("error", "TXT Read Error", err.message || "Invalid file."); }
  };
  reader.readAsText(file, "UTF-8");
}

function readTxtInventoryFile(file, type, onParsed) {
  readDelimitedTxtLines(file, (rows) => {
    const firstCols = rows[0].map((c) => normalizeHeaderKey(c));
    const hasHeader = firstCols.some((h) => ["code", "kode", "spk", "itemcode", "partcode", "name", "nama", "qty", "stock", "stok"].includes(h));
    const defaultUnit = type === "rm" ? "kg" : (type === "fg" ? "Rolls" : "pcs");
    const parsed = (hasHeader ? rows.slice(1) : rows).map((cols) => {
      if (cols.length < 2) return null;
      if (hasHeader) {
        const nr = {}; firstCols.forEach((h, i) => { nr[h] = cols[i] ?? ""; });
        const code = String(pickRowField(nr, ["code", "spk", "itemcode", "partcode", "kode"], "")).trim();
        const name = String(pickRowField(nr, ["name", "product", "itemname", "partname", "nama", "material"], code)).trim();
        if (!code && !name) return null;
        return {
          type, code: code || name.slice(0, 12).toUpperCase(), name: name || code,
          category: String(pickRowField(nr, ["category", "specs", "grade", "kategori"], "-")),
          supplier: String(pickRowField(nr, ["supplier", "location", "rack", "lokasi"], "-")),
          qty: parseSmartNumber(pickRowField(nr, ["qty", "rolls", "stock", "stok", "jumlah"], 0)),
          unit: String(pickRowField(nr, ["unit", "satuan"], defaultUnit)) || defaultUnit,
          minStock: parseSmartNumber(pickRowField(nr, ["minstock", "min", "safetystock"], 0)),
          price: parseSmartNumber(pickRowField(nr, ["nettkg", "pricerp", "price", "harga", "unitprice"], 0))
        };
      }
      const code = cols[0] || "", name = cols[1] || code; if (!code && !name) return null;
      return { type, code, name, category: cols[2] || "-", supplier: cols[3] || "-", qty: parseSmartNumber(cols[4] ?? 0), unit: cols[5] || defaultUnit, minStock: parseSmartNumber(cols[6] ?? 0), price: parseSmartNumber(cols[7] ?? 0) };
    }).filter((it) => it && !isLegacyC6Item(it));
    if (!parsed.length) { showToast("warning", "Invalid .TXT Format", "Gunakan pemisah TAB, |, ; atau , (lihat Template .TXT)."); return; }
    onParsed(parsed);
  });
}

function readTxtWhTxFile(file, warehouse, direction, onParsed) {
  readDelimitedTxtLines(file, (rows) => {
    const firstCols = rows[0].map((c) => normalizeHeaderKey(c));
    const hasHeader = firstCols.some((h) => ["date", "tanggal", "docno", "bbmno", "bbkno", "code", "kode", "qty"].includes(h));
    const defaultUnit = warehouse === "rm" ? "kg" : "pcs", isBbk = direction === "BBK";
    const parsed = (hasHeader ? rows.slice(1) : rows).map((cols, idx) => {
      if (cols.length < 3) return null;
      if (hasHeader) {
        const nr = {}; firstCols.forEach((h, i) => { nr[h] = cols[i] ?? ""; });
        const code = String(pickRowField(nr, ["code", "itemcode", "partcode", "kode"], "")).trim();
        if (!code) return null;
        return {
          warehouse, direction,
          date: parseExcelDateValue(pickRowField(nr, ["date", "tanggal"], getLocalTodayStr())),
          docNo: String(pickRowField(nr, ["docno", "bbmno", "bbkno", "no"], `${direction}-${warehouse.toUpperCase()}-${Date.now().toString().slice(-4)}-${idx + 1}`)).trim(),
          code, name: String(pickRowField(nr, ["name", "itemname", "partname", "nama"], code)).trim(),
          supplier: isBbk ? "" : String(pickRowField(nr, ["supplier", "source", "ref"], "")).trim(),
          spk: isBbk ? String(pickRowField(nr, ["spk", "jo", "joborder"], "")).trim() : "",
          line: isBbk ? String(pickRowField(nr, ["line", "mesin"], "Line 1")).trim() : "",
          qty: parseSmartNumber(pickRowField(nr, ["qty", "jumlah", "qtyin", "qtyout"], 0)),
          unit: String(pickRowField(nr, ["unit", "satuan"], defaultUnit)) || defaultUnit,
          price: parseSmartNumber(pickRowField(nr, ["pricerp", "price", "harga"], 0)),
          notes: String(pickRowField(nr, ["notes", "catatan"], "")).trim()
        };
      }
      if (isBbk) return { warehouse, direction, date: parseExcelDateValue(cols[0]), docNo: cols[1] || `${direction}-${idx + 1}`, spk: cols[2] || "", line: cols[3] || "Line 1", code: cols[4] || "", name: cols[5] || cols[4] || "", qty: parseSmartNumber(cols[6]), unit: cols[7] || defaultUnit, price: parseSmartNumber(cols[8]), notes: cols[9] || "" };
      return { warehouse, direction, date: parseExcelDateValue(cols[0]), docNo: cols[1] || `${direction}-${idx + 1}`, code: cols[2] || "", name: cols[3] || cols[2] || "", supplier: cols[4] || "", qty: parseSmartNumber(cols[5]), unit: cols[6] || defaultUnit, price: parseSmartNumber(cols[7]), notes: cols[8] || "" };
    }).filter((x) => x && x.code && x.qty > 0);
    if (!parsed.length) { showToast("warning", "Invalid .TXT Format", "Cek Template .TXT untuk format kolom."); return; }
    onParsed(parsed);
  });
}

function readTxtPpicPlanningFile(file, onParsed) {
  readDelimitedTxtLines(file, (rows) => {
    const firstCols = rows[0].map((c) => normalizeHeaderKey(c));
    const hasHeader = firstCols.some((h) => ["spk", "customer", "product", "line", "targetrolls", "scheduledate"].includes(h));
    const parsed = (hasHeader ? rows.slice(1) : rows).map((cols) => {
      if (cols.length < 3) return null;
      if (hasHeader) {
        const nr = {}; firstCols.forEach((h, i) => { nr[h] = cols[i] ?? ""; });
        const spk = String(pickRowField(nr, ["spk", "spkno", "joborder"], "")).trim(); if (!spk) return null;
        const product = String(pickRowField(nr, ["product", "produk"], PRODUCT_CATALOG[0])).trim();
        const sDate = pickRowField(nr, ["scheduledate", "schedule"], "") ? parseExcelDateValue(pickRowField(nr, ["scheduledate", "schedule"], "")) : "";
        return {
          spk, customer: String(pickRowField(nr, ["customer", "pelanggan"], "-")).trim(), product,
          line: String(pickRowField(nr, ["line"], "Line 1")),
          micron: parseSmartNumber(pickRowField(nr, ["micron"], parseMicronFromProduct(product))) || 17,
          width: parseSmartNumber(pickRowField(nr, ["widthmm", "width"], 500)) || 500,
          length: parseSmartNumber(pickRowField(nr, ["lengthm", "length"], 300)) || 300,
          qtyRolls: parseSmartNumber(pickRowField(nr, ["targetrolls", "orderrolls", "qtyrolls", "qty"], 0)) || 0,
          grossRoll: parseSmartNumber(pickRowField(nr, ["grosskg", "gross"], 2.5)) || 2.5,
          coreRoll: parseSmartNumber(pickRowField(nr, ["corekg", "core"], 0.5)) || 0.5,
          scheduleDate: sDate, scheduleShift: parseInt(pickRowField(nr, ["scheduleshift", "shift"], 1), 10) || 1,
          finishDate: pickRowField(nr, ["finishdate"], "") ? parseExcelDateValue(pickRowField(nr, ["finishdate"], "")) : sDate,
          finishShift: parseInt(pickRowField(nr, ["finishshift"], 1), 10) || 1,
          dueDate: pickRowField(nr, ["duedate", "deadline"], "") ? parseExcelDateValue(pickRowField(nr, ["duedate", "deadline"], "")) : "",
          priorityOrder: parseInt(pickRowField(nr, ["priority", "prioritas"], 1), 10) || 1,
          isScheduled: !!sDate, notes: String(pickRowField(nr, ["notes", "catatan"], "")).trim()
        };
      }
      const spk = cols[0] || ""; if (!spk) return null;
      const product = cols[2] || PRODUCT_CATALOG[0], sDate = cols[8] ? parseExcelDateValue(cols[8]) : "";
      return { spk, customer: cols[1] || "-", product, line: cols[3] || "Line 1", micron: parseSmartNumber(cols[4]) || 17, width: parseSmartNumber(cols[5]) || 500, length: parseSmartNumber(cols[6]) || 300, qtyRolls: parseSmartNumber(cols[7]) || 0, scheduleDate: sDate, scheduleShift: parseInt(cols[9], 10) || 1, finishDate: cols[10] ? parseExcelDateValue(cols[10]) : sDate, finishShift: parseInt(cols[11], 10) || 1, dueDate: cols[12] ? parseExcelDateValue(cols[12]) : "", priorityOrder: 1, isScheduled: !!sDate, notes: cols[13] || "" };
    }).filter(Boolean);
    if (!parsed.length) { showToast("warning", "Invalid .TXT Format", "Cek Template .TXT Planning Production."); return; }
    onParsed(parsed);
  });
}

function readTxtWasteTheoryFile(file, onParsed) {
  readDelimitedTxtLines(file, (rows) => {
    const firstCols = rows[0].map((c) => normalizeHeaderKey(c));
    const hasHeader = firstCols.some((h) => ["spk", "wipawalkg", "wipawal", "bonrmkg", "bonrm", "hasilfgacckg", "hasildrkg"].includes(h));
    const parsed = (hasHeader ? rows.slice(1) : rows).map((cols) => {
      if (cols.length < 4) return null;
      if (hasHeader) {
        const nr = {}; firstCols.forEach((h, i) => { nr[h] = cols[i] ?? ""; });
        const spk = String(pickRowField(nr, ["spk", "spkno", "joborder"], "")).trim(); if (!spk) return null;
        return {
          id: `WT-${spk}`, date: parseExcelDateValue(pickRowField(nr, ["date", "tanggal"], getLocalTodayStr())), spk,
          line: String(pickRowField(nr, ["line", "mesin"], "Line 1")),
          product: String(pickRowField(nr, ["product", "produk"], PRODUCT_CATALOG[0])),
          wipStartKg: parseSmartNumber(pickRowField(nr, ["wipawalkg", "wipawal", "wipstart"], 0)),
          bonRmKg: parseSmartNumber(pickRowField(nr, ["bonrmkg", "bonrm", "bon"], 0)),
          bonAuxKg: parseSmartNumber(pickRowField(nr, ["bonclingkg", "bonaditifkg", "bonauxkg", "bonaux"], 0)),
          outputKg: parseSmartNumber(pickRowField(nr, ["hasilfgacckg", "fgacckg", "hasildrkg", "outputkg", "hasil"], 0)),
          wipEndKg: parseSmartNumber(pickRowField(nr, ["wipakhirkg", "wipakhir", "wipend"], 0)),
          notes: String(pickRowField(nr, ["notes", "catatan"], "")).trim()
        };
      }
      const spk = cols[1] || ""; if (!spk) return null;
      return { id: `WT-${spk}`, date: parseExcelDateValue(cols[0]), spk, line: cols[2] || "Line 1", product: cols[3] || PRODUCT_CATALOG[0], wipStartKg: parseSmartNumber(cols[4]), bonRmKg: parseSmartNumber(cols[5]), bonAuxKg: parseSmartNumber(cols[6]), outputKg: parseSmartNumber(cols[7]), wipEndKg: parseSmartNumber(cols[8]), notes: cols[9] || "" };
    }).filter(Boolean);
    if (!parsed.length) { showToast("warning", "Invalid .TXT Format", "Cek Template .TXT Waste Theory."); return; }
    onParsed(parsed);
  });
}

function readTxtFgSjFile(file, onParsed) {
  readDelimitedTxtLines(file, (rows) => {
    const firstCols = rows[0].map((c) => normalizeHeaderKey(c));
    const hasHeader = firstCols.some((h) => ["sjno", "sj", "spk", "customer", "qtyrolls", "qtysent"].includes(h));
    const parsed = (hasHeader ? rows.slice(1) : rows).map((cols, idx) => {
      if (cols.length < 4) return null;
      if (hasHeader) {
        const nr = {}; firstCols.forEach((h, i) => { nr[h] = cols[i] ?? ""; });
        const sjNo = String(pickRowField(nr, ["sjno", "sj", "docno"], `CT-${Date.now().toString().slice(-6)}-${idx + 1}`)).trim();
        const customer = String(pickRowField(nr, ["customer", "pelanggan"], "-")).trim();
        const addr = resolveCustomerAddress(customer);
        return {
          id: sjNo, date: parseExcelDateValue(pickRowField(nr, ["date", "tanggal"], getLocalTodayStr())), sjNo,
          spk: String(pickRowField(nr, ["spk", "po", "joborder"], "-")).trim(),
          customer, alamat: addr.alamat, kirimKe: addr.kirimKe,
          product: String(pickRowField(nr, ["product", "produk"], PRODUCT_CATALOG[0])).trim(),
          qtyRolls: parseSmartNumber(pickRowField(nr, ["qtyrolls", "qtysent", "qty", "rolls"], 0)),
          nettKg: parseSmartNumber(pickRowField(nr, ["nettkg", "nett", "kg"], 0)),
          noPol: String(pickRowField(nr, ["nopol", "vehicle", "driver", "kendaraan"], "-")).trim(),
          expedisi: String(pickRowField(nr, ["expedisi"], "")).trim(),
          notes: String(pickRowField(nr, ["notes", "catatan"], "")).trim()
        };
      }
      const sjNo = cols[1] || `CT-${idx + 1}`, customer = cols[3] || "-", addr = resolveCustomerAddress(customer);
      return { id: sjNo, date: parseExcelDateValue(cols[0]), sjNo, spk: cols[2] || "-", customer, alamat: addr.alamat, kirimKe: addr.kirimKe, product: cols[4] || PRODUCT_CATALOG[0], qtyRolls: parseSmartNumber(cols[5]), nettKg: parseSmartNumber(cols[6]), noPol: cols[7] || "-", notes: cols[8] || "" };
    }).filter((x) => x && x.qtyRolls > 0);
    if (!parsed.length) { showToast("warning", "Invalid .TXT Format", "Cek Template .TXT SJ FG."); return; }
    onParsed(parsed);
  });
}

function triggerDownloadTextFile(content, filename) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
}

function downloadTxtTemplate(type) {
  const templates = {
    rm: ["Code|Name|Category|Supplier|Qty|Unit|Min_Stock|Price_Rp", "RM-C4-01|LLDPE C4 (Butene)|Base Resin|PT Chandra Asri|10000|kg|3000|17500", "RM-ML-01|mLLDPE (Metallocene)|Elastic & Puncture|ExxonMobil|5000|kg|1500|21500", "RM-FL-01|Filler CaCO3 / Oxo-Bio|Filler Economy|PT Mineral Jaya|1000|kg|500|9500"].join("\n"),
    aux: ["Code|Name|Category|Supplier|Qty|Unit|Min_Stock|Price_Rp", "AUX-CL-01|Cling Masterbatch / PIB|Additive Film|PT Poly Additif|500|kg|150|24500", "AUX-CR-01|Paper Core 3\" (Hand Roll 0.5kg)|Paper Core|PT Core Indo|9200|pcs|3000|2200"].join("\n"),
    fg: ["Code|Name|Specs|Location|Qty|Unit|Min_Stock|Nett_kg", "SPK-1229-01|HG-01. Standard Hand Wrap (17–20 µm)|12µm / 500mm|Rack A-01|1760|Rolls|100|2904"].join("\n"),
    tech: ["Code|Name|Category|Machine_Rack|Qty|Unit|Min_Stock|Price_Rp", "SP-SCR-40|Screen Changer Mesh 40/80/40|Wearpart|Extruder A/B/C|35|pcs|20|85000", "SP-HTR-65|Ceramic Band Heater Ø65mm 220V|Sparepart|Rack T-04|4|pcs|4|420000"].join("\n")
  };
  triggerDownloadTextFile(templates[type] || templates.rm, `Template_PPIC_${type.toUpperCase()}_Stock.txt`);
}

function downloadWhTxTxtTemplate(warehouse, direction) {
  const today = getLocalTodayStr();
  const sampleCode = warehouse === "rm" ? "RM-C4-01" : warehouse === "aux" ? "AUX-CL-01" : "SP-SCR-40";
  const sampleName = warehouse === "rm" ? "LLDPE C4 (Butene)" : warehouse === "aux" ? "Cling Masterbatch / PIB" : "Screen Changer Mesh 40/80/40";
  const sampleUnit = warehouse === "rm" || warehouse === "aux" ? "kg" : "pcs";
  const samplePrice = warehouse === "rm" ? 17500 : warehouse === "aux" ? 24500 : 85000;
  const content = direction === "BBK"
    ? [`Date|BBK_No|SPK|Line|Code|Name|Qty|Unit|Price_Rp|Notes`, `${today}|BBK-${warehouse.toUpperCase()}-001|SPK-1229-01|Line 1|${sampleCode}|${sampleName}|500|${sampleUnit}|${samplePrice}|Issued Shift 1`].join("\n")
    : [`Date|BBM_No|Code|Name|Supplier|Qty|Unit|Price_Rp|Notes`, `${today}|BBM-${warehouse.toUpperCase()}-001|${sampleCode}|${sampleName}|PT Supplier|1000|${sampleUnit}|${samplePrice}|Incoming PO`].join("\n");
  triggerDownloadTextFile(content, `Template_${direction}_${warehouse.toUpperCase()}.txt`);
}
/* ============================================================================
   app.js (v6) — BAGIAN 5B (2 / 2 — PENUTUP TERAKHIR)
   - MAINTENANCE DEPT RENDERERS & MODALS
   - EXCELJS EXPORTERS (TARGET/EFF/PERF, LAYER A/B/C BON, CLEAN MARKETING)
   - MASTER REFRESH & ALL EVENT LISTENERS:
     * REVIEW SEBELUM SUBMIT LAPORAN HARIAN + KIRIM WA FONNTE
     * TOMBOL KEBUTUHAN RM & BP + KATALOG FORMULA SPK DI LAPORAN HARIAN
     * KALKULATOR FORMULA PER SCREW / LAYER (A, B, C)
============================================================================ */

/* ============================================================================
   MAINTENANCE DEPT RENDERERS & MODALS
============================================================================ */
function renderMaintBbkPage() {
  const body = document.getElementById("maintBbkBody"), foot = document.getElementById("maintBbkFoot");
  const mBody = document.getElementById("maintMonthlyBody"), mFoot = document.getElementById("maintMonthlyFoot");
  if (!body || !mBody) return;
  const q = (document.getElementById("maintBbkSearch")?.value || "").trim().toLowerCase(), lineFilter = document.getElementById("maintBbkLineFilter")?.value || "ALL";
  const allBbk = (state.maintBbk || []).map((b) => normalizeMaintBbk(b));
  const todayStr = getLocalTodayStr(), curMonth = todayStr.slice(0, 7), allCost = allBbk.reduce((s, b) => s + b.totalCost, 0);
  const allDrNettKg = (state.dailyReports || []).reduce((s, r) => s + Math.max(0, ((Number(r.gross) || 0) - (Number(r.core) || 0)) * (Number(r.qty) || 0)), 0);
  const avgRpKg = allDrNettKg > 0 ? allCost / allDrNettKg : 0;

  document.getElementById("maintKpiMonthCost").textContent = fmtRp(allBbk.filter((b) => b.date.startsWith(curMonth)).reduce((s, b) => s + b.totalCost, 0));
  document.getElementById("maintKpiTodayCost").textContent = fmtRp(allBbk.filter((b) => b.date === todayStr).reduce((s, b) => s + b.totalCost, 0));
  document.getElementById("maintKpiRpKg").textContent = `${fmtRp(avgRpKg)} / kg`;
  document.getElementById("maintKpiCount").textContent = fmtNum(allBbk.length);

  const visible = allBbk.filter((b) => (lineFilter === "ALL" || b.line === lineFilter) && (!q || b.bbkNo.toLowerCase().includes(q) || b.code.toLowerCase().includes(q) || b.name.toLowerCase().includes(q) || b.line.toLowerCase().includes(q)));
  body.innerHTML = !visible.length ? `<tr><td colspan="12" class="table-empty">No BBK records found.</td></tr>` : visible.map((b) => `<tr><td>${escapeHtml(b.date)}</td><td><strong>${escapeHtml(b.bbkNo)}</strong></td><td>${escapeHtml(b.line)}</td><td>${escapeHtml(b.code)}</td><td><strong>${escapeHtml(b.name)}</strong></td><td><span class="pill ${b.category === "Wearpart" ? "pill-warning" : b.category === "Sparepart" ? "pill-burgundy" : "pill-info"}">${escapeHtml(b.category)}</span></td><td class="num">${fmtNum(b.qty, b.qty % 1 === 0 ? 0 : 2)}</td><td>${escapeHtml(b.unit)}</td><td class="num">${fmtRp(b.price)}</td><td class="num"><strong>${fmtRp(b.totalCost)}</strong></td><td class="wrap-col">${escapeHtml(b.notes || "—")}</td><td><div class="action-group"><button type="button" class="btn-info-ghost btn-sm" data-print-mbbk="${escapeHtml(b.id)}">Print</button><button type="button" class="btn-burgundy-ghost btn-sm" data-edit-bbk="${escapeHtml(b.id)}">Edit</button><button type="button" class="btn-danger-ghost btn-sm" data-del-bbk="${escapeHtml(b.id)}">Del</button></div></td></tr>`).join("");
  foot.innerHTML = visible.length ? `<tr><td colspan="9">TOTAL BBK SHOWN (${visible.length})</td><td class="num">${fmtRp(visible.reduce((s, b) => s + b.totalCost, 0))}</td><td colspan="2">Auto-synced to Cost Reports &amp; Tech Stock</td></tr>` : "";
  body.querySelectorAll("[data-print-mbbk]").forEach((btn) => btn.addEventListener("click", () => {
    const b = state.maintBbk.find((x) => x.id === btn.dataset.printMbbk);
    if (b) printWhBonDocument(normalizeWhTx({ warehouse: "tech", direction: "BBK", date: b.date, docNo: b.bbkNo, line: b.line, code: b.code, name: b.name, qty: b.qty, unit: b.unit, price: b.price, notes: b.notes }));
  }));
  body.querySelectorAll("[data-edit-bbk]").forEach((btn) => btn.addEventListener("click", () => { const target = state.maintBbk.find((b) => b.id === btn.dataset.editBbk); if (target) openBbkModal(target); }));
  body.querySelectorAll("[data-del-bbk]").forEach((btn) => btn.addEventListener("click", async () => { if (confirm(`Delete BBK "${btn.dataset.delBbk}"?`)) await deleteMaintBbkFromFirebase(btn.dataset.delBbk); }));

  const mMap = {}, drMonthNett = {};
  (state.dailyReports || []).forEach((r) => { const mk = String(r.date || "").slice(0, 7); if (mk) drMonthNett[mk] = (drMonthNett[mk] || 0) + Math.max(0, ((Number(r.gross) || 0) - (Number(r.core) || 0)) * (Number(r.qty) || 0)); });
  allBbk.forEach((b) => {
    const mk = String(b.date || "").slice(0, 7) || "Unknown";
    if (!mMap[mk]) mMap[mk] = { month: mk, count: 0, spare: 0, wear: 0, oil: 0, total: 0 };
    mMap[mk].count += 1; mMap[mk].total += b.totalCost;
    if (b.category.toLowerCase().includes("wear")) mMap[mk].wear += b.totalCost;
    else if (b.category.toLowerCase().includes("oil") || b.category.toLowerCase().includes("consum")) mMap[mk].oil += b.totalCost;
    else mMap[mk].spare += b.totalCost;
  });
  const mRows = Object.values(mMap).sort((a, b) => b.month.localeCompare(a.month));
  mBody.innerHTML = !mRows.length ? `<tr><td colspan="8" class="table-empty">No monthly maintenance expenses yet.</td></tr>` : mRows.map((m) => { const nk = drMonthNett[m.month] || 0; return `<tr><td><strong>${escapeHtml(m.month)}</strong></td><td class="num">${fmtNum(m.count)}</td><td class="num">${fmtRp(m.spare)}</td><td class="num">${fmtRp(m.wear)}</td><td class="num">${fmtRp(m.oil)}</td><td class="num"><strong>${fmtRp(m.total)}</strong></td><td class="num">${fmtNum(nk / 1000, 2)}</td><td class="num col-sim-highlight"><strong>${fmtRp(nk > 0 ? m.total / nk : 0)}</strong></td></tr>`; }).join("");
  mFoot.innerHTML = mRows.length ? `<tr><td>TOTAL ALL MONTHS</td><td class="num">${fmtNum(allBbk.length)}</td><td class="num">${fmtRp(mRows.reduce((s, m) => s + m.spare, 0))}</td><td class="num">${fmtRp(mRows.reduce((s, m) => s + m.wear, 0))}</td><td class="num">${fmtRp(mRows.reduce((s, m) => s + m.oil, 0))}</td><td class="num">${fmtRp(allCost)}</td><td class="num">${fmtNum(allDrNettKg / 1000, 2)}</td><td class="num col-sim-highlight">${fmtRp(avgRpKg)}</td></tr>` : "";
}

function openBbkModal(bbk = null) {
  syncProductSelectOptions();
  document.getElementById("bbkModalTitle").textContent = bbk ? `Edit BBK — ${bbk.bbkNo}` : "Add Bon Barang Keluar (BBK)";
  document.getElementById("bbkEditId").value = bbk ? bbk.id : ""; document.getElementById("bbkPartPick").value = "";
  const today = getLocalTodayStr(); document.getElementById("bbkDate").value = bbk ? bbk.date : today;
  document.getElementById("bbkNo").value = bbk ? bbk.bbkNo : `BBK-${today.replace(/-/g, "").slice(4)}-01`;
  document.getElementById("bbkLine").value = bbk ? bbk.line : "Line 1"; document.getElementById("bbkCode").value = bbk ? bbk.code : "";
  document.getElementById("bbkName").value = bbk ? bbk.name : ""; document.getElementById("bbkCategory").value = bbk ? bbk.category : "Sparepart";
  document.getElementById("bbkQty").value = bbk ? bbk.qty : 1; document.getElementById("bbkUnit").value = bbk ? bbk.unit : "pcs";
  document.getElementById("bbkPrice").value = bbk ? bbk.price : 0; document.getElementById("bbkNotes").value = bbk ? (bbk.notes || "") : "";
  document.getElementById("bbkModal").classList.add("open");
}
function closeBbkModal() { document.getElementById("bbkModal")?.classList.remove("open"); }

function renderMaintSchedulePage() {
  const pmBody = document.getElementById("maintPmBody"), dtBody = document.getElementById("maintDtBody"); if (!pmBody || !dtBody) return;
  const todayStr = getLocalTodayStr(), statusFilter = document.getElementById("maintPmStatusFilter")?.value || "ALL";
  const enrichedPm = (state.maintSchedules || []).map((raw) => { const s = normalizeMaintSchedule(raw); return { ...s, effStatus: s.status === "DONE" ? "DONE" : (s.nextDate && todayStr > s.nextDate ? "OVERDUE" : "SCHEDULED") }; });
  const totalPm = enrichedPm.length, donePm = enrichedPm.filter((s) => s.effStatus === "DONE").length;
  const dtLogs = (state.dailyReports || []).map((r) => normalizeDailyReport(r)).filter((r) => r.maintDt > 0 || r.procLt > 0 || r.coLt > 0);
  document.getElementById("maintKpiDtMin").textContent = `${fmtNum(dtLogs.reduce((s, r) => s + r.maintDt, 0))} min`;
  document.getElementById("maintKpiPmTotal").textContent = fmtNum(totalPm);
  document.getElementById("maintKpiPmSub").textContent = `${totalPm - donePm} Open | ${donePm} Done`;
  document.getElementById("maintKpiPmOverdue").textContent = fmtNum(enrichedPm.filter((s) => s.effStatus === "OVERDUE").length);
  document.getElementById("maintKpiPmComp").textContent = fmtPct(totalPm > 0 ? donePm / totalPm : 0);

  const visPm = enrichedPm.filter((s) => statusFilter === "ALL" || s.effStatus === statusFilter);
  pmBody.innerHTML = !visPm.length ? `<tr><td colspan="9" class="table-empty">No maintenance schedules found.</td></tr>` : visPm.map((s) => `<tr class="${s.effStatus === "OVERDUE" ? "row-delayed" : s.effStatus === "DONE" ? "row-completed" : ""}"><td><strong>${escapeHtml(s.line)}</strong></td><td class="wrap-col"><strong>${escapeHtml(s.task)}</strong></td><td>${escapeHtml(s.type)}</td><td>${escapeHtml(s.freq)}</td><td>${escapeHtml(s.lastDate || "—")}</td><td><strong>${escapeHtml(s.nextDate)}</strong></td><td>${escapeHtml(s.pic)}</td><td><span class="pill ${s.effStatus === "DONE" ? "pill-success" : s.effStatus === "OVERDUE" ? "pill-danger" : "pill-info"}">${s.effStatus}</span></td><td><div class="action-group">${s.effStatus !== "DONE" ? `<button type="button" class="btn-success btn-sm" data-done-pm="${escapeHtml(s.id)}">Done</button>` : ""}<button type="button" class="btn-burgundy-ghost btn-sm" data-edit-pm="${escapeHtml(s.id)}">Edit</button><button type="button" class="btn-danger-ghost btn-sm" data-del-pm="${escapeHtml(s.id)}">Del</button></div></td></tr>`).join("");
  pmBody.querySelectorAll("[data-done-pm]").forEach((btn) => btn.addEventListener("click", async () => { const target = state.maintSchedules.find((s) => s.id === btn.dataset.donePm); if (target) await saveMaintScheduleToFirebase({ ...target, lastDate: getLocalTodayStr(), status: "DONE", updatedAt: Date.now() }); }));
  pmBody.querySelectorAll("[data-edit-pm]").forEach((btn) => btn.addEventListener("click", () => { const target = state.maintSchedules.find((s) => s.id === btn.dataset.editPm); if (target) openPmModal(target); }));
  pmBody.querySelectorAll("[data-del-pm]").forEach((btn) => btn.addEventListener("click", async () => { if (confirm("Delete this PM schedule?")) await deleteMaintScheduleFromFirebase(btn.dataset.delPm); }));

  dtBody.innerHTML = !dtLogs.length ? `<tr><td colspan="9" class="table-empty">No downtime recorded in Daily Report.</td></tr>` : [...dtLogs].reverse().map((r) => `<tr class="${r.maintDt > 0 ? "row-delayed" : ""}"><td>${escapeHtml(r.date)}</td><td><strong>${escapeHtml(r.line)}</strong></td><td>Shift ${r.shift}</td><td><strong>${escapeHtml(r.spk)}</strong></td><td>${escapeHtml(r.product)}</td><td class="num ${r.maintDt > 0 ? "text-danger" : ""}"><strong>${fmtNum(r.maintDt)}</strong></td><td class="num">${fmtNum(r.procLt)}</td><td class="num">${fmtNum(r.coLt)}</td><td class="wrap-col">${escapeHtml(r.problem)}</td></tr>`).join("");
}

function openPmModal(pm = null) {
  document.getElementById("pmModalTitle").textContent = pm ? "Edit Maintenance Schedule" : "Add Maintenance Schedule";
  document.getElementById("pmEditId").value = pm ? pm.id : ""; document.getElementById("pmLine").value = pm ? pm.line : "Line 1";
  document.getElementById("pmType").value = pm ? pm.type : "Preventive"; document.getElementById("pmTask").value = pm ? pm.task : "";
  document.getElementById("pmFreq").value = pm ? pm.freq : "Monthly"; document.getElementById("pmPic").value = pm ? pm.pic : "Electrical / Mechanical Team";
  document.getElementById("pmLastDate").value = pm ? (pm.lastDate || "") : ""; document.getElementById("pmNextDate").value = pm ? pm.nextDate : getLocalTodayStr();
  document.getElementById("pmStatus").value = pm ? pm.status : "SCHEDULED"; document.getElementById("pmModal").classList.add("open");
}
function closePmModal() { document.getElementById("pmModal")?.classList.remove("open"); }

/* ============================================================================
   EXCELJS EXPORTERS & SHEETJS HELPERS
============================================================================ */
function addStyledSheet(wb, sheetName, title, subtitle, headers, rows, opts = {}) {
  const ws = wb.addWorksheet(sheetName.slice(0, 31), { views: [{ state: "frozen", ySplit: 4 }] });
  const colCount = Math.max(headers.length, 2);
  ws.mergeCells(1, 1, 1, colCount);
  const tc = ws.getCell(1, 1); tc.value = `PT SURYA PACKAGING SENTOSA — ${title}`; tc.font = { name: "Calibri", size: 14, bold: true, color: { argb: "FFFFFFFF" } }; tc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF3A0918" } }; tc.alignment = { vertical: "middle", horizontal: "left", indent: 1 }; ws.getRow(1).height = 28;
  ws.mergeCells(2, 1, 2, colCount);
  const sc = ws.getCell(2, 1); sc.value = `${subtitle} | Generated: ${formatLiveDateTime(new Date())}`; sc.font = { name: "Calibri", size: 10, italic: true, color: { argb: "FF591026" } }; sc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8E6EC" } }; sc.alignment = { vertical: "middle", horizontal: "left", indent: 1 }; ws.getRow(2).height = 20; ws.getRow(3).height = 8;

  const hr = ws.getRow(4);
  headers.forEach((h, i) => {
    const c = hr.getCell(i + 1); c.value = h; c.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: "FFFFFFFF" } }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF7A1735" } }; c.alignment = { vertical: "middle", horizontal: opts.numCols?.includes(i) ? "right" : "left" }; c.border = { top: { style: "thin", color: { argb: "FF3A0918" } }, bottom: { style: "medium", color: { argb: "FF3A0918" } } };
  });
  hr.height = 24;

  rows.forEach((r, rIdx) => {
    const row = ws.getRow(5 + rIdx), isTotal = opts.totalRowIndex === rIdx;
    r.forEach((val, cIdx) => {
      const c = row.getCell(cIdx + 1); c.value = val; c.font = { name: "Calibri", size: 10, bold: isTotal, color: { argb: isTotal ? "FF3A0918" : "FF181014" } };
      if (isTotal) { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8E6EC" } }; c.border = { top: { style: "medium", color: { argb: "FF7A1735" } }, bottom: { style: "double", color: { argb: "FF3A0918" } } }; }
      else { if (rIdx % 2 === 1) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFDF4F7" } }; c.border = { bottom: { style: "thin", color: { argb: "FFE5D8DE" } } }; }
      if (typeof val === "number") { c.alignment = { vertical: "middle", horizontal: "right" }; c.numFmt = opts.rpCols?.includes(cIdx) ? '"Rp "#,##0' : opts.pctCols?.includes(cIdx) ? "0.00%" : opts.dec4Cols?.includes(cIdx) ? "0.0000" : opts.dec3Cols?.includes(cIdx) ? "0.000" : opts.decCols?.includes(cIdx) ? "#,##0.00" : "#,##0"; }
      else c.alignment = { vertical: "middle", horizontal: "left" };
    });
    row.height = 20;
  });

  headers.forEach((h, i) => { let ml = String(h).length + 4; rows.forEach((r) => { ml = Math.max(ml, String(r[i] ?? "").length + 3); }); ws.getColumn(i + 1).width = Math.min(44, Math.max(12, ml)); });
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: colCount } };
  return ws;
}

async function downloadExcelJsWorkbook(wb, filename) {
  if (typeof ExcelJS === "undefined") { showToast("warning", "ExcelJS Missing", "ExcelJS library not loaded."); return; }
  const buffer = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a"); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
  showToast("success", "Excel Ready", `${filename} downloaded.`);
}

function appendAuditLogSheet(wb) {
  const rows = (state.auditLogs || []).map((l) => [
    l.timestamp ? formatLiveDateTime(new Date(l.timestamp)) : (l.isoTime || "-"),
    l.email || "-", l.role || "-", l.actionType || "-", l.moduleName || "-", l.targetDoc || "-", l.details || "-", l.reason || "-"
  ]);
  addStyledSheet(wb, "Audit_Trail", "IMMUTABLE AUDIT TRAIL LOG", `Total Entries: ${rows.length} (Append-Only Firestore)`, ["Timestamp", "User Email", "Role", "Action Type", "Module", "Document / Target", "Details", "Reason"], rows, {});
}

function appendDashboardSheet(wb) {
  const from = document.getElementById("dashDateFrom")?.value || "", to = document.getElementById("dashDateTo")?.value || "", line = document.getElementById("dashLineFilter")?.value || "Line 1";
  const m = computeProductionMetrics(from, to, line);
  const rows = Object.entries(m.prodMap).map(([name, d]) => [name, d.qty, Math.round(d.target), Math.round(d.nett), +(d.nett / 1000).toFixed(2), d.runtime, d.target > 0 ? d.nett / d.target : 0, (d.nett + d.waste) > 0 ? d.waste / (d.nett + d.waste) : 0, d.wasteSupport, +d.kwh.toFixed(1), d.nett > 0 ? +(d.manHours / d.nett).toFixed(4) : 0]);
  rows.push(["TOTAL", m.totQty, Math.round(m.totTarget), Math.round(m.totNett), +(m.totNett / 1000).toFixed(2), m.totRun, m.eff, m.wastePct, m.totWasteSupport, +m.totKwh.toFixed(1), +m.manHourPerKg.toFixed(4)]);
  addStyledSheet(wb, "1_Production_Dashboard", "PRODUCTION KPI DASHBOARD (DYNAMIC TARGET)", `Filter: ${line} (${from} to ${to})`, ["Product", "Qty (Rolls)", "Target Jam Kerja (kg)", "Actual Nett (kg)", "Nett (Ton)", "Runtime (min)", "Efficiency", "Waste Real %", "Waste Supporting (pcs)", "Power Real (kWh)", "Man-Hour / kg"], rows, { numCols: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], decCols: [4, 9], pctCols: [6, 7], dec4Cols: [10], totalRowIndex: rows.length - 1 });
}

function appendTargetKapasitasSheet(wb) {
  const d = computeTargetKapasitasData();
  const rows = d.productRows.map((r) => [r.line, r.model, r.category, r.name, r.layerKey, r.thickness, r.effWidth, +r.density.toFixed(3), r.speed, +r.cap100.toFixed(1), r.targetPct / 100, +r.targetHr.toFixed(1), Math.round(r.targetShift), Math.round(r.targetDay), +r.targetMonthTon.toFixed(2)]);
  addStyledSheet(wb, "Target_Kapasitas", "CAPACITY TARGET CATALOG", `${d.lineObj.name} (${d.lineObj.model}) | Width: ${d.effWidth} mm | Target: ${d.targetPct}%`, ["Line", "Model", "Category", "Product / Formula", "Layer", "Micron", "Eff. Width (mm)", "Density", "Target Speed", "100% Cap (kg/h)", "Target %", "Target / Hr (kg/h)", "Target / Shift (kg)", "Target / Day (kg)", "Target / Mo (Ton)"], rows, { numCols: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14], decCols: [7, 9, 11, 14], pctCols: [10] });
}

function appendSpecMachineSheet(wb) {
  const lines = getMachineLines();
  addStyledSheet(wb, "Spec_Machine", "MACHINE SPECIFICATIONS (LINE 1–4)", "Synced from Executive Costing — Production Target", ["Line", "Status", "Machine Model", "Layer Structure", "Eff. Width (mm)", "Die Width (mm)", "Max Speed (mpm)", "Max Cap (kg/h)", "Power (kW)", "Screw Spec", "Utility"], lines.map((l) => [l.name, l.status, l.model, l.layer, l.width, l.dieWidth || (l.width + 350), l.maxSpeed, l.maxCap, l.kw, l.screws || "-", l.utility || "-"]), { numCols: [4, 5, 6, 7, 8] });
}

function appendWasteTheorySheet(wb) {
  const stats = getWasteTheoryStats(null);
  const rows = stats.logs.map((w) => [w.date, w.spk, w.line, w.product, w.wipStartKg, w.bonRmKg, w.bonAuxKg, w.nettInputKg, w.outputKg, w.wipEndKg, w.wasteKg, w.wastePct, w.notes || "-"]);
  rows.push(["TOTAL", "-", "-", `${stats.logs.length} SPK`, stats.totWipStart, stats.totBonRm, stats.totBonAux, stats.totNettInput, stats.totOutput, stats.totWipEnd, stats.totWasteKg, stats.rawGlobalPct, "Actual BBK (C4/mLLDPE/Cling/Filler) vs FG ACC PPIC"]);
  addStyledSheet(wb, "Waste_Theory", "PPIC FILM WASTE THEORY (ACTUAL BBK & FG ACC)", "Opening WIP + BBK RM + BBK Cling (kg) − FG ACC PPIC (kg) − Closing WIP", ["Date", "SPK", "Line", "Product", "Opening WIP (kg)", "BBK RM (kg)", "BBK Cling/Aditif (kg)", "Nett Input (kg)", "FG ACC PPIC (kg)", "Closing WIP (kg)", "Waste Theory (kg)", "Waste Theory (%)", "Notes"], rows, { numCols: [4, 5, 6, 7, 8, 9, 10, 11], decCols: [4, 5, 6, 7, 8, 9, 10], pctCols: [11], totalRowIndex: rows.length - 1 });
}

function appendElecCostSheet(wb) {
  const d = computeElectricityCostData();
  const mRows = d.micronRows.map((m) => [`${m.micron} µm`, m.logs, +m.runHr.toFixed(1), +m.nettKg.toFixed(1), +m.realKwh.toFixed(1), +m.kwhPerKg.toFixed(3), +m.kwhPerTon.toFixed(1), +m.kwhPerHr.toFixed(1), Math.round(m.costRp), Math.round(m.rpPerKg)]);
  addStyledSheet(wb, "Elec_Empirical_Micron", "EMPIRICAL ELECTRICITY BY MICRON", "Operator Meter Real kWh ÷ Nett Output", ["Micron", "Logs", "Runtime (Hr)", "Nett (kg)", "kWh Real", "kWh / kg", "kWh / Ton", "kWh / Hr", "Real Cost (Rp)", "Real (Rp/kg)"], mRows, { numCols: [1, 2, 3, 4, 5, 6, 7, 8, 9], decCols: [2, 3, 4, 6, 7], dec3Cols: [5], rpCols: [8, 9] });

  const pRows = d.productRows.map((p) => [p.product, p.thickness, p.logs, +p.runHr.toFixed(1), +p.nettKg.toFixed(1), +p.realKwh.toFixed(1), +p.kwhPerKg.toFixed(3), +p.kwhPerTon.toFixed(1), Math.round(p.costReal), Math.round(p.rpKgReal)]);
  addStyledSheet(wb, "Elec_Empirical_Product", "EMPIRICAL ELECTRICITY BY PRODUCT", "Effective-Date PLN Rate Applied", ["Product", "Micron", "Logs", "Runtime (Hr)", "Nett (kg)", "kWh Real", "kWh / kg", "kWh / Ton", "Cost Real (Rp)", "Real (Rp/kg)"], pRows, { numCols: [1, 2, 3, 4, 5, 6, 7, 8, 9], decCols: [3, 4, 5, 7], dec3Cols: [6], rpCols: [8, 9] });
}

function appendMktJoSheet(wb) {
  const rows = (state.mktJobOrders || []).map((raw) => {
    const m = computeMktJoLiveTracking(raw);
    return [m.poDate, m.spk, m.customer, m.category, m.product, m.layer, m.specMode === "gross" ? "Gross/Roll" : "Panjang", `${m.micron}µm × ${m.width}mm × ${m.length}m`, m.qtyRolls, m.readyFgRolls, m.needProdRolls, m.dueDate || "-", m.estShipText, m.statusToPpic, m.statusBarang, m.notes || "-"];
  });
  addStyledSheet(wb, "JO_Marketing", "JO MARKETING (PO, FG ALLOCATION & LIVE STATUS)", `Total PO: ${rows.length}`, ["PO Date", "SPK / PO No", "Customer", "Category", "Product", "Layer", "Basis", "Specs", "Order Rolls", "Alokasi FG", "Need Prod", "Due Date", "Est. Siap Kirim", "Status to PPIC", "Status Barang", "Notes"], rows, { numCols: [8, 9, 10] });
}

function appendMarketingCalcSheet(wb) {
  const c = computeMarketingCalc();
  const rows = [
    ["Floor Price (Excl. VAT)", Math.round(c.sellMinExclKg), Math.round(c.sellMinExclKg * c.netRoll), Math.round(c.sellMinExclKg * c.batchKg), "Director approval required if below floor"],
    ["Recommended Price (Excl. VAT)", Math.round(c.sellMaxExclKg), Math.round(c.sellMaxExclKg * c.netRoll), Math.round(c.sellMaxExclKg * c.batchKg), "Standard quotation"],
    [`Floor Price (Incl. VAT ${c.vatRate}%)`, Math.round(c.sellMinInclKg), Math.round(c.sellMinInclKg * c.netRoll), Math.round(c.sellMinInclKg * c.batchKg), "Floor + VAT"],
    [`Recommended Price (Incl. VAT ${c.vatRate}%)`, Math.round(c.sellMaxInclKg), Math.round(c.sellMaxInclKg * c.netRoll), Math.round(c.sellMaxInclKg * c.batchKg), "Recommended + VAT"]
  ];
  addStyledSheet(wb, "Marketing_Calc", "MARKETING QUOTATION SUMMARY", `Customer: ${c.customer} | ${c.recipe} | Volume: ${c.batchKg} kg (~${fmtNum(c.estBatchRolls)} Rolls)`, ["Price Component", "Per kg (Rp)", "Per Roll (Rp)", `Per Order ${c.batchKg} kg (Rp)`, "Notes"], rows, { numCols: [1, 2, 3], rpCols: [1, 2, 3] });
}

function appendExecCostReportSheets(wb) {
  const d = computeCostReportData("EXEC");
  const modeLbl = d.pricingMode === "markup" ? "Markup" : "Gross Margin";
  const r1 = d.periodRows.map((p) => [p.key, p.logs, p.rolls, +(p.nettKg / 1000).toFixed(2), +p.wasteKg.toFixed(1), Math.round(p.resinWaste), Math.round(p.fohDaily), Math.round(p.fohFixed), Math.round(p.hpp), Math.round(p.nettKg > 0 ? p.hpp / p.nettKg : 0), Math.round(p.sales), Math.round(p.profit), Math.round(p.nettProfit)]);
  r1.push(["TOTAL ACTUAL", d.totLogs, d.totRolls, +(d.totNettKg / 1000).toFixed(2), +d.totWasteKg.toFixed(1), Math.round(d.totResinWaste), Math.round(d.totFohDaily), Math.round(d.totFohFixed), Math.round(d.totHpp), Math.round(d.totNettKg > 0 ? d.totHpp / d.totNettKg : 0), Math.round(d.totSales), Math.round(d.totProfit), Math.round(d.totNettProfit)]);
  addStyledSheet(wb, "2_Exec_Conversion_Cost", "EXECUTIVE CONVERSION COST (EFFECTIVE-DATE PRICES)", `Basis: ${modeLbl} | Zero C6 | ${d.from || "All"} to ${d.to || "All"}`, ["Period", "Logs", "Rolls", "Nett (Ton)", "Waste Theory (kg)", "Resin+WT (Rp)", "FOH Daily (Rp)", "FOH Fixed (Rp)", "Total HPP (Rp)", "HPP / kg", "Est. Sales (Rp)", "Gross Profit (Rp)", "Nett Profit (Rp)"], r1, { numCols: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], decCols: [3, 4], rpCols: [5, 6, 7, 8, 9, 10, 11, 12], totalRowIndex: r1.length - 1 });
}

function appendProdCostReportSheets(wb) {
  const d = computeCostReportData("PROD");
  const r1 = d.periodRows.map((p) => [p.key, p.logs, p.rolls, +(p.nettKg / 1000).toFixed(2), +p.wasteKg.toFixed(1), Math.round(p.resinWaste), Math.round(p.fohDaily), Math.round(p.indCost), Math.round(p.hpp), Math.round(p.nettKg > 0 ? p.hpp / p.nettKg : 0)]);
  r1.push(["TOTAL ACTUAL", d.totLogs, d.totRolls, +(d.totNettKg / 1000).toFixed(2), +d.totWasteKg.toFixed(1), Math.round(d.totResinWaste), Math.round(d.totFohDaily), Math.round(d.totFohFixed), Math.round(d.totHpp), Math.round(d.totNettKg > 0 ? d.totHpp / d.totNettKg : 0)]);
  addStyledSheet(wb, "3_Prod_Cost_Report", "PRODUCTION COST REPORT (EFFECTIVE-DATE PRICES)", `Production Scope | Zero C6 | ${d.from || "All"} to ${d.to || "All"}`, ["Period", "Logs", "Rolls", "Nett (Ton)", "Waste Theory (kg)", "Resin+WT (Rp)", "Daily Conv. (Rp)", "Prod. Indirect (Rp)", "Total Prod. HPP (Rp)", "Prod. HPP / kg"], r1, { numCols: [1, 2, 3, 4, 5, 6, 7, 8, 9], decCols: [3, 4], rpCols: [5, 6, 7, 8, 9], totalRowIndex: r1.length - 1 });
}

function appendCatalogSheet(wb) {
  const rows = getAllCatalogCalculations().map((d) => [d.category, d.name, d.layerLabel, d.source, d.calc.wMap.c4 || 0, d.calc.wMap.mlldpe || 0, d.calc.wMap.cling || 0, d.calc.wMap.filler || 0, +d.calc.density.toFixed(3), d.calc.qc.optStretch, d.calc.qc.elongation, d.calc.qc.tensile, d.calc.qc.dart, d.calc.qc.puncture, d.calc.qc.peelCling]);
  addStyledSheet(wb, "4_Formula_Catalog", "FORMULA CATALOG (HG / MG / EC — ZERO C6)", "3-Layer (ABC) & 5-Layer (CABAC) C4 + mLLDPE + Cling + Filler", ["Category", "Product / Blend Type", "Layer", "Source", "C4 %", "mLLDPE %", "Cling %", "Filler %", "Density", "Opt. Stretch %", "Elong %", "Tensile (N)", "Dart (N)", "Puncture (N)", "Peel Cling (N)"], rows, { numCols: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14], pctCols: [4, 5, 6, 7], decCols: [8, 12, 13, 14] });
}

function appendDailyReportSheet(wb) {
  const empStats = getEmpiricalPowerStats(null);
  const rows = state.dailyReports.map((raw) => {
    const r = normalizeDailyReport(raw), nett = Math.max(0, (r.gross - r.core) * r.qty), pwr = getLogPowerKwh(r, empStats);
    const dyn = calcDynamicTargetForLog(r);
    const mhKg = nett > 0 ? +(calcLogManHours(r) / nett).toFixed(4) : 0;
    return [r.date, r.line, `Shift ${r.shift}`, `${r.timeStart}–${r.timeEnd}`, r.coord, r.op, r.helper, r.directOps, r.spk, r.product, r.thickness, r.width, r.length, Math.round(dyn.scheduledTargetRolls), r.qty, Math.round(dyn.scheduledTargetKg), Math.round(nett), dyn.efficiencyPct, dyn.performancePct, r.waste, r.wasteSupport, mhKg, r.runtime, r.procLt, r.coLt, r.maintDt, r.otherDt, r.kwhStart ?? "-", r.kwhEnd ?? "-", +pwr.effectiveKwh.toFixed(1), +pwr.kwhPerKg.toFixed(3), r.problem];
  });
  addStyledSheet(wb, "5_Daily_Report", "DAILY PRODUCTION REPORT", "Shift Logs (Target Jam Kerja, Efisiensi %, Performance % & Real kWh Meter)", ["Date", "Line", "Shift", "Time", "Coordinator", "Operators", "Helpers", "Crew", "SPK", "Product", "Micron", "Width mm", "Length m", "Target (Rolls)", "Actual (Rolls)", "Target (kg)", "Nett (kg)", "Efisiensi %", "Performance %", "Waste Real (kg)", "Waste Support (pcs)", "Man-Hour / kg", "Runtime (min)", "Proc LT", "CO LT", "Maint DT", "Other DT", "Prev kWh", "End kWh", "kWh Real", "Empiris kWh/kg", "Main Problems"], rows, { numCols: [7, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 29, 30], pctCols: [17, 18], dec4Cols: [21], decCols: [29], dec3Cols: [30] });
}

function appendCostRefSheet(wb) {
  const activeForm = state.activeLayerKey === "3L" ? state.form3L : state.form5L, calc = calcFohAndHpp(state.activeLayerKey, activeForm);
  const rows = [...RESIN_LIST.map((r) => ["RAW MATERIAL", r.name, r.price, 0, "Master Buy Price (Zero C6)"]), ...calc.rows.map((r) => [r.group, r.name, Math.round(r.mo), Math.round(r.hr), r.note])];
  addStyledSheet(wb, "6_All_Cost_Reference", "ALL COST REFERENCE", "Active Price Reference & Empirical Power", ["Cost Type", "Component", "Price / Month (Rp)", "Ref / Hour (Rp)", "Notes"], rows, { numCols: [2, 3], rpCols: [2, 3] });

  const hist = getSortedPriceHistory().map((s) => [s.effectiveDate, s.resinPrices.c4, s.resinPrices.mlldpe, s.resinPrices.cling, s.resinPrices.filler, s.plnRate, getTotalIndirectMonthly("ALL", s).totalMonth + (Number(s.deprMonth) || 0) + (Number(s.overheadMonth) || 0), s.note || "-"]);
  addStyledSheet(wb, "6B_Price_History", "EFFECTIVE-DATE PRICE SNAPSHOTS", `Total Snapshots: ${hist.length}`, ["Effective Date", "LLDPE C4", "mLLDPE", "Cling", "Filler", "PLN Rate", "Fixed / Month", "Notes"], hist, { numCols: [1, 2, 3, 4, 5, 6], rpCols: [1, 2, 3, 4, 5, 6] });
}

function appendCustomerMarginSheet(wb) {
  const modeLbl = getActivePricingMode() === "markup" ? "Markup" : "Gross Margin";
  addStyledSheet(wb, "7_Customer_Margin", "CUSTOMER MARGIN CATALOG (DIRECTOR ONLY)", `Pricing Basis: ${modeLbl} | Default Range: ${state.hpp.defaultMinMarginPct ?? 10}% – ${state.hpp.defaultMaxMarginPct ?? 20}%`, ["Customer Name", "Product Scope", "Floor Min (%)", "Target Max (%)", "Director Notes"], state.customerMargins.map((c) => { const cm = normalizeCustomerMargin(c); return [cm.customer, cm.product, cm.minMarginPct / 100, cm.maxMarginPct / 100, cm.notes || "-"]; }), { numCols: [2, 3], pctCols: [2, 3] });
}

function appendCustomerAddressSheet(wb) {
  const rows = (state.customerAddressesList || []).map((c) => {
    const ca = normalizeCustomerAddress(c);
    return [ca.customer, ca.alamat || "-", ca.kirimKe || ca.alamat || "-", ca.pic || "-", ca.notes || "-"];
  });
  addStyledSheet(wb, "7B_Alamat_Customer", "PPIC CUSTOMER ADDRESS DATABASE", `Total Customers: ${rows.length} (Synced to SJ FG)`, ["Customer Name", "Alamat Langganan", "Alamat Kirim / Gudang", "PIC / Telp", "Catatan Pengiriman"], rows, {});
}

function appendPpicPlanningSheet(wb) {
  const mrpData = computePpicMrp();
  addStyledSheet(wb, "8_PPIC_Planning", "PPIC PRODUCTION SCHEDULE", "Synced with JO Marketing, ACC PPIC Shortage Reschedule & Material Status", ["SPK", "PO Date", "Customer", "Product", "Specs", "Line", "Min Shifts", "Planned Shifts", "Start Date/Shift", "Est Finish", "Due Date", "Order Rolls", "Alokasi FG", "Target Prod", "DR Prod", "ACC PPIC", "Sisa Kurang", "Material Status", "Status"], state.ppicJobOrders.map((raw) => { const jo = normalizeJobOrder(raw), info = computeJobOrderStatus(jo), mat = checkJoMaterialReadiness(jo, info, mrpData), est = estimateJobOrderDuration(jo, jo.line, info.shortageRolls > 0 ? info.shortageRolls : jo.qtyRolls); return [jo.spk, jo.poDate, jo.customer, jo.product, `${jo.micron}µm × ${jo.width}mm × ${jo.length}m`, jo.line, est.minShifts, jo.plannedShifts || est.minShifts, jo.isCanceled ? "CANCELED" : (jo.isScheduled ? `${jo.scheduleDate} S${jo.scheduleShift}` : "UNSCHEDULED"), jo.isScheduled && !jo.isCanceled ? `${jo.finishDate} S${jo.finishShift}` : "-", jo.dueDate || "-", jo.orderRolls, jo.fgReadyRolls, jo.qtyRolls, info.drProdRolls, info.ppicAccRolls, info.shortageRolls, mat.label, info.status]; }), { numCols: [6, 7, 11, 12, 13, 14, 15, 16] });
}

function appendInventorySheet(wb, type, sheetName, title) {
  if (type === "fg") {
    const fgLed = getFgLedger();
    addStyledSheet(wb, sheetName, title, `Total SKUs: ${fgLed.length}`, ["SPK / Code", "Product Name", "Specs", "Location / Rack", "In / ACC (Rolls)", "SJ Out (Rolls)", "Available (Rolls)", "Nett (kg)", "Min Stock", "Status"], fgLed.map((it) => [it.code, it.name, it.category, it.supplier, it.inRolls, it.sjRolls, it.availRolls, +it.availNettKg.toFixed(1), it.minStock, it.availRolls <= 0 ? "OUT" : "READY"]), { numCols: [4, 5, 6, 7, 8], decCols: [7] });
    return;
  }
  const ledger = getWarehouseLedger(type);
  addStyledSheet(wb, sheetName, title, `Total SKUs: ${ledger.length} (Opening + BBM − BBK)`, ["Code", "Name", "Category", "Supplier / Rack", "Opening", "BBM (+)", "BBK (−)", "Actual Stock", "Unit", "Min Stock", "Unit Price (Rp)", "Total Value (Rp)"], ledger.map((it) => [it.code, it.name, it.category, it.supplier, it.openQty, it.bbmQty, it.bbkQty, it.actualQty, it.unit, it.minStock, it.price, Math.round(it.actualQty * it.price)]), { numCols: [4, 5, 6, 7, 9, 10, 11], rpCols: [10, 11] });
}

function appendWhTxSheet(wb, warehouse, direction) {
  const rows = (state.whTransactions || []).map((x) => normalizeWhTx(x)).filter((x) => x.warehouse === warehouse && x.direction === direction);
  const isBbk = direction === "BBK";
  const headers = isBbk ? ["Date", "BBK No", "SPK", "Line", "Code", "Name", "Qty Out", "Unit", "Unit Price (Rp)", "Total Value (Rp)", "Notes"] : ["Date", "BBM No", "Code", "Name", "Supplier", "Qty In", "Unit", "Unit Price (Rp)", "Total Value (Rp)", "Notes"];
  addStyledSheet(wb, `${direction}_${warehouse.toUpperCase()}`, `${direction} ${warehouse.toUpperCase()} TRANSACTIONS`, `Total Records: ${rows.length}`, headers, rows.map((x) => isBbk ? [x.date, x.docNo, x.spk || "-", x.line || "-", x.code, x.name, x.qty, x.unit, x.price, x.totalCost, x.notes] : [x.date, x.docNo, x.code, x.name, x.supplier || "-", x.qty, x.unit, x.price, x.totalCost, x.notes]), { numCols: isBbk ? [6, 8, 9] : [5, 7, 8], rpCols: isBbk ? [8, 9] : [7, 8] });
}

function appendFgSjSheet(wb) {
  const rows = (state.fgSuratJalan || []).map((s) => normalizeFgSj(s));
  addStyledSheet(wb, "SJ_FG", "FINISH GOOD DELIVERY ORDERS (SJ FG)", `Total SJ: ${rows.length}`, ["Date", "SJ No", "SPK / PO", "PI / PO", "Customer", "Alamat", "Kirim Ke", "Product", "Crt", "Ecr", "Qty Sent (Rolls)", "Nett (kg)", "No. Pol", "Expedisi", "Notes"], rows.map((x) => [x.date, x.sjNo, x.spk, x.piPo || "-", x.customer, x.alamat || "-", x.kirimKe || "-", x.product, x.crtQty, x.ecrQty, x.qtyRolls, x.nettKg, x.noPol || x.vehicle, x.expedisi || "-", x.notes]), { numCols: [8, 9, 10, 11], decCols: [11] });
}

function appendMaintSheets(wb) {
  addStyledSheet(wb, "10_Maint_BBK", "MAINTENANCE — BBK", "Sparepart & Wearpart Issued", ["Date", "BBK No", "Line", "Part Code", "Part Name", "Category", "Qty", "Unit", "Unit Price (Rp)", "Total Cost (Rp)", "Notes / PIC"], state.maintBbk.map((raw) => { const b = normalizeMaintBbk(raw); return [b.date, b.bbkNo, b.line, b.code, b.name, b.category, b.qty, b.unit, b.price, b.totalCost, b.notes]; }), { numCols: [6, 8, 9], rpCols: [8, 9] });
  addStyledSheet(wb, "11_Maint_Schedule", "MAINTENANCE — PREVENTIVE SCHEDULE (PM)", "Machine Maintenance Schedule", ["Line / Equipment", "Task", "Type", "Frequency", "Last Done", "Next Due", "PIC", "Status"], state.maintSchedules.map((raw) => { const s = normalizeMaintSchedule(raw); return [s.line, s.task, s.type, s.freq, s.lastDate || "-", s.nextDate, s.pic, s.status]; }), {});
}

async function exportSingleMenuExcel(menuKey) {
  if (typeof ExcelJS === "undefined") { showToast("warning", "ExcelJS Missing", "ExcelJS library not loaded."); return; }
  const wb = new ExcelJS.Workbook(), today = getLocalTodayStr();
  if (menuKey === "dashboard") { appendDashboardSheet(wb); await downloadExcelJsWorkbook(wb, `SPS_Production_Dashboard_${today}.xlsx`); }
  else if (menuKey === "audit-log") { appendAuditLogSheet(wb); await downloadExcelJsWorkbook(wb, `SPS_Audit_Trail_Log_${today}.xlsx`); }
  else if (menuKey === "target-kapasitas") { appendTargetKapasitasSheet(wb); await downloadExcelJsWorkbook(wb, `SPS_Capacity_Target_${today}.xlsx`); }
  else if (menuKey === "spec-machine") { appendSpecMachineSheet(wb); await downloadExcelJsWorkbook(wb, `SPS_Spec_Machine_${today}.xlsx`); }
  else if (menuKey === "waste-theory") { appendWasteTheorySheet(wb); await downloadExcelJsWorkbook(wb, `SPS_PPIC_Waste_Theory_${today}.xlsx`); }
  else if (menuKey === "elec-cost") { appendElecCostSheet(wb); await downloadExcelJsWorkbook(wb, `SPS_Empirical_Electricity_${today}.xlsx`); }
  else if (menuKey === "mkt-jo") { appendMktJoSheet(wb); await downloadExcelJsWorkbook(wb, `SPS_JO_Marketing_${today}.xlsx`); }
  else if (menuKey === "mkt-calc") { appendMarketingCalcSheet(wb); await downloadExcelJsWorkbook(wb, `SPS_Marketing_Calculator_${today}.xlsx`); }
  else if (menuKey === "exec-cost") { appendExecCostReportSheets(wb); await downloadExcelJsWorkbook(wb, `SPS_Executive_Conversion_Cost_${today}.xlsx`); }
  else if (menuKey === "cost-report") { appendProdCostReportSheets(wb); await downloadExcelJsWorkbook(wb, `SPS_Production_Cost_Report_${today}.xlsx`); }
  else if (menuKey === "simulasi") {
    const lk = state.activeLayerKey, formObj = lk === "3L" ? state.form3L : state.form5L, f = calcFormulation(lk, formObj);
    const bon = computeSimBonMaterial();
    addStyledSheet(wb, "Formulation_Sim", `FORMULATION SIMULATION (${lk} — ZERO C6)`, `[${formObj.category || "HG"}] ${formObj.recipe}`, ["Resin / Additive", "Layer A %", "Layer B %", "Layer C %", "Weighted %", "Layer A (kg)", "Layer B (kg)", "Layer C (kg)", "Batch Req (kg)", "Rate (kg/h)"], f.items.map((it) => [it.name, it.a, it.b, it.c, it.weighted, +it.batchKgA.toFixed(1), +it.batchKgB.toFixed(1), +it.batchKgC.toFixed(1), +it.batchKg.toFixed(1), +(it.weighted * f.output).toFixed(1)]), { numCols: [1, 2, 3, 4, 5, 6, 7, 8, 9], pctCols: [1, 2, 3, 4], decCols: [5, 6, 7, 8, 9] });
    addStyledSheet(wb, "Bon_Material", "KALKULATOR BON MATERIAL PER LAYER", `Order: ${bon.orderRolls} Rolls (${formObj.thickness}µm × ${formObj.rollWidth}mm × ${formObj.rollLength}m) | Waste ${bon.wastePct}%`, ["Material / Bahan Pembantu", "Komposisi / Rasio", "Layer A (kg)", "Layer B (kg)", "Layer C (kg)", "Kebutuhan Nett", "Total Wajib Bon", "Unit", "Sak / Kemasan", "Stok Gudang Aktual"], bon.allRows.map((r) => [r.name, r.ratioText, r.bonKgA !== null ? +r.bonKgA.toFixed(1) : "-", r.bonKgB !== null ? +r.bonKgB.toFixed(1) : "-", r.bonKgC !== null ? +r.bonKgC.toFixed(1) : "-", +r.nettVal.toFixed(1), +r.bonVal.toFixed(1), r.unit, r.packText, +r.stockVal.toFixed(1)]), { numCols: [2, 3, 4, 5, 6, 9], decCols: [2, 3, 4, 5, 6, 9] });
    await downloadExcelJsWorkbook(wb, `SPS_Formulation_Bon_${lk}_${today}.xlsx`);
  }
  else if (menuKey === "customer-margin") { appendCustomerMarginSheet(wb); await downloadExcelJsWorkbook(wb, `SPS_Customer_Margin_${today}.xlsx`); }
  else if (menuKey === "cust-addr") { appendCustomerAddressSheet(wb); await downloadExcelJsWorkbook(wb, `SPS_PPIC_Alamat_Customer_${today}.xlsx`); }
  else if (menuKey === "hpp") { appendCostRefSheet(wb); await downloadExcelJsWorkbook(wb, `SPS_All_Cost_Reference_${today}.xlsx`); }
  else if (menuKey === "catalog") { appendCatalogSheet(wb); await downloadExcelJsWorkbook(wb, `SPS_Formula_Catalog_ZeroC6_${today}.xlsx`); }
  else if (menuKey === "daily-report") { appendDailyReportSheet(wb); await downloadExcelJsWorkbook(wb, `SPS_Daily_Report_${today}.xlsx`); }
  else if (menuKey === "ppic-plan") { appendPpicPlanningSheet(wb); await downloadExcelJsWorkbook(wb, `SPS_PPIC_Planning_${today}.xlsx`); }
  else if (menuKey === "fg-sj") { appendFgSjSheet(wb); await downloadExcelJsWorkbook(wb, `SPS_SJ_FG_${today}.xlsx`); }
  else if (menuKey === "maint-bbk" || menuKey === "maint-pm") { appendMaintSheets(wb); await downloadExcelJsWorkbook(wb, `SPS_Maintenance_${today}.xlsx`); }
}

async function exportInvExcel(type) {
  if (typeof ExcelJS === "undefined") return;
  const wb = new ExcelJS.Workbook(), titleMap = { rm: "RM STOCK", aux: "SUPPORTING STOCK", fg: "FG STOCK", tech: "TECH STOCK" };
  appendInventorySheet(wb, type, `Stock_${type.toUpperCase()}`, titleMap[type] || "STOCK");
  await downloadExcelJsWorkbook(wb, `SPS_PPIC_${type.toUpperCase()}_Stock_${getLocalTodayStr()}.xlsx`);
}

async function exportWhTxExcel(wh, dir) {
  if (typeof ExcelJS === "undefined") return;
  const wb = new ExcelJS.Workbook();
  appendWhTxSheet(wb, wh, dir);
  await downloadExcelJsWorkbook(wb, `SPS_${dir}_${wh.toUpperCase()}_${getLocalTodayStr()}.xlsx`);
}

async function exportFullExecutiveExcel() {
  if (typeof ExcelJS === "undefined") return;
  const wb = new ExcelJS.Workbook(); wb.creator = "PT Surya Packaging Sentosa — MES"; wb.created = new Date();
  appendDashboardSheet(wb); appendTargetKapasitasSheet(wb); appendSpecMachineSheet(wb); appendWasteTheorySheet(wb); appendElecCostSheet(wb);
  appendMktJoSheet(wb); appendMarketingCalcSheet(wb);
  appendExecCostReportSheets(wb); appendProdCostReportSheets(wb); appendCatalogSheet(wb);
  appendDailyReportSheet(wb); appendCostRefSheet(wb); appendCustomerMarginSheet(wb); appendCustomerAddressSheet(wb); appendPpicPlanningSheet(wb);
  appendInventorySheet(wb, "rm", "9A_RM_Stock", "PPIC — RM STOCK");
  appendWhTxSheet(wb, "rm", "BBM"); appendWhTxSheet(wb, "rm", "BBK");
  appendInventorySheet(wb, "aux", "9B_Aux_Stock", "PPIC — SUPPORTING STOCK");
  appendInventorySheet(wb, "fg", "9C_FG_Stock", "PPIC — FG STOCK");
  appendFgSjSheet(wb);
  appendInventorySheet(wb, "tech", "9D_Tech_Stock", "PPIC — TECH STOCK");
  appendMaintSheets(wb);
  appendAuditLogSheet(wb);
  await downloadExcelJsWorkbook(wb, `PT_SPS_Full_Executive_MES_Report_${getLocalTodayStr()}.xlsx`);
}

function normalizeHeaderKey(k) { return String(k || "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
function pickRowField(normRow, aliases, fallback = "") { for (const a of aliases) { if (normRow[a] !== undefined && normRow[a] !== null && String(normRow[a]).trim() !== "") return normRow[a]; } return fallback; }
function parseExcelDateValue(raw) {
  if (!raw && raw !== 0) return getLocalTodayStr();
  if (typeof raw === "number" && raw > 25000 && raw < 80000) return getLocalTodayStr(new Date(Math.round((raw - 25569) * 86400 * 1000)));
  const s = String(raw).trim(); if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) { const pad = (n) => String(n).padStart(2, "0"); return `${dmy[3]}-${pad(dmy[2])}-${pad(dmy[1])}`; }
  const parsed = new Date(s); return Number.isNaN(parsed.getTime()) ? getLocalTodayStr() : getLocalTodayStr(parsed);
}
function readExcelFileToJson(file, onRows) {
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const wb = XLSX.read(new Uint8Array(e.target.result), { type: "array" });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: "" });
      if (!rows.length) { showToast("warning", "Empty File", "No rows found in Excel file."); return; }
      onRows(rows);
    } catch (err) { console.error(err); showToast("error", "Excel Read Failed", err.message || "Invalid format."); }
  };
  reader.readAsArrayBuffer(file);
}
function downloadJsonTemplate(rows, sheetName, filename) {
  if (typeof XLSX === "undefined") return;
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), sheetName); XLSX.writeFile(wb, filename);
}

/* ============================================================================
   MASTER REFRESH & ALL EVENT LISTENERS
============================================================================ */
function refreshAllCalculatedViews() {
  ensureValidActiveRecipes(); syncProductSelectOptions(); applyLanguage();
  renderSidebarTonnage(); renderExecProdTargetPage(); renderElectricityCostPage();
  renderDashboard(); renderTargetKapasitasPage(); renderSpecMachinePage(); renderFormulationSimulationPage();
  renderMktJoPage(); renderMarketingCalcPage();
  renderExecCostReportPage(); renderCostReportPage();
  renderCustomerMarginPage(); renderCustomerAddressPage(); renderHppPage(); renderAuditLogPage();
  renderDatabaseQc(); renderDailyReport();
  renderPpicPlanningPage(); renderWasteTheoryPage();
  renderWhTxPage("rm", "BBM"); renderWhTxPage("rm", "BBK"); renderPpicInventoryPage("rm");
  renderWhTxPage("aux", "BBM"); renderWhTxPage("aux", "BBK"); renderPpicInventoryPage("aux");
  renderCartonDbPage();
  renderFgSjPage(); renderPpicFgPage();
  renderWhTxPage("tech", "BBM"); renderWhTxPage("tech", "BBK"); renderPpicInventoryPage("tech");
  renderMaintBbkPage(); renderMaintSchedulePage(); updateLockIcons();
}

function setupEvents() {
  document.addEventListener("keydown", handleGlobalSjScannerKeydown);
  window.addEventListener("online", updateSjScannerConnStatus);
  window.addEventListener("offline", updateSjScannerConnStatus);

  // Direct Operator Portal Mode (?mode=operator)
  document.getElementById("btnDirectOpenReport")?.addEventListener("click", () => openDailyReportModal(null));
  document.getElementById("btnExitOperatorDirect")?.addEventListener("click", () => {
    isDirectOperatorMode = false;
    document.body.classList.remove("operator-direct-mode");
    const bar = document.getElementById("operatorDirectBar");
    if (bar) bar.style.display = "none";
    try { window.history.replaceState({}, document.title, `${window.location.origin}${window.location.pathname}`); } catch (_) {}
    if (auth && !auth.currentUser) {
      document.getElementById("authOverlay")?.classList.remove("hidden");
      document.getElementById("authEmail")?.focus();
    } else {
      openPageDirectly("page-home");
    }
  });
  document.getElementById("btnCopyOperatorLink")?.addEventListener("click", () => {
    const base = window.location.href.split("?")[0].split("#")[0];
    copyTextToClipboard(`${base}?mode=operator`, "Link Form Input Produksi Operator disalin. Bagikan ke HP/PC Operator.");
  });

   // UNIFIED: Formula Screw A/B/C & Kebutuhan Bon Material (Laporan Harian + Katalog Formula)
  document.getElementById("btnOpenUnifiedBonFormula")?.addEventListener("click", () => {
    openUnifiedBonFormulaModal({ source: "SPK" });
  });
  document.getElementById("closeUbfModal")?.addEventListener("click", closeUnifiedBonFormulaModal);
  document.getElementById("closeUbfModalBtn")?.addEventListener("click", closeUnifiedBonFormulaModal);
  document.getElementById("btnUbfModeShift")?.addEventListener("click", () => setUbfMode("shift"));
  document.getElementById("btnUbfModeSpk")?.addEventListener("click", () => setUbfMode("spk"));
  document.getElementById("btnUbfModeKg")?.addEventListener("click", () => setUbfMode("kg"));
  document.getElementById("btnUbfUseTargetCap")?.addEventListener("click", () => {
    if (!activeUbfContext) return;
    document.getElementById("ubfActiveRolls").value = String(activeUbfContext.recommendedShiftRolls);
    renderUnifiedBonFormulaModal();
  });
  document.getElementById("btnUbfUseMaxCap")?.addEventListener("click", () => {
    if (!activeUbfContext) return;
    document.getElementById("ubfActiveRolls").value = String(activeUbfContext.recommendedMaxRolls);
    renderUnifiedBonFormulaModal();
  });
  ["ubfActiveRolls", "ubfBatchKg", "ubfMicron", "ubfWidth", "ubfLength", "ubfWastePct", "ubfCarryResin", "ubfCarryCore", "ubfCarryCarton"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", renderUnifiedBonFormulaModal);
    document.getElementById(id)?.addEventListener("change", renderUnifiedBonFormulaModal);
  });
  document.getElementById("btnUbfCopyWaShift")?.addEventListener("click", () => {
    copyTextToClipboard(buildUnifiedBonWaText(false), "Teks Bon Material Shift Ini + Setting Formula disalin untuk WhatsApp.");
  });
  document.getElementById("btnUbfCopyWaFull")?.addEventListener("click", () => {
    copyTextToClipboard(buildUnifiedBonWaText(true), "Teks Bon Material Full Sisa SPK disalin untuk WhatsApp.");
  });


  // NEW: Review & Konfirmasi Laporan Harian Modal Listeners
  document.getElementById("closeReportReviewModal")?.addEventListener("click", closeReportReviewModal);
  document.getElementById("btnReviewBackEdit")?.addEventListener("click", closeReportReviewModal);
  document.getElementById("btnReviewSaveOnly")?.addEventListener("click", () => confirmFinalDailyReportSubmit(false));
  document.getElementById("btnReviewConfirmSubmitWa")?.addEventListener("click", () => confirmFinalDailyReportSubmit(true));

  // Kalkulator Bon Material (Simulasi Formulasi)
  document.getElementById("btnSimBonByRolls")?.addEventListener("click", () => { state.simBonMode = "rolls"; renderSimBonMaterialCard(); });
  document.getElementById("btnSimBonByKg")?.addEventListener("click", () => { state.simBonMode = "kg"; renderSimBonMaterialCard(); });
  ["simBonOrderRolls", "simBonRollsPerCarton", "simBonWastePct"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", renderSimBonMaterialCard);
    document.getElementById(id)?.addEventListener("change", renderSimBonMaterialCard);
  });
  document.getElementById("btnCopyBonWa")?.addEventListener("click", () => {
    copyTextToClipboard(buildSimBonWaText(), "Teks Permintaan Bon Material (Resin per Layer, Core, Karton) disalin untuk WhatsApp.");
  });

  // Sidebar Navigation Accordions
  document.querySelectorAll(".nav-group-toggle").forEach((btn) => btn.addEventListener("click", () => {
    const group = btn.closest(".nav-group"); if (!group) return;
    btn.setAttribute("aria-expanded", String(!group.classList.toggle("collapsed")));
  }));
  document.querySelectorAll(".nav-subtoggle").forEach((btn) => btn.addEventListener("click", () => {
    const acc = btn.closest(".nav-subaccordion"); if (!acc) return;
    btn.setAttribute("aria-expanded", String(!acc.classList.toggle("collapsed")));
  }));
  document.querySelectorAll(".nav-item[data-page]").forEach((btn) => btn.addEventListener("click", () => navigateToPage(btn.dataset.page)));
  document.querySelectorAll("[data-jump]").forEach((btn) => btn.addEventListener("click", () => navigateToPage(btn.dataset.jump)));

  // Audit Log
  document.getElementById("auditSearch")?.addEventListener("input", renderAuditLogPage);
  document.getElementById("auditActionFilter")?.addEventListener("change", renderAuditLogPage);
  document.getElementById("btnExportAuditLog")?.addEventListener("click", () => exportSingleMenuExcel("audit-log"));

  // Excel Exports
  document.getElementById("btnExportFullExcel")?.addEventListener("click", exportFullExecutiveExcel);
  document.getElementById("btnExportExecCostReport")?.addEventListener("click", () => exportSingleMenuExcel("exec-cost"));
  document.getElementById("btnExportCostReport")?.addEventListener("click", () => exportSingleMenuExcel("cost-report"));
  document.getElementById("btnExportElecCost")?.addEventListener("click", () => exportSingleMenuExcel("elec-cost"));
  document.getElementById("btnExportDashboard")?.addEventListener("click", () => exportSingleMenuExcel("dashboard"));
  document.getElementById("btnExportTargetKapasitas")?.addEventListener("click", () => exportSingleMenuExcel("target-kapasitas"));
  document.getElementById("btnExportSpecMachine")?.addEventListener("click", () => exportSingleMenuExcel("spec-machine"));
  document.getElementById("btnExportWt")?.addEventListener("click", () => exportSingleMenuExcel("waste-theory"));
  document.getElementById("btnExportMjo")?.addEventListener("click", () => exportSingleMenuExcel("mkt-jo"));
  document.getElementById("btnExportMktCalc")?.addEventListener("click", () => exportSingleMenuExcel("mkt-calc"));
  document.getElementById("btnExportSimulasi")?.addEventListener("click", () => exportSingleMenuExcel("simulasi"));
  document.getElementById("btnExportCm")?.addEventListener("click", () => exportSingleMenuExcel("customer-margin"));
  document.getElementById("btnExportCustAddr")?.addEventListener("click", () => exportSingleMenuExcel("cust-addr"));
  document.getElementById("btnExportHpp")?.addEventListener("click", () => exportSingleMenuExcel("hpp"));
  document.getElementById("btnExportCatalog")?.addEventListener("click", () => exportSingleMenuExcel("catalog"));
  document.getElementById("btnExportDr")?.addEventListener("click", () => exportSingleMenuExcel("daily-report"));
  document.getElementById("btnExportPpicPlan")?.addEventListener("click", () => exportSingleMenuExcel("ppic-plan"));
  document.getElementById("btnExportFgSj")?.addEventListener("click", () => exportSingleMenuExcel("fg-sj"));
  document.getElementById("btnExportBbk")?.addEventListener("click", () => exportSingleMenuExcel("maint-bbk"));
  document.getElementById("btnExportPm")?.addEventListener("click", () => exportSingleMenuExcel("maint-pm"));
  document.querySelectorAll("[data-export-inv]").forEach((btn) => btn.addEventListener("click", () => exportInvExcel(btn.dataset.exportInv)));
  document.querySelectorAll("[data-export-tx]").forEach((btn) => btn.addEventListener("click", () => {
    const [wh, dir] = btn.dataset.exportTx.split("|"); exportWhTxExcel(wh, dir);
  }));

  document.getElementById("specLineFilter")?.addEventListener("change", renderSpecMachinePage);

  // Executive Production Target Events
  const bindExecProdTarget = (id, key, label) => {
    const el = document.getElementById(id); if (!el) return;
    el.addEventListener("input", () => { state.prodTargets[key] = parseFloat(el.value) || 0; renderDashboard(); renderWasteTheoryPage(); renderPpicPlanningPage(); });
    el.addEventListener("change", () => { state.prodTargets[key] = parseFloat(el.value) || 0; renderDashboard(); renderWasteTheoryPage(); renderPpicPlanningPage(); scheduleSaveConfigToFirebase(label, false, "public"); });
  };
  bindExecProdTarget("execTargetManHour", "manHourKg", "Target Man-Hour/kg");
  bindExecProdTarget("execTargetEff", "effPct", "Target Efficiency %");
  bindExecProdTarget("execTargetWaste", "wastePct", "Target Waste Resin %");
  bindExecProdTarget("execTargetWasteSup", "wasteSupPct", "Target Waste Supporting %");

  const bindExecCapParam = (id, key, label, cascadeLines = false) => {
    const el = document.getElementById(id); if (!el) return;
    const apply = () => {
      const val = parseFloat(el.value) || 0;
      state.capacityConfig[key] = key === "speed" ? Math.min(300, Math.max(10, val)) : val;
      if (cascadeLines && state.capacityConfig.lineTargets) {
        getMachineLines().forEach((l) => {
          if (!state.capacityConfig.lineTargets[l.name]) state.capacityConfig.lineTargets[l.name] = { speed: 150, targetPct: 80 };
          state.capacityConfig.lineTargets[l.name][key] = key === "speed" ? Math.min(l.maxSpeed, state.capacityConfig[key]) : state.capacityConfig[key];
        });
      }
      renderExecProdTargetPage(); renderTargetKapasitasPage(); renderDashboard(); renderDailyReport(); renderSpecMachinePage(); renderPpicPlanningPage();
    };
    el.addEventListener("input", apply);
    el.addEventListener("change", () => { apply(); scheduleSaveConfigToFirebase(label, false, "public"); });
  };
  bindExecCapParam("execTkSpeed", "speed", "Capacity Speed Ref", true);
  bindExecCapParam("execTkTargetPct", "targetPct", "Capacity Target %", true);
  bindExecCapParam("execTkHoursDay", "hoursDay", "Capacity Hours/Day", false);
  bindExecCapParam("execTkDaysMonth", "daysMonth", "Capacity Days/Month", false);

  // Electricity Cost Machine
  ["elecDateFrom", "elecDateTo", "elecLineFilter", "elecProductFilter"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", () => { if (id === "elecDateFrom" || id === "elecDateTo") userTouchedElecDateFilter = true; renderElectricityCostPage(); });
  });
  document.getElementById("elecLogSearch")?.addEventListener("input", renderElectricityCostPage);

  // Capacity Target
  ["tkLineFilter", "tkCategoryFilter", "tkLayerFilter"].forEach((id) => document.getElementById(id)?.addEventListener("change", renderTargetKapasitasPage));
  document.getElementById("tkSearch")?.addEventListener("input", renderTargetKapasitasPage);

  // Waste Theory Events
  document.getElementById("btnWtAutoSyncAll")?.addEventListener("click", () => autoSyncWasteTheoryFromActuals(null, false));
  ["wtPeriodMode", "wtDateFrom", "wtDateTo", "wtLineFilter", "wtProductFilter"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", () => { if (id === "wtDateFrom" || id === "wtDateTo") userTouchedWtDateFilter = true; renderWasteTheoryPage(); });
  });
  document.getElementById("wtSearch")?.addEventListener("input", renderWasteTheoryPage);
  document.getElementById("btnOpenAddWt")?.addEventListener("click", () => openWasteTheoryModal(null));
  document.getElementById("closeWasteTheoryModal")?.addEventListener("click", closeWasteTheoryModal);
  document.getElementById("cancelWasteTheoryModal")?.addEventListener("click", closeWasteTheoryModal);
  ["wtWipStartKg", "wtBonRmKg", "wtBonAuxKg", "wtOutputKg", "wtWipEndKg"].forEach((id) => document.getElementById(id)?.addEventListener("input", updateWtModalPreview));
  document.getElementById("wtSpkSelect")?.addEventListener("change", (e) => {
    const spk = e.target.value; if (!spk) return;
    const acc = getActualFgAccForSpk(spk), bbkSums = getBbkTotalsForSpk(spk);
    document.getElementById("wtDate").value = acc.lastDate || getLocalTodayStr();
    document.getElementById("wtSpk").value = spk;
    document.getElementById("wtLine").value = acc.line || "Line 1";
    document.getElementById("wtProduct").value = acc.product;
    document.getElementById("wtOutputKg").value = acc.hasAcc ? acc.accNettKg : acc.drNettKg;
    document.getElementById("wtBonRmKg").value = bbkSums.bonRmKg;
    document.getElementById("wtBonAuxKg").value = bbkSums.bonAuxKg;
    document.getElementById("wtNotes").value = acc.hasAcc ? `FG ACC PPIC: ${fmtNum(acc.accRolls)} Rolls (${fmtNum(acc.accNettKg, 1)} kg) | BBK RM+Cling Aktual` : `Belum ACC PPIC (Draft DR: ${fmtNum(acc.drRolls)} Rolls)`;
    updateWtModalPreview();
  });
  document.getElementById("wasteTheoryForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const spk = document.getElementById("wtSpk").value.trim(); if (!spk) return;
    const btn = document.getElementById("saveWasteTheoryBtn"); btn.disabled = true;
    const editId = document.getElementById("wtEditId").value || null;
    await saveWasteTheoryToFirebase({
      id: editId || `WT-${spk}`, date: document.getElementById("wtDate").value, spk,
      line: document.getElementById("wtLine").value, product: document.getElementById("wtProduct").value,
      wipStartKg: parseFloat(document.getElementById("wtWipStartKg").value) || 0,
      bonRmKg: parseFloat(document.getElementById("wtBonRmKg").value) || 0,
      bonAuxKg: parseFloat(document.getElementById("wtBonAuxKg").value) || 0,
      outputKg: parseFloat(document.getElementById("wtOutputKg").value) || 0,
      wipEndKg: parseFloat(document.getElementById("wtWipEndKg").value) || 0,
      notes: document.getElementById("wtNotes").value.trim()
    }, editId);
    btn.disabled = false; closeWasteTheoryModal();
  });
  document.getElementById("btnDlTxtWt")?.addEventListener("click", () => {
    const today = getLocalTodayStr();
    triggerDownloadTextFile(["Date|SPK|Line|Product|WIP_Awal_kg|Bon_RM_kg|Bon_Cling_kg|Hasil_FG_ACC_kg|WIP_Akhir_kg|Notes", `${today}|SPK-1229-01|Line 1|HG-01. Standard Hand Wrap (17–20 µm)|0|2960|40|2904|40|BBK Aktual vs FG ACC PPIC`].join("\n"), "Template_PPIC_Waste_Theory.txt");
  });
  document.getElementById("btnUploadWtTxt")?.addEventListener("click", () => document.getElementById("uploadWtTxt")?.click());
  document.getElementById("uploadWtTxt")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    readTxtWasteTheoryFile(f, async (parsed) => { if (parsed.length) await batchSaveWasteTheoryToFirebase(parsed, "TXT"); });
    e.target.value = "";
  });
  document.getElementById("btnDlTplWt")?.addEventListener("click", () => downloadJsonTemplate([{ Date: getLocalTodayStr(), SPK: "SPK-1229-01", Line: "Line 1", Product: "HG-01. Standard Hand Wrap (17–20 µm)", WIP_Awal_kg: 0, Bon_RM_kg: 2960, Bon_Cling_kg: 40, Hasil_FG_ACC_kg: 2904, WIP_Akhir_kg: 40, Notes: "BBK Aktual vs FG ACC PPIC" }], "Waste_Theory", "Template_PPIC_Waste_Theory.xlsx"));
  document.getElementById("btnUploadWt")?.addEventListener("click", () => document.getElementById("uploadWtExcel")?.click());
  document.getElementById("uploadWtExcel")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    readExcelFileToJson(f, async (rows) => {
      const parsed = rows.map((row) => {
        const nr = {}; Object.keys(row).forEach((k) => { nr[normalizeHeaderKey(k)] = row[k]; });
        const spk = String(pickRowField(nr, ["spk", "spkno", "joborder"], "")).trim(); if (!spk) return null;
        return {
          id: `WT-${spk}`, date: parseExcelDateValue(pickRowField(nr, ["date", "tanggal"], getLocalTodayStr())), spk,
          line: String(pickRowField(nr, ["line", "mesin"], "Line 1")), product: String(pickRowField(nr, ["product", "produk"], PRODUCT_CATALOG[0])),
          wipStartKg: Number(pickRowField(nr, ["wipawalkg", "wipawal", "wipstart"], 0)) || 0,
          bonRmKg: Number(pickRowField(nr, ["bonrmkg", "bonrm", "bon"], 0)) || 0,
          bonAuxKg: Number(pickRowField(nr, ["bonclingkg", "bonaditifkg", "bonauxkg", "bonaux"], 0)) || 0,
          outputKg: Number(pickRowField(nr, ["hasilfgacckg", "fgacckg", "hasildrkg", "outputkg", "hasil"], 0)) || 0,
          wipEndKg: Number(pickRowField(nr, ["wipakhirkg", "wipakhir", "wipend"], 0)) || 0,
          notes: String(pickRowField(nr, ["notes", "catatan"], "")).trim()
        };
      }).filter(Boolean);
      if (parsed.length) await batchSaveWasteTheoryToFirebase(parsed, "Excel");
    });
    e.target.value = "";
  });

  // PPIC Alamat Customer Events
  document.getElementById("custAddrSearch")?.addEventListener("input", renderCustomerAddressPage);
  document.getElementById("btnOpenAddCustAddr")?.addEventListener("click", () => openCustomerAddressModal(null));
  document.getElementById("closeCustAddrModal")?.addEventListener("click", closeCustomerAddressModal);
  document.getElementById("cancelCustAddrModal")?.addEventListener("click", closeCustomerAddressModal);
  document.getElementById("custAddrForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const customer = (document.getElementById("caCustomerInput").value || "").trim();
    const alamat = (document.getElementById("caAlamatInput").value || "").trim();
    if (!customer || !alamat) return;
    const kirimKe = (document.getElementById("caKirimKeInput").value || "").trim() || alamat;
    const btn = document.getElementById("saveCustAddrBtn"); btn.disabled = true;
    await saveCustomerAddressToFirebase({
      id: customer, customer, alamat, kirimKe,
      pic: (document.getElementById("caPicInput").value || "").trim(),
      notes: (document.getElementById("caNotesInput").value || "").trim()
    }, document.getElementById("caEditId").value || null);
    btn.disabled = false; closeCustomerAddressModal();
  });
  document.getElementById("btnDlTplCustAddr")?.addEventListener("click", () => downloadJsonTemplate([{ Customer: "CVT - PT. Sun Paper Source", Alamat_Langganan: "Kawasan Ngoro Industri Persada Blok E-1, Mojokerto", Alamat_Kirim: "Gudang Converting Dock 2, Ngoro, Mojokerto", PIC_Telp: "Receiving / 0812...", Catatan: "Jam buka 08:00-16:00" }], "Alamat_Customer", "Template_PPIC_Alamat_Customer.xlsx"));
  document.getElementById("btnUploadCustAddr")?.addEventListener("click", () => document.getElementById("uploadCustAddrExcel")?.click());
  document.getElementById("uploadCustAddrExcel")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    readExcelFileToJson(f, async (rows) => {
      const parsed = rows.map((row) => {
        const nr = {}; Object.keys(row).forEach((k) => { nr[normalizeHeaderKey(k)] = row[k]; });
        const customer = String(pickRowField(nr, ["customer", "namacustomer", "customername", "pelanggan"], "")).trim();
        if (!customer) return null;
        const alamat = String(pickRowField(nr, ["alamatlangganan", "alamat", "address", "billingaddress"], "")).trim();
        const kirimKe = String(pickRowField(nr, ["alamatkirim", "kirimke", "shippingaddress", "gudang"], alamat)).trim();
        return {
          id: customer, customer, alamat, kirimKe,
          pic: String(pickRowField(nr, ["pictelp", "pic", "telp", "phone"], "")).trim(),
          notes: String(pickRowField(nr, ["catatan", "notes", "keterangan"], "")).trim()
        };
      }).filter(Boolean);
      if (parsed.length) await batchSaveCustomerAddressesToFirebase(parsed);
    });
    e.target.value = "";
  });

  // Warehouse BBM / BBK Events
  [["rmBbmSearch", "rm", "BBM"], ["rmBbkSearch", "rm", "BBK"], ["auxBbmSearch", "aux", "BBM"], ["auxBbkSearch", "aux", "BBK"], ["techBbmSearch", "tech", "BBM"], ["techBbkSearch", "tech", "BBK"]].forEach(([id, wh, dir]) => {
    document.getElementById(id)?.addEventListener("input", () => renderWhTxPage(wh, dir));
  });
  document.querySelectorAll("[data-add-tx]").forEach((btn) => btn.addEventListener("click", () => { const [wh, dir] = btn.dataset.addTx.split("|"); openWhTxModal(wh, dir, null); }));
  document.querySelectorAll("[data-dl-tx-txt]").forEach((btn) => btn.addEventListener("click", () => { const [wh, dir] = btn.dataset.dlTxTxt.split("|"); downloadWhTxTxtTemplate(wh, dir); }));
  document.getElementById("closeWhTxModal")?.addEventListener("click", closeWhTxModal);
  document.getElementById("cancelWhTxModal")?.addEventListener("click", closeWhTxModal);
  document.getElementById("whTxItemPick")?.addEventListener("change", (e) => {
    const item = state.ppicInventory.find((it) => it.id === e.target.value); if (!item) return;
    document.getElementById("whTxCode").value = item.code; document.getElementById("whTxName").value = item.name;
    document.getElementById("whTxUnit").value = item.unit || "kg"; document.getElementById("whTxPrice").value = item.price || 0;
    if (document.getElementById("whTxDirection").value === "BBM" && item.supplier && item.supplier !== "-") document.getElementById("whTxSupplier").value = item.supplier;
  });
  document.getElementById("whTxSpk")?.addEventListener("change", (e) => {
    const jo = state.ppicJobOrders.find((j) => j.spk === e.target.value);
    if (jo?.line) document.getElementById("whTxLine").value = jo.line;
    if (jo?.spk && !document.getElementById("whTxNoOpb").value) document.getElementById("whTxNoOpb").value = jo.spk;
  });
  document.getElementById("whTxForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const wh = document.getElementById("whTxWarehouse").value, dir = document.getElementById("whTxDirection").value;
    const docNo = document.getElementById("whTxDocNo").value.trim(), code = document.getElementById("whTxCode").value.trim();
    if (!docNo || !code) return;
    const btn = document.getElementById("saveWhTxBtn"); btn.disabled = true;
    const editId = document.getElementById("whTxEditId").value || null;
    await saveWhTxToFirebase({
      id: editId || `${wh}_${dir}_${docNo}`, warehouse: wh, direction: dir,
      date: document.getElementById("whTxDate").value, docNo, code, name: document.getElementById("whTxName").value.trim(),
      supplier: dir === "BBM" ? document.getElementById("whTxSupplier").value.trim() : "",
      alamat: document.getElementById("whTxAlamat")?.value.trim() || "", kota: document.getElementById("whTxKota")?.value.trim() || "",
      noOp: document.getElementById("whTxNoOp")?.value.trim() || "", noOpb: document.getElementById("whTxNoOpb")?.value.trim() || "", tglJt: document.getElementById("whTxTglJt")?.value.trim() || "",
      discount: parseFloat(document.getElementById("whTxDiscount")?.value) || 0, biayaLain: parseFloat(document.getElementById("whTxBiayaLain")?.value) || 0,
      spk: dir === "BBK" ? document.getElementById("whTxSpk").value : "", line: dir === "BBK" ? document.getElementById("whTxLine").value : "",
      qty: parseFloat(document.getElementById("whTxQty").value) || 0, unit: document.getElementById("whTxUnit").value.trim() || "pcs",
      price: parseFloat(document.getElementById("whTxPrice").value) || 0, notes: document.getElementById("whTxNotes").value.trim()
    }, editId);
    btn.disabled = false; closeWhTxModal();
  });

  [["uploadRmBbmTxt", "rm", "BBM"], ["uploadRmBbkTxt", "rm", "BBK"], ["uploadAuxBbmTxt", "aux", "BBM"], ["uploadAuxBbkTxt", "aux", "BBK"], ["uploadTechBbmTxt", "tech", "BBM"], ["uploadTechBbkTxt", "tech", "BBK"]].forEach(([id, wh, dir]) => {
    document.getElementById(id)?.addEventListener("change", (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      readTxtWhTxFile(f, wh, dir, async (parsed) => { if (parsed.length) await batchSaveWhTxToFirebase(parsed, wh, dir, "TXT"); });
      e.target.value = "";
    });
  });
  [["uploadRmBbmExcel", "rm", "BBM"], ["uploadRmBbkExcel", "rm", "BBK"], ["uploadAuxBbmExcel", "aux", "BBM"], ["uploadAuxBbkExcel", "aux", "BBK"], ["uploadTechBbmExcel", "tech", "BBM"], ["uploadTechBbkExcel", "tech", "BBK"]].forEach(([id, wh, dir]) => {
    document.getElementById(id)?.addEventListener("change", (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      const isBbk = dir === "BBK", defUnit = wh === "rm" ? "kg" : "pcs";
      readExcelFileToJson(f, async (rows) => {
        const parsed = rows.map((row, idx) => {
          const nr = {}; Object.keys(row).forEach((k) => { nr[normalizeHeaderKey(k)] = row[k]; });
          const code = String(pickRowField(nr, ["code", "itemcode", "partcode", "kode"], "")).trim(); if (!code) return null;
          return {
            warehouse: wh, direction: dir, date: parseExcelDateValue(pickRowField(nr, ["date", "tanggal"], getLocalTodayStr())),
            docNo: String(pickRowField(nr, ["docno", "bbmno", "bbkno", "no"], `${dir}-${wh.toUpperCase()}-${Date.now().toString().slice(-4)}-${idx + 1}`)).trim(),
            code, name: String(pickRowField(nr, ["name", "itemname", "partname", "nama"], code)).trim(),
            supplier: isBbk ? "" : String(pickRowField(nr, ["supplier", "source"], "")).trim(),
            spk: isBbk ? String(pickRowField(nr, ["spk", "jo", "joborder"], "")).trim() : "",
            line: isBbk ? String(pickRowField(nr, ["line", "mesin"], "Line 1")).trim() : "",
            qty: Number(pickRowField(nr, ["qty", "qtyin", "qtyout", "jumlah"], 0)) || 0,
            unit: String(pickRowField(nr, ["unit", "satuan"], defUnit)) || defUnit,
            price: Number(pickRowField(nr, ["pricerp", "price", "harga"], 0)) || 0,
            notes: String(pickRowField(nr, ["notes", "catatan"], "")).trim()
          };
        }).filter((x) => x && x.qty > 0);
        if (parsed.length) await batchSaveWhTxToFirebase(parsed, wh, dir, "Excel");
      });
      e.target.value = "";
    });
  });

  // Carton & Barcode DB
  document.getElementById("ctnCategoryFilter")?.addEventListener("change", renderCartonDbPage);
  document.getElementById("ctnSearch")?.addEventListener("input", renderCartonDbPage);
  document.getElementById("btnSyncCartonFromCatalog")?.addEventListener("click", syncCartonDbFromFormulaCatalog);
  document.getElementById("btnOpenAddCarton")?.addEventListener("click", () => openCartonDbModal(null));
  document.getElementById("closeCartonDbModal")?.addEventListener("click", closeCartonDbModal);
  document.getElementById("cancelCartonDbModal")?.addEventListener("click", closeCartonDbModal);
  document.getElementById("ctnCategory")?.addEventListener("change", (e) => {
    const cat = e.target.value;
    const stdEl = document.getElementById("ctnStdRolls"), netEl = document.getElementById("ctnNettPerRoll");
    if (stdEl) stdEl.value = getDefaultStdRollsForCategory(cat);
    if (netEl && !document.getElementById("ctnEditId").value) netEl.value = cat === "MG" ? 15.0 : 2.0;
    updateCartonModalPreview();
  });
  document.getElementById("ctnProduct")?.addEventListener("change", (e) => {
    if (document.getElementById("ctnEditId").value) return;
    const prod = e.target.value.trim(); if (!prod) return;
    const cat = inferCategoryFromName(prod);
    document.getElementById("ctnCategory").value = cat;
    document.getElementById("ctnStdRolls").value = getDefaultStdRollsForCategory(cat);
    document.getElementById("ctnPrefix").value = makeCartonPrefix(prod, state.cartonDb.length + 1);
    document.getElementById("ctnNettPerRoll").value = cat === "MG" ? 15.0 : prod.toLowerCase().includes("baby") ? 0.95 : 2.0;
    updateCartonModalPreview();
  });
  ["ctnPrefix", "ctnStdRolls", "ctnNettPerRoll"].forEach((id) => document.getElementById(id)?.addEventListener("input", updateCartonModalPreview));
  document.getElementById("btnPrintAllCartonLabels")?.addEventListener("click", () => {
    const norm = normalizeCartonDbItem({
      prefix: document.getElementById("ctnPrefix").value, category: document.getElementById("ctnCategory").value,
      product: document.getElementById("ctnProduct").value, stdRolls: document.getElementById("ctnStdRolls").value, nettPerRoll: document.getElementById("ctnNettPerRoll").value
    });
    printCartonBarcodeLabels(norm, getCartonRollTiers(norm.stdRolls));
  });
  document.getElementById("cartonDbForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const prefix = (document.getElementById("ctnPrefix").value || "").trim().toUpperCase().replace(/[^A-Z0-9\-]/g, "");
    const product = (document.getElementById("ctnProduct").value || "").trim();
    if (!prefix || !product) return;
    const btn = document.getElementById("saveCartonDbBtn"); btn.disabled = true;
    const editId = document.getElementById("ctnEditId").value || null;
    await saveCartonDbItemToFirebase({ id: prefix, prefix, category: document.getElementById("ctnCategory").value, product, stdRolls: parseInt(document.getElementById("ctnStdRolls").value, 10) || 6, nettPerRoll: parseFloat(document.getElementById("ctnNettPerRoll").value) || 2.0 }, editId);
    btn.disabled = false; closeCartonDbModal();
  });

  // SJ FG Scanner & Anti-Stock-Minus
  document.getElementById("fgSjSearch")?.addEventListener("input", renderFgSjPage);
  document.getElementById("btnOpenAddFgSj")?.addEventListener("click", () => openFgSjModal(null));
  document.getElementById("closeFgSjModal")?.addEventListener("click", closeFgSjModal);
  document.getElementById("cancelFgSjModal")?.addEventListener("click", closeFgSjModal);
  document.getElementById("sjSpkPick")?.addEventListener("change", (e) => applySpkToSjModal(e.target.value));

  document.getElementById("btnSjUnlockModif")?.addEventListener("click", () => {
    if (sjScanModifUnlocked) {
      sjScanModifUnlocked = false; renderSjScanList();
      showToast("success", "Modif Dikunci", "Qty scan kembali terkunci (full auto dari scanner).");
      return;
    }
    if (!["PPIC", "ADMIN"].includes(currentUserRole)) {
      showToast("error", "Akses Ditolak", "Hanya akun PPIC atau Admin yang dapat memodifikasi qty hasil scan SJ FG.");
      return;
    }
    openReauthModal({
      title: "Verifikasi Akun — Modif Qty Scan SJ FG",
      hint: "Masukkan password login Firebase Anda dan wajib tulis alasan koreksi qty scan.",
      requireReason: true,
      onSuccess: (reason) => {
        if (!sjScanModifReason) sjOriginalScansSnapshot = JSON.parse(JSON.stringify(sjActiveScans));
        sjScanModifReason = reason; sjScanModifUnlocked = true; renderSjScanList();
        showToast("warning", "Mode Modif Qty Aktif", "Silakan koreksi qty scan. Perubahan akan tercatat permanen di Audit Trail saat SJ disimpan.");
      }
    });
  });

  document.getElementById("btnSjClearScans")?.addEventListener("click", () => {
    if (!sjScanModifUnlocked) return;
    if (confirm("Reset semua hasil scan barcode pada SJ ini?")) { sjActiveScans = []; renderSjScanList(); }
  });

  document.getElementById("btnDlTxtFgSj")?.addEventListener("click", () => {
    const today = getLocalTodayStr();
    triggerDownloadTextFile(["Date|SJ_No|SPK|Customer|Product|Qty_Rolls|Nett_kg|No_Pol|Notes", `${today}|CT-226123101|SPK-1229-01|CVT - PT. Sun Paper Source|HG-01. Standard Hand Wrap (17–20 µm)|200|330|L 8912 UV|Kirim dock A`].join("\n"), "Template_PPIC_SJ_FG.txt");
  });
  document.getElementById("btnUploadFgSjTxt")?.addEventListener("click", () => document.getElementById("uploadFgSjTxt")?.click());
  document.getElementById("uploadFgSjTxt")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    readTxtFgSjFile(f, async (parsed) => { if (parsed.length) await batchSaveFgSjToFirebase(parsed, "TXT"); });
    e.target.value = "";
  });

  const submitFgSjHandler = async (shouldPrint) => {
    const form = document.getElementById("fgSjForm");
    if (form && !form.reportValidity()) return;
    const spk = (document.getElementById("sjSpk").value || "").trim(), sjNo = (document.getElementById("sjNo").value || "").trim();
    if (!spk) { showToast("warning", "SPK Belum Dipilih", "Pilih SPK / PO di bagian paling atas terlebih dahulu."); return; }
    if (!sjNo) return;

    const qtyRolls = parseInt(document.getElementById("sjQtyRolls").value, 10) || 0;
    if (qtyRolls <= 0 || !sjActiveScans.length) {
      showToast("warning", "Belum Ada Hasil Scan", "Silakan scan barcode karton terlebih dahulu.");
      return;
    }

    const stockInfo = getSjAvailableStockForSelectedSpk();
    let overStockConfirmed = false;
    if (qtyRolls > stockInfo.maxAvail) {
      const excess = qtyRolls - stockInfo.maxAvail;
      if (!confirm(`PERINGATAN STOK MINUS!\n\nTotal Scan SJ: ${fmtNum(qtyRolls)} Roll\nSaldo FG Stock Tersedia: ${fmtNum(stockInfo.maxAvail)} Roll\nSelisih Lebih: +${fmtNum(excess)} Roll\n\nTetap simpan Surat Jalan ini? (Tercatat di Audit Trail Log)`)) return;
      overStockConfirmed = true;
    }

    let crtQty = 0; sjActiveScans.forEach((s) => { crtQty += s.scanQty; });
    const btnSave = document.getElementById("saveFgSjBtn"), btnPrint = document.getElementById("saveAndPrintFgSjBtn");
    if (btnSave) btnSave.disabled = true; if (btnPrint) btnPrint.disabled = true;
    const editId = document.getElementById("sjEditId").value || null;
    const saved = await saveFgSjToFirebase({
      id: editId || sjNo, date: document.getElementById("sjDate").value, sjNo, spk,
      customer: document.getElementById("sjCustomer").value.trim(),
      piPo: document.getElementById("sjPiPo")?.value.trim() || "BY PO",
      alamat: document.getElementById("sjAlamat")?.value.trim() || "-",
      kirimKe: document.getElementById("sjKirimKe")?.value.trim() || "-",
      noPol: document.getElementById("sjNoPol")?.value.trim() || "-",
      expedisi: document.getElementById("sjExpedisi")?.value.trim() || "",
      noSeal: document.getElementById("sjNoSeal")?.value.trim() || "",
      product: document.getElementById("sjProduct").value,
      crtQty, ecrQty: 0, scans: JSON.parse(JSON.stringify(sjActiveScans)),
      qtyRolls, nettKg: parseFloat(document.getElementById("sjNettKg").value) || 0,
      notes: document.getElementById("sjNotes").value.trim()
    }, editId);

    if (saved) {
      if (sjScanModifReason) {
        const beforeRolls = sjOriginalScansSnapshot.reduce((s, x) => s + (Number(x.totalRolls) || 0), 0);
        await writeAuditLog("SJ_SCAN_MODIF", "SJ FG Scanner", `${sjNo} (${spk})`, `Manual qty modification: Before ${fmtNum(beforeRolls)} Rolls -> After ${fmtNum(qtyRolls)} Rolls`, sjScanModifReason);
      }
      if (overStockConfirmed) {
        await writeAuditLog("SJ_OVERSTOCK", "SJ FG Stock Control", `${sjNo} (${spk})`, `Dispatched ${fmtNum(qtyRolls)} Rolls while FG Stock balance was ${fmtNum(stockInfo.maxAvail)} Rolls`, document.getElementById("sjNotes").value.trim() || "Confirmed override");
      }
    }

    if (btnSave) btnSave.disabled = false; if (btnPrint) btnPrint.disabled = false;
    closeFgSjModal();
    if (shouldPrint && saved) printFgSjNcrDocument(saved);
  };

  document.getElementById("fgSjForm")?.addEventListener("submit", (e) => { e.preventDefault(); submitFgSjHandler(false); });
  document.getElementById("saveAndPrintFgSjBtn")?.addEventListener("click", () => submitFgSjHandler(true));

  // Category Modal
  document.getElementById("btnManageCategories")?.addEventListener("click", openCategoryModal);
  document.getElementById("closeCategoryModal")?.addEventListener("click", closeCategoryModal);
  document.getElementById("cancelCategoryModal")?.addEventListener("click", closeCategoryModal);
  document.getElementById("btnAddCategory")?.addEventListener("click", () => {
    const code = (document.getElementById("newCatCode").value || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    const label = (document.getElementById("newCatLabel").value || "").trim();
    if (!code || !label) { showToast("warning", "Incomplete Input", "Enter code and label."); return; }
    if (state.productCategories.some((c) => c.code === code)) { showToast("warning", "Duplicate Code", `"${code}" already exists.`); return; }
    state.productCategories.push({ code, label: label.includes(`(${code})`) ? label : `${label} (${code})`, isDefault: false });
    document.getElementById("newCatCode").value = ""; document.getElementById("newCatLabel").value = "";
    renderCategoryList(); refreshAllCalculatedViews(); scheduleSaveConfigToFirebase(`Add Category ${code}`, false, "public");
  });

  // Firebase Auth Re-Verification Modal
  document.getElementById("closePasswordModal").addEventListener("click", closePasswordModal);
  document.getElementById("cancelPasswordModal").addEventListener("click", closePasswordModal);
  document.getElementById("passwordForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!pendingReauthCallback) return;
    const entered = document.getElementById("passwordInput").value;
    const reason = (document.getElementById("passwordReasonInput")?.value || "").trim();
    const errEl = document.getElementById("passwordError"), submitBtn = document.getElementById("submitPasswordModalBtn");

    errEl.style.display = "none";
    if (pendingReauthCallback.requireReason && reason.length < 4) {
      errEl.textContent = "Alasan koreksi wajib diisi (minimal 4 karakter) untuk Audit Trail.";
      errEl.style.display = "block";
      return;
    }

    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Memverifikasi..."; }
    try {
      if (auth && auth.currentUser && firebase?.auth?.EmailAuthProvider) {
        const cred = firebase.auth.EmailAuthProvider.credential(auth.currentUser.email, entered);
        await auth.currentUser.reauthenticateWithCredential(cred);
      } else if (!entered) throw new Error("Password required");
      const cb = pendingReauthCallback.onSuccess;
      closePasswordModal();
      if (typeof cb === "function") cb(reason);
    } catch (err) {
      errEl.textContent = state.lang === "id" ? "Password login Firebase Anda salah. Verifikasi gagal." : "Incorrect Firebase login password. Verification failed.";
      errEl.style.display = "block";
    } finally {
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = t("unlock", "Verifikasi & Buka"); }
    }
  });

  // Rename & Delete Modals
  document.getElementById("closeRenameCatalogModal")?.addEventListener("click", closeRenameCatalogModal);
  document.getElementById("cancelRenameCatalogModal")?.addEventListener("click", closeRenameCatalogModal);
  document.getElementById("renameCatalogForm")?.addEventListener("submit", async (e) => {
    e.preventDefault(); if (!pendingRenameCatalogId) return;
    const btn = document.getElementById("confirmRenameCatalogBtn"); btn.disabled = true;
    const ok = await renameCatalogEntryInFirebase(pendingRenameCatalogId, document.getElementById("renameCatalogInput").value, document.getElementById("renameCatalogCategory")?.value);
    btn.disabled = false; if (ok) closeRenameCatalogModal();
  });
  document.getElementById("closeDeleteCatalogModal")?.addEventListener("click", closeDeleteCatalogModal);
  document.getElementById("cancelDeleteCatalogModal")?.addEventListener("click", closeDeleteCatalogModal);
  document.getElementById("confirmDeleteCatalogBtn")?.addEventListener("click", async () => {
    if (!pendingDeleteCatalogId) return; const btn = document.getElementById("confirmDeleteCatalogBtn"); btn.disabled = true;
    await deleteCatalogEntryFromFirebase(pendingDeleteCatalogId); btn.disabled = false; closeDeleteCatalogModal();
  });
  document.getElementById("closeDeleteReportModal")?.addEventListener("click", closeDeleteReportModal);
  document.getElementById("cancelDeleteReportModal")?.addEventListener("click", closeDeleteReportModal);
  document.getElementById("confirmDeleteReportBtn")?.addEventListener("click", async () => {
    if (!pendingDeleteReport) return; const btn = document.getElementById("confirmDeleteReportBtn"); btn.disabled = true;
    await deleteDailyReportFromFirebase(pendingDeleteReport.docId, pendingDeleteReport.idx, pendingDeleteReport.label); btn.disabled = false; closeDeleteReportModal();
  });

  // Mobile Sidebar & Global Switchers
  document.getElementById("openSidebar").addEventListener("click", () => document.getElementById("sidebar").classList.add("open"));
  document.getElementById("closeSidebar").addEventListener("click", () => document.getElementById("sidebar").classList.remove("open"));
  document.getElementById("globalLangSwitch").addEventListener("change", (e) => { state.lang = e.target.value; refreshAllCalculatedViews(); scheduleSaveConfigToFirebase("Language", false, "public"); });
  const setActiveLayer = (nl) => { state.activeLayerKey = nl; syncStaticInputsFromState(); refreshAllCalculatedViews(); scheduleSaveConfigToFirebase("Active Layer", false, "public"); };
  document.getElementById("globalLayerSwitch")?.addEventListener("change", (e) => setActiveLayer(e.target.value));
  document.getElementById("simLayerToggle3L")?.addEventListener("click", () => setActiveLayer("3L"));
  document.getElementById("simLayerToggle5L")?.addEventListener("click", () => setActiveLayer("5L"));

  // Production Dashboard Filters
  ["dashDateFrom", "dashDateTo", "dashLineFilter"].forEach((id) => document.getElementById(id)?.addEventListener("change", () => { if (id !== "dashLineFilter") userTouchedDashDateFilter = true; renderDashboard(); }));
  document.getElementById("btnDashToday")?.addEventListener("click", () => {
    const today = getLocalTodayStr(), f = document.getElementById("dashDateFrom"), tEl = document.getElementById("dashDateTo");
    if (f) f.value = today; if (tEl) tEl.value = today; userTouchedDashDateFilter = true; renderDashboard();
  });

  // JO Marketing Events
  document.getElementById("btnMjoViewActive")?.addEventListener("click", () => { state.mjoViewMode = "ACTIVE"; renderMktJoPage(); });
  document.getElementById("btnMjoViewCanceled")?.addEventListener("click", () => { state.mjoViewMode = "CANCELED"; renderMktJoPage(); });
  document.getElementById("mjoSearch")?.addEventListener("input", renderMktJoPage);
  document.getElementById("mjoStatusFilter")?.addEventListener("change", renderMktJoPage);
  document.getElementById("btnOpenAddMktJo")?.addEventListener("click", () => openMktJoModal(null));
  document.getElementById("closeMktJoModal")?.addEventListener("click", closeMktJoModal);
  document.getElementById("cancelMktJoModal")?.addEventListener("click", closeMktJoModal);
  document.getElementById("mjoProduct")?.addEventListener("change", (e) => {
    const prod = e.target.value, m = parseMicronFromProduct(prod);
    document.getElementById("mjoMicron").value = m; document.getElementById("mjoCategory").value = inferCategoryFromName(prod);
    document.getElementById("mjoLength").value = m >= 20 ? 1500 : 300; document.getElementById("mjoGrossRoll").value = m >= 20 ? 16.2 : 2.5; document.getElementById("mjoCoreRoll").value = m >= 20 ? 1.2 : 0.5;
    updateMktJoSpecModeUI(); updateMktJoFgCheckPreview(true);
  });
  document.getElementById("mjoSpecMode")?.addEventListener("change", updateMktJoSpecModeUI);
  ["mjoLayer", "mjoMicron", "mjoWidth", "mjoLength", "mjoGrossRoll", "mjoCoreRoll"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", updateMktJoSpecModeUI);
    document.getElementById(id)?.addEventListener("change", updateMktJoSpecModeUI);
  });
  ["mjoMicron", "mjoQtyRolls", "mjoAllocFgRolls"].forEach((id) => document.getElementById(id)?.addEventListener("input", () => updateMktJoFgCheckPreview(false)));
  document.getElementById("btnMjoAllocMaxFg")?.addEventListener("click", () => updateMktJoFgCheckPreview(true));
  document.getElementById("btnMjoAllocZeroFg")?.addEventListener("click", () => { const el = document.getElementById("mjoAllocFgRolls"); if (el) el.value = "0"; updateMktJoFgCheckPreview(false); });
  document.getElementById("mktJoForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const spk = document.getElementById("mjoSpk").value.trim(); if (!spk) return;
    updateMktJoSpecModeUI();
    const btn = document.getElementById("saveMktJoBtn"); btn.disabled = true;
    await saveMktJoAndAutoQueuePpic({
      id: document.getElementById("mjoEditId").value || spk, spk,
      poDate: document.getElementById("mjoPoDate").value, dueDate: document.getElementById("mjoDueDate").value || "",
      customer: document.getElementById("mjoCustomer").value.trim(), category: document.getElementById("mjoCategory").value,
      product: document.getElementById("mjoProduct").value, layer: document.getElementById("mjoLayer").value,
      specMode: document.getElementById("mjoSpecMode").value || "length",
      micron: parseFloat(document.getElementById("mjoMicron").value) || 17, width: parseFloat(document.getElementById("mjoWidth").value) || 500,
      length: parseFloat(document.getElementById("mjoLength").value) || 300, qtyRolls: parseInt(document.getElementById("mjoQtyRolls").value, 10) || 0,
      grossRoll: parseFloat(document.getElementById("mjoGrossRoll").value) || 2.5, coreRoll: parseFloat(document.getElementById("mjoCoreRoll").value) || 0.5,
      readyFgRolls: parseInt(document.getElementById("mjoAllocFgRolls").value, 10) || 0,
      notes: document.getElementById("mjoNotes").value.trim()
    }, document.getElementById("mjoEditId").value || null);
    btn.disabled = false; closeMktJoModal();
  });
  document.getElementById("btnDlTplMjo")?.addEventListener("click", () => downloadJsonTemplate([{ PO_Date: getLocalTodayStr(), SPK: "SPK-1231-05", Customer: "CVT - PT. Sun Paper Source", Category: "HG", Product: "HG-01. Standard Hand Wrap (17–20 µm)", Layer: "3L", Basis: "length", Micron: 12, Width_mm: 500, Length_m: 300, Order_Rolls: 1800, Alokasi_FG: 0, Gross_kg: 2.15, Core_kg: 0.5, Due_Date: "2027-01-11", Notes: "Urgent" }], "JO_Marketing", "Template_JO_Marketing.xlsx"));
  document.getElementById("btnUploadMjo")?.addEventListener("click", () => document.getElementById("uploadMjoExcel")?.click());
  document.getElementById("uploadMjoExcel")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    readExcelFileToJson(f, async (rows) => {
      for (const row of rows) {
        const nr = {}; Object.keys(row).forEach((k) => { nr[normalizeHeaderKey(k)] = row[k]; });
        const spk = String(pickRowField(nr, ["spk", "po", "nopo", "joborder"], "")).trim(); if (!spk) continue;
        const product = String(pickRowField(nr, ["product", "produk"], PRODUCT_CATALOG[0])).trim();
        const basisRaw = String(pickRowField(nr, ["basis", "specmode"], "length")).toLowerCase();
        await saveMktJoAndAutoQueuePpic({
          spk, poDate: parseExcelDateValue(pickRowField(nr, ["podate", "date", "tanggalpo"], getLocalTodayStr())),
          dueDate: pickRowField(nr, ["duedate", "deadline"], "") ? parseExcelDateValue(pickRowField(nr, ["duedate", "deadline"], "")) : "",
          customer: String(pickRowField(nr, ["customer", "pelanggan"], "-")).trim(), category: String(pickRowField(nr, ["category", "tipe"], inferCategoryFromName(product))).toUpperCase(),
          product, layer: String(pickRowField(nr, ["layer"], "3L")).toUpperCase().includes("5") ? "5L" : "3L",
          specMode: basisRaw.includes("gross") ? "gross" : "length",
          micron: Number(pickRowField(nr, ["micron", "thickness"], parseMicronFromProduct(product))) || 17, width: Number(pickRowField(nr, ["widthmm", "width"], 500)) || 500,
          length: Number(pickRowField(nr, ["lengthm", "length"], 300)) || 300, qtyRolls: Number(pickRowField(nr, ["orderrolls", "qtyrolls", "qty"], 0)) || 0,
          readyFgRolls: pickRowField(nr, ["alokasifg", "readyfg", "fgalloc"], ""),
          grossRoll: Number(pickRowField(nr, ["grosskg", "gross"], 2.5)) || 2.5, coreRoll: Number(pickRowField(nr, ["corekg", "core"], 0.5)) || 0.5,
          notes: String(pickRowField(nr, ["notes", "catatan"], "")).trim()
        });
      }
    });
    e.target.value = "";
  });

  // Marketing Calculator
  const syncMktRecipeAndThickness = () => {
    syncProductSelectOptions();
    const lk = document.getElementById("mktLayer")?.value || "3L", item = getCatalogItem(lk, document.getElementById("mktRecipe")?.value || "");
    const thEl = document.getElementById("mktThickness"); if (item?.thickness && thEl) thEl.value = item.thickness;
    renderMarketingCalcPage();
  };
  document.getElementById("mktLayer")?.addEventListener("change", syncMktRecipeAndThickness);
  document.getElementById("mktCategory")?.addEventListener("change", syncMktRecipeAndThickness);
  document.getElementById("mktRecipe")?.addEventListener("change", () => {
    const lk = document.getElementById("mktLayer")?.value || "3L", item = getCatalogItem(lk, document.getElementById("mktRecipe")?.value || "");
    const thEl = document.getElementById("mktThickness"); if (item?.thickness && thEl) thEl.value = item.thickness;
    renderMarketingCalcPage();
  });
  ["mktCustomer", "mktLine", "mktRollCalcMode"].forEach((id) => document.getElementById(id)?.addEventListener("change", renderMarketingCalcPage));
  ["mktBatchKg", "mktThickness", "mktRollWidth", "mktRollLength", "mktGrossRoll", "mktCoreWeight", "mktVatRate"].forEach((id) => document.getElementById(id)?.addEventListener("input", renderMarketingCalcPage));

  // Executive Cost Reports Filters
  ["crPeriodMode", "crDateFrom", "crDateTo", "crLineFilter", "crJobFilter"].forEach((id) => document.getElementById(id)?.addEventListener("change", () => { if (id === "crDateFrom" || id === "crDateTo") userTouchedCrDateFilter = true; renderCostReportPage(); }));
  ["crPeriodSearch", "crJobSearch", "crFohSearch"].forEach((id) => document.getElementById(id)?.addEventListener("input", renderCostReportPage));
  ["crPeriodSort", "crJobCustomerFilter", "crJobProductFilter", "crJobStatusFilter", "crFohSort"].forEach((id) => document.getElementById(id)?.addEventListener("change", renderCostReportPage));

  ["execCrPeriodMode", "execCrDateFrom", "execCrDateTo", "execCrLineFilter", "execCrJobFilter"].forEach((id) => document.getElementById(id)?.addEventListener("change", () => { if (id === "execCrDateFrom" || id === "execCrDateTo") userTouchedExecCrDateFilter = true; renderExecCostReportPage(); }));
  ["execCrPeriodSearch", "execCrJobSearch", "execCrFohSearch"].forEach((id) => document.getElementById(id)?.addEventListener("input", renderExecCostReportPage));
  ["execCrPeriodSort", "execCrJobCustomerFilter", "execCrJobProductFilter", "execCrJobStatusFilter", "execCrFohSort"].forEach((id) => document.getElementById(id)?.addEventListener("change", renderExecCostReportPage));

  // Customer Margin (ADMIN ONLY)
  document.getElementById("cmSearch")?.addEventListener("input", renderCustomerMarginPage);
  document.getElementById("btnOpenAddCustomerMargin")?.addEventListener("click", () => openCustomerMarginModal(null));
  document.getElementById("closeCustomerMarginModal")?.addEventListener("click", closeCustomerMarginModal);
  document.getElementById("cancelCustomerMarginModal")?.addEventListener("click", closeCustomerMarginModal);
  document.getElementById("cmPricingMode")?.addEventListener("change", (e) => {
    state.hpp.pricingMode = e.target.value === "markup" ? "markup" : "margin";
    refreshAllCalculatedViews();
    scheduleSaveExecConfigToFirebase(`Pricing Basis (${state.hpp.pricingMode === "markup" ? "Markup" : "Gross Margin"})`, false, false);
  });
  document.getElementById("btnDlTplCm")?.addEventListener("click", () => downloadJsonTemplate([{ Customer: "CVT - PT. Sun Paper Source", Product: "ALL", Min_Margin_Pct: 14, Max_Margin_Pct: 17, Notes: "Approved by Director" }], "Customer_Margins", "Template_Customer_Margin.xlsx"));
  document.getElementById("btnUploadCm")?.addEventListener("click", () => document.getElementById("uploadCmExcel")?.click());
  document.getElementById("uploadCmExcel")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    readExcelFileToJson(f, async (rows) => {
      const parsed = rows.map((row) => {
        const nr = {}; Object.keys(row).forEach((k) => { nr[normalizeHeaderKey(k)] = row[k]; });
        const customer = String(pickRowField(nr, ["customer", "customername", "pelanggan"], "")).trim(); if (!customer) return null;
        const maxVal = Number(pickRowField(nr, ["maxmarginpct", "margintertinggi", "marginmax", "marginpct", "margin"], 18)) || 0;
        const minVal = Number(pickRowField(nr, ["minmarginpct", "marginterendah", "marginmin", "floor"], Math.max(0, maxVal - 4))) || 0;
        return { customer, product: String(pickRowField(nr, ["product", "produk"], "ALL")).trim() || "ALL", minMarginPct: Math.min(minVal, maxVal), maxMarginPct: Math.max(minVal, maxVal), marginPct: Math.max(minVal, maxVal), notes: String(pickRowField(nr, ["notes", "keterangan"], "")).trim() };
      }).filter(Boolean);
      if (parsed.length) await batchSaveCustomerMarginsToFirebase(parsed);
    });
    e.target.value = "";
  });
  document.getElementById("cmDefaultMinMargin")?.addEventListener("change", (e) => {
    const v = Math.min(80, Math.max(0, parseFloat(e.target.value) || 0)); state.hpp.defaultMinMarginPct = v;
    if ((state.hpp.defaultMaxMarginPct ?? 20) < v) state.hpp.defaultMaxMarginPct = v;
    syncStaticInputsFromState(); refreshAllCalculatedViews(); scheduleSaveExecConfigToFirebase("Default Min Margin", false, false);
  });
  document.getElementById("cmDefaultMaxMargin")?.addEventListener("change", (e) => {
    const v = Math.min(80, Math.max(state.hpp.defaultMinMarginPct ?? 0, parseFloat(e.target.value) || 0));
    state.hpp.defaultMaxMarginPct = v; state.hpp.defaultMarginPct = v;
    syncStaticInputsFromState(); refreshAllCalculatedViews(); scheduleSaveExecConfigToFirebase("Default Max Margin", false, false);
  });
  document.getElementById("cmNettDeduction")?.addEventListener("change", (e) => {
    state.hpp.nettDeductionPct = Math.min(50, Math.max(0, parseFloat(e.target.value) || 0));
    renderExecCostReportPage(); scheduleSaveExecConfigToFirebase("Nett Deduction", false, false);
  });
  document.getElementById("customerMarginForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const customer = document.getElementById("cmCustomerInput").value.trim(); if (!customer) return;
    let minM = parseFloat(document.getElementById("cmMinMarginInput").value) || 0, maxM = parseFloat(document.getElementById("cmMaxMarginInput").value) || 0;
    if (maxM < minM) { const tmp = minM; minM = maxM; maxM = tmp; }
    const btn = document.getElementById("saveCustomerMarginBtn"); btn.disabled = true;
    await saveCustomerMarginToFirebase({ customer, product: document.getElementById("cmProductSelect").value || "ALL", minMarginPct: minM, maxMarginPct: maxM, marginPct: maxM, notes: document.getElementById("cmNotesInput").value.trim() }, document.getElementById("cmEditId").value || null);
    btn.disabled = false; closeCustomerMarginModal();
  });

  // Simulation Line & QC Target Inputs
  ["simLine", "qcTargetElong", "qcTargetTensile", "qcTargetDart", "qcTargetPuncture", "qcTargetCling"].forEach((id) => {
    const el = document.getElementById(id); if (!el) return;
    el.addEventListener("input", updateSimTechnicalOutputs); el.addEventListener("change", updateSimTechnicalOutputs);
  });

  // All Cost Reference & Effective-Date Price Snapshot Events
  document.getElementById("hppEffectiveDate")?.addEventListener("change", renderHppPriceHistoryTable);
  document.getElementById("btnSavePriceSnapshot")?.addEventListener("click", async () => {
    const effDate = document.getElementById("hppEffectiveDate")?.value || getLocalTodayStr();
    const note = (document.getElementById("hppSnapshotNote")?.value || "").trim();
    const snap = upsertCurrentToPriceHistory(effDate, note || `Update Harga Berlaku ${effDate}`);
    await writeAuditLog("PRICE_SNAPSHOT", "All Cost Reference", `Berlaku ${effDate}`, `C4: ${fmtRp(snap.resinPrices.c4)} | mLLDPE: ${fmtRp(snap.resinPrices.mlldpe)} | Cling: ${fmtRp(snap.resinPrices.cling)} | Filler: ${fmtRp(snap.resinPrices.filler)} | PLN: ${fmtRp(snap.plnRate)}/kWh`, snap.note);
    refreshAllCalculatedViews();
    await saveExecConfigToFirebase(`Snapshot Harga Berlaku ${effDate}`, false);
  });

  document.querySelectorAll("#hppFohTabs .pill-tab").forEach((tab) => tab.addEventListener("click", () => switchFohTab(tab.dataset.fohTab)));
  document.getElementById("btnDlTplHpp")?.addEventListener("click", () => downloadJsonTemplate(RESIN_LIST.map((r) => ({ Resin_Key: r.key, Material_Name: r.name, Buy_Price_Rp_kg: r.price })), "Resin_Prices", "Template_All_Cost_Reference_Resin.xlsx"));
  document.getElementById("btnUploadHpp")?.addEventListener("click", () => document.getElementById("uploadHppExcel")?.click());
  document.getElementById("uploadHppExcel")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    readExcelFileToJson(f, (rows) => {
      let updated = 0;
      rows.forEach((row) => {
        const nr = {}; Object.keys(row).forEach((k) => { nr[normalizeHeaderKey(k)] = row[k]; });
        const key = String(pickRowField(nr, ["resinkey", "key", "code"], "")).trim().toLowerCase(), price = Number(pickRowField(nr, ["buypricerpkg", "price", "harga", "buyprice"], 0));
        const target = RESIN_LIST.find((r) => r.key === key);
        if (target && price > 0) { target.price = price; updated++; }
      });
      if (updated > 0) { scheduleSaveConfigToFirebase(`Excel Resin Prices (${updated})`, false, "exec"); refreshAllCalculatedViews(); }
    });
    e.target.value = "";
  });

  const bindHppParam = (id, setter, label) => {
    const el = document.getElementById(id); if (!el) return;
    el.addEventListener("input", () => { setter(el.value); updateHppLiveNumbers(false); });
    el.addEventListener("change", () => { setter(el.value); scheduleSaveConfigToFirebase(label, false, "exec"); renderHppPage(); renderElectricityCostPage(); renderMarketingCalcPage(); renderCostReportPage(); renderExecCostReportPage(); });
  };
  bindHppParam("hppHoursMonth", (v) => { state.hpp.hoursMonth = parseFloat(v) || 572; }, "Hours/Month");
  bindHppParam("hppPlnRate", (v) => { state.hpp.plnRate = parseFloat(v) || 1160; }, "PLN Rate");
  bindHppParam("hppFallbackKwhKg", (v) => { state.hpp.fallbackKwhKg = Math.max(0.05, parseFloat(v) || 0.45); }, "Fallback Empirical kWh/kg");
  bindHppParam("rateOs", (v) => { state.hpp.laborRates.os = parseFloat(v) || 94500; }, "OS Rate");
  bindHppParam("rateHl1", (v) => { state.hpp.laborRates.hl1 = parseFloat(v) || 109500; }, "HL1 Rate");
  bindHppParam("rateHl2", (v) => { state.hpp.laborRates.hl2 = parseFloat(v) || 131250; }, "HL2 Rate");
  bindHppParam("rateCustomDefault", (v) => { state.hpp.laborRates.custom = parseFloat(v) || 150000; }, "Custom Rate");
  document.getElementById("hppIncludePackaging")?.addEventListener("change", (e) => { state.hpp.includePackaging = e.target.checked; scheduleSaveConfigToFirebase("Packaging Toggle", false, "exec"); renderHppPage(); renderMarketingCalcPage(); renderCostReportPage(); renderExecCostReportPage(); });
  document.getElementById("newIndTier")?.addEventListener("change", (e) => {
    const salEl = document.getElementById("newIndSalary"); if (!salEl) return;
    if (["OS", "HL1", "HL2"].includes(e.target.value)) { salEl.value = getTierDailyRate(e.target.value) * WORK_DAYS_MONTH; salEl.disabled = true; } else salEl.disabled = false;
  });
  document.getElementById("btnAddIndirectRole")?.addEventListener("click", () => {
    const role = (document.getElementById("newIndRole").value || "").trim(); if (!role) return;
    state.hpp.indirectRoles.push({ id: `ind_${Date.now()}`, role, scope: document.getElementById("newIndScope")?.value || "FACTORY", tier: document.getElementById("newIndTier").value || "CUSTOM", customSalary: Math.max(0, parseFloat(document.getElementById("newIndSalary").value) || 0) });
    document.getElementById("newIndRole").value = ""; scheduleSaveConfigToFirebase(`Add Indirect ${role}`, false, "exec"); renderHppPage(); renderMarketingCalcPage(); renderCostReportPage(); renderExecCostReportPage();
  });

  // Formula Catalog Events (Zero C6)
  document.getElementById("dbCategoryFilter")?.addEventListener("change", renderDatabaseQc);
  document.getElementById("dbLayerFilter")?.addEventListener("change", renderDatabaseQc);
  document.getElementById("dbSearch")?.addEventListener("input", renderDatabaseQc);
  document.getElementById("btnDlTplCatalog")?.addEventListener("click", () => downloadJsonTemplate([{ Category: "HG", Name: "HG-Custom 17um", Layer: "3L", Thickness: 17, Speed: 150, C4_Pct: 85, mLLDPE_Pct: 10, Cling_Pct: 5, Filler_Pct: 0 }], "Formula_Catalog", "Template_Formula_Catalog_ZeroC6.xlsx"));
  document.getElementById("btnUploadCatalog")?.addEventListener("click", () => document.getElementById("uploadCatalogExcel")?.click());
  document.getElementById("uploadCatalogExcel")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    readExcelFileToJson(f, async (rows) => {
      const entries = rows.map((row) => {
        const nr = {}; Object.keys(row).forEach((k) => { nr[normalizeHeaderKey(k)] = row[k]; });
        const name = String(pickRowField(nr, ["name", "product", "productblendtype"], "")).trim(); if (!name) return null;
        const lk = String(pickRowField(nr, ["layer", "layerkey"], "3L")).toUpperCase().includes("5") ? "5L" : "3L", cat = String(pickRowField(nr, ["category", "jenis"], inferCategoryFromName(name))).toUpperCase();
        const c4 = (Number(pickRowField(nr, ["c4pct", "c4"], 85)) || 0) / 100;
        const ml = (Number(pickRowField(nr, ["mlldpepct", "mlldpe"], 10)) || 0) / 100;
        const cl = (Number(pickRowField(nr, ["clingpct", "cling"], 5)) || 0) / 100;
        const fl = (Number(pickRowField(nr, ["fillerpct", "filler"], 0)) || 0) / 100;
        const legacyC6 = (Number(pickRowField(nr, ["c6pct", "c6"], 0)) || 0) / 100;
        return {
          id: `${lk}|${name}`, name, category: cat, layerKey: lk, layerLabel: lk === "3L" ? "3 Layer (ABC)" : "5 Layer (CABAC)", source: "Excel Upload",
          shares: lk === "3L" ? [0.25, 0.50, 0.25] : [0.223, 0.554, 0.223],
          matrix: cloneMatrix({ c4: [c4, c4, c4], c6: [legacyC6, legacyC6, legacyC6], mlldpe: [ml, ml, ml], cling: [cl, 0, 0], filler: [0, fl, 0] }),
          thickness: Number(pickRowField(nr, ["thickness", "micron"], 17)) || 17, lineSpeed: Math.min(150, Number(pickRowField(nr, ["speed", "linespeed"], 150)) || 150), updatedAt: Date.now()
        };
      }).filter(Boolean);
      if (entries.length) await batchSaveCatalogToFirebase(entries);
    });
    e.target.value = "";
  });

  // Daily Report & Operator Form (SUBMIT -> OPEN REVIEW MODAL FIRST)
  document.getElementById("drSearch")?.addEventListener("input", renderDailyReport);
  document.getElementById("drShiftFilter")?.addEventListener("change", renderDailyReport);
  document.querySelectorAll("#drColumnTabs .pill-tab").forEach((tab) => tab.addEventListener("click", () => { document.querySelectorAll("#drColumnTabs .pill-tab").forEach((tb) => tb.classList.remove("active")); tab.classList.add("active"); state.drColumnGroup = tab.dataset.group; renderDailyReport(); }));
  document.getElementById("btnDlTplDr")?.addEventListener("click", () => downloadJsonTemplate([{ Date: getLocalTodayStr(), Line: "Line 1", Shift: 1, Start_Time: "07:00", End_Time: "15:00", Coordinator: "BUDI SANTOSO", Operators: "ANDI PRATAMA", Helpers: "RIKI SAPUTRA", SPK: "SPK-1229-01", Product: "HG-01. Standard Hand Wrap (17–20 µm)", Thickness: 12, Width_mm: 500, Length_m: 300, Gross_kg: 2.15, Core_kg: 0.5, Qty_Rolls: 600, Waste_kg: 15, Waste_Support_pcs: 2, Runtime_min: 480, Proc_LT: 0, CO_LT: 0, Maint_DT: 0, Other_DT: 0, kWh_Start: 2015, kWh_End: 2265, Problem: "Normal" }], "Daily_Report", "Template_Daily_Report.xlsx"));
  document.getElementById("btnUploadDr")?.addEventListener("click", () => document.getElementById("uploadDrExcel")?.click());
  document.getElementById("uploadDrExcel")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    readExcelFileToJson(f, async (rows) => {
      const list = rows.map((row) => {
        const nr = {}; Object.keys(row).forEach((k) => { nr[normalizeHeaderKey(k)] = row[k]; });
        const spk = String(pickRowField(nr, ["spk", "spkno", "joborder"], "")).trim(); if (!spk) return null;
        return { date: parseExcelDateValue(pickRowField(nr, ["date", "tanggal"], getLocalTodayStr())), line: String(pickRowField(nr, ["line", "mesin"], "Line 1")), shift: parseInt(pickRowField(nr, ["shift"], 1), 10) || 1, timeStart: String(pickRowField(nr, ["starttime", "jammulai"], "07:00")), timeEnd: String(pickRowField(nr, ["endtime", "jamselesai"], "15:00")), coord: String(pickRowField(nr, ["coordinator", "coord"], "-")), op: String(pickRowField(nr, ["operators", "op"], "-")), helper: String(pickRowField(nr, ["helpers", "helper"], "-")), spk, product: String(pickRowField(nr, ["product", "produk"], PRODUCT_CATALOG[0])), thickness: Number(pickRowField(nr, ["thickness", "micron"], 17)) || 17, width: Number(pickRowField(nr, ["widthmm", "width", "lebar"], 500)) || 500, length: Number(pickRowField(nr, ["lengthm", "length", "panjang"], 300)) || 300, gross: Number(pickRowField(nr, ["grosskg", "gross"], 2.5)) || 2.5, core: Number(pickRowField(nr, ["corekg", "core"], 0.5)) || 0.5, qty: parseInt(pickRowField(nr, ["qtyrolls", "qty"], 0), 10) || 0, waste: Number(pickRowField(nr, ["wastekg", "wasteresin", "waste"], 0)) || 0, wasteSupport: Number(pickRowField(nr, ["wastesupportpcs", "wastesupporting", "wastesupport"], 0)) || 0, runtime: parseInt(pickRowField(nr, ["runtimemin", "runtime"], 480), 10) || 0, procLt: parseInt(pickRowField(nr, ["proclt", "processlt"], 0), 10) || 0, coLt: parseInt(pickRowField(nr, ["colt", "changeorderlt"], 0), 10) || 0, maintDt: parseInt(pickRowField(nr, ["maintdt"], 0), 10) || 0, otherDt: parseInt(pickRowField(nr, ["otherdt", "dtlain"], 0), 10) || 0, kwhStart: pickRowField(nr, ["kwhstart", "kwhawal"], ""), kwhEnd: pickRowField(nr, ["kwhend", "kwhakhir"], ""), kwhReal: pickRowField(nr, ["kwhreal", "poweractual", "kwh"], ""), problem: String(pickRowField(nr, ["problem", "mainproblems"], "-")) };
      }).filter(Boolean);
      if (list.length) await batchSaveDailyReportsToFirebase(list);
    });
    e.target.value = "";
  });

  document.getElementById("btnAddMrOperator")?.addEventListener("click", () => addCrewInputRow("mrOperatorList", "wajib diisi!", ""));
  document.getElementById("btnAddMrHelper")?.addEventListener("click", () => addCrewInputRow("mrHelperList", "wajib diisi!", ""));
  document.getElementById("mrCoord")?.addEventListener("input", syncDirectOpsAutoCount);
  const modal = document.getElementById("reportModal");
  document.getElementById("mrDate")?.addEventListener("change", () => populateOperatorJobOrderDropdown());
  document.getElementById("mrLine")?.addEventListener("change", () => { populateOperatorJobOrderDropdown(); refreshOperatorPrevKwh(); });
  document.getElementById("mrShift")?.addEventListener("change", (e) => {
    const [defS, defE] = defaultShiftTimes(e.target.value);
    const sEl = document.getElementById("mrTimeStart"), eEl = document.getElementById("mrTimeEnd");
    if (sEl) sEl.value = defS; if (eEl) eEl.value = defE;
    populateOperatorJobOrderDropdown();
    validateOperatorTimeBalance();
  });
  ["mrTimeStart", "mrTimeEnd", "mrRuntime", "mrProcLt", "mrCoLt", "mrMaintDt", "mrOtherDt"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", validateOperatorTimeBalance);
    document.getElementById(id)?.addEventListener("change", validateOperatorTimeBalance);
  });
  document.getElementById("btnMrAutoFillRuntime")?.addEventListener("click", autoFillOperatorRuntime);
  document.getElementById("mrJobOrder")?.addEventListener("change", (e) => applyJobOrderSpecsToOperatorModal(e.target.value));
  document.getElementById("mrKwhEnd")?.addEventListener("input", syncOperatorKwhCalc);

  document.getElementById("btnOpenAddReport")?.addEventListener("click", () => openDailyReportModal(null));
  document.getElementById("closeReportModal")?.addEventListener("click", () => modal.classList.remove("open"));
  document.getElementById("cancelReportModal")?.addEventListener("click", () => modal.classList.remove("open"));

  // Form Submit -> Validasi -> Buka Review Modal (BELUM langsung simpan / kirim WA)
  document.getElementById("addReportForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const form = document.getElementById("addReportForm");
    if (form && !form.reportValidity()) return;

    const spkVal = (document.getElementById("mrSpk").value || "").trim();
    if (!spkVal) { showToast("warning", "Pilih SPK PPIC", "Silakan pilih SPK aktif terlebih dahulu."); return; }

    const operators = collectCrewListValues("mrOperatorList");
    const helpers = collectCrewListValues("mrHelperList");
    if (!operators.length) {
      showToast("warning", "Nama Operator Wajib Diisi", "Masukkan minimal 1 nama Operator pada bagian Kru Produksi.");
      document.querySelector("#mrOperatorList input")?.focus();
      return;
    }
    if (!helpers.length) {
      showToast("warning", "Nama Helper Wajib Diisi", "Masukkan minimal 1 nama Helper pada bagian Kru Produksi.");
      document.querySelector("#mrHelperList input")?.focus();
      return;
    }

    const tb = validateOperatorTimeBalance();
    if (!tb.valid) {
      showToast("error", "Jumlah Menit Jam Kerja Belum Klop", `Total Runtime (${tb.runtime}) + Lost Time & DT (${tb.lostTotal}) = ${tb.usedMin} mnt dari target ${tb.scheduledMin} mnt. Klik "Auto-Klop Runtime" atau sesuaikan menitnya.`, 7000);
      document.getElementById("mrTimeBalanceBar")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const kStartVal = parseFloat(document.getElementById("mrKwhStart")?.value) || 0;
    const kEndRawCheck = document.getElementById("mrKwhEnd")?.value ?? "";
    if (kEndRawCheck === "") {
      showToast("warning", "kWh Meter Akhir Wajib Diisi", "Masukkan angka kWh Meter Akhir mesin setelah selesai produksi.");
      document.getElementById("mrKwhEnd")?.focus();
      return;
    }
    const kEndVal = parseFloat(kEndRawCheck);
    if (!Number.isFinite(kEndVal) || kEndVal < kStartVal) {
      showToast("error", "Input kWh Meter Tidak Valid", `kWh Akhir (${fmtNum(kEndVal, 1)}) tidak boleh lebih kecil dari kWh laporan sebelumnya (${fmtNum(kStartVal, 1)}).`, 7000);
      document.getElementById("mrKwhEnd")?.focus();
      return;
    }

    syncOperatorKwhCalc();
    const editId = document.getElementById("mrEditId").value || null;
    const editIdxStr = document.getElementById("mrEditIdx").value;
    const isEdit = editIdxStr !== "";
    const kStartRaw = document.getElementById("mrKwhStart")?.value ?? "";
    const kEndRaw = document.getElementById("mrKwhEnd")?.value ?? "";
    const kRealRaw = document.getElementById("mrKwhReal")?.value ?? "";
    const otherDtVal = parseInt(document.getElementById("mrOtherDt")?.value, 10) || 0;

    const payloadReport = normalizeDailyReport({
      date: document.getElementById("mrDate").value, line: document.getElementById("mrLine").value, shift: parseInt(document.getElementById("mrShift").value, 10),
      timeStart: document.getElementById("mrTimeStart")?.value || "07:00", timeEnd: document.getElementById("mrTimeEnd")?.value || "15:00",
      coord: document.getElementById("mrCoord").value.trim() || "-", operators, helpers,
      spk: spkVal, dueDate: document.getElementById("mrDueDate")?.value || "",
      product: document.getElementById("mrProduct").value, thickness: parseFloat(document.getElementById("mrThickness").value) || 17,
      width: parseFloat(document.getElementById("mrWidth")?.value) || 500, length: parseFloat(document.getElementById("mrLength")?.value) || 300,
      gross: parseFloat(document.getElementById("mrGross").value) || 0, core: parseFloat(document.getElementById("mrCore").value) || 0,
      qty: parseInt(document.getElementById("mrQty").value, 10) || 0, waste: parseFloat(document.getElementById("mrWaste").value) || 0,
      wasteSupport: parseInt(document.getElementById("mrWasteSupport")?.value, 10) || 0,
      runtime: tb.runtime, procLt: tb.procLt, coLt: tb.coLt, maintDt: tb.maintDt,
      ordDt: otherDtVal, mpDt: 0, extDt: 0, otherDt: otherDtVal,
      kwhStart: kStartRaw !== "" ? parseFloat(kStartRaw) : null, kwhEnd: kEndRaw !== "" ? parseFloat(kEndRaw) : null, kwhReal: kRealRaw !== "" ? parseFloat(kRealRaw) : null,
      coeff: parseFloat(document.getElementById("mrCoeff")?.value) || 0.45, problem: (document.getElementById("mrProblem").value || "").trim() || "Normal operation"
    });

    openReportReviewModal({
      payload: payloadReport,
      isEdit,
      editId,
      editIdx: isEdit ? parseInt(editIdxStr, 10) : -1
    });
  });

  // PPIC Planning Events
  document.getElementById("btnPpicRecapActive")?.addEventListener("click", () => { state.ppicRecapMode = "ACTIVE"; renderPpicPlanningPage(); });
  document.getElementById("btnPpicRecapCanceled")?.addEventListener("click", () => { state.ppicRecapMode = "CANCELED"; renderPpicPlanningPage(); });
  document.getElementById("ppicRecapSearch")?.addEventListener("input", renderPpicPlanningPage);
  ["ppicRecapFilter", "ppicLineFilter", "ppicSchedRangeFilter", "ppicDateFrom", "ppicDateTo", "ppicPlanStatusFilter"].forEach((id) => document.getElementById(id)?.addEventListener("change", renderPpicPlanningPage));
  document.getElementById("btnPpicViewTable")?.addEventListener("click", () => { state.ppicSchedView = "table"; renderPpicPlanningPage(); });
  document.getElementById("btnPpicViewCal")?.addEventListener("click", () => { state.ppicSchedView = "calendar"; renderPpicPlanningPage(); });
  document.getElementById("btnPpicCalPrev")?.addEventListener("click", () => { state.ppicCalMonth -= 1; if (state.ppicCalMonth < 0) { state.ppicCalMonth = 11; state.ppicCalYear -= 1; } renderPpicPlanningPage(); });
  document.getElementById("btnPpicCalNext")?.addEventListener("click", () => { state.ppicCalMonth += 1; if (state.ppicCalMonth > 11) { state.ppicCalMonth = 0; state.ppicCalYear += 1; } renderPpicPlanningPage(); });
  document.getElementById("btnPpicCalToday")?.addEventListener("click", () => { const n = new Date(); state.ppicCalYear = n.getFullYear(); state.ppicCalMonth = n.getMonth(); renderPpicPlanningPage(); });

  document.getElementById("btnOpenAddJobOrder")?.addEventListener("click", () => openJobOrderModal(null));
  document.getElementById("closeJobOrderModal")?.addEventListener("click", closeJobOrderModal);
  document.getElementById("cancelJobOrderModal")?.addEventListener("click", closeJobOrderModal);
  document.getElementById("joProduct")?.addEventListener("change", (e) => {
    const m = parseMicronFromProduct(e.target.value);
    document.getElementById("joMicron").value = m; document.getElementById("joLength").value = m >= 20 ? 1500 : 300;
    document.getElementById("joGrossRoll").value = m >= 20 ? 16.2 : 2.5; document.getElementById("joCoreRoll").value = m >= 20 ? 1.2 : 0.5;
    updateJobOrderDurationPreview(true);
  });
  ["joLine", "joMicron", "joWidth", "joLength", "joQtyRolls", "joGrossRoll", "joCoreRoll"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", () => updateJobOrderDurationPreview(true));
    document.getElementById(id)?.addEventListener("change", () => updateJobOrderDurationPreview(true));
  });
  ["joPlannedShifts", "joScheduleDate", "joScheduleShift"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", () => updateJobOrderDurationPreview(false));
    document.getElementById(id)?.addEventListener("change", () => updateJobOrderDurationPreview(false));
  });

  document.getElementById("btnDlTxtPpicPlan")?.addEventListener("click", () => {
    const today = getLocalTodayStr();
    triggerDownloadTextFile(["SPK|Customer|Product|Line|Micron|Width_mm|Length_m|Target_Rolls|Schedule_Date|Schedule_Shift|Finish_Date|Finish_Shift|Due_Date|Notes", `SPK-1229-01|CVT - PT. Sun Paper Source|HG-01. Standard Hand Wrap (17–20 µm)|Line 1|12|500|300|1800|${today}|1|${today}|3|2027-01-11|Urgent`].join("\n"), "Template_PPIC_Planning.txt");
  });
  document.getElementById("btnUploadPpicPlanTxt")?.addEventListener("click", () => document.getElementById("uploadPpicPlanTxt")?.click());
  document.getElementById("uploadPpicPlanTxt")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    readTxtPpicPlanningFile(f, async (parsed) => { if (parsed.length) await batchSaveJobOrdersToFirebase(parsed, "TXT"); });
    e.target.value = "";
  });
  document.getElementById("btnDlTplPpicPlan")?.addEventListener("click", () => downloadJsonTemplate([{ SPK: "SPK-1229-01", Customer: "CVT - PT. Sun Paper Source", Product: "HG-01. Standard Hand Wrap (17–20 µm)", Line: "Line 1", Micron: 12, Width_mm: 500, Length_m: 300, Target_Rolls: 1800, Gross_kg: 2.15, Core_kg: 0.5, Schedule_Date: "2027-01-04", Schedule_Shift: 1, Finish_Date: "2027-01-05", Finish_Shift: 1, Due_Date: "2027-01-11", Priority: 1, Notes: "Sample" }], "Planning_Production", "Template_PPIC_Planning.xlsx"));
  document.getElementById("btnUploadPpicPlan")?.addEventListener("click", () => document.getElementById("uploadPpicPlanExcel")?.click());
  document.getElementById("uploadPpicPlanExcel")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    readExcelFileToJson(f, async (rows) => {
      const parsed = rows.map((row) => {
        const nr = {}; Object.keys(row).forEach((k) => { nr[normalizeHeaderKey(k)] = row[k]; });
        const spk = String(pickRowField(nr, ["spk", "spkno", "joborder"], "")).trim(); if (!spk) return null;
        const product = String(pickRowField(nr, ["product", "produk"], PRODUCT_CATALOG[0])).trim();
        const sDate = pickRowField(nr, ["scheduledate", "schedule"], "") ? parseExcelDateValue(pickRowField(nr, ["scheduledate", "schedule"], "")) : "";
        return { spk, customer: String(pickRowField(nr, ["customer", "pelanggan"], "-")).trim(), product, line: String(pickRowField(nr, ["line"], "Line 1")), micron: Number(pickRowField(nr, ["micron"], parseMicronFromProduct(product))) || 17, width: Number(pickRowField(nr, ["widthmm", "width"], 500)) || 500, length: Number(pickRowField(nr, ["lengthm", "length"], 300)) || 300, qtyRolls: Number(pickRowField(nr, ["targetrolls", "orderrolls", "qtyrolls", "qty"], 0)) || 0, grossRoll: Number(pickRowField(nr, ["grosskg", "gross"], 2.5)) || 2.5, coreRoll: Number(pickRowField(nr, ["corekg", "core"], 0.5)) || 0.5, scheduleDate: sDate, scheduleShift: parseInt(pickRowField(nr, ["scheduleshift", "shift"], 1), 10) || 1, finishDate: pickRowField(nr, ["finishdate"], "") ? parseExcelDateValue(pickRowField(nr, ["finishdate"], "")) : sDate, finishShift: parseInt(pickRowField(nr, ["finishshift"], 1), 10) || 1, dueDate: pickRowField(nr, ["duedate", "deadline"], "") ? parseExcelDateValue(pickRowField(nr, ["duedate", "deadline"], "")) : "", priorityOrder: parseInt(pickRowField(nr, ["priority", "prioritas"], 1), 10) || 1, isScheduled: !!sDate, notes: String(pickRowField(nr, ["notes"], "")).trim() };
      }).filter(Boolean);
      if (parsed.length) await batchSaveJobOrdersToFirebase(parsed, "Excel");
    });
    e.target.value = "";
  });
  document.getElementById("jobOrderForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const spk = document.getElementById("joSpk").value.trim(); if (!spk) return;
    const btn = document.getElementById("saveJobOrderBtn"); btn.disabled = true;
    const editId = document.getElementById("joEditId").value || spk;
    const existing = state.ppicJobOrders.find((j) => j.id === editId);
    const isFromMkt = !!(existing && existing.source === "MARKETING");
    const sDate = document.getElementById("joScheduleDate").value;
    const sShift = parseInt(document.getElementById("joScheduleShift").value, 10) || 1;
    const minShifts = Math.max(1, parseInt(document.getElementById("joMinShiftsHidden")?.value, 10) || 1);
    const plannedShifts = Math.max(1, parseInt(document.getElementById("joPlannedShifts")?.value, 10) || minShifts);
    const calcFin = computeFinishDateShift(sDate, sShift, plannedShifts);

    await saveJobOrderToFirebase({
      ...(existing || {}),
      id: editId, spk: isFromMkt ? existing.spk : spk,
      customer: isFromMkt ? existing.customer : document.getElementById("joCustomer").value.trim(),
      product: isFromMkt ? existing.product : document.getElementById("joProduct").value,
      line: document.getElementById("joLine").value,
      micron: isFromMkt ? existing.micron : (parseFloat(document.getElementById("joMicron").value) || 17),
      width: isFromMkt ? existing.width : (parseFloat(document.getElementById("joWidth").value) || 500),
      length: isFromMkt ? existing.length : (parseFloat(document.getElementById("joLength").value) || 300),
      qtyRolls: isFromMkt ? existing.qtyRolls : (parseInt(document.getElementById("joQtyRolls").value, 10) || 0),
      grossRoll: isFromMkt ? existing.grossRoll : (parseFloat(document.getElementById("joGrossRoll").value) || 2.5),
      coreRoll: isFromMkt ? existing.coreRoll : (parseFloat(document.getElementById("joCoreRoll").value) || 0.5),
      dueDate: isFromMkt ? (existing.dueDate || "") : (document.getElementById("joDueDate").value || ""),
      minShifts, plannedShifts, scheduleDate: sDate, scheduleShift: sShift,
      finishDate: document.getElementById("joFinishDate").value || calcFin.finishDate,
      finishShift: parseInt(document.getElementById("joFinishShift").value, 10) || calcFin.finishShift,
      priorityOrder: parseInt(document.getElementById("joPriorityOrder").value, 10) || 1,
      isScheduled: !!sDate, isCanceled: false, notes: document.getElementById("joNotes").value.trim()
    });
    btn.disabled = false; closeJobOrderModal();
  });

  // PPIC Stock Templates, Excel & .TXT Uploads
  document.querySelectorAll("[data-dl-tpl]").forEach((btn) => btn.addEventListener("click", () => {
    const tp = btn.dataset.dlTpl, sample = { rm: [{ Code: "RM-C4-01", Name: "LLDPE C4 (Butene)", Category: "Base Resin", Supplier: "PT Chandra Asri", Qty: 10000, Unit: "kg", Min_Stock: 3000, Price_Rp: 17500 }, { Code: "RM-ML-01", Name: "mLLDPE (Metallocene)", Category: "Elastic & Puncture", Supplier: "ExxonMobil", Qty: 5000, Unit: "kg", Min_Stock: 1500, Price_Rp: 21500 }], aux: [{ Code: "AUX-CL-01", Name: "Cling Masterbatch / PIB", Category: "Additive Film", Supplier: "PT Poly Additif", Qty: 500, Unit: "kg", Min_Stock: 150, Price_Rp: 24500 }], fg: [{ Code: "SPK-1229-01", Name: "HG-01. Standard Hand Wrap (17–20 µm)", Category: "12µm", Supplier: "Rack A1", Qty: 1760, Unit: "Rolls", Min_Stock: 100, Nett_kg: 2904 }], tech: [{ Code: "SP-BRG-01", Name: "Bearing 6205", Category: "Sparepart", Supplier: "Rack T1", Qty: 10, Unit: "pcs", Min_Stock: 4, Price_Rp: 75000 }] };
    downloadJsonTemplate(sample[tp] || sample.rm, `Stock_${tp.toUpperCase()}`, `Template_PPIC_${tp.toUpperCase()}.xlsx`);
  }));
  document.querySelectorAll("[data-dl-txt-tpl]").forEach((btn) => btn.addEventListener("click", () => downloadTxtTemplate(btn.dataset.dlTxtTpl)));
  document.querySelectorAll("[data-trigger-upload]").forEach((btn) => btn.addEventListener("click", () => document.getElementById(btn.dataset.triggerUpload)?.click()));
  document.querySelectorAll("[data-add-inv]").forEach((btn) => btn.addEventListener("click", () => openInvItemModal(btn.dataset.addInv, null)));

  [["uploadRmTxt", "rm"], ["uploadAuxTxt", "aux"], ["uploadFgTxt", "fg"], ["uploadTechTxt", "tech"]].forEach(([id, type]) => {
    document.getElementById(id)?.addEventListener("change", (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      readTxtInventoryFile(f, type, async (parsed) => { if (parsed.length) await batchSaveInvItemsToFirebase(parsed, type, "TXT"); });
      e.target.value = "";
    });
  });
  [["uploadRmExcel", "rm"], ["uploadAuxExcel", "aux"], ["uploadFgExcel", "fg"], ["uploadTechExcel", "tech"]].forEach(([id, type]) => {
    document.getElementById(id)?.addEventListener("change", (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      readExcelFileToJson(f, async (rows) => {
        const parsed = rows.map((row) => {
          const nr = {}; Object.keys(row).forEach((k) => { nr[normalizeHeaderKey(k)] = row[k]; });
          const code = String(pickRowField(nr, ["code", "itemcode", "partcode", "kode", "spk"], "")).trim(), name = String(pickRowField(nr, ["name", "itemname", "partname", "nama", "product"], code)).trim();
          return (code || name) ? { type, code: code || name.slice(0, 12).toUpperCase(), name: name || code, category: String(pickRowField(nr, ["category", "grade", "kategori"], "-")), supplier: String(pickRowField(nr, ["supplier", "location", "rack"], "-")), qty: Number(pickRowField(nr, ["qty", "stock", "stok"], 0)) || 0, unit: String(pickRowField(nr, ["unit", "satuan"], type === "rm" ? "kg" : type === "fg" ? "Rolls" : "pcs")), minStock: Number(pickRowField(nr, ["minstock", "min"], 0)) || 0, price: Number(pickRowField(nr, ["pricerp", "price", "harga", "nettkg"], 0)) || 0 } : null;
        }).filter((it) => it && !isLegacyC6Item(it));
        if (parsed.length) await batchSaveInvItemsToFirebase(parsed, type, "Excel");
      });
      e.target.value = "";
    });
  });

  document.getElementById("rmSearch")?.addEventListener("input", () => renderPpicInventoryPage("rm"));
  document.getElementById("auxSearch")?.addEventListener("input", () => renderPpicInventoryPage("aux"));
  document.getElementById("fgSearch")?.addEventListener("input", renderPpicFgPage);
  document.getElementById("techSearch")?.addEventListener("input", () => renderPpicInventoryPage("tech"));
  document.getElementById("closeInvItemModal")?.addEventListener("click", closeInvItemModal);
  document.getElementById("cancelInvItemModal")?.addEventListener("click", closeInvItemModal);
  document.getElementById("invItemForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const type = document.getElementById("invModalType").value || "rm", code = document.getElementById("invCode").value.trim(); if (!code) return;
    const btn = document.getElementById("saveInvItemBtn"); btn.disabled = true;
    await saveInvItemToFirebase({ id: document.getElementById("invEditId").value || `${type}__${code}`, type, code, name: document.getElementById("invName").value.trim(), category: document.getElementById("invCategory").value.trim() || "-", supplier: document.getElementById("invSupplier").value.trim() || "-", qty: parseFloat(document.getElementById("invQty").value) || 0, unit: document.getElementById("invUnit").value.trim() || "pcs", minStock: parseFloat(document.getElementById("invMinStock").value) || 0, price: parseFloat(document.getElementById("invPrice").value) || 0 });
    btn.disabled = false; closeInvItemModal();
  });

  // Maintenance Events
  document.getElementById("maintBbkSearch")?.addEventListener("input", renderMaintBbkPage);
  document.getElementById("maintBbkLineFilter")?.addEventListener("change", renderMaintBbkPage);
  document.getElementById("btnOpenAddBbk")?.addEventListener("click", () => openBbkModal(null));
  document.getElementById("closeBbkModal")?.addEventListener("click", closeBbkModal);
  document.getElementById("cancelBbkModal")?.addEventListener("click", closeBbkModal);
  document.getElementById("btnDlTplBbk")?.addEventListener("click", () => downloadJsonTemplate([{ Date: getLocalTodayStr(), BBK_No: "BBK-1231-01", Line: "Line 1", Part_Code: "SP-SCR-40", Part_Name: "Screen Mesh 40/80/40", Category: "Wearpart", Qty: 2, Unit: "pcs", Unit_Price_Rp: 85000, Notes: "Routine" }], "Maintenance_BBK", "Template_Maintenance_BBK.xlsx"));
  document.getElementById("btnUploadBbk")?.addEventListener("click", () => document.getElementById("uploadMaintBbkExcel")?.click());
  document.getElementById("uploadMaintBbkExcel")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    readExcelFileToJson(f, async (rows) => {
      const parsed = rows.map((row) => {
        const nr = {}; Object.keys(row).forEach((k) => { nr[normalizeHeaderKey(k)] = row[k]; });
        const bbkNo = String(pickRowField(nr, ["bbkno", "bbk", "no"], "")).trim(), name = String(pickRowField(nr, ["partname", "name", "nama"], "")).trim();
        return (bbkNo || name) ? { bbkNo: bbkNo || `BBK-${Date.now().toString().slice(-5)}`, date: parseExcelDateValue(pickRowField(nr, ["date", "tanggal"], getLocalTodayStr())), line: String(pickRowField(nr, ["line", "mesin"], "Line 1")), code: String(pickRowField(nr, ["partcode", "code"], "-")), name: name || bbkNo, category: String(pickRowField(nr, ["category", "kategori"], "Sparepart")), qty: Number(pickRowField(nr, ["qty"], 1)) || 1, unit: String(pickRowField(nr, ["unit"], "pcs")), price: Number(pickRowField(nr, ["unitpricerp", "price", "harga"], 0)) || 0, notes: String(pickRowField(nr, ["notes", "pic"], "")) } : null;
      }).filter(Boolean);
      if (parsed.length) await batchSaveMaintBbkToFirebase(parsed);
    });
    e.target.value = "";
  });
  document.getElementById("bbkPartPick")?.addEventListener("change", (e) => {
    const part = state.ppicInventory.find((it) => it.id === e.target.value); if (!part) return;
    document.getElementById("bbkCode").value = part.code; document.getElementById("bbkName").value = part.name; document.getElementById("bbkUnit").value = part.unit || "pcs"; document.getElementById("bbkPrice").value = part.price || 0;
  });
  document.getElementById("bbkForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const bbkNo = document.getElementById("bbkNo").value.trim(); if (!bbkNo) return;
    const btn = document.getElementById("saveBbkBtn"); btn.disabled = true;
    await saveMaintBbkToFirebase({ id: bbkNo, bbkNo, date: document.getElementById("bbkDate").value, line: document.getElementById("bbkLine").value, code: document.getElementById("bbkCode").value.trim(), name: document.getElementById("bbkName").value.trim(), category: document.getElementById("bbkCategory").value, qty: parseFloat(document.getElementById("bbkQty").value) || 0, unit: document.getElementById("bbkUnit").value.trim() || "pcs", price: parseFloat(document.getElementById("bbkPrice").value) || 0, notes: document.getElementById("bbkNotes").value.trim() }, document.getElementById("bbkEditId").value || null);
    btn.disabled = false; closeBbkModal();
  });

  document.getElementById("maintPmStatusFilter")?.addEventListener("change", renderMaintSchedulePage);
  document.getElementById("btnOpenAddPm")?.addEventListener("click", () => openPmModal(null));
  document.getElementById("closePmModal")?.addEventListener("click", closePmModal);
  document.getElementById("cancelPmModal")?.addEventListener("click", closePmModal);
  document.getElementById("btnDlTplPm")?.addEventListener("click", () => downloadJsonTemplate([{ Line: "Line 1", Task: "Die lip cleaning & heater check", Type: "Preventive", Frequency: "Weekly", Last_Done: getLocalTodayStr(), Next_Due: getLocalTodayStr(), PIC: "Electrical Team", Status: "SCHEDULED" }], "PM_Schedule", "Template_Maintenance_PM.xlsx"));
  document.getElementById("btnUploadPm")?.addEventListener("click", () => document.getElementById("uploadPmExcel")?.click());
  document.getElementById("uploadPmExcel")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    readExcelFileToJson(f, async (rows) => {
      const parsed = rows.map((row, idx) => {
        const nr = {}; Object.keys(row).forEach((k) => { nr[normalizeHeaderKey(k)] = row[k]; });
        const task = String(pickRowField(nr, ["task", "maintenancetask", "pekerjaan"], "")).trim();
        return task ? { id: `PM-${Date.now()}-${idx}`, line: String(pickRowField(nr, ["line", "equipment"], "Line 1")), task, type: String(pickRowField(nr, ["type"], "Preventive")), freq: String(pickRowField(nr, ["frequency", "freq"], "Monthly")), lastDate: parseExcelDateValue(pickRowField(nr, ["lastdone", "lastdate"], "")), nextDate: parseExcelDateValue(pickRowField(nr, ["nextdue", "nextdate"], getLocalTodayStr())), pic: String(pickRowField(nr, ["pic"], "Maintenance Team")), status: String(pickRowField(nr, ["status"], "SCHEDULED")).toUpperCase() } : null;
      }).filter(Boolean);
      if (parsed.length) await batchSaveMaintSchedulesToFirebase(parsed);
    });
    e.target.value = "";
  });
  document.getElementById("pmForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = document.getElementById("savePmBtn"); btn.disabled = true;
    await saveMaintScheduleToFirebase({ id: document.getElementById("pmEditId").value || `PM-${Date.now()}`, line: document.getElementById("pmLine").value, type: document.getElementById("pmType").value, task: document.getElementById("pmTask").value.trim(), freq: document.getElementById("pmFreq").value, pic: document.getElementById("pmPic").value.trim(), lastDate: document.getElementById("pmLastDate").value, nextDate: document.getElementById("pmNextDate").value, status: document.getElementById("pmStatus").value });
    btn.disabled = false; closePmModal();
  });

  // Flush pending 3-tier configs cleanly on tab close
  window.addEventListener("beforeunload", (e) => {
    if (savePublicTimer) { clearTimeout(savePublicTimer); savePublicTimer = null; savePublicConfigToFirebase(pendingPublicLabel, true); }
    if (saveExecTimer) { clearTimeout(saveExecTimer); saveExecTimer = null; saveExecConfigToFirebase(pendingExecLabel, true); }
    if (hasPendingPublicConfig || hasPendingExecConfig || activeConfigWrites > 0) { e.preventDefault(); e.returnValue = ""; }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  setupEvents();
  syncStaticInputsFromState();
  startLiveClock();
  refreshAllCalculatedViews();
  initFirebaseAuth();
});
