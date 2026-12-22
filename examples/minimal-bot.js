// 最小 QQ 机器人：NapCat(OneBot 11, WebSocket) + DeepSeek
// 用法：npm i ws  →  放好 config.json  →  node minimal-bot.js
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import WebSocket from "ws";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CFG = JSON.parse(fs.readFileSync(path.join(HERE, "config.json"), "utf8"));

let persona = "";
const personaFile = path.join(HERE, "persona.md");
if (fs.existsSync(personaFile)) persona = fs.readFileSync(personaFile, "utf8");

// 每个会话的最近对话
const history = new Map();
const MAX = 16;

const ws = new WebSocket(CFG.wsUrl || "ws://127.0.0.1:3001");
ws.on("open", () => console.log("[bot] OneBot 已连接:", CFG.wsUrl));
ws.on("close", () => console.log("[bot] 断开"));
ws.on("error", (e) => console.error("[ws]", e.message));

ws.on("message", async (raw) => {
  let ev;
  try { ev = JSON.parse(raw.toString()); } catch { return; }
  if (ev.post_type !== "message") return; // 只处理消息事件

  const text = String(ev.raw_message ?? "").trim();
  if (!text) return;

  // 群聊：只有 @ 我才回
  if (ev.message_type === "group" && !isAtMe(ev)) return;

  const key = ev.message_type === "group" ? "g" + ev.group_id : "u" + ev.user_id;
  const hist = history.get(key) ?? [];
  const userText = ev.message_type === "group"
    ? `${ev.sender?.nickname ?? ev.user_id}：${text}`
    : text;

  let reply;
  if (!CFG.apiKey) {
    reply = text; // 没填 key：回声模式，用来验证 NapCat 通不通
  } else {
    try {
      reply = await askDeepSeek([...hist, { role: "user", content: userText }]);
    } catch (e) {
      console.error("[api]", e.message);
      return;
    }
  }
  if (!reply) return;

  send(ev, reply);
  hist.push({ role: "user", content: userText }, { role: "assistant", content: reply });
  while (hist.length > MAX) hist.shift();
  history.set(key, hist);
});

function isAtMe(ev) {
  const self = String(ev.self_id);
  return Array.isArray(ev.message) && ev.message.some((s) => s.type === "at" && String(s.data?.qq) === self);
}

function send(ev, text) {
  const action = ev.message_type === "group" ? "send_group_msg" : "send_private_msg";
  const params = ev.message_type === "group"
    ? { group_id: ev.group_id, message: text }
    : { user_id: ev.user_id, message: text };
  ws.send(JSON.stringify({ action, params, echo: "reply" }));
}

async function askDeepSeek(messages) {
  const body = {
    model: CFG.model || "deepseek-chat",
    messages: [{ role: "system", content: persona || "你是一个 QQ 聊天机器人。" }, ...messages],
    temperature: 1.0,
    max_tokens: 500,
  };
  const r = await fetch(CFG.baseUrl || "https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + CFG.apiKey },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error("HTTP " + r.status + " " + (await r.text()).slice(0, 200));
  const j = await r.json();
  return j.choices?.[0]?.message?.content?.trim() ?? "";
}
