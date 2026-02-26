import { useState, useMemo, useCallback } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Legend } from "recharts";

// ─────────────────────────────────────────────
// DESIGN TOKENS
// ─────────────────────────────────────────────
const C = {
  text: "#212121", textSub: "#808080",
  border: "#CCCCCC",
  key: "#041437", sub: "#004860",
  accent: "#F3AF00", highlight: "#FFD600",
  white: "#FFFFFF", bg: "#F5F6FA",
  red: "#D32F2F", green: "#1B5E20",
  row1: "#FFFFFF", row2: "#F8F9FC",
};

// ─────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────
const FY = "2025";
const MONTHS = [
  { key: "2025-10", label: "10月" }, { key: "2025-11", label: "11月" },
  { key: "2025-12", label: "12月" }, { key: "2026-01", label: "1月" },
  { key: "2026-02", label: "2月" }, { key: "2026-03", label: "3月" },
  { key: "2026-04", label: "4月" }, { key: "2026-05", label: "5月" },
  { key: "2026-06", label: "6月" }, { key: "2026-07", label: "7月" },
  { key: "2026-08", label: "8月" }, { key: "2026-09", label: "9月" },
];
const M_LABEL = Object.fromEntries(MONTHS.map(m => [m.key, m.label]));
const OPENING_MONTHS = MONTHS.filter(m => [1,3,5,7,9,11].includes(+m.key.split("-")[1]));

const CATEGORIES = [
  { id: "new", label: "新規流入" },
  { id: "extension", label: "延長" },
  { id: "conversion", label: "転換" },
];

const DEFAULT_PRODUCTS = [
  { id:"plan3",   name:"3ヶ月プラン",  category:"main",         duration:3, splitType:"auto",   prices:[{from:"2025-10",price:726000},{from:"2026-03",price:792000}] },
  { id:"plan6",   name:"6ヶ月プラン",  category:"main",         duration:6, splitType:"auto",   prices:[{from:"2025-10",price:1320000},{from:"2026-03",price:1452000}] },
  { id:"enzetsu", name:"演説プラン",   category:"main",         duration:1, splitType:"single", prices:[{from:"2025-10",price:500000}] },
  { id:"contA",   name:"継続プランA",  category:"continuation", duration:3, splitType:"auto",   prices:[{from:"2025-10",price:158400}] },
  { id:"contB",   name:"継続プランB",  category:"continuation", duration:3, splitType:"auto",   prices:[{from:"2025-10",price:411000}] },
  { id:"contC",   name:"継続プランC",  category:"continuation", duration:1, splitType:"single", prices:[{from:"2025-10",price:540000}] },
];

const DEFAULT_BUDGETS = {
  "2025-10":9000000, "2025-11":12035000, "2025-12":8900000,
  "2026-01":13380000, "2026-02":9520000, "2026-03":12380000,
  "2026-04":6660000, "2026-05":15940000, "2026-06":13080000,
  "2026-07":8000000, "2026-08":10000000, "2026-09":9000000,
};

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────
function getPrice(product, monthKey) {
  const sorted = [...product.prices].sort((a,b) => b.from.localeCompare(a.from));
  for (const p of sorted) if (monthKey >= p.from) return p.price;
  return product.prices[0].price;
}

function addMonths(mk, n) {
  const [y,m] = mk.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
}

function spreadEntry(entry, products) {
  const product = products.find(p => p.id === entry.productId);
  if (!product || !entry.count) return {};
  const price = getPrice(product, entry.openingMonth);
  const dur = product.splitType === "single" ? 1 : (product.duration || 1);
  const perMonth = price / dur;
  const result = {};
  for (let i = 0; i < dur; i++) {
    const mk = addMonths(entry.openingMonth, i);
    if (M_LABEL[mk]) result[mk] = (result[mk] || 0) + perMonth * entry.count;
  }
  return result;
}

function buildRevenue(entries, products) {
  const totals = Object.fromEntries(MONTHS.map(m => [m.key, 0]));
  entries.forEach(e => {
    Object.entries(spreadEntry(e, products)).forEach(([mk, v]) => {
      if (totals[mk] !== undefined) totals[mk] += v;
    });
  });
  return totals;
}

function fmt(n) {
  if (n === null || n === undefined || isNaN(n)) return "—";
  return new Intl.NumberFormat("ja-JP").format(Math.round(n));
}

function useStorage(key, def) {
  const [val, setVal] = useState(() => {
    try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : def; }
    catch { return def; }
  });
  const set = useCallback(up => {
    setVal(prev => {
      const next = typeof up === "function" ? up(prev) : up;
      try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
      return next;
    });
  }, [key]);
  return [val, set];
}

// ─────────────────────────────────────────────
// ATOMS
// ─────────────────────────────────────────────
const Pill = ({ children, color = "key" }) => (
  <span style={{
    display:"inline-block", padding:"2px 7px", borderRadius:4, fontSize:10, fontWeight:700,
    background: color==="accent"?C.accent:color==="sub"?C.sub:color==="red"?C.red:C.key,
    color: color==="accent"?C.key:C.white, letterSpacing:"0.05em",
  }}>{children}</span>
);

const Card = ({ children, style }) => (
  <div style={{ background:C.white, borderRadius:10, border:`1px solid ${C.border}`, padding:20, ...style }}>
    {children}
  </div>
);

const SectionTitle = ({ children, sub }) => (
  <div style={{ marginBottom:14 }}>
    <span style={{ fontSize:13, fontWeight:800, color:C.key }}>{children}</span>
    {sub && <span style={{ fontSize:11, color:C.textSub, marginLeft:8, fontWeight:400 }}>{sub}</span>}
  </div>
);

// Shared table header/cell styles
const thStyle = (right, accent) => ({
  padding:"9px 12px", textAlign:right?"right":"left", fontSize:11, fontWeight:700,
  color: accent ? C.highlight : "rgba(255,255,255,0.8)", whiteSpace:"nowrap",
});
const tdStyle = (right, bold, color) => ({
  padding:"8px 12px", textAlign:right?"right":"left", fontSize:12,
  fontWeight:bold?700:400, color: color || C.text,
});

// ─────────────────────────────────────────────
// ENTRY FORM
// ─────────────────────────────────────────────
function EntryForm({ products, onAdd }) {
  const mainProds = products.filter(p => p.category === "main");
  const contProds = products.filter(p => p.category === "continuation");
  const [form, setForm] = useState({
    openingMonth: OPENING_MONTHS[0].key,
    productId: mainProds[0]?.id || "",
    categoryId: "new",
    count: "",
    note: "",
  });

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const prod = products.find(p => p.id === form.productId);
  const isCont = prod?.category === "continuation";
  const dur = prod?.splitType === "single" ? 1 : (prod?.duration || 1);

  const preview = useMemo(() => {
    if (!prod || !form.count || +form.count <= 0) return [];
    const price = getPrice(prod, form.openingMonth);
    const perMonth = price / dur;
    const rows = [];
    for (let i = 0; i < dur; i++) {
      const mk = addMonths(form.openingMonth, i);
      if (M_LABEL[mk]) rows.push({ label: M_LABEL[mk], amount: perMonth * +form.count });
    }
    return rows;
  }, [form, prod, dur]);

  function handleAdd() {
    if (!form.productId || !form.count || +form.count <= 0) return;
    onAdd({
      id: Date.now(),
      openingMonth: form.openingMonth,
      productId: form.productId,
      categoryId: isCont ? "cont" : form.categoryId,
      count: +form.count,
      note: form.note,
      createdAt: new Date().toISOString(),
    });
    set("count", ""); set("note", "");
  }

  const inp = { padding:"7px 10px", border:`1px solid ${C.border}`, borderRadius:6, fontSize:13, color:C.text, background:C.white, outline:"none" };

  return (
    <Card style={{ marginBottom:20 }}>
      <SectionTitle sub="開講月基準で自動分割計上">＋ 受注入力</SectionTitle>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))", gap:10, marginBottom:12 }}>
        <div>
          <label style={{ fontSize:11, color:C.textSub, display:"block", marginBottom:4 }}>開講月</label>
          <select value={form.openingMonth} onChange={e => set("openingMonth", e.target.value)} style={inp}>
            {OPENING_MONTHS.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
          </select>
        </div>

        <div>
          <label style={{ fontSize:11, color:C.textSub, display:"block", marginBottom:4 }}>通常プラン</label>
          <select
            value={mainProds.find(p => p.id === form.productId) ? form.productId : ""}
            onChange={e => { if (e.target.value) set("productId", e.target.value); }}
            style={inp}
          >
            <option value="">─ 選択</option>
            {mainProds.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>

        <div>
          <label style={{ fontSize:11, color:C.textSub, display:"block", marginBottom:4 }}>継続プラン</label>
          <select
            value={contProds.find(p => p.id === form.productId) ? form.productId : ""}
            onChange={e => { if (e.target.value) set("productId", e.target.value); }}
            style={inp}
          >
            <option value="">─ 選択</option>
            {contProds.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>

        {!isCont && (
          <div>
            <label style={{ fontSize:11, color:C.textSub, display:"block", marginBottom:4 }}>経路</label>
            <select value={form.categoryId} onChange={e => set("categoryId", e.target.value)} style={inp}>
              {CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>
        )}

        <div>
          <label style={{ fontSize:11, color:C.textSub, display:"block", marginBottom:4 }}>人数</label>
          <input type="number" min={1} value={form.count}
            onChange={e => set("count", e.target.value)} placeholder="0"
            style={{ ...inp, width:"100%", boxSizing:"border-box" }} />
        </div>

        <div style={{ gridColumn:"span 2" }}>
          <label style={{ fontSize:11, color:C.textSub, display:"block", marginBottom:4 }}>メモ</label>
          <input value={form.note} onChange={e => set("note", e.target.value)} placeholder="備考（任意）"
            style={{ ...inp, width:"100%", boxSizing:"border-box" }} />
        </div>
      </div>

      {preview.length > 0 && (
        <div style={{ background:C.bg, borderRadius:8, padding:"10px 14px", marginBottom:12, display:"flex", flexWrap:"wrap", alignItems:"center", gap:6 }}>
          <span style={{ fontSize:11, color:C.textSub }}>計上プレビュー：</span>
          {preview.map((p, i) => (
            <span key={i} style={{ background:C.key, color:C.white, borderRadius:5, padding:"3px 9px", fontSize:12, fontWeight:600 }}>
              {p.label} <span style={{ color:C.highlight }}>{fmt(p.amount)}円</span>
            </span>
          ))}
          <Pill color={prod?.splitType === "single" ? "accent" : "key"}>
            {prod?.splitType === "single" ? "単月計上" : `${dur}ヶ月分割`}
          </Pill>
        </div>
      )}

      <button onClick={handleAdd}
        disabled={!form.productId || !form.count || +form.count <= 0}
        style={{
          padding:"8px 24px", background:C.accent, border:"none", borderRadius:7,
          color:C.key, fontWeight:800, fontSize:13, cursor:"pointer",
          opacity:(!form.productId || !form.count || +form.count <= 0) ? 0.4 : 1,
        }}>
        登録する
      </button>
    </Card>
  );
}

// ─────────────────────────────────────────────
// ENTRY LOG
// ─────────────────────────────────────────────
function EntryLog({ entries, products, onDelete }) {
  const [open, setOpen] = useState(false);
  if (entries.length === 0) return null;
  return (
    <Card style={{ marginBottom:20 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:open?14:0 }}>
        <span style={{ fontSize:13, fontWeight:700, color:C.key }}>
          受注履歴 <span style={{ color:C.textSub, fontWeight:400, fontSize:12 }}>（{entries.length}件）</span>
        </span>
        <button onClick={() => setOpen(o => !o)}
          style={{ background:"none", border:"none", cursor:"pointer", color:C.textSub, fontSize:12 }}>
          {open ? "▲ 閉じる" : "▼ 展開"}
        </button>
      </div>
      {open && (
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse" }}>
            <thead>
              <tr style={{ background:C.key }}>
                {["開講月","商品","経路","人数","単価","計上方式","メモ","登録日",""].map((h,i) => (
                  <th key={i} style={{ ...thStyle(["人数","単価"].includes(h)), padding:"8px 12px" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...entries].reverse().map((e, i) => {
                const prod = products.find(p => p.id === e.productId);
                const cat = CATEGORIES.find(c => c.id === e.categoryId);
                const price = prod ? getPrice(prod, e.openingMonth) : 0;
                const dur = prod?.splitType === "single" ? 1 : (prod?.duration || 1);
                return (
                  <tr key={e.id} style={{ background:i%2===0?C.row1:C.row2 }}>
                    <td style={tdStyle(false, true)}>{M_LABEL[e.openingMonth] || e.openingMonth}</td>
                    <td style={tdStyle()}>{prod?.name || e.productId}</td>
                    <td style={tdStyle(false, false, C.textSub)}>{e.categoryId === "cont" ? "継続" : (cat?.label || "—")}</td>
                    <td style={tdStyle(true, true)}>{e.count}名</td>
                    <td style={tdStyle(true, false, C.textSub)}>{fmt(price)}</td>
                    <td style={tdStyle()}>
                      <Pill color={prod?.splitType === "single" ? "accent" : "sub"}>
                        {prod?.splitType === "single" ? "単月" : `${dur}分割`}
                      </Pill>
                    </td>
                    <td style={tdStyle(false, false, C.textSub)}>{e.note || "—"}</td>
                    <td style={tdStyle(false, false, C.textSub)}>
                      {e.createdAt ? new Date(e.createdAt).toLocaleDateString("ja-JP") : "—"}
                    </td>
                    <td style={{ padding:"8px 8px" }}>
                      <button onClick={() => onDelete(e.id)}
                        style={{ background:"none", border:"none", color:C.red, cursor:"pointer", fontSize:11 }}>削除</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

// ─────────────────────────────────────────────
// MONTHLY TAB
// ─────────────────────────────────────────────
function MonthlyTab({ products, entries, addEntry, deleteEntry, budgets }) {
  const revenue = useMemo(() => buildRevenue(entries, products), [entries, products]);

  const catRevenue = useMemo(() => {
    const result = {};
    MONTHS.forEach(m => {
      result[m.key] = {};
      [...CATEGORIES.map(c => c.id), "cont"].forEach(cid => { result[m.key][cid] = 0; });
    });
    entries.forEach(e => {
      Object.entries(spreadEntry(e, products)).forEach(([mk, v]) => {
        if (result[mk]) result[mk][e.categoryId] = (result[mk][e.categoryId] || 0) + v;
      });
    });
    return result;
  }, [entries, products]);

  const totalActual = MONTHS.reduce((s, m) => s + (revenue[m.key] || 0), 0);
  const totalBudget = MONTHS.reduce((s, m) => s + (budgets[m.key] || 0), 0);

  return (
    <div>
      <EntryForm products={products} onAdd={addEntry} />
      <EntryLog entries={entries} products={products} onDelete={deleteEntry} />

      <Card>
        <SectionTitle>月次 予実サマリー</SectionTitle>
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse" }}>
            <thead>
              <tr style={{ background:C.key }}>
                <th style={thStyle()}>月</th>
                <th style={thStyle(true)}>予算</th>
                <th style={thStyle(true, true)}>実績</th>
                {CATEGORIES.map(c => <th key={c.id} style={thStyle(true)}>{c.label}</th>)}
                <th style={thStyle(true)}>継続</th>
                <th style={thStyle(true, true)}>差分</th>
                <th style={thStyle(true)}>達成率</th>
              </tr>
            </thead>
            <tbody>
              {MONTHS.map((m, i) => {
                const actual = revenue[m.key] || 0;
                const budget = budgets[m.key] || 0;
                const delta = actual - budget;
                const rate = budget > 0 ? actual / budget * 100 : null;
                const hasData = actual > 0;
                return (
                  <tr key={m.key} style={{ background:i%2===0?C.row1:C.row2 }}>
                    <td style={tdStyle(false, true)}>{m.label}</td>
                    <td style={tdStyle(true, false, C.textSub)}>{fmt(budget)}</td>
                    <td style={tdStyle(true, true)}>{hasData ? fmt(actual) : "—"}</td>
                    {CATEGORIES.map(c => (
                      <td key={c.id} style={tdStyle(true, false, C.textSub)}>
                        {catRevenue[m.key][c.id] > 0 ? fmt(catRevenue[m.key][c.id]) : "—"}
                      </td>
                    ))}
                    <td style={tdStyle(true, false, C.textSub)}>
                      {catRevenue[m.key]["cont"] > 0 ? fmt(catRevenue[m.key]["cont"]) : "—"}
                    </td>
                    <td style={tdStyle(true, true, hasData ? (delta >= 0 ? C.green : C.red) : C.textSub)}>
                      {hasData ? (delta >= 0 ? "+" : "") + fmt(delta) : "—"}
                    </td>
                    <td style={tdStyle(true, true, rate === null ? C.textSub : (actual >= budget ? C.green : C.red))}>
                      {rate !== null ? rate.toFixed(1) + "%" : "—"}
                    </td>
                  </tr>
                );
              })}
              <tr style={{ background:C.key }}>
                <td style={{ ...tdStyle(), color:C.white, fontWeight:800 }}>合計</td>
                <td style={{ ...tdStyle(true), color:"rgba(255,255,255,0.6)" }}>{fmt(totalBudget)}</td>
                <td style={{ ...tdStyle(true, true), color:C.white }}>{fmt(totalActual)}</td>
                {CATEGORIES.map(c => (
                  <td key={c.id} style={{ ...tdStyle(true), color:"rgba(255,255,255,0.5)", fontSize:11 }}>
                    {fmt(MONTHS.reduce((s,m) => s + (catRevenue[m.key][c.id] || 0), 0))}
                  </td>
                ))}
                <td style={{ ...tdStyle(true), color:"rgba(255,255,255,0.5)", fontSize:11 }}>
                  {fmt(MONTHS.reduce((s,m) => s + (catRevenue[m.key]["cont"] || 0), 0))}
                </td>
                {(() => {
                  const td = totalActual - totalBudget;
                  return (
                    <>
                      <td style={{ ...tdStyle(true, true), color: td >= 0 ? C.highlight : "#FF5252" }}>
                        {td >= 0 ? "+" : ""}{fmt(td)}
                      </td>
                      <td style={{ ...tdStyle(true, true), color: totalActual >= totalBudget ? C.highlight : "#FF5252" }}>
                        {totalBudget > 0 ? (totalActual / totalBudget * 100).toFixed(1) + "%" : "—"}
                      </td>
                    </>
                  );
                })()}
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

// ─────────────────────────────────────────────
// YEARLY TAB
// ─────────────────────────────────────────────
function YearlyTab({ products, entries, budgets }) {
  const revenue = useMemo(() => buildRevenue(entries, products), [entries, products]);
  const totalActual = MONTHS.reduce((s,m) => s + (revenue[m.key]||0), 0);
  const totalBudget = MONTHS.reduce((s,m) => s + (budgets[m.key]||0), 0);
  const totalDelta = totalActual - totalBudget;
  const rate = totalBudget > 0 ? totalActual / totalBudget * 100 : 0;

  const chartData = MONTHS.map(m => ({
    name: m.label,
    予算: Math.round(budgets[m.key]||0),
    実績: Math.round(revenue[m.key]||0),
  }));

  const catTotals = useMemo(() => {
    const result = Object.fromEntries([...CATEGORIES.map(c=>c.id),"cont"].map(id=>[id,0]));
    entries.forEach(e => {
      Object.values(spreadEntry(e, products)).forEach(v => {
        result[e.categoryId] = (result[e.categoryId]||0) + v;
      });
    });
    return result;
  }, [entries, products]);

  const prodTotals = useMemo(() => {
    const result = Object.fromEntries(products.map(p=>[p.id,0]));
    entries.forEach(e => {
      const total = Object.values(spreadEntry(e, products)).reduce((s,v)=>s+v,0);
      if (result[e.productId] !== undefined) result[e.productId] += total;
    });
    return result;
  }, [entries, products]);

  const Tooltip2 = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
      <div style={{ background:C.key, border:`1px solid ${C.accent}`, borderRadius:8, padding:"10px 14px" }}>
        <div style={{ color:C.highlight, fontWeight:700, marginBottom:6, fontSize:12 }}>{label}</div>
        {payload.map(p => (
          <div key={p.name} style={{ fontSize:12, color:p.name==="実績"?C.white:"rgba(255,255,255,0.6)", marginBottom:2 }}>
            {p.name}：{fmt(p.value)}円
          </div>
        ))}
      </div>
    );
  };

  return (
    <div>
      {/* Hero KPI */}
      <div style={{
        background:C.key, borderRadius:12, padding:24, marginBottom:20,
        position:"relative", overflow:"hidden",
      }}>
        <div style={{ position:"absolute", right:-30, top:-30, width:180, height:180, borderRadius:"50%", background:"rgba(243,175,0,0.07)" }} />
        <div style={{ fontSize:11, color:"rgba(255,255,255,0.4)", letterSpacing:"0.15em", marginBottom:18 }}>
          FY{FY} ANNUAL OVERVIEW · Oct 2025 – Sep 2026
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:20 }}>
          {[
            { label:"年間予算", val:fmt(totalBudget)+"円", color:C.white },
            { label:"累積実績", val:fmt(totalActual)+"円", color:C.highlight },
            { label:"差分", val:(totalDelta>=0?"+":"")+fmt(totalDelta)+"円", color:totalDelta>=0?C.highlight:"#FF5252" },
            { label:"達成率", val:rate.toFixed(1)+"%", color:rate>=100?C.highlight:"#FF5252", big:true },
          ].map(item => (
            <div key={item.label}>
              <div style={{ fontSize:11, color:"rgba(255,255,255,0.45)", marginBottom:8, letterSpacing:"0.08em" }}>{item.label}</div>
              <div style={{ fontSize:item.big?30:18, fontWeight:900, color:item.color, lineHeight:1.1 }}>{item.val}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Chart */}
      <Card style={{ marginBottom:20 }}>
        <SectionTitle>月別推移グラフ</SectionTitle>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={chartData} barGap={2}>
            <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize:11, fill:C.textSub }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize:10, fill:C.textSub }} axisLine={false} tickLine={false}
              tickFormatter={v => (v/1000000).toFixed(0)+"M"} />
            <Tooltip content={<Tooltip2 />} />
            <Legend wrapperStyle={{ fontSize:12 }} />
            <Bar dataKey="予算" fill={`${C.accent}55`} stroke={C.accent} strokeWidth={1} radius={[3,3,0,0]} />
            <Bar dataKey="実績" radius={[3,3,0,0]}>
              {chartData.map((d, i) => (
                <Cell key={i} fill={d.実績===0?C.border:d.実績>=d.予算?C.key:C.red} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </Card>

      {/* Breakdowns */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16, marginBottom:20 }}>
        <Card>
          <SectionTitle>経路別 累積実績</SectionTitle>
          {[...CATEGORIES, { id:"cont", label:"継続プラン" }].map(cat => {
            const v = catTotals[cat.id] || 0;
            const pct = totalActual > 0 ? v/totalActual*100 : 0;
            return (
              <div key={cat.id} style={{ marginBottom:12 }}>
                <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
                  <span style={{ fontSize:12, color:C.text, fontWeight:600 }}>{cat.label}</span>
                  <span style={{ fontSize:12, fontWeight:700, color:C.key }}>{fmt(v)}円</span>
                </div>
                <div style={{ height:6, background:C.bg, borderRadius:3, overflow:"hidden" }}>
                  <div style={{ height:"100%", width:`${pct}%`, background:cat.id==="cont"?C.sub:C.key, borderRadius:3, transition:"width 0.5s" }} />
                </div>
                <div style={{ fontSize:10, color:C.textSub, textAlign:"right", marginTop:2 }}>{pct.toFixed(1)}%</div>
              </div>
            );
          })}
        </Card>

        <Card>
          <SectionTitle>商品別 累積実績</SectionTitle>
          {products.map(p => {
            const v = prodTotals[p.id] || 0;
            const pct = totalActual > 0 ? v/totalActual*100 : 0;
            return (
              <div key={p.id} style={{ marginBottom:12 }}>
                <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4, gap:6 }}>
                  <span style={{ fontSize:12, color:C.text, fontWeight:600, display:"flex", alignItems:"center", gap:5 }}>
                    {p.name}
                    {p.category==="continuation" && <Pill color="sub">継続</Pill>}
                  </span>
                  <span style={{ fontSize:12, fontWeight:700, color:C.key, whiteSpace:"nowrap" }}>{fmt(v)}円</span>
                </div>
                <div style={{ height:6, background:C.bg, borderRadius:3, overflow:"hidden" }}>
                  <div style={{ height:"100%", width:`${pct}%`, background:p.category==="continuation"?C.sub:C.accent, borderRadius:3 }} />
                </div>
              </div>
            );
          })}
        </Card>
      </div>

      {/* Annual table */}
      <Card>
        <SectionTitle>月次一覧</SectionTitle>
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", borderCollapse:"collapse" }}>
            <thead>
              <tr style={{ background:C.key }}>
                <th style={thStyle()}>月</th>
                <th style={thStyle(true)}>予算</th>
                <th style={thStyle(true, true)}>実績</th>
                <th style={thStyle(true, true)}>差分</th>
                <th style={thStyle(true)}>達成率</th>
              </tr>
            </thead>
            <tbody>
              {MONTHS.map((m, i) => {
                const actual = revenue[m.key]||0;
                const budget = budgets[m.key]||0;
                const delta = actual - budget;
                const r = budget > 0 ? actual/budget*100 : null;
                return (
                  <tr key={m.key} style={{ background:i%2===0?C.row1:C.row2 }}>
                    <td style={tdStyle(false, true)}>{m.label}</td>
                    <td style={tdStyle(true, false, C.textSub)}>{fmt(budget)}</td>
                    <td style={tdStyle(true, true)}>{actual>0?fmt(actual):"—"}</td>
                    <td style={tdStyle(true, true, actual===0?C.textSub:delta>=0?C.green:C.red)}>
                      {actual>0?(delta>=0?"+":"")+fmt(delta):"—"}
                    </td>
                    <td style={tdStyle(true, true, r===null?C.textSub:actual>=budget?C.green:C.red)}>
                      {r!==null?r.toFixed(1)+"%":"—"}
                    </td>
                  </tr>
                );
              })}
              <tr style={{ background:C.key }}>
                <td style={{ ...tdStyle(), color:C.white, fontWeight:800 }}>合計</td>
                <td style={{ ...tdStyle(true), color:"rgba(255,255,255,0.6)" }}>{fmt(totalBudget)}</td>
                <td style={{ ...tdStyle(true, true), color:C.white }}>{fmt(totalActual)}</td>
                <td style={{ ...tdStyle(true, true), color:totalDelta>=0?C.highlight:"#FF5252" }}>
                  {totalDelta>=0?"+":""}{fmt(totalDelta)}
                </td>
                <td style={{ ...tdStyle(true, true), color:rate>=100?C.highlight:"#FF5252" }}>
                  {rate.toFixed(1)}%
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

// ─────────────────────────────────────────────
// SETTINGS TAB
// ─────────────────────────────────────────────
function SettingsTab({ products, setProducts, budgets, setBudgets }) {
  const [newProd, setNewProd] = useState({ name:"", category:"main", duration:3, splitType:"auto", price:"" });
  const setNP = (k, v) => setNewProd(p => ({ ...p, [k]: v }));

  function addProduct() {
    if (!newProd.name || !newProd.price) return;
    setProducts(prev => [...prev, {
      id: `custom_${Date.now()}`,
      name: newProd.name,
      category: newProd.category,
      duration: +newProd.duration,
      splitType: newProd.splitType,
      prices: [{ from:"2025-10", price:+newProd.price }],
    }]);
    setNewProd({ name:"", category:"main", duration:3, splitType:"auto", price:"" });
  }

  function addPricePoint(pid) {
    setProducts(prev => prev.map(p => p.id!==pid ? p :
      { ...p, prices:[...p.prices, {from:"2026-04", price:p.prices.at(-1).price}] }));
  }

  function updatePP(pid, idx, field, val) {
    setProducts(prev => prev.map(p => p.id!==pid ? p : {
      ...p, prices: p.prices.map((pr,i) => i!==idx ? pr :
        { ...pr, [field]: field==="price" ? (+val||0) : val })
    }));
  }

  function removePP(pid, idx) {
    setProducts(prev => prev.map(p => p.id!==pid ? p :
      { ...p, prices: p.prices.filter((_,i) => i!==idx) }));
  }

  const inp = { padding:"6px 10px", border:`1px solid ${C.border}`, borderRadius:6, fontSize:12, color:C.text };

  return (
    <div>
      {/* Budget */}
      <Card style={{ marginBottom:20 }}>
        <SectionTitle>月次予算設定</SectionTitle>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:10 }}>
          {MONTHS.map(m => (
            <div key={m.key}>
              <label style={{ fontSize:11, color:C.textSub, display:"block", marginBottom:3 }}>{m.label}</label>
              <input type="number" value={budgets[m.key]||""}
                onChange={e => setBudgets(p => ({...p, [m.key]: +e.target.value||0}))}
                style={{ ...inp, width:"100%", boxSizing:"border-box" }} />
            </div>
          ))}
        </div>
      </Card>

      {/* Products */}
      <Card>
        <SectionTitle>商品・単価管理</SectionTitle>

        {products.map(prod => (
          <div key={prod.id} style={{ border:`1px solid ${C.border}`, borderRadius:8, padding:14, marginBottom:12 }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10, flexWrap:"wrap", gap:8 }}>
              <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
                <span style={{ fontWeight:700, color:C.key, fontSize:13 }}>{prod.name}</span>
                <Pill color={prod.category==="main"?"key":"sub"}>{prod.category==="main"?"通常":"継続"}</Pill>
                <Pill color={prod.splitType==="single"?"accent":"key"}>
                  {prod.splitType==="single" ? "単月" : `${prod.duration}分割`}
                </Pill>
              </div>
              <div style={{ display:"flex", gap:8, alignItems:"center" }}>
                <label style={{ fontSize:11, color:C.textSub }}>計上方式:</label>
                <select value={prod.splitType}
                  onChange={e => setProducts(prev => prev.map(p => p.id===prod.id ? {...p,splitType:e.target.value} : p))}
                  style={{ ...inp, fontSize:11 }}>
                  <option value="auto">分割計上</option>
                  <option value="single">単月計上</option>
                </select>
                {prod.splitType==="auto" && (
                  <select value={prod.duration}
                    onChange={e => setProducts(prev => prev.map(p => p.id===prod.id ? {...p,duration:+e.target.value} : p))}
                    style={{ ...inp, fontSize:11 }}>
                    {[1,2,3,4,5,6].map(n=><option key={n} value={n}>{n}ヶ月</option>)}
                  </select>
                )}
                <button onClick={() => setProducts(p => p.filter(x=>x.id!==prod.id))}
                  style={{ background:"none", border:"none", color:C.red, cursor:"pointer", fontSize:12 }}>削除</button>
              </div>
            </div>

            <div style={{ display:"flex", gap:8, flexWrap:"wrap", alignItems:"center" }}>
              <span style={{ fontSize:11, color:C.textSub }}>単価履歴：</span>
              {prod.prices.map((p, idx) => (
                <div key={idx} style={{ display:"flex", gap:5, alignItems:"center", background:C.bg, padding:"5px 10px", borderRadius:6 }}>
                  <input type="month" value={p.from} onChange={e=>updatePP(prod.id,idx,"from",e.target.value)}
                    style={{ fontSize:11, border:`1px solid ${C.border}`, borderRadius:4, padding:"2px 4px" }} />
                  <span style={{ fontSize:11, color:C.textSub }}>〜</span>
                  <input type="number" value={p.price} onChange={e=>updatePP(prod.id,idx,"price",e.target.value)}
                    style={{ ...inp, width:90, fontSize:12 }} />円
                  {prod.prices.length > 1 && (
                    <button onClick={()=>removePP(prod.id,idx)}
                      style={{ background:"none", border:"none", color:C.textSub, cursor:"pointer", fontSize:11 }}>✕</button>
                  )}
                </div>
              ))}
              <button onClick={()=>addPricePoint(prod.id)} style={{
                padding:"4px 12px", background:"none", border:`1px dashed ${C.accent}`,
                borderRadius:6, color:C.key, fontSize:11, cursor:"pointer", fontWeight:700,
              }}>＋ 値上げ追加</button>
            </div>
          </div>
        ))}

        {/* Add new product */}
        <div style={{ background:C.bg, borderRadius:8, padding:14, border:`1px dashed ${C.border}` }}>
          <div style={{ fontSize:12, fontWeight:700, color:C.key, marginBottom:10 }}>新規商品追加</div>
          <div style={{ display:"flex", gap:8, flexWrap:"wrap", alignItems:"flex-end" }}>
            {[
              { label:"商品名", el:<input value={newProd.name} onChange={e=>setNP("name",e.target.value)} placeholder="商品名" style={{ ...inp, width:140 }} /> },
              { label:"カテゴリ", el:
                <select value={newProd.category} onChange={e=>setNP("category",e.target.value)} style={inp}>
                  <option value="main">通常（予算対象）</option>
                  <option value="continuation">継続（実績のみ）</option>
                </select>
              },
              { label:"計上方式", el:
                <select value={newProd.splitType} onChange={e=>setNP("splitType",e.target.value)} style={inp}>
                  <option value="auto">分割計上</option>
                  <option value="single">単月計上</option>
                </select>
              },
              ...(newProd.splitType==="auto" ? [{ label:"月数", el:
                <select value={newProd.duration} onChange={e=>setNP("duration",+e.target.value)} style={inp}>
                  {[1,2,3,4,5,6].map(n=><option key={n} value={n}>{n}ヶ月</option>)}
                </select>
              }] : []),
              { label:"初期単価", el:<input type="number" value={newProd.price} onChange={e=>setNP("price",e.target.value)} placeholder="0" style={{ ...inp, width:100 }} /> },
            ].map(item => (
              <div key={item.label}>
                <label style={{ fontSize:11, color:C.textSub, display:"block", marginBottom:3 }}>{item.label}</label>
                {item.el}
              </div>
            ))}
            <button onClick={addProduct} style={{
              padding:"7px 18px", background:C.key, border:"none", borderRadius:6,
              color:C.white, fontWeight:700, cursor:"pointer", fontSize:12,
            }}>追加</button>
          </div>
        </div>
      </Card>
    </div>
  );
}

// ─────────────────────────────────────────────
// CSV EXPORT
// ─────────────────────────────────────────────
function exportCSV(products, entries, budgets) {
  const revenue = buildRevenue(entries, products);
  const rows = [["月","予算","実績","差分","達成率%"]];
  MONTHS.forEach(m => {
    const a = Math.round(revenue[m.key]||0);
    const b = budgets[m.key]||0;
    rows.push([m.label, b, a, a-b, b>0?(a/b*100).toFixed(1):""]);
  });
  const ta = MONTHS.reduce((s,m)=>s+Math.round(revenue[m.key]||0),0);
  const tb = MONTHS.reduce((s,m)=>s+(budgets[m.key]||0),0);
  rows.push(["合計",tb,ta,ta-tb,tb>0?(ta/tb*100).toFixed(1):""]);
  const csv = rows.map(r=>r.join(",")).join("\n");
  const blob = new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8;"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href=url; a.download=`kaeka_FY${FY}.csv`; a.click();
}

// ─────────────────────────────────────────────
// APP ROOT
// ─────────────────────────────────────────────
export default function App() {
  const [tab, setTab] = useState("monthly");
  const [products, setProducts] = useStorage("kaeka_products_v2", DEFAULT_PRODUCTS);
  const [budgets, setBudgets] = useStorage("kaeka_budgets_v2", DEFAULT_BUDGETS);
  const [entries, setEntries] = useStorage("kaeka_entries_v2", []);

  const addEntry = useCallback(e => setEntries(prev => [...prev, e]), [setEntries]);
  const deleteEntry = useCallback(id => setEntries(prev => prev.filter(e => e.id !== id)), [setEntries]);

  const TABS = [
    { id:"monthly", label:"月次" },
    { id:"yearly",  label:"年次" },
    { id:"settings",label:"設定" },
  ];

  return (
    <div style={{ minHeight:"100vh", background:C.bg, fontFamily:"'Hiragino Sans','Yu Gothic UI','Noto Sans JP',sans-serif" }}>
      {/* Header */}
      <div style={{
        background:C.key, height:52, padding:"0 24px",
        display:"flex", alignItems:"center", justifyContent:"space-between",
        boxShadow:"0 2px 16px rgba(0,0,0,0.4)",
      }}>
        <div style={{ display:"flex", alignItems:"center", gap:14 }}>
          <span style={{ color:C.white, fontWeight:900, fontSize:17, letterSpacing:"0.04em" }}>kaeka private</span>
          <span style={{
            background:`${C.accent}25`, color:C.accent, fontSize:10, fontWeight:800,
            padding:"2px 8px", borderRadius:4, letterSpacing:"0.12em", border:`1px solid ${C.accent}50`,
          }}>予実管理</span>
          <span style={{ color:"rgba(255,255,255,0.3)", fontSize:11 }}>FY{FY}</span>
        </div>
        <button onClick={() => exportCSV(products, entries, budgets)} style={{
          padding:"5px 14px", background:"transparent", border:`1px solid ${C.accent}60`,
          borderRadius:6, color:C.accent, fontWeight:700, cursor:"pointer", fontSize:11,
        }}>↓ CSV エクスポート</button>
      </div>

      {/* Tabs */}
      <div style={{ background:C.white, borderBottom:`1px solid ${C.border}`, padding:"0 24px", display:"flex" }}>
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{
            padding:"12px 22px", background:"none", border:"none",
            borderBottom: tab===t.id ? `3px solid ${C.accent}` : "3px solid transparent",
            color: tab===t.id ? C.key : C.textSub,
            fontWeight: tab===t.id ? 800 : 400,
            cursor:"pointer", fontSize:13, marginBottom:-1,
          }}>{t.label}</button>
        ))}
      </div>

      <div style={{ maxWidth:1040, margin:"0 auto", padding:24 }}>
        {tab==="monthly"  && <MonthlyTab  products={products} entries={entries} addEntry={addEntry} deleteEntry={deleteEntry} budgets={budgets} />}
        {tab==="yearly"   && <YearlyTab   products={products} entries={entries} budgets={budgets} />}
        {tab==="settings" && <SettingsTab products={products} setProducts={setProducts} budgets={budgets} setBudgets={setBudgets} />}
      </div>

      <div style={{ textAlign:"center", padding:"12px 0 28px", color:C.textSub, fontSize:11 }}>
        kaeka private 予実管理 · FY{FY} · データはブラウザに自動保存
      </div>
    </div>
  );
}
