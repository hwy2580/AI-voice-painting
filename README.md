# AI 语音交互式绘图工具

一个纯语音驱动的 Web 绘图应用，用户通过语音指令完成绘图创作，全程无需鼠标或键盘操作。

## 功能特性

- 🎤 纯语音交互 — 无需鼠标和键盘
- 🎨 两种绘图方式 — SVG 矢量图 + AI 文生图
- 🗣️ 智能对话 — 支持语音修正、取消、重试
- 🔊 语音反馈 — TTS 实时播报状态和结果
- ⚙️ 可配置 — ASR/TTS/LLM 均可切换 provider

## 技术栈

| 层   | 技术                |
| ---- | ------------------- |
| 前端 | Vue 3 (Vite)        |
| 后端 | Node.js + Express   |
| 通信 | HTTP + SSE 流式输出 |

## 依赖说明

### 核心依赖

| 依赖          | 用途                        | 是否原创 |
| ------------- | --------------------------- | -------- |
| Vue 3         | 前端框架                    | 否       |
| Vite          | 前端构建工具                | 否       |
| Express       | 后端 Web 框架               | 否       |
| OpenAI SDK    | LLM/ASR/TTS/文生图 API 调用 | 否       |
| Anthropic SDK | LLM API 调用（可选）        | 否       |

### 原创功能

- 语音交互控制流程（VAD 录音 → ASR → LLM 理解 → 绘图 → TTS 反馈）
- 两步确认机制（可配置）
- SVG/文生图自动判断 + 用户语音切换
- 完整的错误处理和降级策略
- 纯语音配置面板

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

- **ASR**: 语音识别服务（browser/server）
- **TTS**: 文字转语音服务（browser/server）
- **LLM**: 大语言模型（OpenAI/Anthropic）
- **文生图**: 图片生成服务（OpenAI DALL-E）

> ⚠️ 请勿将包含 API Key 的 server/config.json 提交到仓库

## 项目结构

```
AI-voice-painting/
├── server/              # 后端代码
│   ├── routes/          # API 路由
│   ├── services/        # 业务逻辑
│   └── config.json      # 配置文件（不提交）
├── client/              # 前端代码
│   ├── src/
│   │   ├── components/  # Vue 组件
│   │   └── services/    # 前端服务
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
| F5: 文生图      | ✅ 已完成 | DALL-E 3 API 调用、图片渲染      |
| F6: TTS 反馈    | ✅ 已完成 | 浏览器 TTS                       |
| F7: SSE 流式    | ✅ 已完成 | 实时状态推送                     |
| F8: 错误处理    | ✅ 已完成 | ASR 重试、绘图降级、网络错误处理 |
| F9: 服务端 ASR  | ⏳ 待开始 | Whisper 集成                     |
| F10: 服务端 TTS | ⏳ 待开始 | OpenAI TTS 集成                  |
| F11: 配置面板   | ⏳ 待开始 | 语音配置界面                     |

## 相关文档

详细设计文档位于 `md/` 目录：

- `md/2026-06-13-voice-drawing-tool-design.md` — 完整设计文档

## 许可证

MIT
