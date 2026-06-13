const express = require('express');
const router = express.Router();
const { analyzeIntent } = require('../services/llm');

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
