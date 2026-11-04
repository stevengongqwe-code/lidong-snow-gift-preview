import assert from 'node:assert/strict';

import {
  sanitizeText,
  parseShareParams,
  buildShareUrl,
  validateGiftStyle,
  validateRole,
  isLocalDevOrigin,
  ROLE_OPTIONS,
  PRESET_BLESSINGS,
  LIMITS,
} from '../src/utils/shareParams.ts';

console.log('Running V3 automated test suite for shareParams, recipient roles & security boundaries...');

// 1. Ultra-long Chinese string truncation
const longChinese = '立冬快乐万事胜意'.repeat(50); // 400 chars
const cleanName = sanitizeText(longChinese, LIMITS.MAX_NAME_LEN);
assert.equal(Array.from(cleanName).length, LIMITS.MAX_NAME_LEN, 'Name should be truncated to MAX_NAME_LEN');

const cleanMsg = sanitizeText(longChinese, LIMITS.MAX_MSG_LEN);
assert.equal(Array.from(cleanMsg).length, LIMITS.MAX_MSG_LEN, 'Message should be truncated to MAX_MSG_LEN');

// 2. Emoji & surrogate pair safety
const emojiStr = '❄️🧣🍵立冬安康🎉🌟'.repeat(3);
const cleanEmoji = sanitizeText(emojiStr, 12);
assert.equal(Array.from(cleanEmoji).length, 12, 'Emoji code points should not be split in the middle of surrogate pairs');

// 3. XSS & dangerous character filtering
const xssVector = '<script>alert("xss")</script>javascript:void(0)`data:text/html`\\u0000\u202E阿宁';
const sanitizedXss = sanitizeText(xssVector, LIMITS.MAX_NAME_LEN);
assert.equal(sanitizedXss.includes('<'), false, 'Should strip <');
assert.equal(sanitizedXss.includes('>'), false, 'Should strip >');
assert.equal(sanitizedXss.includes('`'), false, 'Should strip backtick');
assert.equal(sanitizedXss.toLowerCase().includes('javascript:'), false, 'Should strip javascript:');
assert.equal(sanitizedXss.toLowerCase().includes('data:'), false, 'Should strip data:');
assert.equal(sanitizedXss.includes('\u202E'), false, 'Should strip bidi override char');

// 4. Empty & whitespace-only inputs fallback to friend defaults
assert.equal(sanitizeText('   \n\t\r  ', LIMITS.MAX_NAME_LEN), '', 'Whitespace-only input should become empty string');
const fallbackParams = parseShareParams('?view=card&to=%20%20&from=&msg=');
assert.ok(fallbackParams, 'Should return valid payload for ?view=card');
assert.equal(fallbackParams.to, '远方的朋友', 'Empty to should fallback safely to friend default');
assert.equal(fallbackParams.from, '惦记你的朋友', 'Empty from should fallback safely to friend default');
assert.equal(fallbackParams.role, 'friend', 'Default role should be friend');
assert.ok(fallbackParams.msg.length > 0, 'Empty msg should fallback to preset');

// 5. Invalid URL, invalid gift & invalid role parameter
assert.equal(parseShareParams(''), null, 'Root URL without params should return null (Creator mode)');
assert.equal(validateGiftStyle('hacked_style'), 'stove', 'Invalid gift style should fallback to stove');
assert.equal(validateRole('invalid_role'), 'friend', 'Invalid role should fallback to friend');

// 6. Round-trip buildShareUrl -> parseShareParams
const BuiltUrl = buildShareUrl(
  {
    to: '阿宁🍵',
    from: '老陈',
    msg: '秋将尽，冬又来，立冬记得喝碗热汤。',
    gift: 'stove',
    role: 'friend',
  },
  'https://example.com/'
);
const parsedBack = parseShareParams(new URL(BuiltUrl).search);
assert.deepEqual(parsedBack, {
  to: '阿宁🍵',
  from: '老陈',
  msg: '秋将尽，冬又来，立冬记得喝碗热汤。',
  gift: 'stove',
  role: 'friend',
});

// 7. Localhost origin detection
assert.equal(isLocalDevOrigin('127.0.0.1'), true);
assert.equal(isLocalDevOrigin('localhost'), true);
assert.equal(isLocalDevOrigin('bless.example.com'), false);

// 8. V3 Emotional Positioning: 3 roles (friend default, family, crush) & zero couple clichés
assert.equal(ROLE_OPTIONS.length, 3, 'Should provide 3 recipient role options');
assert.equal(ROLE_OPTIONS[0].id, 'friend', 'Default role option must be friend');
assert.equal(PRESET_BLESSINGS[0].role, 'friend', 'Default preset must belong to friend role');
for (const preset of PRESET_BLESSINGS) {
  assert.equal(preset.text.includes('偏爱'), false, 'Preset should not contain cliché 偏爱');
  assert.equal(preset.text.includes('只属于你'), false, 'Preset should not contain cliché 只属于你');
  assert.equal(preset.text.includes('爱你'), false, 'Preset should not contain cliché 爱你');
}

console.log('✓ All 8 security, boundary, role-positioning, and share-link roundtrip tests PASSED!');
