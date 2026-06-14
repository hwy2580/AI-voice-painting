<template>
  <div id="app">
    <header class="app-header">
      <h1>AI 语音绘图</h1>
    </header>

    <main class="app-main">
      <!-- SVG/Image Canvas -->
      <section class="canvas-section">
        <CanvasView :svgContent="svgContent" :imageUrl="imageUrl" />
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
        <button class="voice-btn" :class="{ listening: asr?.isListening || isRecording }" @click="toggleListening">
          🎤
        </button>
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
import { ref, reactive, onMounted, onUnmounted } from 'vue';
import ChatLog from './components/ChatLog.vue';
import CanvasView from './components/CanvasView.vue';
import { sendChat, drawSVG, drawImage, connectSSE, fetchConfig } from './services/api.js';
import { TTSPlayer, BrowserASR, ServerASR, ServerTTS } from './services/audio.js';
import ConfigModal from './components/ConfigModal.vue';

// --- State ---
const messages = reactive([]);
const svgContent = ref('');
const imageUrl = ref('');
const voicePanelRef = ref(null);
const conversation = ref([]);
const textInput = ref('');
const asrRetryCount = ref(0);
const MAX_ASR_RETRIES = 3;
const showConfig = ref(false);
const appConfig = ref(null);

// --- TTS & ASR ---
let tts = new TTSPlayer();
let asr = null;

// 初始化 ASR（浏览器模式）
function initBrowserASR() {
  asr = new BrowserASR({
    onResult: ({ text, confidence }) => {
      console.log('ASR 结果:', text, '置信度:', confidence);
      asrRetryCount.value = 0;
      handleVoiceInput(text);
    },
    onError: (error) => {
      console.error('ASR 错误:', error);
      asrRetryCount.value++;

      if (error === 'network') {
        if (asrRetryCount.value < MAX_ASR_RETRIES) {
          addMessage('error', '语音识别网络错误，正在重试...');
          setTimeout(() => {
            try { asr.start(); } catch (e) { /* ignore */ }
          }, 1000);
        } else {
          addMessage('error', '语音识别需要网络连接，请检查网络或使用文字输入');
          asrRetryCount.value = 0;
        }
      } else if (error === 'not-allowed') {
        addMessage('error', '请允许麦克风权限后重试');
      } else if (error === 'no-speech') {
        if (asrRetryCount.value < MAX_ASR_RETRIES) {
          setTimeout(() => {
            try { asr.start(); } catch (e) { /* ignore */ }
          }, 500);
        } else {
          addMessage('system', '没有检测到语音，请点击麦克风重试或使用文字输入');
          asrRetryCount.value = 0;
        }
      } else {
        addMessage('error', '语音识别失败: ' + error);
      }
    },
    onEnd: () => {
      console.log('ASR 结束');
    },
  });
}

// 加载配置并初始化 ASR/TTS
async function loadConfigAndInit() {
  try {
    appConfig.value = await fetchConfig();
    console.log('配置已加载:', appConfig.value);

    // 根据配置初始化 TTS
    if (appConfig.value.tts?.provider === 'server') {
      tts = new ServerTTS();
      console.log('使用服务端 TTS');
    } else {
      tts = new TTSPlayer();
      console.log('使用浏览器 TTS');
    }

    // ASR 需要在录音时动态切换，这里先初始化浏览器 ASR
    initBrowserASR();
  } catch (error) {
    console.error('加载配置失败:', error);
    initBrowserASR();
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
  // 服务端 ASR 使用录音 + 上传模式
  if (appConfig.value?.asr?.provider === 'server') {
    toggleServerASR();
    return;
  }

  // 浏览器 ASR 使用 Web Speech API
  if (asr.isListening) {
    asr.stop();
  } else {
    try {
      asr.start();
      addMessage('system', '正在聆听...');
    } catch (err) {
      addMessage('error', err.message);
    }
  }
}

// 服务端 ASR 录音逻辑
let recorder = null;
let isRecording = false;

async function toggleServerASR() {
  if (isRecording) {
    // 停止录音并发送到服务器
    try {
      addMessage('system', '正在识别...');
      const audioBlob = await recorder.stopRecording();
      isRecording = false;

      const serverAsr = new ServerASR({
        onResult: (result) => {
          console.log('服务端 ASR 结果:', result);
          handleVoiceInput(result.text);
        },
        onError: (error) => {
          addMessage('error', '语音识别失败: ' + error);
        },
      });

      await serverAsr.recognize(audioBlob);
    } catch (err) {
      addMessage('error', '录音失败: ' + err.message);
      isRecording = false;
    }
  } else {
    // 开始录音
    try {
      const { VoiceRecorder } = await import('./services/audio.js');
      recorder = new VoiceRecorder({
        silenceTimeout: 2000,
        onStateChange: (state) => {
          console.log('录音状态:', state);
          if (state === 'recording') {
            addMessage('system', '正在录音，请说话...');
          }
        },
      });

      await recorder.startListening();
      isRecording = true;
    } catch (err) {
      addMessage('error', '无法启动录音: ' + err.message);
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
  if (!userText || !userText.trim()) return;

  addMessage('user', userText.trim());
  conversation.value.push({ role: 'user', content: userText.trim() });

  try {
    // Step 1: Send chat message
    addMessage('thinking', '正在思考...');
    const chatResult = await sendChat(userText.trim(), conversation.value);

    removeLastMessage('thinking');
    const replyText = chatResult.response || chatResult.reply || chatResult.text || '收到';
    addMessage('system', replyText);
    conversation.value.push({ role: 'assistant', content: replyText });

    // Step 2: TTS - 立即朗读回复（绘图前）
    if (chatResult.type === 'draw_intent' || chatResult.type === 'modify') {
      try {
        await tts.speak(replyText);
      } catch (ttsErr) {
        console.warn('TTS 播放失败:', ttsErr);
      }
    }

    // Step 3: Generate drawing based on chat result
    if (chatResult.type === 'draw_intent' || chatResult.type === 'modify') {
      // 如果是修改类型且当前有图片，使用图生图
      const currentImage = chatResult.type === 'modify' ? imageUrl.value : null;
      await executeDrawing(chatResult.method || 'svg', chatResult.prompt || userText.trim(), currentImage);

      // Step 4: TTS - 绘图完成后提示
      try {
        await tts.speak('绘图完成');
      } catch (ttsErr) {
        console.warn('TTS 播放失败:', ttsErr);
      }
    } else {
      // 非绘图类型的回复，直接朗读
      try {
        await tts.speak(replyText);
      } catch (ttsErr) {
        console.warn('TTS 播放失败:', ttsErr);
      }
    }
  } catch (err) {
    removeLastMessage('thinking');
    addMessage('error', '请求失败: ' + err.message);
    console.error('Flow error:', err);

    // 网络错误自动重试
    if (err.message.includes('网络') || err.message.includes('fetch')) {
      addMessage('system', '网络不稳定，3秒后自动重试...');
      setTimeout(() => handleVoiceInput(userText), 3000);
    }
  }
}

// --- Execute drawing with fallback ---
async function executeDrawing(method, prompt, image = null) {
  addMessage('thinking', '正在生成绘图...');

  try {
    if (method === 'image') {
      // Try image generation first (supports both text-to-image and image-to-image)
      const result = await drawImage(prompt, image);
      removeLastMessage('thinking');
      if (result.url) {
        imageUrl.value = result.url;
        svgContent.value = ''; // Clear SVG when showing image
        addMessage('system', image ? '图片修改完成！' : '图片生成完成！');
      }
    } else {
      // SVG generation
      const result = await drawSVG(prompt);
      removeLastMessage('thinking');
      if (result.content) {
        svgContent.value = result.content;
        imageUrl.value = ''; // Clear image when showing SVG
        addMessage('system', 'SVG 绘图完成！');
      }
    }
  } catch (err) {
    removeLastMessage('thinking');
    console.error('绘图失败:', err);

    // Fallback: if image fails, try SVG
    if (method === 'image') {
      addMessage('system', '图片生成遇到问题，尝试用 SVG 方式绘制...');
      try {
        const result = await drawSVG(prompt);
        if (result.content) {
          svgContent.value = result.content;
          imageUrl.value = '';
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
      } else if (data.url) {
        imageUrl.value = data.url;
        svgContent.value = '';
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
  asr.stop();
});
</script>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html, body {
  height: 100%;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  color: #333;
  background: #f5f5f5;
}

#app {
  display: flex;
  flex-direction: column;
  height: 100vh;
  width: 100%;
  background: #fff;
}

.app-header {
  padding: 12px 24px;
  border-bottom: 1px solid #eee;
  text-align: center;
  flex-shrink: 0;
}

.app-header h1 {
  font-size: 18px;
  font-weight: 600;
  color: #2c3e50;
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
  border-right: 1px solid #eee;
}

.chat-section {
  width: 350px;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
}

.voice-section {
  padding: 16px;
  display: flex;
  justify-content: center;
  border-top: 1px solid #eee;
  flex-shrink: 0;
}

.input-group {
  display: flex;
  gap: 8px;
  width: 100%;
  max-width: 500px;
}

.text-input {
  flex: 1;
  padding: 12px 16px;
  font-size: 14px;
  border: 2px solid #ddd;
  border-radius: 25px;
  outline: none;
  transition: border-color 0.3s;
}

.text-input:focus {
  border-color: #4CAF50;
}

.voice-btn {
  padding: 12px 16px;
  font-size: 18px;
  border: 2px solid #4CAF50;
  background: #fff;
  color: #4CAF50;
  border-radius: 50%;
  cursor: pointer;
  transition: all 0.3s;
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.voice-btn:hover {
  background: #4CAF50;
  color: #fff;
}

.voice-btn.listening {
  background: #f44336;
  border-color: #f44336;
  color: #fff;
  animation: pulse 1.5s infinite;
}

@keyframes pulse {
  0% { transform: scale(1); }
  50% { transform: scale(1.05); }
  100% { transform: scale(1); }
}

.settings-btn {
  position: fixed;
  top: 16px;
  right: 16px;
  background: rgba(0, 0, 0, 0.5);
  border: none;
  color: white;
  font-size: 20px;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  cursor: pointer;
  z-index: 100;
}

.settings-btn:hover {
  background: rgba(0, 0, 0, 0.7);
}

/* 响应式：小屏幕时切换为上下布局 */
@media (max-width: 768px) {
  .app-main {
    flex-direction: column;
  }

  .canvas-section {
    border-right: none;
    border-bottom: 1px solid #eee;
  }

  .chat-section {
    width: 100%;
    height: 250px;
  }
}
</style>
