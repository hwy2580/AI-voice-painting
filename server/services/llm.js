const OpenAI = require('openai');
const { getLLMConfig } = require('./config');

const INTENT_SYSTEM_PROMPT = `你是一个绘图助手的意图分析器。用户会通过语音告诉你他们想画什么。

你的任务：
1. 理解用户想画什么
2. 优化用户的描述为更好的绘图提示词
3. 判断使用 SVG 还是文生图方式

判断规则：
- SVG 适合：简单图形、图标、几何形状、简单插画
- 文生图适合：复杂场景、写实风格、细节丰富的画面

返回 JSON 格式：
{
  "type": "draw_intent" | "modify" | "cancel" | "chat" | "invalid",
  "intent": "用户意图的简短描述",
  "prompt": "优化后的绘图提示词",
  "method": "svg" | "image",
  "methodReason": "选择该方式的原因",
  "response": "给用户的回复文本"
}

注意：
- 如果用户说"算了"、"取消"、"不要了"等，返回 type: "cancel"
- 如果用户说的是闲聊或无法理解的内容，返回 type: "invalid"
- 只返回 JSON，不要有其他内容`;

async function analyzeIntent(text, conversation = []) {
  const config = getLLMConfig();

  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl || 'https://api.openai.com/v1',
  });

  const messages = [
    { role: 'system', content: INTENT_SYSTEM_PROMPT },
    ...conversation.map(msg => ({
      role: msg.role,
      content: msg.content,
    })),
    { role: 'user', content: text },
  ];

  const response = await client.chat.completions.create({
    model: config.model || 'gpt-4o',
    messages,
    response_format: { type: 'json_object' },
    temperature: 0.3,
  });

  const content = response.choices[0].message.content;

  try {
    return JSON.parse(content);
  } catch (error) {
    console.error('LLM 返回的 JSON 解析失败:', content);
    return {
      type: 'invalid',
      intent: '无法理解',
      prompt: '',
      method: 'svg',
      methodReason: '',
      response: '抱歉，我没有理解你的意思，能再说一遍吗？',
    };
  }
}

module.exports = {
  analyzeIntent,
};
