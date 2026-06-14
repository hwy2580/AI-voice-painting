# AI 语音交互式绘图工具

一个纯语音驱动的 Web 绘图应用，用户通过语音指令完成绘图创作，全程无需鼠标或键盘操作。

## 功能特性

- 🎤 纯语音交互 — 无需鼠标和键盘
- 🎨 两种绘图方式 — SVG 矢量图 + AI 文生图
- 🖼️ 图生图编辑 — 基于已生成图片进行修改
- 🗣️ 智能对话 — 支持语音修正、取消、重试
- 🔊 语音反馈 — TTS 实时播报状态和结果
- ⚙️ 可配置 — ASR/TTS/LLM/文生图均可切换 provider

## 技术栈

| 层   | 技术                |
| ---- | ------------------- |
| 前端 | Vue 3 (Vite)        |
| 后端 | Node.js + Express   |
| 通信 | HTTP + SSE 流式输出 |

## 使用的 AI 服务

| 服务   | Provider | 模型 | 说明 |
| ------ | -------- | ---- | ---- |
| LLM    | DeepSeek | deepseek-v4-flash | 意图理解、提示词优化 |
| 文生图 | Agnes AI | agnes-image-2.0-flash | 文生图、图生图、多图合成 |
| ASR    | 浏览器 / OpenAI / Qwen | Web Speech API / whisper-1 / qwen3-asr-flash-realtime | 语音识别（可配置） |
| TTS    | 浏览器 / Qwen / OpenAI | Speech Synthesis / cosyvoice-v3-plus / tts-1 | 语音合成（可配置） |

> 💡 ASR/TTS 默认使用浏览器原生 API（免费，无需 API Key）。如需更好的效果，可在配置面板中切换为服务端 Provider。

## 依赖说明

### 核心依赖

| 依赖       | 用途                |
| ---------- | ------------------- |
| Vue 3      | 前端框架            |
| Vite       | 前端构建工具        |
| Express    | 后端 Web 框架       |
| OpenAI SDK | LLM/文生图 API 调用 |

### 原创功能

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
    "provider": "browser",
    "serverConfig": {
      "provider": "openai",
      "apiKey": "your-api-key",
      "baseUrl": "",
      "model": "whisper-1",
      "language": "zh-CN"
    }
  },
  "tts": {
    "provider": "browser",
    "serverConfig": {
      "provider": "qwen",
      "apiKey": "your-api-key",
      "baseUrl": "",
      "model": "cosyvoice-v3-plus",
      "voice": "longxiaochun"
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
| `asr.provider` | `"browser"` 使用浏览器 ASR，`"server"` 使用服务端 ASR |
| `asr.serverConfig.provider` | 服务端 ASR 的 Provider（`"openai"` 或 `"qwen"`） |
| `tts.provider` | `"browser"` 使用浏览器 TTS，`"server"` 使用服务端 TTS |
| `tts.serverConfig.provider` | 服务端 TTS 的 Provider（`"qwen"` 或 `"openai"`） |
| `llm.provider` | LLM Provider（`"openai"` 或 `"anthropic"`） |
| `imageGen.provider` | 文生图 Provider（`"agnes"`、`"openai"`、`"qwen"`、`"zhipu"`） |

> 💡 也可以在应用中点击右上角 ⚙ 按钮打开配置面板进行可视化配置。

> ⚠️ 请勿将包含 API Key 的 server/config.json 提交到仓库

## 使用方法

1. 启动服务后，打开浏览器访问 `http://localhost:5173`
2. 点击麦克风按钮或直接输入文字
3. 说出你想画的内容，例如：
   - 「画一只橘猫」
   - 「画一个日落场景」
4. 等待 AI 生成图片
5. 如需修改，继续说：
   - 「把背景换成草坪」
   - 「把猫改成黑色」
6. 点击右上角 ⚙ 按钮可打开配置面板，切换 ASR/TTS/LLM/文生图 Provider

## 项目结构

```
AI-voice-painting/
├── server/              # 后端代码
│   ├── routes/          # API 路由
│   │   ├── chat.js      # /api/chat LLM 交互
│   │   ├── draw.js      # /api/draw SVG/文生图
│   │   ├── asr.js       # /api/asr 语音转文字
│   │   ├── tts.js       # /api/tts 文字转语音
│   │   ├── stream.js    # /api/stream SSE 流式
│   │   └── config.js    # /api/config 配置管理
│   ├── services/        # 业务逻辑
│   │   ├── llm.js       # LLM 调用封装
│   │   ├── svg-gen.js   # SVG 代码生成
│   │   ├── image-gen.js # 文生图 API 调用
│   │   ├── asr/         # ASR Provider（OpenAI、Qwen）
│   │   └── tts/         # TTS Provider（OpenAI、Qwen）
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
| F2: 语音输入    | ✅ 已完成 | 浏览器 ASR、麦克风权限           |
| F3: LLM 对话    | ✅ 已完成 | 意图理解、提示词优化             |
| F4: SVG 绘图    | ✅ 已完成 | SVG 生成、渲染                   |
| F5: 文生图      | ✅ 已完成 | Agnes 文生图、图生图、多图合成   |
| F6: TTS 反馈    | ✅ 已完成 | 浏览器 TTS                       |
| F7: SSE 流式    | ✅ 已完成 | 实时状态推送                     |
| F8: 错误处理    | ✅ 已完成 | ASR 重试、绘图降级、网络错误处理 |
| F9: 服务端 ASR  | ✅ 已完成 | 多 Provider 支持（OpenAI、Qwen） |
| F10: 服务端 TTS | ✅ 已完成 | 多 Provider 支持（Qwen、OpenAI） |
| F11: 配置面板   | ✅ 已完成 | Web 配置面板 + 语音控制          |

## 支持的文生图 Provider

| Provider | 模型 | 说明 |
| -------- | ---- | ---- |
| agnes | agnes-image-2.0-flash | 推荐，支持文生图、图生图 |
| openai | dall-e-3 | OpenAI DALL-E 3 |
| qwen | qwen-image-2.0 | 通义千问 |
| zhipu | cogview-3-flash | 智谱 CogView |

### 支持的 ASR Provider

| Provider | 模型 | 说明 |
|----------|------|------|
| browser | Web Speech API | 浏览器原生，无需 API Key |
| openai | whisper-1 | OpenAI Whisper，多语言支持 |
| qwen | qwen3-asr-flash-realtime | 通义听悟，多语言实时转录 |
| qwen | fun-asr-realtime | 通义听悟，实时转录，支持热词 |
| qwen | fun-asr | 通义听悟，批量转录，支持说话人分离 |

### 支持的 TTS Provider

| Provider | 模型 | 说明 |
|----------|------|------|
| browser | Speech Synthesis | 浏览器原生，无需 API Key |
| qwen | cosyvoice-v3-plus | 通义语音合成，高品质，丰富音色库 |
| qwen | qwen3-tts-instruct-flash | 通义语音合成，指令控制语速、情感 |
| openai | tts-1 | OpenAI TTS，音质好 |

## 相关文档

详细设计文档位于 `md/` 目录：

- `md/2026-06-13-voice-drawing-tool-design.md` — 完整设计文档

## 许可证

MIT
