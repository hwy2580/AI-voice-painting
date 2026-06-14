const { getASRConfig } = require('../config');

const providers = {
  qwen: require('./qwen'),
};

async function transcribe(audioBuffer) {
  const config = getASRConfig();

  if (!config.apiKey) {
    throw new Error('ASR API Key 未配置，请在 config.json 中设置 asr.serverConfig.apiKey');
  }

  const providerName = config.provider || 'qwen';
  const provider = providers[providerName];

  if (!provider) {
    throw new Error(`不支持的 ASR Provider: ${providerName}，支持: ${Object.keys(providers).join(', ')}`);
  }

  return await provider.transcribe(audioBuffer, config);
}

module.exports = { transcribe };
