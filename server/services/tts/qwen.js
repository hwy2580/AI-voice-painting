/**
 * Qwen TTS Provider (OpenAI 兼容格式)
 * @param {string} text - 要合成的文本
 * @param {Object} config - { apiKey, baseUrl, model, voice }
 * @returns {Promise<Buffer>} - 音频数据
 */
async function synthesize(text, config) {
  const OpenAI = require('openai');

  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl || 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  });

  const response = await client.audio.speech.create({
    model: config.model || 'cosyvoice-v3-plus',
    voice: config.voice || 'longxiaochun',
    input: text,
    response_format: 'mp3',
  });

  const buffer = Buffer.from(await response.arrayBuffer());
  return buffer;
}

module.exports = { synthesize };
