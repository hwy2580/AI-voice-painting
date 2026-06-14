<template>
  <div class="canvas-view">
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
});
</script>

<style scoped>
.canvas-view {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  min-height: 300px;
  border: 2px dashed #e0e0e0;
  border-radius: 12px;
  background: #fafafa;
  overflow: hidden;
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
</style>
