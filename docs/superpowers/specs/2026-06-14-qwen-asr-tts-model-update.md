# Qwen ASR/TTS 模型更新设计

## 概述

更新 Qwen ASR/TTS provider，支持所有可用模型，让用户可在配置面板中选择。

## 模型列表

### ASR（语音识别）

| 模型 | 说明 | 默认 |
|------|------|------|
| `qwen3-asr-flash-realtime` | 多语言实时转录 | ✅ |
| `fun-asr-realtime` | 实时转录，支持热词 | |
| `fun-asr` | 批量转录，支持说话人分离 | |

### TTS（语音合成）

| 模型 | 说明 | 默认 |
|------|------|------|
| `cosyvoice-v3-plus` | 高品质，丰富音色库 | ✅ |
| `qwen3-tts-instruct-flash` | 指令控制语速、情感和风格 | |

## API 配置

- Base URL: `https://dashscope.aliyuncs.com/compatible-mode/v1`
- API 格式: OpenAI 兼容
- 认证方式: Bearer Token (DashScope API Key)

## 实现变更

### 1. 更新 Qwen ASR provider (`server/services/asr/qwen.js`)

- 默认模型改为 `qwen3-asr-flash-realtime`
- 移除旧的 `paraformer-v2` 引用

### 2. 更新 Qwen TTS provider (`server/services/tts/qwen.js`)

- 默认模型改为 `cosyvoice-v3-plus`
- 默认声音保持 `longxiaochun`
- 移除旧的 `cosyvoice-v1` 引用

### 3. 更新 ConfigModal (`client/src/components/ConfigModal.vue`)

- ASR Model 字段改为下拉选择（当 provider 为 qwen 时）
- TTS Model 字段改为下拉选择（当 provider 为 qwen 时）
- 选项根据 provider 动态切换

### 4. 更新配置文件

- `server/config.example.json` — 更新默认模型名
- `README.md` — 更新模型列表

## 更新日志

- 2026-06-14：Qwen ASR/TTS 模型更新设计
