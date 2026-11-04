import assert from 'node:assert/strict';

// Pure JS mirror of shareParams logic or dynamic import after tsc
import {
  sanitizeText,
  parseShareParams,
  buildShareUrl,
  validateGiftStyle,
  isLocalDevOrigin,
  LIMITS,
} from '../src/utils/shareParams.ts';

console.log('Running automated test suite for shareParams & security boundaries...');

// 1. Ultra-long Chinese string truncation
const longChinese = '立冬快乐万事胜意'.repeat(50); // 400 chars
const cleanName = sanitizeText(longChinese, LIMITS.MAX_NAME_LEN);
assert.equal(Array.from(cleanName).length, LIMITS.MAX_NAME_LEN, 'Name should be truncated to MAX_NAME_LEN');

const cleanMsg = sanitizeText(longChinese, LIMITS.MAX_MSG_LEN);
assert.equal(Array.from(cleanMsg).length, LIMITS.MAX_MSG_LEN, 'Message should be truncated to MAX_MSG_LEN');

// 2. Emoji & surrogate pair safety
const emojiStr = '❄️🧣❤️立冬快乐🎉🌟'.repeat(3);
const cleanEmoji = sanitizeText(emojiStr, 12);
assert.equal(Array.from(cleanEmoji).length, 12, 'Emoji code points should not be split in the middle of surrogate pairs');

// 3. XSS & dangerous character filtering
const xssVector = '<script>alert("xss")</script>javascript:void(0)`data:text/html`\\u0000\u202E林知夏';
const sanitizedXss = sanitizeText(xssVector, LIMITS.MAX_NAME_LEN);
assert.equal(sanitizedXss.includes('<'), false, 'Should strip <');
assert.equal(sanitizedXss.includes('>'), false, 'Should strip >');
assert.equal(sanitizedXss.includes('`'), false, 'Should strip backtick');
assert.equal(sanitizedXss.toLowerCase().includes('javascript:'), false, 'Should strip javascript:');
assert.equal(sanitizedXss.toLowerCase().includes('data:'), false, 'Should strip data:');
assert.equal(sanitizedXss.includes('\u202E'), false, 'Should strip bidi override char');

// 4. Empty & whitespace-only inputs
assert.equal(sanitizeText('   \n\t\r  ', LIMITS.MAX_NAME_LEN), '', 'Whitespace-only input should become empty string');
const fallbackParams = parseShareParams('?view=card&to=%20%20&from=&msg=');
assert.ok(fallbackParams, 'Should return valid payload for ?view=card');
assert.equal(fallbackParams.to, '重要的人', 'Empty to should fallback safely');
assert.equal(fallbackParams.from, '惦记你的人', 'Empty from should fallback safely');
assert.ok(fallbackParams.msg.length > 0, 'Empty msg should fallback to preset');

// 5. Invalid URL & invalid gift parameter
assert.equal(parseShareParams(''), null, 'Root URL without params should return null (Creator mode)');
assert.equal(validateGiftStyle('hacked_style'), 'stove', 'Invalid gift style should fallback to stove');

// 6. Round-trip buildShareUrl -> parseShareParams
const BuiltUrl = buildShareUrl(
  {
    to: '林知夏❄️',
    from: '沈秋白',
    msg: '立冬这天，第一个想到的人是你。',
    gift: 'globe',
  },
  'https://example.com/'
);
const parsedBack = parseShareParams(new URL(BuiltUrl).search);
assert.deepEqual(parsedBack, {
  to: '林知夏❄️',
  from: '沈秋白',
  msg: '立冬这天，第一个想到的人是你。',
  gift: 'globe',
});

// 7. Localhost origin detection
assert.equal(isLocalDevOrigin('127.0.0.1'), true);
assert.equal(isLocalDevOrigin('localhost'), true);
assert.equal(isLocalDevOrigin('bless.example.com'), false);

console.log('✓ All 7 security, boundary, and share-link roundtrip tests PASSED!');
