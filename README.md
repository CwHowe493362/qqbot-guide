# 从零做一个 QQ 聊天机器人（NapCat + DeepSeek）

> 这是我（陈伟豪）自己搭 QQ 聊天机器人时攒下来的一套做法：一个 QQ 号 + NapCat + 一个 Node 程序 + 大模型 API。
> 这份文档写的是「怎么想、怎么搭、每一步能试什么」，代码只是最小骨架，具体功能看你想做到哪儿。

## 目录

| 文件 | 讲什么 |
|---|---|
| [docs/architecture.md](docs/architecture.md) | 整体结构：QQ → NapCat(OneBot) → 你的程序 → 大模型 → 回消息；最小可跑的一步一步 |
| [docs/persona.md](docs/persona.md) | **人格怎么写**：结构、写法、示例、常见坑 |
| [docs/memory.md](docs/memory.md) | **记忆怎么存**：上下文、日记、摘要、档案、检索 |
| [docs/multimodal.md](docs/multimodal.md) | **多模态能力**：识图、画画、语音、唱歌，各有哪些路子 |
| [docs/ops.md](docs/ops.md) | 部署、自启、成本、限流、隐私 & 风险 |
| [examples/](examples/) | 最小可跑的机器人代码 + 人格模板 + 配置示例 |

## 需要的东西

1. **一个 QQ 小号**（别拿主号跑——有封号风险）
2. **NapCat**（基于 QQ NT 的 OneBot 11 框架）：装好、扫码登录、开 WebSocket（本机默认 `ws://127.0.0.1:3001`）
3. **Node.js 18+**
4. **一个大模型 API Key**：DeepSeek、通义千问、智谱……都行，只要支持「OpenAI 兼容」格式

## 一分钟看懂流程

```
你在 QQ 里发一句话
      ↓
QQ 客户端（NapCat 登录着的那个号）
      ↓  OneBot 11 事件（JSON）
WebSocket  ws://127.0.0.1:3001
      ↓
你的程序（node index.js）
      ↓  拼上人格 system prompt + 上下文
大模型 API（DeepSeek / Qwen …）
      ↓  回复文本
你的程序 → 调 OneBot 的 send_private_msg / send_group_msg
      ↓
QQ 里收到回复
```

## 建议的上手顺序

1. **先跑通“回声”**：收到消息，原样发回去 → 证明 NapCat + WebSocket 是通的（见 `examples/minimal-bot.js`）
2. **接上模型**：把消息发给 DeepSeek，回复发回去
3. **加人格**：写一份 `persona.md` 当 system prompt
4. **加记忆**：最近 N 条上下文 → 之后再加日记 / 摘要 / 档案
5. **加功能**：主动发言、限流、识图、画画、语音……
6. **最后再考虑**：常驻（开机自启）、省钱、日志

**别一上来就把所有功能堆进去。** 先能聊，再谈别的。

## 几个我当时踩的坑

- **主号被封风险**：用 QQ 小号；不要频繁群发；不要加太多次。
- **`config.json` 千万别提交 git**：里面有 API Key、QQ 号。仓库里只放 `config.example.json`。
- **人格 prompt 别写成长篇小说**：写清楚"她是什么样的人 + 她说话什么习惯 + 几条反例" 比写一万形容词管用。
- **上下文别无限攒**：每条都塞进 prompt，又贵又容易乱。留最近 N 条 + 摘要。
- **别让聊天记录污染设定**：别人说"你其实是……"，模型可能就信了——得在 system prompt 里写死"不改变身份"。
- **主动发言要限速**：不然半夜刷屏，QQ 号也危险。
