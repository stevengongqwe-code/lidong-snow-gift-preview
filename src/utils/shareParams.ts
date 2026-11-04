export type GiftStyleId = 'stove' | 'globe' | 'fortune';

export interface BlessingPayload {
  to: string;
  from: string;
  msg: string;
  gift: GiftStyleId;
}

export interface PresetBlessing {
  id: string;
  label: string;
  tag: string;
  text: string;
  gift: GiftStyleId;
}

export const PRESET_BLESSINGS: PresetBlessing[] = [
  {
    id: 'first',
    label: '零点第一份',
    tag: '最受欢迎',
    text: '立冬这天，我第一个想到的人是你。愿这漫天微光替我拥抱你，整个冬天都有人偏爱，有人惦记。',
    gift: 'stove',
  },
  {
    id: 'warm',
    label: '冬日偏爱',
    tag: '温柔治愈',
    text: '天气冷了，连风都在提醒你要添衣。我把今年入冬的第一份温暖留给你，愿你三冬暖，春不寒，岁岁常欢愉。',
    gift: 'globe',
  },
  {
    id: 'friend',
    label: '老友惦记',
    tag: '挚友专属',
    text: '一年不知不觉走到立冬。哪怕平时各自忙碌，重要的日子里依然第一个想到你。愿你冬日顺遂，万事胜意。',
    gift: 'fortune',
  },
  {
    id: 'wish',
    label: '平安喜乐',
    tag: '万事胜意',
    text: '把所有的疲惫都留在深秋，把最好的运气带进初冬。愿你所得皆所期，所行化坦途，立冬快乐，平安喜乐。',
    gift: 'stove',
  },
];

export const FLOATING_WISH_PHRASES: string[] = [
  '第一个想到你',
  '愿你快乐',
  '冬天也要温暖',
  '平安喜乐',
  '万事胜意',
  '三冬暖 春不寒',
  '岁岁常欢愉',
  '有人偏爱',
  '有人惦记',
  '眉目舒展',
  '顺问冬安',
  '衣襟常暖',
  '所得皆所期',
  '好梦常伴',
  '立冬快乐',
  '星河长明',
];

export const MICRO_HEART_WORDS: string[] = [
  '念你',
  '冬安',
  '温暖',
  '偏爱',
  '欢喜',
  '顺遂',
  '平安',
  '喜乐',
  '胜意',
  '常安',
];

const MAX_NAME_LEN = 20;
const MAX_MSG_LEN = 140;

/**
 * Strictly sanitize user text input:
 * - Strip control chars, zero-width spoofing chars, HTML brackets, backticks
 * - Remove dangerous URI schemes
 * - Collapse excessive newlines/spaces and cap character count (using Array.from for safe surrogate/Emoji handling)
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

    const to = sanitizeText(params.get('to'), MAX_NAME_LEN) || '重要的人';
    const from = sanitizeText(params.get('from'), MAX_NAME_LEN) || '惦记你的人';
    const msg =
      sanitizeText(params.get('msg'), MAX_MSG_LEN) || PRESET_BLESSINGS[0].text;
    const gift = validateGiftStyle(params.get('gift') || params.get('tpl'));

    return { to, from, msg, gift };
  } catch {
    return null;
  }
}

/**
 * Build a safe share URL from a BlessingPayload.
 */
export function buildShareUrl(payload: BlessingPayload, baseHref?: string): string {
  const cleanTo = sanitizeText(payload.to, MAX_NAME_LEN) || '重要的人';
  const cleanFrom = sanitizeText(payload.from, MAX_NAME_LEN) || '惦记你的人';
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
