<template>
  <div class="canvas-view">
    <div class="canvas-main">
      <div v-if="svgContent" class="canvas-content" v-html="svgContent"></div>
      <div v-else-if="imageUrl" class="canvas-content">
        <img :src="imageUrl" alt="生成的图片" class="canvas-image" />
      </div>
      <div v-else class="canvas-empty">
        <svg viewBox="0 0 24 24" width="48" height="48" class="canvas-empty-icon">
          <path fill="currentColor" d="M21 3H3c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H3V5h18v14zM5 15h14v3H5z"/>
        </svg>
        <p class="canvas-empty-text">等待生成绘图</p>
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
  border: 2px dashed #e0e0e0;
  border-radius: 12px;
  background: #fafafa;
  overflow: hidden;
}

.canvas-main {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 0;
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
  border-radius: 8px;
}

.canvas-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: #bbb;
}

.canvas-empty-icon {
  opacity: 0.5;
}

.canvas-empty-text {
  margin: 0;
  font-size: 16px;
  font-weight: 500;
}

.canvas-empty-hint {
  margin: 0;
  font-size: 13px;
  opacity: 0.7;
}

/* History bar */
.history-bar {
  flex-shrink: 0;
  border-top: 1px solid #eee;
  background: #fff;
  padding: 8px 12px;
}

.history-list {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: thin;
}

.history-list::-webkit-scrollbar {
  height: 4px;
}

.history-list::-webkit-scrollbar-thumb {
  background: #ccc;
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
  border-radius: 6px;
  border: 2px solid transparent;
  transition: border-color 0.2s;
}

.history-thumb:hover {
  border-color: #ccc;
}

.history-thumb.active {
  border-color: #4a9eff;
}

.thumb-svg {
  width: 44px;
  height: 44px;
  border-radius: 4px;
  background: #fff;
  border: 1px solid #eee;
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
  border-radius: 4px;
  object-fit: cover;
  border: 1px solid #eee;
}

.thumb-label {
  font-size: 10px;
  color: #999;
  white-space: nowrap;
}
</style>
