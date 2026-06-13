const OpenAI = require('openai');
const { getLLMConfig } = require('./config');

const SVG_SYSTEM_PROMPT = `你是一个 SVG 代码生成器。根据用户的描述生成 SVG 代码。

要求：
1. 只返回 <svg>...</svg> 标签，不要其他内容
2. 使用 viewBox 属性确保可缩放
3. 颜色要美观，适合展示
4. 尽量简洁但要表达清楚
5. 确保 SVG 代码是有效的、可渲染的

只返回 SVG 代码，不要有其他内容。`;

async function generateSVG(prompt) {
  const config = getLLMConfig();

  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseUrl || 'https://api.openai.com/v1',
  });

  const response = await client.chat.completions.create({
    model: config.model || 'gpt-4o',
    messages: [
      { role: 'system', content: SVG_SYSTEM_PROMPT },
      { role: 'user', content: prompt },
    ],
    temperature: 0.7,
  });

  const content = response.choices[0].message.content;

  const svgMatch = content.match(/<svg[\s\S]*<\/svg>/i);
  if (svgMatch) {
    return svgMatch[0];
  }

  if (content.trim().startsWith('<svg')) {
    return content.trim();
  }

  throw new Error('LLM 未能生成有效的 SVG 代码');
}

module.exports = {
  generateSVG,
};
