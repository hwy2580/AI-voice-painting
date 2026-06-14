<template>
  <div id="app">
    <header class="app-header">
      <h1>🎨 AI 语音绘图</h1>
    </header>

    <main class="app-main">
      <!-- SVG/Image Canvas -->
      <section class="canvas-section">
        <CanvasView
          :svgContent="currentSvg"
          :imageUrl="currentImage"
          :history="history"
          :historyIndex="historyIndex"
          @select-history="viewHistoryItem"
        />
      </section>

      <!-- Chat Log -->
      <section class="chat-section">
        <ChatLog :messages="messages" />
      </section>
    </main>

    <!-- Voice Control -->
    <footer class="voice-section">
      <div class="input-group">
        <input
          v-model="textInput"
          @keyup.enter="handleTextInput"
          placeholder="输入文字或点击麦克风说话..."
          class="text-input"
        />
        <button class="voice-btn" :class="voiceBtnClass" @click="toggleListening">
          {{ voiceBtnIcon }}
        </button>
      </div>
      <div v-if="isRecording && isWakeWordMode" class="voice-status">
        {{ voiceStatusText }}
      </div>
    </footer>

    <!-- Settings -->
    <button class="settings-btn" @click="showConfig = true">⚙</button>
    <ConfigModal
      :visible="showConfig"
      @close="showConfig = false"
      @saved="onConfigSaved"
    />
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted } from 'vue';
import ChatLog from './components/ChatLog.vue';
import CanvasView from './components/CanvasView.vue';
import { sendChat, drawSVG, drawImage, connectSSE, fetchConfig } from './services/api.js';
import { TTSPlayer, ServerTTS, RealtimeASR } from './services/audio.js';
import ConfigModal from './components/ConfigModal.vue';

// --- State ---
const messages = reactive([]);
const svgContent = ref('');
const imageUrl = ref('');
const voicePanelRef = ref(null);
const conversation = ref([]);
const textInput = ref('');
const showConfig = ref(false);
const appConfig = ref(null);
const asrMode = ref('idle'); // 'idle' | 'waiting' | 'listening' | 'processing'

// --- Command interruption ---
let commandSeqId = 0;   // 每次 handleVoiceInput 递增，旧命令检测到不匹配就停止
let drawSeqId = 0;      // 每次 executeDrawing 递增，过期结果丢弃
let ttsPlaying = false; // TTS 正在播放，抑制 ASR 状态消息

// --- History ---
const history = ref([]); // { id, type: 'svg'|'image', content?, url?, prompt, time }
const historyIndex = ref(-1);

const currentSvg = computed(() => {
  if (historyIndex.value >= 0 && history.value[historyIndex.value]) {
    const item = history.value[historyIndex.value];
    return item.type === 'svg' ? item.content : '';
  }
  return svgContent.value;
});

const currentImage = computed(() => {
  if (historyIndex.value >= 0 && history.value[historyIndex.value]) {
    const item = history.value[historyIndex.value];
    return item.type === 'image' ? item.url : '';
  }
  return imageUrl.value;
});

function viewHistoryItem(index) {
  if (index >= 0 && index < history.value.length) {
    historyIndex.value = index;
  }
}

// --- TTS & ASR ---
let tts = new TTSPlayer();

// 唤醒词模式相关
const isWakeWordMode = computed(() => !!appConfig.value?.asr?.serverConfig?.wakeWord);
const wakeWord = computed(() => appConfig.value?.asr?.serverConfig?.wakeWord || '');
const stopWords = computed(() => {
  const config = appConfig.value?.asr?.serverConfig?.stopWords;
  if (Array.isArray(config)) return config;
  if (typeof config === 'string') return config.split(',').map(s => s.trim()).filter(Boolean);
  return ['停止', '退出', '关闭'];
});
const sensitivity = computed(() => appConfig.value?.asr?.serverConfig?.sensitivity || 60);

const voiceBtnClass = computed(() => ({
  listening: isRecording.value,
  waiting: isRecording.value && asrMode.value === 'waiting',
  processing: asrMode.value === 'processing',
}));

const voiceBtnIcon = computed(() => {
  if (asrMode.value === 'processing') return '⏳';
  if (asrMode.value === 'listening') return '🎙️';
  return '🎤';
});

const voiceStatusText = computed(() => {
  switch (asrMode.value) {
    case 'waiting': return `说"${wakeWord.value}"唤醒我`;
    case 'listening': return '正在聆听命令...';
    case 'processing': return '处理中...';
    default: return '';
  }
});

// 加载配置并初始化 TTS
async function loadConfigAndInit() {
  try {
    appConfig.value = await fetchConfig();
    console.log('配置已加载:', appConfig.value);

    if (appConfig.value.tts?.provider === 'server') {
      tts = new ServerTTS();
      console.log('使用服务端 TTS');
    } else {
      tts = new TTSPlayer();
      console.log('使用浏览器 TTS');
    }
  } catch (error) {
    console.error('加载配置失败:', error);
  }
}

// --- SSE connection ---
let eventSource = null;

function addMessage(role, text) {
  const now = new Date();
  const time = now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  messages.push({ role, text, time });
}

function findAndReplaceMessage(role, text) {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === role) {
      messages[i].text = text;
      return;
    }
  }
  addMessage(role, text);
}

function removeLastMessage(role) {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === role) {
      messages.splice(i, 1);
      return;
    }
  }
}

// --- Toggle ASR listening ---
function toggleListening() {
  toggleServerASR();
}

// 服务端 ASR - 基于 WebSocket 的实时语音识别（服务端 VAD + 唤醒词）
let realtimeASR = null;
let isRecording = false;

async function toggleServerASR() {
  if (isRecording) {
    // 手动停止
    if (realtimeASR) {
      realtimeASR.stop();
      realtimeASR = null;
    }
    isRecording = false;
    asrMode.value = 'idle';
    removeLastMessage('system');
  } else {
    // 开始实时识别
    try {
      isRecording = true;
      addMessage('system', '正在连接语音服务...');

      const hasWakeWord = !!wakeWord.value;

      realtimeASR = new RealtimeASR({
        wakeWord: wakeWord.value,
        stopWords: stopWords.value,
        sensitivity: sensitivity.value,

        // 唤醒词模式回调
        onWakeWord: () => {
          // TTS 播放中：跳过消息更新，但仍切换模式（允许打断）
          if (!ttsPlaying) {
            removeLastMessage('system');
            addMessage('system', `🎙️ 已唤醒，请说命令...`);
          }
          asrMode.value = 'listening';
        },
        onCommand: async (text) => {
          if (text && text.trim()) {
            asrMode.value = 'processing';
            if (!ttsPlaying) removeLastMessage('system');
            const completed = await handleVoiceInput(text);
            // 只有正常完成（未被打断）才回到等待模式
            if (completed && isRecording && realtimeASR && realtimeASR.isRunning) {
              asrMode.value = 'waiting';
              addMessage('system', `🎤 等待"${wakeWord.value}"...`);
            }
          }
        },

        // 普通模式回调
        onResult: async (text) => {
          if (text && text.trim()) {
            if (!ttsPlaying) removeLastMessage('system');
            await handleVoiceInput(text);
          }
          isRecording = false;
          asrMode.value = 'idle';
          realtimeASR = null;
        },

        // 通用回调
        onError: (error) => {
          if (ttsPlaying) return;
          removeLastMessage('system');
          addMessage('error', '语音识别失败: ' + error);
          isRecording = false;
          asrMode.value = 'idle';
          realtimeASR = null;
        },
        onSpeechStart: () => {
          if (ttsPlaying) return;
          removeLastMessage('system');
          addMessage('system', '🎤 正在聆听...');
        },
        onSpeechEnd: () => {
          if (ttsPlaying) return;
          removeLastMessage('system');
          addMessage('system', '正在识别...');
        },
        onModeChange: (mode) => {
          asrMode.value = mode;
        },
        onClose: () => {
          if (isRecording) {
            removeLastMessage('system');
            isRecording = false;
            asrMode.value = 'idle';
            realtimeASR = null;
          }
        },
      });

      await realtimeASR.start();

      // 连接成功后，根据模式显示不同提示
      removeLastMessage('system');
      if (hasWakeWord) {
        asrMode.value = 'waiting';
        addMessage('system', `🎤 等待"${wakeWord.value}"...`);
      } else {
        asrMode.value = 'listening';
        addMessage('system', '🎤 正在聆听...');
      }
    } catch (err) {
      addMessage('error', '无法启动录音: ' + err.message);
      isRecording = false;
      asrMode.value = 'idle';
      realtimeASR = null;
    }
  }
}

async function onConfigSaved() {
  await loadConfigAndInit();
}

// --- Handle text input ---
function handleTextInput() {
  const text = textInput.value.trim();
  if (text) {
    textInput.value = '';
    handleVoiceInput(text);
  }
}

// --- Main flow: voice input -> chat -> TTS -> draw -> TTS ---
async function handleVoiceInput(userText) {
  if (!userText || !userText.trim()) return false;

  // 新指令到来，中断上一次的 TTS 和绘图
  tts.stop();
  const myCmdId = ++commandSeqId;

  addMessage('user', userText.trim());
  conversation.value.push({ role: 'user', content: userText.trim() });

  try {
    // Step 1: Send chat message
    addMessage('thinking', '正在思考...');
    const chatResult = await sendChat(userText.trim(), conversation.value);

    // 检查是否被新指令打断
    if (myCmdId !== commandSeqId) return false;

    removeLastMessage('thinking');
    const replyText = chatResult.response || chatResult.reply || chatResult.text || '收到';
    addMessage('system', replyText);
    conversation.value.push({ role: 'assistant', content: replyText });

    // Step 2: TTS - 立即朗读回复（绘图前，可被打断）
    if (chatResult.type === 'draw_intent' || chatResult.type === 'modify') {
      try {
        ttsPlaying = true;
        await tts.speak(replyText);
      } catch (ttsErr) {
        console.warn('TTS 播放失败:', ttsErr);
      } finally {
        ttsPlaying = false;
      }

      // TTS 期间可能被新指令打断
      if (myCmdId !== commandSeqId) return false;
    }

    // Step 3: Generate drawing based on chat result
    if (chatResult.type === 'draw_intent' || chatResult.type === 'modify') {
      const currentImage = chatResult.type === 'modify' ? imageUrl.value : null;
      await executeDrawing(chatResult.method || 'svg', chatResult.prompt || userText.trim(), currentImage, myCmdId);

      // 检查是否被打断
      if (myCmdId !== commandSeqId) return false;

      // Step 4: TTS - 绘图完成后提示
      try {
        ttsPlaying = true;
        await tts.speak('绘图完成');
      } catch (ttsErr) {
        console.warn('TTS 播放失败:', ttsErr);
      } finally {
        ttsPlaying = false;
      }
    } else {
      // 非绘图类型的回复，直接朗读
      try {
        ttsPlaying = true;
        await tts.speak(replyText);
      } catch (ttsErr) {
        console.warn('TTS 播放失败:', ttsErr);
      } finally {
        ttsPlaying = false;
      }
    }
    return true;
  } catch (err) {
    if (myCmdId !== commandSeqId) return false;
    removeLastMessage('thinking');
    addMessage('error', '请求失败: ' + err.message);
    console.error('Flow error:', err);

    // 网络错误自动重试
    if (err.message.includes('网络') || err.message.includes('fetch')) {
      addMessage('system', '网络不稳定，3秒后自动重试...');
      setTimeout(() => { if (myCmdId === commandSeqId) handleVoiceInput(userText); }, 3000);
    }
    return false;
  }
}

// --- Execute drawing with fallback ---
async function executeDrawing(method, prompt, image = null, cmdId = 0) {
  const myDrawId = ++drawSeqId;
  addMessage('thinking', '正在生成绘图...');

  try {
    if (method === 'image') {
      // Try image generation first (supports both text-to-image and image-to-image)
      const result = await drawImage(prompt, image);

      // 检查是否被新指令覆盖
      if (myDrawId !== drawSeqId || cmdId !== commandSeqId) return;
      removeLastMessage('thinking');

      if (result.url) {
        imageUrl.value = result.url;
        svgContent.value = ''; // Clear SVG when showing image
        history.value.push({ id: Date.now(), type: 'image', url: result.url, prompt, time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) });
        historyIndex.value = history.value.length - 1;
        addMessage('system', image ? '图片修改完成！' : '图片生成完成！');
      }
    } else {
      // SVG generation
      const result = await drawSVG(prompt);

      if (myDrawId !== drawSeqId || cmdId !== commandSeqId) return;
      removeLastMessage('thinking');

      if (result.content) {
        svgContent.value = result.content;
        imageUrl.value = ''; // Clear image when showing SVG
        history.value.push({ id: Date.now(), type: 'svg', content: result.content, prompt, time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) });
        historyIndex.value = history.value.length - 1;
        addMessage('system', 'SVG 绘图完成！');
      }
    }
  } catch (err) {
    if (myDrawId !== drawSeqId || cmdId !== commandSeqId) return;
    removeLastMessage('thinking');
    console.error('绘图失败:', err);

    // Fallback: if image fails, try SVG
    if (method === 'image') {
      addMessage('system', '图片生成遇到问题，尝试用 SVG 方式绘制...');
      try {
        const result = await drawSVG(prompt);
        if (myDrawId !== drawSeqId || cmdId !== commandSeqId) return;
        if (result.content) {
          svgContent.value = result.content;
          imageUrl.value = '';
          history.value.push({ id: Date.now(), type: 'svg', content: result.content, prompt, time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) });
          historyIndex.value = history.value.length - 1;
          addMessage('system', '已用 SVG 方式完成绘图');
          return;
        }
      } catch (svgErr) {
        console.error('SVG fallback 也失败:', svgErr);
      }
    }

    addMessage('error', '绘图失败: ' + err.message);
  }
}

// --- SSE lifecycle ---
onMounted(async () => {
  // 加载配置并初始化 ASR/TTS
  await loadConfigAndInit();


  eventSource = connectSSE({
    onConnected: () => {
      console.log('SSE 已连接');
    },
    onThinking: (data) => {
      if (data.text) {
        findAndReplaceMessage('thinking', data.text);
      }
    },
    onDrawing: (data) => {
      if (data.svg) {
        svgContent.value = data.svg;
        imageUrl.value = '';
        history.value.push({ id: Date.now(), type: 'svg', content: data.svg, prompt: '', time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) });
        historyIndex.value = history.value.length - 1;
      } else if (data.url) {
        imageUrl.value = data.url;
        svgContent.value = '';
        history.value.push({ id: Date.now(), type: 'image', url: data.url, prompt: '', time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) });
        historyIndex.value = history.value.length - 1;
      }
    },
    onChat: (data) => {
      removeLastMessage('thinking');
      if (data.text || data.reply) {
        addMessage('system', data.text || data.reply);
      }
    },
    onError: (data) => {
      removeLastMessage('thinking');
      addMessage('error', data.message || '发生未知错误');
    },
    onDisconnect: () => {
      console.warn('SSE 连接断开');
    },
  });
});

onUnmounted(() => {
  if (eventSource) {
    eventSource.close();
    eventSource = null;
  }
  tts.stop();
  if (realtimeASR) {
    realtimeASR.stop();
    realtimeASR = null;
  }
});
</script>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

:root {
  --primary: #6366f1;
  --primary-light: #818cf8;
  --primary-dark: #4f46e5;
  --bg-start: #f8f9fa;
  --bg-end: #e9ecef;
  --card-bg: #ffffff;
  --card-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
  --card-shadow-hover: 0 4px 20px rgba(0, 0, 0, 0.12);
  --text-primary: #1e293b;
  --text-secondary: #64748b;
  --text-muted: #94a3b8;
  --border: #e2e8f0;
  --radius: 14px;
  --radius-sm: 10px;
  --radius-xs: 8px;
}

html, body {
  height: 100%;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  color: var(--text-primary);
  background: linear-gradient(135deg, var(--bg-start), var(--bg-end));
}

#app {
  display: flex;
  flex-direction: column;
  height: 100vh;
  width: 100%;
}

.app-header {
  padding: 14px 24px;
  text-align: center;
  flex-shrink: 0;
  background: var(--card-bg);
  border-bottom: 1px solid var(--border);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}

.app-header h1 {
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: 0.5px;
}

.app-main {
  flex: 1;
  display: flex;
  overflow: hidden;
}

.canvas-section {
  flex: 1;
  padding: 16px;
  min-width: 0;
}

.chat-section {
  width: 360px;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  background: var(--card-bg);
  border-left: 1px solid var(--border);
}

.voice-section {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  background: var(--card-bg);
  border-top: 1px solid var(--border);
  flex-shrink: 0;
}

.input-group {
  display: flex;
  gap: 10px;
  width: 100%;
  max-width: 520px;
}

.text-input {
  flex: 1;
  padding: 12px 18px;
  font-size: 14px;
  border: 1.5px solid var(--border);
  border-radius: 24px;
  outline: none;
  background: var(--bg-start);
  color: var(--text-primary);
  transition: all 0.2s;
}

.text-input:focus {
  border-color: var(--primary-light);
  background: var(--card-bg);
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
}

.text-input::placeholder {
  color: var(--text-muted);
}

.voice-btn {
  width: 48px;
  height: 48px;
  border: none;
  background: linear-gradient(135deg, var(--primary), var(--primary-dark));
  color: #fff;
  border-radius: 50%;
  cursor: pointer;
  font-size: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.25s;
  box-shadow: 0 2px 8px rgba(99, 102, 241, 0.35);
  flex-shrink: 0;
}

.voice-btn:hover {
  transform: scale(1.08);
  box-shadow: 0 4px 16px rgba(99, 102, 241, 0.45);
}

.voice-btn:active {
  transform: scale(0.95);
}

.voice-btn.listening {
  background: linear-gradient(135deg, #ef4444, #dc2626);
  box-shadow: 0 2px 8px rgba(239, 68, 68, 0.4);
  animation: pulse 1.5s infinite;
}

.voice-btn.waiting {
  background: linear-gradient(135deg, var(--primary-light), var(--primary));
  box-shadow: 0 2px 8px rgba(99, 102, 241, 0.3);
  animation: pulse-slow 2.5s infinite;
}

.voice-btn.processing {
  background: linear-gradient(135deg, #f59e0b, #d97706);
  box-shadow: 0 2px 8px rgba(245, 158, 11, 0.4);
}

.voice-status {
  font-size: 13px;
  color: var(--text-secondary);
  padding: 4px 14px;
  background: var(--bg-start);
  border-radius: 12px;
  border: 1px solid var(--border);
}

@keyframes pulse-slow {
  0% { transform: scale(1); box-shadow: 0 2px 8px rgba(99, 102, 241, 0.3); }
  50% { transform: scale(1.05); box-shadow: 0 4px 20px rgba(99, 102, 241, 0.15); }
  100% { transform: scale(1); box-shadow: 0 2px 8px rgba(99, 102, 241, 0.3); }
}

@keyframes pulse {
  0% { transform: scale(1); }
  50% { transform: scale(1.08); }
  100% { transform: scale(1); }
}

.settings-btn {
  position: fixed;
  top: 14px;
  right: 14px;
  background: var(--card-bg);
  border: 1px solid var(--border);
  color: var(--text-secondary);
  font-size: 18px;
  width: 38px;
  height: 38px;
  border-radius: var(--radius-xs);
  cursor: pointer;
  z-index: 100;
  transition: all 0.2s;
  box-shadow: var(--card-shadow);
}

.settings-btn:hover {
  color: var(--primary);
  border-color: var(--primary-light);
  box-shadow: var(--card-shadow-hover);
}

/* 响应式：小屏幕时切换为上下布局 */
@media (max-width: 768px) {
  .app-main {
    flex-direction: column;
  }

  .canvas-section {
    border-bottom: 1px solid var(--border);
  }

  .chat-section {
    width: 100%;
    height: 250px;
    border-left: none;
  }
}
</style>
