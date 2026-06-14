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
    const masked = maskSensitiveFields(config);
    res.json(masked);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/config
 * 更新配置（智能处理 API Key）
 */
router.post('/', (req, res) => {
  try {
    const updates = req.body;

    let config = {};
    if (fs.existsSync(CONFIG_PATH)) {
      config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
    }

    // 智能合并，保留原有的 API Key
    if (updates.asr) {
      config.asr = mergeConfig(config.asr, updates.asr, 'serverConfig');
    }
    if (updates.tts) {
      config.tts = mergeConfig(config.tts, updates.tts, 'serverConfig');
    }
    if (updates.llm) {
      config.llm = mergeConfig(config.llm, updates.llm);
    }
    if (updates.imageGen) {
      config.imageGen = mergeConfig(config.imageGen, updates.imageGen);
    }
    if (updates.interaction) {
      config.interaction = { ...config.interaction, ...updates.interaction };
    }

    fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * 智能合并配置，保留原有的 API Key
 * @param {Object} existing - 原配置
 * @param {Object} updates - 更新内容
 * @param {string} nestedKey - 嵌套的 key（如 serverConfig）
 */
function mergeConfig(existing, updates, nestedKey) {
  const result = { ...existing };

  for (const key in updates) {
    if (key === nestedKey && nestedKey) {
      // 处理嵌套配置（如 serverConfig）
      result[nestedKey] = mergeSensitiveConfig(
        existing[nestedKey] || {},
        updates[nestedKey]
      );
    } else if (key === 'apiKey') {
      // 处理顶层的 apiKey
      if (shouldUpdateApiKey(updates[key], existing[key])) {
        result[key] = updates[key];
      }
    } else {
      result[key] = updates[key];
    }
  }

  return result;
}

/**
 * 合并敏感配置（serverConfig），智能处理 API Key
 */
function mergeSensitiveConfig(existing, updates) {
  const result = { ...existing };

  for (const key in updates) {
    if (key === 'apiKey') {
      // 只有当新值不为空且不包含 *** 时才更新
      if (shouldUpdateApiKey(updates[key], existing[key])) {
        result[key] = updates[key];
      }
    } else {
      result[key] = updates[key];
    }
  }

  return result;
}

/**
 * 判断是否应该更新 API Key
 * @param {string} newValue - 新的 API Key
 * @param {string} oldValue - 原来的 API Key
 * @returns {boolean}
 */
function shouldUpdateApiKey(newValue, oldValue) {
  // 如果新值为空，不更新
  if (!newValue || newValue.trim() === '') {
    return false;
  }

  // 如果新值包含 ***（脱敏标记），不更新
  if (newValue.includes('***')) {
    return false;
  }

  // 如果新值与原值相同，不更新
  if (newValue === oldValue) {
    return false;
  }

  return true;
}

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