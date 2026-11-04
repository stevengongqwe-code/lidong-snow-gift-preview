import React, { useEffect, useRef } from 'react';
import { SEASONAL_AMBIENT_WORDS } from '../utils/shareParams';

export interface ViralStageCanvasProps {
  /** Current timeline position in seconds (0 -> 15+) */
  elapsedSec: number;
  /** Recipient name */
  recipientName: string;
  /** Whether user prefers reduced motion */
  reducedMotion: boolean;
}

// V3 Seasonal Color Palette:「霜落初冬 · 人间有暖」
const COLORS = {
  indigoDeep: '#09111F',
  indigoMain: '#101C32',
  indigoHorizon: '#192B48',
  frostSilver: '#E7EFF5',
  frostIce: '#B8D0E6',
  ginkgoGold: '#DCA85C',
  hearthWarm: '#F5BB75',
  hearthGlow: '#FFE0B2',
};

interface GinkgoLeaf {
  nx: number;
  ny: number;
  size: number;
  rot: number;
  rotSpeed: number;
  flutterPhase: number;
  flutterSpeed: number;
  speedX: number;
  speedY: number;
  color: string;
}

interface LidongGlyphNode {
  /** Normalized glyph coordinate roughly in [-1, 1] */
  gx: number;
  gy: number;
  /** Starting scattered coordinate in normalized units */
  sx: number;
  sy: number;
  /** Outward warm dispersion vector at 7.0s */
  vx: number;
  vy: number;
  size: number;
  color: string;
  delay: number;
  phase: number;
}

interface FrostBranch {
  /** Anchor position in normalized screen coords [0..1] */
  ax: number;
  ay: number;
  /** Inward growth angle in radians */
  angle: number;
  /** Length in pixels (scaled by minDim) */
  lenFactor: number;
  seed: number;
}

interface WarmMote {
  nx: number;
  ny: number;
  r: number;
  speedY: number;
  phase: number;
  isGold: boolean;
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

function mulberry32(seed: number): () => number {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Sample high-definition stroke coordinates for the two Chinese characters「立冬」
 * using an offscreen Canvas 2D so the particle convergence forms unmistakable, bold Chinese typography.
 */
function sampleLidongGlyphPoints(
  maxParticles: number,
  rand: () => number
): Array<{ gx: number; gy: number }> {
  const offW = 200;
  const offH = 260;
  const offCanvas = document.createElement('canvas');
  offCanvas.width = offW;
  offCanvas.height = offH;
  const octx = offCanvas.getContext('2d');
  if (!octx) return [];

  octx.clearRect(0, 0, offW, offH);
  octx.fillStyle = '#ffffff';
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';
  // Bold serif / calligraphic stack for unmistakable「立冬」strokes
  octx.font = 'bold 104px "Songti SC", "STSong", "Noto Serif SC", "PingFang SC", serif';
  octx.fillText('立', offW / 2, 68);
  octx.fillText('冬', offW / 2, 188);

  const img = octx.getImageData(0, 0, offW, offH).data;
  const candidates: Array<{ gx: number; gy: number; isEdge: boolean }> = [];

  const step = 3;
  for (let y = step; y < offH - step; y += step) {
    for (let x = step; x < offW - step; x += step) {
      const idx = (y * offW + x) * 4 + 3;
      if (img[idx] > 110) {
        // Check if on stroke boundary for crisp contour emphasis
        const up = img[((y - step) * offW + x) * 4 + 3];
        const down = img[((y + step) * offW + x) * 4 + 3];
        const left = img[(y * offW + (x - step)) * 4 + 3];
        const right = img[(y * offW + (x + step)) * 4 + 3];
        const isEdge = up <= 110 || down <= 110 || left <= 110 || right <= 110;
        candidates.push({
          gx: (x - offW / 2) / (offW / 2),
          gy: (y - offH / 2) / (offW / 2),
          isEdge,
        });
      }
    }
  }

  // Prioritize edge contour points + uniform interior points so「立冬」outline is razor-sharp
  const edges = candidates.filter((c) => c.isEdge);
  const interiors = candidates.filter((c) => !c.isEdge);

  const shuffle = <T,>(arr: T[]) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  };
  shuffle(edges);
  shuffle(interiors);

  const combined = [...edges, ...interiors].slice(0, maxParticles);
  return combined.map((p) => ({ gx: p.gx, gy: p.gy }));
}

/**
 * Draw a single authentic fan-shaped Ginkgo leaf (银杏叶) centered at (0,0)
 */
function drawGinkgoLeaf(
  ctx: CanvasRenderingContext2D,
  size: number,
  color: string,
  flutter: number
) {
  ctx.save();
  ctx.scale(1, 0.45 + 0.55 * Math.abs(Math.cos(flutter)));
  ctx.fillStyle = color;
  ctx.strokeStyle = COLORS.hearthGlow;
  ctx.lineWidth = 0.7;

  ctx.beginPath();
  // Base of fan blade
  ctx.moveTo(0, size * 0.55);
  // Left fan curve up to outer top-left lobe
  ctx.bezierCurveTo(-size * 0.25, size * 0.2, -size * 0.95, -size * 0.05, -size * 0.78, -size * 0.58);
  // Top-left lobe rounded rim to central V-notch
  ctx.bezierCurveTo(-size * 0.55, -size * 0.85, -size * 0.14, -size * 0.72, 0, -size * 0.36);
  // Central V-notch to top-right lobe rounded rim
  ctx.bezierCurveTo(size * 0.14, -size * 0.72, size * 0.55, -size * 0.85, size * 0.78, -size * 0.58);
  // Right fan curve back to base
  ctx.bezierCurveTo(size * 0.95, -size * 0.05, size * 0.25, size * 0.2, 0, size * 0.55);
  ctx.closePath();
  ctx.fill();

  // Delicate stem (petiole)
  ctx.beginPath();
  ctx.moveTo(0, size * 0.52);
  ctx.quadraticCurveTo(size * 0.08, size * 0.85, size * 0.22, size * 1.02);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.restore();
}

/**
 * Draw a dendritic ice crystal branch growing along the screen edge
 */
function drawFrostDendrite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  maxLen: number,
  progress: number,
  alpha: number
) {
  if (progress <= 0.01 || alpha <= 0.01) return;
  const curLen = maxLen * progress;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = COLORS.frostSilver;
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';

  // Main crystal spine
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(curLen, 0);
  ctx.stroke();

  // 60-degree side ribs (feathery ice needles)
  const ribs = 5;
  for (let i = 1; i <= ribs; i++) {
    const ribPos = (i / (ribs + 0.6)) * maxLen;
    if (curLen < ribPos) break;
    const ribProgress = clamp01((curLen - ribPos) / (maxLen * 0.35));
    const ribLen = maxLen * (0.42 - i * 0.055) * ribProgress;

    [-Math.PI / 3, Math.PI / 3].forEach((sideAngle) => {
      ctx.save();
      ctx.translate(ribPos, 0);
      ctx.rotate(sideAngle);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(ribLen, 0);
      ctx.stroke();

      // Secondary tiny crystal sub-twig
      if (ribProgress > 0.5) {
        const subLen = ribLen * 0.45;
        ctx.translate(ribLen * 0.55, 0);
        ctx.rotate(sideAngle * 0.8);
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(subLen, 0);
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  ctx.restore();
}

export const ViralStageCanvas: React.FC<ViralStageCanvasProps> = ({
  elapsedSec,
  reducedMotion,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timeRef = useRef<number>(elapsedSec);
  const reducedRef = useRef<boolean>(reducedMotion);

  timeRef.current = elapsedSec;
  reducedRef.current = reducedMotion;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const rand = mulberry32(20261107);
    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
    const isLowEnd = cores <= 4;

    // 1. Golden Ginkgo Leaves for Scene 1 (0—3s) & Wind Gust (3—4.2s)
    const leafCount = isLowEnd ? 11 : 16;
    const leaves: GinkgoLeaf[] = Array.from({ length: leafCount }, (_, i) => ({
      nx: 0.08 + rand() * 0.84,
      ny: -0.05 + (i / leafCount) * 0.85,
      size: 11 + rand() * 8,
      rot: rand() * Math.PI * 2,
      rotSpeed: (rand() - 0.5) * 1.1,
      flutterPhase: rand() * Math.PI * 2,
      flutterSpeed: 1.8 + rand() * 1.6,
      speedX: -0.015 + rand() * 0.04,
      speedY: 0.045 + rand() * 0.045,
      color: i % 3 === 0 ? COLORS.hearthWarm : COLORS.ginkgoGold,
    }));

    // 2. Sample「立冬」stroke particles for Scene 2 (3—7s)
    const targetGlyphCount = isLowEnd ? 340 : 480;
    const rawPts = sampleLidongGlyphPoints(targetGlyphCount, rand);
    const glyphNodes: LidongGlyphNode[] = rawPts.map((pt, i) => {
      const scatterAngle = rand() * Math.PI * 2;
      const scatterDist = 1.35 + rand() * 1.4;
      const outAngle = Math.atan2(pt.gy, pt.gx) + (rand() - 0.5) * 0.5;
      const outSpeed = 0.55 + rand() * 1.15;

      const palette = [
        COLORS.frostSilver,
        COLORS.frostSilver,
        COLORS.ginkgoGold,
        COLORS.hearthWarm,
        COLORS.frostIce,
      ];

      return {
        gx: pt.gx,
        gy: pt.gy,
        sx: Math.cos(scatterAngle) * scatterDist,
        sy: Math.sin(scatterAngle) * scatterDist,
        vx: Math.cos(outAngle) * outSpeed,
        vy: Math.sin(outAngle) * outSpeed - 0.25,
        size: i % 5 === 0 ? 2.5 : 1.7 + rand() * 0.6,
        color: palette[i % palette.length],
        delay: rand() * 0.85,
        phase: rand() * Math.PI * 2,
      };
    });

    // 3. Screen-Edge Frost Dendrites for Scene 2 (3—7s) & Melting in Scene 3 (7—9s)
    const frostBranches: FrostBranch[] = [
      // Top-left corner fan
      { ax: 0.0, ay: 0.02, angle: 0.52, lenFactor: 0.34, seed: 1 },
      { ax: 0.02, ay: 0.0, angle: 0.98, lenFactor: 0.28, seed: 2 },
      { ax: 0.0, ay: 0.16, angle: 0.28, lenFactor: 0.25, seed: 3 },
      // Top-right corner fan
      { ax: 1.0, ay: 0.02, angle: Math.PI - 0.52, lenFactor: 0.34, seed: 4 },
      { ax: 0.98, ay: 0.0, angle: Math.PI - 0.98, lenFactor: 0.28, seed: 5 },
      { ax: 1.0, ay: 0.18, angle: Math.PI - 0.30, lenFactor: 0.24, seed: 6 },
      // Mid-edge frost needles
      { ax: 0.0, ay: 0.45, angle: 0.15, lenFactor: 0.20, seed: 7 },
      { ax: 1.0, ay: 0.48, angle: Math.PI - 0.18, lenFactor: 0.20, seed: 8 },
      // Bottom-left corner fan
      { ax: 0.0, ay: 0.96, angle: -0.55, lenFactor: 0.32, seed: 9 },
      { ax: 0.04, ay: 1.0, angle: -1.02, lenFactor: 0.26, seed: 10 },
      // Bottom-right corner fan
      { ax: 1.0, ay: 0.96, angle: -Math.PI + 0.55, lenFactor: 0.32, seed: 11 },
      { ax: 0.96, ay: 1.0, angle: -Math.PI + 1.02, lenFactor: 0.26, seed: 12 },
    ];

    // 4. Ambient Frost & Hearth Motes across all 4 scenes
    const moteCount = isLowEnd ? 28 : 42;
    const motes: WarmMote[] = Array.from({ length: moteCount }, (_, idx) => ({
      nx: 0.06 + rand() * 0.88,
      ny: 0.06 + rand() * 0.88,
      r: 1.1 + rand() * 2.1,
      speedY: 0.015 + rand() * 0.025,
      phase: rand() * Math.PI * 2,
      isGold: idx % 2 === 0,
    }));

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
      const cx = width * 0.5;
      const cy = height * 0.45;
      const minDim = Math.min(width, height);

      // --- 1. WINTER NIGHT SKY & WARMTH TRANSITION ---
      // Base: 冬夜靛蓝 #101C32
      // After 7.0s: Warm golden lantern & hearth light (#F5BB75 / #DCA85C) radiates from center
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, COLORS.indigoDeep);
      skyGrad.addColorStop(0.55, COLORS.indigoMain);
      skyGrad.addColorStop(1, COLORS.indigoHorizon);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // Scene 1 (0—3.5s): Distant Early-Winter Horizon Glimmer (远处出现初冬微光)
      if (t < 4.5) {
        const horizonAlpha =
          t < 3.0 ? clamp01(t / 1.2) * 0.38 : (1 - clamp01((t - 3.0) / 1.5)) * 0.38;
        const hY = height * 0.72;
        const hGrad = ctx.createRadialGradient(cx, hY, 4, cx, hY, minDim * 0.75);
        hGrad.addColorStop(0, `rgba(245, 187, 117, ${horizonAlpha})`);
        hGrad.addColorStop(0.45, `rgba(231, 239, 245, ${horizonAlpha * 0.55})`);
        hGrad.addColorStop(1, 'rgba(16, 28, 50, 0)');
        ctx.fillStyle = hGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // Scene 2 (3—7.5s): Crystalline Frost Halo behind「立冬」
      if (t >= 2.8 && t <= 8.2) {
        const frostHaloAlpha =
          t < 7.0 ? easeInOutCubic((t - 2.8) / 1.8) * 0.24 : (1 - clamp01((t - 7.0) / 1.2)) * 0.24;
        const fGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, minDim * 0.56);
        fGrad.addColorStop(0, `rgba(231, 239, 245, ${frostHaloAlpha})`);
        fGrad.addColorStop(0.55, `rgba(184, 208, 230, ${frostHaloAlpha * 0.45})`);
        fGrad.addColorStop(1, 'rgba(16, 28, 50, 0)');
        ctx.fillStyle = fGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // Scene 3 & 4 (7.0s—15s+): Warm Golden Light Expanding from Center (暖金色光线从中心扩散，形成视觉高潮)
      if (t >= 6.9) {
        const warmIntro = isReduced ? 1 : easeOutQuart((t - 6.9) / 2.2);
        // Climax surge around 8.0s—10.5s, then settling into tranquil warm night at 11s+
        const climaxBoost =
          t >= 7.2 && t <= 11.2 ? Math.sin(clamp01((t - 7.2) / 4.0) * Math.PI) * 0.22 : 0;
        const baseWarmAlpha = 0.34 * warmIntro + climaxBoost;

        const wY = t < 11.0 ? height * 0.48 : height * 0.44;
        const wGrad = ctx.createRadialGradient(cx, wY, 6, cx, wY, minDim * 0.88);
        wGrad.addColorStop(0, `rgba(245, 187, 117, ${baseWarmAlpha})`);
        wGrad.addColorStop(0.42, `rgba(220, 168, 92, ${baseWarmAlpha * 0.58})`);
        wGrad.addColorStop(0.75, `rgba(16, 28, 50, ${baseWarmAlpha * 0.2})`);
        wGrad.addColorStop(1, 'rgba(16, 28, 50, 0)');
        ctx.fillStyle = wGrad;
        ctx.fillRect(0, 0, width, height);

        // Expanding Warm Gold Light Rings during climax (7.1s—10.2s)
        if (t >= 7.1 && t <= 10.4 && !isReduced) {
          for (let rIdx = 0; rIdx < 2; rIdx++) {
            const localT = t - 7.1 - rIdx * 0.55;
            if (localT <= 0 || localT >= 2.6) continue;
            const rp = easeOutQuart(localT / 2.6);
            const ringR = minDim * (0.08 + rp * 0.78);
            const ringAlpha = (1 - rp) * 0.45;
            ctx.save();
            ctx.beginPath();
            ctx.arc(cx, wY, ringR, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(245, 187, 117, ${ringAlpha})`;
            ctx.lineWidth = 2.2 * (1 - rp * 0.5);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // --- 2. AMBIENT SNOW / WARM GOLD MOTES (0s—15s+) ---
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        // Before 7s: drift slowly downward like frost dust; after 7s: rise gently like warm hearth embers
        const dir = t < 7.0 ? 1 : -1;
        const yPos = ((m.ny + dir * t * m.speedY) % 1 + 1) % 1;
        const xPos = m.nx + Math.sin(t * 1.1 + m.phase) * 0.022;
        const twinkle = 0.4 + 0.6 * Math.sin(t * 2.4 + m.phase);

        ctx.save();
        ctx.globalAlpha = twinkle * (t > 11.0 ? 0.42 : 0.68);
        ctx.fillStyle =
          t >= 7.0 || m.isGold ? COLORS.hearthWarm : COLORS.frostSilver;
        ctx.beginPath();
        ctx.arc(xPos * width, yPos * height, m.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // --- 3. SCENE 1 (0—3s) & WIND GUST (3—4.2s): GOLDEN GINKGO LEAVES ---
      if (t <= 4.3) {
        const windGust = t > 2.85 ? easeInOutCubic((t - 2.85) / 1.35) : 0;
        const leafAlpha = t < 0.4 ? t / 0.4 : 1 - windGust * 0.95;

        if (leafAlpha > 0.02) {
          for (let i = 0; i < leaves.length; i++) {
            const lf = leaves[i];
            // Normal gentle autumn fall + strong winter wind sweep at 2.85s..4.2s
            const windBoostX = windGust * windGust * (0.55 + (i % 3) * 0.15);
            const windLiftY = -windGust * 0.18 * (i % 2 === 0 ? 1 : -0.6);

            const lx =
              ((lf.nx + t * lf.speedX + Math.sin(t * 1.3 + lf.flutterPhase) * 0.04 + windBoostX) %
                1.2) *
              width;
            const ly =
              (((lf.ny + t * lf.speedY + windLiftY) % 1.15 + 1.15) % 1.15 - 0.05) * height;

            ctx.save();
            ctx.globalAlpha = leafAlpha * 0.9;
            ctx.translate(lx, ly);
            ctx.rotate(lf.rot + t * lf.rotSpeed + windGust * 3.2);
            drawGinkgoLeaf(
              ctx,
              lf.size,
              lf.color,
              t * lf.flutterSpeed + lf.flutterPhase
            );
            ctx.restore();
          }
        }
      }

      // --- 4. SCENE 2 (3.0s—7.0s) & SCENE 3 MELT (7.0s—9.2s): EDGE ICE CRYSTALS &「立冬」PARTICLES ---
      if (t >= 2.9 && t <= 9.5) {
        // 4A. Edge Frost Dendrite Growth (3.0s -> 5.4s) & Sublimation/Melting (7.0s -> 9.0s)
        const frostGrow = isReduced ? 1 : easeOutQuart((t - 3.0) / 2.3);
        const frostMelt = t > 7.0 ? easeInOutCubic((t - 7.0) / 1.9) : 0;
        const frostAlpha = clamp01(frostGrow * 1.2) * (1 - frostMelt) * 0.72;

        if (frostAlpha > 0.02) {
          for (let i = 0; i < frostBranches.length; i++) {
            const fb = frostBranches[i];
            drawFrostDendrite(
              ctx,
              fb.ax * width,
              fb.ay * height,
              fb.angle,
              minDim * fb.lenFactor,
              frostGrow * (1 - frostMelt * 0.35),
              frostAlpha
            );
          }
        }

        // 4B.「立冬」Calligraphic Particle Convergence (3.0s -> 7.0s) & Warm Release (7.0s -> 9.2s)
        const glyphRadius = minDim * 0.36;
        const disperseP = t > 7.0 ? easeOutQuart((t - 7.0) / 2.2) : 0;
        const glyphFadeOut = t > 7.2 ? 1 - clamp01((t - 7.2) / 1.8) : 1;

        // Subtle underlying calligraphic glow & seasonal seal frame when「立冬」is locked (4.4s—7.2s)
        if (t >= 4.2 && t <= 7.4) {
          const lockAlpha =
            t < 5.0
              ? easeInOutCubic((t - 4.2) / 0.8)
              : t > 6.9
              ? 1 - clamp01((t - 6.9) / 0.5)
              : 1;

          ctx.save();
          ctx.globalAlpha = lockAlpha * 0.24;
          ctx.fillStyle = COLORS.frostSilver;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const bgFontPx = Math.round(glyphRadius * 1.04);
          ctx.font = `bold ${bgFontPx}px "Songti SC", "STSong", "Noto Serif SC", "PingFang SC", serif`;
          ctx.shadowColor = COLORS.frostSilver;
          ctx.shadowBlur = 22;
          ctx.fillText('立', cx, cy - glyphRadius * 0.62);
          ctx.fillText('冬', cx, cy + glyphRadius * 0.58);

          // Delicate frost-gold circular solar-term ring around「立冬」
          ctx.globalAlpha = lockAlpha * 0.38;
          ctx.strokeStyle = COLORS.ginkgoGold;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(cx, cy, glyphRadius * 1.28, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Render all「立冬」stroke particles
        for (let i = 0; i < glyphNodes.length; i++) {
          const n = glyphNodes[i];
          const gatherP = isReduced
            ? 1
            : easeInOutCubic((t - 3.0 - n.delay * 0.6) / 1.85);
          if (gatherP <= 0.01) continue;

          // Swirl from wind-blown leaves into「立冬」strokes
          const swirl = (1 - gatherP) * 1.8 * (i % 2 === 0 ? 1 : -1);
          const cosS = Math.cos(swirl);
          const sinS = Math.sin(swirl);
          const rotSx = n.sx * cosS - n.sy * sinS;
          const rotSy = n.sx * sinS + n.sy * cosS;

          let curX = rotSx + (n.gx - rotSx) * gatherP;
          let curY = rotSy + (n.gy - rotSy) * gatherP;

          // Subtle crystalline shimmer while locked
          if (gatherP > 0.96 && disperseP === 0 && !isReduced) {
            curX += Math.cos(t * 3.0 + n.phase) * 0.008;
            curY += Math.sin(t * 3.0 + n.phase) * 0.008;
          }

          // At 7.0s+, transform into warm golden light motes expanding outward
          if (disperseP > 0 && !isReduced) {
            curX += n.vx * disperseP * 1.35;
            curY += n.vy * disperseP * 1.35;
          }

          const px = cx + curX * glyphRadius;
          const py = cy + curY * glyphRadius;
          const pAlpha = clamp01(gatherP * 1.25) * glyphFadeOut;
          if (pAlpha <= 0.02) continue;

          ctx.save();
          ctx.globalAlpha = pAlpha;
          ctx.fillStyle = disperseP > 0.15 ? COLORS.hearthWarm : n.color;
          ctx.beginPath();
          ctx.arc(px, py, n.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // --- 5. SCENE 3 (7.0s—11.0s) & SCENE 4 AMBIENT (11.0s—15.0s+): WARM WINDOW LANTERN & STEAMING HOT TEA ---
      if (t >= 7.0) {
        const teaAppear = isReduced ? 1 : easeInOutCubic((t - 7.0) / 1.5);
        // In Scene 4 (11.0s+), gently dim and shift the teacup slightly lower so the personal blessing text is primary
        const scene4Settle = t >= 10.8 ? easeInOutCubic((t - 10.8) / 1.2) : 0;
        const teaAlpha = teaAppear * (1 - scene4Settle * 0.58);

        const teaX = cx;
        const teaY = height * (0.54 + scene4Settle * 0.14);

        ctx.save();
        ctx.globalAlpha = teaAlpha;

        // 5A. Warm Window Lattice Silhouette & Glowing Amber Lantern in upper background
        const winY = height * 0.25;
        const lanternGrad = ctx.createRadialGradient(cx, winY, 4, cx, winY, minDim * 0.32);
        lanternGrad.addColorStop(0, 'rgba(255, 224, 178, 0.85)');
        lanternGrad.addColorStop(0.35, 'rgba(245, 187, 117, 0.42)');
        lanternGrad.addColorStop(1, 'rgba(245, 187, 117, 0)');
        ctx.fillStyle = lanternGrad;
        ctx.beginPath();
        ctx.arc(cx, winY, minDim * 0.32, 0, Math.PI * 2);
        ctx.fill();

        // Hanging warm lantern body
        ctx.strokeStyle = COLORS.ginkgoGold;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx, winY - 46);
        ctx.lineTo(cx, winY - 20);
        ctx.stroke();

        ctx.fillStyle = COLORS.hearthWarm;
        ctx.beginPath();
        ctx.ellipse(cx, winY, 22, 17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = COLORS.hearthGlow;
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Lantern top/bottom caps
        ctx.fillStyle = COLORS.indigoDeep;
        ctx.fillRect(cx - 10, winY - 19, 20, 4);
        ctx.fillRect(cx - 10, winY + 15, 20, 4);

        // 5B. Steaming Hot Tea Cup on Window Sill (一盏热茶 · 升起细腻蒸汽)
        // Wooden sill / saucer shadow
        ctx.fillStyle = 'rgba(220, 168, 92, 0.28)';
        ctx.beginPath();
        ctx.ellipse(teaX, teaY + 26, 48, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Saucer
        ctx.strokeStyle = COLORS.ginkgoGold;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(teaX - 38, teaY + 24);
        ctx.quadraticCurveTo(teaX, teaY + 30, teaX + 38, teaY + 24);
        ctx.stroke();

        // Warm porcelain teacup body
        ctx.fillStyle = COLORS.frostSilver;
        ctx.strokeStyle = COLORS.hearthWarm;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(teaX - 28, teaY - 6);
        ctx.quadraticCurveTo(teaX - 26, teaY + 24, teaX, teaY + 24);
        ctx.quadraticCurveTo(teaX + 26, teaY + 24, teaX + 28, teaY - 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Cup handle
        ctx.beginPath();
        ctx.arc(teaX + 29, teaY + 7, 9, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.strokeStyle = COLORS.hearthWarm;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Golden-amber hot tea liquid surface at rim
        ctx.fillStyle = COLORS.ginkgoGold;
        ctx.beginPath();
        ctx.ellipse(teaX, teaY - 6, 27, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = COLORS.hearthGlow;
        ctx.lineWidth = 1;
        ctx.stroke();

        // 4 Delicate Curling Steam Ribbons rising from the hot tea
        for (let s = 0; s < 4; s++) {
          const offsetX = (s - 1.5) * 11;
          const steamPhase = t * 1.8 + s * 1.3;
          const wave1 = Math.sin(steamPhase) * 9;
          const wave2 = Math.cos(steamPhase * 0.85) * 12;
          const steamH = 68 + (s % 2) * 18;

          const steamGrad = ctx.createLinearGradient(
            teaX,
            teaY - 12,
            teaX,
            teaY - 12 - steamH
          );
          steamGrad.addColorStop(0, 'rgba(231, 239, 245, 0.0)');
          steamGrad.addColorStop(0.25, 'rgba(245, 187, 117, 0.58)');
          steamGrad.addColorStop(0.65, 'rgba(231, 239, 245, 0.36)');
          steamGrad.addColorStop(1, 'rgba(231, 239, 245, 0.0)');

          ctx.strokeStyle = steamGrad;
          ctx.lineWidth = 2.2 - s * 0.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(teaX + offsetX, teaY - 12);
          ctx.bezierCurveTo(
            teaX + offsetX + wave1,
            teaY - 12 - steamH * 0.35,
            teaX + offsetX - wave2,
            teaY - 12 - steamH * 0.7,
            teaX + offsetX + wave1 * 0.6,
            teaY - 12 - steamH
          );
          ctx.stroke();
        }

        ctx.restore();

        // 5C. Subtle Floating Seasonal Terms in Scene 3 & 4 edges
        const wordAppear = easeInOutCubic((t - 7.3) / 1.4);
        for (let wIdx = 0; wIdx < SEASONAL_AMBIENT_WORDS.length; wIdx++) {
          const col = wIdx % 2 === 0 ? 0.18 : 0.82;
          const rowBase = (wIdx / SEASONAL_AMBIENT_WORDS.length + (t - 7.0) * 0.018) % 1;
          const wx = col * width + Math.sin(t + wIdx) * 10;
          const wy = (0.12 + rowBase * 0.76) * height;

          // Keep central reading zone completely clean in Scene 4
          const distFromCenter = Math.hypot((wx - cx) / (width * 0.38), (wy - cy) / (height * 0.28));
          const dimFactor = distFromCenter < 1.0 ? 0.08 : 1 - scene4Settle * 0.45;
          const wAlpha = wordAppear * 0.38 * dimFactor;
          if (wAlpha <= 0.02) continue;

          ctx.save();
          ctx.globalAlpha = wAlpha;
          ctx.font = '400 12.5px "Songti SC", "PingFang SC", serif';
          ctx.fillStyle = wIdx % 2 === 0 ? COLORS.hearthWarm : COLORS.frostSilver;
          ctx.textAlign = 'center';
          ctx.fillText(SEASONAL_AMBIENT_WORDS[wIdx], wx, wy);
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
