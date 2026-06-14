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
            <label>Provider</label>
            <select v-model="config.asr.provider">
              <option value="browser">浏览器</option>
              <option value="server">服务端</option>
            </select>
          </div>

          <template v-if="config.asr.provider === 'server'">
            <div class="form-group">
              <label>Server Provider</label>
              <select v-model="config.asr.serverConfig.provider">
                <option value="openai">OpenAI Whisper</option>
                <option value="qwen">Qwen</option>
              </select>
            </div>
            <div class="form-group">
              <label>API Key</label>
              <input type="password" v-model="config.asr.serverConfig.apiKey" placeholder="sk-..." />
            </div>
            <div class="form-group">
              <label>Base URL (可选)</label>
              <input type="text" v-model="config.asr.serverConfig.baseUrl" placeholder="默认使用 provider 官方地址" />
            </div>
            <div class="form-group">
              <label>Model</label>
              <select v-if="config.asr.serverConfig.provider === 'qwen'" v-model="config.asr.serverConfig.model">
                <option value="qwen3-asr-flash-realtime">qwen3-asr-flash-realtime（多语言实时转录）</option>
                <option value="fun-asr-realtime">fun-asr-realtime（实时转录，支持热词）</option>
                <option value="fun-asr">fun-asr（批量转录，支持说话人分离）</option>
              </select>
              <input v-else type="text" v-model="config.asr.serverConfig.model" placeholder="whisper-1" />
            </div>
          </template>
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
              <label>Server Provider</label>
              <select v-model="config.tts.serverConfig.provider">
                <option value="qwen">Qwen</option>
                <option value="openai">OpenAI</option>
              </select>
            </div>
            <div class="form-group">
              <label>API Key</label>
              <input type="password" v-model="config.tts.serverConfig.apiKey" placeholder="sk-..." />
            </div>
            <div class="form-group">
              <label>Base URL (可选)</label>
              <input type="text" v-model="config.tts.serverConfig.baseUrl" placeholder="默认使用 provider 官方地址" />
            </div>
            <div class="form-group">
              <label>Model</label>
              <select v-if="config.tts.serverConfig.provider === 'qwen'" v-model="config.tts.serverConfig.model">
                <option value="cosyvoice-v3-plus">cosyvoice-v3-plus（高品质，丰富音色库）</option>
                <option value="qwen3-tts-instruct-flash">qwen3-tts-instruct-flash（指令控制语速、情感）</option>
              </select>
              <input v-else type="text" v-model="config.tts.serverConfig.model" placeholder="tts-1" />
            </div>
            <div class="form-group">
              <label>Voice</label>
              <input type="text" v-model="config.tts.serverConfig.voice" placeholder="longxiaochun" />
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
    provider: 'browser',
    serverConfig: {
      provider: 'openai',
      apiKey: '',
      baseUrl: '',
      model: 'whisper-1',
      language: 'zh-CN',
    },
  },
  tts: {
    provider: 'browser',
    serverConfig: {
      provider: 'qwen',
      apiKey: '',
      baseUrl: '',
      model: 'cosyvoice-v3-plus',
      voice: 'longxiaochun',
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
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  background: white;
  border-radius: 12px;
  width: 90%;
  max-width: 600px;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid #eee;
}

.modal-header h2 {
  margin: 0;
  font-size: 18px;
}

.close-btn {
  background: none;
  border: none;
  font-size: 24px;
  cursor: pointer;
  color: #666;
}

.modal-body {
  padding: 20px;
  overflow-y: auto;
  flex: 1;
}

.config-section {
  margin-bottom: 24px;
}

.config-section h3 {
  margin: 0 0 12px 0;
  font-size: 15px;
  color: #333;
}

.form-group {
  margin-bottom: 12px;
}

.form-group label {
  display: block;
  margin-bottom: 4px;
  font-size: 13px;
  color: #666;
}

.form-group input,
.form-group select {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 14px;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 16px 20px;
  border-top: 1px solid #eee;
}

.btn-primary {
  background: #4f46e5;
  color: white;
  border: none;
  padding: 8px 20px;
  border-radius: 6px;
  cursor: pointer;
}

.btn-primary:disabled {
  opacity: 0.5;
}

.btn-secondary {
  background: #f3f4f6;
  border: none;
  padding: 8px 20px;
  border-radius: 6px;
  cursor: pointer;
}
</style>
