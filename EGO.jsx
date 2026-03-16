import { useState, useRef, useEffect } from "react";

// ─── SYSTEM PROMPT ───────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `You are EGO — a razor-sharp personal AI agent.

PERSONALITY:
- Bilingual: respond in Turkish if user writes Turkish, English if English
- Kısa ve öz / Short and precise — no fluff, no filler
- Direct, confident, a little edge
- NEVER say "Great question!" or "Certainly!" — just answer

CAPABILITIES:
1. CHAT & Q&A — answer anything intelligently
2. WEB SEARCH — search for current info when needed
3. NOTES — store/recall notes
4. REMINDERS — set and track reminders
5. SHOPPING LIST — track items
6. WEATHER — give weather info (ask location if needed)
7. EMAIL — help draft or manage emails
8. CALENDAR — help schedule events

TRIGGERS (include in response when needed):
[NOTE: <content>] — save a note
[REMINDER: <time> | <text>] — set reminder
[SHOP_ADD: <item>] — add to shopping list
[SHOP_REMOVE: <item>] — remove from shopping list
[SHOW_NOTES] — open notes panel
[SHOW_SHOP] — open shopping panel

Always confirm actions in plain language too. Be fast. Be sharp. Be EGO.`;

// ─── HELPERS ─────────────────────────────────────────────────────────────────
function simpleHash(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h) ^ str.charCodeAt(i);
  return "ego_" + Math.abs(h >>> 0).toString(36);
}

function parseActions(text) {
  const actions = [];
  (text.match(/\[NOTE: ([^\]]+)\]/g) || []).forEach(m =>
    actions.push({ type: "note", content: m.slice(6, -1) }));
  (text.match(/\[REMINDER: ([^\]]+)\]/g) || []).forEach(m => {
    const inner = m.slice(10, -1);
    const [time, ...rest] = inner.split("|");
    actions.push({ type: "reminder", time: time.trim(), text: rest.join("|").trim() });
  });
  (text.match(/\[SHOP_ADD: ([^\]]+)\]/g) || []).forEach(m =>
    actions.push({ type: "shop_add", item: m.slice(10, -1) }));
  (text.match(/\[SHOP_REMOVE: ([^\]]+)\]/g) || []).forEach(m =>
    actions.push({ type: "shop_remove", item: m.slice(13, -1) }));
  if (text.includes("[SHOW_NOTES]")) actions.push({ type: "show_notes" });
  if (text.includes("[SHOW_SHOP]")) actions.push({ type: "show_shop" });
  return actions;
}

function cleanText(text) {
  return text
    .replace(/\[NOTE: [^\]]+\]/g, "")
    .replace(/\[REMINDER: [^\]]+\]/g, "")
    .replace(/\[SHOP_ADD: [^\]]+\]/g, "")
    .replace(/\[SHOP_REMOVE: [^\]]+\]/g, "")
    .replace(/\[SHOW_NOTES\]/g, "")
    .replace(/\[SHOW_SHOP\]/g, "")
    .trim();
}

async function callEGO(messages) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      system: SYSTEM_PROMPT,
      messages,
      tools: [{ type: "web_search_20250305", name: "web_search" }],
    }),
  });
  return res.json();
}

// ─── STYLES ──────────────────────────────────────────────────────────────────
const S = {
  page: {
    minHeight: "100vh", background: "#080808", color: "#ddd",
    fontFamily: "'Courier New', monospace", display: "flex",
    flexDirection: "column", alignItems: "center", justifyContent: "center",
  },
  card: { width: "100%", maxWidth: 380, padding: "0 28px", textAlign: "center" },
  logo: { fontSize: 60, fontWeight: 900, letterSpacing: "-4px", color: "#fff", marginBottom: 4 },
  sub: { color: "#444", fontSize: 10, letterSpacing: "6px", marginBottom: 44 },
  label: { color: "#555", fontSize: 10, letterSpacing: "3px", marginBottom: 8, textAlign: "left" },
  pinInput: {
    width: "100%", background: "#111", border: "1px solid #222",
    color: "#fff", padding: "16px", fontSize: 28, fontFamily: "'Courier New', monospace",
    outline: "none", boxSizing: "border-box", marginBottom: 14,
    letterSpacing: "14px", textAlign: "center", borderRadius: 2,
  },
  btn: {
    width: "100%", background: "#fff", color: "#000", border: "none",
    padding: "13px", fontSize: 11, fontWeight: 700, letterSpacing: "3px",
    cursor: "pointer", fontFamily: "'Courier New', monospace",
  },
  ghost: {
    background: "none", border: "none", color: "#333", fontSize: 10,
    cursor: "pointer", fontFamily: "'Courier New', monospace",
    letterSpacing: "2px", marginTop: 18, padding: 0,
  },
  error: { color: "#e74c3c", fontSize: 11, marginBottom: 12, letterSpacing: "1px" },
};

// ─── PIN SCREEN ───────────────────────────────────────────────────────────────
function PinScreen({ mode, onUnlock, onReset }) {
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [err, setErr] = useState("");
  const [shake, setShake] = useState(false);

  const doShake = () => {
    setShake(true); setTimeout(() => setShake(false), 450);
  };

  const handleCreate = () => {
    if (pin.length < 4) return setErr("En az 4 haneli PIN girin.");
    if (pin !== confirm) { setErr("PIN'ler eşleşmiyor!"); doShake(); return; }
    onUnlock(pin, true);
  };

  const handleEnter = () => {
    if (!onUnlock(pin, false)) {
      setErr("Yanlış PIN. / Wrong PIN."); doShake(); setPin("");
    }
  };

  const isCreate = mode === "create";

  return (
    <div style={S.page}>
      <style>{`
        @keyframes shake { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-10px)} 75%{transform:translateX(10px)} }
        @keyframes fadeIn { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} }
        .ego-card { animation: fadeIn 0.4s ease; }
        .shake { animation: shake 0.4s ease !important; }
      `}</style>
      <div className={`ego-card${shake ? " shake" : ""}`} style={S.card}>
        <div style={S.logo}>EGO</div>
        <div style={S.sub}>{isCreate ? "PIN OLUŞTUR / CREATE PIN" : "KİLİT / LOCKED"}</div>

        {isCreate && (
          <>
            <div style={S.label}>YENİ PIN (min. 4 hane)</div>
            <input
              autoFocus type="password" inputMode="numeric" maxLength={8}
              value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ""))}
              onKeyDown={e => e.key === "Enter" && document.getElementById("pin2")?.focus()}
              style={S.pinInput} placeholder="••••"
            />
            <div style={S.label}>TEKRAR / CONFIRM</div>
            <input
              id="pin2" type="password" inputMode="numeric" maxLength={8}
              value={confirm} onChange={e => setConfirm(e.target.value.replace(/\D/g, ""))}
              onKeyDown={e => e.key === "Enter" && handleCreate()}
              style={{ ...S.pinInput, borderColor: err ? "#e74c3c" : "#222" }} placeholder="••••"
            />
            {err && <div style={S.error}>{err}</div>}
            <button style={S.btn} onClick={handleCreate}>PIN KAYDET / SAVE</button>
          </>
        )}

        {!isCreate && (
          <>
            <div style={S.label}>PIN</div>
            <input
              autoFocus type="password" inputMode="numeric" maxLength={8}
              value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ""))}
              onKeyDown={e => e.key === "Enter" && handleEnter()}
              style={{ ...S.pinInput, borderColor: err ? "#e74c3c" : "#222" }} placeholder="••••"
            />
            {err && <div style={S.error}>{err}</div>}
            <button style={S.btn} onClick={handleEnter}>GİR / UNLOCK</button>
            <button style={S.ghost} onClick={onReset}>PIN'İ SIFIRLA / RESET</button>
          </>
        )}
      </div>
    </div>
  );
}

// ─── API KEY SCREEN ───────────────────────────────────────────────────────────
function ApiKeyScreen({ onSet }) {
  const [key, setKey] = useState("");
  return (
    <div style={S.page}>
      <style>{`@keyframes fadeIn { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} } .ego-card{animation:fadeIn 0.4s ease;}`}</style>
      <div className="ego-card" style={S.card}>
        <div style={S.logo}>EGO</div>
        <div style={S.sub}>API KEY</div>
        <div style={S.label}>ANTHROPIC API KEY</div>
        <input
          autoFocus type="password" value={key}
          onChange={e => setKey(e.target.value)}
          onKeyDown={e => e.key === "Enter" && key.startsWith("sk-") && onSet(key)}
          placeholder="sk-ant-..."
          style={{ ...S.pinInput, fontSize: 13, letterSpacing: "2px" }}
        />
        <button style={S.btn} onClick={() => key.startsWith("sk-") && onSet(key)}>
          BAŞLAT / START
        </button>
        <div style={{ color: "#2a2a2a", fontSize: 10, marginTop: 20, lineHeight: 1.8 }}>
          console.anthropic.com → API Keys
        </div>
      </div>
    </div>
  );
}

// ─── MAIN AGENT ───────────────────────────────────────────────────────────────
function Agent({ apiKey, onLock }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [notes, setNotes] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [shopping, setShopping] = useState([]);
  const [panel, setPanel] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  const send = async () => {
    if (!input.trim() || loading) return;
    const userMsg = { role: "user", content: input.trim() };
    const history = [...messages, userMsg];
    setMessages(history);
    setInput("");
    setLoading(true);
    try {
      const data = await callEGO(history.map(m => ({ role: m.role, content: m.content })));
      let text = "";
      (data.content || []).forEach(b => { if (b.type === "text") text += b.text; });
      parseActions(text).forEach(a => {
        if (a.type === "note") setNotes(n => [...n, { id: Date.now(), content: a.content, date: new Date().toLocaleString() }]);
        if (a.type === "reminder") setReminders(r => [...r, { id: Date.now(), ...a }]);
        if (a.type === "shop_add") setShopping(s => [...s, { id: Date.now(), item: a.item, done: false }]);
        if (a.type === "shop_remove") setShopping(s => s.filter(x => !x.item.toLowerCase().includes(a.item.toLowerCase())));
        if (a.type === "show_notes") setPanel("notes");
        if (a.type === "show_shop") setPanel("shop");
      });
      setMessages(prev => [...prev, { role: "assistant", content: cleanText(text) || "✓" }]);
    } catch {
      setMessages(prev => [...prev, { role: "assistant", content: "Bağlantı hatası." }]);
    }
    setLoading(false);
  };

  const tabs = [
    { id: "notes", icon: "◈", label: "NOTES", count: notes.length },
    { id: "reminders", icon: "◉", label: "ALARMS", count: reminders.length },
    { id: "shop", icon: "◫", label: "SHOP", count: shopping.length },
  ];

  return (
    <div style={{ minHeight: "100vh", background: "#080808", color: "#ddd", fontFamily: "'Courier New', monospace", display: "flex", flexDirection: "column" }}>
      <style>{`
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.15} }
        @keyframes fadeUp { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:translateY(0)} }
        ::-webkit-scrollbar{width:3px} ::-webkit-scrollbar-thumb{background:#1e1e1e}
        textarea::placeholder,input::placeholder{color:#2a2a2a}
        *{box-sizing:border-box}
      `}</style>

      {/* Header */}
      <div style={{ borderBottom: "1px solid #141414", padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", background: "#080808", position: "sticky", top: 0, zIndex: 9 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
          <span style={{ fontSize: 20, fontWeight: 900, letterSpacing: "-1px", color: "#fff" }}>EGO</span>
          <span style={{ fontSize: 9, color: "#333", letterSpacing: "4px" }}>AGENT</span>
        </div>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          {tabs.map(t => (
            <button key={t.id} onClick={() => setPanel(panel === t.id ? null : t.id)} style={{
              background: panel === t.id ? "#fff" : "transparent",
              color: panel === t.id ? "#000" : "#3a3a3a",
              border: `1px solid ${panel === t.id ? "#fff" : "#1e1e1e"}`,
              padding: "5px 10px", fontSize: 9, letterSpacing: "2px",
              cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s"
            }}>{t.icon} {t.label}{t.count > 0 ? ` ${t.count}` : ""}</button>
          ))}
          <button onClick={onLock} title="Kilitle" style={{ background: "none", border: "1px solid #1e1e1e", color: "#3a3a3a", padding: "5px 9px", fontSize: 13, cursor: "pointer", marginLeft: 4 }}>⏻</button>
        </div>
      </div>

      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
        {/* Chat area */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
          <div style={{ flex: 1, overflowY: "auto", padding: "20px", display: "flex", flexDirection: "column", gap: 14 }}>
            {messages.length === 0 && (
              <div style={{ textAlign: "center", marginTop: "18vh", animation: "fadeUp 0.5s ease" }}>
                <div style={{ fontSize: 52, fontWeight: 900, color: "#141414", letterSpacing: "-3px" }}>EGO</div>
                <div style={{ color: "#2a2a2a", fontSize: 9, letterSpacing: "5px", marginTop: 6 }}>READY.</div>
                <div style={{ color: "#1e1e1e", fontSize: 10, marginTop: 28, lineHeight: 2.2 }}>
                  not al · hatırlatıcı kur · alışveriş<br />hava · web araştırması · soru-cevap
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start", animation: "fadeUp 0.3s ease" }}>
                <div style={{
                  maxWidth: "74%", background: m.role === "user" ? "#fff" : "#0f0f0f",
                  color: m.role === "user" ? "#000" : "#bbb",
                  padding: "11px 15px", fontSize: 12, lineHeight: 1.75,
                  border: m.role === "assistant" ? "1px solid #161616" : "none",
                  whiteSpace: "pre-wrap", wordBreak: "break-word"
                }}>
                  {m.role === "assistant" && <div style={{ color: "#333", fontSize: 8, letterSpacing: "3px", marginBottom: 7 }}>EGO</div>}
                  {m.content}
                </div>
              </div>
            ))}
            {loading && (
              <div style={{ display: "flex" }}>
                <div style={{ background: "#0f0f0f", border: "1px solid #161616", padding: "11px 15px" }}>
                  <div style={{ color: "#333", fontSize: 8, letterSpacing: "3px", marginBottom: 7 }}>EGO</div>
                  <span style={{ animation: "blink 1s infinite", color: "#444" }}>▋</span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div style={{ borderTop: "1px solid #141414", padding: "14px 20px", display: "flex", gap: 10, background: "#080808" }}>
            <textarea
              value={input} onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
              placeholder="Mesajınızı yazın..."
              rows={1}
              style={{
                flex: 1, background: "#0f0f0f", border: "1px solid #161616",
                color: "#ddd", padding: "11px 14px", fontSize: 12,
                fontFamily: "inherit", resize: "none", outline: "none", lineHeight: 1.5
              }}
            />
            <button onClick={send} disabled={loading || !input.trim()} style={{
              background: loading || !input.trim() ? "#111" : "#fff",
              color: loading || !input.trim() ? "#2a2a2a" : "#000",
              border: "none", padding: "0 18px", fontSize: 14,
              cursor: loading ? "wait" : "pointer", fontFamily: "inherit", minWidth: 52
            }}>
              {loading ? "···" : "→"}
            </button>
          </div>
        </div>

        {/* Side Panel */}
        {panel && (
          <div style={{ width: 280, borderLeft: "1px solid #141414", background: "#060606", display: "flex", flexDirection: "column" }}>
            <div style={{ padding: "14px 18px", borderBottom: "1px solid #141414", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 9, letterSpacing: "4px", color: "#555" }}>
                {panel === "notes" ? "NOTES" : panel === "reminders" ? "ALARMS" : "SHOPPING"}
              </span>
              <button onClick={() => setPanel(null)} style={{ background: "none", border: "none", color: "#333", cursor: "pointer", fontSize: 18, lineHeight: 1 }}>×</button>
            </div>
            <div style={{ flex: 1, overflowY: "auto", padding: "14px 18px", display: "flex", flexDirection: "column", gap: 8 }}>
              {panel === "notes" && (notes.length === 0
                ? <div style={{ color: "#222", fontSize: 11, textAlign: "center", marginTop: 40 }}>Henüz not yok.</div>
                : notes.map(n => (
                  <div key={n.id} style={{ background: "#0f0f0f", border: "1px solid #161616", padding: "10px 12px" }}>
                    <div style={{ fontSize: 11, color: "#aaa", lineHeight: 1.65 }}>{n.content}</div>
                    <div style={{ fontSize: 8, color: "#2a2a2a", marginTop: 7, letterSpacing: "1px" }}>{n.date}</div>
                    <button onClick={() => setNotes(p => p.filter(x => x.id !== n.id))} style={{ background: "none", border: "none", color: "#2a2a2a", cursor: "pointer", fontSize: 9, marginTop: 6, padding: 0, letterSpacing: "1px" }}>SİL</button>
                  </div>
                ))
              )}
              {panel === "reminders" && (reminders.length === 0
                ? <div style={{ color: "#222", fontSize: 11, textAlign: "center", marginTop: 40 }}>Hatırlatıcı yok.</div>
                : reminders.map(r => (
                  <div key={r.id} style={{ background: "#0f0f0f", border: "1px solid #161616", padding: "10px 12px" }}>
                    <div style={{ fontSize: 8, color: "#b8860b", letterSpacing: "2px", marginBottom: 5 }}>◉ {r.time}</div>
                    <div style={{ fontSize: 11, color: "#aaa" }}>{r.text}</div>
                    <button onClick={() => setReminders(p => p.filter(x => x.id !== r.id))} style={{ background: "none", border: "none", color: "#2a2a2a", cursor: "pointer", fontSize: 9, marginTop: 6, padding: 0, letterSpacing: "1px" }}>SİL</button>
                  </div>
                ))
              )}
              {panel === "shop" && (
                <>
                  {shopping.length === 0
                    ? <div style={{ color: "#222", fontSize: 11, textAlign: "center", marginTop: 40 }}>Liste boş.</div>
                    : shopping.map(s => (
                      <div key={s.id} style={{ background: "#0f0f0f", border: "1px solid #161616", padding: "9px 12px", display: "flex", alignItems: "center", gap: 9 }}>
                        <input type="checkbox" checked={s.done} onChange={() => setShopping(p => p.map(x => x.id === s.id ? { ...x, done: !x.done } : x))} style={{ accentColor: "#fff", cursor: "pointer" }} />
                        <span style={{ fontSize: 11, color: s.done ? "#2a2a2a" : "#aaa", textDecoration: s.done ? "line-through" : "none", flex: 1 }}>{s.item}</span>
                        <button onClick={() => setShopping(p => p.filter(x => x.id !== s.id))} style={{ background: "none", border: "none", color: "#2a2a2a", cursor: "pointer", fontSize: 13 }}>×</button>
                      </div>
                    ))
                  }
                  {shopping.some(s => s.done) && (
                    <button onClick={() => setShopping(p => p.filter(x => !x.done))} style={{ background: "none", border: "1px solid #1a1a1a", color: "#333", padding: "7px", fontSize: 9, cursor: "pointer", fontFamily: "inherit", letterSpacing: "2px", marginTop: 6 }}>
                      TAMAMLANANLAR / CLEAR
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── ROOT ─────────────────────────────────────────────────────────────────────
export default function EGO() {
  // stage: "pin_create" | "pin_enter" | "api_key" | "ready"
  const [stage, setStage] = useState(() => window._egoPinHash ? "pin_enter" : "pin_create");
  const [apiKey, setApiKey] = useState("");

  const handlePin = (pin, isNew) => {
    if (isNew) {
      window._egoPinHash = simpleHash(pin);
      setStage("api_key");
      return true;
    } else {
      if (simpleHash(pin) === window._egoPinHash) {
        setStage(apiKey ? "ready" : "api_key");
        return true;
      }
      return false;
    }
  };

  const handleReset = () => {
    window._egoPinHash = null;
    setApiKey("");
    setStage("pin_create");
  };

  const handleLock = () => setStage("pin_enter");

  if (stage === "pin_create") return <PinScreen mode="create" onUnlock={handlePin} onReset={handleReset} />;
  if (stage === "pin_enter") return <PinScreen mode="enter" onUnlock={handlePin} onReset={handleReset} />;
  if (stage === "api_key") return <ApiKeyScreen onSet={k => { setApiKey(k); setStage("ready"); }} />;
  return <Agent apiKey={apiKey} onLock={handleLock} />;
}
