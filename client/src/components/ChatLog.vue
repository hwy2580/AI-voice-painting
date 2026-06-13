<template>
  <div class="chat-log" ref="containerRef">
    <div v-if="messages.length === 0" class="chat-empty">
      <p>还没有对话记录</p>
      <p class="chat-empty-hint">点击麦克风按钮开始语音交互</p>
    </div>

    <div
      v-for="(msg, index) in messages"
      :key="index"
      class="chat-message"
      :class="'chat-message--' + msg.role"
    >
      <div class="chat-avatar">
        <span v-if="msg.role === 'user'">U</span>
        <span v-else-if="msg.role === 'system'">AI</span>
        <span v-else-if="msg.role === 'thinking'">...</span>
        <span v-else>!</span>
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
}

.chat-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: #999;
}

.chat-empty p {
  margin: 4px 0;
}

.chat-empty-hint {
  font-size: 13px;
}

.chat-message {
  display: flex;
  gap: 10px;
  max-width: 80%;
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
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  flex-shrink: 0;
  color: #fff;
}

.chat-message--user .chat-avatar {
  background: #4a90d9;
}

.chat-message--system .chat-avatar {
  background: #27ae60;
}

.chat-message--thinking .chat-avatar {
  background: #f39c12;
}

.chat-message--error .chat-avatar {
  background: #e74c3c;
}

.chat-bubble {
  padding: 10px 14px;
  border-radius: 12px;
  line-height: 1.5;
  font-size: 14px;
}

.chat-message--user .chat-bubble {
  background: #4a90d9;
  color: #fff;
  border-bottom-right-radius: 4px;
}

.chat-message--system .chat-bubble {
  background: #f1f1f1;
  color: #333;
  border-bottom-left-radius: 4px;
}

.chat-message--thinking .chat-bubble {
  background: #fef9e7;
  color: #856404;
  border-bottom-left-radius: 4px;
}

.chat-message--error .chat-bubble {
  background: #fef0ef;
  color: #c0392b;
  border-bottom-left-radius: 4px;
}

.chat-time {
  font-size: 11px;
  margin-top: 4px;
  opacity: 0.6;
}

.chat-message--user .chat-time {
  text-align: right;
}
</style>
