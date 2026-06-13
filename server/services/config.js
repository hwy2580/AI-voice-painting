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

module.exports = {
  loadConfig,
  getLLMConfig,
};
