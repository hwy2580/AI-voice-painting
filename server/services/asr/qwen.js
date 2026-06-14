const fs = require('fs');
const path = require('path');
const os = require('os');

/**
 * Qwen ASR Provider
 * 使用 qwen3-asr-flash 模型通过 OpenAI 兼容的 chat completions API
 * 文档: https://platform.qianwenai.com/docs/speech/speech-to-text
 * @param {Buffer} audioBuffer - 音频数据
 * @param {Object} config - { apiKey, baseUrl, model }
 * @returns {Promise<{text: string, confidence: number}>}
 */
async function transcribe(audioBuffer, config) {
  const OpenAI = require('openai');

  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl || 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  });

  // 将音频 buffer 转为 base64 data URI
  const base64Audio = audioBuffer.toString('base64');
  const dataUri = `data:audio/webm;base64,${base64Audio}`;

  // 使用 chat completions API 进行语音识别
  const response = await client.chat.completions.create({
    model: config.model || 'qwen3-asr-flash',
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'input_audio',
            input_audio: {
              data: dataUri
            }
          }
        ]
      }
    ],
    stream: false,
    extra_body: {
      asr_options: {
        enable_itn: false
      }
    }
  });

  const text = response.choices[0]?.message?.content || '';
  return { text, confidence: 1.0 };
}

module.exports = { transcribe };
