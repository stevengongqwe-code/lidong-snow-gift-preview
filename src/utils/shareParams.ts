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
  text: string;
  gift: GiftStyleId;
}

export const PRESET_BLESSINGS: PresetBlessing[] = [
  {
    id: 'classic',
    label: '初雪温酒',
    text: '立冬已至，秋意收起行囊。我托北风捎去漫天初雪，愿你在这个冬天：衣襟常暖，杯中有茶，心头有人牵挂。立冬安康！',
    gift: 'stove',
  },
  {
    id: 'friend',
    label: '老友叙旧',
    text: '岁暮天寒，最念老友。哪怕隔着山海，也想在立冬这天给你下一场专属的雪。愿你所得皆所期，所行化坦途，冬日万事胜意。',
    gift: 'globe',
  },
  {
    id: 'warm',
    label: '平安顺遂',
    text: '一叶知秋去，一雪迎冬来。愿这一场温柔的雪，替你拂去一整年的疲惫。三餐四季温暖有趣，岁岁年年平安喜乐。',
    gift: 'fortune',
  },
  {
    id: 'poetic',
    label: '眉目舒展',
    text: '万物始藏，蓄力待发。愿你在凛冽冬日里依然拥有滚烫的梦想，顺遂无虞，皆得所愿，眉目舒展，顺问冬安。',
    gift: 'stove',
  },
];

export const GIFT_STYLES: Record<
  GiftStyleId,
  {
    name: string;
    badge: string;
    title: string;
    subtitle: string;
    poem: string;
    accent: string;
  }
> = {
  stove: {
    name: '红泥围炉 · 暖茶礼',
    badge: '立冬限定 · 围炉暖意',
    title: '绿蚁新醅酒，红泥小火炉',
    subtitle: '已为你点亮一盏冬夜暖炉，愿你寒冬不冷，温暖常伴',
    poem: '炉火温热，茶烟袅袅 · 诸事顺遂，岁岁常安',
    accent: '#f59e0b',
  },
  globe: {
    name: '琉璃雪球 · 许愿礼',
    badge: '立冬限定 · 初雪回响',
    title: '星河入梦来，瑞雪落满怀',
    subtitle: '初雪落下的瞬间，所有美好的祝愿都已为你生效',
    poem: '雪落无声，心意有痕 · 所求皆如愿，所行皆坦途',
    accent: '#60a5fa',
  },
  fortune: {
    name: '立冬御守 · 上上签',
    badge: '立冬吉签 · 岁暮大吉',
    title: '立冬上上签 · 万事皆胜意',
    subtitle: '宜：吃热腾腾的饺子、添衣保暖、与重要的人分享喜悦',
    poem: '冬藏万物，静候春生 · 喜乐无忧，百福具臻',
    accent: '#f43f5e',
  },
};

const MAX_NAME_LEN = 24;
const MAX_MSG_LEN = 180;

/**
 * Sanitize user input string:
 * - Strip control characters and HTML angle brackets / script fragments
 * - Trim excessive whitespace
 * - Enforce strict length ceiling
 */
export function sanitizeText(raw: string | null | undefined, maxLength: number): string {
  if (!raw) return '';
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>`]/g, '')
    .replace(/javascript:/gi, '')
    .replace(/data:/gi, '')
    .trim()
    .slice(0, maxLength);
}

export function validateGiftStyle(raw: string | null | undefined): GiftStyleId {
  if (raw === 'stove' || raw === 'globe' || raw === 'fortune') {
    return raw;
  }
  return 'stove';
}

/**
 * Parse and validate URL query parameters safely.
 * Returns null if no recipient (`to` or `msg`) is present in URL.
 */
export function parseShareParams(searchStr: string): BlessingPayload | null {
  try {
    const params = new URLSearchParams(searchStr);
    const hasRecipientView = params.has('to') || params.has('msg') || params.get('view') === 'card';
    if (!hasRecipientView) return null;

    const to = sanitizeText(params.get('to'), MAX_NAME_LEN) || '远方的朋友';
    const from = sanitizeText(params.get('from'), MAX_NAME_LEN) || '挂念你的人';
    const msg =
      sanitizeText(params.get('msg'), MAX_MSG_LEN) || PRESET_BLESSINGS[0].text;
    const gift = validateGiftStyle(params.get('gift'));

    return { to, from, msg, gift };
  } catch {
    return null;
  }
}

/**
 * Build a safe, standalone share URL from a BlessingPayload.
 */
export function buildShareUrl(payload: BlessingPayload): string {
  const cleanTo = sanitizeText(payload.to, MAX_NAME_LEN) || '远方的朋友';
  const cleanFrom = sanitizeText(payload.from, MAX_NAME_LEN) || '挂念你的人';
  const cleanMsg = sanitizeText(payload.msg, MAX_MSG_LEN) || PRESET_BLESSINGS[0].text;
  const cleanGift = validateGiftStyle(payload.gift);

  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('view', 'card');
  url.searchParams.set('to', cleanTo);
  url.searchParams.set('from', cleanFrom);
  url.searchParams.set('msg', cleanMsg);
  url.searchParams.set('gift', cleanGift);
  return url.toString();
}

export const LIMITS = {
  MAX_NAME_LEN,
  MAX_MSG_LEN,
};
