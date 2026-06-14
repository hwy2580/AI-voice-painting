const API_BASE = '/api';

export async function sendChat(text, conversation = []) {
  const response = await fetch(`${API_BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, conversation }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Chat API 请求失败');
  }

  return response.json();
}

export async function drawSVG(prompt) {
  const response = await fetch(`${API_BASE}/draw/svg`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'SVG 生成失败');
  }

  return response.json();
}

export async function drawImage(prompt, image = null) {
  const body = { prompt };
  if (image) {
    body.image = image;
  }

  const response = await fetch(`${API_BASE}/draw/img`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || '图片生成失败');
  }

  return response.json();
}

export function connectSSE(handlers = {}) {
  const eventSource = new EventSource(`${API_BASE}/stream`);

  eventSource.addEventListener('connected', (event) => {
    handlers.onConnected?.();
  });

  eventSource.addEventListener('thinking', (event) => {
    const data = JSON.parse(event.data);
    handlers.onThinking?.(data);
  });

  eventSource.addEventListener('drawing', (event) => {
    const data = JSON.parse(event.data);
    handlers.onDrawing?.(data);
  });

  eventSource.addEventListener('chat', (event) => {
    const data = JSON.parse(event.data);
    handlers.onChat?.(data);
  });

  eventSource.addEventListener('error', (event) => {
    const data = event.data ? JSON.parse(event.data) : { message: '连接错误' };
    handlers.onError?.(data);
  });

  eventSource.onerror = () => {
    handlers.onDisconnect?.();
  };

  return eventSource;
}

/**
 * 获取当前配置
 */
export async function fetchConfig() {
  const response = await fetch('/api/config');
  if (!response.ok) {
    throw new Error('获取配置失败');
  }
  return await response.json();
}

/**
 * 保存配置
 * @param {Object} config - 配置对象
 */
export async function saveConfig(config) {
  const response = await fetch('/api/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
  });
  if (!response.ok) {
    throw new Error('保存配置失败');
  }
  return await response.json();
}

/**
 * 服务端 ASR
 * @param {Blob} audioBlob - 音频数据
 */
export async function serverASR(audioBlob) {
  const formData = new FormData();
  formData.append('audio', audioBlob, 'recording.webm');

  const response = await fetch('/api/asr', {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'ASR 请求失败');
  }

  return await response.json();
}

/**
 * 服务端 TTS
 * @param {string} text - 要合成的文本
 */
export async function serverTTS(text) {
  const response = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'TTS 请求失败');
  }

  const data = await response.json();
  return data.audio; // base64 string
}
