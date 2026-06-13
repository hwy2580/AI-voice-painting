<template>
  <div class="voice-panel">
    <button
      class="voice-btn"
      :class="{ active: isRecording, listening: isListening, processing: isProcessing }"
      @click="toggleRecording"
      :disabled="isProcessing"
    >
      <span class="voice-icon">
        <svg v-if="!isRecording && !isListening" viewBox="0 0 24 24" width="32" height="32">
          <path fill="currentColor" d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm-1-9c0-.55.45-1 1-1s1 .45 1 1v6c0 .55-.45 1-1 1s-1-.45-1-1V5z"/>
          <path fill="currentColor" d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/>
        </svg>
        <svg v-else viewBox="0 0 24 24" width="32" height="32">
          <rect fill="currentColor" x="6" y="6" width="12" height="12" rx="2"/>
        </svg>
      </span>
      <span class="voice-label">{{ label }}</span>
    </button>

    <!-- Wave animation -->
    <div class="wave-container" v-if="isRecording || isListening">
      <div class="wave-bar" v-for="i in 5" :key="i" :style="{ animationDelay: (i * 0.1) + 's' }"></div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onUnmounted } from 'vue';
import { VoiceRecorder, RecordingState } from '../services/audio.js';

const props = defineProps({
  onRecordingComplete: {
    type: Function,
    default: null,
  },
});

const recorderState = ref(RecordingState.IDLE);
const recorder = new VoiceRecorder({
  onStateChange: (state) => {
    recorderState.value = state;
  },
});

const isIdle = computed(() => recorderState.value === RecordingState.IDLE);
const isListening = computed(() => recorderState.value === RecordingState.LISTENING);
const isRecording = computed(() => recorderState.value === RecordingState.RECORDING);
const isProcessing = computed(() => recorderState.value === RecordingState.PROCESSING);

const label = computed(() => {
  switch (recorderState.value) {
    case RecordingState.LISTENING:
      return '等待说话...';
    case RecordingState.RECORDING:
      return '录音中，点击停止';
    case RecordingState.PROCESSING:
      return '处理中...';
    default:
      return '点击开始录音';
  }
});

async function toggleRecording() {
  if (isProcessing.value) return;

  if (isIdle.value) {
    try {
      await recorder.startListening();
    } catch (err) {
      console.error('录音启动失败:', err);
      alert(err.message);
    }
  } else {
    try {
      const blob = await recorder.stopRecording();
      props.onRecordingComplete?.(blob);
    } catch (err) {
      console.error('录音停止失败:', err);
    }
  }
}

onUnmounted(() => {
  recorder.cancel();
});

defineExpose({ toggleRecording });
</script>

<style scoped>
.voice-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.voice-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 24px;
  border: 2px solid #e0e0e0;
  border-radius: 50px;
  background: #fff;
  cursor: pointer;
  font-size: 15px;
  color: #333;
  transition: all 0.3s ease;
  outline: none;
}

.voice-btn:hover:not(:disabled) {
  border-color: #4a90d9;
  background: #f0f7ff;
}

.voice-btn.active {
  border-color: #e74c3c;
  background: #fef0ef;
  color: #e74c3c;
}

.voice-btn.listening {
  border-color: #f39c12;
  background: #fef9e7;
  color: #f39c12;
}

.voice-btn.processing {
  border-color: #95a5a6;
  background: #f4f6f6;
  color: #95a5a6;
  cursor: not-allowed;
}

.voice-btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.voice-icon {
  display: flex;
  align-items: center;
}

.wave-container {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 30px;
}

.wave-bar {
  width: 4px;
  height: 10px;
  background: #e74c3c;
  border-radius: 2px;
  animation: wave 0.8s ease-in-out infinite alternate;
}

@keyframes wave {
  0% {
    height: 6px;
  }
  100% {
    height: 24px;
  }
}
</style>
