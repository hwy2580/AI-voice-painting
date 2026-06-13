const express = require('express');
const router = express.Router();
const { generateSVG } = require('../services/svg-gen');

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
