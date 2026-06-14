# AI 语音交互式绘图工具 — 设计文档

## 概述

一个纯语音驱动的 Web 绘图应用，用户通过语音指令完成绘图创作，全程无需鼠标或键盘操作。

## 目标用户

普通大众 — 有绘画想法但不擅长手绘的普通人，用语音来"画"出想法。

## 技术栈

| 层 | 技术 |
|---|------|
| 前端 | Vue 3 (Vite) |
| 后端 | Node.js + Express |
| 通信 | HTTP + SSE 流式输出 |
| LLM | OpenAI GPT-4o / Anthropic Claude（可配置） |
| ASR | 浏览器 Web Speech API / 服务端 Whisper（可配置） |
| TTS | 浏览器 Speech Synthesis / 服务端 OpenAI TTS（可配置） |

## 核心设计原则

1. **纯语音交互** — 用户不能、也不需要操作鼠标和键盘
2. **容错性** — 支持语音修正（"改成XXX"）、取消（"算了"）、重试（"重来"）
3. **低延迟** — VAD 静音检测自动结束录音，减少等待
4. **节省 Token** — 两步确认制，LLM 只处理有效指令；VAD 过滤非语音杂音
5. **可配置** — ASR/TTS/LLM 均可切换 provider，确认模式可配置

## 系统架构

```
┌─ 浏览器 (Vue 3) ─────────────────────────────────────┐
│  ┌─ 语音引擎 ───────┐  ┌─ 展示面板 ────────────────┐ │
│  │ AudioWorklet VAD │  │ 💬 对话记录（滚动）       │ │
│  │ → ASR 服务       │  │ 🖼 画布（SVG/图片）       │ │
│  │ ← TTS 播放       │  │ 🔊 语音波形指示          │ │
│  └──────────────────┘  └───────────────────────────┘ │
└─────────────────────┬─────────────────────────────────┘
                      │ HTTP / SSE
┌─ Express 后端 ──────┴─────────────────────────────────┐
│                                                       │
│  POST /api/chat    → LLM 理解意图 + 判断绘图方式       │
│                      返回 { intent, method, prompt }   │
│                                                       │
│  POST /api/confirm → 用户确认，执行绘图                │
│                      触发 /api/draw/svg 或 /api/draw/img│
│                                                       │
│  POST /api/draw/svg  → LLM 生成 SVG 代码              │
│  POST /api/draw/img  → 调用文生图 API（OpenAI 兼容）   │
│  POST /api/asr       → 语音转文字（可配置 ASR 服务）   │
│  POST /api/tts       → 文字转语音（可配置 TTS 服务）   │
│  GET  /api/config    → 返回当前配置                    │
│  SSE  /api/stream    → 流式推送 LLM 输出 + 绘图进度    │
│                                                       │
│  ┌─ 配置管理 ──────────────────────────────────────┐  │
│  │ config.json: ASR / TTS / LLM / 文生图 全部可配  │  │
│  └─────────────────────────────────────────────────┘  │
└───────────────────────────────────────────────────────┘
```

## 交互流程

### 单次绘图流程

```
1. 用户说话 → VAD 检测到人声 → 开始录音 → 停顿 1.5s → 自动结束
     ↓
2. POST /api/asr ← 音频数据 → 返回文字
     ↓
3. POST /api/chat ← 文字 → LLM 处理
   ├── VAD 过滤层：判断是否为有效绘图指令
   │   - 无效（咳嗽、嗯啊、环境音）→ 丢弃，无声返回
   │   - 有效 → 继续
   ├── 意图理解 + 提示词优化
   ├── 判断绘图方式（SVG / 文生图）
   └── 返回 { intent, method, prompt }
     ↓
4. TTS 播放："准备用SVG画一幅暖色调的海边日落，要开始吗？"
     ↓
5. 用户回应:
   - "好"/"开始"/"画吧" → POST /api/confirm
   - "改成文生图" → 回到步骤 3，修改 method
   - "不要"/"算了" → 取消，等待新指令
   - "把XX改成XX" → 回退修改 prompt
     ↓
6. /api/confirm → 执行绘图
   ┌─ SVG: LLM 生成 SVG 代码 → 返回 <svg>...</svg> → 前端渲染
   └─ 文生图: 调用文生图 API → 返回 URL → 前端展示
     ↓
7. TTS 播放："画好了，不满意告诉我想怎么改"
     ↓
8. 回到步骤 1，等待下一句
```

### 确认模式配置

| 模式 | 说明 |
|------|------|
| `always` | 每次绘图都确认（默认，适合新手） |
| `first` | 首次确认，后续自动执行 |
| `never` | 自动执行（适合熟练用户） |

### 连续对话/修改

```
用户: "把天空调暗一点"
  → ASR → LLM 判断为"修改"类型
  → 如果是 SVG: 直接修改代码重新渲染
  → 如果是图片: 用原 prompt + "天空调暗" 重新生成（分阶段实现，后续支持局部编辑）
  → TTS 反馈结果
```

## API 详细设计

### POST /api/chat
```
请求: { text: string, conversation?: Message[] }
响应: {
  type: "draw_intent" | "modify" | "cancel" | "chat" | "invalid",
  intent: string,          // 理解后的意图
  prompt: string,          // 优化后的提示词
  method: "svg" | "image", // 推荐的绘图方式
  methodReason: string,    // 选择该方式的原因
  needsConfirm: boolean,   // 是否需要确认
  response: string         // 给用户的回复文本
}
```

### POST /api/confirm
```
请求: { method: "svg" | "image", prompt: string }
响应 (SVG): { type: "svg", content: "<svg>...</svg>" }
响应 (图片): { type: "image", url: "..." }
```

### POST /api/asr
```
请求: FormData { audio: Blob }
响应: { text: string, confidence: number }
```

### POST /api/tts
```
请求: { text: string, voice?: string }
响应: { audio: Blob } 或流式音频
```

## SSE 流式事件规范

### 1. LLM 意图分析过程
```
event: thinking
data: {"stage": "analyzing", "text": "正在理解你的意思..."}

event: thinking
data: {"stage": "intent", "text": "你想画一个日落场景"}

event: thinking
data: {"stage": "method", "text": "我建议用 SVG 方式绘制"}
```

### 2. SVG 代码生成过程
```
event: drawing
data: {"stage": "start", "method": "svg", "text": "开始绘制..."}

event: drawing
data: {"stage": "progress", "method": "svg", "percent": 30, "text": "正在画天空..."}

event: drawing
data: {"stage": "progress", "method": "svg", "percent": 70, "text": "正在画太阳..."}

event: drawing
data: {"stage": "complete", "method": "svg", "content": "<svg>...</svg>"}
```

### 3. 文生图进度
```
event: drawing
data: {"stage": "start", "method": "image", "text": "正在生成图片..."}

event: drawing
data: {"stage": "progress", "method": "image", "percent": 50, "text": "AI 正在创作中..."}

event: drawing
data: {"stage": "complete", "method": "image", "url": "https://..."}
```

### 4. 对话文本流式输出
```
event: chat
data: {"text": "准备用", "done": false}

event: chat
data: {"text": "SVG 方式", "done": false}

event: chat
data: {"text": "画一幅暖色调的海边日落", "done": false}

event: chat
data: {"text": "，要开始吗？", "done": true}
```

### 错误事件
```
event: error
data: {"stage": "asr", "code": "RECOGNITION_FAILED", "message": "语音识别失败"}
```

## 配置文件 (config.json)

```json
{
  "asr": {
    "provider": "browser",
    "config": {
      "language": "zh-CN"
    },
    "serverConfig": {
      "provider": "openai",
      "apiKey": "",
      "baseUrl": "",
      "model": "whisper-1"
    }
  },
  "tts": {
    "provider": "browser",
    "config": {
      "language": "zh-CN",
      "rate": 1.0,
      "pitch": 1.0
    },
    "serverConfig": {
      "provider": "openai",
      "apiKey": "",
      "baseUrl": "",
      "model": "tts-1",
      "voice": "alloy"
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
    "provider": "openai",
    "apiKey": "",
    "baseUrl": "",
    "model": "dall-e-3"
  },
  "interaction": {
    "confirmMode": "always",
    "autoConfirmAfterFirst": false
  }
}
```

## LLM 提示词设计

### 1. 意图理解提示词
```
你是一个绘图助手的意图分析器。用户会通过语音告诉你他们想画什么。

你的任务：
1. 理解用户想画什么
2. 优化用户的描述为更好的绘图提示词
3. 判断使用 SVG 还是文生图方式

判断规则：
- SVG 适合：简单图形、图标、几何形状、简单插画
- 文生图适合：复杂场景、写实风格、细节丰富的画面

返回 JSON 格式：
{
  "type": "draw_intent" | "modify" | "cancel" | "chat" | "invalid",
  "intent": "用户意图的简短描述",
  "prompt": "优化后的绘图提示词",
  "method": "svg" | "image",
  "methodReason": "选择该方式的原因",
  "response": "给用户的回复文本"
}
```

### 2. SVG 生成提示词
```
你是一个 SVG 代码生成器。根据用户的描述生成 SVG 代码。

要求：
1. 只返回 <svg>...</svg> 标签，不要其他内容
2. 使用 viewBox 属性确保可缩放
3. 颜色要美观，适合展示
4. 尽量简洁但要表达清楚

用户描述：{prompt}
```

### 3. 修改指令处理提示词
```
你是一个绘图助手的修改指令处理器。用户想要修改之前画的内容。

上下文：
- 之前画的内容：{previousPrompt}
- 当前使用的方式：{currentMethod}
- 用户的修改请求：{userInput}

你的任务：
1. 理解用户想修改什么
2. 生成新的提示词（结合原内容和修改要求）
3. 判断是否需要切换绘图方式

返回 JSON 格式：
{
  "type": "modify",
  "prompt": "新的绘图提示词",
  "method": "svg" | "image",
  "response": "给用户的回复文本"
}
```

## 错误处理策略

### 1. ASR 错误处理
```
场景：语音识别失败或置信度低
↓
TTS 提示："没听清，请再说一遍"
↓
自动重新开始录音
↓
连续 3 次失败 → TTS 提示："我好像听不清你说话，要试试其他方式吗？"
```

### 2. LLM 理解失败
```
场景：LLM 无法理解用户意图（返回 invalid 类型）
↓
TTS 提示："我不太理解你的意思，能换个说法吗？"
↓
给出示例："你可以说'画一个日落'或者'帮我画只猫'"
↓
连续 3 次失败 → TTS 提示："要不我们重新开始？说'重新开始'即可"
```

### 3. 绘图失败降级
```
场景：文生图 API 调用失败
↓
自动降级到 SVG 方式
↓
TTS 提示："图片生成遇到了问题，我用 SVG 方式帮你画"
↓
如果 SVG 也失败 → TTS 提示："绘图遇到了问题，请重试"
```

### 4. 连续失败重置
```
场景：任何环节连续失败 3 次
↓
TTS 提示："好像遇到了一些问题，要重新开始吗？"
↓
用户说"重新开始" → 清空对话历史，回到初始状态
用户说"继续" → 保持当前状态，重试最后一次操作
```

### 5. 网络错误
```
场景：API 请求超时或网络中断
↓
TTS 提示："网络不太稳定，请稍后再试"
↓
自动重试 1 次（3 秒后）
↓
仍然失败 → TTS 提示："网络连接有问题，请检查网络"
```

## 前端页面布局

```
┌──────────────────────────────────────────────┐
│              🔊 [波形指示器]                  │ ← 顶部: 语音状态
│          (静默/聆听/录音/处理中)               │
├──────────────────┬───────────────────────────┤
│                  │                           │
│  💬 对话记录     │   🖼 画布                 │
│                  │                           │
│  用户: 画个日落  │   [SVG 渲染               │
│  → 分析中...     │    或图片展示]             │
│  → 准备用SVG...  │                           │
│  → 开始吗？      │                           │
│  → 已确认        │                           │
│  → 正在画...     │                           │
│  → 已完成        │                           │
│                  │                           │
│  纯展示，无按钮  │                           │
│                  │                           │
├──────────────────┴───────────────────────────┤
│               ⚙ 配置面板 (语音呼出)           │
│  "打开设置" → TTS 阅读当前配置 → 语音修改    │
└──────────────────────────────────────────────┘
```

## 非功能需求

| 要求 | 方案 |
|------|------|
| VAD 静音检测 | AudioWorklet，1.5s 静音超时自动结束 |
| 杂音过滤 | 短音频（<0.5s）和低能量音频直接丢弃 |
| 响应延迟 | LLM 推理 + 绘图独立并行，SSE 推送进度 |
| 节省 Token | 两步确认制 + VAD 过滤无效输入 |
| 错误恢复 | 任何步骤支持"重来"、"改成XX"语音回退 |
| 配置可移植 | 单文件 config.json，复制到新机器即可 |

## 项目结构

```
voice-draw/
├── server/
│   ├── index.js          # Express 主入口
│   ├── routes/
│   │   ├── chat.js       # /api/chat LLM 交互
│   │   ├── draw.js       # /api/draw SVG/文生图
│   │   ├── asr.js        # /api/asr 语音转文字
│   │   ├── tts.js        # /api/tts 文字转语音
│   │   └── config.js     # /api/config 配置管理
│   ├── services/
│   │   ├── llm.js        # LLM 调用封装（OpenAI/Anthropic）
│   │   ├── svg-gen.js    # SVG 代码生成
│   │   └── image-gen.js  # 文生图 API 调用
│   └── config.json       # 全局配置
├── client/
│   ├── src/
│   │   ├── App.vue
│   │   ├── components/
│   │   │   ├── VoicePanel.vue    # 语音录制 + VAD
│   │   │   ├── ChatLog.vue       # 对话记录
│   │   │   ├── CanvasView.vue    # SVG/图片渲染
│   │   │   └── ConfigPanel.vue   # 配置面板
│   │   └── services/
│   │       ├── api.js            # 后端 API 调用
│   │       └── audio.js          # 录音 + TTS 播放
│   └── package.json
├── package.json          # 根 package.json (monorepo)
└── README.md
```

## 开发计划（功能驱动迭代）

### 功能模块划分

| 模块 | 包含功能 | 依赖 |
|------|----------|------|
| **F1: 基础框架** | 项目脚手架、配置管理、基础 API | 无 |
| **F2: 语音输入** | VAD 录音、浏览器 ASR、录音状态管理 | F1 |
| **F3: LLM 对话** | 意图理解、提示词优化、对话状态管理 | F1 |
| **F4: SVG 绘图** | SVG 生成、渲染、修改 | F3 |
| **F5: 文生图** | 文生图 API 调用、图片展示、修改 | F3 |
| **F6: TTS 反馈** | 浏览器 TTS、语音播放管理 | F1 |
| **F7: SSE 流式** | 实时状态推送、进度显示 | F1 |
| **F8: 错误处理** | 各模块错误处理、降级策略 | F2-F7 |
| **F9: 服务端 ASR** | Whisper 等服务端 ASR 集成 | F2 |
| **F10: 服务端 TTS** | OpenAI TTS 等服务端 TTS 集成 | F6 |
| **F11: 配置面板** | 语音配置界面、配置持久化 | F1, F6 |

### 迭代顺序

**迭代 1（核心闭环）：** F1 → F2 → F3 → F4 → F6 → F7
- 目标：完成最小可用版本，用户可以语音输入 → 理解 → SVG 绘图 → 语音反馈

**迭代 2（功能扩展）：** F5 → F8
- 目标：支持文生图，完善错误处理

**迭代 3（体验优化）：** F9 → F10 → F11
- 目标：支持服务端 ASR/TTS，语音配置面板

## 更新日志

- 2026-06-13：初始设计文档
- 2026-06-13：设计审视后更新
  - ASR/TTS 支持浏览器原生和服务端两种模式（可配置）
  - LLM 支持 OpenAI + Anthropic
  - 确认模式可配置（always/first/never）
  - 扩展 SSE 流式事件规范（4 种场景）
  - 完善错误处理策略（5 种场景）
  - 调整开发方式为功能驱动迭代
  - 补充 LLM 提示词设计
- 2026-06-13：迭代 3 设计
  - ASR 支持多 Provider（OpenAI Whisper、Qwen）
  - TTS 支持多 Provider（Qwen、OpenAI）
  - 新增配置面板（Web Modal + 语音控制）
  - 新增 /api/asr、/api/tts、/api/config 端点
