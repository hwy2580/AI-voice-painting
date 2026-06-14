const express = require('express');
const cors = require('cors');
const path = require('path');
const fileUpload = require('express-fileupload');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(fileUpload());

// 静态文件服务（生产环境）
app.use(express.static(path.join(__dirname, '../client/dist')));

// API 路由
app.use('/api/chat', require('./routes/chat'));
app.use('/api/draw', require('./routes/draw'));
app.use('/api/stream', require('./routes/stream'));
app.use('/api/asr', require('./routes/asr'));
app.use('/api/tts', require('./routes/tts'));
app.use('/api/config', require('./routes/config'));

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 前端路由回退（生产环境）
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/dist/index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
