import React, { useEffect, useMemo, useState } from 'react';
import { SnowCanvas } from './components/SnowCanvas';
import { SurpriseIllustration, WaxEnvelopeSvg } from './components/GiftArtwork';
import {
  BlessingPayload,
  buildShareUrl,
  GIFT_STYLES,
  GiftStyleId,
  LIMITS,
  parseShareParams,
  PRESET_BLESSINGS,
  sanitizeText,
} from './utils/shareParams';
import { musicBox } from './utils/musicBox';

export const App: React.FC = () => {
  // Determine initial mode from URL query parameters
  const initialSharedPayload = useMemo(() => parseShareParams(window.location.search), []);
  const initialSearchParams = useMemo(() => new URLSearchParams(window.location.search), []);
  const initialStage = initialSearchParams.get('stage');
  const isDemoCreated = initialSearchParams.get('demo') === 'created';

  const [mode, setMode] = useState<'creator' | 'recipient'>(
    initialSharedPayload ? 'recipient' : 'creator'
  );

  // Active payload being viewed in Recipient mode
  const [activePayload, setActivePayload] = useState<BlessingPayload>(
    initialSharedPayload || {
      to: '阿宁',
      from: '知秋',
      msg: PRESET_BLESSINGS[0].text,
      gift: 'stove',
    }
  );

  // Creator form state
  const [toInput, setToInput] = useState<string>(isDemoCreated ? '林知夏' : '');
  const [fromInput, setFromInput] = useState<string>(isDemoCreated ? '沈秋白' : '');
  const [msgInput, setMsgInput] = useState<string>(PRESET_BLESSINGS[0].text);
  const [giftInput, setGiftInput] = useState<GiftStyleId>('stove');
  const [generatedUrl, setGeneratedUrl] = useState<string>(() =>
    isDemoCreated
      ? buildShareUrl({
          to: '林知夏',
          from: '沈秋白',
          msg: PRESET_BLESSINGS[0].text,
          gift: 'stove',
        })
      : ''
  );
  const [copyToast, setCopyToast] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  // Recipient interactive state
  const [typedLength, setTypedLength] = useState<number>(() =>
    initialStage === 'full' || initialStage === 'surprise'
      ? (initialSharedPayload?.msg || PRESET_BLESSINGS[0].text).length
      : 0
  );
  const [isOpeningGift, setIsOpeningGift] = useState<boolean>(false);
  const [isSurpriseRevealed, setIsSurpriseRevealed] = useState<boolean>(
    initialStage === 'surprise'
  );
  const [burstSignal, setBurstSignal] = useState<number>(initialStage === 'surprise' ? 1 : 0);

  // Music box state (manual control, no forced autoplay)
  const [isMusicPlaying, setIsMusicPlaying] = useState<boolean>(false);

  // Handle browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseShareParams(window.location.search);
      if (parsed) {
        setActivePayload(parsed);
        setMode('recipient');
        setTypedLength(0);
        setIsOpeningGift(false);
        setIsSurpriseRevealed(false);
      } else {
        setMode('creator');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Character-by-character typewriter effect in Recipient mode
  useEffect(() => {
    if (mode !== 'recipient') return;
    const totalLen = activePayload.msg.length;
    if (typedLength >= totalLen) return;

    const timer = window.setTimeout(() => {
      setTypedLength((prev) => Math.min(totalLen, prev + 1));
    }, 55);

    return () => window.clearTimeout(timer);
  }, [mode, activePayload.msg, typedLength]);

  const isTypingComplete = typedLength >= activePayload.msg.length;

  // Toggle background music manually
  const handleToggleMusic = () => {
    const playing = musicBox.toggle();
    setIsMusicPlaying(playing);
  };

  // Trigger second-stage gift/envelope surprise animation
  const handleOpenGift = () => {
    if (isSurpriseRevealed || isOpeningGift) return;
    setIsOpeningGift(true);
    setBurstSignal((prev) => prev + 1);
    musicBox.playSurpriseChime();

    // Ensure full text is shown if user clicked gift early
    setTypedLength(activePayload.msg.length);

    window.setTimeout(() => {
      setIsSurpriseRevealed(true);
      setIsOpeningGift(false);
      setBurstSignal((prev) => prev + 1);
    }, 620);
  };

  // Replay recipient experience
  const handleReplay = () => {
    setTypedLength(0);
    setIsOpeningGift(false);
    setIsSurpriseRevealed(false);
    setBurstSignal((prev) => prev + 1);
  };

  // Switch from Recipient mode to Creator mode ("我也制作一份")
  const handleGoToCreator = () => {
    const url = new URL(window.location.href);
    url.search = '';
    window.history.pushState({}, '', url.toString());
    setMode('creator');
    setIsSurpriseRevealed(false);
    setIsOpeningGift(false);
  };

  // Generate share link in Creator mode
  const handleGenerateLink = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTo = sanitizeText(toInput, LIMITS.MAX_NAME_LEN);
    const cleanFrom = sanitizeText(fromInput, LIMITS.MAX_NAME_LEN) || '挂念你的朋友';
    const cleanMsg = sanitizeText(msgInput, LIMITS.MAX_MSG_LEN);

    if (!cleanTo) {
      setFormError('请填写收件人（朋友姓名或昵称）');
      return;
    }
    if (!cleanMsg) {
      setFormError('请填写或选择一段立冬祝福语');
      return;
    }

    setFormError('');
    const payload: BlessingPayload = {
      to: cleanTo,
      from: cleanFrom,
      msg: cleanMsg,
      gift: giftInput,
    };
    const shareUrl = buildShareUrl(payload);
    setGeneratedUrl(shareUrl);
    setActivePayload(payload);
    setBurstSignal((prev) => prev + 1);
  };

  // Copy generated share link to clipboard
  const handleCopyUrl = async () => {
    if (!generatedUrl) return;
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setCopyToast('已复制专属链接，快去微信粘贴发给朋友吧 ❄️');
    } catch {
      setCopyToast('请长按下方链接手动复制分享');
    }
    window.setTimeout(() => setCopyToast(''), 3200);
  };

  // Enter recipient view with current generated link
  const handlePreviewRecipient = () => {
    const cleanTo = sanitizeText(toInput, LIMITS.MAX_NAME_LEN) || '阿宁';
    const cleanFrom = sanitizeText(fromInput, LIMITS.MAX_NAME_LEN) || '知秋';
    const cleanMsg = sanitizeText(msgInput, LIMITS.MAX_MSG_LEN) || PRESET_BLESSINGS[0].text;
    const payload: BlessingPayload = {
      to: cleanTo,
      from: cleanFrom,
      msg: cleanMsg,
      gift: giftInput,
    };
    const shareUrl = buildShareUrl(payload);
    window.history.pushState({}, '', shareUrl);
    setActivePayload(payload);
    setTypedLength(0);
    setIsOpeningGift(false);
    setIsSurpriseRevealed(false);
    setMode('recipient');
    setBurstSignal((prev) => prev + 1);
  };

  const currentGiftMeta = GIFT_STYLES[activePayload.gift];

  return (
    <div className={`app-shell ${isSurpriseRevealed ? 'warm-stage' : ''}`}>
      {/* Ambient Background Glow Layers */}
      <div className="ambient-glow ambient-glow-top" aria-hidden="true" />
      <div className="ambient-glow ambient-glow-warm" aria-hidden="true" />
      <div className="distant-hills" aria-hidden="true" />

      {/* Fullscreen Native Canvas Snow & Sparkles */}
      <SnowCanvas burstSignal={burstSignal} warmMode={isSurpriseRevealed} />

      {/* Top Navigation & Manual Music Bar */}
      <header className="top-bar">
        <div className="solar-badge">
          <span className="solar-dot" />
          <span>丙午立冬 · 2026.11.07</span>
        </div>

        <button
          type="button"
          onClick={handleToggleMusic}
          className={`music-btn ${isMusicPlaying ? 'music-playing' : ''}`}
          aria-label={isMusicPlaying ? '暂停背景八音盒' : '播放背景八音盒'}
        >
          <span className="music-icon" aria-hidden="true">
            {isMusicPlaying ? '♫' : '♪'}
          </span>
          <span className="music-label">
            {isMusicPlaying ? '八音盒播放中' : '点播初雪八音盒'}
          </span>
        </button>
      </header>

      {/* MAIN CONTENT */}
      {mode === 'recipient' ? (
        <main className="stage-container" key="recipient-stage">
          {/* Poetic Header */}
          <div className="recipient-hero">
            <p className="hero-eyebrow">给你一场雪 · 立冬专属来信</p>
            <h1 className="hero-title">
              致 <span className="highlight-name">{activePayload.to}</span>
            </h1>
          </div>

          {/* Step 1: Frosted Glass Typewriter Letter Card */}
          <section className="letter-card" aria-live="polite">
            <div className="letter-corner letter-corner-tl" />
            <div className="letter-corner letter-corner-br" />

            <p className="letter-body">
              {activePayload.msg.slice(0, typedLength)}
              {!isTypingComplete && <span className="typewriter-cursor">❄</span>}
            </p>

            <div className="letter-footer">
              {!isTypingComplete ? (
                <button
                  type="button"
                  className="skip-type-btn"
                  onClick={() => setTypedLength(activePayload.msg.length)}
                >
                  立即展信 ›
                </button>
              ) : (
                <div className="sender-signature fade-in-up">
                  <span className="signature-line" />
                  <span>{activePayload.from} · 寄于立冬初雪</span>
                </div>
              )}
            </div>
          </section>

          {/* Step 2: Interactive Envelope / Second-Stage Surprise */}
          {!isSurpriseRevealed ? (
            <section className="gift-trigger-section">
              <button
                type="button"
                className="envelope-trigger-btn"
                onClick={handleOpenGift}
                aria-label="点击开启立冬惊喜礼物"
              >
                <div className="envelope-halo" />
                <WaxEnvelopeSvg isOpening={isOpeningGift} />
                <span className="envelope-cta-pill">
                  <span className="sparkle-dot">✦</span>
                  {isOpeningGift ? '正在拆开火漆信封...' : '点击火漆信封 · 开启第二重立冬惊喜'}
                </span>
              </button>
            </section>
          ) : (
            <section className="surprise-card-section" aria-label="立冬第二重惊喜">
              <div className="surprise-card">
                <div className="surprise-badge">{currentGiftMeta.badge}</div>
                <div className="surprise-art-wrap">
                  <SurpriseIllustration styleId={activePayload.gift} />
                </div>
                <h2 className="surprise-title">{currentGiftMeta.title}</h2>
                <p className="surprise-subtitle">{currentGiftMeta.subtitle}</p>
                <div className="surprise-poem-box">
                  <span>{currentGiftMeta.poem}</span>
                </div>
                <p className="surprise-from-note">
                  来自 <strong>{activePayload.from}</strong> 为 <strong>{activePayload.to}</strong> 祈愿的冬日暖礼
                </p>
              </div>
            </section>
          )}

          {/* Step 3: Post-Blessing CTA ("我也制作一份") */}
          <footer className="recipient-actions">
            <button
              type="button"
              className="primary-cta-btn"
              onClick={handleGoToCreator}
            >
              <span>✦ 我也制作一份立冬祝福</span>
            </button>
            <button
              type="button"
              className="secondary-ghost-btn"
              onClick={handleReplay}
            >
              重温这场初雪
            </button>
          </footer>
        </main>
      ) : (
        <main className="stage-container creator-container" key="creator-stage">
          <div className="creator-hero">
            <span className="creator-kicker">2026 丙午年立冬 · 互动心意卡</span>
            <h1 className="creator-title">给你一场雪</h1>
            <p className="creator-subtitle">
              写下朋友的名字与冬日寄语，生成专属雪景链接，把今年第一场雪发到 TA 的微信里。
            </p>
          </div>

          <form className="creator-card" onSubmit={handleGenerateLink} noValidate>
            <div className="form-row-two">
              <div className="form-field">
                <label htmlFor="to-input">收件人昵称 *</label>
                <input
                  id="to-input"
                  type="text"
                  maxLength={LIMITS.MAX_NAME_LEN}
                  placeholder="例如：阿宁 / 妈妈 / 小林"
                  value={toInput}
                  onChange={(e) => {
                    setToInput(e.target.value);
                    setFormError('');
                  }}
                />
              </div>

              <div className="form-field">
                <label htmlFor="from-input">你的署名</label>
                <input
                  id="from-input"
                  type="text"
                  maxLength={LIMITS.MAX_NAME_LEN}
                  placeholder="例如：知秋（默认挂念你的人）"
                  value={fromInput}
                  onChange={(e) => setFromInput(e.target.value)}
                />
              </div>
            </div>

            {/* Preset Blessing Chips */}
            <div className="form-field">
              <div className="field-label-row">
                <label htmlFor="msg-input">专属立冬祝福语 *</label>
                <span className="char-counter">
                  {msgInput.length}/{LIMITS.MAX_MSG_LEN}
                </span>
              </div>
              <div className="preset-chips" role="group" aria-label="预设祝福语模板">
                {PRESET_BLESSINGS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`preset-chip ${msgInput === preset.text ? 'preset-chip-active' : ''}`}
                    onClick={() => {
                      setMsgInput(preset.text);
                      setGiftInput(preset.gift);
                    }}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <textarea
                id="msg-input"
                rows={3}
                maxLength={LIMITS.MAX_MSG_LEN}
                placeholder="写下你想对 TA 说的立冬祝福..."
                value={msgInput}
                onChange={(e) => {
                  setMsgInput(e.target.value);
                  setFormError('');
                }}
              />
            </div>

            {/* Second-Stage Gift Style Selector */}
            <div className="form-field">
              <label>第二重惊喜信物（点击信封后触发）</label>
              <div className="gift-selector-grid">
                {(['stove', 'globe', 'fortune'] as GiftStyleId[]).map((gid) => {
                  const item = GIFT_STYLES[gid];
                  const active = giftInput === gid;
                  return (
                    <button
                      key={gid}
                      type="button"
                      className={`gift-option-card ${active ? 'gift-option-active' : ''}`}
                      onClick={() => setGiftInput(gid)}
                    >
                      <span className="gift-option-icon">
                        {gid === 'stove' ? '🍵' : gid === 'globe' ? '🔮' : '🧧'}
                      </span>
                      <span className="gift-option-name">{item.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {formError && <p className="form-error-msg">{formError}</p>}

            <div className="creator-btn-group">
              <button type="submit" className="primary-cta-btn">
                ✦ 生成专属分享链接
              </button>
              <button
                type="button"
                className="secondary-ghost-btn"
                onClick={handlePreviewRecipient}
              >
                直接预览下雪效果 ›
              </button>
            </div>

            {/* Generated Link Box */}
            {generatedUrl && (
              <div className="generated-link-panel">
                <div className="generated-header">
                  <span className="generated-badge">✓ 专属立冬链接已生成</span>
                  <button
                    type="button"
                    className="preview-inline-btn"
                    onClick={handlePreviewRecipient}
                  >
                    打开此链接体验 ›
                  </button>
                </div>
                <div className="generated-url-box">{generatedUrl}</div>
                <div className="generated-actions">
                  <button
                    type="button"
                    className="copy-link-btn"
                    onClick={handleCopyUrl}
                  >
                    复制链接发给微信好友
                  </button>
                </div>
                {copyToast && <p className="copy-toast-text">{copyToast}</p>}
              </div>
            )}
          </form>
        </main>
      )}
    </div>
  );
};

export default App;
