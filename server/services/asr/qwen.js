const fs = require('fs');
const path = require('path');
const os = require('os');

/**
 * Qwen ASR Provider (OpenAI 兼容格式)
 * @param {Buffer} audioBuffer - 音频数据
 * @param {Object} config - { apiKey, baseUrl, model, language }
 * @returns {Promise<{text: string, confidence: number}>}
 */
async function transcribe(audioBuffer, config) {
  const OpenAI = require('openai');

  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl || 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  });

  const tmpDir = os.tmpdir();
  const tmpFile = path.join(tmpDir, `asr-${Date.now()}.webm`);
  fs.writeFileSync(tmpFile, audioBuffer);

  try {
    const response = await client.audio.transcriptions.create({
      file: fs.createReadStream(tmpFile),
      model: config.model || 'qwen3-asr-flash-realtime',
      language: config.language || 'zh',
    });

    return {
      text: response.text,
      confidence: 1.0,
    };
  } finally {
    try { fs.unlinkSync(tmpFile); } catch (e) { /* ignore */ }
  }
}

module.exports = { transcribe };
