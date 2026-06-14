<template>
  <div class="canvas-view">
    <div class="canvas-main">
      <div v-if="svgContent" class="canvas-content" v-html="svgContent"></div>
      <div v-else-if="imageUrl" class="canvas-content">
        <img :src="imageUrl" alt="生成的图片" class="canvas-image" />
      </div>
      <div v-else class="canvas-empty">
        <div class="canvas-empty-icon">🎨</div>
        <p class="canvas-empty-title">等待生成绘图</p>
        <p class="canvas-empty-hint">用语音描述你想要的图形</p>
      </div>
    </div>

    <!-- History thumbnails -->
    <div v-if="history.length > 0" class="history-bar">
      <div class="history-list">
        <div
          v-for="(item, index) in history"
          :key="item.id"
          class="history-thumb"
          :class="{ active: index === historyIndex }"
          @click="$emit('select-history', index)"
        >
          <div v-if="item.type === 'svg'" class="thumb-svg" v-html="item.content"></div>
          <img v-else :src="item.url" class="thumb-img" />
          <span class="thumb-label">{{ item.time }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  svgContent: {
    type: String,
    default: '',
  },
  imageUrl: {
    type: String,
    default: '',
  },
  history: {
    type: Array,
    default: () => [],
  },
  historyIndex: {
    type: Number,
    default: -1,
  },
});

defineEmits(['select-history']);
</script>

<style scoped>
.canvas-view {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 300px;
  border-radius: 14px;
  background: #ffffff;
  overflow: hidden;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
}

.canvas-main {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 0;
  background: linear-gradient(135deg, #f8f9fa, #f1f5f9);
}

.canvas-content {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.canvas-content :deep(svg) {
  max-width: 100%;
  max-height: 100%;
}

.canvas-image {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border-radius: 10px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
}

.canvas-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: #94a3b8;
}

.canvas-empty-icon {
  font-size: 48px;
  opacity: 0.5;
}

.canvas-empty-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #64748b;
}

.canvas-empty-hint {
  margin: 0;
  font-size: 13px;
  opacity: 0.7;
}

/* History bar */
.history-bar {
  flex-shrink: 0;
  border-top: 1px solid #e2e8f0;
  background: #fff;
  padding: 8px 12px;
}

.history-list {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: thin;
  scrollbar-color: #cbd5e1 transparent;
}

.history-list::-webkit-scrollbar {
  height: 4px;
}

.history-list::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 2px;
}

.history-thumb {
  flex-shrink: 0;
  width: 56px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  padding: 4px;
  border-radius: 10px;
  border: 2px solid transparent;
  transition: all 0.2s;
}

.history-thumb:hover {
  background: #f1f5f9;
  border-color: #e2e8f0;
}

.history-thumb.active {
  border-color: #6366f1;
  background: #eef2ff;
}

.thumb-svg {
  width: 44px;
  height: 44px;
  border-radius: 8px;
  background: #fff;
  border: 1px solid #e2e8f0;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.thumb-svg :deep(svg) {
  max-width: 100%;
  max-height: 100%;
}

.thumb-img {
  width: 44px;
  height: 44px;
  border-radius: 8px;
  object-fit: cover;
  border: 1px solid #e2e8f0;
}

.thumb-label {
  font-size: 10px;
  color: #94a3b8;
  white-space: nowrap;
}
</style>
