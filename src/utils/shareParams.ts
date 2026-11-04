export type RecipientRoleId = 'friend' | 'family' | 'crush';
export type GiftStyleId = 'stove' | 'globe' | 'fortune';

export interface BlessingPayload {
  to: string;
  from: string;
  msg: string;
  gift: GiftStyleId;
  role?: RecipientRoleId;
}

export interface PresetBlessing {
  id: string;
  role: RecipientRoleId;
  roleLabel: string;
  roleDesc: string;
  label: string;
  text: string;
  gift: GiftStyleId;
}

export const ROLE_OPTIONS: Array<{
  id: RecipientRoleId;
  title: string;
  subtitle: string;
  defaultToPlaceholder: string;
}> = [
  {
    id: 'friend',
    title: '送给朋友',
    subtitle: '自然、有趣、温暖',
    defaultToPlaceholder: '例如：阿宁 / 老陈 / 小林',
  },
  {
    id: 'family',
    title: '送给家人',
    subtitle: '关心身体、提醒保暖',
    defaultToPlaceholder: '例如：爸妈 / 外婆 / 姐姐',
  },
  {
    id: 'crush',
    title: '送给喜欢的人',
    subtitle: '含蓄、真诚、不油腻',
    defaultToPlaceholder: '例如：林知夏 / 那个名字',
  },
];

export const PRESET_BLESSINGS: PresetBlessing[] = [
  {
    id: 'friend-tea',
    role: 'friend',
    roleLabel: '送给朋友',
    roleDesc: '自然、有趣、温暖',
    label: '温茶叙旧',
    text: '秋风收起行囊，立冬准时登场。给远方的老友捎去一盏温茶，愿你这个冬天：衣裳常暖，碗中有热汤，日子有趣也有光。',
    gift: 'stove',
  },
  {
    id: 'friend-joy',
    role: 'friend',
    roleLabel: '送给朋友',
    roleDesc: '自然、有趣、温暖',
    label: '吃饺子啦',
    text: '今日立冬，宜吃热腾腾的饺子，宜把秋天的烦恼统统翻篇。愿你冬日睡眠充足，钱包鼓鼓，万事顺遂，立冬安康！',
    gift: 'fortune',
  },
  {
    id: 'family-warm',
    role: 'family',
    roleLabel: '送给家人',
    roleDesc: '关心身体、提醒保暖',
    label: '添衣安康',
    text: '今日立冬，天气转寒。出门记得添件厚衣，早晚多喝热汤。愿新冬三餐温暖，身体康健，岁暮天寒里平平安安。',
    gift: 'stove',
  },
  {
    id: 'family-peace',
    role: 'family',
    roleLabel: '送给家人',
    roleDesc: '关心身体、提醒保暖',
    label: '家人顺遂',
    text: '一叶知秋去，一霜迎冬来。最牵挂的始终是家人的冷暖，愿这个冬天屋内常暖，笑语常在，四季平安顺遂。',
    gift: 'fortune',
  },
  {
    id: 'crush-sincere',
    role: 'crush',
    roleLabel: '送给喜欢的人',
    roleDesc: '含蓄、真诚、不油腻',
    label: '初冬想起你',
    text: '初冬的第一场霜落下时，刚好想起你。窗外风冷，愿你身边常有暖意；若有机会，这个冬天想约你一起喝杯热茶。',
    gift: 'globe',
  },
  {
    id: 'crush-gentle',
    role: 'crush',
    roleLabel: '送给喜欢的人',
    roleDesc: '含蓄、真诚、不油腻',
    label: '顺问冬安',
    text: '秋将尽，冬又来。不善言辞，便借立冬捎去一句问候：愿你眉目舒展，冬日不冷，走过的每一步都有温暖相伴。',
    gift: 'stove',
  },
];

export const SEASONAL_AMBIENT_WORDS: string[] = [
  '霜落初冬',
  '人间有暖',
  '秋将尽 冬又来',
  '一盏热茶',
  '冬夜暖灯',
  '天寒添衣',
  '立冬安康',
  '三餐温暖',
  '岁暮常安',
  '万物始藏',
  '顺问冬安',
  '平安顺遂',
];

const MAX_NAME_LEN = 20;
const MAX_MSG_LEN = 140;

/**
 * Strictly sanitize user text input:
 * - Strip control chars, zero-width spoofing chars, HTML brackets, backticks
 * - Remove dangerous URI schemes
 * - Collapse excessive newlines/spaces and cap character count (Emoji-safe via Array.from)
 */
export function sanitizeText(raw: string | null | undefined, maxLength: number): string {
  if (!raw || typeof raw !== 'string') return '';
  const cleaned = raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E]/g, '')
    .replace(/[<>`\\]/g, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/data\s*:/gi, '')
    .replace(/vbscript\s*:/gi, '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const codePoints = Array.from(cleaned);
  return codePoints.slice(0, maxLength).join('');
}

export function validateGiftStyle(raw: string | null | undefined): GiftStyleId {
  if (raw === 'stove' || raw === 'globe' || raw === 'fortune') {
    return raw;
  }
  return 'stove';
}

export function validateRole(raw: string | null | undefined): RecipientRoleId {
  if (raw === 'friend' || raw === 'family' || raw === 'crush') {
    return raw;
  }
  return 'friend';
}

/**
 * Parse and validate URL query parameters safely.
 * Preserves full compatibility with existing share links (?view=card&to=...&from=...&msg=...&gift=...).
 */
export function parseShareParams(searchStr: string): BlessingPayload | null {
  try {
    const params = new URLSearchParams(searchStr);
    const hasRecipientView =
      params.has('to') || params.has('msg') || params.get('view') === 'card';
    if (!hasRecipientView) return null;

    const role = validateRole(params.get('role'));
    const defaultPreset =
      PRESET_BLESSINGS.find((p) => p.role === role) || PRESET_BLESSINGS[0];

    const to = sanitizeText(params.get('to'), MAX_NAME_LEN) || '远方的朋友';
    const from = sanitizeText(params.get('from'), MAX_NAME_LEN) || '惦记你的朋友';
    const msg = sanitizeText(params.get('msg'), MAX_MSG_LEN) || defaultPreset.text;
    const gift = validateGiftStyle(params.get('gift') || params.get('tpl'));

    return { to, from, msg, gift, role };
  } catch {
    return null;
  }
}

/**
 * Build a safe share URL from a BlessingPayload.
 */
export function buildShareUrl(payload: BlessingPayload, baseHref?: string): string {
  const cleanRole = validateRole(payload.role);
  const cleanTo = sanitizeText(payload.to, MAX_NAME_LEN) || '远方的朋友';
  const cleanFrom = sanitizeText(payload.from, MAX_NAME_LEN) || '惦记你的朋友';
  const cleanMsg = sanitizeText(payload.msg, MAX_MSG_LEN) || PRESET_BLESSINGS[0].text;
  const cleanGift = validateGiftStyle(payload.gift);

  const url = new URL(baseHref || window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('view', 'card');
  url.searchParams.set('to', cleanTo);
  url.searchParams.set('from', cleanFrom);
  url.searchParams.set('msg', cleanMsg);
  url.searchParams.set('gift', cleanGift);
  url.searchParams.set('role', cleanRole);
  return url.toString();
}

/**
 * Check if current origin is localhost / private loopback IP, which cannot be opened directly on external phones.
 */
export function isLocalDevOrigin(hostname: string = window.location.hostname): boolean {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '0.0.0.0' ||
    hostname === '::1' ||
    hostname.endsWith('.local')
  );
}

export const LIMITS = {
  MAX_NAME_LEN,
  MAX_MSG_LEN,
};
