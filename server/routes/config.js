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
 * 更新配置
 */
router.post('/', (req, res) => {
  try {
    const updates = req.body;

    let config = {};
    if (fs.existsSync(CONFIG_PATH)) {
      config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
    }

    if (updates.asr) config.asr = { ...config.asr, ...updates.asr };
    if (updates.tts) config.tts = { ...config.tts, ...updates.tts };
    if (updates.llm) config.llm = { ...config.llm, ...updates.llm };
    if (updates.imageGen) config.imageGen = { ...config.imageGen, ...updates.imageGen };
    if (updates.interaction) config.interaction = { ...config.interaction, ...updates.interaction };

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