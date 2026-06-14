<!-- client/src/components/ConfigModal.vue -->
<template>
  <div v-if="visible" class="modal-overlay" @click.self="close">
    <div class="modal-content">
      <div class="modal-header">
        <h2>⚙ 设置</h2>
        <button class="close-btn" @click="close">&times;</button>
      </div>

      <div class="modal-body">
        <!-- ASR 配置 -->
        <section class="config-section">
          <h3>🎤 语音识别 (ASR)</h3>
          <div class="form-group">
            <label>API Key</label>
            <input type="password" v-model="config.asr.serverConfig.apiKey" placeholder="sk-..." />
          </div>
          <div class="form-group">
            <label>识别语言</label>
            <select v-model="config.asr.serverConfig.language">
              <option value="zh">中文</option>
              <option value="en">英文</option>
              <option value="ja">日文</option>
              <option value="ko">韩文</option>
            </select>
          </div>

          <div class="form-group">
            <label>唤醒词（留空则不使用唤醒词模式）</label>
            <input type="text" v-model="config.asr.serverConfig.wakeWord" placeholder="如：小绘小绘" />
            <small class="form-hint">设置后，需要说出唤醒词才能开始识别命令</small>
          </div>
          <div class="form-group" v-if="config.asr.serverConfig.wakeWord">
            <label>停止词（逗号分隔）</label>
            <input type="text" v-model="config.asr.serverConfig.stopWords" placeholder="停止,退出,关闭" />
            <small class="form-hint">说这些词时会自动停止语音监听</small>
          </div>
          <div class="form-group" v-if="config.asr.serverConfig.wakeWord">
            <label>唤醒灵敏度: {{ config.asr.serverConfig.sensitivity || 60 }}%</label>
            <input type="range" v-model.number="config.asr.serverConfig.sensitivity" min="30" max="90" step="5" class="sensitivity-slider" />
            <small class="form-hint">越高越严格，越低越宽松（支持同音字匹配）</small>
          </div>
        </section>

        <!-- TTS 配置 -->
        <section class="config-section">
          <h3>🔊 语音合成 (TTS)</h3>
          <div class="form-group">
            <label>Provider</label>
            <select v-model="config.tts.provider">
              <option value="browser">浏览器</option>
              <option value="server">服务端</option>
            </select>
          </div>

          <template v-if="config.tts.provider === 'server'">
            <div class="form-group">
              <label>API Key</label>
              <input type="password" v-model="config.tts.serverConfig.apiKey" placeholder="sk-..." />
            </div>
            <div class="form-group">
              <label>Base URL (可选)</label>
              <input type="text" v-model="config.tts.serverConfig.baseUrl" placeholder="默认使用 dashscope.aliyuncs.com" />
            </div>
            <div class="form-group">
              <label>音色</label>
              <select v-model="config.tts.serverConfig.voice">
                <optgroup label="👩 女声">
                  <option value="Cherry">Cherry — 阳光友善（默认）</option>
                  <option value="Serena">Serena — 温柔</option>
                  <option value="Momo">Momo — 俏皮可爱</option>
                  <option value="Bunny">Bunny — 萌力小女孩</option>
                  <option value="Mia">Mia — 温柔乖巧</option>
                </optgroup>
                <optgroup label="👨 男声">
                  <option value="Ethan">Ethan — 阳光温暖</option>
                  <option value="Moon">Moon — 潇洒帅气</option>
                  <option value="Kai">Kai — 治愈声线</option>
                  <option value="Mochi">Mochi — 聪明机智</option>
                  <option value="Eldric Sage">Eldric Sage — 沉稳睿智</option>
                </optgroup>
                <optgroup label="🗣 方言特色">
                  <option value="Dylan">Dylan — 北京胡同</option>
                  <option value="Sunny">Sunny — 四川甜妹</option>
                </optgroup>
              </select>
            </div>
          </template>
        </section>

        <!-- LLM 配置 -->
        <section class="config-section">
          <h3>🧠 LLM 配置</h3>
          <div class="form-group">
            <label>Provider</label>
            <select v-model="config.llm.provider">
              <option value="openai">OpenAI</option>
              <option value="anthropic">Anthropic</option>
            </select>
          </div>
          <div class="form-group">
            <label>API Key</label>
            <input type="password" v-model="config.llm.apiKey" placeholder="sk-..." />
          </div>
          <div class="form-group">
            <label>Base URL (可选)</label>
            <input type="text" v-model="config.llm.baseUrl" />
          </div>
          <div class="form-group">
            <label>Model</label>
            <input type="text" v-model="config.llm.model" placeholder="gpt-4o" />
          </div>
        </section>

        <!-- 文生图配置 -->
        <section class="config-section">
          <h3>🖼 文生图配置</h3>
          <div class="form-group">
            <label>Provider</label>
            <select v-model="config.imageGen.provider">
              <option value="agnes">Agnes</option>
              <option value="openai">OpenAI</option>
              <option value="qwen">Qwen</option>
              <option value="zhipu">智谱</option>
            </select>
          </div>
          <div class="form-group">
            <label>API Key</label>
            <input type="password" v-model="config.imageGen.apiKey" placeholder="sk-..." />
          </div>
          <div class="form-group">
            <label>Base URL (可选)</label>
            <input type="text" v-model="config.imageGen.baseUrl" />
          </div>
          <div class="form-group">
            <label>Model</label>
            <input type="text" v-model="config.imageGen.model" />
          </div>
        </section>

        <!-- 交互设置 -->
        <section class="config-section">
          <h3>⚙ 交互设置</h3>
          <div class="form-group">
            <label>确认模式</label>
            <select v-model="config.interaction.confirmMode">
              <option value="always">每次确认</option>
              <option value="first">首次确认</option>
              <option value="never">自动执行</option>
            </select>
          </div>
        </section>
      </div>

      <div class="modal-footer">
        <button class="btn-secondary" @click="resetConfig">重置</button>
        <button class="btn-primary" @click="saveConfig" :disabled="saving">
          {{ saving ? '保存中...' : '保存' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue';
import { fetchConfig, saveConfig as apiSaveConfig } from '../services/api.js';

const props = defineProps({
  visible: Boolean,
});

const emit = defineEmits(['close', 'saved']);

const saving = ref(false);

const defaultConfig = {
  asr: {
    serverConfig: {
      apiKey: '',
      language: 'zh',
      wakeWord: '',
      stopWords: '停止,退出,关闭',
      sensitivity: 60,
    },
  },
  tts: {
    provider: 'browser',
    serverConfig: {
      apiKey: '',
      baseUrl: '',
      voice: 'Cherry',
    },
  },
  llm: {
    provider: 'openai',
    apiKey: '',
    baseUrl: '',
    model: 'gpt-4o',
  },
  imageGen: {
    provider: 'agnes',
    apiKey: '',
    baseUrl: '',
    model: 'agnes-image-2.0-flash',
  },
  interaction: {
    confirmMode: 'always',
  },
};

const config = reactive(JSON.parse(JSON.stringify(defaultConfig)));

onMounted(async () => {
  await loadConfig();
});

async function loadConfig() {
  try {
    const saved = await fetchConfig();
    Object.assign(config.asr, saved.asr || {});
    Object.assign(config.tts, saved.tts || {});
    Object.assign(config.llm, saved.llm || {});
    Object.assign(config.imageGen, saved.imageGen || {});
    Object.assign(config.interaction, saved.interaction || {});
  } catch (error) {
    console.error('加载配置失败:', error);
  }
}

async function saveConfig() {
  saving.value = true;
  try {
    await apiSaveConfig(JSON.parse(JSON.stringify(config)));
    emit('saved');
    close();
  } catch (error) {
    alert('保存失败: ' + error.message);
  } finally {
    saving.value = false;
  }
}

function resetConfig() {
  if (confirm('确定要重置为默认配置吗？')) {
    Object.assign(config, JSON.parse(JSON.stringify(defaultConfig)));
  }
}

function close() {
  emit('close');
}
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(15, 23, 42, 0.4);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  animation: overlayIn 0.2s ease-out;
}

@keyframes overlayIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

.modal-content {
  background: #ffffff;
  border-radius: 16px;
  width: 90%;
  max-width: 600px;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.15);
  animation: modalIn 0.25s ease-out;
}

@keyframes modalIn {
  from { opacity: 0; transform: scale(0.95) translateY(10px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 18px 24px;
  border-bottom: 1px solid #e2e8f0;
}

.modal-header h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: #1e293b;
}

.close-btn {
  background: none;
  border: none;
  font-size: 22px;
  cursor: pointer;
  color: #94a3b8;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.close-btn:hover {
  background: #f1f5f9;
  color: #64748b;
}

.modal-body {
  padding: 24px;
  overflow-y: auto;
  flex: 1;
  scrollbar-width: thin;
  scrollbar-color: #cbd5e1 transparent;
}

.modal-body::-webkit-scrollbar {
  width: 5px;
}

.modal-body::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 3px;
}

.config-section {
  margin-bottom: 28px;
}

.config-section:last-child {
  margin-bottom: 0;
}

.config-section h3 {
  margin: 0 0 14px 0;
  font-size: 15px;
  font-weight: 600;
  color: #1e293b;
  padding-bottom: 8px;
  border-bottom: 1px solid #f1f5f9;
}

.form-group {
  margin-bottom: 14px;
}

.form-group label {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  font-weight: 500;
  color: #475569;
}

.form-group input,
.form-group select {
  width: 100%;
  padding: 10px 14px;
  border: 1.5px solid #e2e8f0;
  border-radius: 10px;
  font-size: 14px;
  color: #1e293b;
  background: #f8f9fa;
  transition: all 0.2s;
  outline: none;
}

.form-group input:focus,
.form-group select:focus {
  border-color: #818cf8;
  background: #fff;
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
}

.form-group input::placeholder {
  color: #94a3b8;
}

.form-hint {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  color: #94a3b8;
}

.sensitivity-slider {
  width: 100%;
  height: 6px;
  -webkit-appearance: none;
  appearance: none;
  background: #e2e8f0;
  border-radius: 3px;
  outline: none;
  padding: 0;
  border: none;
}

.sensitivity-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: linear-gradient(135deg, #6366f1, #4f46e5);
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(99, 102, 241, 0.35);
}

.sensitivity-slider::-moz-range-thumb {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: linear-gradient(135deg, #6366f1, #4f46e5);
  cursor: pointer;
  border: none;
  box-shadow: 0 2px 6px rgba(99, 102, 241, 0.35);
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 16px 24px;
  border-top: 1px solid #e2e8f0;
}

.btn-primary {
  background: linear-gradient(135deg, #6366f1, #4f46e5);
  color: white;
  border: none;
  padding: 10px 24px;
  border-radius: 10px;
  cursor: pointer;
  font-weight: 500;
  font-size: 14px;
  transition: all 0.2s;
  box-shadow: 0 2px 8px rgba(99, 102, 241, 0.3);
}

.btn-primary:hover {
  box-shadow: 0 4px 16px rgba(99, 102, 241, 0.4);
  transform: translateY(-1px);
}

.btn-primary:disabled {
  opacity: 0.5;
  transform: none;
  box-shadow: none;
}

.btn-secondary {
  background: #f1f5f9;
  color: #475569;
  border: 1px solid #e2e8f0;
  padding: 10px 24px;
  border-radius: 10px;
  cursor: pointer;
  font-size: 14px;
  transition: all 0.2s;
}

.btn-secondary:hover {
  background: #e2e8f0;
}
</style>
