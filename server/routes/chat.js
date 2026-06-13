const express = require('express');
const router = express.Router();

// TODO: 实现聊天 API
router.post('/', (req, res) => {
  res.json({ message: 'Chat endpoint - not yet implemented' });
});

module.exports = router;
