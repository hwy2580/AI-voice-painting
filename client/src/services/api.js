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
