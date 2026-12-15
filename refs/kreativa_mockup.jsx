import { useState, useEffect, useRef, useCallback, createContext, useContext } from "react";

/* ═══════════════════════════════════════════════════
   THEME + i18n CONTEXT
═══════════════════════════════════════════════════ */
const AppCtx = createContext({});
const useApp = () => useContext(AppCtx);

const LANGS = {
  id:{
    dashboard:"Dashboard",practice:"Latihan",leaderboard:"Peringkat",
    history:"Riwayat",profile:"Profil",
    welcome:"Selamat datang,",continueLearning:"Lanjutkan perjalanan belajarmu.",
    avgScore:"Rata-rata",totalTests:"Total Tes",streak:"Streak",
    questionsAnswered:"Soal dijawab",thisWeek:"Minggu ini",
    skillMap:"Skill Map",bloomsTitle:"Taksonomi Bloom",
    masteryPerSubject:"Penguasaan per Mapel",irtAbility:"Kemampuan IRT",
    weeklyActivity:"Aktivitas Minggu Ini",answeredFrom:"dari",
    activeDays:"hari aktif",totalQs:"Total soal",bestDay:"Hari terbaik",
    masteryTrend:"Tren Penguasaan",last5weeks:"5 minggu terakhir",
    recentSessions:"Sesi Terakhir",viewAll:"Lihat semua",
    startPractice:"Mulai Latihan",top3:"🏆 Top 3",allSubjects:"Semua mapel",
    startBtn:"Mulai",continueBtn:"Lanjutkan",notStarted:"Belum mulai",
    masteryLabel:"Penguasaan",irtLabel:"IRT θ =",
    allTime:"Semua waktu",weekly:"Minggu ini",monthly:"Bulan ini",
    searchPlaceholder:"Cari nama...",myPosition:"Posisi kamu",youBadge:"Kamu",
    allSubjectsTab:"Semua",
    testHistory:"Riwayat Tes",testHistoryDesc:"Semua sesi tes, lengkap review soal.",
    score:"Skor",correct:"Benar",mastery:"Penguasaan",
    explanation:"Penjelasan",yourAnswer:"Jawabanmu",correctAnswer:"Jawaban benar",
    sessionDone:"Sesi Selesai!",sessionDoneDesc:"Selesai sesi",
    maxStreak:"Streak Tertinggi",playAgain:"Main Lagi",toDashboard:"Ke Dashboard",
    startNow:"Mulai Sekarang ▶",backBtn:"← Kembali",
    sound:"Suara",questionsPerSession:"soal per sesi",
    secsLeft:"detik tersisa",submitAnswer:"Submit",nextQuestion:"Soal berikutnya →",
    correct_fb:"Benar!",wrong_fb:"Kurang tepat",
    streakLbl:"Streak:",canRepeat:"Soal ini bisa muncul lagi",
    hintsHide:"Sembunyikan hints ▲",hintsShow:"Lihat hints ▼",
    overallLbl:"OVERALL",ovrLbl:"OVR",
    skillOverview:"Skill Overview",totalQAnswered:"Soal Dijawab",
    gradeBand:"Kelas",nis:"NIS",
  },
  en:{
    dashboard:"Dashboard",practice:"Practice",leaderboard:"Leaderboard",
    history:"History",profile:"Profile",
    welcome:"Welcome,",continueLearning:"Continue your learning journey.",
    avgScore:"Avg Score",totalTests:"Total Tests",streak:"Streak",
    questionsAnswered:"Questions answered",thisWeek:"This week",
    skillMap:"Skill Map",bloomsTitle:"Bloom's Taxonomy",
    masteryPerSubject:"Mastery per Subject",irtAbility:"IRT Ability",
    weeklyActivity:"Weekly Activity",answeredFrom:"from",
    activeDays:"active days",totalQs:"Total questions",bestDay:"Best day",
    masteryTrend:"Mastery Trend",last5weeks:"Last 5 weeks",
    recentSessions:"Recent Sessions",viewAll:"View all",
    startPractice:"Start Practice",top3:"🏆 Top 3",allSubjects:"All subjects",
    startBtn:"Start",continueBtn:"Continue",notStarted:"Not started",
    masteryLabel:"Mastery",irtLabel:"IRT θ =",
    allTime:"All time",weekly:"This week",monthly:"This month",
    searchPlaceholder:"Search name...",myPosition:"Your position",youBadge:"You",
    allSubjectsTab:"All",
    testHistory:"Test History",testHistoryDesc:"All sessions with full review.",
    score:"Score",correct:"Correct",mastery:"Mastery",
    explanation:"Explanation",yourAnswer:"Your answer",correctAnswer:"Correct answer",
    sessionDone:"Session Done!",sessionDoneDesc:"Completed session",
    maxStreak:"Max Streak",playAgain:"Play Again",toDashboard:"To Dashboard",
    startNow:"Start Now ▶",backBtn:"← Back",
    sound:"Sound",questionsPerSession:"questions/session",
    secsLeft:"seconds left",submitAnswer:"Submit",nextQuestion:"Next →",
    correct_fb:"Correct!",wrong_fb:"Incorrect",
    streakLbl:"Streak:",canRepeat:"This question may appear again",
    hintsHide:"Hide hints ▲",hintsShow:"Show hints ▼",
    overallLbl:"OVERALL",ovrLbl:"OVR",
    skillOverview:"Skill Overview",totalQAnswered:"Questions Answered",
    gradeBand:"Grade",nis:"NIS",
  },
};

function makeC(dark) {
  return dark ? {
    brand:"#6C63FF",brandLight:"rgba(108,99,255,.2)",
    green:"#34D399",greenLight:"rgba(52,211,153,.15)",
    red:"#F87171",redLight:"rgba(248,113,113,.15)",
    amber:"#FBBF24",gold:"#F59E0B",silver:"#94A3B8",bronze:"#CD7C3A",
    text:"#F1F5F9",textSub:"#94A3B8",textMuted:"#64748B",
    border:"rgba(255,255,255,.08)",borderMid:"rgba(255,255,255,.16)",
    bg:"#0F1117",surface:"#1A1D2E",surface2:"#232740",
  } : {
    brand:"#4B3FD8",brandLight:"#EEF0FF",
    green:"#0D9B6C",greenLight:"#E1F5EE",
    red:"#DC3545",redLight:"#FDECEA",
    amber:"#D97706",gold:"#F59E0B",silver:"#94A3B8",bronze:"#CD7C3A",
    text:"#0F1117",textSub:"#5A6478",textMuted:"#9BA3B4",
    border:"rgba(15,17,23,.09)",borderMid:"rgba(15,17,23,.18)",
    bg:"#F4F5FA",surface:"#FFFFFF",surface2:"#F8F9FC",
  };
}

/* ═══════════════════════════════════════════════════
   BREAKPOINT HOOK
═══════════════════════════════════════════════════ */
function useBreakpoint() {
  const get = () => (typeof window !== "undefined" ? window.innerWidth : 1280);
  const [w, setW] = useState(get);
  useEffect(() => {
    const fn = () => setW(window.innerWidth);
    window.addEventListener("resize", fn);
    return () => window.removeEventListener("resize", fn);
  }, []);
  return { isMobile: w < 640, isTablet: w >= 640 && w < 1024, isDesktop: w >= 1024, w };
}

/* ═══════════════════════════════════════════════════
   STATIC DATA
═══════════════════════════════════════════════════ */
const SUBJECTS = [
  {id:1,name:"Math",    icon:"∑",color:"#4B3FD8",bg:"#EEF0FF",mastery:.41,grade:"Grade 10-12",
   blooms:{C1:88,C2:72,C3:58,C4:41,C5:30,C6:18},
   recentTests:[{date:"19 Mei",score:156,mastery:.46},{date:"13 Mei",score:0,mastery:.41},{date:"7 Mei",score:88,mastery:.41}]},
  {id:2,name:"Science", icon:"⚛",color:"#0D9B6C",bg:"#E1F5EE",mastery:.50,grade:"Grade 10-12",
   blooms:{C1:95,C2:80,C3:65,C4:50,C5:38,C6:22},
   recentTests:[{date:"18 Mei",score:88,mastery:.50},{date:"10 Mei",score:70,mastery:.48}]},
  {id:3,name:"English", icon:"A", color:"#1D6FAA",bg:"#E8F2FA",mastery:.50,grade:"Grade 10-12",
   blooms:{C1:90,C2:78,C3:62,C4:48,C5:35,C6:20},
   recentTests:[{date:"10 Mei",score:120,mastery:.48}]},
  {id:4,name:"Art",     icon:"◑",color:"#C05621",bg:"#FDEBD0",mastery:.00,grade:"Grade 10-12",
   blooms:{C1:0,C2:0,C3:0,C4:0,C5:0,C6:0},recentTests:[]},
  {id:5,name:"History", icon:"◎",color:"#7B3F9E",bg:"#F3E8FF",mastery:.22,grade:"Grade 10-12",
   blooms:{C1:70,C2:50,C3:35,C4:22,C5:15,C6:8},
   recentTests:[{date:"5 Mei",score:55,mastery:.22}]},
];
const ACTIVITY_7D = [
  {day:"Sen",score:0},{day:"Sel",score:156},{day:"Rab",score:88},
  {day:"Kam",score:210},{day:"Jum",score:70},{day:"Sab",score:120},{day:"Min",score:0},
];
const MASTERY_TREND = [
  {math:.35,science:.40,english:.38},{math:.38,science:.44,english:.41},
  {math:.39,science:.47,english:.44},{math:.41,science:.50,english:.48},
  {math:.41,science:.50,english:.50},
];
const BLOOMS_LABELS = ["C1 Remember","C2 Understand","C3 Apply","C4 Analyze","C5 Evaluate","C6 Create"];
const LEADERS = [
  {rank:1, name:"Ziyan",      level:"Expert", score:570,ini:"ZY"},
  {rank:2, name:"Jerome",     level:"Expert", score:300,ini:"JR"},
  {rank:3, name:"Yandri",     level:"Expert", score:210,ini:"YD"},
  {rank:4, name:"Irvan",      level:"Expert", score:180,ini:"IR"},
  {rank:5, name:"Thaha",      level:"Expert", score:180,ini:"TH"},
  {rank:6, name:"Sahidan",    level:"Expert", score:120,ini:"SA"},
  {rank:7, name:"Fara",       level:"SMP/SMA",score:100,ini:"FA"},
  {rank:12,name:"Ahmad Rizky",level:"Mahir",  score:75, ini:"AR",isMe:true},
];
const QUESTIONS = [
  {id:1,type:"multiple_choice",difficulty:.7,tag:"Math Plots",blooms:"C4 · Analyze",
   text:"f(x)=ax²+bx+c opens downward, vertex x>0, positive y-intercept. Which is correct?",
   options:["a>0,b<0,c>0","a<0,b>0,c>0","a<0,b<0,c>0","a>0,b>0,c<0"],correct:1,
   explanation:"Opens down → a<0. y-intercept c>0. Vertex xᵥ=−b/2a; a<0,xᵥ>0 → b>0.",
   hints:["Check parabola direction.","y-intercept = sign of c."]},
  {id:2,type:"true_false",difficulty:.5,tag:"Statistics",blooms:"C2 · Understand",
   text:"Pie chart: Football 35%, Basketball 25%, Tennis 15%, Swimming 15%, Cricket 10%. Basketball+Tennis exceeds ⅓.",
   options:[],correct:"true",
   explanation:"25%+15%=40%>33.3%. TRUE.",hints:["Add both percentages.","Compare with 33.3%."]},
  {id:3,type:"short_answer",difficulty:.6,tag:"Statistics",blooms:"C5 · Evaluate",
   text:"Students: Ali=8,Ben=12,Cara=6,Dan=10,Ella=14. Fatima wants to raise the mean. Minimum books?",
   options:[],correct:"11",
   explanation:"Mean=10. (50+f)/6>10 → f>10. Min=11.",hints:["Find current mean.","Solve (50+f)/6>10."]},
];
const HISTORY = [
  {id:1,subject:"Math",   date:"19 Mei 2026",score:156,mastery:.46,correct:7,total:10},
  {id:2,subject:"Science",date:"18 Mei 2026",score:88, mastery:.50,correct:5,total:10},
  {id:3,subject:"Math",   date:"13 Mei 2026",score:0,  mastery:.41,correct:0,total:10},
  {id:4,subject:"Math",   date:"12 Mei 2026",score:0,  mastery:.41,correct:0,total:10},
  {id:5,subject:"English",date:"10 Mei 2026",score:120,mastery:.48,correct:8,total:10},
];
const LEVEL_ICON = {Foundational:"🌱",Basic:"⭐",Menengah:"🔥",Mahir:"⚡",Expert:"👑"};

/* ═══════════════════════════════════════════════════
   ATOMS — all use useApp() for C
═══════════════════════════════════════════════════ */
function MasteryBar({pct,color,h}) {
  const {C}=useApp();
  return (
    <div style={{height:h||4,background:C.border,borderRadius:99,overflow:"hidden",marginTop:4}}>
      <div style={{height:h||4,width:`${pct}%`,background:color||C.brand,borderRadius:99}}/>
    </div>
  );
}
function Av({ini,size,bg,fgColor,style}) {
  const {C}=useApp();
  const s=size||36;
  return <div style={{width:s,height:s,borderRadius:"50%",background:bg||C.brand,color:fgColor||"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontSize:s*.36,fontWeight:700,flexShrink:0,...style}}>{ini}</div>;
}
function Badge({children,bg,color,style}) {
  return <span style={{display:"inline-flex",alignItems:"center",fontSize:11,fontWeight:600,padding:"3px 9px",borderRadius:999,background:bg,color,...style}}>{children}</span>;
}
function Btn({children,onClick,disabled,ghost,outline,full,sm,lg,color,style}) {
  const {C}=useApp();
  const pad=sm?"7px 15px":lg?"13px 20px":"10px 22px";
  const fz=sm?13:lg?15:14;
  let bg=color||C.brand,clr="#fff",border="none";
  if(ghost){bg=C.surface2;clr=C.text;border=`1px solid ${C.border}`;}
  if(outline){bg="transparent";clr=C.textSub;border=`1px solid ${C.border}`;}
  return <button onClick={onClick} disabled={disabled} style={{display:"inline-flex",alignItems:"center",justifyContent:"center",gap:6,padding:pad,fontSize:fz,fontWeight:700,fontFamily:"inherit",borderRadius:9,border,background:bg,color:clr,cursor:disabled?"not-allowed":"pointer",opacity:disabled?.4:1,width:full?"100%":"auto",...style}}>{children}</button>;
}

/* ═══════════════════════════════════════════════════
   SVG CHARTS — all use useApp()
═══════════════════════════════════════════════════ */
function RadarChart({data,size,color}) {
  const {C}=useApp();
  const s=size||180,cx=s/2,cy=s/2,r=s*.38;
  const keys=Object.keys(data),n=keys.length;
  const angles=keys.map((_,i)=>(Math.PI*2*i)/n-Math.PI/2);
  const pt=(val,i)=>{const rt=val/100;return{x:cx+r*rt*Math.cos(angles[i]),y:cy+r*rt*Math.sin(angles[i])};};
  const outer=angles.map(a=>({x:cx+r*Math.cos(a),y:cy+r*Math.sin(a)}));
  const poly=keys.map((k,i)=>pt(data[k],i));
  const toPath=pts=>pts.map((p,i)=>`${i===0?"M":"L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")+"Z";
  const lo=1.22;
  return (
    <svg width={s} height={s} viewBox={`0 0 ${s} ${s}`} style={{overflow:"visible"}}>
      {[.25,.5,.75,1].map(f=>(
        <polygon key={f} points={outer.map(p=>`${(cx+(p.x-cx)*f).toFixed(1)},${(cy+(p.y-cy)*f).toFixed(1)}`).join(" ")} fill="none" stroke={C.border} strokeWidth="1"/>
      ))}
      {outer.map((p,i)=><line key={i} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke={C.border} strokeWidth="1"/>)}
      <path d={toPath(poly)} fill={color+"28"} stroke={color} strokeWidth="2" strokeLinejoin="round"/>
      {poly.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r="3.5" fill={color}/>)}
      {keys.map((k,i)=>{
        const lx=cx+r*lo*Math.cos(angles[i]),ly=cy+r*lo*Math.sin(angles[i]);
        const anchor=lx<cx-5?"end":lx>cx+5?"start":"middle";
        return <text key={i} x={lx} y={ly} textAnchor={anchor} dominantBaseline="middle" fontSize="9.5" fontWeight="600" fill={C.textSub} fontFamily="inherit">{k.split(" ")[0]}</text>;
      })}
    </svg>
  );
}
function BarChart7({data,color}) {
  const {C}=useApp();
  const h=64,max=Math.max(...data.map(d=>d.score),1);
  return (
    <svg width="100%" height={h} viewBox={`0 0 ${data.length*28} ${h}`} preserveAspectRatio="none" style={{display:"block"}}>
      {data.map((d,i)=>{
        const bh=Math.max(2,(d.score/max)*(h-14));
        return <g key={i}><rect x={i*28+4} y={h-bh-12} width={20} height={bh} rx="3" fill={d.score>0?color:C.border}/><text x={i*28+14} y={h-2} textAnchor="middle" fontSize="7.5" fill={C.textMuted} fontFamily="inherit">{d.day}</text></g>;
      })}
    </svg>
  );
}
function Sparkline({points,color,h}) {
  const hi=h||36,w=200;
  const max=Math.max(...points,.01),min=Math.min(...points),rng=max-min||.1;
  const coords=points.map((v,i)=>({x:(i/(points.length-1))*w,y:hi-((v-min)/rng)*(hi-6)-3}));
  const path=coords.map((p,i)=>`${i===0?"M":"L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const area=path+` L${w},${hi} L0,${hi} Z`;
  const gid=`g${color.replace("#","")}`;
  return (
    <svg width="100%" height={hi} viewBox={`0 0 ${w} ${hi}`} preserveAspectRatio="none">
      <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity=".25"/><stop offset="100%" stopColor={color} stopOpacity=".02"/></linearGradient></defs>
      <path d={area} fill={`url(#${gid})`}/>
      <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      {coords.length>0&&<circle cx={coords[coords.length-1].x} cy={coords[coords.length-1].y} r="3.5" fill={color}/>}
    </svg>
  );
}
function Ring({pct,color,size,label}) {
  const {C}=useApp();
  const s=size||80,r=s*.38,stroke=s*.09,circ=2*Math.PI*r,dash=(pct/100)*circ;
  return (
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
      <svg width={s} height={s} viewBox={`0 0 ${s} ${s}`}>
        <circle cx={s/2} cy={s/2} r={r} fill="none" stroke={C.border} strokeWidth={stroke}/>
        <circle cx={s/2} cy={s/2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeDasharray={`${dash} ${circ}`} strokeLinecap="round" transform={`rotate(-90 ${s/2} ${s/2})`}/>
        <text x={s/2} y={s/2+1} textAnchor="middle" dominantBaseline="middle" fontSize={s*.18} fontWeight="800" fill={C.text} fontFamily="inherit">{pct}%</text>
      </svg>
      {label&&<div style={{fontSize:11,fontWeight:600,color:C.textSub}}>{label}</div>}
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   NAVIGATION
═══════════════════════════════════════════════════ */
function NavToggleRow() {
  const {C,dark,setDark,lang,setLang}=useApp();
  return (
    <div style={{display:"flex",gap:6}}>
      <button onClick={()=>setDark(d=>!d)} style={{padding:"5px 9px",border:`1px solid ${C.border}`,borderRadius:7,background:C.surface2,color:C.textSub,fontFamily:"inherit",fontSize:12,cursor:"pointer"}}>{dark?"☀️":"🌙"}</button>
      <button onClick={()=>setLang(l=>l==="id"?"en":"id")} style={{padding:"5px 9px",border:`1px solid ${C.border}`,borderRadius:7,background:C.surface2,color:C.textSub,fontFamily:"inherit",fontSize:12,fontWeight:600,cursor:"pointer"}}>{lang==="id"?"EN":"ID"}</button>
    </div>
  );
}
function Sidebar({active,onNav}) {
  const {C,t}=useApp();
  const items=[
    {id:"dashboard",label:t.dashboard,icon:"⊞"},
    {id:"practice", label:t.practice,  icon:"◈"},
    {id:"leaderboard",label:t.leaderboard,icon:"◉"},
    {id:"history",  label:t.history,   icon:"◷"},
    {id:"profile",  label:t.profile,   icon:"◎"},
  ];
  return (
    <aside style={{width:220,background:C.surface,borderRight:`1px solid ${C.border}`,display:"flex",flexDirection:"column",flexShrink:0,position:"sticky",top:0,height:"100vh"}}>
      <div style={{padding:"20px 18px 16px",borderBottom:`1px solid ${C.border}`}}>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <div style={{width:32,height:32,background:C.brand,borderRadius:9,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,fontWeight:800,color:"#fff"}}>K</div>
          <div><div style={{fontSize:15,fontWeight:800,color:C.text}}>Kreativa</div><div style={{fontSize:9,color:C.textMuted,letterSpacing:".5px"}}>ADAPTIVE LEARNING</div></div>
        </div>
      </div>
      <nav style={{flex:1,padding:"10px 8px"}}>
        {items.map(n=>(
          <button key={n.id} onClick={()=>onNav(n.id)} style={{display:"flex",alignItems:"center",gap:10,width:"100%",padding:"9px 11px",border:"none",borderRadius:8,background:active===n.id?C.brandLight:"transparent",color:active===n.id?C.brand:C.textSub,fontFamily:"inherit",fontSize:14,fontWeight:active===n.id?600:400,cursor:"pointer",marginBottom:1,textAlign:"left"}}><span style={{fontSize:16}}>{n.icon}</span>{n.label}</button>
        ))}
      </nav>
      <div style={{padding:"8px 12px",borderTop:`1px solid ${C.border}`}}><NavToggleRow/></div>
      <div style={{padding:"12px 16px",borderTop:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:10}}>
        <Av ini="AR" size={32}/><div><div style={{fontSize:12,fontWeight:600,color:C.text}}>Ahmad Rizky</div><div style={{fontSize:10,color:C.textMuted}}>Grade 10-12</div></div>
      </div>
    </aside>
  );
}
function TopNav({active,onNav}) {
  const {C,t}=useApp();
  const items=[
    {id:"dashboard",label:t.dashboard,icon:"⊞"},
    {id:"practice", label:t.practice,  icon:"◈"},
    {id:"leaderboard",label:t.leaderboard,icon:"◉"},
    {id:"history",  label:t.history,   icon:"◷"},
    {id:"profile",  label:t.profile,   icon:"◎"},
  ];
  return (
    <header style={{position:"sticky",top:0,zIndex:100,background:C.surface,borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"space-between",padding:"0 16px",height:54,flexShrink:0}}>
      <div style={{display:"flex",alignItems:"center",gap:8}}>
        <div style={{width:28,height:28,background:C.brand,borderRadius:7,display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:800,color:"#fff"}}>K</div>
        <span style={{fontSize:15,fontWeight:800,color:C.text}}>Kreativa</span>
      </div>
      <nav style={{display:"flex",gap:2}}>
        {items.map(n=>(
          <button key={n.id} onClick={()=>onNav(n.id)} style={{display:"flex",alignItems:"center",gap:5,padding:"6px 10px",border:"none",borderRadius:7,background:active===n.id?C.brandLight:"transparent",color:active===n.id?C.brand:C.textSub,fontFamily:"inherit",fontSize:13,fontWeight:active===n.id?600:400,cursor:"pointer"}}><span>{n.icon}</span><span>{n.label}</span></button>
        ))}
      </nav>
      <div style={{display:"flex",alignItems:"center",gap:8}}><NavToggleRow/><Av ini="AR" size={30}/></div>
    </header>
  );
}
function MobileTopBar({title,onBack}) {
  const {C,dark,setDark,lang,setLang}=useApp();
  return (
    <div style={{position:"sticky",top:0,zIndex:99,background:C.surface,borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"space-between",padding:"0 14px",height:50,flexShrink:0}}>
      <div style={{display:"flex",alignItems:"center",gap:8,flex:1,minWidth:0}}>
        {onBack?<button onClick={onBack} style={{background:"none",border:"none",color:C.textSub,fontSize:22,cursor:"pointer",padding:"2px 8px 2px 0",lineHeight:1}}>←</button>
          :<div style={{width:26,height:26,background:C.brand,borderRadius:6,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:800,color:"#fff"}}>K</div>
        }
        <span style={{fontSize:15,fontWeight:800,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{title}</span>
      </div>
      <div style={{display:"flex",alignItems:"center",gap:6}}>
        <button onClick={()=>setDark(d=>!d)} style={{background:"none",border:"none",fontSize:16,cursor:"pointer",padding:"4px"}}>{dark?"☀️":"🌙"}</button>
        <button onClick={()=>setLang(l=>l==="id"?"en":"id")} style={{padding:"3px 7px",border:`1px solid ${C.border}`,borderRadius:6,background:C.surface2,color:C.textSub,fontFamily:"inherit",fontSize:10,fontWeight:600,cursor:"pointer"}}>{lang==="id"?"EN":"ID"}</button>
        <Av ini="AR" size={26}/>
      </div>
    </div>
  );
}
function BottomNav({active,onNav}) {
  const {C,t}=useApp();
  const items=[
    {id:"dashboard",label:t.dashboard,icon:"⊞"},
    {id:"practice", label:t.practice,  icon:"◈"},
    {id:"leaderboard",label:t.leaderboard,icon:"◉"},
    {id:"history",  label:t.history,   icon:"◷"},
    {id:"profile",  label:t.profile,   icon:"◎"},
  ];
  return (
    <nav style={{position:"fixed",bottom:0,left:0,right:0,zIndex:100,background:C.surface,borderTop:`1px solid ${C.border}`,display:"flex",justifyContent:"space-around",padding:"6px 0 10px"}}>
      {items.map(n=>(
        <button key={n.id} onClick={()=>onNav(n.id)} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:3,background:"none",border:"none",padding:"4px 8px",color:active===n.id?C.brand:C.textMuted,fontFamily:"inherit",fontSize:9,fontWeight:active===n.id?700:400,cursor:"pointer",minWidth:44,minHeight:44}}><span style={{fontSize:19}}>{n.icon}</span>{n.label}</button>
      ))}
    </nav>
  );
}

/* ═══════════════════════════════════════════════════
   LOGIN
═══════════════════════════════════════════════════ */
function LoginScreen({onLogin}) {
  const {C,t,lang}=useApp();
  const bp=useBreakpoint();
  return (
    <div style={{minHeight:"100vh",background:C.bg,display:"flex",alignItems:"center",justifyContent:"center",padding:bp.isMobile?16:40,position:"relative"}}>
      <div style={{position:"absolute",top:16,right:16,display:"flex",gap:8}}>
        <NavToggleRow/>
      </div>
      <div style={{background:C.surface,borderRadius:20,border:`1px solid ${C.border}`,padding:bp.isMobile?"32px 20px":"48px 44px",width:"100%",maxWidth:420}}>
        <div style={{textAlign:"center",marginBottom:24}}>
          <div style={{width:54,height:54,background:C.brand,borderRadius:14,display:"flex",alignItems:"center",justifyContent:"center",fontSize:24,fontWeight:800,color:"#fff",margin:"0 auto 12px"}}>K</div>
          <div style={{fontSize:bp.isMobile?22:26,fontWeight:800,color:C.text}}>Kreativa</div>
          <div style={{fontSize:13,color:C.textSub,marginTop:3}}>Adaptive Learning Platform</div>
        </div>
        <div style={{background:C.brandLight,borderRadius:12,padding:"14px 16px",marginBottom:22,display:"flex",gap:8}}>
          {[["◈","IRT Adaptive"],["∅",lang==="id"?"No-repeat":"No-repeat"],["⏱","Speed scoring"]].map(([ic,lb])=>(
            <div key={lb} style={{flex:1,textAlign:"center"}}>
              <div style={{fontSize:16,marginBottom:2}}>{ic}</div>
              <div style={{fontSize:10,fontWeight:600,color:C.brand,lineHeight:1.3}}>{lb}</div>
            </div>
          ))}
        </div>
        <button onClick={onLogin} style={{display:"flex",alignItems:"center",justifyContent:"center",gap:12,width:"100%",padding:"13px 20px",border:`1px solid ${C.border}`,borderRadius:10,background:C.surface,cursor:"pointer",fontFamily:"inherit",fontSize:15,fontWeight:600,color:C.text}}>
          <svg width="20" height="20" viewBox="0 0 48 48">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.08 17.74 9.5 24 9.5z"/>
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.29-8.16 2.29-6.26 0-11.57-3.59-13.46-8.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
          </svg>
          Sign in with Google
        </button>
        <p style={{textAlign:"center",fontSize:12,color:C.textMuted,marginTop:14,lineHeight:1.6}}>
          {lang==="id"?"Gunakan akun Google yang terdaftar di sekolahmu.":"Use your school-registered Google account."}<br/>
          {lang==="id"?"Belum terdaftar? Hubungi admin sekolah.":"Not registered? Contact your school admin."}
        </p>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   DASHBOARD
═══════════════════════════════════════════════════ */
function Dashboard({onStartQuiz}) {
  const {C,t}=useApp();
  const bp=useBreakpoint();
  const [selSubj,setSelSubj]=useState(SUBJECTS[0]);
  const p=bp.isMobile?14:bp.isTablet?20:28;
  const overall=Math.round(SUBJECTS.filter(s=>s.mastery>0).reduce((a,s)=>a+s.mastery,0)/SUBJECTS.filter(s=>s.mastery>0).length*100);
  const weekTotal=ACTIVITY_7D.reduce((a,d)=>a+(d.score>0?1:0),0);
  const weekScore=ACTIVITY_7D.reduce((a,d)=>a+d.score,0);
  const abilPct=Math.round(selSubj.mastery*100);
  const mastLvl=abilPct>=80?"Expert":abilPct>=60?"Mahir":abilPct>=40?"Menengah":abilPct>=20?"Basic":"Foundational";

  return (
    <div style={{flex:1,overflowY:"auto",paddingBottom:bp.isMobile?86:0}}>
      {/* Hero dark band */}
      <div style={{background:"linear-gradient(135deg,#0F1117 0%,#1A1D2E 50%,#0F1117 100%)",padding:bp.isMobile?"20px 14px 20px":"28px 28px 28px",position:"relative",overflow:"hidden"}}>
        <div style={{position:"absolute",inset:0,backgroundImage:"radial-gradient(circle,rgba(75,63,216,.12) 1px,transparent 1px)",backgroundSize:"24px 24px",pointerEvents:"none"}}/>
        {/* Player card row */}
        <div style={{position:"relative",display:"flex",alignItems:"flex-start",justifyContent:"space-between",gap:12,marginBottom:14,flexWrap:"wrap"}}>
          <div style={{display:"flex",alignItems:"center",gap:12}}>
            <div style={{position:"relative"}}>
              <Av ini="AR" size={bp.isMobile?46:58} bg="linear-gradient(135deg,#4B3FD8,#7B72E9)" style={{fontSize:bp.isMobile?17:22,boxShadow:"0 0 0 3px rgba(75,63,216,.4)"}}/>
              <div style={{position:"absolute",bottom:-2,right:-2,width:14,height:14,borderRadius:"50%",background:"#34D399",border:"2px solid #1A1D2E"}}/>
            </div>
            <div>
              <div style={{fontSize:9,color:"rgba(255,255,255,.4)",letterSpacing:"1px",textTransform:"uppercase",marginBottom:2}}>{t.gradeBand} 10-12 · {t.nis} 2026001</div>
              <div style={{fontSize:bp.isMobile?17:23,fontWeight:800,color:"#fff"}}>Ahmad Rizky</div>
              <div style={{display:"flex",gap:5,marginTop:4,flexWrap:"wrap"}}>
                <Badge bg="rgba(75,63,216,.3)" color="#A5B4FC" style={{border:"1px solid rgba(75,63,216,.4)"}}>⚡ {mastLvl}</Badge>
                <Badge bg="rgba(255,255,255,.08)" color="rgba(255,255,255,.6)">Rank #12</Badge>
                <Badge bg="rgba(245,158,11,.2)" color="#FCD34D">🔥 8×</Badge>
              </div>
            </div>
          </div>
          {/* OVR */}
          <div style={{background:"rgba(255,255,255,.05)",border:"1px solid rgba(255,255,255,.1)",borderRadius:12,padding:bp.isMobile?"9px 13px":"13px 18px",textAlign:"center",minWidth:bp.isMobile?70:90}}>
            <div style={{fontSize:9,color:"rgba(255,255,255,.4)",letterSpacing:"1.5px",textTransform:"uppercase",marginBottom:2}}>{t.ovrLbl}</div>
            <div style={{fontSize:bp.isMobile?30:42,fontWeight:900,color:"#fff",lineHeight:1,letterSpacing:"-2px"}}>{overall}</div>
            <div style={{fontSize:9,color:"rgba(255,255,255,.4)",marginTop:2}}>{t.overallLbl}</div>
          </div>
        </div>

        {/* ── FIX 1: 4-column grid, no gap/waste ── */}
        <div style={{position:"relative",display:"grid",gridTemplateColumns:"1fr 1fr 1fr 1fr",gap:bp.isMobile?5:8}}>
          {[["17",t.totalTests,"#8B83FF"],["51",t.totalQAnswered,"#34D399"],[String(weekScore),t.thisWeek,"#FBBF24"],["10",t.avgScore,"#94A3B8"]].map(([v,l,c])=>(
            <div key={l} style={{background:"rgba(255,255,255,.05)",border:"1px solid rgba(255,255,255,.07)",borderRadius:9,padding:bp.isMobile?"8px 4px":"11px",textAlign:"center"}}>
              <div style={{fontSize:bp.isMobile?16:20,fontWeight:800,color:"#fff"}}>{v}</div>
              <div style={{fontSize:bp.isMobile?8:9,color:"rgba(255,255,255,.4)",marginTop:2,lineHeight:1.2}}>{l}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{padding:bp.isMobile?"12px 14px":`${p}px`,display:"flex",flexDirection:"column",gap:bp.isMobile?12:16}}>
        {/* ROW 1: Radar + Rings */}
        <div style={{display:"grid",gridTemplateColumns:bp.isMobile?"1fr":bp.isTablet?"1fr 1fr":"320px 1fr",gap:bp.isMobile?12:16,alignItems:"start"}}>
          {/* Skill radar */}
          <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,padding:bp.isMobile?14:20}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
              <div><div style={{fontSize:14,fontWeight:700,color:C.text}}>{t.skillMap}</div><div style={{fontSize:11,color:C.textMuted}}>{t.bloomsTitle} · {selSubj.name}</div></div>
              <div style={{display:"flex",alignItems:"center",gap:5}}><div style={{width:9,height:9,borderRadius:"50%",background:selSubj.color}}/><span style={{fontSize:11,color:C.textSub,fontWeight:600}}>{selSubj.name}</span></div>
            </div>
            <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:14,flexWrap:"wrap"}}>
              <RadarChart data={selSubj.blooms} size={bp.isMobile?148:165} color={selSubj.color}/>
              <div style={{display:"flex",flexDirection:"column",gap:6}}>
                {BLOOMS_LABELS.map((lbl,i)=>{
                  const key=Object.keys(selSubj.blooms)[i];
                  const val=selSubj.blooms[key];
                  return (
                    <div key={lbl} style={{display:"flex",alignItems:"center",gap:7,minWidth:108}}>
                      <div style={{fontSize:10,color:C.textSub,width:62}}>{lbl}</div>
                      <div style={{flex:1,height:4,background:C.border,borderRadius:99,overflow:"hidden"}}><div style={{height:4,width:`${val}%`,background:selSubj.color,borderRadius:99}}/></div>
                      <div style={{fontSize:10,fontWeight:700,color:C.text,width:22,textAlign:"right"}}>{val}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Mastery rings + IRT panel */}
          <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,padding:bp.isMobile?14:20}}>
            <div style={{fontSize:14,fontWeight:700,color:C.text,marginBottom:14}}>{t.masteryPerSubject}</div>
            <div style={{display:"grid",gridTemplateColumns:bp.isMobile?"repeat(3,1fr)":"repeat(5,1fr)",gap:bp.isMobile?8:10,marginBottom:14}}>
              {SUBJECTS.map(s=>(
                <button key={s.id} onClick={()=>setSelSubj(s)} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:5,padding:"9px 4px",border:`1.5px solid ${selSubj.id===s.id?s.color:C.border}`,borderRadius:11,background:selSubj.id===s.id?s.bg:C.bg,cursor:"pointer"}}>
                  <Ring pct={Math.round(s.mastery*100)} color={s.color} size={bp.isMobile?54:64}/>
                  <div style={{fontSize:11,fontWeight:700,color:selSubj.id===s.id?s.color:C.textSub}}>{s.name}</div>
                </button>
              ))}
            </div>
            <div style={{background:selSubj.bg,borderRadius:11,padding:"12px 14px"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                <div><div style={{fontSize:12,fontWeight:700,color:selSubj.color}}>{t.irtAbility} · {selSubj.name}</div><div style={{fontSize:10,color:C.textSub,marginTop:1}}>{t.irtLabel} {selSubj.mastery.toFixed(2)} · {mastLvl}</div></div>
                <div style={{fontSize:22,fontWeight:900,color:selSubj.color}}>{abilPct}</div>
              </div>
              <div style={{height:6,background:"rgba(0,0,0,.1)",borderRadius:99,overflow:"hidden"}}><div style={{height:6,width:`${abilPct}%`,background:selSubj.color,borderRadius:99}}/></div>
              <Btn onClick={()=>onStartQuiz(selSubj)} full style={{marginTop:10,background:selSubj.color}}>{t.practice} {selSubj.name} →</Btn>
            </div>
          </div>
        </div>

        {/* ROW 2: Activity + Trend */}
        <div style={{display:"grid",gridTemplateColumns:bp.isMobile?"1fr":"1fr 1fr",gap:bp.isMobile?12:16}}>
          <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,padding:bp.isMobile?14:20}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
              <div><div style={{fontSize:14,fontWeight:700,color:C.text}}>{t.weeklyActivity}</div><div style={{fontSize:11,color:C.textMuted}}>{weekTotal} {t.activeDays}</div></div>
              <Badge bg={C.greenLight} color={C.green}>{weekTotal} {t.activeDays}</Badge>
            </div>
            <BarChart7 data={ACTIVITY_7D} color={C.brand}/>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:7,marginTop:10}}>
              {[[String(weekScore),t.totalQs,C.brand],[String(Math.max(...ACTIVITY_7D.map(d=>d.score))),t.bestDay,C.green],[weekTotal+"/7",t.activeDays,C.amber]].map(([v,l,c])=>(
                <div key={l} style={{background:C.bg,borderRadius:7,padding:"7px 8px",textAlign:"center"}}>
                  <div style={{fontSize:14,fontWeight:800,color:c}}>{v}</div>
                  <div style={{fontSize:9,color:C.textMuted,marginTop:1}}>{l}</div>
                </div>
              ))}
            </div>
          </div>
          <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,padding:bp.isMobile?14:20}}>
            <div style={{fontSize:14,fontWeight:700,color:C.text,marginBottom:3}}>{t.masteryTrend}</div>
            <div style={{fontSize:11,color:C.textMuted,marginBottom:12}}>{t.last5weeks}</div>
            <div style={{display:"flex",flexDirection:"column",gap:11}}>
              {[{s:SUBJECTS[0],key:"math"},{s:SUBJECTS[1],key:"science"},{s:SUBJECTS[2],key:"english"}].map(({s,key})=>(
                <div key={key}>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
                    <div style={{fontSize:12,color:C.textSub,fontWeight:500}}>{s.icon} {s.name}</div>
                    <div style={{fontSize:12,fontWeight:800,color:s.color}}>{Math.round(MASTERY_TREND[4][key]*100)}%</div>
                  </div>
                  <Sparkline points={MASTERY_TREND.map(w=>w[key])} color={s.color} h={34}/>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ROW 3: Recent tests + Quick start + Leaderboard mini */}
        <div style={{display:"grid",gridTemplateColumns:bp.isMobile?"1fr":"1fr 1fr",gap:bp.isMobile?12:16}}>
          <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,padding:bp.isMobile?14:20}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
              <div style={{fontSize:14,fontWeight:700,color:C.text}}>{t.recentSessions}</div>
              <button style={{fontSize:12,color:C.brand,background:"none",border:"none",cursor:"pointer",fontFamily:"inherit",fontWeight:600}}>{t.viewAll} →</button>
            </div>
            <div style={{display:"flex",flexDirection:"column",gap:7}}>
              {HISTORY.slice(0,4).map(h=>{
                const s=SUBJECTS.find(s=>s.name===h.subject)||SUBJECTS[0];
                const pct=Math.round(h.mastery*100);
                return (
                  <div key={h.id} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 11px",background:C.bg,borderRadius:9}}>
                    <div style={{width:30,height:30,borderRadius:8,background:s.bg,display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,color:s.color,fontWeight:700,flexShrink:0}}>{s.icon}</div>
                    <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:600,color:C.text}}>{h.subject}</div><div style={{fontSize:10,color:C.textMuted}}>{h.date}</div></div>
                    <div style={{textAlign:"right",flexShrink:0}}>
                      <div style={{fontSize:14,fontWeight:800,color:h.score>0?C.text:C.textMuted}}>{h.score>0?h.score:"–"}</div>
                      <Badge bg={pct>45?C.greenLight:C.brandLight} color={pct>45?C.green:C.brand} style={{fontSize:10}}>{pct}%</Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:10}}>
            <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,padding:bp.isMobile?14:20,flex:1}}>
              <div style={{fontSize:14,fontWeight:700,color:C.text,marginBottom:12}}>{t.startPractice}</div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                {SUBJECTS.slice(0,4).map(s=>(
                  <button key={s.id} onClick={()=>onStartQuiz(s)} style={{display:"flex",alignItems:"center",gap:8,padding:"10px 11px",background:s.bg,border:`1px solid ${s.color}20`,borderRadius:9,cursor:"pointer",textAlign:"left"}}
                    onMouseEnter={e=>{e.currentTarget.style.borderColor=s.color;}} onMouseLeave={e=>{e.currentTarget.style.borderColor=`${s.color}20`;}}>
                    <span style={{fontSize:17,color:s.color}}>{s.icon}</span>
                    <div><div style={{fontSize:12,fontWeight:700,color:C.text}}>{s.name}</div><div style={{fontSize:10,color:C.textMuted}}>{Math.round(s.mastery*100)}%</div></div>
                  </button>
                ))}
              </div>
            </div>
            {/* Leaderboard mini */}
            <div style={{background:"linear-gradient(135deg,#0F1117,#1A1D2E)",border:"1px solid rgba(255,255,255,.07)",borderRadius:16,padding:bp.isMobile?12:16}}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:9}}>
                <div style={{fontSize:13,fontWeight:700,color:"#fff"}}>{t.top3}</div>
                <span style={{fontSize:10,color:"rgba(255,255,255,.35)"}}>{t.allSubjects}</span>
              </div>
              {LEADERS.slice(0,3).map((r,i)=>(
                <div key={r.rank} style={{display:"flex",alignItems:"center",gap:9,padding:"6px 0",borderBottom:i<2?"1px solid rgba(255,255,255,.05)":"none"}}>
                  <div style={{fontSize:15,width:22}}>{r.rank===1?"🥇":r.rank===2?"🥈":"🥉"}</div>
                  <Av ini={r.ini} size={24} bg={r.rank===1?"#F59E0B":r.rank===2?"#94A3B8":"#CD7C3A"}/>
                  <div style={{flex:1}}><div style={{fontSize:12,fontWeight:600,color:"rgba(255,255,255,.85)"}}>{r.name}</div></div>
                  <div style={{fontSize:13,fontWeight:800,color:"#fff"}}>{r.score}</div>
                </div>
              ))}
              <div style={{marginTop:7,paddingTop:7,borderTop:"1px dashed rgba(255,255,255,.1)",display:"flex",alignItems:"center",gap:8}}>
                <span style={{fontSize:11,color:"rgba(255,255,255,.35)",width:22}}>#12</span>
                <Av ini="AR" size={22} bg={C.brand}/>
                <span style={{flex:1,fontSize:11,color:"rgba(255,255,255,.55)"}}>Ahmad Rizky</span>
                <span style={{fontSize:12,fontWeight:800,color:"#8B83FF"}}>75</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   PRACTICE
═══════════════════════════════════════════════════ */
function Practice({onStartQuiz}) {
  const {C,t}=useApp();
  const bp=useBreakpoint();
  const p=bp.isMobile?14:bp.isTablet?20:28;
  return (
    <div style={{flex:1,padding:p,overflowY:"auto",paddingBottom:bp.isMobile?86:p}}>
      {!bp.isMobile&&<div style={{marginBottom:16}}><h1 style={{fontSize:20,fontWeight:800,color:C.text}}>{t.practice}</h1><p style={{fontSize:13,color:C.textSub}}>{t.continueLearning}</p></div>}
      <div style={{display:"grid",gridTemplateColumns:bp.isMobile?"1fr":"1fr 1fr",gap:bp.isMobile?10:14}}>
        {SUBJECTS.map(s=>{
          const pct=Math.round(s.mastery*100);
          const lvl=pct>=80?"Expert":pct>=60?"Mahir":pct>=40?"Menengah":pct>=20?"Basic":"Foundational";
          return (
            <div key={s.id} style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,padding:bp.isMobile?14:20,cursor:"pointer"}}
              onMouseEnter={e=>{e.currentTarget.style.borderColor=s.color;}} onMouseLeave={e=>{e.currentTarget.style.borderColor=C.border;}}>
              <div style={{display:"flex",alignItems:"flex-start",gap:12,marginBottom:12}}>
                <div style={{width:46,height:46,borderRadius:12,background:s.bg,display:"flex",alignItems:"center",justifyContent:"center",fontSize:20,color:s.color,fontWeight:700,flexShrink:0}}>{s.icon}</div>
                <div style={{flex:1}}><div style={{display:"flex",alignItems:"center",gap:7,marginBottom:2}}><div style={{fontSize:15,fontWeight:800,color:C.text}}>{s.name}</div><Badge bg={s.bg} color={s.color}>{LEVEL_ICON[lvl]} {lvl}</Badge></div><div style={{fontSize:12,color:C.textMuted}}>{s.grade}</div></div>
                <Ring pct={pct} color={s.color} size={50}/>
              </div>
              <div style={{marginBottom:10}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}><span style={{fontSize:11,color:C.textSub}}>{t.irtLabel} {s.mastery.toFixed(2)}</span><span style={{fontSize:11,fontWeight:700,color:s.color}}>{pct}%</span></div>
                <div style={{height:5,background:C.bg,borderRadius:99,overflow:"hidden",border:`1px solid ${C.border}`}}><div style={{height:5,width:`${pct}%`,background:s.color,borderRadius:99}}/></div>
                <div style={{fontSize:10,color:C.textMuted,marginTop:3}}>{pct===0?t.notStarted:`${100-pct}% → next level`}</div>
              </div>
              <div style={{display:"flex",gap:3,marginBottom:12}}>
                {Object.entries(s.blooms).map(([k,v])=>(
                  <div key={k} style={{flex:1,textAlign:"center"}}>
                    <div style={{height:18,background:C.bg,borderRadius:3,overflow:"hidden",display:"flex",alignItems:"flex-end"}}><div style={{width:"100%",height:`${v}%`,background:v>60?s.color:v>30?s.color+"80":C.border,borderRadius:3}}/></div>
                    <div style={{fontSize:7.5,color:C.textMuted,marginTop:2}}>{k}</div>
                  </div>
                ))}
              </div>
              {s.recentTests.length>0&&<div style={{display:"flex",gap:5,marginBottom:12}}>{s.recentTests.slice(0,3).map((test,i)=><div key={i} style={{flex:1,background:C.bg,borderRadius:7,padding:"6px 7px",textAlign:"center"}}><div style={{fontSize:13,fontWeight:800,color:test.score>0?C.text:C.textMuted}}>{test.score>0?test.score:"–"}</div><div style={{fontSize:9,color:C.textMuted}}>{test.date}</div></div>)}</div>}
              <Btn onClick={()=>onStartQuiz(s)} full style={{background:s.color,fontSize:14}}>{pct===0?t.startBtn:t.continueBtn} {s.name} →</Btn>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   QUIZ
═══════════════════════════════════════════════════ */
function QuizScreen({subject,onBack}) {
  const {C,t}=useApp();
  const bp=useBreakpoint();
  const [phase,setPhase]=useState("prestart");
  const [qIdx,setQIdx]=useState(0);
  const [sel,setSel]=useState(null);
  const [tf,setTf]=useState(null);
  const [sa,setSa]=useState("");
  const [fb,setFb]=useState(null);
  const [streak,setStreak]=useState(0);
  const [score,setScore]=useState(0);
  const [correct,setCorrect]=useState(0);
  const [timeLeft,setTime]=useState(60);
  const [ability,setAbility]=useState(subject.mastery);
  const [soundOn,setSound]=useState(true);
  const [showH,setShowH]=useState(false);
  const timer=useRef(null);
  const q=QUESTIONS[qIdx];
  const isFb=phase==="feedback";
  const isOk=isFb&&fb&&fb.ok;
  const pct=Math.round(ability*100);

  useEffect(()=>{
    if(phase!=="active")return;
    setTime(60);
    timer.current=setInterval(()=>setTime(t=>{if(t<=1){clearInterval(timer.current);doSub(undefined,true);return 0;}return t-1;}),1000);
    return()=>clearInterval(timer.current);
  },[phase,qIdx]);

  const doSub=useCallback((override,timeout)=>{
    clearInterval(timer.current);
    const ans=override!==undefined?override:q.type==="multiple_choice"?sel:q.type==="true_false"?tf:sa.trim()||null;
    let ok=false;
    if(!timeout&&ans!==null){
      if(q.type==="multiple_choice")ok=ans===q.correct;
      else if(q.type==="true_false")ok=ans===q.correct;
      else ok=String(ans).trim()===String(q.correct).trim();
    }
    const base=Math.round(q.difficulty*100);
    const tb=timeLeft>50?.5:timeLeft>40?.3:timeLeft>20?.1:0;
    const sm=streak>=10?2:streak>=5?1.5:streak>=3?1.25:1;
    const gained=ok?Math.round(base*(1+tb)*sm):0;
    setFb({ok,score:gained});
    setStreak(ok?streak+1:0);
    if(ok){setScore(s=>s+gained);setCorrect(c=>c+1);}
    setAbility(a=>ok?Math.min(1,a+.06):Math.max(0,a-.04));
    setPhase("feedback");
  },[q,sel,tf,sa,timeLeft,streak]);

  const next=()=>{
    if(qIdx>=QUESTIONS.length-1){setPhase("result");return;}
    setQIdx(i=>i+1);setSel(null);setTf(null);setSa("");setFb(null);setShowH(false);setPhase("active");
  };
  const canSub=q.type==="multiple_choice"?sel!==null:q.type==="true_false"?tf!==null:sa.trim().length>0;

  if(phase==="prestart")return(
    <div style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",background:C.bg,padding:bp.isMobile?14:40,paddingBottom:bp.isMobile?96:40}}>
      <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:20,padding:bp.isMobile?"24px 18px":"44px 48px",maxWidth:460,width:"100%",textAlign:"center"}}>
        <div style={{width:60,height:60,borderRadius:15,background:subject.bg,display:"flex",alignItems:"center",justifyContent:"center",fontSize:26,color:subject.color,fontWeight:800,margin:"0 auto 14px"}}>{subject.icon}</div>
        <div style={{fontSize:22,fontWeight:800,color:C.text}}>{subject.name}</div>
        <div style={{fontSize:13,color:C.textSub,margin:"4px 0 16px"}}>{subject.grade} · ~10 {t.questionsPerSession}</div>
        <div style={{display:"flex",justifyContent:"center",marginBottom:18}}><Ring pct={Math.round(subject.mastery*100)} color={subject.color} size={80} label={t.masteryLabel}/></div>
        <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:10,marginBottom:18}}>
          <span style={{fontSize:13,color:C.textSub}}>{t.sound}</span>
          <button onClick={()=>setSound(s=>!s)} style={{padding:"5px 14px",border:`1px solid ${C.border}`,borderRadius:7,background:soundOn?C.brandLight:C.bg,color:soundOn?C.brand:C.textSub,fontFamily:"inherit",fontSize:12,fontWeight:600,cursor:"pointer"}}>{soundOn?"🔊 ON":"🔇 OFF"}</button>
        </div>
        <Btn onClick={()=>setPhase("active")} lg full style={{background:subject.color}}>{t.startNow}</Btn>
        <button onClick={onBack} style={{marginTop:12,background:"none",border:"none",color:C.textMuted,fontSize:13,cursor:"pointer"}}>{t.backBtn}</button>
      </div>
    </div>
  );

  if(phase==="result")return(
    <div style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",background:C.bg,padding:bp.isMobile?14:40,paddingBottom:bp.isMobile?96:40}}>
      <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:20,padding:bp.isMobile?"24px 18px":"44px 48px",maxWidth:480,width:"100%",textAlign:"center"}}>
        <div style={{fontSize:48,marginBottom:10}}>🎉</div>
        <div style={{fontSize:22,fontWeight:800,color:C.text}}>{t.sessionDone}</div>
        <div style={{fontSize:13,color:C.textSub,margin:"4px 0 18px"}}>{t.sessionDoneDesc} {subject.name}</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:18}}>
          {[[t.score,score,C.brand],[t.correct,`${correct}/${QUESTIONS.length}`,C.green],[t.maxStreak,`${streak}×`,C.amber],[t.masteryLabel,`${pct}%`,subject.color]].map(([l,v,c])=>(
            <div key={l} style={{background:C.bg,borderRadius:10,padding:"13px"}}>
              <div style={{fontSize:10,color:C.textMuted,textTransform:"uppercase",letterSpacing:".5px"}}>{l}</div>
              <div style={{fontSize:24,fontWeight:800,color:c}}>{v}</div>
            </div>
          ))}
        </div>
        <div style={{display:"flex",gap:10,justifyContent:"center",flexWrap:"wrap"}}>
          <Btn onClick={()=>{setPhase("prestart");setQIdx(0);setScore(0);setCorrect(0);setStreak(0);setFb(null);setSel(null);setTf(null);setSa("");setAbility(subject.mastery);}}>{t.playAgain}</Btn>
          <Btn onClick={onBack} ghost>{t.toDashboard}</Btn>
        </div>
      </div>
    </div>
  );

  return(
    <div style={{flex:1,background:C.bg,overflowY:"auto",paddingBottom:bp.isMobile?80:0,display:"flex",flexDirection:"column"}}>
      <div style={{position:"sticky",top:0,zIndex:99,background:C.surface,borderBottom:`1px solid ${C.border}`,padding:bp.isMobile?"10px 14px":"12px 24px",display:"flex",alignItems:"center",gap:bp.isMobile?8:10,flexWrap:"wrap"}}>
        <button onClick={onBack} style={{background:"none",border:"none",color:C.textSub,fontSize:bp.isMobile?20:14,cursor:"pointer",fontFamily:"inherit",padding:"2px 6px 2px 0",lineHeight:1}}>←</button>
        <span style={{fontSize:14,fontWeight:700,color:C.text}}>{subject.name}</span>
        <div style={{display:"flex",gap:6,flex:1,flexWrap:"wrap",alignItems:"center"}}>
          <span style={{fontSize:11,fontWeight:500,padding:"4px 10px",borderRadius:999,background:C.bg,border:`1px solid ${C.border}`,color:C.textSub}}>Q {qIdx+1}/{QUESTIONS.length}</span>
          {streak>=3&&<span style={{fontSize:11,fontWeight:700,padding:"4px 10px",borderRadius:999,background:"#FEF3C7",color:C.amber}}>🔥 {streak}×</span>}
          <span style={{fontSize:11,fontWeight:500,padding:"4px 10px",borderRadius:999,background:C.greenLight,color:C.green}}>↑ {pct}%</span>
        </div>
        <button onClick={()=>setSound(s=>!s)} style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:7,padding:"4px 8px",cursor:"pointer",fontSize:14,color:C.textSub}}>{soundOn?"🔊":"🔇"}</button>
      </div>
      <div style={{height:5,background:C.border,flexShrink:0}}>
        <div style={{height:5,transition:"width 1s linear,background .3s",width:isFb?"100%":`${(timeLeft/60)*100}%`,background:isFb?(isOk?C.green:C.red):timeLeft<10?C.red:timeLeft<20?C.amber:subject.color}}/>
      </div>
      <div style={{padding:bp.isMobile?"12px":"20px 32px",flex:1}}>
        <div style={{background:C.surface,border:`1.5px solid ${isFb?(isOk?C.green:C.red):C.border}`,borderRadius:16,padding:bp.isMobile?"15px":"26px 30px",maxWidth:bp.isDesktop?760:"100%",margin:"0 auto"}}>
          {isFb&&(
            <div style={{background:isOk?C.greenLight:C.redLight,borderRadius:10,padding:"12px 14px",marginBottom:14,display:"flex",alignItems:"center",justifyContent:"space-between"}}>
              <div style={{display:"flex",alignItems:"center",gap:10}}>
                <div style={{width:34,height:34,borderRadius:"50%",background:isOk?C.green:C.red,color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontSize:15}}>{isOk?"✓":"✗"}</div>
                <div>
                  <div style={{fontSize:15,fontWeight:800,color:isOk?"#085041":"#7F1D1D"}}>{isOk?t.correct_fb:t.wrong_fb}</div>
                  <div style={{fontSize:11,color:isOk?C.green:C.red}}>{isOk?`${t.streakLbl} ${streak}×`:t.canRepeat}</div>
                </div>
              </div>
              {isOk&&<div style={{textAlign:"right"}}><div style={{fontSize:22,fontWeight:900,color:"#085041"}}>+{fb.score}</div><div style={{fontSize:10,color:C.green}}>pts</div></div>}
            </div>
          )}
          <div style={{display:"flex",gap:6,marginBottom:10,flexWrap:"wrap",alignItems:"center"}}>
            <Badge bg={C.brandLight} color={C.brand}>{q.tag}</Badge>
            <Badge bg={C.bg} color={C.textSub}>{q.blooms}</Badge>
            <Badge bg={C.bg} color={C.textSub}>Diff {q.difficulty}</Badge>
            {!isFb&&<span style={{marginLeft:"auto",fontSize:12,color:timeLeft<10?C.red:C.textMuted}}>⏱ {timeLeft}s</span>}
          </div>
          <div style={{fontSize:bp.isMobile?14:15,color:C.text,lineHeight:1.7,marginBottom:16}}>{q.text}</div>
          {q.type==="multiple_choice"&&(
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:bp.isMobile?8:9,marginBottom:12}}>
              {q.options.map((opt,i)=>{
                let bg=C.surface,border=`1px solid ${C.border}`,clr=C.text;
                if(isFb){if(i===q.correct){bg=C.greenLight;border=`1.5px solid ${C.green}`;clr="#085041";}else if(i===sel&&i!==q.correct){bg=C.redLight;border=`1.5px solid ${C.red}`;clr="#7F1D1D";}}
                else if(sel===i){bg=C.brandLight;border=`1.5px solid ${C.brand}`;clr=C.brand;}
                const dBg=(isFb&&i===q.correct)?C.green:(!isFb&&sel===i)?C.brand:"transparent";
                const dBd=(isFb&&i===q.correct)?`2px solid ${C.green}`:(!isFb&&sel===i)?`2px solid ${C.brand}`:`1.5px solid ${C.borderMid}`;
                return(
                  <button key={i} disabled={isFb} onClick={()=>setSel(i)} style={{display:"flex",alignItems:"center",gap:9,padding:bp.isMobile?"11px 12px":"13px 15px",border,borderRadius:9,background:bg,color:clr,cursor:isFb?"default":"pointer",fontFamily:"inherit",fontSize:bp.isMobile?13:14,textAlign:"left",fontWeight:500,minHeight:bp.isMobile?52:46}}>
                    <span style={{width:22,height:22,borderRadius:"50%",flexShrink:0,border:dBd,background:dBg,color:dBg!=="transparent"?"#fff":C.textSub,display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,fontWeight:800}}>{String.fromCharCode(65+i)}</span>{opt}
                  </button>
                );
              })}
            </div>
          )}
          {q.type==="true_false"&&(
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:bp.isMobile?10:12,marginBottom:12}}>
              {["true","false"].map(val=>{
                let bg=C.surface,border=`1px solid ${C.border}`,clr=C.text;
                if(isFb){if(val===q.correct){bg=C.greenLight;border=`1.5px solid ${C.green}`;clr="#085041";}else if(tf===val){bg=C.redLight;border=`1.5px solid ${C.red}`;clr="#7F1D1D";}}
                else if(tf===val){bg=val==="true"?C.greenLight:C.redLight;border=`1.5px solid ${val==="true"?C.green:C.red}`;clr=val==="true"?"#085041":"#7F1D1D";}
                return <button key={val} disabled={isFb} onClick={()=>setTf(val)} style={{padding:bp.isMobile?"18px":"20px",border,borderRadius:10,background:bg,color:clr,fontFamily:"inherit",fontSize:bp.isMobile?15:17,fontWeight:800,cursor:isFb?"default":"pointer",minHeight:bp.isMobile?62:68}}>{val==="true"?"✓ TRUE":"✗ FALSE"}</button>;
              })}
            </div>
          )}
          {q.type==="short_answer"&&(
            <div style={{marginBottom:12}}>
              <input value={sa} onChange={e=>setSa(e.target.value)} disabled={isFb} placeholder="Type your answer..."
                style={{width:"100%",padding:"13px 15px",border:`1px solid ${C.border}`,borderRadius:9,fontFamily:"inherit",fontSize:15,color:C.text,background:isFb?C.bg:C.surface,outline:"none",boxSizing:"border-box"}}
                onFocus={e=>{e.target.style.borderColor=subject.color;}} onBlur={e=>{e.target.style.borderColor=C.border;}}/>
              {isFb&&!fb.ok&&<div style={{marginTop:6,fontSize:13,color:C.green}}>✓ {t.correctAnswer}: <strong>{q.correct}</strong></div>}
            </div>
          )}
          {isFb&&(
            <div style={{background:C.bg,borderRadius:10,padding:"13px 15px",marginBottom:12}}>
              <div style={{fontSize:13,fontWeight:700,color:C.text,marginBottom:4}}>💡 {t.explanation}</div>
              <div style={{fontSize:13,color:C.textSub,lineHeight:1.7}}>{q.explanation}</div>
              {q.hints.length>0&&<button onClick={()=>setShowH(h=>!h)} style={{marginTop:6,background:"none",border:"none",color:C.brand,fontSize:12,cursor:"pointer",fontFamily:"inherit"}}>{showH?t.hintsHide:t.hintsShow}</button>}
              {showH&&<ul style={{marginTop:5,paddingLeft:16}}>{q.hints.map((h,i)=><li key={i} style={{fontSize:12,color:C.textSub,lineHeight:1.6}}>{h}</li>)}</ul>}
            </div>
          )}
          <div style={{display:"flex",justifyContent:isFb?"flex-end":"space-between",alignItems:"center"}}>
            {!isFb&&<span style={{fontSize:12,color:timeLeft<10?C.red:C.textMuted}}>{timeLeft<10?`⚠ ${timeLeft}s`:`${timeLeft}s ${t.secsLeft}`}</span>}
            {isFb?<Btn onClick={next}>{t.nextQuestion}</Btn>:<Btn onClick={()=>doSub(undefined,false)} disabled={!canSub} style={{background:subject.color}}>{t.submitAnswer}</Btn>}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   LEADERBOARD
═══════════════════════════════════════════════════ */
function LeaderboardScreen() {
  const {C,t}=useApp();
  const bp=useBreakpoint();
  const [subj,setSubj]=useState("all");
  const [period,setPeriod]=useState("alltime");
  const [searchOpen,setSearchOpen]=useState(false);
  const [search,setSearch]=useState("");
  const searchRef=useRef(null);
  const p=bp.isMobile?14:bp.isTablet?20:28;

  useEffect(()=>{if(searchOpen&&searchRef.current)searchRef.current.focus();},[searchOpen]);

  const filtered=LEADERS.filter(r=>r.name.toLowerCase().includes(search.toLowerCase()));
  const podium=[LEADERS.find(r=>r.rank===2),LEADERS.find(r=>r.rank===1),LEADERS.find(r=>r.rank===3)].filter(Boolean);
  const rest=filtered.filter(r=>r.rank>3&&!r.isMe);
  const me=LEADERS.find(r=>r.isMe);
  const mBd={1:"#F59E0B",2:"#94A3B8",3:"#CD7C3A"};
  const mAv={1:"#F59E0B",2:"#94A3B8",3:"#CD7C3A"};
  const mBg=(r)=>r===1?"rgba(245,158,11,.12)":r===2?"rgba(148,163,184,.1)":"rgba(205,124,58,.1)";

  return(
    <div style={{flex:1,padding:p,overflowY:"auto",paddingBottom:bp.isMobile?86:p}}>
      {!bp.isMobile&&<><h1 style={{fontSize:20,fontWeight:800,color:C.text,marginBottom:4}}>{t.leaderboard}</h1><p style={{fontSize:13,color:C.textSub,marginBottom:14}}>{t.myPosition}</p></>}

      {/* Filters */}
      <div style={{display:"flex",gap:7,marginBottom:14,flexWrap:"wrap",alignItems:"center"}}>
        {/* Subject tabs */}
        <div style={{display:"flex",background:C.surface,border:`1px solid ${C.border}`,borderRadius:9,padding:3,gap:2}}>
          {[[t.allSubjectsTab,t.allSubjectsTab],["Math","Math"],["Science","Science"],["English","English"]].map(([id,lbl])=>(
            <button key={id} onClick={()=>setSubj(id)} style={{padding:bp.isMobile?"5px 9px":"6px 13px",border:"none",borderRadius:7,background:subj===id?C.brand:"transparent",color:subj===id?"#fff":C.textSub,fontFamily:"inherit",fontSize:bp.isMobile?11:12,fontWeight:600,cursor:"pointer"}}>{lbl}</button>
          ))}
        </div>
        {/* Period tabs */}
        {!bp.isMobile&&(
          <div style={{display:"flex",background:C.surface,border:`1px solid ${C.border}`,borderRadius:9,padding:3,gap:2}}>
            {[[t.allTime,t.allTime],[t.weekly,t.weekly],[t.monthly,t.monthly]].map(([id,lbl])=>(
              <button key={id} onClick={()=>setPeriod(id)} style={{padding:"6px 13px",border:"none",borderRadius:7,background:period===id?C.brand:"transparent",color:period===id?"#fff":C.textSub,fontFamily:"inherit",fontSize:12,fontWeight:600,cursor:"pointer"}}>{lbl}</button>
            ))}
          </div>
        )}
        {/* FIX 2b: Search icon only — expand on click */}
        <div style={{marginLeft:"auto",display:"flex",alignItems:"center",gap:6}}>
          {searchOpen&&(
            <input ref={searchRef} value={search} onChange={e=>setSearch(e.target.value)}
              placeholder={t.searchPlaceholder}
              style={{padding:"7px 12px",border:`1px solid ${C.border}`,borderRadius:9,background:C.surface,fontFamily:"inherit",fontSize:13,color:C.text,outline:"none",width:bp.isMobile?130:170}}
              onBlur={()=>{if(!search){setSearchOpen(false);}}}
            />
          )}
          <button
            onClick={()=>{if(searchOpen&&search){setSearch("");setSearchOpen(false);}else{setSearchOpen(o=>!o);}}}
            style={{width:36,height:36,border:`1px solid ${C.border}`,borderRadius:9,background:searchOpen?C.brandLight:C.surface,color:searchOpen?C.brand:C.textSub,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",fontSize:16}}
          >🔍</button>
        </div>
      </div>

      {/* FIX 2a: Compact horizontal podium — 3 equal columns, not portrait */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1.08fr 1fr",gap:bp.isMobile?6:10,marginBottom:14}}>
        {podium.map(r=>(
          <div key={r.rank} style={{
            background:mBg(r.rank),
            border:`1.5px solid ${mBd[r.rank]}`,
            borderRadius:12,
            padding:bp.isMobile?"10px 6px":"14px 10px",
            textAlign:"center",
            paddingTop:r.rank===1?(bp.isMobile?14:18):(bp.isMobile?10:14),
          }}>
            <div style={{fontSize:bp.isMobile?18:22,marginBottom:4}}>{r.rank===1?"🥇":r.rank===2?"🥈":"🥉"}</div>
            <Av ini={r.ini} size={bp.isMobile?28:36} bg={mAv[r.rank]} style={{margin:"0 auto 5px"}}/>
            <div style={{fontSize:bp.isMobile?11:13,fontWeight:700,color:C.text,marginBottom:2}}>{r.name}</div>
            {!bp.isMobile&&<Badge bg={C.brandLight} color={C.brand} style={{marginBottom:4}}>{LEVEL_ICON[r.level]||""} {r.level}</Badge>}
            <div style={{fontSize:bp.isMobile?16:20,fontWeight:900,color:C.text}}>{r.score}</div>
          </div>
        ))}
      </div>

      {/* Rank 4+ */}
      <div style={{display:"flex",flexDirection:"column",gap:6,marginBottom:10}}>
        {rest.map(r=>(
          <div key={r.rank} style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:10,padding:"10px 13px",display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontSize:12,fontWeight:700,color:C.textMuted,width:26,flexShrink:0}}>#{r.rank}</span>
            <Av ini={r.ini} size={28} bg={C.bg} fgColor={C.brand}/>
            <div style={{flex:1,minWidth:0}}>
              <span style={{fontSize:13,fontWeight:600,color:C.text}}>{r.name}</span>
              {!bp.isMobile&&<Badge bg={C.brandLight} color={C.brand} style={{marginLeft:8}}>{LEVEL_ICON[r.level]||""} {r.level}</Badge>}
            </div>
            <span style={{fontSize:14,fontWeight:800,color:C.text}}>{r.score}</span>
          </div>
        ))}
      </div>

      {me&&(
        <div style={{borderTop:`1px dashed ${C.borderMid}`,paddingTop:10}}>
          <div style={{fontSize:11,color:C.textMuted,marginBottom:7}}>{t.myPosition}</div>
          <div style={{background:C.brandLight,border:`1.5px solid ${C.brand}`,borderRadius:10,padding:"11px 13px",display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontSize:13,fontWeight:800,color:C.brand,width:28,flexShrink:0}}>#{me.rank}</span>
            <Av ini={me.ini} size={28} bg={C.brand}/>
            <div style={{flex:1,minWidth:0}}><span style={{fontSize:13,fontWeight:700,color:C.text}}>{me.name}</span><Badge bg={C.brand} color="#fff" style={{marginLeft:6,fontSize:10}}>{t.youBadge}</Badge></div>
            <span style={{fontSize:15,fontWeight:900,color:C.brand}}>{me.score}</span>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   HISTORY
═══════════════════════════════════════════════════ */
function HistoryScreen() {
  const {C,t}=useApp();
  const bp=useBreakpoint();
  const [detail,setDetail]=useState(null);
  const p=bp.isMobile?14:bp.isTablet?20:28;

  if(detail)return(
    <div style={{flex:1,overflowY:"auto",paddingBottom:bp.isMobile?80:0}}>
      {bp.isMobile?<MobileTopBar title={detail.subject} onBack={()=>setDetail(null)}/>
        :<div style={{padding:`${p}px ${p}px 0`}}><button onClick={()=>setDetail(null)} style={{background:"none",border:"none",color:C.textSub,fontSize:13,cursor:"pointer",fontFamily:"inherit",marginBottom:4}}>← {t.history}</button></div>
      }
      <div style={{padding:bp.isMobile?14:p}}>
        {!bp.isMobile&&<h1 style={{fontSize:20,fontWeight:800,color:C.text,marginBottom:14}}>{detail.subject} — {detail.date}</h1>}
        <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:13,padding:bp.isMobile?"13px":"18px 22px",marginBottom:14,display:"flex",justifyContent:"space-between",flexWrap:"wrap",gap:10}}>
          <div style={{display:"flex",gap:bp.isMobile?14:20}}>
            {[[t.score,detail.score],[t.correct,`${detail.correct}/${detail.total}`],[t.masteryLabel,`${Math.round(detail.mastery*100)}%`]].map(([l,v])=>(
              <div key={l}><div style={{fontSize:10,color:C.textMuted,marginBottom:2}}>{l}</div><div style={{fontSize:bp.isMobile?20:22,fontWeight:800,color:C.text}}>{v}</div></div>
            ))}
          </div>
          <div style={{display:"flex",alignItems:"center",gap:8,background:C.greenLight,borderRadius:9,padding:"9px 13px"}}>
            <span style={{fontSize:13,fontWeight:700,color:C.textSub}}>{Math.round(detail.mastery*100)-5}%</span>
            <span style={{color:C.green}}>→</span>
            <span style={{fontSize:16,fontWeight:800,color:"#085041"}}>{Math.round(detail.mastery*100)}%</span>
          </div>
        </div>
        {QUESTIONS.map((q,qi)=>{
          const ok=qi%3!==2;
          return(
            <div key={q.id} style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:bp.isMobile?"13px":"18px 22px",marginBottom:9}}>
              <div style={{display:"flex",alignItems:"flex-start",gap:10,marginBottom:10}}>
                <div style={{width:25,height:25,borderRadius:"50%",background:ok?C.greenLight:C.redLight,color:ok?C.green:C.red,display:"flex",alignItems:"center",justifyContent:"center",fontWeight:800,fontSize:11,flexShrink:0}}>{qi+1}</div>
                <div style={{flex:1}}>
                  <div style={{fontSize:bp.isMobile?13:14,color:C.text,lineHeight:1.6}}>{q.text.substring(0,bp.isMobile?90:130)}...</div>
                  <div style={{display:"flex",gap:6,marginTop:4,flexWrap:"wrap"}}>
                    <Badge bg={C.brandLight} color={C.brand}>{q.tag}</Badge>
                    {ok?<Badge bg={C.greenLight} color={C.green}>+{Math.round(q.difficulty*100)} pts</Badge>:<Badge bg={C.redLight} color={C.red}>+0 pts</Badge>}
                  </div>
                </div>
              </div>
              <div style={{display:"grid",gridTemplateColumns:ok?"1fr":"1fr 1fr",gap:8,marginBottom:8}}>
                <div>
                  <div style={{fontSize:10,color:C.textMuted,marginBottom:3}}>{t.yourAnswer}</div>
                  <div style={{padding:"9px 12px",borderRadius:8,fontSize:12,background:ok?C.greenLight:C.redLight,border:`1px solid ${ok?C.green:C.red}`,color:ok?"#085041":"#7F1D1D"}}>
                    {ok?"✓":"✗"} {q.type==="multiple_choice"?(ok?q.options[q.correct]:q.options[0]):q.type==="true_false"?(ok?"TRUE":"FALSE"):ok?q.correct:"9"}
                  </div>
                </div>
                {!ok&&<div>
                  <div style={{fontSize:10,color:C.textMuted,marginBottom:3}}>{t.correctAnswer}</div>
                  <div style={{padding:"9px 12px",borderRadius:8,fontSize:12,background:C.greenLight,border:`1px solid ${C.green}`,color:"#085041"}}>✓ {q.type==="multiple_choice"?q.options[q.correct]:q.type==="true_false"?"TRUE":q.correct}</div>
                </div>}
              </div>
              <div style={{background:C.bg,borderRadius:9,padding:"10px 13px"}}>
                <div style={{fontSize:11,fontWeight:700,color:C.text,marginBottom:3}}>💡 {t.explanation}</div>
                <div style={{fontSize:12,color:C.textSub,lineHeight:1.6}}>{q.explanation}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return(
    <div style={{flex:1,padding:p,overflowY:"auto",paddingBottom:bp.isMobile?86:p}}>
      {!bp.isMobile&&<><h1 style={{fontSize:20,fontWeight:800,color:C.text,marginBottom:4}}>{t.testHistory}</h1><p style={{fontSize:13,color:C.textSub,marginBottom:16}}>{t.testHistoryDesc}</p></>}
      <div style={{display:"flex",flexDirection:"column",gap:8}}>
        {HISTORY.map(h=>{
          const s=SUBJECTS.find(subj=>subj.name===h.subject)||SUBJECTS[0];
          return(
            <button key={h.id} onClick={()=>setDetail(h)} style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:bp.isMobile?"12px 13px":"14px 18px",display:"flex",alignItems:"center",justifyContent:"space-between",cursor:"pointer",fontFamily:"inherit",textAlign:"left",width:"100%"}}
              onMouseEnter={e=>{e.currentTarget.style.borderColor=C.brand;}} onMouseLeave={e=>{e.currentTarget.style.borderColor=C.border;}}>
              <div style={{display:"flex",alignItems:"center",gap:10}}>
                <div style={{width:36,height:36,borderRadius:9,background:s.bg,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,color:s.color,flexShrink:0}}>{s.icon}</div>
                <div><div style={{fontSize:14,fontWeight:700,color:C.text}}>{h.subject}</div><div style={{fontSize:11,color:C.textMuted}}>{h.date}</div></div>
              </div>
              <div style={{display:"flex",alignItems:"center",gap:10}}>
                <div style={{textAlign:"right"}}><div style={{fontSize:17,fontWeight:800,color:C.text}}>{h.score}</div><Badge bg={C.greenLight} color={C.green}>{t.masteryLabel} {Math.round(h.mastery*100)}%</Badge></div>
                <span style={{color:C.textMuted}}>›</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   PROFILE
═══════════════════════════════════════════════════ */
function ProfileScreen({onLogout}) {
  const {C,t}=useApp();
  const bp=useBreakpoint();
  const p=bp.isMobile?14:bp.isTablet?20:28;
  const overall=Math.round(SUBJECTS.filter(s=>s.mastery>0).reduce((a,s)=>a+s.mastery,0)/SUBJECTS.filter(s=>s.mastery>0).length*100);
  return(
    <div style={{flex:1,overflowY:"auto",paddingBottom:bp.isMobile?86:0}}>
      <div style={{background:"linear-gradient(135deg,#0F1117,#1A1D2E)",padding:bp.isMobile?"20px 14px 26px":"28px 28px 34px",position:"relative",overflow:"hidden"}}>
        <div style={{position:"absolute",inset:0,backgroundImage:"radial-gradient(circle,rgba(75,63,216,.12) 1px,transparent 1px)",backgroundSize:"24px 24px",pointerEvents:"none"}}/>
        <div style={{position:"relative",display:"flex",alignItems:"center",gap:14,flexWrap:"wrap"}}>
          <Av ini="AR" size={bp.isMobile?52:68} bg="linear-gradient(135deg,#4B3FD8,#7B72E9)" style={{fontSize:bp.isMobile?20:26,boxShadow:"0 0 0 3px rgba(75,63,216,.4)"}}/>
          <div style={{flex:1}}>
            <div style={{fontSize:9,color:"rgba(255,255,255,.4)",letterSpacing:"1px",textTransform:"uppercase",marginBottom:2}}>{t.gradeBand} 10-12 · {t.nis} 2026001</div>
            <div style={{fontSize:bp.isMobile?19:24,fontWeight:800,color:"#fff"}}>Ahmad Rizky</div>
            <div style={{fontSize:12,color:"rgba(255,255,255,.45)",marginTop:2}}>ahmad.rizky@kreativa.sch.id</div>
            <div style={{display:"flex",gap:7,marginTop:7,flexWrap:"wrap"}}>
              <Badge bg="rgba(75,63,216,.3)" color="#A5B4FC" style={{border:"1px solid rgba(75,63,216,.4)"}}>⚡ Mahir</Badge>
              <Badge bg="rgba(255,255,255,.07)" color="rgba(255,255,255,.6)">Rank #12</Badge>
              <Badge bg="rgba(245,158,11,.2)" color="#FCD34D">OVR {overall}</Badge>
            </div>
          </div>
          <button onClick={onLogout} style={{padding:"7px 15px",border:"1px solid rgba(255,255,255,.2)",borderRadius:9,background:"rgba(255,255,255,.05)",color:"rgba(255,255,255,.7)",fontFamily:"inherit",fontSize:13,cursor:"pointer"}}>Logout</button>
        </div>
      </div>
      <div style={{padding:bp.isMobile?"14px":`${p}px`,display:"flex",flexDirection:"column",gap:14}}>
        <div style={{display:"grid",gridTemplateColumns:bp.isMobile?"1fr 1fr":"repeat(4,1fr)",gap:9}}>
          {[["17",t.totalTests,C.brand],["51",t.totalQAnswered,C.green],["8×",t.streak,C.amber],[`${overall}%`,t.avgScore,C.brand]].map(([v,l,c])=>(
            <div key={l} style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:11,padding:"13px",textAlign:"center"}}>
              <div style={{fontSize:bp.isMobile?22:24,fontWeight:800,color:c}}>{v}</div>
              <div style={{fontSize:10,color:C.textMuted,marginTop:2}}>{l}</div>
            </div>
          ))}
        </div>
        <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,padding:bp.isMobile?"15px":"20px 24px"}}>
          <div style={{fontSize:14,fontWeight:700,color:C.text,marginBottom:14}}>{t.skillOverview}</div>
          <div style={{display:"flex",gap:bp.isMobile?10:18,justifyContent:"center",flexWrap:"wrap",marginBottom:14}}>
            {SUBJECTS.filter(s=>s.mastery>0).map(s=>(
              <Ring key={s.id} pct={Math.round(s.mastery*100)} color={s.color} size={bp.isMobile?58:68} label={s.name}/>
            ))}
          </div>
          {SUBJECTS.map(s=>(
            <div key={s.id} style={{marginBottom:11}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
                <span style={{fontSize:13,color:C.text,fontWeight:500}}>{s.icon} {s.name}</span>
                <span style={{fontSize:13,fontWeight:700,color:s.color}}>{Math.round(s.mastery*100)}%</span>
              </div>
              <MasteryBar pct={Math.round(s.mastery*100)} color={s.color} h={6}/>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   APP ROOT
═══════════════════════════════════════════════════ */
export default function App() {
  const [page,setPage]=useState("login");
  const [nav,setNav]=useState("dashboard");
  const [quizSubj,setQuizSubj]=useState(null);
  const [dark,setDark]=useState(false);
  const [lang,setLang]=useState("id");
  const bp=useBreakpoint();
  const C=makeC(dark);
  const t=LANGS[lang];

  const ctx={C,t,dark,setDark,lang,setLang};

  const mobileTitle={dashboard:t.dashboard,practice:t.practice,leaderboard:t.leaderboard,history:t.history,profile:t.profile};
  const handleNav=id=>{setNav(id);if(id!=="practice")setQuizSubj(null);};
  const startQuiz=s=>{setQuizSubj(s);setNav("practice");};
  const endQuiz=()=>{setNav("dashboard");setQuizSubj(null);};
  const inQuiz=nav==="practice"&&quizSubj;

  const renderPage=()=>{
    if(nav==="practice"&&quizSubj)return <QuizScreen subject={quizSubj} onBack={endQuiz}/>;
    if(nav==="dashboard")   return <Dashboard onStartQuiz={startQuiz}/>;
    if(nav==="practice")    return <Practice onStartQuiz={startQuiz}/>;
    if(nav==="leaderboard") return <LeaderboardScreen/>;
    if(nav==="history")     return <HistoryScreen/>;
    if(nav==="profile")     return <ProfileScreen onLogout={()=>setPage("login")}/>;
    return null;
  };

  const font={fontFamily:"'Source Sans 3','Segoe UI',sans-serif"};

  if(page==="login")return(
    <AppCtx.Provider value={ctx}>
      <link href="https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;500;600;700;800&display=swap" rel="stylesheet"/>
      <div style={{...font,background:C.bg,minHeight:"100vh"}}><LoginScreen onLogin={()=>setPage("app")}/></div>
    </AppCtx.Provider>
  );

  if(bp.isMobile)return(
    <AppCtx.Provider value={ctx}>
      <link href="https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;500;600;700;800&display=swap" rel="stylesheet"/>
      <div style={{display:"flex",flexDirection:"column",minHeight:"100vh",background:C.bg,...font}}>
        {!inQuiz&&<MobileTopBar title={quizSubj?quizSubj.name:mobileTitle[nav]}/>}
        <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"auto"}}>{renderPage()}</div>
        <BottomNav active={nav} onNav={handleNav}/>
      </div>
    </AppCtx.Provider>
  );

  if(bp.isTablet)return(
    <AppCtx.Provider value={ctx}>
      <link href="https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;500;600;700;800&display=swap" rel="stylesheet"/>
      <div style={{display:"flex",flexDirection:"column",minHeight:"100vh",background:C.bg,...font}}>
        <TopNav active={nav} onNav={handleNav}/>
        <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"auto"}}>{renderPage()}</div>
      </div>
    </AppCtx.Provider>
  );

  return(
    <AppCtx.Provider value={ctx}>
      <link href="https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;500;600;700;800&display=swap" rel="stylesheet"/>
      <div style={{display:"flex",minHeight:"100vh",background:C.bg,...font}}>
        <Sidebar active={nav} onNav={handleNav}/>
        <div style={{flex:1,display:"flex",flexDirection:"column",minWidth:0,overflow:"auto"}}>{renderPage()}</div>
      </div>
    </AppCtx.Provider>
  );
}
