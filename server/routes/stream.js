const express = require('express');
const router = express.Router();

// TODO: 实现 SSE 流式 API
router.get('/', (req, res) => {
  res.json({ message: 'Stream endpoint - not yet implemented' });
});

module.exports = router;
