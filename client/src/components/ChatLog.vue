<template>
  <div class="chat-log" ref="containerRef">
    <div v-if="messages.length === 0" class="chat-empty">
      <div class="chat-empty-icon">💬</div>
      <p class="chat-empty-title">还没有对话记录</p>
      <p class="chat-empty-hint">点击麦克风按钮开始语音交互</p>
    </div>

    <div
      v-for="(msg, index) in messages"
      :key="index"
      class="chat-message"
      :class="'chat-message--' + msg.role"
    >
      <div class="chat-avatar">
        <span v-if="msg.role === 'user'">🧑</span>
        <span v-else-if="msg.role === 'system'">🤖</span>
        <span v-else-if="msg.role === 'thinking'">💭</span>
        <span v-else>⚠️</span>
      </div>
      <div class="chat-bubble">
        <div class="chat-text">{{ msg.text }}</div>
        <div class="chat-time" v-if="msg.time">{{ msg.time }}</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, nextTick } from 'vue';

const props = defineProps({
  messages: {
    type: Array,
    default: () => [],
  },
});

const containerRef = ref(null);

function scrollToBottom() {
  nextTick(() => {
    if (containerRef.value) {
      containerRef.value.scrollTop = containerRef.value.scrollHeight;
    }
  });
}

watch(
  () => props.messages.length,
  () => {
    scrollToBottom();
  }
);
</script>

<style scoped>
.chat-log {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  scrollbar-width: thin;
  scrollbar-color: #cbd5e1 transparent;
}

.chat-log::-webkit-scrollbar {
  width: 5px;
}

.chat-log::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 3px;
}

.chat-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  gap: 6px;
  color: #94a3b8;
}

.chat-empty-icon {
  font-size: 36px;
  margin-bottom: 4px;
  opacity: 0.6;
}

.chat-empty-title {
  font-size: 15px;
  font-weight: 500;
}

.chat-empty-hint {
  font-size: 13px;
  opacity: 0.7;
}

.chat-message {
  display: flex;
  gap: 10px;
  max-width: 85%;
  animation: fadeIn 0.2s ease-out;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}

.chat-message--user {
  align-self: flex-end;
  flex-direction: row-reverse;
}

.chat-message--system {
  align-self: flex-start;
}

.chat-message--thinking {
  align-self: flex-start;
  opacity: 0.7;
}

.chat-message--error {
  align-self: flex-start;
}

.chat-avatar {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  flex-shrink: 0;
}

.chat-message--user .chat-avatar {
  background: linear-gradient(135deg, #6366f1, #4f46e5);
}

.chat-message--system .chat-avatar {
  background: linear-gradient(135deg, #10b981, #059669);
}

.chat-message--thinking .chat-avatar {
  background: linear-gradient(135deg, #f59e0b, #d97706);
}

.chat-message--error .chat-avatar {
  background: linear-gradient(135deg, #ef4444, #dc2626);
}

.chat-bubble {
  padding: 10px 14px;
  border-radius: 14px;
  line-height: 1.5;
  font-size: 14px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}

.chat-message--user .chat-bubble {
  background: linear-gradient(135deg, #6366f1, #4f46e5);
  color: #fff;
  border-bottom-right-radius: 4px;
}

.chat-message--system .chat-bubble {
  background: #f1f5f9;
  color: #1e293b;
  border-bottom-left-radius: 4px;
}

.chat-message--thinking .chat-bubble {
  background: #fffbeb;
  color: #92400e;
  border-bottom-left-radius: 4px;
}

.chat-message--error .chat-bubble {
  background: #fef2f2;
  color: #991b1b;
  border-bottom-left-radius: 4px;
}

.chat-time {
  font-size: 11px;
  margin-top: 4px;
  opacity: 0.5;
}

.chat-message--user .chat-time {
  text-align: right;
  opacity: 0.7;
}
</style>
