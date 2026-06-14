const { getTTSConfig } = require('../config');

const providers = {
  openai: require('./openai'),
};

// 可选加载 qwen provider（可能尚未实现）
try {
  providers.qwen = require('./qwen');
} catch (e) { /* qwen provider not yet available */ }

async function synthesize(text) {
  const config = getTTSConfig();

  if (!config.apiKey) {
    throw new Error('TTS API Key 未配置，请在 config.json 中设置 tts.serverConfig.apiKey');
  }

  const providerName = config.provider || 'qwen';
  const provider = providers[providerName];

  if (!provider) {
    throw new Error(`不支持的 TTS Provider: ${providerName}，支持: ${Object.keys(providers).join(', ')}`);
  }

  return await provider.synthesize(text, config);
}

module.exports = { synthesize };
