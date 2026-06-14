const WebSocket = require('ws');
const { getASRConfig } = require('../config');

/**
 * 处理浏览器客户端的 WebSocket 连接，代理到 Qwen Realtime ASR API
 * 支持持续会话模式（唤醒词检测）
 * @param {WebSocket} clientWs - 浏览器客户端的 WebSocket 连接
 */
function handleRealtimeASR(clientWs) {
  const config = getASRConfig();
  const apiKey = config.apiKey;

  if (!apiKey) {
    clientWs.send(JSON.stringify({ type: 'error', error: 'ASR API Key 未配置' }));
    clientWs.close();
    return;
  }

  const model = config.model || 'qwen3-asr-flash-realtime';
  const url = `wss://dashscope.aliyuncs.com/api-ws/v1/realtime?model=${model}`;

  console.log(`[ASR] 连接到 Qwen: ${url}`);

  // 连接到 Qwen WebSocket API
  const qwenWs = new WebSocket(url, {
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'OpenAI-Beta': 'realtime=v1',
    },
  });

  let sessionReady = false;
  let keepAlive = config.keepAlive !== false; // 默认开启持续会话

  qwenWs.on('open', () => {
    console.log('[ASR] 已连接到 Qwen');
    // 发送 session.update 启用 VAD
    const sessionUpdate = {
      event_id: 'event_init',
      type: 'session.update',
      session: {
        modalities: ['text'],
        input_audio_format: 'pcm',
        sample_rate: 16000,
        input_audio_transcription: {
          language: config.language || 'zh',
        },
        turn_detection: {
          type: 'server_vad',
          threshold: 0.0,
          silence_duration_ms: 400,
        },
      },
    };
    qwenWs.send(JSON.stringify(sessionUpdate));
  });

  qwenWs.on('message', (data) => {
    try {
      const event = JSON.parse(data.toString());

      // 转发所有事件到浏览器客户端
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(event));
      }

      // 记录关键事件
      switch (event.type) {
        case 'session.created':
          sessionReady = true;
          console.log('[ASR] 会话已创建');
          break;
        case 'session.updated':
          sessionReady = true;
          console.log('[ASR] 会话已更新，可以开始发送音频');
          // 通知客户端会话就绪
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(JSON.stringify({ type: 'ready' }));
          }
          break;
        case 'input_audio_buffer.speech_started':
          console.log('[ASR] 检测到语音开始');
          break;
        case 'input_audio_buffer.speech_stopped':
          console.log('[ASR] 检测到语音结束');
          break;
        case 'conversation.item.input_audio_transcription.completed':
          console.log('[ASR] 识别结果:', event.transcript);
          // 持续会话模式：不关闭连接，继续等待下一次语音
          break;
        case 'session.finished':
          console.log('[ASR] 会话结束');
          // 持续会话模式：重新创建会话
          if (keepAlive && clientWs.readyState === WebSocket.OPEN) {
            console.log('[ASR] 持续会话模式：重新创建会话');
            setTimeout(() => {
              if (qwenWs.readyState === WebSocket.OPEN) {
                qwenWs.send(JSON.stringify({
                  event_id: 'event_reinit',
                  type: 'session.update',
                  session: {
                    modalities: ['text'],
                    input_audio_format: 'pcm',
                    sample_rate: 16000,
                    input_audio_transcription: {
                      language: config.language || 'zh',
                    },
                    turn_detection: {
                      type: 'server_vad',
                      threshold: 0.0,
                      silence_duration_ms: 400,
                    },
                  },
                }));
              }
            }, 500);
          }
          break;
        case 'error':
          console.error('[ASR] 错误:', event.error);
          break;
      }
    } catch (e) {
      console.error('[ASR] 解析消息失败:', e.message);
    }
  });

  qwenWs.on('error', (err) => {
    console.error('[ASR] WebSocket 错误:', err.message);
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(JSON.stringify({ type: 'error', error: err.message }));
    }
  });

  qwenWs.on('close', (code, reason) => {
    console.log(`[ASR] Qwen 连接已关闭: ${code} ${reason}`);
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(JSON.stringify({ type: 'disconnected' }));
    }
  });

  // 处理来自浏览器客户端的消息
  clientWs.on('message', (data) => {
    try {
      const msg = JSON.parse(data.toString());

      if (msg.type === 'audio') {
        // 转发音频数据到 Qwen
        if (qwenWs.readyState === WebSocket.OPEN && sessionReady) {
          const event = {
            event_id: `event_${Date.now()}`,
            type: 'input_audio_buffer.append',
            audio: msg.audio, // base64 编码的 PCM 数据
          };
          qwenWs.send(JSON.stringify(event));
        }
      } else if (msg.type === 'finish') {
        // 客户端请求结束会话
        if (qwenWs.readyState === WebSocket.OPEN) {
          qwenWs.send(JSON.stringify({
            event_id: `event_finish_${Date.now()}`,
            type: 'session.finish',
          }));
        }
      } else if (msg.type === 'config') {
        // 客户端更新配置（如唤醒词）
        if (msg.keepAlive !== undefined) {
          keepAlive = msg.keepAlive;
          console.log(`[ASR] 持续会话模式: ${keepAlive ? '开启' : '关闭'}`);
        }
      }
    } catch (e) {
      console.error('[ASR] 处理客户端消息失败:', e.message);
    }
  });

  clientWs.on('close', () => {
    console.log('[ASR] 客户端断开连接');
    if (qwenWs.readyState === WebSocket.OPEN) {
      qwenWs.close();
    }
  });
}

module.exports = { handleRealtimeASR };
