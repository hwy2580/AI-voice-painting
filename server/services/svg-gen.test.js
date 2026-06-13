const { generateSVG } = require('./svg-gen');

async function testGenerateSVG() {
  console.log('Testing generateSVG...');

  const result = await generateSVG('一个红色的太阳');

  console.assert(typeof result === 'string', 'result should be string');
  console.assert(result.includes('<svg'), 'result should contain <svg');
  console.assert(result.includes('</svg>'), 'result should contain </svg>');
  console.assert(result.includes('viewBox'), 'result should contain viewBox');

  console.log('✓ generateSVG test passed');
  console.log('SVG length:', result.length);
}

async function runTests() {
  try {
    await testGenerateSVG();
    console.log('\n✓ All tests passed');
  } catch (error) {
    console.error('\n✗ Test failed:', error.message);
    process.exit(1);
  }
}

runTests();
