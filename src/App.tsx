import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ViralStageCanvas } from './components/ViralStageCanvas';
import {
  BlessingPayload,
  buildShareUrl,
  GiftStyleId,
  isLocalDevOrigin,
  LIMITS,
  parseShareParams,
  PRESET_BLESSINGS,
  RecipientRoleId,
  ROLE_OPTIONS,
  sanitizeText,
} from './utils/shareParams';
import { musicBox } from './utils/musicBox';

const INTRO_LINE = '秋将尽，冬又来';

export const App: React.FC = () => {
  const initialSharedPayload = useMemo(() => parseShareParams(window.location.search), []);
  const initialParams = useMemo(() => new URLSearchParams(window.location.search), []);

  // Optional deterministic time parameter `?t=...` for testing & video frame verification
  const lockedTimeParam = useMemo(() => {
    const rawT = initialParams.get('t');
    if (rawT !== null && rawT !== '') {
      const parsed = Number(rawT);
      if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 30) {
        return parsed;
      }
    }
    return null;
  }, [initialParams]);

  const isDemoCreator = initialParams.get('demo') === 'created';

  // Detect prefers-reduced-motion
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const [mode, setMode] = useState<'recipient' | 'creator'>(
    initialSharedPayload ? 'recipient' : 'creator'
  );

  const [activePayload, setActivePayload] = useState<BlessingPayload>(
    initialSharedPayload || {
      to: '阿宁',
      from: '老陈',
      msg: PRESET_BLESSINGS[0].text,
      gift: 'stove',
      role: 'friend',
    }
  );

  // Timeline state in seconds for Recipient 15s narrative
  const [elapsedSec, setElapsedSec] = useState<number>(() => {
    if (lockedTimeParam !== null) return lockedTimeParam;
    if (reducedMotion && initialSharedPayload) return 13.2;
    return 0;
  });

  const isPausedRef = useRef<boolean>(false);
  const lastTickRef = useRef<number | null>(null);

  // Creator form state (Default role: 'friend' - 送给朋友)
  const [roleInput, setRoleInput] = useState<RecipientRoleId>('friend');
  const [toInput, setToInput] = useState<string>(isDemoCreator ? '阿宁' : '');
  const [fromInput, setFromInput] = useState<string>(isDemoCreator ? '老陈' : '');
  const [msgInput, setMsgInput] = useState<string>(PRESET_BLESSINGS[0].text);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(PRESET_BLESSINGS[0].id);
  const [giftInput, setGiftInput] = useState<GiftStyleId>(PRESET_BLESSINGS[0].gift);
  const [generatedUrl, setGeneratedUrl] = useState<string>(() =>
    isDemoCreator
      ? buildShareUrl({
          to: '阿宁',
          from: '老陈',
          msg: PRESET_BLESSINGS[0].text,
          gift: 'stove',
          role: 'friend',
        })
      : ''
  );
  const [shareFeedback, setShareFeedback] = useState<string>('');
  const [manualCopyHint, setManualCopyHint] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>('');
  const shareUrlInputRef = useRef<HTMLInputElement | null>(null);

  // Music state (strictly user-initiated)
  const [isMusicPlaying, setIsMusicPlaying] = useState<boolean>(false);
  const chimeTriggeredRef = useRef<boolean>(false);

  // Sync browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseShareParams(window.location.search);
      if (parsed) {
        setActivePayload(parsed);
        setMode('recipient');
        setElapsedSec(reducedMotion ? 13.2 : 0);
        lastTickRef.current = null;
        chimeTriggeredRef.current = false;
      } else {
        setMode('creator');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [reducedMotion]);

  // Pause non-essential animation clock when page is hidden in background
  useEffect(() => {
    const onVisChange = () => {
      if (document.hidden) {
        isPausedRef.current = true;
        lastTickRef.current = null;
      } else {
        isPausedRef.current = false;
        lastTickRef.current = performance.now();
      }
    };
    document.addEventListener('visibilitychange', onVisChange);
    return () => document.removeEventListener('visibilitychange', onVisChange);
  }, []);

  // Stop music on unmount
  useEffect(() => {
    return () => {
      musicBox.stop();
    };
  }, []);

  // Expose deterministic timeline setter for automated E2E browser testing & video capture
  useEffect(() => {
    const win = window as unknown as {
      __setViralStageTime?: (sec: number) => void;
    };
    win.__setViralStageTime = (sec: number) => {
      isPausedRef.current = true;
      setElapsedSec(sec);
    };
    return () => {
      delete win.__setViralStageTime;
    };
  }, []);

  // Main 15-second narrative clock in Recipient mode
  useEffect(() => {
    if (mode !== 'recipient') return;
    if (lockedTimeParam !== null) {
      setElapsedSec(lockedTimeParam);
      return;
    }

    let rafId = 0;
    lastTickRef.current = performance.now();

    const step = (now: number) => {
      if (!isPausedRef.current) {
        const prev = lastTickRef.current ?? now;
        const dt = Math.min(0.1, Math.max(0, (now - prev) / 1000));
        lastTickRef.current = now;

        setElapsedSec((cur) => {
          const next = cur + dt;
          // If user already enabled music, play a warm chime at the 7.15s warm lantern & tea climax
          if (
            cur < 7.15 &&
            next >= 7.15 &&
            !chimeTriggeredRef.current &&
            musicBox.getPlayingState()
          ) {
            chimeTriggeredRef.current = true;
            musicBox.playSurpriseChime();
          }
          return next;
        });
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [mode, lockedTimeParam]);

  // Toggle background music (only on explicit user click)
  const handleToggleMusic = (e: React.MouseEvent) => {
    e.stopPropagation();
    const playing = musicBox.toggle();
    setIsMusicPlaying(playing);
  };

  // Skip directly to Scene 4 (11.5s)
  const handleSkipToEnd = (e: React.MouseEvent) => {
    e.stopPropagation();
    setElapsedSec(11.5);
  };

  // Replay the 15-second experience from 0.0s
  const handleReplay = () => {
    chimeTriggeredRef.current = false;
    lastTickRef.current = performance.now();
    setElapsedSec(0);
  };

  // Switch to Creator mode ("我也送给一个人")
  const handleGoToCreator = () => {
    const url = new URL(window.location.href);
    url.search = '';
    window.history.pushState({}, '', url.toString());
    setMode('creator');
  };

  // Switch recipient role option in Creator Studio
  const handleSelectRole = (newRole: RecipientRoleId) => {
    setRoleInput(newRole);
    const firstPresetForRole =
      PRESET_BLESSINGS.find((p) => p.role === newRole) || PRESET_BLESSINGS[0];
    setSelectedPresetId(firstPresetForRole.id);
    setMsgInput(firstPresetForRole.text);
    setGiftInput(firstPresetForRole.gift);
    setFormError('');
  };

  // Preview current Creator inputs in Recipient 15s stage
  const handleLivePreviewAnimation = () => {
    const cleanTo = sanitizeText(toInput, LIMITS.MAX_NAME_LEN) || '远方的朋友';
    const cleanFrom = sanitizeText(fromInput, LIMITS.MAX_NAME_LEN) || '惦记你的朋友';
    const cleanMsg = sanitizeText(msgInput, LIMITS.MAX_MSG_LEN) || PRESET_BLESSINGS[0].text;

    const payload: BlessingPayload = {
      to: cleanTo,
      from: cleanFrom,
      msg: cleanMsg,
      gift: giftInput,
      role: roleInput,
    };
    const shareUrl = buildShareUrl(payload);
    window.history.pushState({}, '', shareUrl);
    setActivePayload(payload);
    chimeTriggeredRef.current = false;
    lastTickRef.current = performance.now();
    setElapsedSec(reducedMotion ? 13.2 : 0);
    setMode('recipient');
  };

  // Generate standalone share link in Creator mode
  const handleGenerateLink = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTo = sanitizeText(toInput, LIMITS.MAX_NAME_LEN);
    const cleanFrom = sanitizeText(fromInput, LIMITS.MAX_NAME_LEN) || '惦记你的朋友';
    const cleanMsg = sanitizeText(msgInput, LIMITS.MAX_MSG_LEN);

    if (!cleanTo) {
      setFormError('请填写收件人称呼（例如：阿宁 / 爸妈 / 名字）');
      return;
    }
    if (!cleanMsg) {
      setFormError('请填写或选择一句立冬祝福');
      return;
    }

    setFormError('');
    const payload: BlessingPayload = {
      to: cleanTo,
      from: cleanFrom,
      msg: cleanMsg,
      gift: giftInput,
      role: roleInput,
    };
    const url = buildShareUrl(payload);
    setGeneratedUrl(url);
    setActivePayload(payload);
    setShareFeedback('');
    setManualCopyHint(false);
  };

  // Copy link with fallback for WeChat WebView
  const handleCopyLink = async () => {
    if (!generatedUrl) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(generatedUrl);
        setShareFeedback('已复制立冬祝福链接，快去微信粘贴发给 TA 吧');
        setManualCopyHint(false);
        return;
      }
    } catch {
      // Fallback below
    }

    // Fallback: select input text & prompt manual copy
    if (shareUrlInputRef.current) {
      shareUrlInputRef.current.focus();
      shareUrlInputRef.current.select();
    }
    setManualCopyHint(true);
    setShareFeedback('当前浏览器限制自动复制，已为你选中链接，请长按或按 Ctrl+C 复制');
  };

  // Native Web Share API if supported by mobile browser
  const handleNativeShare = async () => {
    if (!generatedUrl) return;
    const shareData = {
      title: `霜落初冬 · 送给${sanitizeText(toInput, LIMITS.MAX_NAME_LEN) || '你'}的立冬温茶祝福`,
      text: '秋将尽，冬又来。在立冬这天为你温了一盏热茶，点开看看这份冬日心意：',
      url: generatedUrl,
    };

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share(shareData);
        setShareFeedback('已唤起系统分享面板');
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }
    // If native share is unavailable, fall back to copy
    await handleCopyLink();
  };

  const canUseNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const isLocalOrigin = isLocalDevOrigin();

  // Compute Scene 1 typewriter character count (0.20s -> 1.80s)
  const introCharsCount =
    elapsedSec < 0.2
      ? 0
      : Math.min(
          INTRO_LINE.length,
          Math.floor(((elapsedSec - 0.2) / 1.55) * INTRO_LINE.length)
        );

  // V3 15-Second Seasonal Timeline:
  // Scene 1: 0—3s (Ginkgo leaves falling in deep indigo night, distant glimmer, 「秋将尽，冬又来」)
  // Scene 2: 3—7s (Cold wind sweeps leaves, edge frost crystals grow, particles converge into 「立冬」)
  // Scene 3: 7—11s (Frost melts, warm window lantern lights up, steaming hot teacup, golden rays expand)
  // Scene 4: 11—15s+ (Quiet & warm winter night landing: recipient name, personal blessing, sender signature)
  const currentScene =
    elapsedSec < 3.0 ? 1 : elapsedSec < 7.0 ? 2 : elapsedSec < 11.0 ? 3 : 4;

  const currentRoleMeta =
    ROLE_OPTIONS.find((r) => r.id === roleInput) || ROLE_OPTIONS[0];
  const rolePresets = PRESET_BLESSINGS.filter((p) => p.role === roleInput);

  const previewTo = sanitizeText(toInput, LIMITS.MAX_NAME_LEN) || '阿宁';
  const previewFrom = sanitizeText(fromInput, LIMITS.MAX_NAME_LEN) || '惦记你的朋友';
  const previewMsg = sanitizeText(msgInput, LIMITS.MAX_MSG_LEN) || PRESET_BLESSINGS[0].text;

  return (
    <div className="viral-app-root">
      {/* Fullscreen Canvas 2D Seasonal Engine */}
      <ViralStageCanvas
        elapsedSec={mode === 'recipient' ? elapsedSec : 13.2}
        recipientName={mode === 'recipient' ? activePayload.to : previewTo}
        reducedMotion={reducedMotion}
      />

      {/* Minimalist Floating Controls (Top Right) */}
      <div className="floating-controls" role="toolbar" aria-label="播放控制">
        {mode === 'recipient' && currentScene < 4 && (
          <button
            type="button"
            className="floating-pill-btn"
            onClick={handleSkipToEnd}
            aria-label="跳过动画直接查看祝福"
          >
            跳过 ›
          </button>
        )}
        <button
          type="button"
          className={`floating-pill-btn ${isMusicPlaying ? 'pill-music-on' : ''}`}
          onClick={handleToggleMusic}
          aria-pressed={isMusicPlaying}
          aria-label={isMusicPlaying ? '关闭背景音乐' : '播放背景音乐'}
        >
          <span>{isMusicPlaying ? '♫ 冬夜琴音' : '♪ 音乐'}</span>
        </button>
      </div>

      {/* RECIPIENT 15-SECOND SEASONAL NARRATIVE STAGE */}
      {mode === 'recipient' ? (
        <main className="recipient-stage" aria-live="polite">
          {/* Scene 1 (0—3s): Autumn Ending, Winter Arriving */}
          <div
            className={`scene-layer scene-1-layer ${
              currentScene === 1 ? 'layer-visible' : 'layer-hidden'
            }`}
          >
            <span className="scene-1-kicker">二十四节气 · 立冬</span>
            <p className="scene-1-line">
              <span>「{INTRO_LINE.slice(0, introCharsCount)}」</span>
              <span className="scene-1-cursor" aria-hidden="true" />
            </p>
            <p className="scene-1-sub">霜落初冬 · 人间有暖</p>
          </div>

          {/* Scene 2 (3—7s): Frost Crystals & 「立冬」 Particle Convergence */}
          <div
            className={`scene-layer scene-2-layer ${
              currentScene === 2 ? 'layer-visible' : 'layer-hidden'
            }`}
          >
            <p className="scene-2-caption">寒风掠过落叶 · 初霜凝成立冬</p>
          </div>

          {/* Scene 3 (7—11s): Window Warm Lantern & Steaming Hot Tea Climax */}
          <div
            className={`scene-layer scene-3-layer ${
              currentScene === 3 ? 'layer-visible' : 'layer-hidden'
            }`}
          >
            <p className="scene-3-whisper">窗边一盏暖灯 · 为你温一碗热茶</p>
          </div>

          {/* Scene 4 (11.0—15.0s+): Warm & Quiet Winter Night Blessing */}
          <section
            className={`scene-layer scene-4-layer ${
              currentScene === 4 ? 'layer-visible' : 'layer-hidden'
            }`}
            aria-label="专属立冬祝福内容"
          >
            <div className="blessing-spotlight">
              <span className="spotlight-kicker">霜落初冬 · 人间有暖</span>
              <h1 className="spotlight-recipient">
                致 <span className="recipient-name-glow">{activePayload.to}</span>
              </h1>

              <div className="spotlight-divider" aria-hidden="true">
                <span className="divider-line" />
                <span className="divider-emblem">✦ 立冬安康 ✦</span>
                <span className="divider-line" />
              </div>

              <p className="spotlight-message">{activePayload.msg}</p>

              <p className="spotlight-signature">
                <span>—— {activePayload.from}</span>
              </p>
            </div>

            <div className="scene-4-actions">
              <button
                type="button"
                className="action-btn-secondary"
                onClick={handleReplay}
              >
                再看一次
              </button>
              <button
                type="button"
                className="action-btn-primary"
                onClick={handleGoToCreator}
              >
                我也送给一个人
              </button>
            </div>
          </section>
        </main>
      ) : (
        /* CREATOR STUDIO (Winter Night Indigo & Hearth Warm Gold, Mobile-First) */
        <main className="creator-stage">
          <header className="creator-header">
            <span className="creator-eyebrow">霜落初冬 · 人间有暖</span>
            <h1 className="creator-headline">第一个想到你 · 立冬温茶</h1>
            <p className="creator-desc">
              秋将尽，冬又来。用一场 15 秒初霜银杏与窗边暖茶，把立冬第一份惦记送给重要的人
            </p>
          </header>

          {/* Live Mini Preview of Scene 4 Emotional Landing */}
          <section className="creator-live-preview" aria-label="实时预览">
            <div className="live-preview-top">
              <span className="live-preview-badge">冬夜暖茶 · 实时预览</span>
              <button
                type="button"
                className="live-play-btn"
                onClick={handleLivePreviewAnimation}
              >
                ▶ 预览 15 秒立冬动画
              </button>
            </div>
            <div className="live-preview-body">
              <p className="preview-to">致 {previewTo}</p>
              <p className="preview-msg">{previewMsg}</p>
              <p className="preview-from">—— {previewFrom}</p>
            </div>
          </section>

          {/* Streamlined Creator Form */}
          <form className="creator-form" onSubmit={handleGenerateLink} noValidate>
            {/* Recipient Relationship Role Selector (Default: 送给朋友) */}
            <div className="creator-field">
              <label>送给谁（默认朋友，自然温暖不油腻）</label>
              <div className="role-selector-grid" role="radiogroup" aria-label="祝福对象选择">
                {ROLE_OPTIONS.map((option) => {
                  const active = roleInput === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`role-option-card ${active ? 'role-option-active' : ''}`}
                      onClick={() => handleSelectRole(option.id)}
                    >
                      <span className="role-option-title">{option.title}</span>
                      <span className="role-option-sub">{option.subtitle}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="creator-row-2col">
              <div className="creator-field">
                <label htmlFor="to-name-input">收件人称呼 *</label>
                <input
                  id="to-name-input"
                  type="text"
                  maxLength={LIMITS.MAX_NAME_LEN}
                  placeholder={currentRoleMeta.defaultToPlaceholder}
                  value={toInput}
                  onChange={(e) => {
                    setToInput(e.target.value);
                    setFormError('');
                  }}
                />
              </div>
              <div className="creator-field">
                <label htmlFor="from-name-input">发送人署名</label>
                <input
                  id="from-name-input"
                  type="text"
                  maxLength={LIMITS.MAX_NAME_LEN}
                  placeholder="你的名字（选填）"
                  value={fromInput}
                  onChange={(e) => setFromInput(e.target.value)}
                />
              </div>
            </div>

            <div className="creator-field">
              <div className="creator-label-bar">
                <label htmlFor="blessing-textarea">选择立冬寄语或写下心里话 *</label>
                <span className="creator-char-count">
                  {Array.from(msgInput).length}/{LIMITS.MAX_MSG_LEN}
                </span>
              </div>

              <div className="template-pills" role="group" aria-label="立冬祝福模板选择">
                {rolePresets.map((preset) => {
                  const isSelected = selectedPresetId === preset.id && msgInput === preset.text;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`template-pill ${isSelected ? 'template-pill-active' : ''}`}
                      onClick={() => {
                        setSelectedPresetId(preset.id);
                        setMsgInput(preset.text);
                        setGiftInput(preset.gift);
                        setFormError('');
                      }}
                    >
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>

              <textarea
                id="blessing-textarea"
                rows={3}
                maxLength={LIMITS.MAX_MSG_LEN}
                placeholder="写下你想在立冬告诉 TA 的温暖话语..."
                value={msgInput}
                onChange={(e) => {
                  setMsgInput(e.target.value);
                  setFormError('');
                }}
              />
            </div>

            {formError && (
              <p className="creator-error" role="alert">
                {formError}
              </p>
            )}

            <div className="creator-submit-row">
              <button type="submit" className="action-btn-primary full-width-btn">
                生成立冬专属祝福链接
              </button>
            </div>

            {generatedUrl && (
              <div className="share-result-box" aria-live="polite">
                <div className="share-result-header">
                  <span className="share-ready-title">立冬祝福链接已备好</span>
                  <button
                    type="button"
                    className="open-generated-btn"
                    onClick={handleLivePreviewAnimation}
                  >
                    直接打开体验 ›
                  </button>
                </div>

                <input
                  ref={shareUrlInputRef}
                  type="text"
                  readOnly
                  className="share-url-input"
                  value={generatedUrl}
                  aria-label="生成的专属分享链接"
                  onFocus={(e) => e.currentTarget.select()}
                  onClick={(e) => e.currentTarget.select()}
                />

                <div className="share-action-buttons">
                  <button
                    type="button"
                    className="share-copy-btn"
                    onClick={handleCopyLink}
                  >
                    复制链接发给 TA
                  </button>
                  {canUseNativeShare && (
                    <button
                      type="button"
                      className="share-native-btn"
                      onClick={handleNativeShare}
                    >
                      系统分享
                    </button>
                  )}
                </div>

                {shareFeedback && <p className="share-feedback-msg">{shareFeedback}</p>}

                {manualCopyHint && (
                  <p className="wechat-copy-guide">
                    操作说明：在微信内置浏览器中，可长按上方链接文本框，点击「全选」后选择「复制」，再粘贴至微信聊天窗口发送。
                  </p>
                )}

                {isLocalOrigin && (
                  <p className="env-warning-note">
                    部署提示：当前为本机预览地址（{window.location.hostname}），仅限本机浏览器验证；实际发给外部手机微信访问前，需先部署至公网 HTTPS 域名。
                  </p>
                )}
              </div>
            )}

            <p className="privacy-footnote">
              隐私说明：祝福文字仅编码于分享链接参数中，不上传任何第三方服务器；请注意获得该链接的人可查看其中的祝福内容。
            </p>
          </form>
        </main>
      )}
    </div>
  );
};

export default App;
