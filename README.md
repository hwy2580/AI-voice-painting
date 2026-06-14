# AI 语音交互式绘图工具

一个纯语音驱动的 Web 绘图应用，用户通过语音指令完成绘图创作，全程无需鼠标或键盘操作。

# 演示视频demo链接

[视频去哪了呢？_哔哩哔哩_bilibili](https://www.bilibili.com/video/BV1nkJK6qEhE/)

## 功能特性

- 🎤 纯语音交互 — 无需鼠标和键盘
- 🎨 两种绘图方式 — SVG 矢量图 + AI 文生图
- 🖼️ 图生图编辑 — 基于已生成图片进行修改
- 🗣️ 智能对话 — 支持语音修正、取消、重试
- 🔊 语音反馈 — TTS 实时播报状态和结果（12 种音色可选，含方言）
- 🎯 服务端 VAD — 自动检测语音结束，无需手动停止
- 🔔 唤醒词模式 — 持续监听，说出唤醒词后才进入命令模式，支持拼音模糊匹配
- ⚡ 命令打断 — TTS 朗读期间可说出新命令打断，自动取消旧任务
- 📜 历史查看 — 底部缩略图条，点击回看任意历史绘图
- ⚙️ 可配置 — TTS/LLM/文生图可切换 provider，唤醒词/灵敏度可自定义

## 技术栈

| 层   | 技术                           |
| ---- | ------------------------------ |
| 前端 | Vue 3 (Vite)                   |
| 后端 | Node.js + Express              |
| 通信 | HTTP + SSE + WebSocket         |
| ASR  | Qwen Realtime ASR（WebSocket） |
| TTS  | Qwen TTS / 浏览器 Speech API   |

## 使用的 AI 服务

| 服务   | Provider      | 模型                               | 说明                                |
| ------ | ------------- | ---------------------------------- | ----------------------------------- |
| LLM    | DeepSeek      | deepseek-v4-flash                  | 意图理解、提示词优化                |
| 文生图 | Agnes AI      | agnes-image-2.0-flash              | 文生图、图生图、多图合成            |
| ASR    | Qwen          | qwen3-asr-flash-realtime           | WebSocket 实时语音识别 + 服务端 VAD |
| TTS    | 浏览器 / Qwen | Speech Synthesis / qwen3-tts-flash | 语音合成（可配置）                  |

> 💡 ASR 使用 Qwen Realtime ASR（WebSocket + 服务端 VAD），需要 DashScope API Key。TTS 默认使用浏览器原生 API，可切换为服务端 Qwen TTS。

## 依赖说明

### 核心依赖

| 依赖       | 用途                |
| ---------- | ------------------- |
| Vue 3      | 前端框架            |
| Vite       | 前端构建工具        |
| Express    | 后端 Web 框架       |
| ws         | WebSocket 服务端    |
| OpenAI SDK | LLM/文生图 API 调用 |

### 原创功能

- WebSocket 实时语音识别 + 服务端 VAD 自动停止
- 语音交互控制流程（ASR → LLM 理解 → 绘图 → TTS 反馈）
- 唤醒词模式 + 拼音模糊匹配（同音字容错）
- TTS 朗读期间可打断，自动取消旧任务
- 图生图修改（基于原图进行编辑）
- 绘图历史缩略图条，点击回看
- SVG/文生图自动判断 + 用户语音切换
- 完整的错误处理和降级策略

## 快速开始

### 环境要求

- Node.js >= 18
- npm >= 9

### 安装

```bash
# 克隆项目
git clone <repository-url>
cd AI-voice-painting

# 安装依赖
npm install

# 配置 API Key
cp server/config.example.json server/config.json
# 编辑 server/config.json，填入你的 API Key

# 启动开发服务器
npm run dev
```

### 配置说明

在 `server/config.json` 中配置以下内容：

```json
{
  "asr": {
    "serverConfig": {
      "apiKey": "your-dashscope-api-key",
      "model": "qwen3-asr-flash-realtime",
      "language": "zh"
    },
    "wakeWord": "小绘",
    "stopWords": "退出,停止,关闭",
    "sensitivity": 60
  },
  "tts": {
    "provider": "server",
    "serverConfig": {
      "apiKey": "your-dashscope-api-key",
      "baseUrl": "https://dashscope.aliyuncs.com",
      "model": "qwen3-tts-flash",
      "voice": "Cherry"
    }
  },
  "llm": {
    "provider": "openai",
    "apiKey": "your-deepseek-api-key",
    "baseUrl": "https://api.deepseek.com",
    "model": "deepseek-v4-flash"
  },
  "imageGen": {
    "provider": "agnes",
    "apiKey": "your-agnes-api-key",
    "baseUrl": "https://apihub.agnes-ai.com/v1",
    "model": "agnes-image-2.0-flash"
  }
}
```

**配置说明：**

| 字段                          | 说明                                                                  |
| ----------------------------- | --------------------------------------------------------------------- |
| `asr.serverConfig.apiKey`   | DashScope API Key（必填）                                             |
| `asr.serverConfig.language` | 识别语言（`zh` 中文、`en` 英文、`ja` 日文、`ko` 韩文）        |
| `asr.wakeWord`              | 唤醒词（为空则为直接识别模式，非空则持续监听等待唤醒词）              |
| `asr.stopWords`             | 停止词，逗号分隔（匹配后退出命令模式，回到等待唤醒词状态）            |
| `asr.sensitivity`           | 唤醒词匹配灵敏度，30-90，值越高匹配越严格（默认 60）                  |
| `tts.provider`              | `"browser"` 使用浏览器 TTS，`"server"` 使用服务端 TTS（Qwen）     |
| `tts.serverConfig.voice`    | TTS 音色（Cherry、Serena、Ethan、Moon 等 12 种，含方言）              |
| `llm.provider`              | LLM Provider（`"openai"` 或 `"anthropic"`）                       |
| `imageGen.provider`         | 文生图 Provider（`"agnes"`、`"openai"`、`"qwen"`、`"zhipu"`） |

> 💡 也可以在应用中点击右上角 ⚙ 按钮打开配置面板进行可视化配置。

> ⚠️ 请勿将包含 API Key 的 server/config.json 提交到仓库

## 使用方法

1. 启动服务后，打开浏览器访问 `http://localhost:3000`
2. 点击麦克风按钮开始（默认唤醒词模式，需说出唤醒词才进入命令模式）
3. 说出唤醒词（默认"小绘"）后，再给出绘图指令，例如：
   - 「小绘，画一只橘猫」
   - 「小绘，画一个日落场景」
4. 说完后自动停止识别（服务端 VAD），等待 AI 生成图片
5. 如需修改，继续说：
   - 「把背景换成草坪」
   - 「把猫改成黑色」
6. 说「退出」可回到等待唤醒词状态
7. 点击右上角 ⚙ 按钮可打开配置面板，自定义唤醒词、灵敏度等

## 项目结构

```
AI-voice-painting/
├── server/              # 后端代码
│   ├── routes/          # API 路由
│   │   ├── chat.js      # /api/chat LLM 交互
│   │   ├── draw.js      # /api/draw SVG/文生图
│   │   ├── tts.js       # /api/tts 文字转语音
│   │   ├── stream.js    # /api/stream SSE 流式
│   │   └── config.js    # /api/config 配置管理
│   ├── services/        # 业务逻辑
│   │   ├── llm.js       # LLM 调用封装
│   │   ├── svg-gen.js   # SVG 代码生成
│   │   ├── image-gen.js # 文生图 API 调用
│   │   ├── asr/
│   │   │   └── qwen-realtime.js  # WebSocket ASR 代理（Qwen Realtime + VAD）
│   │   └── tts/
│   │       ├── index.js          # TTS Provider 调度
│   │       └── qwen.js           # Qwen TTS 调用
│   └── config.json      # 配置文件（不提交）
├── client/              # 前端代码
│   ├── src/
│   │   ├── components/
│   │   │   ├── CanvasView.vue   # SVG/图片渲染
│   │   │   ├── ChatLog.vue      # 对话记录
│   │   │   ├── ConfigModal.vue  # 配置面板（Modal 弹窗）
│   │   │   └── VoicePanel.vue   # 语音录制 + 状态指示
│   │   └── services/
│   │       ├── api.js           # 后端 API 调用
│   │       └── audio.js         # RealtimeASR + TTS + 唤醒词匹配
│   └── package.json
├── md/                  # 设计文档
├── package.json         # 根 package.json
└── README.md
```

## 开发进度

| 模块            | 状态      | 说明                                  |
| --------------- | --------- | ------------------------------------- |
| F1: 基础框架    | ✅ 已完成 | 项目脚手架、配置管理                  |
| F2: 语音输入    | ✅ 已完成 | Qwen Realtime ASR + 服务端 VAD        |
| F3: LLM 对话    | ✅ 已完成 | 意图理解、提示词优化                  |
| F4: SVG 绘图    | ✅ 已完成 | SVG 生成、渲染                        |
| F5: 文生图      | ✅ 已完成 | Agnes 文生图、图生图、多图合成        |
| F6: TTS 反馈    | ✅ 已完成 | 浏览器 TTS / Qwen TTS                 |
| F7: SSE 流式    | ✅ 已完成 | 实时状态推送                          |
| F8: 错误处理    | ✅ 已完成 | 绘图降级、网络错误处理                |
| F9: 实时 ASR    | ✅ 已完成 | WebSocket + 服务端 VAD                |
| F10: 服务端 TTS | ✅ 已完成 | Qwen TTS 支持                         |
| F11: 配置面板   | ✅ 已完成 | ConfigModal 弹窗配置                  |
| F12: 唤醒词     | ✅ 已完成 | 拼音模糊匹配 + 停止词 + 灵敏度        |
| F13: 历史查看   | ✅ 已完成 | 绘图历史缩略图条，点击回看            |
| F14: 命令打断   | ✅ 已完成 | TTS 朗读期间可打断，新指令覆盖旧指令  |
| F15: TTS 音色   | ✅ 已完成 | 12 个音色下拉选择，仅 qwen3-tts-flash |

## 支持的文生图 Provider

| Provider | 模型                  | 说明                     |
| -------- | --------------------- | ------------------------ |
| agnes    | agnes-image-2.0-flash | 推荐，支持文生图、图生图 |
| openai   | dall-e-3              | OpenAI DALL-E 3          |
| qwen     | qwen-image-2.0        | 通义千问                 |
| zhipu    | cogview-3-flash       | 智谱 CogView             |

### ASR

| 模型                     | 说明                                            |
| ------------------------ | ----------------------------------------------- |
| qwen3-asr-flash-realtime | WebSocket 实时语音识别 + 服务端 VAD（唯一支持） |

### 支持的 TTS Provider

| Provider | 模型             | 说明                              |
| -------- | ---------------- | --------------------------------- |
| browser  | Speech Synthesis | 浏览器原生，无需 API Key          |
| qwen     | qwen3-tts-flash  | 通义语音合成，HTTP API，12 种音色 |

## 相关文档

详细设计文档位于 `md/` 目录：

- `md/design.md` — 完整设计文档

## 许可证

MIT
