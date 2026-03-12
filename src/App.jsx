import { useState, useEffect, useCallback } from "react";

const GOLD = "#C9A84C";
const NAVY = "#1A1A2E";
const NAVY2 = "#16213E";
const CREAM = "#FDF6EC";
const MUTED = "#8892A4";

const CONTACT_TYPES = ["Influencer", "YouTube Channel", "Blogger", "Church / Ministry", "Diaspora Group", "Homeschool Community"];
const PLATFORMS = ["Instagram", "TikTok", "YouTube", "Email", "Facebook", "LinkedIn"];
const STATUSES = ["Not Contacted", "Contacted", "Replied", "Copy Sent", "Posted / Featured", "Declined", "Closed"];

const STATUS_COLORS = {
  "Not Contacted": "#6B7280",
  "Contacted": "#3B82F6",
  "Replied": "#F59E0B",
  "Copy Sent": "#8B5CF6",
  "Posted / Featured": "#10B981",
  "Declined": "#EF4444",
  "Closed": "#C9A84C",
};

const SEQUENCE_PROMPTS = {
  "Influencer": `You are writing outreach for Younglings World — an African-made children's ebook brand. Our character is Zuzu: curious, kind, adventurous. We sell on Selar. Brand voice: warm, genuine, proud of African heritage, never corporate. Write a SHORT, warm outreach message to an influencer/content creator named {name} who posts about {notes}. This is: {step} Rules: Under 120 words. Sound like a passionate founder. Offer a free copy. No pressure. End with a question.`,
  "YouTube Channel": `You are writing outreach for Younglings World — an African-made children's ebook brand. Our character is Zuzu. Write outreach to a YouTube read-aloud channel called {name} that covers {notes}. This is: {step} Rules: Under 120 words. Offer a free copy. Mention featuring Zuzu.`,
  "Blogger": `You are writing outreach for Younglings World — an African-made children's ebook brand. Our character is Zuzu. Write outreach to a blogger named {name} who writes about {notes}. This is: {step} Rules: Under 120 words. Offer free copy for honest review.`,
  "Church / Ministry": `You are writing outreach for Younglings World. Our character is Zuzu. Stories blend warmth, faith, character-building. Write outreach to a children's ministry contact named {name} at {notes}. This is: {step} Rules: Under 120 words. Faith-aligned tone. Offer free review copy.`,
  "Diaspora Group": `You are writing outreach for Younglings World. Tagline: 'Stories from Africa. Lessons for the World.' Write a community post/DM for an African diaspora parent group called {name} ({notes}). This is: {step} Rules: Under 150 words. Community-first. Celebrate African heritage.`,
  "Homeschool Community": `You are writing outreach for Younglings World. Stories for children aged 2-8. Write outreach to a homeschool community contact named {name} who focuses on {notes}. This is: {step} Rules: Under 120 words. Emphasise educational value. Offer free copy.`,
};

const STEPS = [
  { label: "Step 1 — Initial Outreach", day: 0 },
  { label: "Step 2 — First Follow-Up (Day 5)", day: 5 },
  { label: "Step 3 — Final Follow-Up (Day 10)", day: 10 },
];

function daysBetween(d1, d2) {
  return Math.floor((new Date(d2) - new Date(d1)) / 86400000);
}
function todayStr() {
  return new Date().toISOString().split("T")[0];
}
function addDays(dateStr, n) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + n);
  return d.toISOString().split("T")[0];
}

async function generateMessage(contact, stepIndex) {
  const step = STEPS[stepIndex];
  const template = SEQUENCE_PROMPTS[contact.type] || SEQUENCE_PROMPTS["Influencer"];
  const prompt = template
    .replace(/{name}/g, contact.name)
    .replace(/{notes}/g, contact.notes || "children's content")
    .replace(/{step}/g, step.label);

  // ↓ Routes through Netlify function — API key stays secure on server
  const response = await fetch("/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  const data = await response.json();
  return data.content?.map(b => b.text || "").join("") || "Could not generate message.";
}

function Badge({ status }) {
  return (
    <span style={{
      background: STATUS_COLORS[status] + "22",
      color: STATUS_COLORS[status],
      border: `1px solid ${STATUS_COLORS[status]}44`,
      borderRadius: 6, padding: "2px 10px", fontSize: 11,
      fontWeight: 700, letterSpacing: 0.3, whiteSpace: "nowrap"
    }}>{status}</span>
  );
}

function FollowUpPill({ contact }) {
  if (!contact.contactedDate || ["Declined", "Closed", "Posted / Featured"].includes(contact.status)) return null;
  const today = todayStr();
  const nextStep = STEPS.findIndex((s, i) => {
    const due = addDays(contact.contactedDate, s.day);
    return due >= today && (contact.stepReached || 0) <= i;
  });
  if (nextStep === -1) return null;
  const due = addDays(contact.contactedDate, STEPS[nextStep].day);
  const diff = daysBetween(today, due);
  if (diff > 3) return null;
  const overdue = diff < 0, dueToday = diff === 0;
  return (
    <span style={{
      background: overdue ? "#EF444422" : dueToday ? "#F59E0B22" : "#3B82F622",
      color: overdue ? "#EF4444" : dueToday ? "#F59E0B" : "#3B82F6",
      border: `1px solid ${overdue ? "#EF444444" : dueToday ? "#F59E0B44" : "#3B82F644"}`,
      borderRadius: 6, padding: "2px 9px", fontSize: 11, fontWeight: 700
    }}>
      {overdue ? `${Math.abs(diff)}d overdue` : dueToday ? "Follow-up today" : `Follow-up in ${diff}d`}
    </span>
  );
}

function StatCard({ label, value, sub, color }) {
  return (
    <div style={{
      background: NAVY2, border: "1px solid #ffffff12",
      borderRadius: 12, padding: "18px 22px", flex: 1, minWidth: 120
    }}>
      <div style={{
        fontSize: 28, fontWeight: 800, color: color || GOLD,
        fontFamily: "'Playfair Display',serif"
      }}>{value}</div>
      <div style={{ fontSize: 13, fontWeight: 600, color: "#fff", marginTop: 2 }}>
        {label}</div>
      {sub && <div style={{ fontSize: 11, color: MUTED, marginTop: 3 }}>{sub}</div>}
    </div>
  );
}

export default function App() {
  const [contacts, setContacts] = useState([]);
  const [view, setView] = useState("dashboard");
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({
    name: "", type: "Influencer",
    platform: "Instagram", handle: "", notes: "", status: "Not Contacted"
  });
  const [generating, setGenerating] = useState(false);
  const [generatedMsg, setGeneratedMsg] = useState("");
  const [genStep, setGenStep] = useState(0);
  const [copied, setCopied] = useState(false);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("All");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const raw = localStorage.getItem("yw_contacts");
        if (raw) setContacts(JSON.parse(raw));
      } catch (_) { }
      setLoading(false);
    })();
  }, []);

  const save = useCallback(async (list) => {
    setContacts(list);
    try { localStorage.setItem("yw_contacts", JSON.stringify(list)); }
    catch (_) { }
  }, []);

  const showToast = (msg) => {
    setToast(msg); setTimeout(() => setToast(null), 2500);
  };

  const addContact = () => {
    const c = {
      ...form, id: Date.now().toString(), addedDate: todayStr(),
      contactedDate: null, stepReached: 0, messages: []
    };
    save([...contacts, c]);
    setForm({
      name: "", type: "Influencer", platform: "Instagram",
      handle: "", notes: "", status: "Not Contacted"
    });
    setView("contacts"); showToast("Contact added successfully");
  };

  const updateContact = (id, updates) => {
    save(contacts.map(c => c.id === id ? { ...c, ...updates } : c));
  };

  const deleteContact = (id) => {
    save(contacts.filter(c => c.id !== id));
    setView("contacts"); showToast("Contact removed");
  };

  const markContacted = (c) => {
    updateContact(c.id, {
      status: "Contacted",
      contactedDate: todayStr(), stepReached: 1
    });
    showToast("Marked as contacted");
  };

  const handleGenerate = async (contact, stepIdx) => {
    setGenerating(true); setGeneratedMsg(""); setGenStep(stepIdx);
    try {
      const msg = await generateMessage(contact, stepIdx);
      setGeneratedMsg(msg);
      const msgs = [...(contact.messages || [])];
      msgs[stepIdx] = msg;
      updateContact(contact.id, { messages: msgs });
    } catch (e) {
      setGeneratedMsg("Error generating message. Check your connection.");
    }
    setGenerating(false);
  };

  const copyMsg = (text) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true); setTimeout(() => setCopied(false), 2000);
    });
  };

  const today = todayStr();
  const followUpToday = contacts.filter(c => {
    if (!c.contactedDate ||
      ["Declined", "Closed", "Posted / Featured"].includes(c.status))
      return false;
    const step = c.stepReached || 1;
    if (step >= STEPS.length) return false;
    const due = addDays(c.contactedDate, STEPS[step].day);
    return due <= today;
  });
  const totalContacted = contacts.filter(c => c.contactedDate).length;
  const totalFeatured = contacts.filter(c =>
    c.status === "Posted / Featured").length;
  const totalReplied = contacts.filter(c =>
    ["Replied", "Copy Sent", "Posted / Featured", "Closed"]
      .includes(c.status)).length;

  const filteredContacts = contacts.filter(c => {
    const ms = c.name.toLowerCase().includes(search.toLowerCase())
      || c.handle?.toLowerCase().includes(search.toLowerCase());
    const st = filterStatus === "All" || c.status === filterStatus;
    return ms && st;
  }).sort((a, b) => {
    const urgA = a.contactedDate ? daysBetween(today,
      addDays(a.contactedDate, STEPS[a.stepReached || 1]?.day || 99)) : 999;
    const urgB = b.contactedDate ? daysBetween(today,
      addDays(b.contactedDate, STEPS[b.stepReached || 1]?.day || 99)) : 999;
    return urgA - urgB;
  });

  if (loading) return (
    <div style={{
      background: NAVY, minHeight: "100vh", display: "flex",
      alignItems: "center", justifyContent: "center"
    }}>
      <div style={{
        color: GOLD, fontFamily: "'Playfair Display',serif",
        fontSize: 22
      }}>Loading Outreach Engine...</div>
    </div>
  );

  const detailContact = selected ? contacts.find(c => c.id === selected) : null;

  return (
    <div style={{
      background: NAVY, minHeight: "100vh",
      fontFamily: "'DM Sans',sans-serif", color: "#fff", position: "relative"
    }}>
      <style>{`
         @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;800&family=DM+Sans:wght@400;500;600;700&display=swap');
         *{box-sizing:border-box;margin:0;padding:0;}
         ::-webkit-scrollbar{width:6px;}
         ::-webkit-scrollbar-track{background:#0d1117;}
         ::-webkit-scrollbar-thumb{background:#2d3748;border-radius:3px;}
         input,select,textarea{outline:none;}
         input::placeholder,textarea::placeholder{color:#4a5568;}
         .nav-btn{transition:all 0.15s;}
         .nav-btn:hover{background:#ffffff10!important;}
         .nav-btn.active{background:${GOLD}18!important;
           color:${GOLD}!important;
           border-left:3px solid ${GOLD}!important;}
         .card-row{transition:background 0.15s;cursor:pointer;}
         .card-row:hover{background:#ffffff08!important;}
         .action-btn{transition:all 0.15s;cursor:pointer;}
         .action-btn:hover{opacity:0.85;transform:translateY(-1px);}
         .copy-btn{transition:all 0.15s;cursor:pointer;}
         .copy-btn:hover{background:${GOLD}33!important;}
       `}</style>

      {toast && (
        <div style={{
          position: "fixed", bottom: 24, right: 24,
          background: GOLD, color: NAVY, borderRadius: 10,
          padding: "12px 20px", fontWeight: 700, fontSize: 14,
          zIndex: 9999, boxShadow: "0 8px 32px #00000044"
        }}>
          {toast}</div>
      )}

      <div style={{ display: "flex", minHeight: "100vh" }}>
        {/* Sidebar */}
        <div style={{
          width: 220, background: NAVY2,
          borderRight: "1px solid #ffffff0e",
          display: "flex", flexDirection: "column", flexShrink: 0
        }}>
          <div style={{ padding: "24px 20px 18px" }}>
            <div style={{
              fontFamily: "'Playfair Display',serif",
              fontSize: 16, color: GOLD, fontWeight: 800, lineHeight: 1.2
            }}>
              YOUNGLINGS</div>
            <div style={{
              fontSize: 10, color: MUTED,
              letterSpacing: 2, marginTop: 3
            }}>OUTREACH ENGINE</div>
          </div>
          <div style={{
            borderTop: "1px solid #ffffff0e",
            padding: "12px 10px", flex: 1
          }}>
            {[
              { id: "dashboard", label: "Dashboard", icon: "◈" },
              { id: "contacts", label: "All Contacts", icon: "◉" },
              {
                id: "followups", label: `Follow-Ups${followUpToday.length
                  ? ` (${followUpToday.length})` : ""}`, icon: "◎"
              },
              { id: "add", label: "Add Contact", icon: "⊕" },
            ].map(item => (
              <button key={item.id}
                className={`nav-btn ${view === item.id ? "active" : ""}`}
                onClick={() => setView(item.id)}
                style={{
                  display: "flex", alignItems: "center", gap: 10,
                  width: "100%", padding: "10px 12px", borderRadius: 8,
                  border: "none", borderLeft: "3px solid transparent",
                  background: "transparent",
                  color: view === item.id ? GOLD : "#9CA3AF",
                  fontSize: 13, fontWeight: 600, cursor: "pointer",
                  marginBottom: 2
                }}>
                <span style={{ fontSize: 16 }}>{item.icon}</span>
                {item.label}
                {item.id === "followups" && followUpToday.length > 0 && (
                  <span style={{
                    marginLeft: "auto", background: "#EF4444",
                    color: "#fff", borderRadius: 10, padding: "1px 7px",
                    fontSize: 10, fontWeight: 800
                  }}>
                    {followUpToday.length}</span>
                )}
              </button>
            ))}
          </div>
          <div style={{
            padding: "16px 20px",
            borderTop: "1px solid #ffffff0e"
          }}>
            <div style={{ fontSize: 10, color: MUTED, lineHeight: 1.6 }}>
              Stories from Africa.<br />Lessons for the World.</div>
          </div>
        </div>

        {/* Main panel */}
        <div style={{ flex: 1, overflow: "auto" }}>

          {/* DASHBOARD */}
          {view === "dashboard" && (
            <div style={{ padding: "32px 36px" }}>
              <div style={{ marginBottom: 28 }}>
                <h1 style={{
                  fontFamily: "'Playfair Display',serif",
                  fontSize: 28, color: "#fff", marginBottom: 6
                }}>
                  Outreach Dashboard</h1>
                <p style={{ color: MUTED, fontSize: 14 }}>
                  Real-time view of the Younglings World outreach engine.</p>
              </div>
              <div style={{
                display: "flex", gap: 14, marginBottom: 32,
                flexWrap: "wrap"
              }}>
                <StatCard label="Total Contacts"
                  value={contacts.length} sub="in pipeline" />
                <StatCard label="Contacted" value={totalContacted}
                  sub="messages sent" color="#3B82F6" />
                <StatCard label="Replies / Engaged"
                  value={totalReplied}
                  sub="responded positively" color="#F59E0B" />
                <StatCard label="Featured" value={totalFeatured}
                  sub="posted about Zuzu" color="#10B981" />
              </div>
              <div style={{ marginBottom: 28 }}>
                <h2 style={{
                  fontSize: 16, fontWeight: 700, color: "#fff",
                  marginBottom: 14, display: "flex", alignItems: "center",
                  gap: 10
                }}>
                  Action Required Today
                  {followUpToday.length > 0 && (
                    <span style={{
                      background: "#EF4444", color: "#fff",
                      borderRadius: 10, padding: "2px 9px", fontSize: 12
                    }}>
                      {followUpToday.length}</span>
                  )}
                </h2>
                {followUpToday.length === 0 ? (
                  <div style={{
                    background: NAVY2,
                    border: "1px solid #ffffff0e", borderRadius: 12,
                    padding: "24px", textAlign: "center",
                    color: MUTED, fontSize: 14
                  }}>
                    No follow-ups due today. Check back tomorrow.</div>
                ) : (
                  <div style={{
                    display: "flex", flexDirection: "column",
                    gap: 10
                  }}>
                    {followUpToday.map(c => (
                      <div key={c.id} className="card-row"
                        onClick={() => {
                          setSelected(c.id);
                          setGeneratedMsg(""); setView("detail");
                        }}
                        style={{
                          background: NAVY2,
                          border: "1px solid #EF444430",
                          borderRadius: 12, padding: "16px 20px",
                          display: "flex", alignItems: "center", gap: 16
                        }}>
                        <div style={{
                          width: 40, height: 40, borderRadius: 10,
                          background: GOLD + "22", display: "flex",
                          alignItems: "center", justifyContent: "center",
                          color: GOLD, fontWeight: 800, fontSize: 16
                        }}>
                          {c.name[0]}</div>
                        <div style={{ flex: 1 }}>
                          <div style={{
                            fontWeight: 700, color: "#fff",
                            fontSize: 14
                          }}>{c.name}</div>
                          <div style={{
                            color: MUTED, fontSize: 12,
                            marginTop: 2
                          }}>
                            {c.type} · {c.platform}</div>
                        </div>
                        <div style={{
                          display: "flex", gap: 8,
                          alignItems: "center"
                        }}>
                          <Badge status={c.status} />
                          <FollowUpPill contact={c} />
                        </div>
                        <div style={{ color: GOLD, fontSize: 18 }}>→</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <h2 style={{
                  fontSize: 16, fontWeight: 700, color: "#fff",
                  marginBottom: 14
                }}>Recently Added</h2>
                {contacts.slice(-5).reverse().map(c => (
                  <div key={c.id} className="card-row"
                    onClick={() => {
                      setSelected(c.id);
                      setGeneratedMsg(""); setView("detail");
                    }}
                    style={{
                      background: NAVY2,
                      border: "1px solid #ffffff0e", borderRadius: 10,
                      padding: "14px 18px", display: "flex",
                      alignItems: "center", gap: 14, marginBottom: 8
                    }}>
                    <div style={{
                      width: 36, height: 36, borderRadius: 8,
                      background: "#ffffff10", display: "flex",
                      alignItems: "center", justifyContent: "center",
                      color: GOLD, fontWeight: 800
                    }}>{c.name[0]}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{
                        fontWeight: 600, color: "#fff",
                        fontSize: 13
                      }}>{c.name}</div>
                      <div style={{ color: MUTED, fontSize: 11 }}>
                        {c.type} · Added {c.addedDate}</div>
                    </div>
                    <Badge status={c.status} />
                  </div>
                ))}
                {contacts.length === 0 && (
                  <div style={{
                    background: NAVY2,
                    border: "1px dashed #ffffff18", borderRadius: 12,
                    padding: "36px", textAlign: "center"
                  }}>
                    <div style={{ fontSize: 32, marginBottom: 12 }}>◉</div>
                    <div style={{
                      color: "#fff", fontWeight: 700,
                      marginBottom: 6
                    }}>No contacts yet</div>
                    <div style={{
                      color: MUTED, fontSize: 13,
                      marginBottom: 16
                    }}>
                      Start building your outreach pipeline</div>
                    <button className="action-btn"
                      onClick={() => setView("add")}
                      style={{
                        background: GOLD, color: NAVY, border: "none",
                        borderRadius: 8, padding: "10px 22px",
                        fontWeight: 700, fontSize: 13, cursor: "pointer"
                      }}>
                      Add First Contact</button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* CONTACTS LIST */}
          {view === "contacts" && (
            <div style={{ padding: "32px 36px" }}>
              <div style={{
                display: "flex", justifyContent: "space-between",
                alignItems: "flex-start", marginBottom: 24
              }}>
                <div>
                  <h1 style={{
                    fontFamily: "'Playfair Display',serif",
                    fontSize: 26, color: "#fff"
                  }}>All Contacts</h1>
                  <p style={{ color: MUTED, fontSize: 13, marginTop: 4 }}>
                    {contacts.length} contacts in pipeline</p>
                </div>
                <button className="action-btn"
                  onClick={() => setView("add")}
                  style={{
                    background: GOLD, color: NAVY, border: "none",
                    borderRadius: 10, padding: "11px 22px", fontWeight: 700,
                    fontSize: 13, cursor: "pointer"
                  }}>
                  + Add Contact</button>
              </div>
              <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
                <input value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search contacts..."
                  style={{
                    flex: 1, background: NAVY2,
                    border: "1px solid #ffffff15", borderRadius: 10,
                    padding: "10px 16px", color: "#fff", fontSize: 13
                  }} />
                <select value={filterStatus}
                  onChange={e => setFilterStatus(e.target.value)}
                  style={{
                    background: NAVY2,
                    border: "1px solid #ffffff15", borderRadius: 10,
                    padding: "10px 14px", color: "#fff", fontSize: 13,
                    cursor: "pointer"
                  }}>
                  <option>All</option>
                  {STATUSES.map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {filteredContacts.length === 0 && (
                  <div style={{
                    textAlign: "center", color: MUTED,
                    padding: "48px 0"
                  }}>No contacts found.</div>
                )}
                {filteredContacts.map(c => (
                  <div key={c.id} className="card-row"
                    onClick={() => {
                      setSelected(c.id);
                      setGeneratedMsg(""); setView("detail");
                    }}
                    style={{
                      background: NAVY2,
                      border: "1px solid #ffffff0e", borderRadius: 12,
                      padding: "16px 20px", display: "flex",
                      alignItems: "center", gap: 16
                    }}>
                    <div style={{
                      width: 42, height: 42, borderRadius: 10,
                      background: GOLD + "22", display: "flex",
                      alignItems: "center", justifyContent: "center",
                      color: GOLD, fontWeight: 800, fontSize: 18,
                      flexShrink: 0
                    }}>{c.name[0]}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        fontWeight: 700, color: "#fff",
                        fontSize: 14
                      }}>{c.name}</div>
                      <div style={{ color: MUTED, fontSize: 12, marginTop: 2 }}>
                        {c.type} · {c.platform}
                        {c.handle ? ` · ${c.handle}` : ""}</div>
                    </div>
                    <div style={{
                      display: "flex", gap: 8,
                      alignItems: "center", flexShrink: 0
                    }}>
                      <FollowUpPill contact={c} />
                      <Badge status={c.status} />
                    </div>
                    <div style={{ color: "#ffffff40", fontSize: 18 }}>›</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* FOLLOW-UPS */}
          {view === "followups" && (
            <div style={{ padding: "32px 36px" }}>
              <div style={{ marginBottom: 24 }}>
                <h1 style={{
                  fontFamily: "'Playfair Display',serif",
                  fontSize: 26, color: "#fff"
                }}>Follow-Up Queue</h1>
                <p style={{ color: MUTED, fontSize: 13, marginTop: 4 }}>
                  Contacts needing attention in the next 3 days</p>
              </div>
              {followUpToday.length === 0 ? (
                <div style={{
                  background: NAVY2,
                  border: "1px solid #ffffff0e", borderRadius: 14,
                  padding: "48px", textAlign: "center"
                }}>
                  <div style={{ fontSize: 36, marginBottom: 12 }}>◎</div>
                  <div style={{
                    color: "#fff", fontWeight: 700,
                    fontSize: 16
                  }}>You're all caught up!</div>
                  <div style={{ color: MUTED, fontSize: 13, marginTop: 6 }}>
                    No follow-ups due in the next 3 days.</div>
                </div>
              ) : followUpToday.map(c => (
                <div key={c.id} className="card-row"
                  onClick={() => {
                    setSelected(c.id);
                    setGeneratedMsg(""); setView("detail");
                  }}
                  style={{
                    background: NAVY2,
                    border: "1px solid #EF444425", borderRadius: 12,
                    padding: "18px 22px", display: "flex",
                    alignItems: "center", gap: 16, marginBottom: 10
                  }}>
                  <div style={{
                    width: 44, height: 44, borderRadius: 10,
                    background: "#EF444422", display: "flex",
                    alignItems: "center", justifyContent: "center",
                    color: "#EF4444", fontWeight: 800, fontSize: 18
                  }}>
                    {c.name[0]}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, color: "#fff" }}>
                      {c.name}</div>
                    <div style={{ color: MUTED, fontSize: 12, marginTop: 3 }}>
                      {c.type} · {c.platform}
                      · Contacted {c.contactedDate}</div>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <FollowUpPill contact={c} />
                    <Badge status={c.status} />
                  </div>
                  <span style={{
                    color: GOLD, fontWeight: 700,
                    fontSize: 13
                  }}>Generate →</span>
                </div>
              ))}
            </div>
          )}

          {/* ADD CONTACT */}
          {view === "add" && (
            <div style={{ padding: "32px 36px", maxWidth: 600 }}>
              <h1 style={{
                fontFamily: "'Playfair Display',serif",
                fontSize: 26, color: "#fff", marginBottom: 6
              }}>
                Add New Contact</h1>
              <p style={{ color: MUTED, fontSize: 13, marginBottom: 28 }}>
                Add an influencer, channel, blogger, or community
                to your outreach pipeline.</p>
              {[
                {
                  label: "Contact / Channel Name *", key: "name",
                  type: "text",
                  placeholder: "e.g. Mama Africa Books"
                },
                {
                  label: "Handle / Email", key: "handle", type: "text",
                  placeholder: "@mamaafricabooks or email@domain.com"
                },
                {
                  label: "Notes (what they cover, audience size)",
                  key: "notes", type: "textarea",
                  placeholder: "e.g. African children's book reviewer, 28k followers"
                },
              ].map(field => (
                <div key={field.key} style={{ marginBottom: 18 }}>
                  <label style={{
                    display: "block", fontSize: 12,
                    fontWeight: 700, color: GOLD, marginBottom: 7,
                    letterSpacing: 0.5
                  }}>{field.label}</label>
                  {field.type === "textarea" ? (
                    <textarea value={form[field.key]}
                      onChange={e => setForm({
                        ...form,
                        [field.key]: e.target.value
                      })}
                      placeholder={field.placeholder} rows={3}
                      style={{
                        width: "100%", background: NAVY2,
                        border: "1px solid #ffffff15", borderRadius: 10,
                        padding: "12px 16px", color: "#fff", fontSize: 13,
                        resize: "vertical"
                      }} />
                  ) : (
                    <input value={form[field.key]}
                      onChange={e => setForm({
                        ...form,
                        [field.key]: e.target.value
                      })}
                      placeholder={field.placeholder}
                      style={{
                        width: "100%", background: NAVY2,
                        border: "1px solid #ffffff15", borderRadius: 10,
                        padding: "12px 16px", color: "#fff", fontSize: 13
                      }} />
                  )}
                </div>
              ))}
              <div style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 28
              }}>
                {[
                  {
                    label: "Contact Type *", key: "type",
                    opts: CONTACT_TYPES
                  },
                  { label: "Platform *", key: "platform", opts: PLATFORMS },
                ].map(f => (
                  <div key={f.key}>
                    <label style={{
                      display: "block", fontSize: 12,
                      fontWeight: 700, color: GOLD, marginBottom: 7,
                      letterSpacing: 0.5
                    }}>{f.label}</label>
                    <select value={form[f.key]}
                      onChange={e => setForm({
                        ...form,
                        [f.key]: e.target.value
                      })}
                      style={{
                        width: "100%", background: NAVY2,
                        border: "1px solid #ffffff15", borderRadius: 10,
                        padding: "12px 14px", color: "#fff", fontSize: 13,
                        cursor: "pointer"
                      }}>
                      {f.opts.map(o => <option key={o}>{o}</option>)}
                    </select>
                  </div>
                ))}
              </div>
              <div style={{ display: "flex", gap: 12 }}>
                <button className="action-btn" onClick={addContact}
                  disabled={!form.name}
                  style={{
                    background: form.name ? GOLD : "#2d3748",
                    color: form.name ? NAVY : MUTED, border: "none",
                    borderRadius: 10, padding: "13px 28px",
                    fontWeight: 800, fontSize: 14,
                    cursor: form.name ? "pointer" : "not-allowed"
                  }}>
                  Add to Pipeline</button>
                <button className="action-btn"
                  onClick={() => setView("contacts")}
                  style={{
                    background: "transparent", color: MUTED,
                    border: "1px solid #ffffff15", borderRadius: 10,
                    padding: "13px 20px", fontWeight: 600, fontSize: 13,
                    cursor: "pointer"
                  }}>Cancel</button>
              </div>
            </div>
          )}

          {/* CONTACT DETAIL */}
          {view === "detail" && detailContact && (
            <div style={{ padding: "32px 36px" }}>
              <button onClick={() => setView("contacts")}
                style={{
                  background: "transparent", border: "none",
                  color: MUTED, cursor: "pointer", fontSize: 13,
                  marginBottom: 20, display: "flex",
                  alignItems: "center", gap: 6
                }}>
                ← Back to contacts</button>
              <div style={{
                display: "flex", gap: 16,
                alignItems: "flex-start", marginBottom: 28
              }}>
                <div style={{
                  width: 56, height: 56, borderRadius: 14,
                  background: GOLD + "22", display: "flex",
                  alignItems: "center", justifyContext: "center",
                  color: GOLD, fontWeight: 800, fontSize: 24, flexShrink: 0,
                  justifyContent: "center"
                }}>
                  {detailContact.name[0]}</div>
                <div style={{ flex: 1 }}>
                  <h1 style={{
                    fontFamily: "'Playfair Display',serif",
                    fontSize: 24, color: "#fff"
                  }}>
                    {detailContact.name}</h1>
                  <div style={{ color: MUTED, fontSize: 13, marginTop: 4 }}>
                    {detailContact.type} · {detailContact.platform}
                    {detailContact.handle
                      ? ` · ${detailContact.handle}` : ""}</div>
                  {detailContact.notes && (
                    <div style={{
                      color: "#9CA3AF", fontSize: 13,
                      marginTop: 6, lineHeight: 1.5
                    }}>
                      {detailContact.notes}</div>
                  )}
                </div>
                <Badge status={detailContact.status} />
              </div>
              <div style={{
                background: NAVY2,
                border: "1px solid #ffffff0e", borderRadius: 14,
                padding: "20px 24px", marginBottom: 24
              }}>
                <div style={{
                  fontSize: 12, fontWeight: 700, color: GOLD,
                  letterSpacing: 0.5, marginBottom: 14
                }}>
                  STATUS & TRACKING</div>
                <div style={{
                  display: "flex", gap: 16, flexWrap: "wrap",
                  alignItems: "center"
                }}>
                  <div>
                    <div style={{ fontSize: 11, color: MUTED, marginBottom: 5 }}>
                      Status</div>
                    <select value={detailContact.status}
                      onChange={e => updateContact(detailContact.id,
                        { status: e.target.value })}
                      style={{
                        background: "#0d1117",
                        border: "1px solid #ffffff20", borderRadius: 8,
                        padding: "8px 12px", color: "#fff", fontSize: 13,
                        cursor: "pointer"
                      }}>
                      {STATUSES.map(s => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: MUTED, marginBottom: 5 }}>
                      Date Added</div>
                    <div style={{ fontSize: 13, color: "#fff", padding: "8px 0" }}>
                      {detailContact.addedDate}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: MUTED, marginBottom: 5 }}>
                      Date Contacted</div>
                    <div style={{
                      fontSize: 13,
                      color: detailContact.contactedDate ? "#fff" : MUTED,
                      padding: "8px 0"
                    }}>
                      {detailContact.contactedDate || "Not yet contacted"}
                    </div>
                  </div>
                  {!detailContact.contactedDate && (
                    <button className="action-btn"
                      onClick={() => markContacted(detailContact)}
                      style={{
                        background: "#3B82F6", color: "#fff",
                        border: "none", borderRadius: 8,
                        padding: "9px 18px", fontWeight: 700, fontSize: 12,
                        cursor: "pointer", marginTop: 18
                      }}>
                      Mark as Contacted</button>
                  )}
                  <button className="action-btn"
                    onClick={() => {
                      if (window.confirm(
                        "Delete this contact?"))
                        deleteContact(detailContact.id);
                    }}
                    style={{
                      background: "#EF444420", color: "#EF4444",
                      border: "1px solid #EF444430", borderRadius: 8,
                      padding: "9px 14px", fontWeight: 600, fontSize: 12,
                      cursor: "pointer", marginTop: 18
                    }}>Delete</button>
                </div>
              </div>
              <div style={{
                background: NAVY2,
                border: "1px solid #ffffff0e", borderRadius: 14,
                padding: "20px 24px"
              }}>
                <div style={{
                  fontSize: 12, fontWeight: 700, color: GOLD,
                  letterSpacing: 0.5, marginBottom: 18
                }}>
                  AI MESSAGE GENERATOR</div>
                <div style={{
                  display: "flex", gap: 10, marginBottom: 22,
                  flexWrap: "wrap"
                }}>
                  {STEPS.map((step, i) => (
                    <button key={i} className="action-btn"
                      onClick={() => handleGenerate(detailContact, i)}
                      disabled={generating}
                      style={{
                        background: genStep === i && generatedMsg
                          ? GOLD + "22" : "#ffffff0a",
                        border: `1px solid ${genStep === i && generatedMsg
                          ? GOLD + "44" : "#ffffff15"}`,
                        color: genStep === i && generatedMsg ? GOLD : "#fff",
                        borderRadius: 10, padding: "10px 18px",
                        fontSize: 12, fontWeight: 600,
                        cursor: generating ? "wait" : "pointer"
                      }}>
                      {generating && genStep === i
                        ? "Generating..." : step.label}
                    </button>
                  ))}
                </div>
                {detailContact.messages?.some(m => m) && !generatedMsg && (
                  <div style={{ marginBottom: 16 }}>
                    <div style={{
                      fontSize: 11, color: MUTED,
                      marginBottom: 10
                    }}>
                      Previously generated messages:</div>
                    {detailContact.messages.map((m, i) => m && (
                      <div key={i} style={{
                        background: "#0d1117",
                        borderRadius: 10, padding: "12px 16px",
                        marginBottom: 8, fontSize: 12, color: "#9CA3AF",
                        lineHeight: 1.6
                      }}>
                        <div style={{
                          fontSize: 10, color: GOLD,
                          fontWeight: 700, marginBottom: 6
                        }}>
                          {STEPS[i].label}</div>
                        <div style={{ whiteSpace: "pre-wrap" }}>{m}</div>
                        <button className="copy-btn"
                          onClick={() => copyMsg(m)}
                          style={{
                            marginTop: 8, background: "#ffffff0a",
                            border: "1px solid #ffffff15", borderRadius: 6,
                            padding: "5px 12px", color: "#9CA3AF",
                            fontSize: 11, cursor: "pointer"
                          }}>Copy</button>
                      </div>
                    ))}
                  </div>
                )}
                {generatedMsg && (
                  <div style={{
                    background: "#0d1117",
                    border: `1px solid ${GOLD}30`, borderRadius: 12,
                    padding: "20px"
                  }}>
                    <div style={{
                      fontSize: 11, color: GOLD, fontWeight: 700,
                      marginBottom: 12, letterSpacing: 0.5
                    }}>
                      GENERATED: {STEPS[genStep].label.toUpperCase()}
                    </div>
                    <div style={{
                      color: "#D1D5DB", fontSize: 14,
                      lineHeight: 1.75, whiteSpace: "pre-wrap",
                      marginBottom: 16
                    }}>{generatedMsg}</div>
                    <div style={{ display: "flex", gap: 10 }}>
                      <button className="copy-btn action-btn"
                        onClick={() => copyMsg(generatedMsg)}
                        style={{
                          background: GOLD, color: NAVY, border: "none",
                          borderRadius: 8, padding: "10px 22px",
                          fontWeight: 800, fontSize: 13, cursor: "pointer"
                        }}>
                        {copied ? "Copied!" : "Copy Message"}</button>
                      {!detailContact.contactedDate && genStep === 0 && (
                        <button className="action-btn"
                          onClick={() => markContacted(detailContact)}
                          style={{
                            background: "#3B82F620",
                            color: "#3B82F6",
                            border: "1px solid #3B82F630",
                            borderRadius: 8, padding: "10px 18px",
                            fontWeight: 600, fontSize: 13,
                            cursor: "pointer"
                          }}>
                          Mark as Sent</button>
                      )}
                    </div>
                  </div>
                )}
                {!generatedMsg && !generating && (
                  <div style={{
                    color: MUTED, fontSize: 13,
                    textAlign: "center", padding: "20px 0"
                  }}>
                    Select a step above to generate a personalised
                    AI message for {detailContact.name}</div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
