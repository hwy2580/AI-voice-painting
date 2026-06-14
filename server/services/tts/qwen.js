const https = require('https');
const http = require('http');

/**
 * Qwen TTS Provider
 * 使用 qwen3-tts-flash 模型通过 HTTP REST API（非实时）
 * 文档: https://platform.qianwenai.com/docs/speech/non-realtime-streaming
 * @param {string} text - 要合成的文本
 * @param {Object} config - { apiKey, baseUrl, model, voice }
 * @returns {Promise<Buffer>} - 音频数据
 */
async function synthesize(text, config) {
  const apiKey = config.apiKey;
  const model = config.model || 'qwen3-tts-flash';
  const voice = config.voice || 'Cherry';

  const postData = JSON.stringify({
    model: model,
    input: {
      text: text,
      voice: voice,
      language_type: 'Chinese'
    }
  });

  const baseUrl = config.baseUrl || 'https://dashscope.aliyuncs.com';
  const url = new URL('/api/v1/services/aigc/multimodal-generation/generation', baseUrl);

  return new Promise((resolve, reject) => {
    const options = {
      hostname: url.hostname,
      port: url.port || 443,
      path: url.pathname,
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    };

    const protocol = url.protocol === 'https:' ? https : http;

    const req = protocol.request(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          const result = JSON.parse(data);

          if (res.statusCode !== 200) {
            const errMsg = result.message || result.error?.message || JSON.stringify(result);
            reject(new Error(`TTS API error (${res.statusCode}): ${errMsg}`));
            return;
          }

          // 非流式返回，获取音频 URL 并下载
          const audioUrl = result.output?.audio?.url;
          if (audioUrl) {
            // 下载音频文件
            downloadAudio(audioUrl)
              .then(buffer => resolve(buffer))
              .catch(err => reject(err));
          } else {
            // 如果返回的是 base64 数据
            const audioData = result.output?.audio?.data;
            if (audioData) {
              const buffer = Buffer.from(audioData, 'base64');
              resolve(buffer);
            } else {
              reject(new Error('TTS API: 未返回音频数据'));
            }
          }
        } catch (e) {
          reject(new Error(`TTS API 解析错误: ${e.message}`));
        }
      });
    });

    req.on('error', (e) => {
      reject(new Error(`TTS API 请求错误: ${e.message}`));
    });

    req.write(postData);
    req.end();
  });
}

/**
 * 下载音频文件
 * @param {string} url - 音频文件 URL
 * @returns {Promise<Buffer>}
 */
function downloadAudio(url) {
  return new Promise((resolve, reject) => {
    const protocol = url.startsWith('https:') ? https : http;

    protocol.get(url, (res) => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        // 跟随重定向
        downloadAudio(res.headers.location)
          .then(buffer => resolve(buffer))
          .catch(err => reject(err));
        return;
      }

      const chunks = [];
      res.on('data', (chunk) => {
        chunks.push(chunk);
      });

      res.on('end', () => {
        resolve(Buffer.concat(chunks));
      });

      res.on('error', (err) => {
        reject(new Error(`下载音频失败: ${err.message}`));
      });
    }).on('error', (err) => {
      reject(new Error(`下载音频请求失败: ${err.message}`));
    });
  });
}

module.exports = { synthesize };
