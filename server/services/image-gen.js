const OpenAI = require('openai');
const { getImageGenConfig } = require('./config');

/**
 * 文生图
 * @param {string} prompt - 绘图描述
 * @returns {Promise<string>} 图片 URL
 */
async function generateImage(prompt) {
  const config = getImageGenConfig();

  if (!config.apiKey) {
    throw new Error('文生图 API Key 未配置，请在 config.json 中设置 imageGen.apiKey');
  }

  return await callImageAPI(config, prompt);
}

/**
 * 图生图（基于原图进行编辑）
 * @param {string} prompt - 编辑描述
 * @param {string|string[]} images - 原图 URL 或 URL 数组
 * @returns {Promise<string>} 图片 URL
 */
async function generateImageFromImage(prompt, images) {
  const config = getImageGenConfig();

  if (!config.apiKey) {
    throw new Error('文生图 API Key 未配置，请在 config.json 中设置 imageGen.apiKey');
  }

  // 统一为数组格式
  const imageArray = Array.isArray(images) ? images : [images];

  return await callImageAPI(config, prompt, imageArray);
}

/**
 * 调用图片生成 API
 * @param {Object} config - 配置
 * @param {string} prompt - 提示词
 * @param {string[]} [images] - 输入图片数组（图生图时使用）
 */
async function callImageAPI(config, prompt, images = null) {
  const provider = config.provider || 'openai';

  // Agnes 特殊处理
  if (provider === 'agnes') {
    return await callAgnesAPI(config, prompt, images);
  }

  // 其他 provider 使用 OpenAI 兼容接口
  return await callOpenAICompatible(config, prompt, images);
}

/**
 * Agnes API 调用（支持文生图和图生图）
 */
async function callAgnesAPI(config, prompt, images = null) {
  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl || 'https://apihub.agnes-ai.com/v1',
  });

  const requestBody = {
    model: config.model || 'agnes-image-2.0-flash',
    prompt: prompt,
    size: config.size || '1024x1024',
    extra_body: {
      response_format: 'url',
    },
  };

  // 图生图：传入图片数组
  if (images && images.length > 0) {
    requestBody.extra_body.image = images;
  }

  const response = await client.images.generate(requestBody);

  const imageData = response.data[0];
  if (imageData.url) {
    return imageData.url;
  } else if (imageData.b64_json) {
    return `data:image/png;base64,${imageData.b64_json}`;
  }

  throw new Error('Agnes API 返回格式异常');
}

/**
 * OpenAI 兼容接口调用
 */
async function callOpenAICompatible(config, prompt, images = null) {
  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl || 'https://api.openai.com/v1',
  });

  const defaults = getProviderDefaults(config.provider || 'openai');

  const requestBody = {
    model: config.model || defaults.model,
    prompt: prompt,
    n: 1,
    size: config.size || defaults.size,
  };

  // 图生图：部分 provider 支持 image 参数
  if (images && images.length > 0) {
    requestBody.image = images;
  }

  const response = await client.images.generate(requestBody);

  const imageData = response.data[0];
  if (imageData.url) {
    return imageData.url;
  } else if (imageData.b64_json) {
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
    },
    agnes: {
      model: 'agnes-image-2.0-flash',
      size: '1024x1024',
    },
    qwen: {
      model: 'wanx-v1',
      size: '1024*1024',
    },
    baidu: {
      model: 'wenxin-yige',
      size: '1024x1024',
    },
    zhipu: {
      model: 'cogview-3',
      size: '1024x1024',
    },
    custom: {
      model: 'your-model-name',
      size: '1024x1024',
    },
  };

  return defaults[provider] || defaults.custom;
}

module.exports = {
  generateImage,
  generateImageFromImage,
};
