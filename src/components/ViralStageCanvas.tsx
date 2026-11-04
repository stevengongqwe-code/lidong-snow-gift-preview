import React, { useEffect, useRef } from 'react';
import { FLOATING_WISH_PHRASES, MICRO_HEART_WORDS } from '../utils/shareParams';

export interface ViralStageCanvasProps {
  /** Current timeline position in seconds (0 -> 15+) */
  elapsedSec: number;
  /** Recipient name for subtle center glow during heart lock */
  recipientName: string;
  /** Whether user prefers reduced motion */
  reducedMotion: boolean;
}

interface HeartNode {
  /** Normalized heart perimeter parameter [0, 1) */
  u: number;
  /** Target heart offset (normalized units, ~[-17, 17]) */
  hx: number;
  hy: number;
  /** Starting scattered offset (normalized screen units) */
  sx: number;
  sy: number;
  /** Outward dispersion velocity in Scene 3 */
  vx: number;
  vy: number;
  /** Particle visual properties */
  size: number;
  color: string;
  isPerimeter: boolean;
  microWord?: string;
  phase: number;
  delay: number;
}

interface FloatingPhraseItem {
  text: string;
  /** Normalized horizontal anchor [0.12, 0.88] */
  nx: number;
  /** Normalized vertical start [0.10, 0.92] */
  ny: number;
  /** Depth layer: 0 = far, 1 = mid, 2 = near */
  depthLayer: 0 | 1 | 2;
  speedY: number;
  driftX: number;
  phase: number;
  color: string;
}

interface AmbientMote {
  nx: number;
  ny: number;
  r: number;
  speedY: number;
  phase: number;
  color: string;
}

// Parametric heart equation returning approximately x in [-16, 16], y in [-17, 15]
function evalHeartParametric(t: number): { x: number; y: number } {
  const sinT = Math.sin(t);
  const x = 16 * sinT * sinT * sinT;
  const y = -(
    13 * Math.cos(t) -
    5 * Math.cos(2 * t) -
    2 * Math.cos(3 * t) -
    Math.cos(4 * t)
  );
  return { x, y };
}

// Build arc-length-uniform points along the heart perimeter for a razor-sharp contour
function buildUniformHeartContour(count: number): Array<{ x: number; y: number; u: number }> {
  const denseSamples = 1200;
  const pts: Array<{ x: number; y: number; cumLen: number }> = [];
  let totalLen = 0;
  let prev = evalHeartParametric(0);
  pts.push({ x: prev.x, y: prev.y, cumLen: 0 });

  for (let i = 1; i <= denseSamples; i++) {
    const t = (i / denseSamples) * Math.PI * 2;
    const cur = evalHeartParametric(t);
    const dx = cur.x - prev.x;
    const dy = cur.y - prev.y;
    totalLen += Math.hypot(dx, dy);
    pts.push({ x: cur.x, y: cur.y, cumLen: totalLen });
    prev = cur;
  }

  const uniform: Array<{ x: number; y: number; u: number }> = [];
  let sampleIdx = 0;
  for (let k = 0; k < count; k++) {
    const u = k / count;
    const targetLen = u * totalLen;
    while (sampleIdx < pts.length - 1 && pts[sampleIdx + 1].cumLen < targetLen) {
      sampleIdx++;
    }
    const p0 = pts[sampleIdx];
    const p1 = pts[Math.min(pts.length - 1, sampleIdx + 1)];
    const seg = p1.cumLen - p0.cumLen;
    const ratio = seg > 1e-5 ? (targetLen - p0.cumLen) / seg : 0;
    uniform.push({
      x: p0.x + (p1.x - p0.x) * ratio,
      y: p0.y + (p1.y - p0.y) * ratio,
      u,
    });
  }
  return uniform;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeInOutCubic(x: number): number {
  const t = clamp01(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutQuart(x: number): number {
  const t = clamp01(x);
  return 1 - Math.pow(1 - t, 4);
}

// Deterministic pseudo-random generator so particle choreography is repeatable & testable
function mulberry32(seed: number): () => number {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const ViralStageCanvas: React.FC<ViralStageCanvasProps> = ({
  elapsedSec,
  recipientName,
  reducedMotion,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timeRef = useRef<number>(elapsedSec);
  const nameRef = useRef<string>(recipientName);
  const reducedRef = useRef<boolean>(reducedMotion);

  timeRef.current = elapsedSec;
  nameRef.current = recipientName;
  reducedRef.current = reducedMotion;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const rand = mulberry32(20261107);
    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
    const isLowEnd = cores <= 4;

    const perimeterCount = isLowEnd ? 160 : 220;
    const innerCount = isLowEnd ? 56 : 84;
    const contourPts = buildUniformHeartContour(perimeterCount);

    const palette = [
      '#ff5d9e', // vibrant rose pink
      '#ff85b3', // soft blossom pink
      '#ffd166', // warm champagne gold
      '#ffb3c6', // pale petal pink
      '#e0aaff', // dreamy lilac
    ];

    const nodes: HeartNode[] = [];

    // 1. Razor-sharp perimeter nodes (no micro-words on perimeter so outline is pure luminous jewelry)
    for (let i = 0; i < perimeterCount; i++) {
      const pt = contourPts[i];
      const radialJitter = 0.985 + (rand() - 0.5) * 0.03;
      const hx = pt.x * radialJitter;
      const hy = pt.y * radialJitter;

      const angle = Math.atan2(hy, hx) + (rand() - 0.5) * 0.8;
      const dist = 26 + rand() * 32;
      const sx = Math.cos(angle) * dist;
      const sy = Math.sin(angle) * dist;

      const burstSpeed = 14 + rand() * 26;
      const burstAngle = Math.atan2(hy, hx) + (rand() - 0.5) * 0.35;

      nodes.push({
        u: pt.u,
        hx,
        hy,
        sx,
        sy,
        vx: Math.cos(burstAngle) * burstSpeed,
        vy: Math.sin(burstAngle) * burstSpeed,
        size: i % 4 === 0 ? 2.6 : 1.85 + rand() * 0.65,
        color: palette[i % palette.length],
        isPerimeter: true,
        microWord: undefined,
        phase: rand() * Math.PI * 2,
        delay: (pt.u * 0.85 + rand() * 0.15) * 1.35,
      });
    }

    // 2. Golden-angle spiral interior nodes (avoids top-cleft bunching & leaves a clean center sanctuary for recipient name)
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let j = 0; j < innerCount; j++) {
      const frac = (j + 0.5) / innerCount;
      // Ring radius from 0.36 to 0.86 of heart size (leaves center 0..0.36 clear for recipient name)
      const rNorm = 0.36 + 0.5 * Math.sqrt(frac);
      const theta = j * goldenAngle;
      const basePt = evalHeartParametric(theta);
      const hx = basePt.x * rNorm;
      const hy = basePt.y * rNorm;

      // Skip points that fall too close to the center text zone or the narrow top/bottom clefts
      const inCenterTextZone =
        (Math.abs(hx) < 6.2 && Math.abs(hy - 0.5) < 4.0) ||
        (Math.abs(hx) < 3.2 && hy < -2.0) ||
        (Math.abs(hx) < 2.8 && hy > 8.5);

      const angle = rand() * Math.PI * 2;
      const dist = 22 + rand() * 34;
      const burstSpeed = 10 + rand() * 24;

      nodes.push({
        u: frac,
        hx,
        hy,
        sx: Math.cos(angle) * dist,
        sy: Math.sin(angle) * dist,
        vx: Math.cos(angle) * burstSpeed,
        vy: Math.sin(angle) * burstSpeed,
        size: 1.4 + rand() * 1.0,
        color: palette[(j + 2) % palette.length],
        isPerimeter: false,
        microWord:
          !inCenterTextZone && j % 4 === 0
            ? MICRO_HEART_WORDS[(j / 4) % MICRO_HEART_WORDS.length | 0]
            : undefined,
        phase: rand() * Math.PI * 2,
        delay: 0.25 + rand() * 1.3,
      });
    }

    // 3. Ambient firefly motes for Scene 1—4
    const motes: AmbientMote[] = Array.from({ length: 28 }, (_, idx) => ({
      nx: 0.08 + rand() * 0.84,
      ny: 0.08 + rand() * 0.84,
      r: 1.2 + rand() * 2.0,
      speedY: 0.012 + rand() * 0.022,
      phase: rand() * Math.PI * 2,
      color: idx % 2 === 0 ? '#ffd166' : '#ff85b3',
    }));

    // 4. Depth-layered floating wish phrases for Scene 3 & Scene 4
    // Arranged in a balanced 3-column golden-ratio grid with uncorrelated depth layers
    const phraseCount = isLowEnd ? 24 : 30;
    const phrases: FloatingPhraseItem[] = Array.from({ length: phraseCount }, (_, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const depthLayer = ((col + row) % 3) as 0 | 1 | 2;
      const totalRows = Math.ceil(phraseCount / 3);
      const baseX = (col + 0.5) / 3;
      const jitterX = (rand() - 0.5) * 0.16;
      const nx = Math.max(0.14, Math.min(0.86, baseX + jitterX));
      const ny = ((row + (col * 0.33)) / totalRows + (rand() - 0.5) * 0.05 + 1) % 1;

      const phraseColors = ['#fff0f6', '#ffd166', '#ff9ebb', '#e0aaff'];
      return {
        text: FLOATING_WISH_PHRASES[idx % FLOATING_WISH_PHRASES.length],
        nx,
        ny,
        depthLayer,
        speedY: 0.015 + depthLayer * 0.011 + rand() * 0.006,
        driftX: (rand() - 0.5) * 0.014,
        phase: rand() * Math.PI * 2,
        color: phraseColors[idx % phraseColors.length],
      };
    });

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const updateSize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    updateSize();
    window.addEventListener('resize', updateSize, { passive: true });

    let rafId = 0;

    const renderFrame = () => {
      const t = timeRef.current;
      const isReduced = reducedRef.current;

      // --- 1. BACKGROUND TRANSITION ---
      // Scene 1-2 (0..8.2s): Deep obsidian-velvet night (#07050f -> #120b22)
      // Scene 3-4 (8.2..15s): Smooth transition to Dreamy Rose-Violet Space (#1c0c30 -> #39154d)
      const dreamMix = isReduced ? (t >= 8 ? 1 : 0) : easeInOutCubic((t - 8.1) / 2.2);

      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      if (dreamMix < 0.01) {
        bgGrad.addColorStop(0, '#06050c');
        bgGrad.addColorStop(0.55, '#0d091a');
        bgGrad.addColorStop(1, '#140d26');
      } else {
        // Interpolate top, mid, bottom stops between deep night and dreamy pink-purple space
        const lerpChannel = (a: number, b: number) => Math.round(a + (b - a) * dreamMix);
        const topColor = `rgb(${lerpChannel(6, 26)}, ${lerpChannel(5, 11)}, ${lerpChannel(12, 44)})`;
        const midColor = `rgb(${lerpChannel(13, 54)}, ${lerpChannel(9, 20)}, ${lerpChannel(26, 76)})`;
        const botColor = `rgb(${lerpChannel(20, 78)}, ${lerpChannel(13, 27)}, ${lerpChannel(38, 92)})`;
        bgGrad.addColorStop(0, topColor);
        bgGrad.addColorStop(0.55, midColor);
        bgGrad.addColorStop(1, botColor);
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.45;
      const minDim = Math.min(width, height);
      // Scale factor so the 32-unit wide heart spans ~66% of mobile screen width
      const heartScale = (minDim * 0.66) / 34;

      // Soft central nebula glow (subtle in Scene 2, lush rose-magenta in Scene 3-4)
      if (t > 2.6) {
        const glowAlpha =
          t < 8.2
            ? clamp01((t - 2.6) / 2.5) * 0.22
            : 0.22 + dreamMix * 0.2;
        const radGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, minDim * 0.58);
        radGrad.addColorStop(0, `rgba(255, 105, 165, ${glowAlpha})`);
        radGrad.addColorStop(0.5, `rgba(185, 80, 220, ${glowAlpha * 0.55})`);
        radGrad.addColorStop(1, 'rgba(20, 10, 35, 0)');
        ctx.fillStyle = radGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // --- 2. AMBIENT FIREFLY MOTES (0s — 15s) ---
      const moteIntroAlpha = clamp01(t / 1.6);
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        const yPos = ((m.ny - t * m.speedY) % 1 + 1) % 1;
        const xPos = m.nx + Math.sin(t * 1.1 + m.phase) * 0.02;
        const pulse = 0.45 + 0.55 * Math.sin(t * 2.2 + m.phase);
        ctx.save();
        ctx.globalAlpha = moteIntroAlpha * pulse * (t > 12 ? 0.35 : 0.65);
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(xPos * width, yPos * height, m.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // --- 3. SCENE 2 & 3: HEART CONVERGENCE (3.0s — 8.2s) & PULSE DISPERSION (8.2s — 11.5s) ---
      if (t >= 2.8 && t <= 12.6) {
        // Heartbeat & climax pulse scale calculation
        let beatScale = 1;
        if (t >= 5.8 && t < 8.0) {
          // Gentle two-beat pulse while formed
          beatScale = 1 + 0.042 * Math.sin((t - 5.8) * Math.PI * 2.2);
        } else if (t >= 8.0 && t < 8.42) {
          // Pre-burst contraction (gather energy)
          const p = (t - 8.0) / 0.42;
          beatScale = 1 - 0.14 * Math.sin(p * Math.PI * 0.5);
        } else if (t >= 8.42 && t < 8.85) {
          // High-impact climax pulse expansion
          const p = (t - 8.42) / 0.43;
          beatScale = 0.86 + 0.34 * easeOutQuart(p);
        }

        // Draw continuous glowing heart contour filament when heart is formed (4.6s — 8.6s)
        if (t >= 4.5 && t <= 8.75) {
          const filamentAlpha =
            t < 5.8
              ? easeInOutCubic((t - 4.5) / 1.3) * 0.55
              : t < 8.42
              ? 0.58
              : (1 - clamp01((t - 8.42) / 0.35)) * 0.75;

          if (filamentAlpha > 0.01) {
            ctx.save();
            ctx.beginPath();
            for (let i = 0; i < contourPts.length; i++) {
              const p = contourPts[i];
              const px = cx + p.x * heartScale * beatScale;
              const py = cy + p.y * heartScale * beatScale;
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.strokeStyle = `rgba(255, 130, 180, ${filamentAlpha})`;
            ctx.lineWidth = 2.2;
            ctx.shadowColor = '#ff5d9e';
            ctx.shadowBlur = 12;
            ctx.stroke();
            ctx.restore();
          }
        }

        // Pink Light-Brush Lead Comet (3.0s — 4.6s)
        if (t >= 3.0 && t <= 4.7 && !isReduced) {
          const brushProgress = clamp01((t - 3.0) / 1.55);
          const brushIdx = Math.floor(brushProgress * (contourPts.length - 1));
          // Dual symmetrical pink brushes tracing left and right lobes simultaneously
          const leftPt = contourPts[brushIdx];
          const rightPt = contourPts[(contourPts.length - 1 - brushIdx) % contourPts.length];

          [leftPt, rightPt].forEach((bpt) => {
            const bx = cx + bpt.x * heartScale;
            const by = cy + bpt.y * heartScale;
            const brushGrad = ctx.createRadialGradient(bx, by, 1, bx, by, 18);
            brushGrad.addColorStop(0, 'rgba(255, 240, 248, 0.95)');
            brushGrad.addColorStop(0.35, 'rgba(255, 93, 158, 0.75)');
            brushGrad.addColorStop(1, 'rgba(255, 93, 158, 0)');
            ctx.fillStyle = brushGrad;
            ctx.beginPath();
            ctx.arc(bx, by, 18, 0, Math.PI * 2);
            ctx.fill();
          });
        }

        // Climax shockwave ring at 8.42s — 9.6s
        if (t >= 8.42 && t <= 9.65 && !isReduced) {
          const ringP = easeOutQuart((t - 8.42) / 1.2);
          const ringRadius = minDim * 0.12 + ringP * minDim * 0.68;
          const ringAlpha = (1 - ringP) * 0.65;
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255, 209, 102, ${ringAlpha})`;
          ctx.lineWidth = 2.5 * (1 - ringP * 0.6);
          ctx.stroke();
          ctx.restore();
        }

        // Render all 300+ Heart Particles & Micro-Words
        const disperseProgress = t > 8.45 ? easeOutQuart((t - 8.45) / 3.4) : 0;
        const fadeOutAfterBurst = t > 9.2 ? 1 - clamp01((t - 9.2) / 2.8) : 1;

        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          const localGather = isReduced
            ? 1
            : easeInOutCubic((t - 3.0 - n.delay * 0.65) / 2.15);

          if (localGather <= 0.01) continue;

          // Spiral swirl during convergence that decays to 0 as localGather -> 1
          const swirlAngle = (1 - localGather) * 2.4 * (i % 2 === 0 ? 1 : -1);
          const cosS = Math.cos(swirlAngle);
          const sinS = Math.sin(swirlAngle);
          const rotSx = n.sx * cosS - n.sy * sinS;
          const rotSy = n.sx * sinS + n.sy * cosS;

          // Base position from scattered -> exact heart contour
          let curX = rotSx + (n.hx * beatScale - rotSx) * localGather;
          let curY = rotSy + (n.hy * beatScale - rotSy) * localGather;

          // Subtle organic shimmer while locked on heart
          if (localGather > 0.95 && disperseProgress === 0 && !isReduced) {
            curX += Math.cos(t * 2.8 + n.phase) * 0.16;
            curY += Math.sin(t * 2.8 + n.phase) * 0.16;
          }

          // Scene 3 outward dispersion
          if (disperseProgress > 0 && !isReduced) {
            curX += n.vx * disperseProgress * 1.45;
            curY += n.vy * disperseProgress * 1.45 - disperseProgress * 4.5;
          }

          const screenX = cx + curX * heartScale;
          const screenY = cy + curY * heartScale;

          const alpha = clamp01(localGather * 1.2) * fadeOutAfterBurst;
          if (alpha <= 0.02) continue;

          ctx.save();
          ctx.globalAlpha = alpha;

          // Render micro-text particle or luminous dot
          if (n.microWord && localGather > 0.35 && t < 9.6) {
            ctx.font = `500 ${n.isPerimeter ? 10 : 9.5}px "PingFang SC", -apple-system, sans-serif`;
            ctx.fillStyle = n.color;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(n.microWord, screenX, screenY);
          } else {
            ctx.fillStyle = n.color;
            ctx.beginPath();
            ctx.arc(screenX, screenY, n.size, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();
        }

        // Subtle recipient name glimmer inside the formed heart (6.0s — 8.35s)
        if (t >= 5.9 && t <= 8.4) {
          const centerTextAlpha =
            t < 6.6
              ? easeInOutCubic((t - 5.9) / 0.7)
              : t > 8.05
              ? 1 - clamp01((t - 8.05) / 0.35)
              : 1;
          ctx.save();
          ctx.globalAlpha = centerTextAlpha * 0.92;
          ctx.font = `600 18px "Songti SC", "Noto Serif SC", "PingFang SC", serif`;
          ctx.fillStyle = '#fff0f6';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.shadowColor = 'rgba(255, 93, 158, 0.8)';
          ctx.shadowBlur = 14;
          ctx.fillText(nameRef.current, cx, cy - 2);
          ctx.font = `400 11.5px "PingFang SC", sans-serif`;
          ctx.fillStyle = 'rgba(255, 209, 102, 0.88)';
          ctx.fillText('✦ 第一个想到你 ✦', cx, cy + 22);
          ctx.restore();
        }
      }

      // --- 4. SCENE 3 & 4: DEPTH-LAYERED FLOATING WISH PHRASES (8.6s — 15s+) ---
      if (t >= 8.55) {
        const phraseAppear = easeInOutCubic((t - 8.55) / 1.4);
        // After 12.0s (Scene 4), soften central phrases so the main blessing card is 100% legible
        const scene4Soften = t >= 11.8 ? easeInOutCubic((t - 11.8) / 1.0) : 0;

        for (let i = 0; i < phrases.length; i++) {
          const p = phrases[i];
          const dt = Math.max(0, t - 8.55);
          const curNy = ((p.ny - dt * p.speedY * (isReduced ? 0.15 : 1)) % 1 + 1) % 1;
          const curNx = p.nx + Math.sin(dt * 1.2 + p.phase) * p.driftX;

          const px = curNx * width;
          const py = curNy * height;

          // Smooth radial clearing around the central reading sanctuary in Scene 4
          const normDx = (px - cx) / (width * 0.42);
          const normDy = (py - height * 0.47) / (height * 0.26);
          const radialDist = Math.hypot(normDx, normDy);
          const inReadingSanctuary = radialDist < 1.05;

          const depthBaseAlpha =
            p.depthLayer === 2 ? 0.86 : p.depthLayer === 1 ? 0.54 : 0.28;
          const fontSize =
            p.depthLayer === 2 ? 16.5 : p.depthLayer === 1 ? 13.5 : 11;

          // Edge fade at very top/bottom of viewport
          const edgeFade =
            curNy < 0.08
              ? curNy / 0.08
              : curNy > 0.92
              ? (1 - curNy) / 0.08
              : 1;

          const sanctuaryFactor = inReadingSanctuary
            ? clamp01(radialDist * radialDist) * 0.15
            : 0.72;
          const centerDim = 1 - scene4Soften * (1 - sanctuaryFactor);
          const finalAlpha = phraseAppear * depthBaseAlpha * edgeFade * centerDim;

          if (finalAlpha <= 0.02) continue;

          ctx.save();
          ctx.globalAlpha = finalAlpha;
          ctx.font = `${p.depthLayer === 2 ? 600 : 400} ${fontSize}px "PingFang SC", -apple-system, sans-serif`;
          ctx.fillStyle = p.color;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          if (p.depthLayer === 2) {
            ctx.shadowColor = 'rgba(255, 93, 158, 0.55)';
            ctx.shadowBlur = 10;
          }
          ctx.fillText(p.text, px, py);
          ctx.restore();
        }
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  return <canvas ref={canvasRef} className="viral-stage-canvas" aria-hidden="true" />;
};
