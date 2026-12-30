import { useEffect, useState, createContext, useContext, useCallback } from "react";
import { BrowserRouter, Routes, Route, Navigate, NavLink, useNavigate } from "react-router-dom";
import axios from "axios";
import {
  Home, UserRound, Activity, UtensilsCrossed, CalendarDays, Scale,
  TrendingUp, Settings, LogOut, Menu, X, Search, Plus, Minus,
  Trash2, Check, AlertCircle, HeartPulse, ChevronLeft, ChevronRight, Droplets,
  ShoppingCart, MessageSquare, Download, ArrowLeftRight, Flame,
  Sparkles, Scale as WeightIcon, Utensils, CalendarCheck
} from "lucide-react";
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, ArcElement, Tooltip, Legend, Filler
} from "chart.js";
import { Line, Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Tooltip, Legend, Filler);

const API = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:5000" : "");
axios.defaults.baseURL = API;

const AuthContext = createContext(null);
const UiContext = createContext(null);

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function apiError(error, fallback = "Something went wrong.") {
  return error?.response?.data?.message || fallback;
}

function AuthProvider({ children }) {
  const [token, setToken] = useState(localStorage.getItem("smartdiet_token"));
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("smartdiet_user") || "null"); } catch { return null; }
  });
  useEffect(() => {
    axios.defaults.headers.common.Authorization = token ? `Bearer ${token}` : "";
  }, [token]);
  const login = (data) => {
    localStorage.setItem("smartdiet_token", data.token);
    localStorage.setItem("smartdiet_user", JSON.stringify(data.user));
    axios.defaults.headers.common.Authorization = `Bearer ${data.token}`;
    setToken(data.token);
    setUser(data.user);
  };
  const logout = useCallback(() => {
    localStorage.removeItem("smartdiet_token");
    localStorage.removeItem("smartdiet_user");
    axios.defaults.headers.common.Authorization = "";
    setToken(null);
    setUser(null);
  }, []);
  useEffect(() => {
    const interceptor = axios.interceptors.response.use(
      (res) => res,
      (err) => {
        const status = err?.response?.status;
        const url = err?.config?.url || "";
        if (status === 401 && !url.includes("/api/auth/login") && !url.includes("/api/auth/signup")) {
          logout();
        }
        return Promise.reject(err);
      }
    );
    return () => axios.interceptors.response.eject(interceptor);
  }, [logout]);
  return <AuthContext.Provider value={{ token, user, login, logout }}>{children}</AuthContext.Provider>;
}

function UiProvider({ children }) {
  const [toast, setToast] = useState(null);
  const [confirmState, setConfirmState] = useState(null);

  const notify = useCallback((message, type = "success") => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const askConfirm = useCallback((title, message, confirmLabel = "Confirm") => {
    return new Promise((resolve) => {
      setConfirmState({ title, message, confirmLabel, resolve });
    });
  }, []);

  const closeConfirm = (result) => {
    if (confirmState) confirmState.resolve(result);
    setConfirmState(null);
  };

  return (
    <UiContext.Provider value={{ notify, askConfirm }}>
      {children}
      {toast && (
        <div className={`toast toast-${toast.type}`} role="status">
          {toast.type === "error" ? <AlertCircle size={17} /> : <Check size={17} />}
          <span>{toast.message}</span>
          <button onClick={() => setToast(null)} aria-label="Dismiss"><X size={15} /></button>
        </div>
      )}
      {confirmState && (
        <div className="modal-backdrop" onClick={() => closeConfirm(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h3>{confirmState.title}</h3>
            <p className="muted">{confirmState.message}</p>
            <div className="modal-actions">
              <button className="secondary-btn" onClick={() => closeConfirm(false)}>Cancel</button>
              <button className="danger-btn" onClick={() => closeConfirm(true)}>{confirmState.confirmLabel}</button>
            </div>
          </div>
        </div>
      )}
    </UiContext.Provider>
  );
}

const useAuth = () => useContext(AuthContext);
const useUi = () => useContext(UiContext);

async function downloadCsv(url, filename, notify) {
  try {
    const res = await axios.get(url, { responseType: "blob" });
    const blobUrl = URL.createObjectURL(new Blob([res.data], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(blobUrl);
    notify(`Downloaded ${filename}`);
  } catch (err) {
    notify(apiError(err, "Nothing to export yet."), "error");
  }
}

function Brand({ compact = false }) {
  return (
    <div className="brand">
      <span className="brand-mark"><UtensilsCrossed size={compact ? 17 : 20} /></span>
      {!compact && <span>Smart<span>Diet</span></span>}
    </div>
  );
}

function Landing() {
  const navigate = useNavigate();

  return (
    <main className="landing">
      <nav className="landing-nav">
        <Brand />
        <span className="nav-tag">Personal nutrition, thoughtfully designed</span>
      </nav>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">SMART NUTRITION PLATFORM</span>
          <h1>Eat Smart.<br /><em>Live Healthy.</em><br />Stay Balanced.</h1>
          <p>Your personal nutrition companion. Discover healthy foods, receive personalized diet plans, auto-generate grocery lists, and track your nutrition every day.</p>
          <div className="hero-actions">
            <button className="primary-btn" onClick={() => navigate("/get-started")}>GET STARTED <ChevronRight size={18} /></button>
          </div>
        </div>
        <div className="hero-visual">
          <div className="orbit orbit-one"></div><div className="orbit orbit-two"></div>
          <img src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1000&q=88" alt="Healthy balanced meal" />
          <div className="floating-stat top"><HeartPulse size={19} /><div><b>Personalized</b><span>for your goals</span></div></div>
          <div className="floating-stat bottom"><Activity size={19} /><div><b>Balanced plan</b><span>made for every day</span></div></div>
        </div>
      </section>
    </main>
  );
}

function AuthChoice() {
  const navigate = useNavigate();
  return (
    <main className="auth-shell auth-shell-v2">
      <div className="auth-aside auth-aside-v2">
        <button type="button" className="brand-home-btn" onClick={() => navigate("/")}>
          <Brand />
        </button>
        <div className="auth-aside-body">
          <span className="aside-chip"><Sparkles size={13} /> Linear Algebra Powered</span>
          <h2>Good health starts with a smart choice.</h2>
          <p>Build a plan that understands your body, goals, dietary rules, and preferences — all in one workspace.</p>
          <ul className="aside-highlights">
            <li><Check size={15} /><span>Personalized BMI, BMR &amp; macro targets</span></li>
            <li><Check size={15} /><span>Cosine-similarity food matching &amp; smart swaps</span></li>
            <li><Check size={15} /><span>7-day meal plans &amp; auto grocery lists</span></li>
          </ul>
        </div>
      </div>

      <section className="auth-choice auth-choice-v2">
        <div className="auth-choice-inner">
          <button type="button" className="back-link-btn" onClick={() => navigate("/")}>
            <ChevronLeft size={16} /> Back to home
          </button>

          <span className="welcome-pill"><Sparkles size={13} /> WELCOME TO SMARTDIET</span>
          <h1>How would you like to begin?</h1>
          <p className="choice-lead">Choose an option below to start planning smarter meals or jump back into your daily nutrition dashboard.</p>

          <div className="choice-grid choice-grid-v2">
            <button type="button" className="choice-card choice-card-primary" onClick={() => navigate("/register")}>
              <div className="choice-card-top">
                <span className="choice-icon choice-icon-amber"><Plus size={24} strokeWidth={2.5} /></span>
                <span className="choice-tag tag-new">New here</span>
              </div>
              <div className="choice-card-copy">
                <strong>Registration</strong>
                <small>Create a new account to calculate your targets and get personalized plans.</small>
              </div>
              <span className="choice-cta">Create account <ChevronRight size={17} /></span>
            </button>

            <button type="button" className="choice-card" onClick={() => navigate("/login")}>
              <div className="choice-card-top">
                <span className="choice-icon choice-icon-olive"><UserRound size={22} /></span>
                <span className="choice-tag">Returning</span>
              </div>
              <div className="choice-card-copy">
                <strong>Login</strong>
                <small>Continue to your plan, daily food log, grocery list, and progress charts.</small>
              </div>
              <span className="choice-cta">Sign in <ChevronRight size={17} /></span>
            </button>
          </div>

          <div className="auth-trust-row">
            <span><Check size={14} /> Free to use</span>
            <span><Check size={14} /> JWT secured</span>
            <span><Check size={14} /> Synced to cloud</span>
          </div>
        </div>
      </section>
    </main>
  );
}

function AuthForm({ mode }) {
  const { login } = useAuth();
  const { notify } = useUi();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (mode === "register") {
      if (!form.name.trim()) return setError("Name cannot be empty.");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) return setError("Enter a valid email address.");
      if (form.password.length < 8) return setError("Password must be at least 8 characters.");
      if (form.password !== form.confirm) return setError("Passwords do not match.");
    }
    setBusy(true);
    try {
      const endpoint = mode === "register" ? "/api/auth/signup" : "/api/auth/login";
      const payload = mode === "register" ? { name: form.name, email: form.email, password: form.password } : { email: form.email, password: form.password };
      const { data } = await axios.post(endpoint, payload);
      login(data);
      notify(mode === "register" ? "Account created!" : "Welcome back!");
      navigate(mode === "register" ? "/profile" : "/home");
    } catch (err) { setError(apiError(err)); } finally { setBusy(false); }
  };

  return (
    <main className="auth-shell">
      <div className="auth-aside"><Brand /><h2>{mode === "register" ? "Start your healthier routine today." : "Welcome back to your plan."}</h2></div>
      <section className="auth-form-wrap">
        <form className="auth-form" onSubmit={submit}>
          <span className="eyebrow">{mode === "register" ? "CREATE ACCOUNT" : "WELCOME BACK"}</span>
          <h1>{mode === "register" ? "Join SmartDiet" : "Sign in"}</h1>
          {error && <div className="alert"><AlertCircle size={17} />{error}</div>}
          {mode === "register" && <label>Full name<input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Your full name" /></label>}
          <label>Email address<input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="example@gmail.com" /></label>
          <label>Password<input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="At least 8 characters" /></label>
          {mode === "register" && <label>Confirm password<input type="password" value={form.confirm} onChange={e => setForm({ ...form, confirm: e.target.value })} placeholder="Repeat your password" /></label>}
          <button className="primary-btn wide" disabled={busy}>{busy ? "Please wait..." : mode === "register" ? "CREATE ACCOUNT" : "LOGIN"} <ChevronRight size={18} /></button>
          <button type="button" className="text-btn" onClick={() => navigate(mode === "register" ? "/login" : "/register")}>{mode === "register" ? "Already have an account? Login" : "New here? Create an account"}</button>
        </form>
      </section>
    </main>
  );
}

function Protected({ children }) {
  const { token } = useAuth();
  return token ? children : <Navigate to="/login" replace />;
}

const navItems = [
  ["/home", "Home", Home],
  ["/profile", "My Profile", UserRound],
  ["/nutrition", "Nutrition", Activity],
  ["/discover", "Discover Foods", UtensilsCrossed],
  ["/planner", "Meal Planner", CalendarDays],
  ["/grocery", "Grocery List", ShoppingCart],
  ["/compare", "Compare Foods", Scale],
  ["/progress", "Progress", TrendingUp],
  ["/flexible", "Flexible Meal", HeartPulse],
  ["/feedback", "Feedback", MessageSquare],
  ["/settings", "Settings", Settings],
];

function Layout({ children }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const signOut = () => { logout(); navigate("/"); };
  return (
    <div className="app-shell">
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="sidebar-head"><Brand /><button className="mobile-close" onClick={() => setOpen(false)}><X /></button></div>
        <nav>{navItems.map(([to, label, Icon]) => (
          <NavLink key={to} to={to} onClick={() => setOpen(false)} className={({ isActive }) => isActive ? "active" : ""}>
            <Icon size={18} /><span>{label}</span>
          </NavLink>
        ))}</nav>
        <button className="logout" onClick={signOut}><LogOut size={18} /><span>Logout</span></button>
      </aside>
      {open && <div className="overlay" onClick={() => setOpen(false)} />}
      <main className="workspace">
        <header className="topbar">
          <button className="menu-btn" onClick={() => setOpen(true)}><Menu /></button>
          <div className="topbar-profile">
            <div className="avatar">{(user?.name || "U").charAt(0).toUpperCase()}</div>
            <div><strong>{user?.name}</strong><span>SmartDiet member</span></div>
          </div>
        </header>
        {children}
      </main>
    </div>
  );
}

function Page({ children }) { return <div className="page">{children}</div>; }
function PageHeader({ eyebrow, title, description, action }) {
  return (
    <div className="page-header">
      <div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h1>{title}</h1>{description && <p>{description}</p>}</div>
      {action && <div className="header-actions">{action}</div>}
    </div>
  );
}

function Metric({ label, value, unit, sub, accent }) {
  return <div className={`metric-card ${accent ? "accent" : ""}`}><span>{label}</span><strong>{value}<small>{unit}</small></strong>{sub && <em>{sub}</em>}</div>;
}

function CalorieRing({ current, target }) {
  const safeTarget = Math.max(1, target || 2000);
  const ratio = Math.min(1, (current || 0) / safeTarget);
  const r = 46;
  const circ = 2 * Math.PI * r;
  return (
    <div className="cal-ring">
      <svg viewBox="0 0 110 110" aria-hidden="true">
        <circle cx="55" cy="55" r={r} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="9" />
        <circle
          cx="55" cy="55" r={r} fill="none" stroke="#F59E0B" strokeWidth="9"
          strokeLinecap="round" strokeDasharray={`${ratio * circ} ${circ}`}
          transform="rotate(-90 55 55)"
        />
      </svg>
      <div className="cal-ring-label">
        <strong>{Math.round(current || 0)}</strong>
        <span>of {Math.round(target || 0)}</span>
      </div>
    </div>
  );
}

function ProfilePage() {
  const { notify } = useUi();
  const [form, setForm] = useState({ name: "", age: 30, height: 170, weight: 70, gender: "Prefer not to specify", activity: "Moderately Active", dietary_type: "Vegetarian", goal: "Maintenance", allergies: "", dislikes: "" });
  useEffect(() => {
    axios.get("/api/profile").then(r => {
      const p = r.data;
      setForm({ ...p, allergies: (p.allergies || []).join(", "), dislikes: (p.dislikes || []).join(", ") });
    }).catch(() => {});
  }, []);
  const save = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        age: Number(form.age), height: Number(form.height), weight: Number(form.weight),
        allergies: form.allergies.split(",").map(x => x.trim()).filter(Boolean),
        dislikes: form.dislikes.split(",").map(x => x.trim()).filter(Boolean),
      };
      await axios.put("/api/profile", payload);
      notify("Profile saved successfully.");
    } catch (err) { notify(apiError(err), "error"); }
  };
  const set = k => e => setForm({ ...form, [k]: e.target.value });
  return (
    <Page>
      <PageHeader eyebrow="PERSONAL DETAILS" title="My Profile" description="Keep your information up to date for accurate recommendations." />
      <form className="profile-grid" onSubmit={save}>
        <div className="form-card span-two"><h3>About you</h3><div className="fields"><label>Name<input value={form.name || ""} onChange={set("name")} /></label><label>Age<input type="number" min="10" max="120" value={form.age || ""} onChange={set("age")} /></label><label>Height (cm)<input type="number" min="80" max="250" value={form.height || ""} onChange={set("height")} /></label><label>Weight (kg)<input type="number" min="20" max="300" step="0.1" value={form.weight || ""} onChange={set("weight")} /></label></div></div>
        <div className="form-card"><h3>Fitness profile</h3><label>Gender<select value={form.gender} onChange={set("gender")}><option>Male</option><option>Female</option><option>Prefer not to specify</option></select></label><label>Activity level<select value={form.activity} onChange={set("activity")}><option>Sedentary</option><option>Lightly Active</option><option>Moderately Active</option><option>Very Active</option></select></label><label>Current goal<select value={form.goal} onChange={set("goal")}><option>Weight Loss</option><option>Maintenance</option><option>Weight Gain</option></select></label></div>
        <div className="form-card"><h3>Diet preferences</h3><label>Dietary preference<select value={form.dietary_type} onChange={set("dietary_type")}><option>Vegetarian</option><option>Non-Vegetarian</option><option>Eggetarian</option><option>Vegan</option></select></label><label>Allergies<input value={form.allergies || ""} onChange={set("allergies")} placeholder="Milk, Peanuts" /></label><label>Food dislikes<input value={form.dislikes || ""} onChange={set("dislikes")} placeholder="Dal, Mushrooms" /></label></div>
        <button className="primary-btn span-two" type="submit">SAVE DETAILS <ChevronRight size={18} /></button>
      </form>
    </Page>
  );
}

function NutritionPage() {
  const { notify } = useUi();
  const [profile, setProfile] = useState({ age: 30, height: 170, weight: 70, gender: "Prefer not to specify", activity: "Moderately Active", goal: "Maintenance" });
  const [estimate, setEstimate] = useState(null);
  const [approved, setApproved] = useState(false);

  useEffect(() => {
    axios.get("/api/profile").then(r => setProfile(r.data)).catch(() => {});
    axios.get("/api/nutrition/targets").then(r => { setEstimate(r.data); setApproved(r.data.status === "confirmed"); }).catch(() => {});
  }, []);

  const calculate = async () => {
    try {
      const { data } = await axios.post("/api/nutrition/calculate", profile);
      setEstimate(data);
      setApproved(data.status === "confirmed");
      notify("Nutrition estimates updated.");
    } catch (e) { notify(apiError(e), "error"); }
  };
  const approve = async (agree) => {
    try {
      const { data } = await axios.post("/api/nutrition/approve", { agree });
      setApproved(data.status === "confirmed");
      notify(data.status === "confirmed" ? "Nutrition plan approved!" : "You can adjust and recalculate.");
    } catch (e) { notify(apiError(e), "error"); }
  };
  const set = k => e => setProfile({ ...profile, [k]: k === "age" || k === "height" || k === "weight" ? Number(e.target.value) : e.target.value });

  return (
    <Page>
      <PageHeader eyebrow="DAILY ESTIMATES" title="Nutrition" description="Real Mifflin-St Jeor BMR, TDEE, BMI, and macronutrient calculations." />
      <div className="nutrition-layout">
        <div className="form-card nutrition-form">
          <h3>Your Details</h3>
          <div className="fields">
            <label>Age<input type="number" min="10" max="120" value={profile.age || ""} onChange={set("age")} /></label>
            <label>Height (cm)<input type="number" min="80" max="250" value={profile.height || ""} onChange={set("height")} /></label>
            <label>Weight (kg)<input type="number" min="20" max="300" step="0.1" value={profile.weight || ""} onChange={set("weight")} /></label>
            <label>Gender for BMR<select value={profile.gender} onChange={set("gender")}><option>Male</option><option>Female</option><option>Prefer not to specify</option></select></label>
            <label>Activity level<select value={profile.activity} onChange={set("activity")}><option>Sedentary</option><option>Lightly Active</option><option>Moderately Active</option><option>Very Active</option></select></label>
          </div>
          <h3 className="goal-title">Fitness goal</h3>
          <div className="goal-options">{["Weight Loss", "Maintenance", "Weight Gain"].map(g => <button type="button" key={g} onClick={() => setProfile({ ...profile, goal: g })} className={profile.goal === g ? "selected" : ""}>{g}</button>)}</div>
          <button className="primary-btn wide" onClick={calculate}>CALCULATE MY ESTIMATES <ChevronRight size={18} /></button>
        </div>
        <div className="estimate-area">
          {!estimate ? <div className="empty-card"><Activity /><h3>Your estimates will appear here</h3><p>Enter your details and calculate a personalized plan.</p></div> : <>
            <div className="metric-grid">
              <Metric label="BMI" value={estimate.bmi} unit="" sub={estimate.bmi_category || "Calculated"} accent />
              <Metric label="DAILY ENERGY" value={estimate.calories} unit="kcal" />
              <Metric label="PROTEIN" value={estimate.protein} unit="g/day" />
              <Metric label="CARBS" value={estimate.carbohydrates} unit="g/day" />
              <Metric label="FAT" value={estimate.fat} unit="g/day" />
              <Metric label="WATER" value={estimate.water} unit="L/day" />
            </div>
            <div className="approval-card">
              <div><h3>Do you agree with your personalized nutrition plan?</h3><p>These estimates are general guidance, not medical prescriptions.</p></div>
              <div className="approval-actions">
                <button className="primary-btn" onClick={() => approve(true)}><Check size={17} /> I AGREE</button>
                <button className="secondary-btn" onClick={() => approve(false)}>CHANGE</button>
              </div>
            </div>
            {approved && <div className="success-message"><Check /> Plan confirmed. Food discovery and meal planning are tailored to these targets.</div>}
          </>}
        </div>
      </div>
    </Page>
  );
}

function Tracker({ selection, target, update, remove, water, onWater }) {
  const targets = {
    calories: target?.calories || 2000,
    protein: target?.protein || 90,
    carbohydrates: target?.carbohydrates || 250,
    fat: target?.fat || 65,
    fibre: target?.fibre || 30,
  };
  return (
    <aside className="tracker">
      <div className="tracker-title"><div><span>{selection.date || "TODAY"}</span><h3>Daily Nutrition</h3></div><Droplets size={20} /></div>
      {!target && <small className="muted" style={{ display: "block", marginTop: 8 }}>Calculate your targets in Nutrition for personalized bars.</small>}
      {["calories", "protein", "carbohydrates", "fat", "fibre"].map(k => (
        <div className="tracker-row" key={k}>
          <div><span>{k === "calories" ? "Calories" : k === "carbohydrates" ? "Carbs" : k[0].toUpperCase() + k.slice(1)}</span><b>{selection.totals?.[k] || 0} / {Math.round(targets[k])}{k === "calories" ? " kcal" : " g"}</b></div>
          <div className="progress"><span style={{ width: `${Math.min(100, (selection.totals?.[k] || 0) / targets[k] * 100)}%` }} /></div>
        </div>
      ))}
      <div className="water-widget">
        <div className="tracker-row"><div><span>Water</span><b>{water?.amount_l || 0} / {water?.target_l || target?.water || 2.5} L</b></div><div className="progress"><span style={{ width: `${Math.min(100, ((water?.amount_l || 0) / (water?.target_l || 2.5)) * 100)}%` }} /></div></div>
        <div className="water-btns">
          <button className="secondary-btn" onClick={() => onWater(-0.25)}>-0.25L</button>
          <button className="primary-btn" onClick={() => onWater(0.25)}>+0.25L</button>
        </div>
      </div>
      <div className="selected-list">
        <h4>Logged foods ({selection.items?.length || 0})</h4>
        {!selection.items?.length ? <p className="muted">No foods logged for this date.</p> : selection.items.map(item => (
          <div className="selected-item" key={item.selection_id}>
            <div><b>{item.name}</b><span>{item.meal_slot} · {item.calories} kcal</span></div>
            <div className="quantity">
              <button onClick={() => update(item, Math.max(0.25, item.quantity - 0.25))}><Minus size={13} /></button>
              <span>{item.quantity}×</span>
              <button onClick={() => update(item, item.quantity + 0.25)}><Plus size={13} /></button>
              <button className="remove" onClick={() => remove(item)}><Trash2 size={13} /></button>
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}

function DiscoverPage() {
  const { notify, askConfirm } = useUi();
  const [mode, setMode] = useState("smart");
  const [focus, setFocus] = useState("balanced");
  const [selectedDate, setSelectedDate] = useState(todayIso());
  const [mealSlot, setMealSlot] = useState("Lunch");
  const [foods, setFoods] = useState([]);
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selection, setSelection] = useState({ items: [], totals: {} });
  const [target, setTarget] = useState(null);
  const [water, setWater] = useState({ amount_l: 0, target_l: 2.5 });
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [swapData, setSwapData] = useState(null);
  const [customFood, setCustomFood] = useState({ name: "", category: "Vegetarian", serving_size: "1 bowl", calories: 200, protein: 10, carbohydrates: 25, fat: 6, fibre: 4, dietary_type: "vegetarian", allergens: "" });

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(t);
  }, [search]);

  const loadDaily = useCallback(() => {
    axios.get("/api/selections/daily", { params: { date: selectedDate } }).then(r => setSelection(r.data)).catch(() => {});
    axios.get("/api/water", { params: { date: selectedDate } }).then(r => setWater(r.data)).catch(() => {});
  }, [selectedDate]);

  useEffect(() => { loadDaily(); }, [loadDaily]);

  useEffect(() => {
    axios.get("/api/foods/categories").then(r => setCategories(r.data)).catch(() => {});
    axios.get("/api/nutrition/targets").then(r => setTarget(r.data)).catch(() => setTarget(null));
  }, []);

  const loadFoods = useCallback(() => {
    const params = {};
    if (category) params.category = category;
    if (debouncedSearch) params.search = debouncedSearch;
    setLoading(true);
    axios.get("/api/foods", { params })
      .then(r => setFoods(r.data))
      .catch(e => setError(apiError(e)))
      .finally(() => setLoading(false));
  }, [category, debouncedSearch]);

  useEffect(() => { loadFoods(); }, [loadFoods]);

  const loadSmart = useCallback(async (nextFocus = focus) => {
    setMode("smart");
    setFocus(nextFocus);
    setError("");
    setLoading(true);
    try {
      const r = await axios.post("/api/recommendations", { focus: nextFocus });
      setRecommendations(r.data.items);
    } catch (e) { setError(apiError(e)); } finally { setLoading(false); }
  }, [focus]);

  const add = async (food) => {
    try {
      await axios.post("/api/selections", { food_id: food.id, quantity: 1, date: selectedDate, meal_slot: mealSlot });
      notify(`Added ${food.name} to ${mealSlot}.`);
      loadDaily();
    } catch (e) { notify(apiError(e), "error"); }
  };

  const updateQty = async (item, quantity) => {
    await axios.put(`/api/selections/${item.selection_id}`, { quantity });
    loadDaily();
  };
  const removeItem = async (item) => {
    await axios.delete(`/api/selections/${item.selection_id}`);
    loadDaily();
  };
  const adjustWater = async (delta) => {
    try {
      const r = await axios.post("/api/water", { delta_l: delta, date: selectedDate });
      setWater(r.data);
    } catch (e) { notify(apiError(e), "error"); }
  };

  const openSwaps = async (food) => {
    try {
      const { data } = await axios.get(`/api/foods/${food.id}/swaps`);
      setSwapData(data);
    } catch (e) { notify(apiError(e), "error"); }
  };

  const createCustom = async (e) => {
    e.preventDefault();
    try {
      await axios.post("/api/foods", customFood);
      notify(`Created "${customFood.name}"!`);
      setShowCustomModal(false);
      setCustomFood({ name: "", category: "Vegetarian", serving_size: "1 bowl", calories: 200, protein: 10, carbohydrates: 25, fat: 6, fibre: 4, dietary_type: "vegetarian", allergens: "" });
      loadFoods();
      axios.get("/api/foods/categories").then(r => setCategories(r.data)).catch(() => {});
    } catch (err) { notify(apiError(err), "error"); }
  };

  const deleteCustom = async (food) => {
    const ok = await askConfirm("Delete custom food?", `Remove "${food.name}" from your database?`, "Delete");
    if (!ok) return;
    try {
      await axios.delete(`/api/foods/${food.id}`);
      notify(`Deleted ${food.name}.`);
      loadFoods();
      loadDaily();
    } catch (err) { notify(apiError(err), "error"); }
  };

  const list = mode === "smart" ? recommendations.map(r => ({ ...r.food, _score: r })) : foods;

  return (
    <Page>
      <PageHeader
        eyebrow="FOOD DISCOVERY"
        title="Discover Foods"
        description="Log by date and meal slot, filter by macro focus, find smart swaps, or add custom dishes."
        action={<button className="primary-btn" onClick={() => setShowCustomModal(true)}><Plus size={16} /> Add Custom Food</button>}
      />
      <div className="discover-layout">
        <div className="discover-main">
          <div className="discover-controls-row">
            <div className="mode-switch">
              <button className={mode === "smart" ? "active" : ""} onClick={() => loadSmart(focus)}>SmartDiet Recommendations</button>
              <button className={mode === "manual" ? "active" : ""} onClick={() => setMode("manual")}>Choose Your Own Foods</button>
            </div>
            <div className="log-slot-controls">
              <input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} aria-label="Log date" />
              <select value={mealSlot} onChange={e => setMealSlot(e.target.value)} aria-label="Meal slot">
                <option>Breakfast</option><option>Lunch</option><option>Snack</option><option>Dinner</option>
              </select>
            </div>
          </div>

          {mode === "smart" && (
            <div className="focus-pills">
              {[["balanced", "Balanced"], ["protein", "High Protein"], ["fibre", "High Fibre"], ["light", "Light"], ["hearty", "Hearty"]].map(([key, label]) => (
                <button key={key} className={focus === key ? "active" : ""} onClick={() => loadSmart(key)}>{label}</button>
              ))}
            </div>
          )}

          {error && <div className="alert"><AlertCircle size={16} />{error}</div>}

          {mode === "manual" && (
            <div className="food-tools">
              <label className="search-box"><Search size={17} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search foods..." /></label>
              <select value={category} onChange={e => setCategory(e.target.value)}>
                <option value="">All categories</option>
                {categories.map(c => <option key={c.name} value={c.name}>{c.name} ({c.count})</option>)}
              </select>
            </div>
          )}

          {mode === "smart" && !loading && recommendations.length === 0 && (
            <div className="empty-card"><UtensilsCrossed /><h3>Ready for smarter suggestions</h3><p>Approve your nutrition plan, then load personalized recommendations filtered to your diet and allergies.</p><button className="primary-btn" onClick={() => loadSmart("balanced")}>SHOW RECOMMENDATIONS</button></div>
          )}

          {loading ? <p className="muted">Loading foods...</p> : (
            <div className="food-grid">
              {list.map(food => (
                <article className="food-card" key={food.id}>
                  <div className="food-image">
                    <img src={food.image || "https://images.unsplash.com/photo-1547592180-85f173990554"} alt={food.name} referrerPolicy="no-referrer" />
                    {food._score && <span className="score">{Math.round(food._score.weighted_score * 100)}% match</span>}
                    {food.is_custom && <span className="custom-pill">Custom</span>}
                  </div>
                  <div className="food-info">
                    <h3>{food.name}</h3>
                    <p>{food.serving_size} · {food.category}</p>
                    <div className="macro-row">
                      <span><b>{food.calories}</b> kcal</span><span><b>{food.protein}</b> P</span>
                      <span><b>{food.carbohydrates}</b> C</span><span><b>{food.fat}</b> F</span>
                    </div>
                    {food._score && <small className="recommendation-reason">{food._score.explanation}</small>}
                    <div className="food-card-actions">
                      <button onClick={() => add(food)}><Plus size={15} /> LOG TO {mealSlot.toUpperCase()}</button>
                      <button className="swap-btn" onClick={() => openSwaps(food)} title="Smart swaps"><ArrowLeftRight size={14} /></button>
                      {food.is_custom && <button className="swap-btn danger" onClick={() => deleteCustom(food)} title="Delete custom food"><Trash2 size={14} /></button>}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
        <Tracker selection={selection} target={target} update={updateQty} remove={removeItem} water={water} onWater={adjustWater} />
      </div>

      {showCustomModal && (
        <div className="modal-backdrop" onClick={() => setShowCustomModal(false)}>
          <form className="modal-card modal-wide" onClick={e => e.stopPropagation()} onSubmit={createCustom}>
            <h3>Create Custom Food</h3>
            <div className="fields">
              <label>Name<input required value={customFood.name} onChange={e => setCustomFood({ ...customFood, name: e.target.value })} placeholder="e.g. Homemade Protein Bowl" /></label>
              <label>Serving size<input value={customFood.serving_size} onChange={e => setCustomFood({ ...customFood, serving_size: e.target.value })} /></label>
              <label>Category<select value={customFood.category} onChange={e => setCustomFood({ ...customFood, category: e.target.value })}>{["Vegetarian", "Non-Vegetarian", "Eggs", "Pulses", "Grains", "Vegetables", "Fruits", "Dairy", "Sprouts", "Dry Fruits", "Beverages", "Custom"].map(c => <option key={c}>{c}</option>)}</select></label>
              <label>Diet type<select value={customFood.dietary_type} onChange={e => setCustomFood({ ...customFood, dietary_type: e.target.value })}><option value="vegan">Vegan</option><option value="vegetarian">Vegetarian</option><option value="eggetarian">Eggetarian</option><option value="non-vegetarian">Non-Vegetarian</option></select></label>
              <label>Calories (kcal)<input type="number" step="0.1" value={customFood.calories} onChange={e => setCustomFood({ ...customFood, calories: Number(e.target.value) })} /></label>
              <label>Protein (g)<input type="number" step="0.1" value={customFood.protein} onChange={e => setCustomFood({ ...customFood, protein: Number(e.target.value) })} /></label>
              <label>Carbs (g)<input type="number" step="0.1" value={customFood.carbohydrates} onChange={e => setCustomFood({ ...customFood, carbohydrates: Number(e.target.value) })} /></label>
              <label>Fat (g)<input type="number" step="0.1" value={customFood.fat} onChange={e => setCustomFood({ ...customFood, fat: Number(e.target.value) })} /></label>
              <label>Fibre (g)<input type="number" step="0.1" value={customFood.fibre} onChange={e => setCustomFood({ ...customFood, fibre: Number(e.target.value) })} /></label>
              <label>Allergens<input value={customFood.allergens} onChange={e => setCustomFood({ ...customFood, allergens: e.target.value })} placeholder="Milk, Nuts" /></label>
            </div>
            <div className="modal-actions">
              <button type="button" className="secondary-btn" onClick={() => setShowCustomModal(false)}>Cancel</button>
              <button type="submit" className="primary-btn">Save Food</button>
            </div>
          </form>
        </div>
      )}

      {swapData && (
        <div className="modal-backdrop" onClick={() => setSwapData(null)}>
          <div className="modal-card modal-wide" onClick={e => e.stopPropagation()}>
            <h3>Smart Swaps for {swapData.source.name}</h3>
            <p className="muted">Filtered to your diet, allergies, and dislikes.</p>
            <div className="swaps-grid">
              <div>
                <h4 className="swap-heading">Higher Protein</h4>
                {swapData.higher_protein.length ? swapData.higher_protein.map(f => (
                  <div className="swap-row" key={`hp-${f.id}`}><div><b>{f.name}</b><span>{f.protein}g protein · {f.calories} kcal</span></div><button className="secondary-btn" onClick={() => { add(f); setSwapData(null); }}>Log</button></div>
                )) : <p className="muted">No higher-protein swaps found.</p>}
              </div>
              <div>
                <h4 className="swap-heading">Lower Calorie</h4>
                {swapData.lower_calorie.length ? swapData.lower_calorie.map(f => (
                  <div className="swap-row" key={`lc-${f.id}`}><div><b>{f.name}</b><span>{f.calories} kcal · {f.protein}g protein</span></div><button className="secondary-btn" onClick={() => { add(f); setSwapData(null); }}>Log</button></div>
                )) : <p className="muted">No lower-calorie swaps found.</p>}
              </div>
            </div>
            <div className="modal-actions"><button className="secondary-btn" onClick={() => setSwapData(null)}>Close</button></div>
          </div>
        </div>
      )}
    </Page>
  );
}

function PlannerPage() {
  const { notify } = useUi();
  const navigate = useNavigate();
  const [plan, setPlan] = useState(null);
  const [planId, setPlanId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [foods, setFoods] = useState([]);
  const [editor, setEditor] = useState(null);
  const [selectedDay, setSelectedDay] = useState(0);
  const [swapSuggestions, setSwapSuggestions] = useState(null);
  const daysOfWeek = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const flexChoices = ["Single burger, no combo", "Two pizza slices with a side salad", "One dessert portion", "A favourite treat of my choice"];

  useEffect(() => {
    axios.get("/api/diet/plans").then(r => {
      if (r.data[0]) { setPlanId(r.data[0].id); setPlan(r.data[0].plan_data); }
    }).catch(() => {});
    axios.get("/api/foods").then(r => setFoods(r.data)).catch(() => {});
  }, []);

  const generate = async () => {
    setLoading(true);
    try {
      const r = await axios.post("/api/diet/generate", { flexible_day: plan?.flexible_meal_day || "Saturday" });
      setPlanId(r.data.id);
      setPlan({ days: r.data.days, flexible_meal_day: r.data.flexible_meal_day, flexible_meal_guidance: r.data.flexible_meal_guidance });
      setSelectedDay(0);
      notify("Personalized 7-day meal plan generated with NumPy scoring!");
    } catch (e) { notify(apiError(e, "Could not generate plan."), "error"); } finally { setLoading(false); }
  };

  const savePlan = async (nextPlan) => {
    if (!planId) return;
    setSaving(true);
    try {
      await axios.put(`/api/diet/plans/${planId}`, { plan_data: nextPlan });
      setPlan(nextPlan);
      notify("Meal plan saved.");
    } catch (e) { notify(apiError(e), "error"); } finally { setSaving(false); }
  };

  const logMeal = async (meal) => {
    try {
      const { data } = await axios.post("/api/diet/log-meal", { date: todayIso(), meal_slot: meal.name, foods: meal.foods });
      notify(data.message);
    } catch (e) { notify(apiError(e), "error"); }
  };

  const generateGroceries = async () => {
    try {
      await axios.post("/api/grocery/generate");
      notify("Grocery list generated from your 7-day plan!");
      navigate("/grocery");
    } catch (e) { notify(apiError(e), "error"); }
  };

  const loadSwaps = async (foodId) => {
    try {
      const { data } = await axios.get(`/api/foods/${foodId}/swaps`);
      setSwapSuggestions(data);
    } catch (e) { notify(apiError(e), "error"); }
  };

  const openEditor = (mealIndex, replaceFood = null) => {
    setEditor({
      dayIndex: selectedDay,
      mealIndex,
      replaceId: replaceFood?.id || null,
      foodId: replaceFood?.id ? String(replaceFood.id) : (foods[0]?.id ? String(foods[0].id) : ""),
      quantity: replaceFood?.quantity || 1,
    });
    if (replaceFood?.id) loadSwaps(replaceFood.id);
    else setSwapSuggestions(null);
  };

  const applyFood = (overrideFoodId = null) => {
    const targetFoodId = overrideFoodId || editor?.foodId;
    if (!editor || !targetFoodId || !plan) return;
    const food = foods.find(f => String(f.id) === String(targetFoodId));
    if (!food) return;
    const quantity = Math.max(0.25, Number(editor.quantity) || 1);
    const next = structuredClone(plan);
    const meal = next.days[editor.dayIndex].meals[editor.mealIndex];
    const replacement = { id: food.id, name: food.name, quantity, calories: Math.round(food.calories * quantity), protein: food.protein, serving_size: food.serving_size, category: food.category };
    if (editor.replaceId) {
      const index = meal.foods.findIndex(f => String(f.id) === String(editor.replaceId));
      if (index >= 0) meal.foods[index] = replacement;
      else meal.foods.push(replacement);
    } else meal.foods.push(replacement);
    setEditor(null);
    setSwapSuggestions(null);
    savePlan(next);
  };

  const removeFood = (mealIndex, foodId) => {
    const next = structuredClone(plan);
    next.days[selectedDay].meals[mealIndex].foods = next.days[selectedDay].meals[mealIndex].foods.filter(f => String(f.id) !== String(foodId));
    savePlan(next);
  };

  const updateTime = async (mealIndex, time) => {
    const next = structuredClone(plan);
    next.days[selectedDay].meals[mealIndex].time = time;
    await savePlan(next);
  };

  const updateFlexibleDay = async (day) => {
    const next = structuredClone(plan);
    const oldDay = next.days.find(d => d.day === next.flexible_meal_day);
    const newDay = next.days.find(d => d.day === day);
    if (oldDay && oldDay.day !== day && oldDay.regular_dinner) {
      oldDay.meals[oldDay.meals.length - 1] = oldDay.regular_dinner;
      delete oldDay.regular_dinner;
    }
    if (newDay && newDay.day !== next.flexible_meal_day) {
      const dinnerIndex = newDay.meals.length - 1;
      newDay.regular_dinner = structuredClone(newDay.meals[dinnerIndex]);
      newDay.meals[dinnerIndex] = { name: "Flexible meal", time: "8:00 PM", foods: [], is_flexible: true, choice: "A favourite treat of my choice", guidance: "Keep it to one meal and a comfortable portion. Enjoy it without guilt." };
    }
    next.flexible_meal_day = day;
    await savePlan(next);
  };

  const activeDay = plan?.days?.[selectedDay];
  const activeIsFlexDay = activeDay?.day === plan?.flexible_meal_day;

  return (
    <Page>
      <PageHeader
        eyebrow="WEEKLY SCHEDULE"
        title="Meal Planner"
        description="NumPy-scored 7-day plans tailored to your targets, variety, and allergies."
        action={
          <>
            {plan && <button className="secondary-btn" onClick={generateGroceries}><ShoppingCart size={16} /> Grocery List</button>}
            {plan && <button className="secondary-btn" onClick={() => downloadCsv("/api/diet/export", "smartdiet-meal-plan.csv", notify)}><Download size={16} /> Export CSV</button>}
            <button className="primary-btn" onClick={generate} disabled={loading}>{loading ? "GENERATING..." : "GENERATE 7-DAY PLAN"} <ChevronRight size={17} /></button>
          </>
        }
      />
      {plan?.days?.length ? <>
        <div className="week-controls">
          <div className="day-tabs">{plan.days.map((day, i) => <button className={i === selectedDay ? "active" : ""} key={day.day} onClick={() => { setSelectedDay(i); setEditor(null); }}>{day.day.slice(0, 3)}</button>)}</div>
          <label>Flexible meal day<select value={plan.flexible_meal_day} onChange={e => updateFlexibleDay(e.target.value)}>{daysOfWeek.map(day => <option key={day}>{day}</option>)}</select></label>
        </div>
        {activeIsFlexDay && (
          <div className="flex-meal-callout">
            <div><span className="eyebrow">ONE FLEXIBLE MEAL THIS WEEK</span><h3>Enjoy a treat meal—without guilt.</h3><p>Keep the rest of the day as planned. Choose one treat and a comfortable portion.</p></div>
            <label>Choose a treat idea<select value={activeDay.meals.find(m => m.is_flexible)?.choice || flexChoices[3]} onChange={e => {
              const next = structuredClone(plan);
              const fm = next.days.find(d => d.day === next.flexible_meal_day)?.meals.find(m => m.is_flexible);
              if (fm) { fm.choice = e.target.value; savePlan(next); }
            }}>{flexChoices.map(c => <option key={c}>{c}</option>)}</select></label>
          </div>
        )}
        <h2 className="selected-day-title">{activeDay.day}</h2>
        <div className="planner-grid">
          {activeDay.meals.map((meal, i) => (
            <article className={`meal-card ${meal.is_flexible ? "flexible-meal-card" : ""}`} key={`${activeDay.day}-${i}`}>
              <div className="meal-time">
                <span>{meal.is_flexible ? "FLEXIBLE MEAL" : i === 0 ? "MORNING" : i === 1 ? "MIDDAY" : i === 2 ? "SNACK" : "DINNER"}</span>
                <input value={meal.time || ""} onChange={e => { const next = structuredClone(plan); next.days[selectedDay].meals[i].time = e.target.value; setPlan(next); }} onBlur={e => updateTime(i, e.target.value)} />
              </div>
              <h3>{meal.name}</h3>
              {meal.is_flexible ? <p className="muted">One favourite meal in a moderate portion. No need to “earn” or compensate for it.</p> : (
                <>
                  {meal.foods.map(f => (
                    <div className="meal-food" key={`${f.id}-${f.name}`}>
                      <span className="meal-dot" />
                      <div><b>{f.name}</b><small>{f.calories} kcal · {f.serving_size || "1 serving"}</small></div>
                      <button className="replace-food" onClick={() => openEditor(i, f)}>Swap</button>
                      <button className="remove-meal-food" onClick={() => removeFood(i, f.id)}><Trash2 size={13} /></button>
                    </div>
                  ))}
                  {!meal.is_flexible && editor?.dayIndex === selectedDay && editor?.mealIndex === i && (
                    <div className="meal-editor">
                      <select value={editor.foodId} onChange={e => setEditor({ ...editor, foodId: e.target.value })}>{foods.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
                      {swapSuggestions?.higher_protein?.length > 0 && (
                        <div className="quick-swaps">
                          <small className="muted">Smart swaps:</small>
                          {swapSuggestions.higher_protein.slice(0, 2).map(s => (
                            <button type="button" key={s.id} className="swap-chip" onClick={() => applyFood(s.id)}>{s.name} ({s.protein}g P)</button>
                          ))}
                        </div>
                      )}
                      <div className="meal-editor-actions"><label>Qty<input type="number" min="0.25" step="0.25" value={editor.quantity} onChange={e => setEditor({ ...editor, quantity: e.target.value })} /></label><button className="primary-btn" onClick={() => applyFood()} disabled={saving}>{editor.replaceId ? "SWAP" : "ADD"}</button><button className="secondary-btn" onClick={() => setEditor(null)}>CANCEL</button></div>
                    </div>
                  )}
                  <div className="meal-footer-actions">
                    <button className="text-btn" onClick={() => openEditor(i)}><Plus size={14} /> Add food</button>
                    {meal.foods.length > 0 && <button className="text-btn log-meal-btn" onClick={() => logMeal(meal)}><CalendarCheck size={14} /> Log meal</button>}
                  </div>
                </>
              )}
            </article>
          ))}
        </div>
      </> : <div className="empty-card"><CalendarDays /><h3>Create your first weekly meal plan</h3><p>Generate a personalized seven-day schedule using your nutrition targets and NumPy similarity scoring.</p><button className="primary-btn" onClick={generate} disabled={loading}>GENERATE 7-DAY PLAN</button></div>}
    </Page>
  );
}

function GroceryPage() {
  const { notify } = useUi();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ name: "", category: "Vegetables", quantity: 1, unit: "unit(s)" });

  const load = () => axios.get("/api/grocery").then(r => setItems(r.data)).catch(() => {});
  useEffect(() => { load(); }, []);

  const generateFromPlan = async () => {
    try {
      const { data } = await axios.post("/api/grocery/generate");
      setItems(data);
      notify(`Built shopping list with ${data.length} items.`);
    } catch (e) { notify(apiError(e), "error"); }
  };

  const addItem = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    try {
      await axios.post("/api/grocery", form);
      setForm({ ...form, name: "" });
      load();
      notify("Item added.");
    } catch (e) { notify(apiError(e), "error"); }
  };

  const toggle = async (item) => {
    await axios.put(`/api/grocery/${item.id}`, { checked: !item.checked });
    load();
  };
  const remove = async (item) => {
    await axios.delete(`/api/grocery/${item.id}`);
    load();
  };

  const grouped = items.reduce((acc, item) => {
    (acc[item.category] = acc[item.category] || []).push(item);
    return acc;
  }, {});

  return (
    <Page>
      <PageHeader
        eyebrow="SHOPPING LIST"
        title="Grocery List"
        description="Auto-aggregated from your 7-day meal plan, grouped by category."
        action={<button className="primary-btn" onClick={generateFromPlan}><Sparkles size={16} /> Generate from Plan</button>}
      />
      <form className="form-card grocery-add-form" onSubmit={addItem}>
        <input placeholder="Add item (e.g. Oats, Spinach)" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
        <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>{["Grains", "Pulses", "Vegetables", "Fruits", "Dairy", "Vegetarian", "Non-Vegetarian", "Dry Fruits", "Sprouts", "Other"].map(c => <option key={c}>{c}</option>)}</select>
        <input type="number" min="0.25" step="0.25" value={form.quantity} onChange={e => setForm({ ...form, quantity: Number(e.target.value) })} style={{ maxWidth: 90 }} />
        <button className="primary-btn" type="submit"><Plus size={16} /> Add</button>
      </form>
      {Object.keys(grouped).length ? (
        <div className="grocery-grid">
          {Object.entries(grouped).map(([cat, list]) => (
            <div className="form-card" key={cat}>
              <h3>{cat} ({list.length})</h3>
              {list.map(item => (
                <div className={`grocery-row ${item.checked ? "checked" : ""}`} key={item.id}>
                  <label className="grocery-check"><input type="checkbox" checked={item.checked} onChange={() => toggle(item)} /><span><b>{item.name}</b><small>{item.quantity} × {item.unit}</small></span></label>
                  <button className="remove-meal-food" onClick={() => remove(item)}><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : <div className="empty-card"><ShoppingCart /><h3>Your shopping list is empty</h3><p>Generate a 7-day meal plan and click "Generate from Plan" to populate it automatically.</p></div>}
    </Page>
  );
}

function ComparePage() {
  const [foods, setFoods] = useState([]);
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [result, setResult] = useState(null);
  const [swaps, setSwaps] = useState(null);

  useEffect(() => {
    axios.get("/api/foods").then(r => {
      setFoods(r.data);
      if (r.data[0]) setA(r.data[0].id);
      if (r.data[1]) setB(r.data[1].id);
    });
  }, []);

  const compare = async () => {
    if (!a || !b) return;
    try {
      const r = await axios.post("/api/foods/compare", { food_a: a, food_b: b });
      setResult(r.data);
      axios.get(`/api/foods/${a}/swaps`).then(s => setSwaps(s.data)).catch(() => {});
    } catch {}
  };
  useEffect(() => { if (a && b) compare(); }, [a, b]);

  const chartData = {
    labels: ["Calories (÷10)", "Protein", "Carbs", "Fat", "Fibre"],
    datasets: [
      { label: result?.first.name || "Food A", data: result ? [result.first.calories / 10, result.first.protein, result.first.carbohydrates, result.first.fat, result.first.fibre] : [], backgroundColor: "#718B4A" },
      { label: result?.second.name || "Food B", data: result ? [result.second.calories / 10, result.second.protein, result.second.carbohydrates, result.second.fat, result.second.fibre] : [], backgroundColor: "#F59E0B" },
    ],
  };

  return (
    <Page>
      <PageHeader eyebrow="NUTRIENT ANALYSIS" title="Compare Foods" description="Goal-aware comparison with smart alternative swaps." />
      <div className="compare-controls">
        <select value={a} onChange={e => setA(e.target.value)}>{foods.map(f => <option value={f.id} key={f.id}>{f.name}</option>)}</select>
        <span>VS</span>
        <select value={b} onChange={e => setB(e.target.value)}>{foods.map(f => <option value={f.id} key={f.id}>{f.name}</option>)}</select>
        <button className="primary-btn" onClick={compare}>COMPARE</button>
      </div>
      {result && <>
        <div className="comparison-grid">
          <div className="form-card"><h3>{result.first.name}</h3><img className="compare-image" src={result.first.image} alt={result.first.name} referrerPolicy="no-referrer" /><table><tbody>{[["Calories", "calories"], ["Protein", "protein"], ["Carbohydrates", "carbohydrates"], ["Fat", "fat"], ["Fibre", "fibre"]].map(([l, k]) => <tr key={k}><td>{l}</td><td>{result.first[k]}</td></tr>)}</tbody></table></div>
          <div className="form-card chart-card"><h3>Equal serving comparison</h3><Bar data={chartData} options={{ responsive: true, plugins: { legend: { labels: { color: "#F4F1E8" } } }, scales: { x: { ticks: { color: "#A6AE9E" } }, y: { ticks: { color: "#A6AE9E" } } } }} /><div className="better-match"><Check /> {result.better_match} better matches your {result.goal.toLowerCase()} goal.</div></div>
          <div className="form-card"><h3>{result.second.name}</h3><img className="compare-image" src={result.second.image} alt={result.second.name} referrerPolicy="no-referrer" /><table><tbody>{[["Calories", "calories"], ["Protein", "protein"], ["Carbohydrates", "carbohydrates"], ["Fat", "fat"], ["Fibre", "fibre"]].map(([l, k]) => <tr key={k}><td>{l}</td><td>{result.second[k]}</td></tr>)}</tbody></table></div>
        </div>
        {swaps && (
          <div className="form-card swaps-panel">
            <h3>Smart swaps for {swaps.source.name}</h3>
            <div className="swaps-grid">
              <div><h4 className="swap-heading">Higher Protein</h4>{swaps.higher_protein.slice(0, 3).map(f => <button key={f.id} className="swap-row-btn" onClick={() => setB(f.id)}><b>{f.name}</b><span>{f.protein}g P · {f.calories} kcal</span></button>)}</div>
              <div><h4 className="swap-heading">Lower Calorie</h4>{swaps.lower_calorie.slice(0, 3).map(f => <button key={f.id} className="swap-row-btn" onClick={() => setB(f.id)}><b>{f.name}</b><span>{f.calories} kcal · {f.protein}g P</span></button>)}</div>
            </div>
          </div>
        )}
      </>}
    </Page>
  );
}

function ProgressPage() {
  const { notify } = useUi();
  const [tab, setTab] = useState("daily");
  const [selectedDate, setSelectedDate] = useState(todayIso());
  const [daily, setDaily] = useState(null);
  const [weekly, setWeekly] = useState(null);
  const [monthly, setMonthly] = useState(null);
  const [weights, setWeights] = useState([]);
  const [newWeight, setNewWeight] = useState("");
  const [insights, setInsights] = useState(null);

  const loadDaily = useCallback(() => {
    axios.get("/api/progress/daily", { params: { date: selectedDate } }).then(r => setDaily(r.data)).catch(() => {});
  }, [selectedDate]);
  useEffect(() => { loadDaily(); }, [loadDaily]);

  useEffect(() => {
    axios.get("/api/progress/weekly").then(r => setWeekly(r.data)).catch(() => {});
    axios.get("/api/progress/monthly").then(r => setMonthly(r.data)).catch(() => {});
    axios.get("/api/weight").then(r => setWeights(r.data)).catch(() => {});
    axios.get("/api/progress/insights").then(r => setInsights(r.data)).catch(() => {});
  }, []);

  const addWeight = async (e) => {
    e.preventDefault();
    if (!newWeight) return;
    try {
      await axios.post("/api/weight", { weight: Number(newWeight), record_date: selectedDate });
      setNewWeight("");
      const r = await axios.get("/api/weight");
      setWeights(r.data);
      axios.get("/api/progress/insights").then(x => setInsights(x.data)).catch(() => {});
      notify("Weight logged!");
    } catch (err) { notify(apiError(err), "error"); }
  };
  const removeWeight = async (id) => {
    await axios.delete(`/api/weight/${id}`);
    setWeights(w => w.filter(x => x.id !== id));
  };

  const weeklyData = { labels: weekly?.labels || [], datasets: [{ label: "Calories", data: weekly?.calories || [], borderColor: "#F59E0B", backgroundColor: "rgba(245,158,11,.14)", fill: true, tension: 0.35 }] };
  const monthlyData = { labels: monthly?.labels || [], datasets: [{ label: "Calories", data: monthly?.calories || [], backgroundColor: "#718B4A", borderRadius: 4 }] };
  const weightData = { labels: weights.map(w => w.record_date), datasets: [{ label: "Weight (kg)", data: weights.map(w => w.weight), borderColor: "#A6B59A", backgroundColor: "rgba(166,181,154,.15)", fill: true, tension: 0.3 }] };

  return (
    <Page>
      <PageHeader
        eyebrow="YOUR JOURNEY"
        title="Progress"
        description="Track daily logs, weekly/monthly trends, streaks, and body weight."
        action={<button className="secondary-btn" onClick={() => downloadCsv("/api/progress/export", "smartdiet-progress.csv", notify)}><Download size={16} /> Export CSV</button>}
      />
      {insights && (
        <div className="insights-strip">
          <div className="insight-pill"><Flame size={17} /><div><b>{insights.streak_days} day(s)</b><span>Current streak</span></div></div>
          <div className="insight-pill"><CalendarCheck size={17} /><div><b>{insights.days_logged_week} / 7</b><span>Days logged</span></div></div>
          <div className="insight-pill"><Check size={17} /><div><b>{insights.on_target_days_week} day(s)</b><span>On target this week</span></div></div>
          <div className="insight-pill"><WeightIcon size={17} /><div><b>{insights.latest_weight ? `${insights.latest_weight} kg` : "—"}</b><span>Latest weight</span></div></div>
        </div>
      )}
      <div className="tabs">
        {[["daily", "Daily"], ["weekly", "Weekly"], ["monthly", "Monthly"], ["weight", "Weight Trend"]].map(([k, label]) => (
          <button key={k} className={tab === k ? "active" : ""} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      {tab === "daily" && (
        <div className="progress-layout">
          <div>
            <div className="log-slot-controls" style={{ marginBottom: 14 }}>
              <label className="muted" style={{ fontSize: 12 }}>Viewing date:</label>
              <input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} />
            </div>
            <div className="progress-metrics">
              {["calories", "protein", "carbohydrates", "fat", "fibre"].map(k => (
                <div className="progress-card" key={k}>
                  <div><span>{k === "calories" ? "Calories" : k[0].toUpperCase() + k.slice(1)}</span><b>{daily?.totals[k] || 0} / {daily?.target?.[k] || 0}{k === "calories" ? " kcal" : " g"}</b></div>
                  <div className="progress"><span style={{ width: `${Math.min(100, (daily?.totals[k] || 0) / (daily?.target?.[k] || 1) * 100)}%` }} /></div>
                </div>
              ))}
              <div className="progress-card">
                <div><span>Water</span><b>{daily?.water_l || 0} / {daily?.target?.water || 2.5} L</b></div>
                <div className="progress"><span style={{ width: `${Math.min(100, ((daily?.water_l || 0) / (daily?.target?.water || 2.5)) * 100)}%` }} /></div>
              </div>
            </div>
          </div>
          <div className="form-card">
            <h3>Food history ({selectedDate})</h3>
            {daily?.history?.length ? daily.history.map((f, i) => (
              <div className="history-row" key={i}><img src={f.image} alt={f.name} referrerPolicy="no-referrer" /><div><b>{f.name}</b><span>{f.meal_slot} · {f.serving_size}</span></div><strong>{f.calories} kcal</strong></div>
            )) : <div className="empty-card"><UtensilsCrossed /><p>No food logged on {selectedDate}.</p></div>}
          </div>
        </div>
      )}

      {tab === "weekly" && (
        <div className="weekly-grid">
          <div className="form-card chart-card wide-chart"><h3>Seven-day calorie intake</h3><Line data={weeklyData} options={{ responsive: true, plugins: { legend: { labels: { color: "#F4F1E8" } } }, scales: { x: { ticks: { color: "#A6AE9E" } }, y: { ticks: { color: "#A6AE9E" } } } }} /></div>
          <div className="form-card"><span className="eyebrow">WEEKLY AVERAGE</span><strong className="big-number">{weekly?.average || 0}<small> kcal/day</small></strong><p className="muted">Logged-day avg: {weekly?.logged_average || 0} kcal across {weekly?.days_logged || 0} day(s).</p></div>
        </div>
      )}

      {tab === "monthly" && (
        <div className="weekly-grid">
          <div className="form-card chart-card wide-chart"><h3>30-day calorie intake</h3><Bar data={monthlyData} options={{ responsive: true, plugins: { legend: { labels: { color: "#F4F1E8" } } }, scales: { x: { ticks: { color: "#A6AE9E", maxRotation: 45 } }, y: { ticks: { color: "#A6AE9E" } } } }} /></div>
          <div className="form-card"><span className="eyebrow">MONTHLY SUMMARY</span><strong className="big-number">{monthly?.logged_average || 0}<small> kcal/day</small></strong><p className="muted">Logged {monthly?.days_logged || 0} of 30 days.</p></div>
        </div>
      )}

      {tab === "weight" && (
        <div className="weekly-grid">
          <div className="form-card chart-card wide-chart">
            <h3>Weight trend (kg)</h3>
            {weights.length ? <Line data={weightData} options={{ responsive: true, plugins: { legend: { labels: { color: "#F4F1E8" } } }, scales: { x: { ticks: { color: "#A6AE9E" } }, y: { ticks: { color: "#A6AE9E" } } } }} /> : <p className="muted">Log your weight on the right to start tracking your trend.</p>}
          </div>
          <div className="form-card">
            <h3>Log weight</h3>
            <form onSubmit={addWeight} className="weight-form">
              <input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} />
              <input type="number" step="0.1" min="20" max="300" placeholder="Weight in kg" value={newWeight} onChange={e => setNewWeight(e.target.value)} />
              <button className="primary-btn wide" type="submit">SAVE WEIGHT</button>
            </form>
            <div className="weight-list">
              {weights.slice().reverse().slice(0, 6).map(w => (
                <div className="weight-row" key={w.id}><span>{w.record_date}</span><b>{w.weight} kg</b><button className="remove-meal-food" onClick={() => removeWeight(w.id)}><Trash2 size={13} /></button></div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Page>
  );
}

function FlexiblePage() {
  const { notify } = useUi();
  const [foods, setFoods] = useState([]);
  const [history, setHistory] = useState([]);
  const [form, setForm] = useState({ day: "Saturday", meal_name: "Lunch", food_id: "", quantity: 1, custom_name: "" });
  const [result, setResult] = useState(null);

  useEffect(() => {
    axios.get("/api/foods").then(r => setFoods(r.data)).catch(() => {});
    axios.get("/api/flexible-meals").then(r => setHistory(r.data)).catch(() => {});
  }, []);

  const save = async () => {
    try {
      const r = await axios.post("/api/flexible-meals", { ...form, food_id: form.food_id || null, quantity: Number(form.quantity) });
      setResult(r.data);
      notify("Flexible meal saved.");
      axios.get("/api/flexible-meals").then(x => setHistory(x.data)).catch(() => {});
    } catch (e) { notify(apiError(e), "error"); }
  };

  return (
    <Page>
      <PageHeader eyebrow="FLEXIBILITY WITHOUT GUILT" title="Flexible Meal Day" description="Make room for a favourite meal while staying aware of the day's impact." />
      <div className="flex-layout">
        <div className="form-card">
          <div className="fields">
            <label>Preferred day<select value={form.day} onChange={e => setForm({ ...form, day: e.target.value })}>{["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map(d => <option key={d}>{d}</option>)}</select></label>
            <label>Favourite meal<select value={form.meal_name} onChange={e => setForm({ ...form, meal_name: e.target.value })}>{["Breakfast", "Mid-morning snack", "Lunch", "Evening snack", "Dinner"].map(d => <option key={d}>{d}</option>)}</select></label>
            <label>Choose from database<select value={form.food_id} onChange={e => setForm({ ...form, food_id: e.target.value })}><option value="">Custom food</option>{foods.map(f => <option value={f.id} key={f.id}>{f.name}</option>)}</select></label>
            <label>Custom food name<input value={form.custom_name} onChange={e => setForm({ ...form, custom_name: e.target.value })} placeholder="Optional" /></label>
            <label>Serving quantity<input type="number" min="0.25" step="0.25" value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} /></label>
          </div>
          <button className="primary-btn wide" onClick={save}>CALCULATE & SAVE <ChevronRight size={18} /></button>
        </div>
        <div className="form-card impact-card">
          <HeartPulse /><h3>Meal impact</h3>
          {result ? <><strong>{result.calories} kcal</strong><p>{result.message}</p></> : <p className="muted">Choose a meal to view its nutritional impact.</p>}
          {history.length > 0 && (
            <div className="weight-list" style={{ width: "100%", textAlign: "left" }}>
              <h4 style={{ marginTop: 18, marginBottom: 8 }}>Recent flexible meals</h4>
              {history.slice(0, 4).map(h => <div className="weight-row" key={h.id}><span>{h.day} · {h.meal_name}</span><b>{h.custom_name || "Database food"} ({h.calories} kcal)</b></div>)}
            </div>
          )}
        </div>
      </div>
    </Page>
  );
}

function FeedbackPage() {
  const { notify } = useUi();
  const [comfort, setComfort] = useState("Yes");
  const [reason, setReason] = useState("");
  const submit = async () => {
    try {
      await axios.post("/api/feedback", { comfort, reason });
      notify("Feedback saved. Thank you!");
    } catch (e) { notify(apiError(e), "error"); }
  };
  return (
    <Page>
      <PageHeader eyebrow="PLAN FEEDBACK" title="How is your diet plan working?" description="Your feedback helps keep the plan realistic and personal." />
      <div className="feedback-grid">
        {["Yes, I am comfortable with this diet.", "Partially, I need some changes.", "No, this diet is not working for me."].map((x, i) => (
          <button key={x} onClick={() => setComfort(["Yes", "Partially", "No"][i])} className={comfort === ["Yes", "Partially", "No"][i] ? "active" : ""}>
            <span>{i === 0 ? <Check /> : <Activity />}</span><strong>{x}</strong>
          </button>
        ))}
        {comfort !== "Yes" && (
          <div className="form-card span-all"><h3>What needs to change?</h3><div className="reason-grid">{["I do not like the selected foods", "I feel hungry frequently", "Meal timings are difficult", "I need more food variety", "I am unable to follow the plan", "Other"].map(r => <button key={r} onClick={() => setReason(r)} className={reason === r ? "selected" : ""}>{r}</button>)}</div></div>
        )}
      </div>
      <button className="primary-btn" onClick={submit}>SAVE FEEDBACK <ChevronRight size={18} /></button>
    </Page>
  );
}

function HomePage() {
  const { user } = useAuth();
  const { notify } = useUi();
  const [profile, setProfile] = useState(null);
  const [target, setTarget] = useState(null);
  const [daily, setDaily] = useState(null);
  const [insights, setInsights] = useState(null);
  const [recs, setRecs] = useState([]);

  const refresh = useCallback(() => {
    axios.get("/api/progress/daily").then(r => setDaily(r.data)).catch(() => {});
    axios.get("/api/progress/insights").then(r => setInsights(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    axios.get("/api/profile").then(r => setProfile(r.data)).catch(() => {});
    axios.get("/api/nutrition/targets").then(r => setTarget(r.data)).catch(() => {});
    axios.post("/api/recommendations", { focus: "balanced" }).then(r => setRecs(r.data.items || [])).catch(() => {});
    refresh();
  }, [refresh]);

  const adjustWater = async (delta) => {
    try {
      await axios.post("/api/water", { delta_l: delta, date: todayIso() });
      refresh();
    } catch (e) { notify(apiError(e), "error"); }
  };

  const totals = daily?.totals || {};
  const calorieTarget = target?.calories || 0;
  const waterL = insights?.water_today_l ?? daily?.water_l ?? 0;
  const waterTarget = insights?.water_target_l ?? target?.water ?? 2.5;

  return (
    <Page>
      <PageHeader
        eyebrow={new Date().toLocaleDateString("en-IN", { weekday: "long", month: "long", day: "numeric" })}
        title={`Welcome back, ${user?.name?.split(" ")[0] || "Friend"}`}
        description="Here is your personalized daily nutrition snapshot."
        action={<NavLink className="primary-btn" to="/discover"><Utensils size={16} /> Log Food</NavLink>}
      />

      {insights && (
        <div className="insights-strip">
          <div className="insight-pill"><Flame size={17} /><div><b>{insights.streak_days} day(s)</b><span>Logging streak</span></div></div>
          <div className="insight-pill"><CalendarCheck size={17} /><div><b>{insights.days_logged_week} / 7</b><span>Days logged</span></div></div>
          <div className="insight-pill"><Droplets size={17} /><div><b>{waterL} / {waterTarget} L</b><span>Hydration today</span></div></div>
          <div className="insight-pill"><WeightIcon size={17} /><div><b>{insights.latest_weight ? `${insights.latest_weight} kg` : "—"}</b><span>Current weight</span></div></div>
        </div>
      )}

      <div className="home-grid">
        <div className="hero-card hero-ring-card">
          <div>
            <span>TODAY'S CALORIES</span>
            <p className="hero-remaining">{Math.max(0, Math.round(calorieTarget - (totals.calories || 0)))} kcal remaining</p>
            <p className="muted" style={{ fontSize: 12 }}>{profile?.goal || "Maintenance"} · {profile?.dietary_type || "Personal"}</p>
          </div>
          <CalorieRing current={totals.calories || 0} target={calorieTarget} />
        </div>

        <div className="form-card quick-card">
          <span className="eyebrow">HYDRATION</span>
          <h3>{waterL} / {waterTarget} L</h3>
          <div className="progress"><span style={{ width: `${Math.min(100, (waterL / Math.max(0.1, waterTarget)) * 100)}%` }} /></div>
          <div className="water-btns" style={{ marginTop: 18 }}>
            <button className="secondary-btn" onClick={() => adjustWater(-0.25)}>-0.25L</button>
            <button className="primary-btn" onClick={() => adjustWater(0.25)}>+0.25L</button>
          </div>
        </div>

        <div className="form-card quick-card">
          <span className="eyebrow">QUICK ACTIONS</span>
          <h3>{target?.status === "confirmed" ? "Plan confirmed" : "Plan needs review"}</h3>
          <p className="muted" style={{ fontSize: 13 }}>Jump straight to your meal plan or shopping list.</p>
          <div className="quick-links">
            <NavLink className="text-link" to="/planner">MEAL PLANNER <ChevronRight size={14} /></NavLink>
            <NavLink className="text-link" to="/grocery">GROCERY LIST <ChevronRight size={14} /></NavLink>
          </div>
        </div>

        <div className="form-card home-macros">
          <h3>Macronutrients</h3>
          {[["Protein", "protein"], ["Carbohydrates", "carbohydrates"], ["Fat", "fat"], ["Fibre", "fibre"]].map(([label, key]) => (
            <div className="macro-progress" key={key}>
              <div><span>{label}</span><b>{totals[key] || 0} / {Math.round(target?.[key] || 0)} g</b></div>
              <div className="progress"><span style={{ width: `${Math.min(100, (totals[key] || 0) / (target?.[key] || 1) * 100)}%` }} /></div>
            </div>
          ))}
        </div>

        <div className="form-card home-recs">
          <h3>Recommended for you</h3>
          {recs.length ? recs.slice(0, 4).map(r => (
            <div className="recommend-row" key={r.food.id}>
              <img src={r.food.image} alt={r.food.name} referrerPolicy="no-referrer" />
              <div><b>{r.food.name}</b><span>{r.food.calories} kcal · {r.food.protein}g protein · {Math.round(r.weighted_score * 100)}% match</span></div>
              <NavLink to="/discover"><ChevronRight /></NavLink>
            </div>
          )) : <div className="empty-card"><UtensilsCrossed /><p>Approve your nutrition plan in Nutrition to unlock recommendations.</p></div>}
        </div>
      </div>
    </Page>
  );
}

function SettingsPage() {
  const { logout } = useAuth();
  const { notify, askConfirm } = useUi();
  const navigate = useNavigate();
  const [password, setPassword] = useState({ password: "", confirm: "" });

  const savePassword = async () => {
    if (password.password.length < 8) return notify("Password must be at least 8 characters.", "error");
    if (password.password !== password.confirm) return notify("Passwords do not match.", "error");
    try {
      const r = await axios.put("/api/auth/password", { password: password.password });
      setPassword({ password: "", confirm: "" });
      notify(r.data.message);
    } catch (e) { notify(apiError(e), "error"); }
  };

  const deleteAccount = async () => {
    const ok = await askConfirm("Delete account?", "This permanently removes your account and all saved nutrition data.", "Delete account");
    if (!ok) return;
    try {
      await axios.delete("/api/auth/account");
      logout();
      notify("Account deleted.");
      navigate("/");
    } catch (e) { notify(apiError(e), "error"); }
  };

  return (
    <Page>
      <PageHeader eyebrow="ACCOUNT" title="Settings" description="Manage account security and preferences." />
      <div className="settings-grid">
        <div className="form-card"><h3>Account security</h3><label>New password<input type="password" value={password.password} onChange={e => setPassword({ ...password, password: e.target.value })} /></label><label>Confirm password<input type="password" value={password.confirm} onChange={e => setPassword({ ...password, confirm: e.target.value })} /></label><button className="secondary-btn" onClick={savePassword}>CHANGE PASSWORD</button></div>
        <div className="form-card"><h3>Notifications</h3><label className="toggle-row"><span>Meal reminders</span><input type="checkbox" defaultChecked /></label><label className="toggle-row"><span>Weekly progress</span><input type="checkbox" defaultChecked /></label></div>
        <div className="form-card danger-card"><h3>Account actions</h3><button className="secondary-btn" onClick={() => { logout(); navigate("/"); }}>LOGOUT</button><button className="danger-btn" onClick={deleteAccount}>DELETE ACCOUNT</button></div>
      </div>
    </Page>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/get-started" element={<AuthChoice />} />
      <Route path="/register" element={<AuthForm mode="register" />} />
      <Route path="/login" element={<AuthForm mode="login" />} />
      <Route path="/home" element={<Protected><Layout><HomePage /></Layout></Protected>} />
      <Route path="/profile" element={<Protected><Layout><ProfilePage /></Layout></Protected>} />
      <Route path="/nutrition" element={<Protected><Layout><NutritionPage /></Layout></Protected>} />
      <Route path="/discover" element={<Protected><Layout><DiscoverPage /></Layout></Protected>} />
      <Route path="/planner" element={<Protected><Layout><PlannerPage /></Layout></Protected>} />
      <Route path="/grocery" element={<Protected><Layout><GroceryPage /></Layout></Protected>} />
      <Route path="/compare" element={<Protected><Layout><ComparePage /></Layout></Protected>} />
      <Route path="/progress" element={<Protected><Layout><ProgressPage /></Layout></Protected>} />
      <Route path="/flexible" element={<Protected><Layout><FlexiblePage /></Layout></Protected>} />
      <Route path="/feedback" element={<Protected><Layout><FeedbackPage /></Layout></Protected>} />
      <Route path="/settings" element={<Protected><Layout><SettingsPage /></Layout></Protected>} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <UiProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </UiProvider>
    </AuthProvider>
  );
}
