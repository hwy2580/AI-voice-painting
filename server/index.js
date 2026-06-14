const express = require('express');
const cors = require('cors');
const path = require('path');
const fileUpload = require('express-fileupload');
const http = require('http');
const { WebSocketServer } = require('ws');
const { handleRealtimeASR } = require('./services/asr/qwen-realtime');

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

// 创建 HTTP 服务器
const server = http.createServer(app);

// 创建 WebSocket 服务器
const wss = new WebSocketServer({ server });

wss.on('connection', (ws, req) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  console.log(`[WS] 新连接: ${url.pathname}`);

  if (url.pathname === '/api/asr/stream') {
    // 实时 ASR WebSocket 连接
    handleRealtimeASR(ws);
  } else {
    console.log(`[WS] 未知路径: ${url.pathname}`);
    ws.close();
  }
});

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`WebSocket server running on ws://localhost:${PORT}/api/asr/stream`);
});
