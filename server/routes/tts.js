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
