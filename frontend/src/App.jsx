import { useEffect, useState, createContext, useContext } from "react";
import { BrowserRouter, Routes, Route, Navigate, NavLink, useNavigate } from "react-router-dom";
import axios from "axios";
import {
  Home, UserRound, Activity, UtensilsCrossed, CalendarDays, Scale,
  TrendingUp, Settings, LogOut, Menu, X, Search, Plus, Minus,
  Trash2, Check, AlertCircle, HeartPulse, ChevronRight, Droplets
} from "lucide-react";
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, ArcElement, Tooltip, Legend, Filler
} from "chart.js";
import { Line, Bar, Doughnut } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Tooltip, Legend, Filler);

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
axios.defaults.baseURL = API;

const AuthContext = createContext(null);
function AuthProvider({ children }) {
  const [token, setToken] = useState(localStorage.getItem("smartdiet_token"));
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem("smartdiet_user") || "null"));
  useEffect(() => {
    axios.defaults.headers.common.Authorization = token ? `Bearer ${token}` : "";
  }, [token]);
  const login = (data) => {
    localStorage.setItem("smartdiet_token", data.token);
    localStorage.setItem("smartdiet_user", JSON.stringify(data.user));
    setToken(data.token); setUser(data.user);
  };
  const logout = () => {
    localStorage.removeItem("smartdiet_token"); localStorage.removeItem("smartdiet_user");
    setToken(null); setUser(null);
  };
  return <AuthContext.Provider value={{ token, user, login, logout }}>{children}</AuthContext.Provider>;
}
const useAuth = () => useContext(AuthContext);

function apiError(error, fallback = "Something went wrong.") {
  return error?.response?.data?.message || fallback;
}

function Landing() {
  const navigate = useNavigate();
  return (
    <main className="landing">
      <nav className="landing-nav"><Brand /><span className="nav-tag">Personal nutrition, thoughtfully designed</span></nav>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">SMART NUTRITION PLATFORM</span>
          <h1>Eat Smart.<br/><em>Live Healthy.</em><br/>Stay Balanced.</h1>
          <p>Your personal nutrition companion. Discover healthy foods, receive personalized diet plans and track your nutrition every day.</p>
          <button className="primary-btn" onClick={() => navigate("/get-started")}>GET STARTED <ChevronRight size={18}/></button>
        </div>
        <div className="hero-visual">
          <div className="orbit orbit-one"></div><div className="orbit orbit-two"></div>
          <img src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1000&q=88" alt="Healthy balanced meal"/>
          <div className="floating-stat top"><HeartPulse size={19}/><div><b>Personalized</b><span>for your goals</span></div></div>
          <div className="floating-stat bottom"><Activity size={19}/><div><b>Balanced plan</b><span>made for every day</span></div></div>
        </div>
      </section>
    </main>
  );
}

function Brand({ compact=false }) {
  return <div className="brand"><span className="brand-mark"><UtensilsCrossed size={compact ? 17 : 20}/></span>{!compact && <span>Smart<span>Diet</span></span>}</div>;
}

function AuthChoice() {
  const navigate = useNavigate();
  return <main className="auth-shell"><div className="auth-aside"><Brand/><h2>Good health starts with a smart choice.</h2><p>Build a plan that understands your body, goals and preferences.</p></div><section className="auth-choice"><span className="eyebrow">WELCOME TO SMARTDIET</span><h1>How would you like to begin?</h1><div className="choice-grid">
    <button onClick={() => navigate("/register")}><span className="choice-icon"><Plus/></span><strong>Registration</strong><small>Create a new account</small><ChevronRight/></button>
    <button onClick={() => navigate("/login")}><span className="choice-icon"><UserRound/></span><strong>Login</strong><small>Continue to your plan</small><ChevronRight/></button>
  </div></section></main>;
}

function AuthForm({ mode }) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({name:"", email:"", password:"", confirm:""});
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setError("");
    if (mode === "register") {
      if (!form.name.trim()) return setError("Name cannot be empty.");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) return setError("Enter a valid email address.");
      if (form.password.length < 8) return setError("Password must be at least 8 characters.");
      if (form.password !== form.confirm) return setError("Passwords do not match.");
    }
    setBusy(true);
    try {
      const endpoint = mode === "register" ? "/api/auth/signup" : "/api/auth/login";
      const payload = mode === "register" ? {name:form.name,email:form.email,password:form.password} : {email:form.email,password:form.password};
      const {data} = await axios.post(endpoint, payload);
      login(data);
      navigate(mode === "register" ? "/profile" : "/home");
    } catch (err) { setError(apiError(err)); } finally { setBusy(false); }
  };
  return <main className="auth-shell"><div className="auth-aside"><Brand/><h2>{mode==="register"?"Start your healthier routine today.":"Welcome back to your plan."}</h2></div><section className="auth-form-wrap"><form className="auth-form" onSubmit={submit}>
    <span className="eyebrow">{mode==="register"?"CREATE ACCOUNT":"WELCOME BACK"}</span><h1>{mode==="register"?"Join SmartDiet":"Sign in"}</h1>
    {error && <div className="alert"><AlertCircle size={17}/>{error}</div>}
    {mode==="register" && <label>Full name<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Your full name"/></label>}
    <label>Email address<input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} placeholder="example@gmail.com"/></label>
    <label>Password<input type="password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} placeholder="At least 8 characters"/></label>
    {mode==="register" && <label>Confirm password<input type="password" value={form.confirm} onChange={e=>setForm({...form,confirm:e.target.value})} placeholder="Repeat your password"/></label>}
    <button className="primary-btn wide" disabled={busy}>{busy?"Please wait...":mode==="register"?"CREATE ACCOUNT":"LOGIN"} <ChevronRight size={18}/></button>
    <button type="button" className="text-btn" onClick={()=>navigate(mode==="register"?"/login":"/register")}>{mode==="register"?"Already have an account? Login":"New here? Create an account"}</button>
  </form></section></main>;
}

function Protected({ children }) {
  const { token } = useAuth();
  return token ? children : <Navigate to="/login" replace />;
}

const navItems = [
  ["/home","Home",Home],[ "/profile","My Profile",UserRound],[ "/nutrition","Nutrition",Activity],
  ["/discover","Discover Foods",UtensilsCrossed],[ "/planner","Meal Planner",CalendarDays],
  ["/compare","Compare Foods",Scale],[ "/progress","Progress",TrendingUp],[ "/settings","Settings",Settings]
];
function Layout({ children }) {
  const { user, logout } = useAuth();
  const [open,setOpen]=useState(false);
  const navigate=useNavigate();
  const signOut=()=>{logout();navigate("/");};
  return <div className="app-shell">
    <aside className={`sidebar ${open?"open":""}`}><div className="sidebar-head"><Brand/><button className="mobile-close" onClick={()=>setOpen(false)}><X/></button></div>
      <nav>{navItems.map(([to,label,Icon])=><NavLink key={to} to={to} onClick={()=>setOpen(false)} className={({isActive})=>isActive?"active":""}><Icon size={19}/><span>{label}</span></NavLink>)}</nav>
      <button className="logout" onClick={signOut}><LogOut size={19}/><span>Logout</span></button>
    </aside>
    {open && <div className="overlay" onClick={()=>setOpen(false)}/>}
    <main className="workspace"><header className="topbar"><button className="menu-btn" onClick={()=>setOpen(true)}><Menu/></button><div className="topbar-profile"><div className="avatar">{(user?.name||"U").charAt(0).toUpperCase()}</div><div><strong>{user?.name}</strong><span>SmartDiet member</span></div></div></header>{children}</main>
  </div>;
}

function PageHeader({eyebrow,title,description,action}) {
  return <div className="page-header"><div>{eyebrow&&<span className="eyebrow">{eyebrow}</span>}<h1>{title}</h1>{description&&<p>{description}</p>}</div>{action}</div>;
}

function ProfilePage() {
  const [form,setForm]=useState({name:"",age:30,height:170,weight:70,gender:"Prefer not to specify",activity:"Moderately Active",dietary_type:"Vegetarian",goal:"Maintenance",allergies:"",dislikes:""});
  const [message,setMessage]=useState("");
  useEffect(()=>{axios.get("/api/profile").then(r=>{
    const p=r.data;setForm({...p,allergies:(p.allergies||[]).join(", "),dislikes:(p.dislikes||[]).join(", ")});
  }).catch(()=>{})},[]);
  const save=async(e)=>{e.preventDefault();try{const payload={...form,age:Number(form.age),height:Number(form.height),weight:Number(form.weight),allergies:form.allergies.split(",").map(x=>x.trim()).filter(Boolean),dislikes:form.dislikes.split(",").map(x=>x.trim()).filter(Boolean)};await axios.put("/api/profile",payload);setMessage("Profile saved successfully.");}catch(err){setMessage(apiError(err));}};
  const set=k=>e=>setForm({...form,[k]:e.target.value});
  return <Page><PageHeader eyebrow="PERSONAL DETAILS" title="My Profile" description="Keep your information up to date for accurate recommendations."/><form className="profile-grid" onSubmit={save}>
    {message&&<div className="success-message"><Check size={18}/>{message}</div>}
    <div className="form-card span-two"><h3>About you</h3><div className="fields"><label>Name<input value={form.name||""} onChange={set("name")}/></label><label>Age<input type="number" value={form.age||""} onChange={set("age")}/></label><label>Height (cm)<input type="number" value={form.height||""} onChange={set("height")}/></label><label>Weight (kg)<input type="number" value={form.weight||""} onChange={set("weight")}/></label></div></div>
    <div className="form-card"><h3>Fitness profile</h3><label>Gender<select value={form.gender} onChange={set("gender")}><option>Male</option><option>Female</option><option>Prefer not to specify</option></select></label><label>Activity level<select value={form.activity} onChange={set("activity")}><option>Sedentary</option><option>Lightly Active</option><option>Moderately Active</option><option>Very Active</option></select></label><label>Current goal<select value={form.goal} onChange={set("goal")}><option>Weight Loss</option><option>Maintenance</option><option>Weight Gain</option></select></label></div>
    <div className="form-card"><h3>Diet preferences</h3><label>Dietary preference<select value={form.dietary_type} onChange={set("dietary_type")}><option>Vegetarian</option><option>Non-Vegetarian</option><option>Eggetarian</option><option>Vegan</option></select></label><label>Allergies<input value={form.allergies||""} onChange={set("allergies")} placeholder="Milk, Peanuts"/></label><label>Food dislikes<input value={form.dislikes||""} onChange={set("dislikes")} placeholder="Dal, Mushrooms"/></label></div>
    <button className="primary-btn span-two" type="submit">SAVE DETAILS <ChevronRight size={18}/></button>
  </form></Page>;
}

function Page({children}) {return <div className="page">{children}</div>;}

function NutritionPage() {
  const [profile,setProfile]=useState({age:30,height:170,weight:70,gender:"Prefer not to specify",activity:"Moderately Active",goal:"Maintenance"});
  const [estimate,setEstimate]=useState(null); const [approved,setApproved]=useState(false); const [message,setMessage]=useState("");
  useEffect(()=>{axios.get("/api/profile").then(r=>setProfile(r.data)).catch(()=>{});axios.get("/api/nutrition/targets").then(r=>{setEstimate(r.data);setApproved(r.data.status==="confirmed")}).catch(()=>{})},[]);
  const calculate=async()=>{try{const {data}=await axios.post("/api/nutrition/calculate",profile);setEstimate(data);setApproved(false);}catch(e){setMessage(apiError(e));}};
  const approve=async(agree)=>{try{const {data}=await axios.post("/api/nutrition/approve",{agree});setApproved(data.status==="confirmed");setMessage(data.status==="confirmed"?"Your nutrition plan is approved.":"You can adjust the plan and recalculate.");}catch(e){setMessage(apiError(e));}};
  const set=k=>e=>setProfile({...profile,[k]:k==="age"||k==="height"||k==="weight"?Number(e.target.value):e.target.value});
  return <Page><PageHeader eyebrow="DAILY ESTIMATES" title="Nutrition" description="Real calculations based on your profile and selected goal."/><div className="nutrition-layout">
    <div className="form-card nutrition-form"><h3>Your Details</h3><p className="muted">Update these in your profile whenever you need.</p><div className="fields">
      <label>Age<input type="number" value={profile.age||""} onChange={set("age")}/></label><label>Height (cm)<input type="number" value={profile.height||""} onChange={set("height")}/></label><label>Weight (kg)<input type="number" value={profile.weight||""} onChange={set("weight")}/></label><label>Gender for BMR<select value={profile.gender} onChange={set("gender")}><option>Male</option><option>Female</option><option>Prefer not to specify</option></select></label><label>Activity level<select value={profile.activity} onChange={set("activity")}><option>Sedentary</option><option>Lightly Active</option><option>Moderately Active</option><option>Very Active</option></select></label>
    </div><h3 className="goal-title">Fitness goal</h3><div className="goal-options">{["Weight Loss","Maintenance","Weight Gain"].map(g=><button type="button" key={g} onClick={()=>setProfile({...profile,goal:g})} className={profile.goal===g?"selected":""}>{g}</button>)}</div><button className="primary-btn wide" onClick={calculate}>CALCULATE MY ESTIMATES <ChevronRight size={18}/></button></div>
    <div className="estimate-area">{!estimate?<div className="empty-card"><Activity/><h3>Your estimates will appear here</h3><p>Enter your details and calculate a personalized plan.</p></div>:<><div className="metric-grid">
      <Metric label="BMI" value={estimate.bmi} unit="" sub={estimate.bmi_category||"Calculated"} accent/><Metric label="DAILY ENERGY" value={estimate.calories} unit="kcal"/><Metric label="PROTEIN" value={estimate.protein} unit="g/day"/><Metric label="CARBS" value={estimate.carbohydrates} unit="g/day"/><Metric label="FAT" value={estimate.fat} unit="g/day"/><Metric label="WATER" value={estimate.water} unit="L/day"/></div>
      <div className="approval-card"><div><h3>Do you agree with your personalized nutrition plan?</h3><p>These estimates are general guidance, not medical prescriptions.</p></div><div className="approval-actions"><button className="primary-btn" onClick={()=>approve(true)}><Check size={17}/> I AGREE</button><button className="secondary-btn" onClick={()=>approve(false)}>I WANT TO CHANGE</button></div></div>{approved&&<div className="success-message"><Check/> Plan confirmed. Food discovery is now available.</div>}{message&&<div className="info-message">{message}</div>}</>}
    </div>
  </div></Page>;
}
function Metric({label,value,unit,sub,accent}) {return <div className={`metric-card ${accent?"accent":""}`}><span>{label}</span><strong>{value}<small>{unit}</small></strong>{sub&&<em>{sub}</em>}</div>;}

function DiscoverPage() {
  const [mode,setMode]=useState("smart"); const [foods,setFoods]=useState([]); const [categories,setCategories]=useState([]); const [category,setCategory]=useState(""); const [search,setSearch]=useState(""); const [selection,setSelection]=useState({items:[],totals:{}}); const [recommendations,setRecommendations]=useState([]); const [error,setError]=useState("");
  const load=()=>axios.get("/api/selections/daily").then(r=>setSelection(r.data)).catch(()=>{});
  useEffect(()=>{load();axios.get("/api/foods/categories").then(r=>setCategories(r.data)).catch(()=>{});},[]);
  useEffect(()=>{const params={};if(category)params.category=category;if(search)params.search=search;axios.get("/api/foods",{params}).then(r=>setFoods(r.data)).catch(e=>setError(apiError(e)));},[category,search]);
  const smart=async()=>{setMode("smart");try{const r=await axios.post("/api/recommendations");setRecommendations(r.data.items);}catch(e){setError(apiError(e));}};
  const add=async(food)=>{try{await axios.post("/api/selections",{food_id:food.id,quantity:1});load();}catch(e){setError(apiError(e));}};
  const update=async(item,quantity)=>{await axios.put(`/api/selections/${item.selection_id}`,{quantity});load();};
  const remove=async(item)=>{await axios.delete(`/api/selections/${item.selection_id}`);load();};
  const list=mode==="smart" ? recommendations.map(r=>r.food).map((f,i)=>({...f,_score:recommendations[i]})) : foods;
  return <Page><PageHeader eyebrow="FOOD DISCOVERY" title="Discover Foods" description="Choose foods that fit your plan and preferences."/><div className="discover-layout"><div className="discover-main">
    <div className="mode-switch"><button className={mode==="smart"?"active":""} onClick={smart}>SmartDiet Recommendations</button><button className={mode==="manual"?"active":""} onClick={()=>setMode("manual")}>Choose Your Own Foods</button></div>
    {error&&<div className="alert">{error}</div>}
    {mode==="manual"&&<><div className="food-tools"><label className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search foods"/></label><select value={category} onChange={e=>setCategory(e.target.value)}><option value="">All categories</option>{categories.map(c=><option key={c.name}>{c.name}</option>)}</select></div></>}
    {mode==="smart"&&recommendations.length===0&&<div className="empty-card"><UtensilsCrossed/><h3>Ready for smarter suggestions</h3><p>Load recommendations based on your approved nutrition plan.</p><button className="primary-btn" onClick={smart}>SHOW RECOMMENDATIONS</button></div>}
    <div className="food-grid">{list.map(food=><article className="food-card" key={food.id}><div className="food-image"><img src={food.image||"https://images.unsplash.com/photo-1547592180-85f173990554"} alt={food.name}/>{food._score&&<span className="score">{Math.round(food._score.weighted_score*100)}% match</span>}</div><div className="food-info"><h3>{food.name}</h3><p>{food.serving_size}</p><div className="macro-row"><span><b>{food.calories}</b> kcal</span><span><b>{food.protein}</b> P</span><span><b>{food.carbohydrates}</b> C</span><span><b>{food.fat}</b> F</span></div>{food._score&&<small className="recommendation-reason">{food._score.explanation}</small>}<button onClick={()=>add(food)}><Plus size={16}/> ADD TO TODAY'S SELECTION</button></div></article>)}</div>
  </div><Tracker selection={selection} update={update} remove={remove}/></div></Page>;
}

function Tracker({selection,update,remove}) {
  return <aside className="tracker"><div className="tracker-title"><div><span>YOUR PLAN</span><h3>Today's Nutrition</h3></div><Droplets size={20}/></div>
    {["calories","protein","carbohydrates","fat","fibre"].map(k=><div className="tracker-row" key={k}><div><span>{k==="calories"?"Calories":k==="carbohydrates"?"Carbs":k[0].toUpperCase()+k.slice(1)}</span><b>{selection.totals[k]||0}{k==="calories"?" kcal":" g"}</b></div><div className="progress"><span style={{width:`${Math.min(100,(selection.totals[k]||0)/({calories:2300,protein:90,carbohydrates:300,fat:70,fibre:30}[k])*100)}%`}}/></div></div>)}
    <div className="selected-list"><h4>Selected foods</h4>{selection.items.length===0?<p className="muted">No foods selected yet.</p>:selection.items.map(item=><div className="selected-item" key={item.selection_id}><div><b>{item.name}</b><span>{item.calories} kcal</span></div><div className="quantity"><button onClick={()=>update(item,Math.max(.25,item.quantity-.25))}><Minus size={13}/></button><span>{item.quantity}×</span><button onClick={()=>update(item,item.quantity+.25)}><Plus size={13}/></button><button className="remove" onClick={()=>remove(item)}><Trash2 size={13}/></button></div></div>)}</div>
  </aside>;
}

function PlannerPage() {
  const [plan,setPlan]=useState(null);
  const [planId,setPlanId]=useState(null);
  const [loading,setLoading]=useState(false);
  const [saving,setSaving]=useState(false);
  const [foods,setFoods]=useState([]);
  const [editor,setEditor]=useState(null);
  const [selectedDay,setSelectedDay]=useState(0);
  const [message,setMessage]=useState("");
  const daysOfWeek=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
  const flexChoices=["Single burger, no combo","Two pizza slices with a side salad","One dessert portion","A favourite treat of my choice"];

  useEffect(()=>{
    axios.get("/api/diet/plans").then(r=>{
      if(r.data[0]){
        setPlanId(r.data[0].id);
        setPlan(r.data[0].plan_data);
      }
    }).catch(()=>{});
    axios.get("/api/foods").then(r=>setFoods(r.data)).catch(()=>{});
  },[]);

  const generate=async()=>{
    setLoading(true); setMessage("");
    try{
      const r=await axios.post("/api/diet/generate",{flexible_day:"Saturday"});
      setPlanId(r.data.id);
      setPlan({days:r.data.days,flexible_meal_day:r.data.flexible_meal_day,flexible_meal_guidance:r.data.flexible_meal_guidance});
      setSelectedDay(0);
      setMessage("Meal plan generated successfully.");
    }catch(e){setMessage(apiError(e,"Could not generate a meal plan."));}
    finally{setLoading(false);}
  };

  const savePlan=async(nextPlan)=>{
    if(!planId) return;
    setSaving(true); setMessage("");
    try{
      await axios.put(`/api/diet/plans/${planId}`,{plan_data:nextPlan});
      setPlan(nextPlan);
      setMessage("Meal plan saved.");
    }catch(e){setMessage(apiError(e,"Could not save the meal plan."));}
    finally{setSaving(false);}
  };

  const openEditor=(mealIndex,replaceFood=null)=>{
    setEditor({
      dayIndex:selectedDay,
      mealIndex,
      replaceId:replaceFood?.id||null,
      foodId:replaceFood?.id ? String(replaceFood.id) : (foods[0]?.id ? String(foods[0].id) : ""),
      quantity:replaceFood?.quantity||1
    });
  };

  const applyFood=()=>{
    if(!editor || !editor.foodId || !plan) return;
    const food=foods.find(f=>String(f.id)==String(editor.foodId));
    if(!food) return;
    const quantity=Math.max(.25,Number(editor.quantity)||1);
    const next=structuredClone(plan);
    const meal=next.days[editor.dayIndex].meals[editor.mealIndex];
    const replacement={id:food.id,name:food.name,quantity,calories:Math.round(food.calories*quantity),serving_size:food.serving_size};
    if(editor.replaceId){
      const index=meal.foods.findIndex(f=>String(f.id)==String(editor.replaceId));
      if(index>=0) meal.foods[index]=replacement;
      else meal.foods.push(replacement);
    }else{
      meal.foods.push(replacement);
    }
    setEditor(null);
    savePlan(next);
  };

  const removeFood=(mealIndex,foodId)=>{
    if(!plan) return;
    const next=structuredClone(plan);
    next.days[selectedDay].meals[mealIndex].foods=next.days[selectedDay].meals[mealIndex].foods.filter(f=>String(f.id)!=String(foodId));
    savePlan(next);
  };

  const updateTime=async(mealIndex,time)=>{
    if(!plan) return;
    const next=structuredClone(plan);
    next.days[selectedDay].meals[mealIndex].time=time;
    await savePlan(next);
  };

  const updateFlexibleDay=async(day)=>{
    if(!plan) return;
    const next=structuredClone(plan);
    const oldDay=next.days.find(d=>d.day===next.flexible_meal_day);
    const newDay=next.days.find(d=>d.day===day);
    if(oldDay && oldDay.day!==day && oldDay.regular_dinner){
      oldDay.meals[oldDay.meals.length-1]=oldDay.regular_dinner;
      delete oldDay.regular_dinner;
    }
    if(newDay && newDay.day!==next.flexible_meal_day){
      const dinnerIndex=newDay.meals.length-1;
      newDay.regular_dinner=structuredClone(newDay.meals[dinnerIndex]);
      newDay.meals[dinnerIndex]={
        name:"Flexible meal",time:"8:00 PM",foods:[],is_flexible:true,
        choice:"A favourite treat of my choice",
        guidance:"Keep it to one meal and a comfortable portion. Enjoy it without guilt; no skipping meals or extra exercise to compensate."
      };
    }
    next.flexible_meal_day=day;
    await savePlan(next);
  };

  const updateFlexibleChoice=async(choice)=>{
    if(!plan) return;
    const next=structuredClone(plan);
    const day=next.days.find(d=>d.day===next.flexible_meal_day);
    const flexibleMeal=day?.meals.find(m=>m.is_flexible);
    if(!flexibleMeal) return;
    flexibleMeal.choice=choice;
    await savePlan(next);
  };

  const activeDay=plan?.days?.[selectedDay];
  const activeIsFlexDay=activeDay?.day===plan?.flexible_meal_day;
  return <Page>
    <PageHeader eyebrow="WEEKLY SCHEDULE" title="Meal Planner" description="A varied seven-day plan with one flexible treat meal each week." action={<button className="primary-btn" onClick={generate} disabled={loading}>{loading?"GENERATING...":"GENERATE 7-DAY PLAN"} <ChevronRight size={17}/></button>}/>
    {message&&<div className={message.includes("saved")||message.includes("generated")?"success-message":"info-message"}>{message}</div>}
    {plan?.days?.length?<>
      <div className="week-controls"><div className="day-tabs">{plan.days.map((day,i)=><button className={i===selectedDay?"active":""} key={day.day} onClick={()=>{setSelectedDay(i);setEditor(null);}}>{day.day.slice(0,3)}</button>)}</div><label>Flexible meal day<select value={plan.flexible_meal_day} onChange={e=>updateFlexibleDay(e.target.value)}>{daysOfWeek.map(day=><option key={day}>{day}</option>)}</select></label></div>
      {activeIsFlexDay&&<div className="flex-meal-callout"><div><span className="eyebrow">ONE FLEXIBLE MEAL THIS WEEK</span><h3>Enjoy a treat meal—without guilt.</h3><p>Keep the rest of the day as planned. Choose one treat and a comfortable portion; no meal skipping or compensatory exercise.</p></div><label>Choose a treat idea<select value={activeDay.meals.find(m=>m.is_flexible)?.choice||flexChoices[3]} onChange={e=>updateFlexibleChoice(e.target.value)}>{flexChoices.map(choice=><option key={choice}>{choice}</option>)}</select><small>Restaurant nutrition varies, so this option is not assigned invented calorie values.</small></label></div>}
      <h2 className="selected-day-title">{activeDay.day}</h2>
      <div className="planner-grid">{activeDay.meals.map((meal,i)=><article className={`meal-card ${meal.is_flexible?"flexible-meal-card":""}`} key={`${activeDay.day}-${i}`}>
        <div className="meal-time"><span>{meal.is_flexible?"FLEXIBLE MEAL":i===0?"MORNING":i===1?"MIDDAY":"SNACK"}</span><input value={meal.time||""} onChange={e=>{const next=structuredClone(plan);next.days[selectedDay].meals[i].time=e.target.value;setPlan(next);}} onBlur={e=>updateTime(i,e.target.value)} aria-label={`${meal.name} time`}/></div>
        <h3>{meal.name}</h3>
        {meal.is_flexible?<p className="muted">One favourite meal in a moderate portion. No need to “earn” or compensate for it.</p>:meal.foods.map(f=><div className="meal-food" key={`${f.id}-${f.name}`}><span className="meal-dot"/><div><b>{f.name}</b><small>{f.calories} kcal · {f.serving_size||"1 serving"}</small></div><button className="replace-food" onClick={()=>openEditor(i,f)} title={`Replace ${f.name}`}>Replace</button><button className="remove-meal-food" onClick={()=>removeFood(i,f.id)} title={`Remove ${f.name}`}><Trash2 size={13}/></button></div>)}
        {!meal.is_flexible&&editor?.dayIndex===selectedDay&&editor?.mealIndex===i&&<div className="meal-editor">
          <select value={editor.foodId} onChange={e=>setEditor({...editor,foodId:e.target.value})}>{foods.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select>
          <div className="meal-editor-actions"><label>Quantity<input type="number" min=".25" step=".25" value={editor.quantity} onChange={e=>setEditor({...editor,quantity:e.target.value})}/></label><button className="primary-btn" onClick={applyFood} disabled={saving}>{editor.replaceId?"REPLACE":"ADD"}</button><button className="secondary-btn" onClick={()=>setEditor(null)}>CANCEL</button></div>
        </div>}
        {!meal.is_flexible&&<button className="text-btn" onClick={()=>openEditor(i)}><Plus size={14}/> Replace or add food</button>}
      </article>)}</div>
    </>:<div className="empty-card"><CalendarDays/><h3>Create your first weekly meal plan</h3><p>Generate a varied seven-day schedule based on your saved dietary preferences and restrictions.</p><button className="primary-btn" onClick={generate} disabled={loading}>GENERATE 7-DAY PLAN</button></div>}
    {plan?.flexible_meal_guidance&&<div className="flex-guidance"><h3>Keeping the flexible meal balanced</h3><ul>{plan.flexible_meal_guidance.map(item=><li key={item}>{item}</li>)}</ul></div>}
    {saving&&<div className="muted save-status">Saving plan…</div>}
  </Page>;
}

function ComparePage() {
  const [foods,setFoods]=useState([]); const [a,setA]=useState(""); const [b,setB]=useState(""); const [result,setResult]=useState(null);
  useEffect(()=>{axios.get("/api/foods").then(r=>{setFoods(r.data);if(r.data[0])setA(r.data[0].id);if(r.data[1])setB(r.data[1].id);});},[]);
  const compare=async()=>{try{const r=await axios.post("/api/foods/compare",{food_a:a,food_b:b});setResult(r.data);}catch{}};
  useEffect(()=>{if(a&&b)compare()},[a,b]);
  const chartData={labels:["Calories","Protein","Carbs","Fat","Fibre"],datasets:[{label:result?.first.name||"Food A",data:result?[result.first.calories/10,result.first.protein,result.first.carbohydrates,result.first.fat,result.first.fibre]:[],backgroundColor:"#718B4A"},{label:result?.second.name||"Food B",data:result?[result.second.calories/10,result.second.protein,result.second.carbohydrates,result.second.fat,result.second.fibre]:[],backgroundColor:"#F59E0B"}]};
  return <Page><PageHeader eyebrow="NUTRIENT ANALYSIS" title="Compare Foods" description="Understand the difference between two food choices."/><div className="compare-controls"><select value={a} onChange={e=>setA(e.target.value)}>{foods.map(f=><option value={f.id} key={f.id}>{f.name}</option>)}</select><span>VS</span><select value={b} onChange={e=>setB(e.target.value)}>{foods.map(f=><option value={f.id} key={f.id}>{f.name}</option>)}</select><button className="primary-btn" onClick={compare}>COMPARE</button></div>
  {result&&<div className="comparison-grid"><div className="form-card"><h3>{result.first.name}</h3><img className="compare-image" src={result.first.image}/><table><tbody>{[["Calories","calories"],["Protein","protein"],["Carbohydrates","carbohydrates"],["Fat","fat"],["Fibre","fibre"]].map(([label,key])=><tr key={key}><td>{label}</td><td>{result.first[key]}</td></tr>)}</tbody></table></div><div className="form-card chart-card"><h3>Equal serving comparison</h3><Bar data={chartData} options={{responsive:true,plugins:{legend:{labels:{color:"#F4F1E8"}}},scales:{x:{ticks:{color:"#A6AE9E"}},y:{ticks:{color:"#A6AE9E"}}}}}/><div className="better-match"><Check/> {result.better_match} better matches your {result.goal.toLowerCase()} goal.</div></div><div className="form-card"><h3>{result.second.name}</h3><img className="compare-image" src={result.second.image}/><table><tbody>{[["Calories","calories"],["Protein","protein"],["Carbohydrates","carbohydrates"],["Fat","fat"],["Fibre","fibre"]].map(([label,key])=><tr key={key}><td>{label}</td><td>{result.second[key]}</td></tr>)}</tbody></table></div></div>}
  </Page>;
}

function ProgressPage() {
  const [daily,setDaily]=useState(null); const [weekly,setWeekly]=useState(null); const [tab,setTab]=useState("daily");
  useEffect(()=>{axios.get("/api/progress/daily").then(r=>setDaily(r.data)).catch(()=>{});axios.get("/api/progress/weekly").then(r=>setWeekly(r.data)).catch(()=>{});},[]);
  const weeklyData={labels:weekly?.labels||[],datasets:[{label:"Calories",data:weekly?.calories||[],borderColor:"#F59E0B",backgroundColor:"rgba(245,158,11,.12)",fill:true,tension:.35}]};
  return <Page><PageHeader eyebrow="YOUR JOURNEY" title="Progress" description="Track your consistency and nutritional intake."/><div className="tabs"><button className={tab==="daily"?"active":""} onClick={()=>setTab("daily")}>Daily Progress</button><button className={tab==="weekly"?"active":""} onClick={()=>setTab("weekly")}>Weekly Progress</button></div>
  {tab==="daily"?(<div className="progress-layout"><div className="progress-metrics">{["calories","protein","carbohydrates","fat","fibre"].map(k=><div className="progress-card" key={k}><div><span>{k==="calories"?"Calories":k[0].toUpperCase()+k.slice(1)}</span><b>{daily?.totals[k]||0} / {daily?.target?.[k]||0}{k==="calories"?" kcal":" g"}</b></div><div className="progress"><span style={{width:`${Math.min(100,(daily?.totals[k]||0)/(daily?.target?.[k]||1)*100)}%`}}/></div></div>)}</div><div className="form-card"><h3>Food history</h3>{daily?.history?.length?daily.history.map((f,i)=><div className="history-row" key={i}><img src={f.image}/><div><b>{f.name}</b><span>{f.serving_size}</span></div><strong>{f.calories} kcal</strong></div>):<div className="empty-card"><UtensilsCrossed/><p>No food logged today.</p></div>}</div></div>):<div className="weekly-grid"><div className="form-card chart-card wide-chart"><h3>Seven-day calorie intake</h3><Line data={weeklyData} options={{responsive:true,plugins:{legend:{labels:{color:"#F4F1E8"}}},scales:{x:{ticks:{color:"#A6AE9E"}},y:{ticks:{color:"#A6AE9E"}}}}}/></div><div className="form-card"><span className="eyebrow">WEEKLY AVERAGE</span><strong className="big-number">{weekly?.average||0}<small> kcal/day</small></strong><p className="muted">Calculated from actual saved selections.</p></div></div>}
  </Page>;
}

function FlexiblePage() {
  const [foods,setFoods]=useState([]);const [form,setForm]=useState({day:"Saturday",meal_name:"Lunch",food_id:"",quantity:1,custom_name:""});
  const [result,setResult]=useState(null);
  useEffect(()=>axios.get("/api/foods").then(r=>setFoods(r.data)),[]);
  const save=async()=>{try{const r=await axios.post("/api/flexible-meals",{...form,food_id:form.food_id||null,quantity:Number(form.quantity)});setResult(r.data);}catch{}};
  return <Page><PageHeader eyebrow="FLEXIBILITY WITHOUT GUILT" title="Flexible Meal Day" description="Make room for a favourite meal while staying aware of the day's impact."/><div className="flex-layout"><div className="form-card"><div className="fields"><label>Preferred day<select value={form.day} onChange={e=>setForm({...form,day:e.target.value})}>{["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"].map(d=><option key={d}>{d}</option>)}</select></label><label>Favourite meal<select value={form.meal_name} onChange={e=>setForm({...form,meal_name:e.target.value})}>{["Breakfast","Mid-morning snack","Lunch","Evening snack","Dinner"].map(d=><option key={d}>{d}</option>)}</select></label><label>Choose from database<select value={form.food_id} onChange={e=>setForm({...form,food_id:e.target.value})}><option value="">Custom food</option>{foods.map(f=><option value={f.id} key={f.id}>{f.name}</option>)}</select></label><label>Custom food name<input value={form.custom_name} onChange={e=>setForm({...form,custom_name:e.target.value})} placeholder="Optional"/></label><label>Serving quantity<input type="number" min=".25" step=".25" value={form.quantity} onChange={e=>setForm({...form,quantity:e.target.value})}/></label></div><button className="primary-btn wide" onClick={save}>CALCULATE & SAVE <ChevronRight size={18}/></button></div><div className="form-card impact-card"><HeartPulse/><h3>Meal impact</h3>{result?<><strong>{result.calories} kcal</strong><p>{result.message}</p><div className="success-message"><Check/> Your regular meal plan remains available.</div></>:<p className="muted">Choose a meal to view its nutritional impact.</p>}</div></div></Page>;
}

function FeedbackPage() {
  const [comfort,setComfort]=useState("Yes");const [reason,setReason]=useState("");const [message,setMessage]=useState("");
  const submit=async()=>{try{await axios.post("/api/feedback",{comfort,reason});setMessage("Feedback saved. Thank you.");}catch(e){setMessage(apiError(e));}};
  return <Page><PageHeader eyebrow="PLAN FEEDBACK" title="How is your diet plan working?" description="Your feedback helps keep the plan realistic and personal."/><div className="feedback-grid">
    {["Yes, I am comfortable with this diet.","Partially, I need some changes.","No, this diet is not working for me."].map((x,i)=><button key={x} onClick={()=>setComfort(["Yes","Partially","No"][i])} className={comfort===["Yes","Partially","No"][i]?"active":""}><span>{i===0?<Check/>:<Activity/>}</span><strong>{x}</strong></button>)}
    {comfort==="No"&&<div className="form-card span-all"><h3>What needs to change?</h3><div className="reason-grid">{["I do not like the selected foods","I feel hungry frequently","Meal timings are difficult","I need more food variety","I am unable to follow the plan","Other"].map(r=><button key={r} onClick={()=>setReason(r)} className={reason===r?"selected":""}>{r}</button>)}</div></div>}
  </div><button className="primary-btn" onClick={submit}>SAVE FEEDBACK <ChevronRight size={18}/></button>{message&&<div className="success-message"><Check/>{message}</div>}</Page>;
}

function HomePage() {
  const {user}=useAuth();const [profile,setProfile]=useState(null);const [target,setTarget]=useState(null);const [daily,setDaily]=useState(null);const [weekly,setWeekly]=useState(null);const [recs,setRecs]=useState([]);
  useEffect(()=>{axios.get("/api/profile").then(r=>setProfile(r.data)).catch(()=>{});axios.get("/api/nutrition/targets").then(r=>setTarget(r.data)).catch(()=>{});axios.get("/api/progress/daily").then(r=>setDaily(r.data)).catch(()=>{});axios.get("/api/progress/weekly").then(r=>setWeekly(r.data)).catch(()=>{});axios.post("/api/recommendations").then(r=>setRecs(r.data.items||[])).catch(()=>{});},[]);
  const totals=daily?.totals||{};const calorieTarget=target?.calories||0;
  return <Page><PageHeader eyebrow={new Date().toLocaleDateString("en-IN",{weekday:"long",month:"long",day:"numeric"})} title={`Welcome back, ${user?.name?.split(" ")[0]||"Friend"}`} description="Here is a personal snapshot of your nutrition today."/><div className="home-grid">
    <div className="hero-card"><span>TODAY'S CALORIES</span><strong>{totals.calories||0}<small> / {calorieTarget||0} kcal</small></strong><div className="progress"><span style={{width:`${Math.min(100,(totals.calories||0)/(calorieTarget||1)*100)}%`}}/></div><p>{Math.max(0,calorieTarget-(totals.calories||0))} kcal remaining</p></div>
    <div className="form-card quick-card"><span className="eyebrow">DIET PLAN</span><h3>{target?.status==="confirmed"?"Plan confirmed":"Plan needs review"}</h3><p>{profile?.goal||"Maintenance"} goal · {profile?.dietary_type||"Personal"} diet</p></div>
    <div className="form-card quick-card"><span className="eyebrow">FLEXIBLE MEAL</span><h3>Plan a favourite meal</h3><p>No guilt. Just balanced awareness.</p><NavLink className="text-link" to="/flexible">PLAN FLEXIBLE MEAL <ChevronRight size={14}/></NavLink></div>
    <div className="form-card home-macros"><h3>Macronutrients</h3>{[["Protein","protein"],["Carbohydrates","carbohydrates"],["Fat","fat"]].map(([label,key])=><div className="macro-progress" key={key}><div><span>{label}</span><b>{totals[key]||0}{key==="fat"?"/":" "}g</b></div><div className="progress"><span style={{width:`${Math.min(100,(totals[key]||0)/(target?.[key]||1)*100)}%`}}/></div></div>)}</div>
    <div className="form-card home-recs"><h3>Recommended for you</h3>{recs.length?recs.slice(0,3).map(r=><div className="recommend-row" key={r.food.id}><img src={r.food.image}/><div><b>{r.food.name}</b><span>{r.food.calories} kcal · {Math.round(r.weighted_score*100)}% match</span></div><NavLink to="/discover"><ChevronRight/></NavLink></div>):<div className="empty-card"><UtensilsCrossed/><p>Approve your nutrition plan to unlock recommendations.</p></div>}</div>
  </div></Page>;
}

function SettingsPage() {
  const {logout}=useAuth(); const navigate=useNavigate();const [message,setMessage]=useState("");
  const [password,setPassword]=useState({password:"",confirm:""});
  const savePassword=async()=>{if(password.password.length<8)return setMessage("Password must be at least 8 characters.");if(password.password!==password.confirm)return setMessage("Passwords do not match.");try{const r=await axios.put("/api/auth/password",{password:password.password});setPassword({password:"",confirm:""});setMessage(r.data.message);}catch(e){setMessage(apiError(e));}};
  const deleteAccount=async()=>{if(!confirm("Delete your account and all associated data?"))return;try{await axios.delete("/api/auth/account");logout();navigate("/");}catch(e){setMessage(apiError(e));}};
  return <Page><PageHeader eyebrow="ACCOUNT" title="Settings" description="Manage account details and preferences."/><div className="settings-grid"><div className="form-card"><h3>Account security</h3><label>New password<input type="password" value={password.password} onChange={e=>setPassword({...password,password:e.target.value})}/></label><label>Confirm password<input type="password" value={password.confirm} onChange={e=>setPassword({...password,confirm:e.target.value})}/></label><button className="secondary-btn" onClick={savePassword}>CHANGE PASSWORD</button></div><div className="form-card"><h3>Notifications</h3><label className="toggle-row"><span>Meal reminders</span><input type="checkbox" defaultChecked/></label><label className="toggle-row"><span>Weekly progress</span><input type="checkbox" defaultChecked/></label></div><div className="form-card danger-card"><h3>Account actions</h3><button className="secondary-btn" onClick={()=>{logout();navigate("/");}}>LOGOUT</button><button className="danger-btn" onClick={deleteAccount}>DELETE ACCOUNT</button></div></div>{message&&<div className="success-message"><AlertCircle size={18}/>{message}</div>}</Page>;
}

function AppRoutes() {
  return <Routes>
    <Route path="/" element={<Landing/>}/><Route path="/get-started" element={<AuthChoice/>}/><Route path="/register" element={<AuthForm mode="register"/>}/><Route path="/login" element={<AuthForm mode="login"/>}/>
    <Route path="/home" element={<Protected><Layout><HomePage/></Layout></Protected>}/>
    <Route path="/profile" element={<Protected><Layout><ProfilePage/></Layout></Protected>}/>
    <Route path="/nutrition" element={<Protected><Layout><NutritionPage/></Layout></Protected>}/>
    <Route path="/discover" element={<Protected><Layout><DiscoverPage/></Layout></Protected>}/>
    <Route path="/planner" element={<Protected><Layout><PlannerPage/></Layout></Protected>}/>
    <Route path="/compare" element={<Protected><Layout><ComparePage/></Layout></Protected>}/>
    <Route path="/progress" element={<Protected><Layout><ProgressPage/></Layout></Protected>}/>
    <Route path="/flexible" element={<Protected><Layout><FlexiblePage/></Layout></Protected>}/>
    <Route path="/feedback" element={<Protected><Layout><FeedbackPage/></Layout></Protected>}/>
    <Route path="/settings" element={<Protected><Layout><SettingsPage/></Layout></Protected>}/>
  </Routes>;
}

export default function App(){return <AuthProvider><BrowserRouter><AppRoutes/></BrowserRouter></AuthProvider>}
