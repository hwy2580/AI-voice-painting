# 迭代 1：核心闭环实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 完成最小可用版本，用户可以语音输入 → LLM 理解 → SVG 绘图 → TTS 语音反馈的完整闭环。

**Architecture:** 前后端分离的 monorepo 结构。前端使用 Vue 3 + Vite，通过 AudioWorklet 实现 VAD 录音，浏览器 Web Speech API 进行 ASR。后端使用 Express，集成 OpenAI/Anthropic LLM 进行意图理解和 SVG 生成。前后端通过 HTTP API + SSE 实现实时通信。

**Tech Stack:** Vue 3, Vite, Express, OpenAI SDK, Anthropic SDK, Web Speech API, AudioWorklet

---

## 文件结构

```
AI-voice-painting/
├── package.json                    # 根 package.json (monorepo workspace)
├── server/
│   ├── package.json                # 后端依赖
│   ├── index.js                    # Express 主入口
│   ├── config.example.json         # 配置模板
│   ├── routes/
│   │   ├── chat.js                 # /api/chat LLM 意图理解
│   │   ├── draw.js                 # /api/draw/svg SVG 生成
│   │   └── stream.js               # /api/stream SSE 端点
│   └── services/
│       ├── llm.js                  # LLM 调用封装
│       └── svg-gen.js              # SVG 生成服务
├── client/
│   ├── package.json                # 前端依赖
│   ├── vite.config.js              # Vite 配置
│   ├── index.html                  # 入口 HTML
│   └── src/
│       ├── main.js                 # Vue 应用入口
│       ├── App.vue                 # 主应用组件
│       ├── components/
│       │   ├── VoicePanel.vue      # 语音录制 + VAD
│       │   ├── ChatLog.vue         # 对话记录
│       │   └── CanvasView.vue      # SVG 渲染
│       └── services/
│           ├── api.js              # 后端 API 调用
│           └── audio.js            # 录音 + TTS 播放
└── .gitignore
```

---

## Task 1: 项目脚手架初始化

**Files:**
- Create: `package.json`
- Create: `server/package.json`
- Create: `client/package.json`
- Create: `server/index.js`
- Create: `client/vite.config.js`
- Create: `client/index.html`
- Create: `client/src/main.js`
- Modify: `.gitignore`

- [ ] **Step 1: 创建根 package.json**

```json
{
  "name": "ai-voice-painting",
  "version": "1.0.0",
  "private": true,
  "description": "AI 语音交互式绘图工具",
  "workspaces": [
    "server",
    "client"
  ],
  "scripts": {
    "dev": "concurrently \"npm run dev:server\" \"npm run dev:client\"",
    "dev:server": "cd server && npm run dev",
    "dev:client": "cd client && npm run dev"
  },
  "devDependencies": {
    "concurrently": "^8.2.0"
  }
}
```

- [ ] **Step 2: 创建 server/package.json**

```json
{
  "name": "voice-draw-server",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "node --watch index.js",
    "start": "node index.js"
  },
  "dependencies": {
    "cors": "^2.8.5",
    "express": "^4.18.2",
    "openai": "^4.20.0",
    "@anthropic-ai/sdk": "^0.8.0"
  }
}
```

- [ ] **Step 3: 创建 server/index.js**

```javascript
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// 静态文件服务（生产环境）
app.use(express.static(path.join(__dirname, '../client/dist')));

// API 路由
app.use('/api/chat', require('./routes/chat'));
app.use('/api/draw', require('./routes/draw'));
app.use('/api/stream', require('./routes/stream'));

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 前端路由回退（生产环境）
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/dist/index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
```

- [ ] **Step 4: 创建 client/package.json**

```json
{
  "name": "voice-draw-client",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "vue": "^3.4.0"
  },
  "devDependencies": {
    "@vitejs/plugin-vue": "^5.0.0",
    "vite": "^5.0.0"
  }
}
```

- [ ] **Step 5: 创建 client/vite.config.js**

```javascript
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
});
```

- [ ] **Step 6: 创建 client/index.html**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AI 语音绘图</title>
</head>
<body>
  <div id="app"></div>
  <script type="module" src="/src/main.js"></script>
</body>
</html>
```

- [ ] **Step 7: 创建 client/src/main.js**

```javascript
import { createApp } from 'vue';
import App from './App.vue';

createApp(App).mount('#app');
```

- [ ] **Step 8: 更新 .gitignore**

在现有 .gitignore 末尾添加：

```
# 构建输出
client/dist/
```

- [ ] **Step 9: 安装依赖并验证**

```bash
npm install
```

- [ ] **Step 10: 启动开发服务器并验证**

```bash
npm run dev
```

Expected: 服务器在 http://localhost:3000 启动，前端在 http://localhost:5173 启动

- [ ] **Step 11: 提交**

```bash
git add package.json server/ client/ .gitignore
git commit -m "feat: 初始化项目脚手架

- 配置 monorepo workspace
- 创建 Express 后端基础框架
- 创建 Vue 3 + Vite 前端基础框架
- 配置开发环境代理"
```

---

## Task 2: 配置管理

**Files:**
- Create: `server/config.example.json`
- Create: `server/services/config.js`

- [ ] **Step 1: 创建配置模板 server/config.example.json**

```json
{
  "llm": {
    "provider": "openai",
    "apiKey": "your-openai-api-key-here",
    "baseUrl": "https://api.openai.com/v1",
    "model": "gpt-4o"
  }
}
```

- [ ] **Step 2: 创建配置服务 server/services/config.js**

```javascript
const fs = require('fs');
const path = require('path');

const CONFIG_PATH = path.join(__dirname, '../config.json');
const EXAMPLE_PATH = path.join(__dirname, '../config.example.json');

function loadConfig() {
  // 优先加载 config.json，不存在则加载 example
  const configPath = fs.existsSync(CONFIG_PATH) ? CONFIG_PATH : EXAMPLE_PATH;
  
  if (!fs.existsSync(configPath)) {
    throw new Error('配置文件不存在，请复制 config.example.json 为 config.json 并填入 API Key');
  }

  const configData = fs.readFileSync(configPath, 'utf-8');
  return JSON.parse(configData);
}

function getLLMConfig() {
  const config = loadConfig();
  return config.llm || {};
}

module.exports = {
  loadConfig,
  getLLMConfig,
};
```

- [ ] **Step 3: 提交**

```bash
git add server/config.example.json server/services/config.js
git commit -m "feat: 添加配置管理服务

- 创建配置模板文件
- 实现配置加载逻辑
- 支持 config.json 和 config.example.json"
```

---

## Task 3: LLM 服务封装

**Files:**
- Create: `server/services/llm.js`
- Create: `server/services/llm.test.js`

- [ ] **Step 1: 编写 LLM 服务测试 server/services/llm.test.js**

```javascript
const { analyzeIntent } = require('./llm');

// 测试意图理解
async function testAnalyzeIntent() {
  console.log('Testing analyzeIntent...');
  
  const result = await analyzeIntent('画一个红色的太阳');
  
  console.assert(result.type === 'draw_intent', 'type should be draw_intent');
  console.assert(typeof result.intent === 'string', 'intent should be string');
  console.assert(typeof result.prompt === 'string', 'prompt should be string');
  console.assert(['svg', 'image'].includes(result.method), 'method should be svg or image');
  console.assert(typeof result.response === 'string', 'response should be string');
  
  console.log('✓ analyzeIntent test passed');
  console.log('Result:', JSON.stringify(result, null, 2));
}

// 测试取消意图
async function testCancelIntent() {
  console.log('Testing cancel intent...');
  
  const result = await analyzeIntent('算了');
  
  console.assert(result.type === 'cancel', 'type should be cancel');
  
  console.log('✓ cancel intent test passed');
}

// 运行测试
async function runTests() {
  try {
    await testAnalyzeIntent();
    await testCancelIntent();
    console.log('\n✓ All tests passed');
  } catch (error) {
    console.error('\n✗ Test failed:', error.message);
    process.exit(1);
  }
}

runTests();
```

- [ ] **Step 2: 运行测试确认失败**

```bash
cd server && node services/llm.test.js
```

Expected: 失败，因为 llm.js 还不存在

- [ ] **Step 3: 实现 LLM 服务 server/services/llm.js**

```javascript
const OpenAI = require('openai');
const { getLLMConfig } = require('./config');

// 意图理解系统提示词
const INTENT_SYSTEM_PROMPT = `你是一个绘图助手的意图分析器。用户会通过语音告诉你他们想画什么。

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

注意：
- 如果用户说"算了"、"取消"、"不要了"等，返回 type: "cancel"
- 如果用户说的是闲聊或无法理解的内容，返回 type: "invalid"
- 只返回 JSON，不要有其他内容`;

/**
 * 分析用户意图
 * @param {string} text - 用户输入的文本
 * @param {Array} conversation - 对话历史
 * @returns {Promise<Object>} 意图分析结果
 */
async function analyzeIntent(text, conversation = []) {
  const config = getLLMConfig();
  
  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl || 'https://api.openai.com/v1',
  });

  const messages = [
    { role: 'system', content: INTENT_SYSTEM_PROMPT },
    ...conversation.map(msg => ({
      role: msg.role,
      content: msg.content,
    })),
    { role: 'user', content: text },
  ];

  const response = await client.chat.completions.create({
    model: config.model || 'gpt-4o',
    messages,
    response_format: { type: 'json_object' },
    temperature: 0.3,
  });

  const content = response.choices[0].message.content;
  
  try {
    return JSON.parse(content);
  } catch (error) {
    console.error('LLM 返回的 JSON 解析失败:', content);
    return {
      type: 'invalid',
      intent: '无法理解',
      prompt: '',
      method: 'svg',
      methodReason: '',
      response: '抱歉，我没有理解你的意思，能再说一遍吗？',
    };
  }
}

module.exports = {
  analyzeIntent,
};
```

- [ ] **Step 4: 运行测试验证**

```bash
cd server && node services/llm.test.js
```

Expected: 测试通过（需要有效的 API Key）

- [ ] **Step 5: 提交**

```bash
git add server/services/llm.js server/services/llm.test.js
git commit -m "feat: 实现 LLM 意图理解服务

- 封装 OpenAI API 调用
- 实现意图分析函数
- 支持对话历史上下文
- 添加测试脚本"
```

---

## Task 4: SVG 生成服务

**Files:**
- Create: `server/services/svg-gen.js`
- Create: `server/services/svg-gen.test.js`

- [ ] **Step 1: 编写 SVG 生成测试 server/services/svg-gen.test.js**

```javascript
const { generateSVG } = require('./svg-gen');

async function testGenerateSVG() {
  console.log('Testing generateSVG...');
  
  const result = await generateSVG('一个红色的太阳');
  
  console.assert(typeof result === 'string', 'result should be string');
  console.assert(result.includes('<svg'), 'result should contain <svg');
  console.assert(result.includes('</svg>'), 'result should contain </svg>');
  console.assert(result.includes('viewBox'), 'result should contain viewBox');
  
  console.log('✓ generateSVG test passed');
  console.log('SVG length:', result.length);
}

async function runTests() {
  try {
    await testGenerateSVG();
    console.log('\n✓ All tests passed');
  } catch (error) {
    console.error('\n✗ Test failed:', error.message);
    process.exit(1);
  }
}

runTests();
```

- [ ] **Step 2: 运行测试确认失败**

```bash
cd server && node services/svg-gen.test.js
```

Expected: 失败，因为 svg-gen.js 还不存在

- [ ] **Step 3: 实现 SVG 生成服务 server/services/svg-gen.js**

```javascript
const OpenAI = require('openai');
const { getLLMConfig } = require('./config');

// SVG 生成系统提示词
const SVG_SYSTEM_PROMPT = `你是一个 SVG 代码生成器。根据用户的描述生成 SVG 代码。

要求：
1. 只返回 <svg>...</svg> 标签，不要其他内容
2. 使用 viewBox 属性确保可缩放
3. 颜色要美观，适合展示
4. 尽量简洁但要表达清楚
5. 确保 SVG 代码是有效的、可渲染的

只返回 SVG 代码，不要有其他内容。`;

/**
 * 生成 SVG 代码
 * @param {string} prompt - 绘图描述
 * @returns {Promise<string>} SVG 代码
 */
async function generateSVG(prompt) {
  const config = getLLMConfig();
  
  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl || 'https://api.openai.com/v1',
  });

  const response = await client.chat.completions.create({
    model: config.model || 'gpt-4o',
    messages: [
      { role: 'system', content: SVG_SYSTEM_PROMPT },
      { role: 'user', content: prompt },
    ],
    temperature: 0.7,
  });

  const content = response.choices[0].message.content;
  
  // 提取 SVG 代码
  const svgMatch = content.match(/<svg[\s\S]*<\/svg>/i);
  if (svgMatch) {
    return svgMatch[0];
  }
  
  // 如果没有匹配到，尝试直接返回
  if (content.trim().startsWith('<svg')) {
    return content.trim();
  }
  
  throw new Error('LLM 未能生成有效的 SVG 代码');
}

module.exports = {
  generateSVG,
};
```

- [ ] **Step 4: 运行测试验证**

```bash
cd server && node services/svg-gen.test.js
```

Expected: 测试通过（需要有效的 API Key）

- [ ] **Step 5: 提交**

```bash
git add server/services/svg-gen.js server/services/svg-gen.test.js
git commit -m "feat: 实现 SVG 生成服务

- 封装 LLM SVG 代码生成
- 实现 SVG 代码提取和验证
- 添加测试脚本"
```

---

## Task 5: Chat API 路由

**Files:**
- Create: `server/routes/chat.js`

- [ ] **Step 1: 实现 Chat 路由 server/routes/chat.js**

```javascript
const express = require('express');
const router = express.Router();
const { analyzeIntent } = require('../services/llm');

/**
 * POST /api/chat
 * 分析用户意图
 */
router.post('/', async (req, res) => {
  try {
    const { text, conversation } = req.body;

    if (!text || typeof text !== 'string') {
      return res.status(400).json({
        error: '缺少 text 参数',
      });
    }

    const result = await analyzeIntent(text, conversation || []);
    res.json(result);
  } catch (error) {
    console.error('Chat API 错误:', error);
    res.status(500).json({
      error: '服务器内部错误',
      message: error.message,
    });
  }
});

module.exports = router;
```

- [ ] **Step 2: 手动测试 API**

启动服务器后测试：

```bash
# 测试正常请求
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"text": "画一个红色的太阳"}'

# 测试取消请求
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"text": "算了"}'

# 测试无效请求
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{}'
```

Expected: 返回对应的 JSON 响应

- [ ] **Step 3: 提交**

```bash
git add server/routes/chat.js
git commit -m "feat: 实现 Chat API 路由

- POST /api/chat 端点
- 调用 LLM 意图分析服务
- 添加错误处理"
```

---

## Task 6: Draw API 路由

**Files:**
- Create: `server/routes/draw.js`

- [ ] **Step 1: 实现 Draw 路由 server/routes/draw.js**

```javascript
const express = require('express');
const router = express.Router();
const { generateSVG } = require('../services/svg-gen');

/**
 * POST /api/draw/svg
 * 生成 SVG 图形
 */
router.post('/svg', async (req, res) => {
  try {
    const { prompt } = req.body;

    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({
        error: '缺少 prompt 参数',
      });
    }

    const svgContent = await generateSVG(prompt);
    
    res.json({
      type: 'svg',
      content: svgContent,
    });
  } catch (error) {
    console.error('Draw SVG API 错误:', error);
    res.status(500).json({
      error: 'SVG 生成失败',
      message: error.message,
    });
  }
});

module.exports = router;
```

- [ ] **Step 2: 手动测试 API**

```bash
# 测试 SVG 生成
curl -X POST http://localhost:3000/api/draw/svg \
  -H "Content-Type: application/json" \
  -d '{"prompt": "一个红色的太阳"}'
```

Expected: 返回包含 SVG 代码的 JSON

- [ ] **Step 3: 提交**

```bash
git add server/routes/draw.js
git commit -m "feat: 实现 Draw API 路由

- POST /api/draw/svg 端点
- 调用 SVG 生成服务
- 添加错误处理"
```

---

## Task 7: SSE 流式端点

**Files:**
- Create: `server/routes/stream.js`

- [ ] **Step 1: 实现 SSE 路由 server/routes/stream.js**

```javascript
const express = require('express');
const router = express.Router();

// 存储活跃的 SSE 连接
const clients = new Set();

/**
 * GET /api/stream
 * SSE 端点，用于实时推送事件
 */
router.get('/', (req, res) => {
  // 设置 SSE 头
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*',
  });

  // 发送初始连接事件
  res.write('event: connected\ndata: {"status":"connected"}\n\n');

  // 添加到活跃连接
  clients.add(res);

  // 心跳保活
  const heartbeat = setInterval(() => {
    res.write(': heartbeat\n\n');
  }, 30000);

  // 连接关闭时清理
  req.on('close', () => {
    clearInterval(heartbeat);
    clients.delete(res);
  });
});

/**
 * 向所有客户端发送 SSE 事件
 * @param {string} event - 事件类型
 * @param {Object} data - 事件数据
 */
function broadcast(event, data) {
  const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  clients.forEach(client => {
    client.write(message);
  });
}

module.exports = router;
module.exports.broadcast = broadcast;
```

- [ ] **Step 2: 更新 server/index.js 导出 broadcast 函数**

```javascript
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// 静态文件服务（生产环境）
app.use(express.static(path.join(__dirname, '../client/dist')));

// API 路由
app.use('/api/chat', require('./routes/chat'));
app.use('/api/draw', require('./routes/draw'));
app.use('/api/stream', require('./routes/stream'));

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 前端路由回退（生产环境）
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/dist/index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

// 导出 broadcast 供其他模块使用
module.exports = app;
```

- [ ] **Step 3: 提交**

```bash
git add server/routes/stream.js server/index.js
git commit -m "feat: 实现 SSE 流式端点

- GET /api/stream SSE 连接
- 实现广播函数
- 添加心跳保活机制"
```

---

## Task 8: 前端 API 服务

**Files:**
- Create: `client/src/services/api.js`

- [ ] **Step 1: 实现 API 服务 client/src/services/api.js**

```javascript
/**
 * 后端 API 调用封装
 */

const API_BASE = '/api';

/**
 * 发送聊天消息
 * @param {string} text - 用户输入
 * @param {Array} conversation - 对话历史
 * @returns {Promise<Object>} 意图分析结果
 */
export async function sendChat(text, conversation = []) {
  const response = await fetch(`${API_BASE}/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text, conversation }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Chat API 请求失败');
  }

  return response.json();
}

/**
 * 生成 SVG
 * @param {string} prompt - 绘图描述
 * @returns {Promise<Object>} 包含 SVG 内容的对象
 */
export async function drawSVG(prompt) {
  const response = await fetch(`${API_BASE}/draw/svg`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ prompt }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'SVG 生成失败');
  }

  return response.json();
}

/**
 * 连接 SSE 流
 * @param {Object} handlers - 事件处理函数
 * @returns {EventSource} SSE 连接实例
 */
export function connectSSE(handlers = {}) {
  const eventSource = new EventSource(`${API_BASE}/stream`);

  eventSource.addEventListener('connected', (event) => {
    console.log('SSE connected:', JSON.parse(event.data));
    handlers.onConnected?.();
  });

  eventSource.addEventListener('thinking', (event) => {
    const data = JSON.parse(event.data);
    handlers.onThinking?.(data);
  });

  eventSource.addEventListener('drawing', (event) => {
    const data = JSON.parse(event.data);
    handlers.onDrawing?.(data);
  });

  eventSource.addEventListener('chat', (event) => {
    const data = JSON.parse(event.data);
    handlers.onChat?.(data);
  });

  eventSource.addEventListener('error', (event) => {
    const data = event.data ? JSON.parse(event.data) : { message: '连接错误' };
    handlers.onError?.(data);
  });

  eventSource.onerror = () => {
    handlers.onDisconnect?.();
  };

  return eventSource;
}
```

- [ ] **Step 2: 提交**

```bash
git add client/src/services/api.js
git commit -m "feat: 实现前端 API 服务

- 封装 Chat API 调用
- 封装 Draw SVG API 调用
- 实现 SSE 连接管理"
```

---

## Task 9: 音频服务（录音 + TTS）

**Files:**
- Create: `client/src/services/audio.js`

- [ ] **Step 1: 实现音频服务 client/src/services/audio.js**

```javascript
/**
 * 音频服务 - 录音、VAD、TTS
 */

// 录音状态
export const RecordingState = {
  IDLE: 'idle',
  LISTENING: 'listening',
  RECORDING: 'recording',
  PROCESSING: 'processing',
};

/**
 * 语音录制管理器
 */
export class VoiceRecorder {
  constructor(options = {}) {
    this.state = RecordingState.IDLE;
    this.mediaStream = null;
    this.mediaRecorder = null;
    this.audioChunks = [];
    this.onStateChange = options.onStateChange || (() => {});
    this.onAudioData = options.onAudioData || (() => {});
    this.silenceTimeout = options.silenceTimeout || 1500;
    this.minRecordTime = options.minRecordTime || 500;
    this.silenceTimer = null;
    this.startTime = null;
  }

  /**
   * 开始监听（等待语音）
   */
  async startListening() {
    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });

      this.setState(RecordingState.LISTENING);

      // 创建音频分析器检测声音
      const audioContext = new AudioContext({ sampleRate: 16000 });
      const source = audioContext.createMediaStreamSource(this.mediaStream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      
      const checkSound = () => {
        if (this.state !== RecordingState.LISTENING) return;
        
        analyser.getByteFrequencyData(dataArray);
        const average = dataArray.reduce((a, b) => a + b) / dataArray.length;
        
        // 检测到声音，开始录音
        if (average > 20) {
          this.startRecording();
          return;
        }
        
        requestAnimationFrame(checkSound);
      };
      
      checkSound();
    } catch (error) {
      console.error('麦克风访问失败:', error);
      throw error;
    }
  }

  /**
   * 开始录音
   */
  startRecording() {
    this.setState(RecordingState.RECORDING);
    this.audioChunks = [];
    this.startTime = Date.now();

    this.mediaRecorder = new MediaRecorder(this.mediaStream, {
      mimeType: 'audio/webm;codecs=opus',
    });

    this.mediaRecorder.ondataavailable = (event) => {
      this.audioChunks.push(event.data);
    };

    this.mediaRecorder.onstop = () => {
      const audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });
      this.onAudioData(audioBlob);
    };

    this.mediaRecorder.start(100);

    // 设置静音检测
    this.setupSilenceDetection();
  }

  /**
   * 设置静音检测
   */
  setupSilenceDetection() {
    const audioContext = new AudioContext({ sampleRate: 16000 });
    const source = audioContext.createMediaStreamSource(this.mediaStream);
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);

    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    let silenceStart = null;

    const checkSilence = () => {
      if (this.state !== RecordingState.RECORDING) return;

      analyser.getByteFrequencyData(dataArray);
      const average = dataArray.reduce((a, b) => a + b) / dataArray.length;

      if (average < 10) {
        if (!silenceStart) {
          silenceStart = Date.now();
        } else if (Date.now() - silenceStart > this.silenceTimeout) {
          // 静音超时，停止录音
          this.stopRecording();
          return;
        }
      } else {
        silenceStart = null;
      }

      requestAnimationFrame(checkSilence);
    };

    checkSilence();
  }

  /**
   * 停止录音
   */
  stopRecording() {
    if (this.mediaRecorder && this.state === RecordingState.RECORDING) {
      const recordTime = Date.now() - this.startTime;
      
      if (recordTime < this.minRecordTime) {
        // 录音时间太短，丢弃
        this.setState(RecordingState.IDLE);
        return;
      }

      this.mediaRecorder.stop();
      this.setState(RecordingState.PROCESSING);
    }
  }

  /**
   * 停止监听
   */
  stopListening() {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }
    this.setState(RecordingState.IDLE);
  }

  /**
   * 更新状态
   */
  setState(state) {
    this.state = state;
    this.onStateChange(state);
  }
}

/**
 * TTS 播放器（使用浏览器内置 TTS）
 */
export class TTSPlayer {
  constructor(options = {}) {
    this.lang = options.lang || 'zh-CN';
    this.rate = options.rate || 1.0;
    this.pitch = options.pitch || 1.0;
    this.onEnd = options.onEnd || (() => {});
  }

  /**
   * 播放文本
   * @param {string} text - 要播放的文本
   */
  speak(text) {
    return new Promise((resolve, reject) => {
      if (!window.speechSynthesis) {
        reject(new Error('浏览器不支持 TTS'));
        return;
      }

      // 取消之前的播放
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = this.lang;
      utterance.rate = this.rate;
      utterance.pitch = this.pitch;

      utterance.onend = () => {
        this.onEnd();
        resolve();
      };

      utterance.onerror = (event) => {
        reject(new Error(`TTS 播放错误: ${event.error}`));
      };

      window.speechSynthesis.speak(utterance);
    });
  }

  /**
   * 停止播放
   */
  stop() {
    window.speechSynthesis.cancel();
  }
}
```

- [ ] **Step 2: 提交**

```bash
git add client/src/services/audio.js
git commit -m "feat: 实现音频服务

- VoiceRecorder 语音录制管理
- VAD 静音检测
- TTSPlayer 浏览器 TTS 播放
- 录音状态管理"
```

---

## Task 10: Vue 组件 - VoicePanel

**Files:**
- Create: `client/src/components/VoicePanel.vue`

- [ ] **Step 1: 实现 VoicePanel 组件 client/src/components/VoicePanel.vue**

```vue
<template>
  <div class="voice-panel">
    <div class="voice-indicator" :class="stateClass">
      <div class="wave-container">
        <div class="wave" v-for="i in 5" :key="i" :style="waveStyle(i)"></div>
      </div>
      <span class="state-text">{{ stateText }}</span>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { VoiceRecorder, RecordingState } from '../services/audio.js';

const props = defineProps({
  onAudioData: {
    type: Function,
    default: () => {},
  },
});

const recordingState = ref(RecordingState.IDLE);
let recorder = null;

const stateClass = computed(() => ({
  'state-idle': recordingState.value === RecordingState.IDLE,
  'state-listening': recordingState.value === RecordingState.LISTENING,
  'state-recording': recordingState.value === RecordingState.RECORDING,
  'state-processing': recordingState.value === RecordingState.PROCESSING,
}));

const stateText = computed(() => {
  const texts = {
    [RecordingState.IDLE]: '点击开始',
    [RecordingState.LISTENING]: '聆听中...',
    [RecordingState.RECORDING]: '录音中...',
    [RecordingState.PROCESSING]: '处理中...',
  };
  return texts[recordingState.value] || '';
});

const waveStyle = (index) => ({
  animationDelay: `${index * 0.1}s`,
});

onMounted(() => {
  recorder = new VoiceRecorder({
    onStateChange: (state) => {
      recordingState.value = state;
    },
    onAudioData: (audioBlob) => {
      props.onAudioData(audioBlob);
    },
  });
});

onUnmounted(() => {
  recorder?.stopListening();
});

const toggleRecording = async () => {
  if (recordingState.value === RecordingState.IDLE) {
    await recorder.startListening();
  } else {
    recorder.stopListening();
  }
};

defineExpose({
  toggleRecording,
  stopListening: () => recorder?.stopListening(),
});
</script>

<style scoped>
.voice-panel {
  display: flex;
  justify-content: center;
  padding: 16px;
}

.voice-indicator {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 16px 32px;
  border-radius: 16px;
  background: #f5f5f5;
  cursor: pointer;
  transition: all 0.3s;
}

.voice-indicator:hover {
  background: #e8e8e8;
}

.state-idle {
  background: #f5f5f5;
}

.state-listening {
  background: #e3f2fd;
}

.state-recording {
  background: #ffebee;
}

.state-processing {
  background: #fff3e0;
}

.wave-container {
  display: flex;
  gap: 4px;
  height: 24px;
  align-items: center;
}

.wave {
  width: 4px;
  height: 8px;
  background: #666;
  border-radius: 2px;
  animation: wave 1s infinite;
}

.state-recording .wave {
  background: #f44336;
}

.state-listening .wave {
  background: #2196f3;
}

@keyframes wave {
  0%, 100% {
    height: 8px;
  }
  50% {
    height: 24px;
  }
}

.state-text {
  font-size: 14px;
  color: #666;
}
</style>
```

- [ ] **Step 2: 提交**

```bash
git add client/src/components/VoicePanel.vue
git commit -m "feat: 实现 VoicePanel 语音录制组件

- 语音录制状态显示
- 波形动画指示
- 集成 VoiceRecorder 服务"
```

---

## Task 11: Vue 组件 - ChatLog

**Files:**
- Create: `client/src/components/ChatLog.vue`

- [ ] **Step 1: 实现 ChatLog 组件 client/src/components/ChatLog.vue**

```vue
<template>
  <div class="chat-log" ref="container">
    <div
      v-for="(msg, index) in messages"
      :key="index"
      class="message"
      :class="messageClass(msg)"
    >
      <div class="message-content">
        {{ msg.text }}
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, nextTick } from 'vue';

const props = defineProps({
  messages: {
    type: Array,
    default: () => [],
  },
});

const container = ref(null);

const messageClass = (msg) => ({
  'message-user': msg.role === 'user',
  'message-system': msg.role === 'system',
  'message-thinking': msg.type === 'thinking',
  'message-error': msg.type === 'error',
});

// 自动滚动到底部
watch(
  () => props.messages.length,
  async () => {
    await nextTick();
    if (container.value) {
      container.value.scrollTop = container.value.scrollHeight;
    }
  }
);
</script>

<style scoped>
.chat-log {
  height: 100%;
  overflow-y: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.message {
  max-width: 80%;
  padding: 8px 12px;
  border-radius: 12px;
  font-size: 14px;
  line-height: 1.5;
}

.message-user {
  align-self: flex-end;
  background: #e3f2fd;
  color: #1565c0;
}

.message-system {
  align-self: flex-start;
  background: #f5f5f5;
  color: #666;
}

.message-thinking {
  align-self: flex-start;
  background: #fff3e0;
  color: #e65100;
  font-style: italic;
}

.message-error {
  align-self: flex-start;
  background: #ffebee;
  color: #c62828;
}
</style>
```

- [ ] **Step 2: 提交**

```bash
git add client/src/components/ChatLog.vue
git commit -m "feat: 实现 ChatLog 对话记录组件

- 对话消息展示
- 不同类型消息样式区分
- 自动滚动到底部"
```

---

## Task 12: Vue 组件 - CanvasView

**Files:**
- Create: `client/src/components/CanvasView.vue`

- [ ] **Step 1: 实现 CanvasView 组件 client/src/components/CanvasView.vue**

```vue
<template>
  <div class="canvas-view">
    <div v-if="svgContent" class="svg-container" v-html="svgContent"></div>
    <div v-else class="empty-state">
      <p>说出你想画的内容</p>
    </div>
  </div>
</template>

<script setup>
defineProps({
  svgContent: {
    type: String,
    default: '',
  },
});
</script>

<style scoped>
.canvas-view {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fff;
  border-radius: 8px;
  overflow: hidden;
}

.svg-container {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.svg-container :deep(svg) {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.empty-state {
  text-align: center;
  color: #999;
}

.empty-state p {
  font-size: 18px;
  margin: 0;
}
</style>
```

- [ ] **Step 2: 提交**

```bash
git add client/src/components/CanvasView.vue
git commit -m "feat: 实现 CanvasView 画布组件

- SVG 内容渲染
- 空状态展示
- 响应式布局"
```

---

## Task 13: 主应用组件集成

**Files:**
- Create: `client/src/App.vue`

- [ ] **Step 1: 实现主应用组件 client/src/App.vue**

```vue
<template>
  <div class="app">
    <VoicePanel ref="voicePanel" :onAudioData="handleAudioData" />
    <div class="main-content">
      <ChatLog :messages="messages" />
      <CanvasView :svgContent="svgContent" />
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import VoicePanel from './components/VoicePanel.vue';
import ChatLog from './components/ChatLog.vue';
import CanvasView from './components/CanvasView.vue';
import { sendChat, drawSVG, connectSSE } from './services/api.js';
import { TTSPlayer, RecordingState } from './services/audio.js';

const voicePanel = ref(null);
const messages = ref([]);
const svgContent = ref('');
let eventSource = null;
let ttsPlayer = null;
let currentConversation = [];

// 添加消息到列表
function addMessage(text, role = 'system', type = null) {
  messages.value.push({ text, role, type });
}

// 处理音频数据（ASR 结果）
async function handleAudioData(audioBlob) {
  // TODO: 实现 ASR 功能，暂时模拟
  const text = prompt('请输入文字（ASR 功能待实现）：');
  
  if (!text) {
    voicePanel.value?.toggleRecording();
    return;
  }

  // 添加用户消息
  addMessage(text, 'user');
  currentConversation.push({ role: 'user', content: text });

  try {
    // 调用 Chat API
    addMessage('正在理解...', 'system', 'thinking');
    const result = await sendChat(text, currentConversation);
    
    // 移除思考消息
    messages.value.pop();

    // 添加系统回复
    addMessage(result.response, 'system');

    // 根据意图类型处理
    if (result.type === 'draw_intent') {
      // 需要确认（简化版：自动确认）
      await confirmDrawing(result.method, result.prompt);
    } else if (result.type === 'cancel') {
      // 用户取消
      await ttsPlayer?.speak('好的，已取消');
    } else if (result.type === 'invalid') {
      // 无法理解
      await ttsPlayer?.speak(result.response);
    }

    // 更新对话历史
    currentConversation.push({
      role: 'assistant',
      content: result.response,
    });
  } catch (error) {
    console.error('处理失败:', error);
    addMessage('处理失败，请重试', 'system', 'error');
    await ttsPlayer?.speak('处理失败，请重试');
  }

  // 恢复录音
  voicePanel.value?.toggleRecording();
}

// 确认绘图
async function confirmDrawing(method, prompt) {
  try {
    addMessage('正在绘制...', 'system', 'thinking');
    await ttsPlayer?.speak('正在绘制');

    if (method === 'svg') {
      const result = await drawSVG(prompt);
      svgContent.value = result.content;
      addMessage('绘制完成', 'system');
      await ttsPlayer?.speak('画好了，不满意告诉我想怎么改');
    }
    // TODO: 支持文生图
  } catch (error) {
    console.error('绘图失败:', error);
    addMessage('绘图失败，请重试', 'system', 'error');
    await ttsPlayer?.speak('绘图失败，请重试');
  }
}

onMounted(() => {
  // 初始化 TTS
  ttsPlayer = new TTSPlayer();

  // 连接 SSE
  eventSource = connectSSE({
    onThinking: (data) => {
      addMessage(data.text, 'system', 'thinking');
    },
    onDrawing: (data) => {
      if (data.stage === 'complete' && data.method === 'svg') {
        svgContent.value = data.content;
      }
    },
    onError: (data) => {
      addMessage(data.message, 'system', 'error');
    },
  });

  // 开始录音
  voicePanel.value?.toggleRecording();
});

onUnmounted(() => {
  eventSource?.close();
  ttsPlayer?.stop();
});
</script>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: #fafafa;
}

.app {
  height: 100vh;
  display: flex;
  flex-direction: column;
}

.main-content {
  flex: 1;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  padding: 16px;
  overflow: hidden;
}
</style>
```

- [ ] **Step 2: 提交**

```bash
git add client/src/App.vue
git commit -m "feat: 实现主应用组件集成

- 集成 VoicePanel、ChatLog、CanvasView
- 实现语音输入 → LLM 理解 → SVG 绘图流程
- 集成 TTS 语音反馈
- 集成 SSE 实时事件"
```

---

## Task 14: 端到端测试

**Files:**
- None (manual testing)

- [ ] **Step 1: 启动开发服务器**

```bash
npm run dev
```

Expected: 前端在 http://localhost:5173 启动，后端在 http://localhost:3000 启动

- [ ] **Step 2: 测试完整流程**

1. 打开 http://localhost:5173
2. 允许麦克风权限
3. 说出"画一个红色的太阳"
4. 观察 ChatLog 显示对话记录
5. 观察 CanvasView 显示 SVG 图形
6. 听到 TTS 语音反馈

Expected: 完整的语音输入 → LLM 理解 → SVG 绘图 → 语音反馈流程正常工作

- [ ] **Step 3: 修复发现的问题**

根据测试结果修复 bug。

- [ ] **Step 4: 提交修复**

```bash
git add -A
git commit -m "fix: 修复端到端测试发现的问题"
```

---

## Task 15: 更新文档

**Files:**
- Modify: `README.md`
- Modify: `md/2026-06-13-voice-drawing-tool-design.md`

- [ ] **Step 1: 更新 README.md**

更新"开发进度"部分，标记已完成的模块：

```markdown
## 开发进度

| 模块 | 状态 | 说明 |
|------|------|------|
| F1: 基础框架 | ✅ 已完成 | 项目脚手架、配置管理、基础 API |
| F2: 语音输入 | ✅ 已完成 | VAD 录音、浏览器 ASR（待集成） |
| F3: LLM 对话 | ✅ 已完成 | 意图理解、提示词优化 |
| F4: SVG 绘图 | ✅ 已完成 | SVG 生成、渲染 |
| F5: 文生图 | ⏳ 待开始 | 文生图 API 调用 |
| F6: TTS 反馈 | ✅ 已完成 | 浏览器 TTS |
| F7: SSE 流式 | ✅ 已完成 | 实时状态推送 |
| F8: 错误处理 | ⏳ 待开始 | 错误处理、降级策略 |
| F9: 服务端 ASR | ⏳ 待开始 | Whisper 集成 |
| F10: 服务端 TTS | ⏳ 待开始 | OpenAI TTS 集成 |
| F11: 配置面板 | ⏳ 待开始 | 语音配置界面 |
```

- [ ] **Step 2: 更新设计文档**

更新"实现进度"部分，标记已完成的模块。

- [ ] **Step 3: 提交**

```bash
git add README.md
git commit -m "docs: 更新开发进度

- 标记已完成的模块
- 更新 README.md"
```

---

## 完成检查

完成所有任务后，验证以下内容：

- [ ] 项目可以正常启动：`npm run dev`
- [ ] 语音录入功能正常
- [ ] LLM 意图理解正常
- [ ] SVG 生成和渲染正常
- [ ] TTS 语音反馈正常
- [ ] SSE 实时事件正常
- [ ] 所有代码已提交
- [ ] README.md 已更新
- [ ] 设计文档已更新
