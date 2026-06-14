const fs = require('fs');
const path = require('path');

const CONFIG_PATH = path.join(__dirname, '../config.json');
const EXAMPLE_PATH = path.join(__dirname, '../config.example.json');

function loadConfig() {
  const configPath = fs.existsSync(CONFIG_PATH) ? CONFIG_PATH : EXAMPLE_PATH;

  if (!fs.existsSync(configPath)) {
    throw new Error('配置文件不存在，请复制 config.example.json 为 config.json 并填入 API Key');
  }

  const configData = fs.readFileSync(configPath, 'utf-8');
  return JSON.parse(configData);
}

function getLLMConfig() {
  const config = loadConfig();
  return config.llm || {};
}

function getImageGenConfig() {
  const config = loadConfig();
  // 如果没有单独的 imageGen 配置，回退到 LLM 配置
  return config.imageGen || {
    apiKey: config.llm?.apiKey,
    baseUrl: config.llm?.baseUrl,
    model: 'dall-e-3',
  };
}

function getASRConfig() {
  const config = loadConfig();
  return config.asr?.serverConfig || {};
}

function getTTSConfig() {
  const config = loadConfig();
  return config.tts?.serverConfig || {};
}

module.exports = {
  loadConfig,
  getLLMConfig,
  getImageGenConfig,
  getASRConfig,
  getTTSConfig,
};
