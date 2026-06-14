# 迭代 3 设计文档：体验优化

## 概述

迭代 3 聚焦于将 ASR/TTS 从浏览器原生 API 扩展为多 Provider 服务端方案，并提供 Web 配置面板，让用户可以方便地切换和配置所有 AI 服务。

## 目标

- F9：服务端 ASR — 支持多 Provider（OpenAI Whisper、Qwen 等）
- F10：服务端 TTS — 支持多 Provider（Qwen、OpenAI 等），优先 Qwen
- F11：配置面板 — Web Modal + 语音控制

## 架构决策

### 统一 Provider 抽象层

采用与现有 `image-gen.js` 一致的架构，为 ASR 和 TTS 各建立统一接口：

```
server/services/
├── asr/
│   ├── index.js      # 统一接口：transcribe(audio) → { text, confidence }
│   ├── whisper.js    # OpenAI Whisper provider
│   └── qwen.js       # Qwen ASR provider
├── tts/
│   ├── index.js      # 统一接口：synthesize(text) → Buffer
│   ├── openai.js     # OpenAI TTS provider
│   └── qwen.js       # Qwen TTS provider
└── image-gen.js      # 已有
```

**理由**：Provider 可插拔，config 切换即生效，与现有架构一致。

---

## F9：服务端 ASR

### 接口定义

```javascript
// server/services/asr/index.js
/**
 * 统一 ASR 接口
 * @param {Buffer} audioBuffer - 音频数据
 * @param {Object} options - 配置选项
 * @returns {Promise<{text: string, confidence: number}>}
 */
async function transcribe(audioBuffer, options = {})
```

### Provider 列表

| Provider | 模型 | API 格式 | 说明 |
|----------|------|----------|------|
| `openai` | whisper-1 | OpenAI `/v1/audio/transcriptions` | 主流方案，多语言 |
| `qwen` | qwen-audio-turbo | OpenAI 兼容格式 | 国内服务，低延迟 |

> **注**：Qwen ASR API 兼容 OpenAI 格式，使用 OpenAI SDK + 自定义 baseUrl 即可调用。

### 配置格式

```json
{
  "asr": {
    "provider": "browser",
    "serverConfig": {
      "provider": "openai",
      "apiKey": "",
      "baseUrl": "",
      "model": "whisper-1",
      "language": "zh-CN"
    }
  }
}
```

- `provider`: `"browser"` 使用 Web Speech API，`"server"` 使用服务端 ASR
- `serverConfig`: 服务端 ASR 的配置，仅当 `provider === "server"` 时生效

### API 端点

```
POST /api/asr
Content-Type: multipart/form-data

请求: { audio: Blob/File }
响应: { text: string, confidence: number }
```

### 前端切换逻辑

```javascript
// client/src/services/audio.js
if (config.asr.provider === 'browser') {
  // 使用 Web Speech API（现有逻辑）
} else {
  // 录音完成后，POST /api/asr 上传音频
}
```

---

## F10：服务端 TTS

### 接口定义

```javascript
// server/services/tts/index.js
/**
 * 统一 TTS 接口
 * @param {string} text - 要合成的文本
 * @param {Object} options - 配置选项
 * @returns {Promise<Buffer>} - 音频数据
 */
async function synthesize(text, options = {})
```

### Provider 列表

| Provider | 模型 | API 格式 | 说明 |
|----------|------|----------|------|
| `qwen` | qwen-turbo-latest | OpenAI 兼容格式 | 国内服务，优先推荐 |
| `openai` | tts-1 | OpenAI `/v1/audio/speech` | 主流方案 |

> **注**：Qwen TTS API 兼容 OpenAI 格式，使用 OpenAI SDK + 自定义 baseUrl 即可调用。

### 配置格式

```json
{
  "tts": {
    "provider": "browser",
    "serverConfig": {
      "provider": "qwen",
      "apiKey": "",
      "baseUrl": "",
      "model": "qwen-turbo-latest",
      "voice": "Chelsie"
    }
  }
}
```

### API 端点

```
POST /api/tts
Content-Type: application/json

请求: { text: string, voice?: string }
响应: { audio: string }  // base64 编码的音频数据
```

### 前端切换逻辑

```javascript
// client/src/services/audio.js
if (config.tts.provider === 'browser') {
  // 使用 Speech Synthesis API（现有逻辑）
} else {
  // POST /api/tts 获取音频，播放 base64 音频
}
```

---

## F11：配置面板

### UI 形式

Modal 弹窗，点击页面右上角齿轮图标打开。

### 布局设计

```
┌─────────────────────────────────────────┐
│  ⚙ 设置                           [X]  │
├─────────────────────────────────────────┤
│                                         │
│  🎤 语音识别 (ASR)                      │
│  ┌─────────────────────────────────┐    │
│  │ Provider: [浏览器 ▾]            │    │
│  │ (选择"服务端"后显示以下配置)     │    │
│  │ Server Provider: [OpenAI ▾]     │    │
│  │ API Key: [••••••••]             │    │
│  │ Base URL: [________]            │    │
│  │ Model: [whisper-1]              │    │
│  └─────────────────────────────────┘    │
│                                         │
│  🔊 语音合成 (TTS)                      │
│  ┌─────────────────────────────────┐    │
│  │ Provider: [浏览器 ▾]            │    │
│  │ (选择"服务端"后显示以下配置)     │    │
│  │ Server Provider: [Qwen ▾]       │    │
│  │ API Key: [••••••••]             │    │
│  │ Voice: [Chelsie]                │    │
│  └─────────────────────────────────┘    │
│                                         │
│  🧠 LLM 配置                            │
│  ┌─────────────────────────────────┐    │
│  │ Provider: [OpenAI ▾]            │    │
│  │ API Key: [••••••••]             │    │
│  │ Model: [gpt-4o]                 │    │
│  └─────────────────────────────────┘    │
│                                         │
│  🖼 文生图配置                           │
│  ┌─────────────────────────────────┐    │
│  │ Provider: [Agnes ▾]             │    │
│  │ API Key: [••••••••]             │    │
│  │ Model: [agnes-image-2.0-flash]  │    │
│  └─────────────────────────────────┘    │
│                                         │
│  ⚙ 交互设置                            │
│  ┌─────────────────────────────────┐    │
│  │ 确认模式: [每次确认 ▾]          │    │
│  └─────────────────────────────────┘    │
│                                         │
│         [保存]  [重置]                  │
└─────────────────────────────────────────┘
```

### 触发方式

| 方式 | 说明 |
|------|------|
| 点击齿轮图标 | 打开 Modal |
| 语音"打开设置" | 打开 Modal |
| 语音"ASR 改成服务端" | 切换 ASR provider |
| 语音"TTS 用 Qwen" | 切换 TTS provider |
| 语音"保存设置" | 保存并关闭 |

### 数据流

```
前端 Modal ──POST /api/config──→ 保存到 config.json
         ←──GET /api/config───  读取当前配置
```

### API 端点

```
GET /api/config
响应: { asr, tts, llm, imageGen, interaction }

POST /api/config
请求: { asr?, tts?, llm?, imageGen?, interaction? }
响应: { success: true }
```

### 组件结构

```
client/src/components/
├── ConfigModal.vue       # 配置 Modal 主组件
├── config/
│   ├── AsrConfig.vue     # ASR 配置区块
│   ├── TtsConfig.vue     # TTS 配置区块
│   ├── LlmConfig.vue     # LLM 配置区块
│   ├── ImageGenConfig.vue # 文生图配置区块
│   └── InteractionConfig.vue # 交互配置区块
```

---

## 配置文件完整格式

```json
{
  "asr": {
    "provider": "browser",
    "serverConfig": {
      "provider": "openai",
      "apiKey": "",
      "baseUrl": "",
      "model": "whisper-1",
      "language": "zh-CN"
    }
  },
  "tts": {
    "provider": "browser",
    "serverConfig": {
      "provider": "qwen",
      "apiKey": "",
      "baseUrl": "",
      "model": "qwen-turbo-latest",
      "voice": "Chelsie"
    }
  },
  "llm": {
    "provider": "openai",
    "apiKey": "",
    "baseUrl": "",
    "model": "gpt-4o",
    "anthropicApiKey": "",
    "anthropicModel": "claude-sonnet-4-20250514"
  },
  "imageGen": {
    "provider": "agnes",
    "apiKey": "",
    "baseUrl": "",
    "model": "agnes-image-2.0-flash"
  },
  "interaction": {
    "confirmMode": "always",
    "autoConfirmAfterFirst": false
  }
}
```

---

## 实现顺序

1. **F9 服务端 ASR** — `server/services/asr/` + `/api/asr` 路由 + 前端切换
2. **F10 服务端 TTS** — `server/services/tts/` + `/api/tts` 路由 + 前端切换
3. **F11 配置面板** — ConfigModal 组件 + `/api/config` 路由 + 语音控制

---

## 更新日志

- 2026-06-13：迭代 3 设计文档初稿
