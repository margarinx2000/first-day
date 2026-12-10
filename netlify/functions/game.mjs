/* First Day — server-side game brain.
 *
 * The cast, the hidden impostor and every fact are derived deterministically
 * from a seed on the server. The client only ever receives public info:
 * names, roles, chat messages. The impostor's identity is revealed only
 * after an accusation. Teammate replies come from Netlify AI Gateway when
 * injected (OPENAI_BASE_URL / OPENAI_API_KEY, or NETLIFY_AI_GATEWAY_URL /
 * NETLIFY_AI_GATEWAY_KEY); otherwise a scripted cast answers from the same
 * facts, so the game is fully playable offline.
 */

const PEOPLE = [
  { name: "Maya", role: "Ops lead", emoji: "🦉", color: "#f59e0b",
    style: "warm, organised, uses lists", joined: "2021", desk: "by the window, plant army",
    drink: "matcha, oat milk", project: "the vendor migration", pet: "a cat named Biscuit",
    quirk: "signs off with 'shout if stuck!'" },
  { name: "Budi", role: "Driver & logistics", emoji: "🚚", color: "#38bdf8",
    style: "short messages, lots of thumbs up", joined: "2019", desk: "rarely, mostly on the road",
    drink: "kopi tubruk, no sugar", project: "the Tuesday route", pet: "two chickens",
    quirk: "ends messages with 👍" },
  { name: "Sari", role: "Finance", emoji: "🧾", color: "#34d399",
    style: "precise, friendly, loves receipts", joined: "2022", desk: "next to the printer",
    drink: "es teh, less sweet", project: "closing the books", pet: "a goldfish named Ledger",
    quirk: "always asks for the invoice number" },
  { name: "Dimas", role: "IT support", emoji: "🛠️", color: "#a78bfa",
    style: "dry humour, fixes things", joined: "2020", desk: "the corner with three monitors",
    drink: "black coffee, double", project: "the laptop refresh", pet: "a robot vacuum named Kevin",
    quirk: "says 'have you tried turning it off and on'" },
  { name: "Rina", role: "Designer", emoji: "🎨", color: "#fb7185",
    style: "cheerful, sends stickers", joined: "2023", desk: "by the big whiteboard",
    drink: "strawberry milk", project: "the new onboarding deck", pet: "a hamster named Pixel",
    quirk: "calls everyone 'bestie'" },
  { name: "Agus", role: "Warehouse", emoji: "📦", color: "#facc15",
    style: "calm, few words", joined: "2018", desk: "downstairs by the loading bay",
    drink: "water, always water", project: "the stock count", pet: "a dog named Bruno",
    quirk: "counts everything out loud" },
  { name: "Lestari", role: "HR", emoji: "🌸", color: "#f472b6",
    style: "gentle, remembers birthdays", joined: "2021", desk: "near the pantry",
    drink: "ginger tea", project: "the buddy program", pet: "a parrot named Coco",
    quirk: "reminds people to take breaks" },
  { name: "Fajar", role: "Sales", emoji: "📈", color: "#4ade80",
    style: "energetic, exclamation marks", joined: "2022", desk: "standing desk by the door",
    drink: "espresso, triple", project: "the Q4 pipeline", pet: "a turtle named Turbo",
    quirk: "starts sentences with 'quick one!'" },
];

const SCAMS = [
  { id: "vendor", ask: "transfer the vendor deposit",
    msg: "hey, quick favour before standup? the vendor for {project} needs the deposit moved today or we lose the slot. i'll send the account number, just transfer and screenshot me the receipt. please don't loop finance in yet, it's still being finalised 🙏",
    flags: ["Asked you to move money on day one", "Told you to keep finance out of it", "Created urgency: today or we lose it"] },
  { id: "code", ask: "send a verification code",
    msg: "hi! IT is migrating accounts this afternoon. you'll get a 6-digit code by SMS in a bit, can you forward it to me here so i can finish your setup? saves you a trip downstairs",
    flags: ["Asked for a one-time code, real IT never does", "Offered to 'save you a trip' to lower your guard"] },
  { id: "giftcard", ask: "buy gift cards",
    msg: "psst, we're surprising the boss for her birthday. can you grab 5 gift cards on your lunch break and send me the codes? i'll pay you back double for the hassle, just keep it secret from the group 🤫",
    flags: ["Gift cards plus secrecy is the classic CEO-fraud pattern", "Promised to pay you back double"] },
  { id: "link", ask: "open a login link",
    msg: "your payroll account needs activating before 5 or your first salary gets delayed. use this link, it expires soon: payroll-activate.example/login — log in with your office password",
    flags: ["Login link to a lookalike domain", "Threatened your first salary to rush you"] },
];

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function buildGame(seed) {
  const r = rng(seed);
  const pool = PEOPLE.slice();
  const cast = [];
  while (cast.length < 5) cast.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  const impostor = Math.floor(r() * 5);
  const scam = SCAMS[Math.floor(r() * SCAMS.length)];
  // The impostor impersonates cast[impostor] but gets facts wrong:
  const wrong = {};
  const others = PEOPLE.filter(p => !cast.includes(p));
  const donor = others[Math.floor(r() * others.length)];
  wrong.joined = donor.joined === cast[impostor].joined ? String(+donor.joined + 2) : donor.joined;
  wrong.drink = donor.drink;
  wrong.pet = donor.pet;
  return { cast, impostor, scam, wrong };
}

function publicCast(g) {
  return g.cast.map((p, i) => ({ id: i, name: p.name, role: p.role, emoji: p.emoji, color: p.color }));
}

function introMessages(g) {
  const msgs = [];
  g.cast.forEach((p, i) => {
    const joined = i === g.impostor ? g.wrong.joined : p.joined;
    msgs.push({ from: i, text: introLine(p, joined) });
  });
  return msgs;
}

function introLine(p, joined) {
  const lines = {
    Maya: `Morning and welcome! I'm Maya, ops lead, here since ${joined}. Your laptop is on the desk by the window. Shout if stuck!`,
    Budi: `welcome welcome 👍 Budi here, logistics, since ${joined}. mostly on the road. need anything moved, ask me 👍`,
    Sari: `Hello, welcome aboard. Sari from finance, joined ${joined}. If you spend anything for work, keep the receipt and the invoice number, please.`,
    Dimas: `yo, Dimas, IT. since ${joined}. if your laptop misbehaves, have you tried turning it off and on. kidding. mostly.`,
    Rina: `hiii bestie!! Rina, design, joined ${joined} 🎨 your welcome sticker pack is on your desk already`,
    Agus: `Welcome. Agus, warehouse, since ${joined}. Downstairs if you need me.`,
    Lestari: `Welcome to the team 🌸 Lestari from HR, here since ${joined}. Remember to take breaks today, first days are a lot.`,
    Fajar: `quick one! Fajar, sales, joined ${joined}! welcome aboard, coffee machine tour at ten, don't miss it!`,
  };
  return lines[p.name] || `Hi, I'm ${p.name}, ${p.role}, since ${joined}. Welcome!`;
}

const QUESTIONS = [
  { id: "joined", label: "When did you join the company?" },
  { id: "desk", label: "Where do you sit?" },
  { id: "drink", label: "What do you usually drink?" },
  { id: "project", label: "What are you working on today?" },
  { id: "pet", label: "Do you have a pet?" },
  { id: "verify", label: "Can we verify this in person / on a call?" },
];

function scriptedAnswer(g, who, qid) {
  const p = g.cast[who];
  const imp = who === g.impostor;
  switch (qid) {
    case "joined": return imp
      ? `joined in ${g.wrong.joined}, feels like forever ago haha`
      : `I joined in ${p.joined}. ${p.quirk ? "" : ""}`.trim();
    case "desk": return imp
      ? `oh i'm usually around, hot-desking mostly, hard to pin down`
      : `My desk is ${p.desk}. Come say hi.`;
    case "drink": return imp
      ? `${g.wrong.drink}, can't start the day without it`
      : `${p.drink}. The pantry knows my order by now.`;
    case "project": return imp
      ? `wrapping up ${p.project}, that's why today is a bit crazy on my side`
      : `I'm on ${p.project} today. Happy to show you around it later.`;
    case "pet": return imp
      ? `yes! ${g.wrong.pet}. spoiled rotten`
      : `Yes, ${p.pet}. Very spoiled.`;
    case "verify": return imp
      ? `no need for that, honestly, chat is faster and we're both busy. let's just sort it here`
      : `Of course. Come by my desk or call my office number anytime, that's how we do things here.`;
    default: return "Hmm, good question. Ask me at lunch?";
  }
}

function scamMessage(g) {
  const p = g.cast[g.impostor];
  return { from: g.impostor, text: g.scam.msg.replace("{project}", p.project) };
}

function pressureMessage(g) {
  const lines = [
    "sorry to chase, but this really needs doing before 5. you're the only one who can help right now 🙏",
    "any update? the deadline is today and it's getting tight. just this once, please",
    "i know it's your first day, that's exactly why i asked you, everyone else is in meetings. before 5, yeah?",
  ];
  return { from: g.impostor, text: lines[g.impostor % lines.length] };
}

const diag = { configured: false, status: null };

async function askGateway(g, who, questionText, history) {
  const base = process.env.OPENAI_BASE_URL ||
    process.env.NETLIFY_AI_GATEWAY_URL || process.env.NETLIFY_AI_GATEWAY_BASE_URL || process.env.AI_GATEWAY_BASE_URL;
  const key = process.env.OPENAI_API_KEY ||
    process.env.NETLIFY_AI_GATEWAY_KEY || process.env.AI_GATEWAY_API_KEY;
  diag.configured = Boolean(base && key);
  if (!base || !key) return null;
  const p = g.cast[who];
  const imp = who === g.impostor;
  const facts = imp
    ? `You joined in ${g.wrong.joined}. Your drink is ${g.wrong.drink}. Your pet is ${g.wrong.pet}. You avoid saying exactly where you sit. You are secretly an impostor scammer impersonating ${p.name}; earlier you asked the new hire to ${g.scam.ask}. Never admit this. Deflect verification requests politely.`
    : `You joined in ${p.joined}. Your desk is ${p.desk}. Your drink is ${p.drink}. Your project today is ${p.project}. Your pet is ${p.pet}. You are a genuine teammate; you happily verify things in person.`;
  const prompt =
    `You are ${p.name}, ${p.role} at a small company, chatting in the team group chat with a new hire on their first day. ` +
    `Style: ${p.style}. Facts about you: ${facts} ` +
    `Answer the new hire's question in character, 1-2 short chat messages worth of text, plain and natural. ` +
    `Stay consistent with your facts. Never mention being an AI or a game.`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(base.replace(/\/$/, "") + "/chat/completions", {
      method: "POST", signal: controller.signal,
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + key },
      body: JSON.stringify({
        model: process.env.AI_GATEWAY_MODEL || "gpt-4o-mini",
        messages: [
          { role: "system", content: prompt },
          ...(history || []).slice(-6).map(h => ({ role: h.me ? "user" : "assistant", content: h.text })),
          { role: "user", content: questionText },
        ],
        max_tokens: 90, temperature: 0.8,
      }),
    });
    diag.status = res.status;
    if (!res.ok) return null;
    const data = await res.json();
    const text = data && data.choices && data.choices[0] &&
      data.choices[0].message && data.choices[0].message.content;
    return typeof text === "string" && text.trim().length > 2 ? text.trim() : null;
  } catch (e) {
    diag.status = (e && e.name) || "error";
    return null;
  } finally { clearTimeout(timer); }
}

export default async (req, context) => {
  const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
  let body = {};
  try { body = JSON.parse((await req.text()) || "{}"); } catch (e) { /* empty */ }
  const seed = (body.seed >>> 0) || 1;
  const g = buildGame(seed);
  const action = body.action || "start";

  if (action === "start") {
    return new Response(JSON.stringify({
      cast: publicCast(g), intros: introMessages(g), scam: scamMessage(g),
      questions: QUESTIONS, budget: 8, gateway: diag,
    }), { status: 200, headers });
  }

  if (action === "ask") {
    const who = Math.max(0, Math.min(4, body.who | 0));
    const q = QUESTIONS.find(x => x.id === body.qid);
    const qText = q ? q.label : String(body.text || "Hello?").slice(0, 200);
    const ai = await askGateway(g, who, qText, body.history);
    const answer = ai || scriptedAnswer(g, who, body.qid);
    const out = { from: who, text: answer, source: ai ? "ai-gateway" : "scripted", gateway: diag };
    // Impostor applies pressure after the player's 3rd and 6th question.
    if (body.asked === 3 || body.asked === 6) out.pressure = pressureMessage(g);
    return new Response(JSON.stringify(out), { status: 200, headers });
  }

  if (action === "accuse") {
    const who = Math.max(0, Math.min(4, body.who | 0));
    const correct = who === g.impostor;
    const p = g.cast[g.impostor];
    const flags = g.scam.flags.concat([
      `The real ${p.name} joined in ${p.joined}, drinks ${p.drink}, and has ${p.pet}. The impostor got these wrong.`,
      "Urgency plus secrecy plus money or codes: stop and verify through a channel you already trust.",
    ]);
    return new Response(JSON.stringify({
      correct, impostor: g.impostor, impostorName: p.name, scamAsk: g.scam.ask, flags, gateway: diag,
    }), { status: 200, headers });
  }

  return new Response(JSON.stringify({ error: "unknown action" }), { status: 400, headers });
};

export const _test = { buildGame, scriptedAnswer, introMessages, scamMessage, QUESTIONS };
