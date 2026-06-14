const { getASRConfig } = require('../config');

const providers = {
  openai: require('./openai'),
};

// 可选加载 qwen provider（可能尚未实现）
try {
  providers.qwen = require('./qwen');
} catch (e) { /* qwen provider not yet available */ }

async function transcribe(audioBuffer) {
  const config = getASRConfig();

  if (!config.apiKey) {
    throw new Error('ASR API Key 未配置，请在 config.json 中设置 asr.serverConfig.apiKey');
  }

  const providerName = config.provider || 'openai';
  const provider = providers[providerName];

  if (!provider) {
    throw new Error(`不支持的 ASR Provider: ${providerName}，支持: ${Object.keys(providers).join(', ')}`);
  }

  return await provider.transcribe(audioBuffer, config);
}

module.exports = { transcribe };
