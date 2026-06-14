const OpenAI = require('openai');
const { getImageGenConfig } = require('./config');

/**
 * 支持的文生图 Provider 列表
 *
 * openai   — OpenAI DALL-E 系列
 * qwen     — 通义千问（阿里云 DashScope，OpenAI 兼容接口）
 * baidu    — 文心一格（百度，OpenAI 兼容接口）
 * zhipu    — 智谱 CogView（OpenAI 兼容接口）
 * custom   — 任何 OpenAI 兼容的第三方服务
 *
 * 只要接口兼容 OpenAI images.generate 规范，都可以通过配置使用。
 */

/**
 * 生成图片（根据 provider 自动选择调用方式）
 * @param {string} prompt - 绘图描述
 * @returns {Promise<string>} 图片 URL
 */
async function generateImage(prompt) {
  const config = getImageGenConfig();

  if (!config.apiKey) {
    throw new Error('文生图 API Key 未配置，请在 config.json 中设置 imageGen.apiKey');
  }

  const provider = config.provider || 'openai';

  // 统一使用 OpenAI 兼容接口调用
  // 大多数国内外服务（千问、智谱、百度等）都提供 OpenAI 兼容接口
  return await callOpenAICompatible(config, prompt);
}

/**
 * OpenAI 兼容接口调用
 * 适用于：openai、qwen、baidu、zhipu、custom 等
 */
async function callOpenAICompatible(config, prompt) {
  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl || 'https://api.openai.com/v1',
  });

  // 根据 provider 设置默认参数
  const defaults = getProviderDefaults(config.provider || 'openai');

  const response = await client.images.generate({
    model: config.model || defaults.model,
    prompt: prompt,
    n: 1,
    size: config.size || defaults.size,
    quality: config.quality || defaults.quality,
  });

  // 兼容不同 provider 的返回格式
  const imageData = response.data[0];

  // 有些 provider 返回 url，有些返回 b64_json
  if (imageData.url) {
    return imageData.url;
  } else if (imageData.b64_json) {
    // 转换为 data URL
    return `data:image/png;base64,${imageData.b64_json}`;
  }

  throw new Error('文生图 API 返回格式异常');
}

/**
 * 获取各 provider 的默认配置
 */
function getProviderDefaults(provider) {
  const defaults = {
    openai: {
      model: 'dall-e-3',
      size: '1024x1024',
      quality: 'standard',
    },
    qwen: {
      model: 'wanx-v1',
      size: '1024*1024',
      quality: 'standard',
    },
    baidu: {
      model: 'wenxin-yige',
      size: '1024x1024',
      quality: 'standard',
    },
    zhipu: {
      model: 'cogview-3',
      size: '1024x1024',
      quality: 'standard',
    },
    custom: {
      model: 'your-model-name',
      size: '1024x1024',
      quality: 'standard',
    },
  };

  return defaults[provider] || defaults.custom;
}

module.exports = {
  generateImage,
};
