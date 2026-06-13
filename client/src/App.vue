<template>
  <div id="app">
    <header class="app-header">
      <h1>AI 语音绘图</h1>
    </header>

    <main class="app-main">
      <!-- SVG Canvas -->
      <section class="canvas-section">
        <CanvasView :svgContent="svgContent" />
      </section>

      <!-- Chat Log -->
      <section class="chat-section">
        <ChatLog :messages="messages" />
      </section>
    </main>

    <!-- Voice Control -->
    <footer class="voice-section">
      <VoicePanel ref="voicePanelRef" :onRecordingComplete="handleRecordingComplete" />
    </footer>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, onUnmounted } from 'vue';
import VoicePanel from './components/VoicePanel.vue';
import ChatLog from './components/ChatLog.vue';
import CanvasView from './components/CanvasView.vue';
import { sendChat, drawSVG, connectSSE } from './services/api.js';
import { TTSPlayer } from './services/audio.js';

// --- State ---
const messages = reactive([]);
const svgContent = ref('');
const voicePanelRef = ref(null);
const conversation = ref([]);

// --- TTS ---
const tts = new TTSPlayer();

// --- SSE connection ---
let eventSource = null;

function addMessage(role, text) {
  const now = new Date();
  const time = now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  messages.push({ role, text, time });
}

function findAndReplaceMessage(role, text) {
  // Find last message with same role and replace text, or add new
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

// --- Main flow: voice input -> chat -> draw -> TTS ---
async function handleRecordingComplete(blob) {
  // For now, we use a simulated text input since we don't have STT
  // The blob can be sent to a speech-to-text service
  // Here we prompt the user for demonstration purposes
  const userText = prompt('语音已录制完成。请输入文字内容（STT 服务待接入）:');
  if (!userText || !userText.trim()) return;

  addMessage('user', userText.trim());
  conversation.value.push({ role: 'user', content: userText.trim() });

  try {
    // Step 1: Send chat message
    addMessage('thinking', '正在思考...');
    const chatResult = await sendChat(userText.trim(), conversation.value);

    removeLastMessage('thinking');
    const replyText = chatResult.reply || chatResult.text || '收到';
    addMessage('system', replyText);
    conversation.value.push({ role: 'assistant', content: replyText });

    // Step 2: Generate SVG drawing based on chat result
    addMessage('thinking', '正在生成绘图...');
    const drawResult = await drawSVG(chatResult.prompt || replyText);

    removeLastMessage('thinking');
    if (drawResult.content) {
      svgContent.value = drawResult.content;
      addMessage('system', 'SVG 绘图已生成');
    }

    // Step 3: TTS feedback
    try {
      await tts.speak(replyText);
    } catch (ttsErr) {
      console.warn('TTS 播放失败:', ttsErr);
    }
  } catch (err) {
    removeLastMessage('thinking');
    addMessage('error', '请求失败: ' + err.message);
    console.error('Flow error:', err);
  }
}

// --- SSE lifecycle ---
onMounted(() => {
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
