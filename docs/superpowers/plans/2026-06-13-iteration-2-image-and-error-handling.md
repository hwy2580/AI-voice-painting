# 迭代 2：文生图 + 错误处理实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 支持文生图 API 调用，完善各模块错误处理和降级策略。

**Architecture:** 在现有 SVG 生成基础上，新增文生图 API 调用（DALL-E 3），前端支持图片展示。同时为各模块添加错误处理、重试和降级机制。

**Tech Stack:** OpenAI DALL-E 3 API, Vue 3, Express

---

## Task 1: 文生图服务封装

**Files:**
- Create: `server/services/image-gen.js`

- [ ] **Step 1: 实现文生图服务 server/services/image-gen.js**

```javascript
const OpenAI = require('openai');
const { getImageGenConfig } = require('./config');

/**
 * 生成图片
 * @param {string} prompt - 绘图描述
 * @returns {Promise<string>} 图片 URL
 */
async function generateImage(prompt) {
  const config = getImageGenConfig();

  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl || 'https://api.openai.com/v1',
  });

  const response = await client.images.generate({
    model: config.model || 'dall-e-3',
    prompt: prompt,
    n: 1,
    size: '1024x1024',
    quality: 'standard',
  });

  return response.data[0].url;
}

module.exports = {
  generateImage,
};
```

- [ ] **Step 2: 提交**

```bash
git add server/services/image-gen.js
git commit -m "feat: 实现文生图服务

- 封装 DALL-E 3 API 调用
- 返回生成图片的 URL"
```

---

## Task 2: 更新配置服务支持文生图

**Files:**
- Modify: `server/services/config.js`
- Modify: `server/config.example.json`

- [ ] **Step 1: 更新配置服务 server/services/config.js**

添加 `getImageGenConfig()` 函数。

- [ ] **Step 2: 更新配置模板 server/config.example.json**

添加 `imageGen` 配置项：

```json
{
  "llm": {
    "provider": "openai",
    "apiKey": "your-openai-api-key-here",
    "baseUrl": "https://api.openai.com/v1",
    "model": "gpt-4o"
  },
  "imageGen": {
    "provider": "openai",
    "apiKey": "",
    "baseUrl": "",
    "model": "dall-e-3"
  }
}
```

- [ ] **Step 3: 提交**

```bash
git add server/services/config.js server/config.example.json
git commit -m "feat: 配置服务支持文生图

- 添加 getImageGenConfig 函数
- 更新配置模板"
```

---

## Task 3: 添加文生图 API 路由

**Files:**
- Modify: `server/routes/draw.js`

- [ ] **Step 1: 添加 /api/draw/img 路由**

在现有 draw.js 中新增图片生成路由。

- [ ] **Step 2: 提交**

```bash
git add server/routes/draw.js
git commit -m "feat: 添加文生图 API 路由

- POST /api/draw/img 端点
- 调用 DALL-E 3 生成图片"
```

---

## Task 4: 前端支持文生图

**Files:**
- Modify: `client/src/services/api.js`
- Modify: `client/src/components/CanvasView.vue`
- Modify: `client/src/App.vue`

- [ ] **Step 1: 添加 drawImage API 调用**

在 api.js 中添加 `drawImage(prompt)` 函数。

- [ ] **Step 2: 更新 CanvasView 支持图片显示**

支持 SVG 和图片两种渲染方式。

- [ ] **Step 3: 更新 App.vue 集成文生图**

当 LLM 推荐 image 方式时，调用文生图 API。

- [ ] **Step 4: 提交**

```bash
git add client/src/services/api.js client/src/components/CanvasView.vue client/src/App.vue
git commit -m "feat: 前端支持文生图

- 添加 drawImage API 调用
- CanvasView 支持图片渲染
- App 集成文生图流程"
```

---

## Task 5: 错误处理 - ASR 重试

**Files:**
- Modify: `client/src/App.vue`

- [ ] **Step 1: 添加 ASR 错误重试逻辑**

- ASR 失败时自动重试（最多 3 次）
- 连续失败 3 次后提示用户

- [ ] **Step 2: 提交**

```bash
git add client/src/App.vue
git commit -m "feat: ASR 错误重试

- ASR 失败自动重试
- 连续失败提示用户"
```

---

## Task 6: 错误处理 - 绘图降级

**Files:**
- Modify: `client/src/App.vue`

- [ ] **Step 1: 添加绘图失败降级逻辑**

- 文生图失败时自动降级到 SVG
- SVG 失败时提示用户重试

- [ ] **Step 2: 提交**

```bash
git add client/src/App.vue
git commit -m "feat: 绘图失败降级策略

- 文生图失败自动降级 SVG
- 绘图失败提示重试"
```

---

## Task 7: 更新文档

**Files:**
- Modify: `README.md`

- [ ] **Step 1: 更新开发进度**

标记 F5 文生图和 F8 错误处理为已完成。

- [ ] **Step 2: 提交**

```bash
git add README.md
git commit -m "docs: 更新迭代 2 开发进度"
```

---

## 完成检查

- [ ] 文生图 API 调用正常
- [ ] 图片渲染正常
- [ ] ASR 错误重试正常
- [ ] 绘图降级正常
- [ ] 所有代码已提交
