const express = require('express');
const router = express.Router();

// TODO: 实现绘图 API
router.post('/', (req, res) => {
  res.json({ message: 'Draw endpoint - not yet implemented' });
});

module.exports = router;
