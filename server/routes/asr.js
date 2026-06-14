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
