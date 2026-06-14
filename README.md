# AI 语音交互式绘图工具

一个纯语音驱动的 Web 绘图应用，用户通过语音指令完成绘图创作，全程无需鼠标或键盘操作。

## 功能特性

- 🎤 纯语音交互 — 无需鼠标和键盘
- 🎨 两种绘图方式 — SVG 矢量图 + AI 文生图
- 🖼️ 图生图编辑 — 基于已生成图片进行修改
- 🗣️ 智能对话 — 支持语音修正、取消、重试
- 🔊 语音反馈 — TTS 实时播报状态和结果
- 🎯 服务端 VAD — 自动检测语音结束，无需手动停止
- ⚙️ 可配置 — TTS/LLM/文生图均可切换 provider

## 技术栈

| 层   | 技术                          |
| ---- | ----------------------------- |
| 前端 | Vue 3 (Vite)                  |
| 后端 | Node.js + Express             |
| 通信 | HTTP + SSE + WebSocket        |
| ASR  | Qwen Realtime ASR（WebSocket）|
| TTS  | Qwen TTS / 浏览器 Speech API  |

## 使用的 AI 服务

| 服务   | Provider | 模型 | 说明 |
| ------ | -------- | ---- | ---- |
| LLM    | DeepSeek | deepseek-v4-flash | 意图理解、提示词优化 |
| 文生图 | Agnes AI | agnes-image-2.0-flash | 文生图、图生图、多图合成 |
| ASR    | Qwen | qwen3-asr-flash-realtime | WebSocket 实时语音识别 + 服务端 VAD |
| TTS    | 浏览器 / Qwen | Speech Synthesis / qwen3-tts-flash | 语音合成（可配置） |

> 💡 ASR 使用 Qwen Realtime ASR（WebSocket + 服务端 VAD），需要 DashScope API Key。TTS 默认使用浏览器原生 API，可切换为服务端 Qwen TTS。

## 依赖说明

### 核心依赖

| 依赖       | 用途                    |
| ---------- | ----------------------- |
| Vue 3      | 前端框架                |
| Vite       | 前端构建工具            |
| Express    | 后端 Web 框架           |
| ws         | WebSocket 服务端        |
| OpenAI SDK | LLM/文生图 API 调用     |

### 原创功能

- WebSocket 实时语音识别 + 服务端 VAD 自动停止
- 语音交互控制流程（ASR → LLM 理解 → 绘图 → TTS 反馈）
- 图生图修改（基于原图进行编辑）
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
    }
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

| 字段 | 说明 |
|------|------|
| `asr.serverConfig.apiKey` | DashScope API Key（必填） |
| `asr.serverConfig.language` | 识别语言（`zh` 中文、`en` 英文、`ja` 日文、`ko` 韩文） |
| `tts.provider` | `"browser"` 使用浏览器 TTS，`"server"` 使用服务端 TTS（Qwen） |
| `tts.serverConfig.model` | TTS 模型（`qwen3-tts-flash`、`qwen3-tts-instruct-flash`） |
| `llm.provider` | LLM Provider（`"openai"` 或 `"anthropic"`） |
| `imageGen.provider` | 文生图 Provider（`"agnes"`、`"openai"`、`"qwen"`、`"zhipu"`） |

> 💡 也可以在应用中点击右上角 ⚙ 按钮打开配置面板进行可视化配置。

> ⚠️ 请勿将包含 API Key 的 server/config.json 提交到仓库

## 使用方法

1. 启动服务后，打开浏览器访问 `http://localhost:3000`
2. 点击麦克风按钮开始说话（或直接输入文字）
3. 说完后自动停止识别（服务端 VAD），例如：
   - 「画一只橘猫」
   - 「画一个日落场景」
4. 等待 AI 生成图片
5. 如需修改，继续说：
   - 「把背景换成草坪」
   - 「把猫改成黑色」
6. 点击右上角 ⚙ 按钮可打开配置面板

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
│   │   ├── asr/         # ASR（WebSocket 代理）
│   │   └── tts/         # TTS Provider（Qwen）
│   └── config.json      # 配置文件（不提交）
├── client/              # 前端代码
│   ├── src/
│   │   ├── components/  # Vue 组件（含 ConfigModal）
│   │   └── services/    # 前端服务（api.js、audio.js）
│   └── package.json
├── md/                  # 设计文档（不提交）
├── package.json         # 根 package.json
└── README.md
```

## 开发进度

| 模块            | 状态      | 说明                             |
| --------------- | --------- | -------------------------------- |
| F1: 基础框架    | ✅ 已完成 | 项目脚手架、配置管理             |
| F2: 语音输入    | ✅ 已完成 | Qwen Realtime ASR + 服务端 VAD   |
| F3: LLM 对话    | ✅ 已完成 | 意图理解、提示词优化             |
| F4: SVG 绘图    | ✅ 已完成 | SVG 生成、渲染                   |
| F5: 文生图      | ✅ 已完成 | Agnes 文生图、图生图、多图合成   |
| F6: TTS 反馈    | ✅ 已完成 | 浏览器 TTS / Qwen TTS            |
| F7: SSE 流式    | ✅ 已完成 | 实时状态推送                     |
| F8: 错误处理    | ✅ 已完成 | 绘图降级、网络错误处理           |
| F9: 实时 ASR    | ✅ 已完成 | WebSocket + 服务端 VAD 自动停止  |
| F10: 服务端 TTS | ✅ 已完成 | Qwen TTS 支持                    |
| F11: 配置面板   | ✅ 已完成 | Web 配置面板                     |

## 支持的文生图 Provider

| Provider | 模型 | 说明 |
| -------- | ---- | ---- |
| agnes | agnes-image-2.0-flash | 推荐，支持文生图、图生图 |
| openai | dall-e-3 | OpenAI DALL-E 3 |
| qwen | qwen-image-2.0 | 通义千问 |
| zhipu | cogview-3-flash | 智谱 CogView |

### ASR

| 模型 | 说明 |
|------|------|
| qwen3-asr-flash-realtime | WebSocket 实时语音识别 + 服务端 VAD（唯一支持） |

### 支持的 TTS Provider

| Provider | 模型 | 说明 |
|----------|------|------|
| browser | Speech Synthesis | 浏览器原生，无需 API Key |
| qwen | qwen3-tts-flash | 通义语音合成，HTTP API |
| qwen | qwen3-tts-instruct-flash | 通义语音合成，指令控制语速、情感 |

## 相关文档

详细设计文档位于 `md/` 目录：

- `md/2026-06-13-voice-drawing-tool-design.md` — 完整设计文档

## 许可证

MIT
