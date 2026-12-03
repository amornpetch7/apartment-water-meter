import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownToLine, ArrowRight, Bell, Building2, Camera, Check, CheckCircle2,
  ChevronDown, CircleAlert, ClipboardList, Droplets, FileSpreadsheet, Gauge,
  Home, ImagePlus, LogOut, Plus, Search, Settings, ShieldCheck, Users,
  X,
} from "lucide-react";
import { api, demoInitial } from "./api.js";

const thNumber = new Intl.NumberFormat("th-TH");
const formatNumber = (value) => thNumber.format(Number(value || 0));
const bangkokMonth = () => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}`;
};
let sessionRequest;
const getSession = () => {
  if (!sessionRequest) {
    sessionRequest = api("/auth/session").finally(() => { sessionRequest = null; });
  }
  return sessionRequest;
};
const formatMonth = (month) => {
  if (!month) return "—";
  const [year, part] = month.split("-");
  const date = new Date(Number(year), Number(part) - 1, 1);
  return new Intl.DateTimeFormat("th-TH", { month: "long", year: "numeric" }).format(date);
};
const formatDate = (value) => value
  ? new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value))
  : "—";
const statusNames = { pending: "รอตรวจสอบ", approved: "อนุมัติแล้ว", rejected: "ไม่อนุมัติ" };

function Status({ value }) {
  return <span className={`status ${value}`}>{statusNames[value] || value}</span>;
}

function Metric({ icon: Icon, label, value, note, color }) {
  return (
    <div className="card metric-card">
      <div className="metric-top"><span>{label}</span><span className={`metric-icon ${color}`}><Icon size={19} /></span></div>
      <div className="metric-value">{formatNumber(value)}</div>
      <div className="metric-note">{note}</div>
    </div>
  );
}

function PageHeading({ title, subtitle, action }) {
  return <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
    <div><h1 className="page-title">{title}</h1><p className="page-subtitle">{subtitle}</p></div>
    {action}
  </div>;
}

function Login({ onLogin, onDemo, sessionError, onRetrySession }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!username.trim() || !password) return setError("กรุณากรอกชื่อผู้ใช้และรหัสผ่าน");
    setLoading(true);
    try { await onLogin(username.trim(), password); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };
  return <main className="login-screen">
    <section className="login-visual">
      <div className="login-art">
        <div className="brand" style={{ padding: 0 }}><span className="brand-icon"><Droplets /></span><span>ระบบจัดการมิเตอร์น้ำอาคารพักอาศัย</span></div>
        <h1>จัดการมิเตอร์น้ำ<br />ง่ายขึ้นในทุกเดือน</h1>
        <p>ส่งเลขมิเตอร์ ตรวจสอบสถานะ และจัดการข้อมูลอาคารได้ในที่เดียว</p>
        <div className="card" style={{ marginTop: 36, padding: 20, display: "flex", gap: 15, alignItems: "center", maxWidth: 350 }}>
          <span className="metric-icon blue"><ShieldCheck size={21} /></span>
          <div><strong style={{ color: "#315879", fontSize: 13 }}>ข้อมูลปลอดภัยและเป็นส่วนตัว</strong><div className="subtle">ระบบสำหรับผู้พักอาศัยและนิติบุคคล</div></div>
        </div>
      </div>
    </section>
    <section className="login-form-area">
      <form className="login-card" onSubmit={submit}>
        <div className="brand" style={{ padding: 0 }}><span className="brand-icon"><Droplets /></span><span>ระบบจัดการมิเตอร์น้ำอาคารพักอาศัย</span></div>
        <h2>ยินดีต้อนรับ</h2><p>เข้าสู่ระบบจัดการมิเตอร์น้ำอาคารพักอาศัย</p>
        {sessionError && <div className="notice error">{sessionError} <button type="button" className="button secondary small" onClick={onRetrySession}>ตรวจสอบอีกครั้ง</button></div>}
        <div className="form-group"><label className="label" htmlFor="username">ชื่อผู้ใช้</label><input id="username" className="input" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="กรอกชื่อผู้ใช้" /></div>
        <div className="form-group"><label className="label" htmlFor="password">รหัสผ่าน</label><input id="password" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="กรอกรหัสผ่าน" /></div>
        {error && <div className="notice error">{error}</div>}
        <button className="button primary" style={{ width: "100%", marginTop: 8 }} disabled={loading}>{loading ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}<ArrowRight size={16} /></button>
        <div style={{ borderTop: "1px solid #edf1f5", marginTop: 24, paddingTop: 20 }}>
          <p style={{ margin: "0 0 12px", fontSize: 11, color: "#9aa7b6", textAlign: "center" }}>ทดลองใช้งานตัวอย่าง โดยไม่เชื่อมต่อฐานข้อมูล</p>
          <div className="form-row">
            <button type="button" className="button secondary" onClick={() => onDemo("resident")}>ตัวอย่างผู้พักอาศัย</button>
            <button type="button" className="button secondary" onClick={() => onDemo("admin")}>ตัวอย่างผู้ดูแล</button>
          </div>
        </div>
      </form>
    </section>
  </main>;
}

function App() {
  const [user, setUser] = useState(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const [demoMode, setDemoMode] = useState(false);
  const [page, setPage] = useState("dashboard");
  const [dashboard, setDashboard] = useState(demoInitial.dashboard);
  const [readings, setReadings] = useState(demoInitial.readings);
  const [residents, setResidents] = useState(demoInitial.residents);
  const [currentMeter, setCurrentMeter] = useState(demoInitial.currentMeter);
  const [history, setHistory] = useState(demoInitial.history);
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);
  const isAdmin = user?.role === "admin";

  const notify = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3200);
  };

  const login = async (username, password) => {
    const result = await api("/auth/login", { method: "POST", body: JSON.stringify({ username, password }) });
    setUser(result.user);
    setSessionError("");
    setDemoMode(false);
    setPage("dashboard");
  };

  const enterDemo = (role) => {
    setUser(role === "admin"
      ? { id: 1, name: "ผู้ดูแลระบบ", username: "admin", role: "admin" }
      : { id: 2, name: "กมลชนก วัฒนชัย", username: "room101", role: "resident", roomNumber: "101" });
    setSessionError("");
    setDemoMode(true);
    setDashboard(demoInitial.dashboard);
    setReadings(demoInitial.readings);
    setResidents(demoInitial.residents);
    setCurrentMeter(demoInitial.currentMeter);
    setHistory(demoInitial.history);
    setPage("dashboard");
  };

  useEffect(() => {
    let active = true;
    setSessionLoading(true);
    getSession().then(({ user: sessionUser }) => {
      if (!active) return;
      setUser(sessionUser);
      setSessionError("");
    }).catch((error) => {
      if (!active) return;
      if (error.status === 401) {
        setUser(null);
        setSessionError("");
      } else {
        setSessionError(error.message);
      }
    }).finally(() => {
      if (active) setSessionLoading(false);
    });
    return () => { active = false; };
  }, [sessionAttempt]);

  const loadData = async () => {
    if (!user || demoMode) return;
    setBusy(true);
    try {
      if (isAdmin) {
        const [stats, people] = await Promise.all([
          api("/admin/dashboard"), api("/admin/residents"),
        ]);
        setDashboard(stats);
        setResidents(people);
      } else {
        const [profile, current, previous] = await Promise.all([
          api("/resident/profile"), api("/resident/meter/current"), api("/resident/meter/history"),
        ]);
        setUser((existing) => ({ ...existing, ...profile }));
        setCurrentMeter(current);
        setHistory(previous);
        if (current.submission) {
          setCurrentMeter((value) => ({ ...value, submission: current.submission }));
        }
      }
    } catch (error) {
      if (error.status === 401) {
        setUser(null);
        setDemoMode(false);
      }
      notify(error.message);
    } finally { setBusy(false); }
  };

  useEffect(() => {
    loadData();
    // Load once when the session or role changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.role, demoMode]);

  const signOut = async () => {
    if (!demoMode) {
      try { await api("/auth/logout", { method: "POST" }); }
      catch (error) { notify(error.message); return; }
    }
    setUser(null);
    setDemoMode(false);
  };
  const retrySession = () => {
    setSessionError("");
    setSessionAttempt((attempt) => attempt + 1);
  };

  const menus = isAdmin
    ? [
      { id: "dashboard", label: "ภาพรวม", icon: Home },
      { id: "readings", label: "รายการมิเตอร์", icon: ClipboardList },
      { id: "residents", label: "ผู้พักอาศัย", icon: Users },
      { id: "reports", label: "รายงาน", icon: FileSpreadsheet },
      { id: "settings", label: "ตั้งค่ารอบบิล", icon: Settings },
    ]
    : [
      { id: "dashboard", label: "หน้าหลัก", icon: Home },
      { id: "submit", label: "ส่งเลขมิเตอร์", icon: Gauge },
      { id: "history", label: "ประวัติ", icon: ClipboardList },
    ];

  if (sessionLoading) return <main className="login-screen"><div className="notice info">กำลังตรวจสอบการเข้าสู่ระบบ...</div></main>;
  if (!user) return <Login onLogin={login} onDemo={enterDemo} sessionError={sessionError} onRetrySession={retrySession} />;

  const navigate = (next) => {
    setPage(next);
    if (next === "residents" && !demoMode) api("/admin/residents").then(setResidents).catch((e) => notify(e.message));
  };

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-icon"><Droplets size={21} /></span><span>ระบบจัดการมิเตอร์น้ำอาคารพักอาศัย</span></div>
      <div className="nav-label">เมนูหลัก</div>
      <nav className="nav-list">{menus.map(({ id, label, icon: Icon }) =>
        <button key={id} className={`nav-item ${page === id ? "active" : ""}`} onClick={() => navigate(id)}><Icon size={18} /><span>{label}</span></button>)}</nav>
      <div className="sidebar-bottom">
        <div className="avatar-row"><span className="user-avatar">{user.name?.slice(0, 1) || "ผ"}</span><div style={{ minWidth: 0 }}><strong>{user.name}</strong><div className="subtle">{isAdmin ? "ผู้ดูแลระบบ" : `ห้อง ${user.roomNumber || "101"}`}</div></div></div>
        <button className="nav-item" style={{ marginTop: 17 }} onClick={signOut}><LogOut size={17} />ออกจากระบบ</button>
      </div>
    </aside>
    <main className="main-area">
      <header className="topbar">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span className="brand-icon" style={{ width: 34, height: 34, borderRadius: 10 }}><Building2 size={17} /></span>
          <div><strong style={{ fontSize: 13, color: "#38516f" }}>อาคารพักอาศัย</strong><div className="subtle">{isAdmin ? "ระบบจัดการนิติบุคคล" : `ห้องพัก ${user.roomNumber || "101"}`}</div></div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          {demoMode && <span className="pill">โหมดตัวอย่าง</span>}
          <button title="การแจ้งเตือน" className="button secondary" style={{ padding: 9, borderRadius: 50 }} onClick={() => notify("ไม่มีการแจ้งเตือนใหม่")}><Bell size={17} /></button>
          <div className="avatar-row"><span className="user-avatar">{user.name?.slice(0, 1) || "ผ"}</span><span style={{ fontWeight: 600 }}>{user.name}</span><ChevronDown size={14} color="#99a6b5" /></div>
        </div>
      </header>
      {demoMode && <div style={{ background: "#fff8e9", color: "#ae7825", padding: "8px 18px", textAlign: "center", fontSize: 11 }}>ข้อมูลจำลองสำหรับทดลองใช้งาน — การเปลี่ยนแปลงจะไม่ถูกบันทึกลงฐานข้อมูล</div>}
      <div className="page-wrap">
        {busy && <div className="notice info">กำลังโหลดข้อมูล...</div>}
        {page === "dashboard" && (isAdmin
          ? <AdminDashboard dashboard={dashboard} recent={demoMode
            ? readings.filter((item) => item.readingMonth === dashboard.month).slice(0, 5)
            : dashboard.recentSubmissions || []} onNavigate={navigate} />
          : <ResidentDashboard user={user} meter={currentMeter} history={history} onNavigate={navigate} />)}
        {page === "submit" && <SubmitPage meter={currentMeter} demoMode={demoMode} onSubmitted={(item) => {
          if (demoMode) {
            setCurrentMeter((value) => ({ ...value, submission: item }));
            setHistory((items) => [item, ...items]);
          } else {
            setCurrentMeter((value) => ({ ...value, submission: item }));
            api("/resident/meter/history").then(setHistory).catch((error) => notify(error.message));
          }
          notify("ส่งเลขมิเตอร์เรียบร้อยแล้ว");
          setPage("history");
        }} notify={notify} />}
        {page === "history" && <HistoryPage history={history} meter={currentMeter} demoMode={demoMode} />}
        {page === "readings" && <ReadingsPage readings={readings} setReadings={setReadings} demoMode={demoMode} notify={notify} />}
        {page === "residents" && <ResidentsPage residents={residents} setResidents={setResidents} demoMode={demoMode} notify={notify} />}
        {page === "reports" && <ReportsPage demoMode={demoMode} readings={readings} notify={notify} />}
        {page === "settings" && <SettingsPage demoMode={demoMode} notify={notify} />}
      </div>
      <nav className="mobile-nav">{menus.map(({ id, label, icon: Icon }) =>
        <button key={id} className={`nav-item ${page === id ? "active" : ""}`} onClick={() => navigate(id)}><Icon size={18} /><span>{label}</span></button>)}</nav>
    </main>
    {toast && <div className="toast" role="status">{toast}</div>}
  </div>;
}

function AdminDashboard({ dashboard, recent, onNavigate }) {
  const submitted = Number(dashboard.submittedRooms || 0);
  const total = Number(dashboard.totalRooms || 0);
  const percent = total ? Math.min(100, Math.round(submitted / total * 100)) : 0;
  return <>
    <PageHeading title="ภาพรวมระบบ" subtitle={`สรุปการส่งเลขมิเตอร์ ประจำเดือน${formatMonth(dashboard.month)}`} action={<button className="button secondary" onClick={() => onNavigate("reports")}><FileSpreadsheet size={16} />ดูรายงาน</button>} />
    <div className="metric-grid">
      <Metric icon={Building2} label="จำนวนห้องทั้งหมด" value={dashboard.totalRooms} note="ห้องพักในอาคาร" color="blue" />
      <Metric icon={CheckCircle2} label="ส่งข้อมูลแล้ว" value={dashboard.submittedRooms} note={`${percent}% ของห้องทั้งหมด`} color="green" />
      <Metric icon={CircleAlert} label="ยังไม่ส่ง" value={dashboard.notSubmittedRooms} note="รอการส่งเลขมิเตอร์" color="orange" />
      <Metric icon={ClipboardList} label="รอตรวจสอบ" value={dashboard.pendingReviews} note="รายการที่ต้องดำเนินการ" color="red" />
    </div>
    <div className="section-grid">
      <section className="card">
        <div className="card-heading"><h2>สถานะการส่งประจำเดือน</h2><span className="pill">{formatMonth(dashboard.month)}</span></div>
        <div className="card-body">
          <div className="progress-meta"><span>ความคืบหน้าการส่งข้อมูล</span><strong style={{ color: "#2786d3" }}>{percent}%</strong></div>
          <div className="progress-track"><div className="progress-fill" style={{ width: `${percent}%` }} /></div>
          <div className="progress-meta"><span>ส่งแล้ว {formatNumber(submitted)} ห้อง</span><span>ทั้งหมด {formatNumber(total)} ห้อง</span></div>
          <div style={{ display: "flex", gap: 24, marginTop: 25, flexWrap: "wrap" }}>
            <div><div className="subtle">อนุมัติแล้ว</div><strong style={{ display: "block", marginTop: 5, color: "#26966c" }}>{formatNumber(dashboard.approvedSubmissions)} รายการ</strong></div>
            <div><div className="subtle">ไม่อนุมัติ</div><strong style={{ display: "block", marginTop: 5, color: "#d9665c" }}>{formatNumber(dashboard.rejectedSubmissions)} รายการ</strong></div>
          </div>
        </div>
      </section>
      <section className="card">
        <div className="card-heading"><h2>รายการล่าสุด</h2><button className="button secondary small" onClick={() => onNavigate("readings")}>ดูทั้งหมด<ArrowRight size={13} /></button></div>
        <div className="card-body" style={{ display: "grid", gap: 15 }}>
          {recent.slice(0, 4).map((item) => <div key={item.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <div className="avatar-row"><span className="user-avatar" style={{ width: 32, height: 32 }}>{item.roomNumber}</span><div><strong style={{ fontSize: 12 }}>{item.residentName}</strong><div className="subtle">ห้อง {item.roomNumber} · {formatDate(item.submittedAt)}</div></div></div><Status value={item.status} />
          </div>)}
          {!recent.length && <div className="empty">ยังไม่มีรายการในเดือนนี้</div>}
        </div>
      </section>
    </div>
  </>;
}

function ResidentDashboard({ user, meter, history, onNavigate }) {
  const submission = meter.submission;
  const latest = history[0];
  return <>
    <PageHeading title={`สวัสดีคุณ${user.name || "ผู้พักอาศัย"}`} subtitle={`ห้อง ${meter.roomNumber || user.roomNumber || "—"} · ตรวจสอบข้อมูลมิเตอร์ประจำเดือนของคุณ`} />
    <div className="metric-grid">
      <Metric icon={Gauge} label="เลขมิเตอร์ครั้งก่อน" value={meter.previousValue} note="หน่วย" color="blue" />
      <Metric icon={Droplets} label="ปริมาณการใช้น้ำล่าสุด" value={latest?.usage ?? 0} note="หน่วย จากรอบที่ผ่านมา" color="green" />
      <Metric icon={ClipboardList} label="สถานะรอบปัจจุบัน" value={submission ? statusNames[submission.status] : "ยังไม่ส่ง"} note={formatMonth(meter.readingMonth)} color={submission ? "orange" : "red"} />
      <Metric icon={CircleAlert} label="กำหนดส่งภายใน" value={meter.deadline ? formatDate(meter.deadline) : "—"} note={meter.isOpen ? "เปิดรับเลขมิเตอร์" : "ปิดรับข้อมูล"} color="orange" />
    </div>
    <div className="section-grid">
      <section className="card">
        <div className="card-heading"><h2>รอบส่งเลขมิเตอร์ปัจจุบัน</h2><span className="pill">{formatMonth(meter.readingMonth)}</span></div>
        <div className="card-body">
          <div className={`notice ${submission?.status === "rejected" ? "error" : "info"}`}>
            {submission ? <><strong>สถานะ: {statusNames[submission.status]}</strong>{submission.rejectionReason && <div style={{ marginTop: 5 }}>เหตุผล: {submission.rejectionReason}</div>}</>
              : <>กรุณาส่งเลขมิเตอร์ก่อนวันที่ {formatDate(meter.deadline)} เพื่อให้การคำนวณค่าน้ำเป็นไปอย่างถูกต้อง</>}
          </div>
          <button className="button primary" onClick={() => onNavigate("submit")} disabled={!meter.isOpen || (submission && submission.status !== "rejected")}>
            <Gauge size={16} />{submission?.status === "rejected" ? "ส่งข้อมูลใหม่" : submission ? "ดูข้อมูลที่ส่งแล้ว" : "ส่งเลขมิเตอร์"}
          </button>
        </div>
      </section>
      <section className="card">
        <div className="card-heading"><h2>ประวัติการส่งล่าสุด</h2><button className="button secondary small" onClick={() => onNavigate("history")}>ดูทั้งหมด</button></div>
        <div className="card-body" style={{ display: "grid", gap: 14 }}>
          {history.slice(0, 3).map((item) => <div key={item.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div><strong style={{ fontSize: 12 }}>{formatMonth(item.readingMonth)}</strong><div className="subtle">ใช้น้ำ {formatNumber(item.usage)} หน่วย</div></div><Status value={item.status} />
          </div>)}
          {!history.length && <div className="empty">ยังไม่มีประวัติการส่งข้อมูล</div>}
        </div>
      </section>
    </div>
  </>;
}

function SubmitPage({ meter, demoMode, onSubmitted, notify }) {
  const [value, setValue] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const usage = Number(value) - Number(meter.previousValue || 0);
  const previous = meter.submission;
  const canEdit = meter.isOpen && (!previous || previous.status === "rejected");
  const onFile = (selected) => {
    if (!selected) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(selected.type) || selected.size > 5 * 1024 * 1024) {
      notify("กรุณาเลือกภาพ JPG, PNG หรือ WEBP ขนาดไม่เกิน 5 MB");
      return;
    }
    setFile(selected);
    setConfirmed(false);
    setPreview(URL.createObjectURL(selected));
  };
  const submit = async (event) => {
    event.preventDefault();
    if (!canEdit) return notify("ขณะนี้ไม่สามารถส่งเลขมิเตอร์ได้");
    if (!value || !Number.isFinite(Number(value)) || Number(value) < Number(meter.previousValue || 0)) {
      return notify("เลขมิเตอร์ปัจจุบันต้องไม่น้อยกว่าเลขครั้งก่อน");
    }
    if (!file) return notify("กรุณาแนบภาพมิเตอร์");
    if (!confirmed) return setConfirmed(true);
    setLoading(true);
    try {
      if (demoMode) {
        onSubmitted({
          id: Date.now(), readingMonth: meter.readingMonth, previousValue: Number(meter.previousValue),
          currentValue: Number(value), usage, status: "pending", submittedAt: new Date().toISOString(),
        });
      } else {
        const formData = new FormData();
        formData.append("currentValue", value);
        if (file) formData.append("photo", file);
        const result = await api("/resident/meter/submit", { method: "POST", body: formData });
        onSubmitted({ ...result, submittedAt: new Date().toISOString() });
      }
      setConfirmed(false);
    } catch (error) { notify(error.message); setConfirmed(false); }
    finally { setLoading(false); }
  };
  return <>
    <PageHeading title="ส่งเลขมิเตอร์น้ำ" subtitle={`กรอกรายละเอียดและแนบภาพมิเตอร์ · ${formatMonth(meter.readingMonth)}`} />
    {previous && previous.status !== "rejected" && <div className="notice info">คุณส่งข้อมูลรอบนี้แล้ว · สถานะ <Status value={previous.status} /></div>}
    {!meter.isOpen && <div className="notice error">ขณะนี้ปิดรับการส่งเลขมิเตอร์</div>}
    <form className="card" style={{ maxWidth: 760, marginTop: 22, padding: 24 }} onSubmit={submit}>
      <div className="form-row">
        <div className="form-group"><label className="label">ห้องพัก</label><input className="input" value={meter.roomNumber || "101"} readOnly /></div>
        <div className="form-group"><label className="label">รอบบิล</label><input className="input" value={formatMonth(meter.readingMonth)} readOnly /></div>
      </div>
      <div className="form-row">
        <div className="form-group"><label className="label">เลขมิเตอร์ครั้งก่อน (หน่วย)</label><input className="input" value={formatNumber(meter.previousValue)} readOnly /></div>
        <div className="form-group"><label className="label" htmlFor="current-value">เลขมิเตอร์ปัจจุบัน (หน่วย)</label><input id="current-value" className="input" type="number" min={meter.previousValue || 0} step="0.01" value={value} onChange={(e) => { setValue(e.target.value); setConfirmed(false); }} placeholder="เช่น 1268" disabled={!canEdit} required /></div>
      </div>
      <div className="notice info" style={{ display: "flex", justifyContent: "space-between" }}><span>ปริมาณการใช้น้ำ</span><strong>{value && usage >= 0 ? `${formatNumber(usage)} หน่วย` : "— หน่วย"}</strong></div>
      <div className="form-group">
        <label className="label">ภาพถ่ายเลขมิเตอร์ <span style={{ color: "#d8665d" }}>*</span></label>
        <label htmlFor="meter-photo" style={{ display: "block", border: "1px dashed #b9d1e5", background: "#f8fbff", borderRadius: 12, padding: 18, textAlign: "center", cursor: canEdit ? "pointer" : "not-allowed" }}>
          {preview ? <img src={preview} alt="ตัวอย่างภาพมิเตอร์" style={{ maxHeight: 230, maxWidth: "100%", borderRadius: 8 }} /> : <><ImagePlus size={27} color="#6da7d6" /><div style={{ marginTop: 8, color: "#5b7792", fontSize: 12 }}>ถ่ายภาพหรือเลือกภาพจากอุปกรณ์</div><div className="subtle">JPG, PNG, WEBP · ไม่เกิน 5 MB</div></>}
          <input id="meter-photo" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" style={{ display: "none" }} onChange={(e) => onFile(e.target.files?.[0])} disabled={!canEdit} />
        </label>
      </div>
      {previous?.status === "rejected" && <div className="notice error">เหตุผลที่ไม่อนุมัติ: {previous.rejectionReason || "โปรดตรวจสอบข้อมูลและส่งใหม่"}</div>}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 22, gap: 12, flexWrap: "wrap" }}>
        <span className="subtle">กำหนดส่ง {formatDate(meter.deadline)}</span>
        <button className="button primary" type="submit" disabled={!canEdit || loading}>{confirmed ? <><Check size={16} />ยืนยันการส่ง</> : <><Camera size={16} />ตรวจสอบและส่งข้อมูล</>}</button>
      </div>
      {confirmed && <div className="notice info" style={{ marginBottom: 0 }}>ยืนยันการส่งเลขมิเตอร์ {formatNumber(value)} หน่วย ใช่หรือไม่? กดปุ่มอีกครั้งเพื่อส่ง</div>}
    </form>
  </>;
}

function HistoryPage({ history, meter, demoMode }) {
  const records = useMemo(() => meter.submission ? [meter.submission, ...history.filter((item) => item.readingMonth !== meter.readingMonth)] : history, [history, meter]);
  return <>
    <PageHeading title="ประวัติการส่งมิเตอร์" subtitle={`ห้อง ${meter.roomNumber || "101"} · ตรวจสอบรายการย้อนหลัง`} />
    <div className="card" style={{ marginTop: 22 }}>
      <div className="table-wrap"><table><thead><tr><th>รอบบิล</th><th>เลขครั้งก่อน</th><th>เลขปัจจุบัน</th><th>ปริมาณใช้น้ำ</th><th>วันที่ส่ง</th><th>สถานะ</th><th>หมายเหตุ</th></tr></thead>
        <tbody>{records.map((item, index) => <tr key={item.id || index}><td>{formatMonth(item.readingMonth)}</td><td>{formatNumber(item.previousValue)}</td><td>{formatNumber(item.currentValue)}</td><td>{formatNumber(item.usage)} หน่วย</td><td>{formatDate(item.submittedAt)}</td><td><Status value={item.status} /></td><td>{item.rejectionReason || "—"}{!demoMode && item.photoUrl && <a href={item.photoUrl} target="_blank" rel="noreferrer" style={{ marginLeft: 8, color: "#2488d9" }}>ดูภาพ</a>}</td></tr>)}
          {!records.length && <tr><td colSpan="7"><div className="empty">ยังไม่มีประวัติการส่งเลขมิเตอร์</div></td></tr>}</tbody>
      </table></div>
    </div>
  </>;
}

function ReadingsPage({ readings, setReadings, demoMode, notify }) {
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [month, setMonth] = useState("");
  const [selected, setSelected] = useState(null);
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const pageSize = 50;

  useEffect(() => {
    if (demoMode) return;
    let active = true;
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (month) params.set("month", month);
    if (status) params.set("status", status);
    if (search.trim()) params.set("search", search.trim());
    setLoading(true);
    api(`/admin/readings?${params}`).then((result) => {
      if (active) {
        setItems(result.items);
        setTotal(result.total);
      }
    }).catch((error) => {
      if (active) notify(error.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [demoMode, month, page, search, status]);

  const filtered = demoMode ? readings.filter((item) =>
    (!month || item.readingMonth === month) &&
    (!status || item.status === status) &&
    `${item.roomNumber} ${item.residentName}`.toLowerCase().includes(search.toLowerCase())) : items;
  const resultCount = demoMode ? filtered.length : total;
  const pageCount = Math.max(1, Math.ceil(resultCount / pageSize));
  const decide = async (item, action, reason = "") => {
    try {
      if (!demoMode) await api(`/admin/readings/${item.id}/${action}`, {
        method: "PATCH", body: JSON.stringify(action === "reject" ? { reason } : {}),
      });
      const state = action === "approve" ? "approved" : "rejected";
      const update = (records) => records.map((record) => record.id === item.id
        ? { ...record, status: state, rejectionReason: reason }
        : record);
      if (demoMode) setReadings(update);
      else setItems(update);
      setSelected(null);
      notify(action === "approve" ? "อนุมัติรายการแล้ว" : "บันทึกการไม่อนุมัติแล้ว");
    } catch (error) { notify(error.message); }
  };
  return <>
    <PageHeading title="รายการมิเตอร์" subtitle="ตรวจสอบ อนุมัติ หรือแจ้งแก้ไขข้อมูลที่ผู้พักอาศัยส่งมา" />
    <div className="toolbar">
      <div style={{ position: "relative", flex: "1 1 200px", maxWidth: 290 }}><Search size={16} style={{ position: "absolute", left: 12, top: 12, color: "#9aabba" }} /><input className="input" style={{ paddingLeft: 36 }} placeholder="ค้นหาห้องหรือชื่อผู้พักอาศัย" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} /></div>
      <input className="input" style={{ width: "auto" }} type="month" value={month} onChange={(e) => { setMonth(e.target.value); setPage(1); }} />
      <select className="select" style={{ width: "auto", minWidth: 150 }} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">ทุกสถานะ</option><option value="pending">รอตรวจสอบ</option><option value="approved">อนุมัติแล้ว</option><option value="rejected">ไม่อนุมัติ</option></select>
      <span className="pill">{loading ? "กำลังโหลด..." : `${resultCount} รายการ`}</span>
    </div>
    <div className="card"><div className="table-wrap"><table><thead><tr><th>ห้อง</th><th>ผู้พักอาศัย</th><th>รอบบิล</th><th>เลขครั้งก่อน</th><th>เลขปัจจุบัน</th><th>ใช้ (หน่วย)</th><th>วันที่ส่ง</th><th>สถานะ</th><th>ดำเนินการ</th></tr></thead>
      <tbody>{filtered.map((item) => <tr key={item.id}><td><strong>{item.roomNumber}</strong></td><td>{item.residentName}</td><td>{formatMonth(item.readingMonth)}</td><td>{formatNumber(item.previousValue)}</td><td>{formatNumber(item.currentValue)}</td><td>{formatNumber(item.usage)}</td><td>{formatDate(item.submittedAt)}</td><td><Status value={item.status} /></td><td><button className="button secondary small" onClick={() => setSelected(item)}>รายละเอียด</button></td></tr>)}
        {!filtered.length && <tr><td colSpan="9"><div className="empty">{loading ? "กำลังโหลดรายการ..." : "ไม่พบรายการที่ตรงกับการค้นหา"}</div></td></tr>}</tbody></table></div>
      {!demoMode && <div className="card-body actions" style={{ justifyContent: "space-between" }}><span className="subtle">หน้า {page} จาก {pageCount}</span><div className="actions"><button className="button secondary small" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>ก่อนหน้า</button><button className="button secondary small" disabled={page >= pageCount || loading} onClick={() => setPage((value) => value + 1)}>ถัดไป</button></div></div>}
    </div>
    {selected && <ReadingModal item={selected} onClose={() => setSelected(null)} onDecide={decide} demoMode={demoMode} />}
  </>;
}

function ReadingModal({ item, onClose, onDecide, demoMode }) {
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  return <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
    <section className="modal"><div className="modal-title"><h2>รายละเอียดเลขมิเตอร์ · ห้อง {item.roomNumber}</h2><button className="button secondary small" onClick={onClose}><X size={15} /></button></div>
      <div className="form-row"><div className="form-group"><label className="label">ผู้พักอาศัย</label><div>{item.residentName}</div></div><div className="form-group"><label className="label">รอบบิล</label><div>{formatMonth(item.readingMonth)}</div></div></div>
      <div className="form-row"><div className="form-group"><label className="label">เลขครั้งก่อน</label><div>{formatNumber(item.previousValue)}</div></div><div className="form-group"><label className="label">เลขปัจจุบัน</label><div>{formatNumber(item.currentValue)} ({formatNumber(item.usage)} หน่วย)</div></div></div>
      <div className="form-group"><label className="label">สถานะ</label><Status value={item.status} /></div>
      {!demoMode && item.photoUrl && <a href={item.photoUrl} target="_blank" rel="noreferrer" className="button secondary" style={{ marginBottom: 15 }}><ImagePlus size={15} />เปิดภาพมิเตอร์</a>}
      {item.rejectionReason && <div className="notice error">เหตุผล: {item.rejectionReason}</div>}
      {item.status === "pending" && <div style={{ marginTop: 14 }}>
        {rejecting && <div className="form-group"><label className="label">เหตุผลที่ไม่อนุมัติ</label><textarea className="textarea" rows="3" maxLength="500" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="แจ้งเหตุผลให้ผู้พักอาศัยทราบ" /></div>}
        <div className="actions" style={{ justifyContent: "flex-end" }}>
          {!rejecting ? <button className="button danger" onClick={() => setRejecting(true)}>ไม่อนุมัติ</button> : <button className="button danger" disabled={!reason.trim()} onClick={() => onDecide(item, "reject", reason.trim())}>ยืนยันไม่อนุมัติ</button>}
          <button className="button primary" onClick={() => onDecide(item, "approve")}><Check size={15} />อนุมัติ</button>
        </div>
      </div>}
    </section>
  </div>;
}

function ResidentsPage({ residents, setResidents, demoMode, notify }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ username: "", password: "", name: "", phone: "", roomNumber: "" });
  const filtered = residents.filter((person) => `${person.name} ${person.roomNumber} ${person.username}`.toLowerCase().includes(query.toLowerCase()));
  const create = async (event) => {
    event.preventDefault();
    try {
      if (!demoMode) await api("/admin/residents", { method: "POST", body: JSON.stringify(form) });
      setResidents((items) => [{ ...form, id: Date.now(), isActive: true }, ...items]);
      setOpen(false);
      setForm({ username: "", password: "", name: "", phone: "", roomNumber: "" });
      notify("เพิ่มบัญชีผู้พักอาศัยแล้ว");
    } catch (error) { notify(error.message); }
  };
  const toggle = async (person) => {
    try {
      if (!demoMode) await api(`/admin/residents/${person.id}`, { method: "PATCH", body: JSON.stringify({ isActive: !person.isActive }) });
      setResidents((items) => items.map((entry) => entry.id === person.id ? { ...entry, isActive: !entry.isActive } : entry));
      notify("ปรับสถานะบัญชีแล้ว");
    } catch (error) { notify(error.message); }
  };
  const saveEdit = async (event) => {
    event.preventDefault();
    try {
      if (!demoMode) await api(`/admin/residents/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: editing.name, phone: editing.phone, roomNumber: editing.roomNumber }),
      });
      setResidents((items) => items.map((entry) => entry.id === editing.id ? editing : entry));
      setEditing(null);
      notify("บันทึกข้อมูลผู้พักอาศัยแล้ว");
    } catch (error) { notify(error.message); }
  };
  return <>
    <PageHeading title="ผู้พักอาศัยและห้องพัก" subtitle="จัดการบัญชีผู้ใช้งาน ข้อมูลติดต่อ และสถานะการใช้งาน" action={<button className="button primary" onClick={() => setOpen(true)}><Plus size={16} />เพิ่มผู้พักอาศัย</button>} />
    <div className="toolbar"><div style={{ position: "relative", maxWidth: 300, flex: 1 }}><Search size={16} style={{ position: "absolute", left: 12, top: 12, color: "#9aabba" }} /><input className="input" style={{ paddingLeft: 36 }} placeholder="ค้นหาชื่อหรือเลขห้อง" value={query} onChange={(e) => setQuery(e.target.value)} /></div><span className="pill">{residents.length} บัญชี</span></div>
    <div className="card"><div className="table-wrap"><table><thead><tr><th>เลขห้อง</th><th>ชื่อผู้พักอาศัย</th><th>ชื่อผู้ใช้</th><th>เบอร์โทรศัพท์</th><th>สถานะบัญชี</th><th>จัดการ</th></tr></thead><tbody>
      {filtered.map((person) => <tr key={person.id}><td><strong>{person.roomNumber || "—"}</strong></td><td>{person.name}</td><td>{person.username}</td><td>{person.phone || "—"}</td><td><span className={`status ${person.isActive ? "approved" : "rejected"}`}>{person.isActive ? "ใช้งาน" : "ปิดใช้งาน"}</span></td><td><div className="actions"><button className="button secondary small" onClick={() => setEditing({ ...person })}>แก้ไข</button><button className={`button small ${person.isActive ? "secondary" : "primary"}`} onClick={() => toggle(person)}>{person.isActive ? "ปิดบัญชี" : "เปิดบัญชี"}</button></div></td></tr>)}
      {!filtered.length && <tr><td colSpan="6"><div className="empty">ไม่พบผู้พักอาศัย</div></td></tr>}
    </tbody></table></div></div>
    {open && <div className="modal-backdrop"><form className="modal" onSubmit={create}><div className="modal-title"><h2>เพิ่มบัญชีผู้พักอาศัย</h2><button type="button" className="button secondary small" onClick={() => setOpen(false)}><X size={15} /></button></div>
      <div className="form-row"><div className="form-group"><label className="label">ชื่อ-นามสกุล</label><input className="input" required maxLength="150" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div><div className="form-group"><label className="label">เลขห้อง</label><input className="input" required maxLength="20" value={form.roomNumber} onChange={(e) => setForm({ ...form, roomNumber: e.target.value })} /></div></div>
      <div className="form-row"><div className="form-group"><label className="label">ชื่อผู้ใช้</label><input className="input" required maxLength="100" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></div><div className="form-group"><label className="label">เบอร์โทรศัพท์</label><input className="input" maxLength="30" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div></div>
      <div className="form-group"><label className="label">รหัสผ่าน (อย่างน้อย 8 ตัวอักษร)</label><input className="input" type="password" required minLength="8" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
      <div className="actions" style={{ justifyContent: "flex-end" }}><button type="button" className="button secondary" onClick={() => setOpen(false)}>ยกเลิก</button><button className="button primary">สร้างบัญชี</button></div>
    </form></div>}
    {editing && <div className="modal-backdrop"><form className="modal" onSubmit={saveEdit}><div className="modal-title"><h2>แก้ไขข้อมูลผู้พักอาศัย</h2><button type="button" className="button secondary small" onClick={() => setEditing(null)}><X size={15} /></button></div>
      <div className="form-group"><label className="label">ชื่อ-นามสกุล</label><input className="input" required maxLength="150" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>
      <div className="form-row"><div className="form-group"><label className="label">เลขห้อง</label><input className="input" required maxLength="20" value={editing.roomNumber || ""} onChange={(e) => setEditing({ ...editing, roomNumber: e.target.value })} /></div><div className="form-group"><label className="label">เบอร์โทรศัพท์</label><input className="input" maxLength="30" value={editing.phone || ""} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} /></div></div>
      <div className="actions" style={{ justifyContent: "flex-end" }}><button type="button" className="button secondary" onClick={() => setEditing(null)}>ยกเลิก</button><button className="button primary">บันทึก</button></div>
    </form></div>}
  </>;
}

function ReportsPage({ demoMode, readings, notify }) {
  const [month, setMonth] = useState(bangkokMonth());
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({ total: 0, totalUsage: 0, approved: 0, pending: 0 });
  const pageSize = 50;
  const pageCount = Math.max(1, Math.ceil(summary.total / pageSize));

  useEffect(() => {
    if (demoMode) {
      const matches = readings.filter((item) => item.readingMonth === month);
      setRows(matches.slice((page - 1) * pageSize, page * pageSize));
      setSummary({
        total: matches.length,
        totalUsage: matches.reduce((sum, item) => sum + Number(item.usage || 0), 0),
        approved: matches.filter((item) => item.status === "approved").length,
        pending: matches.filter((item) => item.status === "pending").length,
      });
      return;
    }
    let active = true;
    const params = new URLSearchParams({ month, page: String(page), pageSize: String(pageSize) });
    setLoading(true);
    Promise.all([
      api(`/admin/readings?${params}`),
      api(`/admin/reports/summary?month=${encodeURIComponent(month)}`),
    ]).then(([result, totals]) => {
      if (active) {
        setRows(result.items);
        setSummary(totals);
      }
    }).catch((error) => {
      if (active) notify(error.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [demoMode, month, page, readings]);

  const download = async () => {
    if (demoMode) return notify("โหมดตัวอย่างไม่สามารถส่งออกรายงานจากฐานข้อมูลได้");
    setExporting(true);
    try {
      const blob = await api(`/admin/reports/export?month=${encodeURIComponent(month)}`);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = `meter-report-${month}.xlsx`; link.click();
      URL.revokeObjectURL(url);
    } catch (error) { notify(error.message); }
    finally { setExporting(false); }
  };
  return <>
    <PageHeading title="รายงานการใช้น้ำ" subtitle="สรุปปริมาณการใช้น้ำรายเดือนและส่งออกข้อมูล" />
    <div className="toolbar"><label className="label" style={{ margin: 0 }}>เลือกรอบบิล</label><input className="input" style={{ width: 180 }} type="month" value={month} onChange={(e) => { setMonth(e.target.value); setPage(1); }} /><button className="button primary" onClick={download} disabled={exporting}><ArrowDownToLine size={16} />{exporting ? "กำลังเตรียม..." : "ส่งออก Excel"}</button>{loading && <span className="subtle">กำลังโหลดข้อมูล...</span>}</div>
    <div className="metric-grid" style={{ marginTop: 8 }}>
      <Metric icon={Droplets} label="ปริมาณใช้น้ำรวม" value={summary.totalUsage} note="หน่วยในรายการที่ส่งแล้ว" color="blue" />
      <Metric icon={ClipboardList} label="จำนวนรายการ" value={summary.total} note="รายการในรอบบิลที่เลือก" color="green" />
      <Metric icon={CheckCircle2} label="อนุมัติแล้ว" value={summary.approved} note="รายการ" color="green" />
      <Metric icon={CircleAlert} label="รอตรวจสอบ" value={summary.pending} note="รายการ" color="orange" />
    </div>
    <div className="card" style={{ marginTop: 20 }}><div className="card-heading"><h2>รายละเอียดรายห้อง · {formatMonth(month)}</h2><button className="button secondary small" onClick={() => window.print()}><FileSpreadsheet size={14} />พิมพ์รายงาน</button></div>
      <div className="table-wrap"><table><thead><tr><th>ห้อง</th><th>ผู้พักอาศัย</th><th>เลขครั้งก่อน</th><th>เลขปัจจุบัน</th><th>ปริมาณใช้น้ำ</th><th>สถานะ</th></tr></thead><tbody>
        {rows.map((item) => <tr key={item.id}><td>{item.roomNumber}</td><td>{item.residentName}</td><td>{formatNumber(item.previousValue)}</td><td>{formatNumber(item.currentValue)}</td><td>{formatNumber(item.usage)}</td><td><Status value={item.status} /></td></tr>)}
        {!rows.length && <tr><td colSpan="6"><div className="empty">{loading ? "กำลังโหลดข้อมูล..." : "ไม่มีรายการในรอบบิลนี้"}</div></td></tr>}
      </tbody></table></div>
      {!demoMode && <div className="card-body actions" style={{ justifyContent: "space-between" }}><span className="subtle">หน้า {page} จาก {pageCount} · {summary.total} รายการ</span><div className="actions"><button className="button secondary small" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>ก่อนหน้า</button><button className="button secondary small" disabled={page >= pageCount || loading} onClick={() => setPage((value) => value + 1)}>ถัดไป</button></div></div>}
    </div>
  </>;
}

function SettingsPage({ demoMode, notify }) {
  const thisMonth = bangkokMonth();
  const [month, setMonth] = useState(thisMonth);
  const [startDate, setStartDate] = useState(`${thisMonth}-01`);
  const [deadline, setDeadline] = useState(`${thisMonth}-10`);
  const [isOpen, setIsOpen] = useState(true);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (demoMode) return;
    api("/admin/settings").then((items) => {
      const current = items.find((item) => item.readingMonth === month);
      if (current) { setStartDate(String(current.startDate).slice(0, 10)); setDeadline(String(current.deadline).slice(0, 10)); setIsOpen(current.isOpen); }
    }).catch((error) => notify(error.message));
  }, [demoMode, month]);
  const save = async (event) => {
    event.preventDefault();
    if (startDate > deadline) return notify("วันปิดรับต้องอยู่หลังวันเริ่มต้น");
    if (demoMode) return notify("บันทึกตัวอย่างแล้ว (ไม่ได้ส่งข้อมูลไปฐานข้อมูล)");
    setLoading(true);
    try {
      await api(`/admin/settings/${month}`, { method: "PUT", body: JSON.stringify({ startDate, deadline, isOpen }) });
      notify("บันทึกการตั้งค่าเรียบร้อยแล้ว");
    } catch (error) { notify(error.message); }
    finally { setLoading(false); }
  };
  return <>
    <PageHeading title="ตั้งค่ารอบมิเตอร์" subtitle="กำหนดช่วงเวลาที่ผู้พักอาศัยสามารถส่งเลขมิเตอร์ได้" />
    <form className="card settings-form" style={{ marginTop: 22 }} onSubmit={save}>
      <div className="form-group"><label className="label">รอบบิล</label><input className="input" type="month" value={month} onChange={(e) => setMonth(e.target.value)} required /></div>
      <div className="form-row"><div className="form-group"><label className="label">วันเริ่มรับข้อมูล</label><input className="input" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required /></div><div className="form-group"><label className="label">วันสุดท้ายที่ส่งได้</label><input className="input" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} required /></div></div>
      <div className="form-group"><label className="checkbox-row"><input type="checkbox" checked={isOpen} onChange={(e) => setIsOpen(e.target.checked)} />เปิดรับการส่งเลขมิเตอร์ในรอบนี้</label></div>
      <div className="notice info">วันที่ปิดรับคือ {formatDate(deadline)} · ผู้พักอาศัยส่งข้อมูลได้เฉพาะช่วงวันที่กำหนด</div>
      <button className="button primary" disabled={loading}><Check size={16} />{loading ? "กำลังบันทึก..." : "บันทึกการตั้งค่า"}</button>
    </form>
  </>;
}

export default App;
