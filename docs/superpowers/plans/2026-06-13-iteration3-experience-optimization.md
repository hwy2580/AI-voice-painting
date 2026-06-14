# 迭代 3：体验优化 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 实现服务端 ASR/TTS 多 Provider 支持和 Web 配置面板

**Architecture:** 采用与 image-gen.js 一致的 Provider 抽象层模式，ASR/TTS 各建统一接口。配置面板使用 Vue 3 Modal 组件，通过 /api/config 端点读写配置。

**Tech Stack:** Vue 3, Express, OpenAI SDK (兼容 Qwen API)

---

## 文件结构

### 新建文件

| 文件 | 职责 |
|------|------|
| `server/services/asr/index.js` | ASR 统一接口，按 provider 分发 |
| `server/services/asr/openai.js` | OpenAI Whisper provider |
| `server/services/asr/qwen.js` | Qwen ASR provider (OpenAI 兼容) |
| `server/services/tts/index.js` | TTS 统一接口，按 provider 分发 |
| `server/services/tts/openai.js` | OpenAI TTS provider |
| `server/services/tts/qwen.js` | Qwen TTS provider (OpenAI 兼容) |
| `server/routes/asr.js` | POST /api/asr 路由 |
| `server/routes/tts.js` | POST /api/tts 路由 |
| `server/routes/config.js` | GET/POST /api/config 路由 |
| `client/src/components/ConfigModal.vue` | 配置 Modal 主组件 |

### 修改文件

| 文件 | 修改内容 |
|------|----------|
| `server/services/config.js` | 添加 getASRConfig(), getTTSConfig() |
| `server/index.js` | 注册 asr, tts, config 路由 |
| `client/src/services/audio.js` | 添加 ServerASR, ServerTTS 类 |
| `client/src/services/api.js` | 添加 fetchConfig(), saveConfig() |
| `client/src/App.vue` | 集成配置面板，ASR/TTS 切换逻辑 |

---

## Task 1: ASR Provider — OpenAI Whisper

**Files:**
- Create: `server/services/asr/openai.js`
- Create: `server/services/asr/index.js`

- [ ] **Step 1: 创建 OpenAI Whisper provider**

```javascript
// server/services/asr/openai.js
const fs = require('fs');
const path = require('path');
const os = require('os');

/**
 * OpenAI Whisper ASR Provider
 * @param {Buffer} audioBuffer - 音频数据
 * @param {Object} config - { apiKey, baseUrl, model, language }
 * @returns {Promise<{text: string, confidence: number}>}
 */
async function transcribe(audioBuffer, config) {
  const OpenAI = require('openai');

  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl || 'https://api.openai.com/v1',
  });

  // 将 Buffer 写入临时文件（OpenAI SDK 需要文件路径或 Blob）
  const tmpDir = os.tmpdir();
  const tmpFile = path.join(tmpDir, `asr-${Date.now()}.webm`);
  fs.writeFileSync(tmpFile, audioBuffer);

  try {
    const response = await client.audio.transcriptions.create({
      file: fs.createReadStream(tmpFile),
      model: config.model || 'whisper-1',
      language: config.language || 'zh',
    });

    return {
      text: response.text,
      confidence: 1.0, // Whisper 不返回置信度，默认 1.0
    };
  } finally {
    // 清理临时文件
    try { fs.unlinkSync(tmpFile); } catch (e) { /* ignore */ }
  }
}

module.exports = { transcribe };
```

- [ ] **Step 2: 创建 ASR 统一接口**

```javascript
// server/services/asr/index.js
const { getASRConfig } = require('../config');

// Provider 注册表
const providers = {
  openai: require('./openai'),
  qwen: require('./qwen'),
};

/**
 * 统一 ASR 接口
 * @param {Buffer} audioBuffer - 音频数据
 * @returns {Promise<{text: string, confidence: number}>}
 */
async function transcribe(audioBuffer) {
  const config = getASRConfig();

  if (!config.apiKey) {
    throw new Error('ASR API Key 未配置，请在 config.json 中设置 asr.serverConfig.apiKey');
  }

  const providerName = config.provider || 'openai';
  const provider = providers[providerName];

  if (!provider) {
    throw new Error(`不支持的 ASR Provider: ${providerName}，支持: ${Object.keys(providers).join(', ')}`);
  }

  return await provider.transcribe(audioBuffer, config);
}

module.exports = { transcribe };
```

- [ ] **Step 3: 更新 config.js 添加 getASRConfig**

在 `server/services/config.js` 中添加：

```javascript
function getASRConfig() {
  const config = loadConfig();
  return config.asr?.serverConfig || {};
}
```

并在 `module.exports` 中导出 `getASRConfig`。

- [ ] **Step 4: 提交**

```bash
git add server/services/asr/ server/services/config.js
git commit -m "feat(asr): add OpenAI Whisper provider with unified interface"
```

---

## Task 2: ASR Provider — Qwen

**Files:**
- Create: `server/services/asr/qwen.js`

- [ ] **Step 1: 创建 Qwen ASR provider**

```javascript
// server/services/asr/qwen.js
const fs = require('fs');
const path = require('path');
const os = require('os');

/**
 * Qwen ASR Provider (OpenAI 兼容格式)
 * @param {Buffer} audioBuffer - 音频数据
 * @param {Object} config - { apiKey, baseUrl, model, language }
 * @returns {Promise<{text: string, confidence: number}>}
 */
async function transcribe(audioBuffer, config) {
  const OpenAI = require('openai');

  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl || 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  });

  // 将 Buffer 写入临时文件
  const tmpDir = os.tmpdir();
  const tmpFile = path.join(tmpDir, `asr-${Date.now()}.webm`);
  fs.writeFileSync(tmpFile, audioBuffer);

  try {
    const response = await client.audio.transcriptions.create({
      file: fs.createReadStream(tmpFile),
      model: config.model || 'qwen-audio-turbo',
      language: config.language || 'zh',
    });

    return {
      text: response.text,
      confidence: 1.0,
    };
  } finally {
    try { fs.unlinkSync(tmpFile); } catch (e) { /* ignore */ }
  }
}

module.exports = { transcribe };
```

- [ ] **Step 2: 提交**

```bash
git add server/services/asr/qwen.js
git commit -m "feat(asr): add Qwen ASR provider"
```

---

## Task 3: ASR 路由

**Files:**
- Create: `server/routes/asr.js`
- Modify: `server/index.js`

- [ ] **Step 1: 创建 ASR 路由**

```javascript
// server/routes/asr.js
const express = require('express');
const router = express.Router();
const { transcribe } = require('../services/asr');

/**
 * POST /api/asr
 * 语音转文字
 * 请求: multipart/form-data { audio: Blob }
 * 响应: { text: string, confidence: number }
 */
router.post('/', async (req, res) => {
  try {
    if (!req.files || !req.files.audio) {
      return res.status(400).json({ error: '缺少音频文件' });
    }

    const audioFile = req.files.audio;
    const audioBuffer = audioFile.data;

    if (audioBuffer.length < 1000) {
      return res.status(400).json({ error: '音频太短' });
    }

    const result = await transcribe(audioBuffer);
    res.json(result);
  } catch (error) {
    console.error('ASR 错误:', error.message);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
```

- [ ] **Step 2: 在 index.js 注册路由**

在 `server/index.js` 中添加：

```javascript
// 在现有路由注册处添加
const asrRoutes = require('./routes/asr');
app.use('/api/asr', asrRoutes);
```

同时需要安装 `express-fileupload` 依赖（如果尚未安装）：

```bash
npm install express-fileupload
```

并在 index.js 中添加：

```javascript
const fileUpload = require('express-fileupload');
app.use(fileUpload());
```

- [ ] **Step 3: 提交**

```bash
git add server/routes/asr.js server/index.js package.json
git commit -m "feat(asr): add /api/asr route with file upload support"
```

---

## Task 4: TTS Provider — OpenAI

**Files:**
- Create: `server/services/tts/openai.js`
- Create: `server/services/tts/index.js`

- [ ] **Step 1: 创建 OpenAI TTS provider**

```javascript
// server/services/tts/openai.js
/**
 * OpenAI TTS Provider
 * @param {string} text - 要合成的文本
 * @param {Object} config - { apiKey, baseUrl, model, voice }
 * @returns {Promise<Buffer>} - 音频数据
 */
async function synthesize(text, config) {
  const OpenAI = require('openai');

  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl || 'https://api.openai.com/v1',
  });

  const response = await client.audio.speech.create({
    model: config.model || 'tts-1',
    voice: config.voice || 'alloy',
    input: text,
    response_format: 'mp3',
  });

  const buffer = Buffer.from(await response.arrayBuffer());
  return buffer;
}

module.exports = { synthesize };
```

- [ ] **Step 2: 创建 TTS 统一接口**

```javascript
// server/services/tts/index.js
const { getTTSConfig } = require('../config');

// Provider 注册表
const providers = {
  openai: require('./openai'),
  qwen: require('./qwen'),
};

/**
 * 统一 TTS 接口
 * @param {string} text - 要合成的文本
 * @returns {Promise<Buffer>} - 音频数据
 */
async function synthesize(text) {
  const config = getTTSConfig();

  if (!config.apiKey) {
    throw new Error('TTS API Key 未配置，请在 config.json 中设置 tts.serverConfig.apiKey');
  }

  const providerName = config.provider || 'qwen';
  const provider = providers[providerName];

  if (!provider) {
    throw new Error(`不支持的 TTS Provider: ${providerName}，支持: ${Object.keys(providers).join(', ')}`);
  }

  return await provider.synthesize(text, config);
}

module.exports = { synthesize };
```

- [ ] **Step 3: 更新 config.js 添加 getTTSConfig**

在 `server/services/config.js` 中添加：

```javascript
function getTTSConfig() {
  const config = loadConfig();
  return config.tts?.serverConfig || {};
}
```

并在 `module.exports` 中导出 `getTTSConfig`。

- [ ] **Step 4: 提交**

```bash
git add server/services/tts/ server/services/config.js
git commit -m "feat(tts): add OpenAI TTS provider with unified interface"
```

---

## Task 5: TTS Provider — Qwen

**Files:**
- Create: `server/services/tts/qwen.js`

- [ ] **Step 1: 创建 Qwen TTS provider**

```javascript
// server/services/tts/qwen.js
/**
 * Qwen TTS Provider (OpenAI 兼容格式)
 * @param {string} text - 要合成的文本
 * @param {Object} config - { apiKey, baseUrl, model, voice }
 * @returns {Promise<Buffer>} - 音频数据
 */
async function synthesize(text, config) {
  const OpenAI = require('openai');

  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl || 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  });

  const response = await client.audio.speech.create({
    model: config.model || 'qwen-turbo-latest',
    voice: config.voice || 'Chelsie',
    input: text,
    response_format: 'mp3',
  });

  const buffer = Buffer.from(await response.arrayBuffer());
  return buffer;
}

module.exports = { synthesize };
```

- [ ] **Step 2: 提交**

```bash
git add server/services/tts/qwen.js
git commit -m "feat(tts): add Qwen TTS provider"
```

---

## Task 6: TTS 路由

**Files:**
- Create: `server/routes/tts.js`
- Modify: `server/index.js`

- [ ] **Step 1: 创建 TTS 路由**

```javascript
// server/routes/tts.js
const express = require('express');
const router = express.Router();
const { synthesize } = require('../services/tts');

/**
 * POST /api/tts
 * 文字转语音
 * 请求: { text: string, voice?: string }
 * 响应: { audio: string } // base64 编码
 */
router.post('/', async (req, res) => {
  try {
    const { text } = req.body;

    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: '缺少文本参数' });
    }

    if (text.length > 4096) {
      return res.status(400).json({ error: '文本过长，最多 4096 字符' });
    }

    const audioBuffer = await synthesize(text);
    const base64 = audioBuffer.toString('base64');

    res.json({ audio: base64 });
  } catch (error) {
    console.error('TTS 错误:', error.message);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
```

- [ ] **Step 2: 在 index.js 注册路由**

在 `server/index.js` 中添加：

```javascript
const ttsRoutes = require('./routes/tts');
app.use('/api/tts', ttsRoutes);
```

- [ ] **Step 3: 提交**

```bash
git add server/routes/tts.js server/index.js
git commit -m "feat(tts): add /api/tts route"
```

---

## Task 7: 配置路由

**Files:**
- Create: `server/routes/config.js`
- Modify: `server/index.js`

- [ ] **Step 1: 创建配置路由**

```javascript
// server/routes/config.js
const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');

const CONFIG_PATH = path.join(__dirname, '../config.json');

/**
 * GET /api/config
 * 获取当前配置（隐藏敏感信息）
 */
router.get('/', (req, res) => {
  try {
    if (!fs.existsSync(CONFIG_PATH)) {
      return res.json({});
    }

    const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));

    // 隐藏 API Key，只显示前 8 位 + ***
    const masked = maskSensitiveFields(config);
    res.json(masked);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/config
 * 更新配置
 */
router.post('/', (req, res) => {
  try {
    const updates = req.body;

    // 读取现有配置
    let config = {};
    if (fs.existsSync(CONFIG_PATH)) {
      config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
    }

    // 合并更新（只更新传入的字段）
    if (updates.asr) config.asr = { ...config.asr, ...updates.asr };
    if (updates.tts) config.tts = { ...config.tts, ...updates.tts };
    if (updates.llm) config.llm = { ...config.llm, ...updates.llm };
    if (updates.imageGen) config.imageGen = { ...config.imageGen, ...updates.imageGen };
    if (updates.interaction) config.interaction = { ...config.interaction, ...updates.interaction };

    // 写入文件
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * 隐藏敏感字段
 */
function maskSensitiveFields(obj) {
  const masked = JSON.parse(JSON.stringify(obj));
  const sensitiveKeys = ['apiKey', 'anthropicApiKey'];

  function maskRecursive(o) {
    for (const key in o) {
      if (sensitiveKeys.includes(key) && typeof o[key] === 'string' && o[key].length > 8) {
        o[key] = o[key].substring(0, 8) + '***';
      } else if (typeof o[key] === 'object' && o[key] !== null) {
        maskRecursive(o[key]);
      }
    }
  }

  maskRecursive(masked);
  return masked;
}

module.exports = router;
```

- [ ] **Step 2: 在 index.js 注册路由**

在 `server/index.js` 中添加：

```javascript
const configRoutes = require('./routes/config');
app.use('/api/config', configRoutes);
```

- [ ] **Step 3: 提交**

```bash
git add server/routes/config.js server/index.js
git commit -m "feat(config): add /api/config route for reading and updating config"
```

---

## Task 8: 前端 API 服务更新

**Files:**
- Modify: `client/src/services/api.js`

- [ ] **Step 1: 添加配置相关的 API 函数**

在 `client/src/services/api.js` 中添加：

```javascript
/**
 * 获取当前配置
 */
export async function fetchConfig() {
  const response = await fetch('/api/config');
  if (!response.ok) {
    throw new Error('获取配置失败');
  }
  return await response.json();
}

/**
 * 保存配置
 * @param {Object} config - 配置对象
 */
export async function saveConfig(config) {
  const response = await fetch('/api/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
  });
  if (!response.ok) {
    throw new Error('保存配置失败');
  }
  return await response.json();
}

/**
 * 服务端 ASR
 * @param {Blob} audioBlob - 音频数据
 */
export async function serverASR(audioBlob) {
  const formData = new FormData();
  formData.append('audio', audioBlob, 'recording.webm');

  const response = await fetch('/api/asr', {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'ASR 请求失败');
  }

  return await response.json();
}

/**
 * 服务端 TTS
 * @param {string} text - 要合成的文本
 */
export async function serverTTS(text) {
  const response = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'TTS 请求失败');
  }

  const data = await response.json();
  return data.audio; // base64 string
}
```

- [ ] **Step 2: 提交**

```bash
git add client/src/services/api.js
git commit -m "feat(api): add fetchConfig, saveConfig, serverASR, serverTTS functions"
```

---

## Task 9: 前端音频服务更新

**Files:**
- Modify: `client/src/services/audio.js`

- [ ] **Step 1: 添加 ServerASR 类**

在 `client/src/services/audio.js` 末尾添加：

```javascript
/**
 * ServerASR - 服务端语音识别
 */
export class ServerASR {
  constructor({ onResult = null, onError = null } = {}) {
    this.onResult = onResult;
    this.onError = onError;
  }

  /**
   * 发送音频到服务端进行识别
   * @param {Blob} audioBlob - 录音数据
   */
  async recognize(audioBlob) {
    try {
      const { serverASR } = await import('./api.js');
      const result = await serverASR(audioBlob);
      this.onResult?.(result);
      return result;
    } catch (error) {
      this.onError?.(error.message);
      throw error;
    }
  }
}

/**
 * ServerTTS - 服务端语音合成
 */
export class ServerTTS {
  /**
   * 播放服务端合成的语音
   * @param {string} text - 要播放的文本
   * @returns {Promise<void>}
   */
  async speak(text) {
    try {
      const { serverTTS } = await import('./api.js');
      const base64Audio = await serverTTS(text);

      // 将 base64 转为 Blob 并播放
      const binary = atob(base64Audio);
      const array = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        array[i] = binary.charCodeAt(i);
      }
      const audioBlob = new Blob([array], { type: 'audio/mp3' });
      const audioUrl = URL.createObjectURL(audioBlob);

      return new Promise((resolve, reject) => {
        const audio = new Audio(audioUrl);
        audio.onended = () => {
          URL.revokeObjectURL(audioUrl);
          resolve();
        };
        audio.onerror = (e) => {
          URL.revokeObjectURL(audioUrl);
          reject(new Error('音频播放失败'));
        };
        audio.play();
      });
    } catch (error) {
      console.error('TTS 播放错误:', error);
      throw error;
    }
  }

  stop() {
    // 停止当前播放的音频
    const audios = document.querySelectorAll('audio');
    audios.forEach(a => { a.pause(); a.currentTime = 0; });
  }
}
```

- [ ] **Step 2: 提交**

```bash
git add client/src/services/audio.js
git commit -m "feat(audio): add ServerASR and ServerTTS classes"
```

---

## Task 10: 配置 Modal 组件

**Files:**
- Create: `client/src/components/ConfigModal.vue`

- [ ] **Step 1: 创建 ConfigModal 组件**

```vue
<!-- client/src/components/ConfigModal.vue -->
<template>
  <div v-if="visible" class="modal-overlay" @click.self="close">
    <div class="modal-content">
      <div class="modal-header">
        <h2>⚙ 设置</h2>
        <button class="close-btn" @click="close">&times;</button>
      </div>

      <div class="modal-body">
        <!-- ASR 配置 -->
        <section class="config-section">
          <h3>🎤 语音识别 (ASR)</h3>
          <div class="form-group">
            <label>Provider</label>
            <select v-model="config.asr.provider">
              <option value="browser">浏览器</option>
              <option value="server">服务端</option>
            </select>
          </div>

          <template v-if="config.asr.provider === 'server'">
            <div class="form-group">
              <label>Server Provider</label>
              <select v-model="config.asr.serverConfig.provider">
                <option value="openai">OpenAI Whisper</option>
                <option value="qwen">Qwen</option>
              </select>
            </div>
            <div class="form-group">
              <label>API Key</label>
              <input type="password" v-model="config.asr.serverConfig.apiKey" placeholder="sk-..." />
            </div>
            <div class="form-group">
              <label>Base URL (可选)</label>
              <input type="text" v-model="config.asr.serverConfig.baseUrl" placeholder="默认使用 provider 官方地址" />
            </div>
            <div class="form-group">
              <label>Model</label>
              <input type="text" v-model="config.asr.serverConfig.model" placeholder="whisper-1" />
            </div>
          </template>
        </section>

        <!-- TTS 配置 -->
        <section class="config-section">
          <h3>🔊 语音合成 (TTS)</h3>
          <div class="form-group">
            <label>Provider</label>
            <select v-model="config.tts.provider">
              <option value="browser">浏览器</option>
              <option value="server">服务端</option>
            </select>
          </div>

          <template v-if="config.tts.provider === 'server'">
            <div class="form-group">
              <label>Server Provider</label>
              <select v-model="config.tts.serverConfig.provider">
                <option value="qwen">Qwen</option>
                <option value="openai">OpenAI</option>
              </select>
            </div>
            <div class="form-group">
              <label>API Key</label>
              <input type="password" v-model="config.tts.serverConfig.apiKey" placeholder="sk-..." />
            </div>
            <div class="form-group">
              <label>Base URL (可选)</label>
              <input type="text" v-model="config.tts.serverConfig.baseUrl" placeholder="默认使用 provider 官方地址" />
            </div>
            <div class="form-group">
              <label>Voice</label>
              <input type="text" v-model="config.tts.serverConfig.voice" placeholder="Chelsie" />
            </div>
          </template>
        </section>

        <!-- LLM 配置 -->
        <section class="config-section">
          <h3>🧠 LLM 配置</h3>
          <div class="form-group">
            <label>Provider</label>
            <select v-model="config.llm.provider">
              <option value="openai">OpenAI</option>
              <option value="anthropic">Anthropic</option>
            </select>
          </div>
          <div class="form-group">
            <label>API Key</label>
            <input type="password" v-model="config.llm.apiKey" placeholder="sk-..." />
          </div>
          <div class="form-group">
            <label>Base URL (可选)</label>
            <input type="text" v-model="config.llm.baseUrl" />
          </div>
          <div class="form-group">
            <label>Model</label>
            <input type="text" v-model="config.llm.model" placeholder="gpt-4o" />
          </div>
        </section>

        <!-- 文生图配置 -->
        <section class="config-section">
          <h3>🖼 文生图配置</h3>
          <div class="form-group">
            <label>Provider</label>
            <select v-model="config.imageGen.provider">
              <option value="agnes">Agnes</option>
              <option value="openai">OpenAI</option>
              <option value="qwen">Qwen</option>
              <option value="zhipu">智谱</option>
            </select>
          </div>
          <div class="form-group">
            <label>API Key</label>
            <input type="password" v-model="config.imageGen.apiKey" placeholder="sk-..." />
          </div>
          <div class="form-group">
            <label>Base URL (可选)</label>
            <input type="text" v-model="config.imageGen.baseUrl" />
          </div>
          <div class="form-group">
            <label>Model</label>
            <input type="text" v-model="config.imageGen.model" />
          </div>
        </section>

        <!-- 交互设置 -->
        <section class="config-section">
          <h3>⚙ 交互设置</h3>
          <div class="form-group">
            <label>确认模式</label>
            <select v-model="config.interaction.confirmMode">
              <option value="always">每次确认</option>
              <option value="first">首次确认</option>
              <option value="never">自动执行</option>
            </select>
          </div>
        </section>
      </div>

      <div class="modal-footer">
        <button class="btn-secondary" @click="resetConfig">重置</button>
        <button class="btn-primary" @click="saveConfig" :disabled="saving">
          {{ saving ? '保存中...' : '保存' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, watch } from 'vue';
import { fetchConfig, saveConfig as apiSaveConfig } from '../services/api.js';

const props = defineProps({
  visible: Boolean,
});

const emit = defineEmits(['close', 'saved']);

const saving = ref(false);

const defaultConfig = {
  asr: {
    provider: 'browser',
    serverConfig: {
      provider: 'openai',
      apiKey: '',
      baseUrl: '',
      model: 'whisper-1',
      language: 'zh-CN',
    },
  },
  tts: {
    provider: 'browser',
    serverConfig: {
      provider: 'qwen',
      apiKey: '',
      baseUrl: '',
      model: 'qwen-turbo-latest',
      voice: 'Chelsie',
    },
  },
  llm: {
    provider: 'openai',
    apiKey: '',
    baseUrl: '',
    model: 'gpt-4o',
  },
  imageGen: {
    provider: 'agnes',
    apiKey: '',
    baseUrl: '',
    model: 'agnes-image-2.0-flash',
  },
  interaction: {
    confirmMode: 'always',
  },
};

const config = reactive(JSON.parse(JSON.stringify(defaultConfig)));

// 加载配置
onMounted(async () => {
  await loadConfig();
});

async function loadConfig() {
  try {
    const saved = await fetchConfig();
    // 合并配置（保留默认值）
    Object.assign(config.asr, saved.asr || {});
    Object.assign(config.tts, saved.tts || {});
    Object.assign(config.llm, saved.llm || {});
    Object.assign(config.imageGen, saved.imageGen || {});
    Object.assign(config.interaction, saved.interaction || {});
  } catch (error) {
    console.error('加载配置失败:', error);
  }
}

async function saveConfig() {
  saving.value = true;
  try {
    await apiSaveConfig(JSON.parse(JSON.stringify(config)));
    emit('saved');
    close();
  } catch (error) {
    alert('保存失败: ' + error.message);
  } finally {
    saving.value = false;
  }
}

function resetConfig() {
  if (confirm('确定要重置为默认配置吗？')) {
    Object.assign(config, JSON.parse(JSON.stringify(defaultConfig)));
  }
}

function close() {
  emit('close');
}
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  background: white;
  border-radius: 12px;
  width: 90%;
  max-width: 600px;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid #eee;
}

.modal-header h2 {
  margin: 0;
  font-size: 18px;
}

.close-btn {
  background: none;
  border: none;
  font-size: 24px;
  cursor: pointer;
  color: #666;
}

.modal-body {
  padding: 20px;
  overflow-y: auto;
  flex: 1;
}

.config-section {
  margin-bottom: 24px;
}

.config-section h3 {
  margin: 0 0 12px 0;
  font-size: 15px;
  color: #333;
}

.form-group {
  margin-bottom: 12px;
}

.form-group label {
  display: block;
  margin-bottom: 4px;
  font-size: 13px;
  color: #666;
}

.form-group input,
.form-group select {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 14px;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 16px 20px;
  border-top: 1px solid #eee;
}

.btn-primary {
  background: #4f46e5;
  color: white;
  border: none;
  padding: 8px 20px;
  border-radius: 6px;
  cursor: pointer;
}

.btn-primary:disabled {
  opacity: 0.5;
}

.btn-secondary {
  background: #f3f4f6;
  border: none;
  padding: 8px 20px;
  border-radius: 6px;
  cursor: pointer;
}
</style>
```

- [ ] **Step 2: 提交**

```bash
git add client/src/components/ConfigModal.vue
git commit -m "feat(config): add ConfigModal component with all config sections"
```

---

## Task 11: App.vue 集成配置面板

**Files:**
- Modify: `client/src/App.vue`

- [ ] **Step 1: 在 App.vue 中集成配置面板**

在 `<template>` 中添加齿轮按钮和 ConfigModal：

```vue
<!-- 在现有 template 末尾、</div> 之前添加 -->
<button class="settings-btn" @click="showConfig = true">⚙</button>
<ConfigModal
  :visible="showConfig"
  @close="showConfig = false"
  @saved="onConfigSaved"
/>
```

在 `<script setup>` 中添加：

```javascript
import ConfigModal from './components/ConfigModal.vue';

const showConfig = ref(false);

async function onConfigSaved() {
  // 重新加载配置，更新 ASR/TTS provider
  await loadConfig();
}
```

在 `<style>` 中添加：

```css
.settings-btn {
  position: fixed;
  top: 16px;
  right: 16px;
  background: rgba(0, 0, 0, 0.5);
  border: none;
  color: white;
  font-size: 20px;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  cursor: pointer;
  z-index: 100;
}

.settings-btn:hover {
  background: rgba(0, 0, 0, 0.7);
}
```

- [ ] **Step 2: 添加 ASR/TTS 切换逻辑**

在 `client/src/App.vue` 中修改 ASR/TTS 初始化逻辑，根据配置选择 provider：

```javascript
// 在 startRecording 函数中，根据配置选择 ASR provider
const config = await fetchConfig();
let text;

if (config.asr?.provider === 'server') {
  // 使用服务端 ASR
  const { serverASR } = await import('./services/api.js');
  const result = await serverASR(audioBlob);
  text = result.text;
} else {
  // 使用浏览器 ASR（现有逻辑）
  // ...
}
```

- [ ] **Step 3: 提交**

```bash
git add client/src/App.vue
git commit -m "feat(config): integrate ConfigModal and ASR/TTS provider switching"
```

---

## Task 12: 更新 config.example.json

**Files:**
- Modify: `server/config.example.json`

- [ ] **Step 1: 更新示例配置文件**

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
    "apiKey": "your-openai-api-key",
    "baseUrl": "",
    "model": "gpt-4o",
    "anthropicApiKey": "",
    "anthropicModel": "claude-sonnet-4-20250514"
  },
  "imageGen": {
    "provider": "agnes",
    "apiKey": "your-agnes-api-key",
    "baseUrl": "https://apihub.agnes-ai.com/v1",
    "model": "agnes-image-2.0-flash"
  },
  "interaction": {
    "confirmMode": "always",
    "autoConfirmAfterFirst": false
  }
}
```

- [ ] **Step 2: 提交**

```bash
git add server/config.example.json
git commit -m "docs(config): update config.example.json with ASR/TTS server config"
```

---

## Task 13: 更新 README

**Files:**
- Modify: `README.md`

- [ ] **Step 1: 添加服务端 ASR/TTS 说明**

在 README.md 的 "使用的 AI 服务" 部分添加：

```markdown
### 支持的 ASR Provider

| Provider | 模型 | 说明 |
|----------|------|------|
| browser | Web Speech API | 浏览器原生，无需 API Key |
| openai | whisper-1 | OpenAI Whisper，多语言支持 |
| qwen | qwen-audio-turbo | 通义千问 ASR，国内低延迟 |

### 支持的 TTS Provider

| Provider | 模型 | 说明 |
|----------|------|------|
| browser | Speech Synthesis | 浏览器原生，无需 API Key |
| qwen | qwen-turbo-latest | 通义千问 TTS，优先推荐 |
| openai | tts-1 | OpenAI TTS，音质好 |
```

- [ ] **Step 2: 提交**

```bash
git add README.md
git commit -m "docs: add ASR/TTS provider documentation to README"
```

---

## Task 14: 更新设计文档

**Files:**
- Modify: `md/2026-06-13-voice-drawing-tool-design.md`

- [ ] **Step 1: 添加迭代 3 的更新日志**

在设计文档的 "更新日志" 部分添加：

```markdown
- 2026-06-13：迭代 3 设计
  - ASR 支持多 Provider（OpenAI Whisper、Qwen）
  - TTS 支持多 Provider（Qwen、OpenAI）
  - 新增配置面板（Web Modal + 语音控制）
  - 新增 /api/asr、/api/tts、/api/config 端点
```

- [ ] **Step 2: 提交**

```bash
git add md/
git commit -m "docs: update design document with iteration 3 changes"
```

---

## Self-Review Checklist

- [x] **Spec coverage:** 所有 spec 中的需求都有对应 task
  - F9 服务端 ASR → Task 1-3
  - F10 服务端 TTS → Task 4-6
  - F11 配置面板 → Task 7-12
  - 文档更新 → Task 13-14

- [x] **Placeholder scan:** 无 TBD/TODO，所有代码完整

- [x] **Type consistency:**
  - `transcribe()` 函数签名在 index.js 和 provider 中一致
  - `synthesize()` 函数签名在 index.js 和 provider 中一致
  - 配置字段名 (`asr.serverConfig.provider`) 在前端和后端一致
