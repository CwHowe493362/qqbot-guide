# 整体结构 & 最小可跑

## 1. 三块拼图

```
QQ 号（NapCat 登录）
     │  OneBot 11 协议，WebSocket
     ▼
你的程序（Node.js，一个 index.js 就够）
     │  HTTPS
     ▼
大模型 API（DeepSeek / Qwen / GLM …）
```

- **NapCat**：把 QQ 变成可以编程控制的「客户端」，对外说 OneBot 11 协议（JSON）。
  - 先装好、登录一个小号、在它的设置里打开 **WebSocket 服务**（正向 WS，默认端口 3001）。
  - 它是「QQ 的机器人框架」，不要把它和「大模型」混在一起——它只负责收发 QQ 消息。
- **你的程序**：收事件 → 决定要不要回 → 拼 prompt → 调模型 → 把回复发回去。
- **大模型 API**：只负责「生成文字」。它不连 QQ。

## 2. OneBot 11 长什么样

收到一条消息，NapCat 推过来的 JSON 大概长这样：

```json
{
  "post_type": "message",
  "message_type": "group",     // 或 "private"
  "self_id": 123456789,
  "user_id": 2060186058,        // 发消息的人
  "group_id": 758124077,        // 群号（私聊没有）
  "message": [
    { "type": "text", "data": { "text": "在吗" } }
  ],
  "raw_message": "在吗",
  "sender": { "nickname": "小明" }
}
```

- 私聊：`message_type === "private"`
- 群聊：`message_type === "group"`，而且通常要 `@机器人` 或命中关键词才回，不然会吵死。
- 消息段 `message` 是数组：`text` / `image` / `at` / `face` / `record`（语音）……各段的 `data` 不一样。

发消息，就是向 WebSocket 发一个「动作」：

```json
{ "action": "send_private_msg", "params": { "user_id": 2060186058, "message": "在的" }, "echo": "1" }
{ "action": "send_group_msg",   "params": { "group_id": 758124077,  "message": "在的" }, "echo": "2" }
```

发图：`message` 用消息段 `{type:"image", data:{file:"base64://...."}}`（或给 URL）；发语音用 `record`。

## 3. 最小代码骨架

`examples/minimal-bot.js` 是一个能跑的小例子：连 WS、收消息、调 DeepSeek、回文本。结构就四块：

```js
const ws = new WebSocket(cfg.napcat.wsUrl);
ws.on("message", async (raw) => {
  const ev = JSON.parse(raw);
  if (ev.post_type !== "message") return;          // 只理会消息事件
  const text = ev.raw_message;
  if (!text) return;
  const reply = await askDeepSeek([
    { role: "system", content: persona },
    { role: "user", content: text }
  ]);
  send(ev, reply);
});
```

`send()` 就是往 ws 里发：

```js
ws.send(JSON.stringify({
  action: ev.message_type === "group" ? "send_group_msg" : "send_private_msg",
  params: ev.message_type === "group"
    ? { group_id: ev.group_id, message: reply }
    : { user_id: ev.user_id, message: reply }
}));
```

## 4. 一步一步

1. 装 Node（18+），`npm i ws`
2. 装 NapCat，扫码登小号 → 开 WebSocket（默认 `ws://127.0.0.1:3001`）
3. 先跑 `examples/minimal-bot.js`（里面默认是「回声」模式，能收到消息就说明通了）
4. 填上 DeepSeek Key，把「回声」改成「调模型」
5. 加 `persona.md` 当 system prompt
6. 加 session 上下文（下面 `memory.md`）
7. 加 `@` 判断、群白名单、冷却时间、夜间不回
8. 再考虑主动发言、识图、画画、语音……

## 5. 常见工程细节

- **一个词别回十条**：做合并等待（例如收到消息等 2 秒，攒成一条再回）。
- **回复有冷却**：`minInterval`，避免连发。
- **角色/上下文按会话隔离**：私聊每个 `user_id` 一份，群聊每个 `group_id` 一份。
- **出错要留日志**：`console.log` 写到文件（但要脱敏，别把 key 打出来）。
- **白名单**：`allowGroups` / `allowUsers`——只回指定群/人，防止被人利用刷额度。
- **限流 + 预算**：按天设上限（如 dailyLimit 15 元），超了就停。
- **别用主号**。
