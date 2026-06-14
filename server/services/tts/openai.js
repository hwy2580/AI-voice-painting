/**
 * OpenAI TTS Provider
 * @param {string} text - 要合成的文本
 * @param {Object} config - { apiKey, baseUrl, model, voice }
 * @returns {Promise<Buffer>} - 音频数据
 */
async function synthesize(text, config) {
  const OpenAI = require('openai');

  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl || 'https://api.openai.com/v1',
  });

  const response = await client.audio.speech.create({
    model: config.model || 'tts-1',
    voice: config.voice || 'alloy',
    input: text,
    response_format: 'mp3',
  });

  const buffer = Buffer.from(await response.arrayBuffer());
  return buffer;
}

module.exports = { synthesize };
