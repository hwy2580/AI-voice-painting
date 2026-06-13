const { analyzeIntent } = require('./llm');

async function testAnalyzeIntent() {
  console.log('Testing analyzeIntent...');

  const result = await analyzeIntent('画一个红色的太阳');

  console.assert(result.type === 'draw_intent', 'type should be draw_intent');
  console.assert(typeof result.intent === 'string', 'intent should be string');
  console.assert(typeof result.prompt === 'string', 'prompt should be string');
  console.assert(['svg', 'image'].includes(result.method), 'method should be svg or image');
  console.assert(typeof result.response === 'string', 'response should be string');

  console.log('✓ analyzeIntent test passed');
  console.log('Result:', JSON.stringify(result, null, 2));
}

async function testCancelIntent() {
  console.log('Testing cancel intent...');

  const result = await analyzeIntent('算了');

  console.assert(result.type === 'cancel', 'type should be cancel');

  console.log('✓ cancel intent test passed');
}

async function runTests() {
  try {
    await testAnalyzeIntent();
    await testCancelIntent();
    console.log('\n✓ All tests passed');
  } catch (error) {
    console.error('\n✗ Test failed:', error.message);
    process.exit(1);
  }
}

runTests();
