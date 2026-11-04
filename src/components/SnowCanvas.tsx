import React, { useEffect, useRef } from 'react';

interface SnowCanvasProps {
  /** Increments when the user triggers the second-stage gift surprise */
  burstSignal: number;
  /** Whether the surprise has been opened (adds warm golden embers rising) */
  warmMode: boolean;
}

interface Snowflake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  speedX: number;
  swingAmp: number;
  swingSpeed: number;
  phase: number;
  opacity: number;
  layer: 0 | 1 | 2;
}

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
}

export const SnowCanvas: React.FC<SnowCanvasProps> = ({ burstSignal, warmMode }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const warmModeRef = useRef(warmMode);
  const sparklesRef = useRef<SparkleParticle[]>([]);

  useEffect(() => {
    warmModeRef.current = warmMode;
  }, [warmMode]);

  // Trigger celebratory warm snow-blossom burst on surprise open
  useEffect(() => {
    if (burstSignal === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;
    const cx = w * 0.5;
    const cy = h * 0.52;

    const palette = ['#fde68a', '#fbbf24', '#ffffff', '#bae6fd', '#fda4af'];
    const newParticles: SparkleParticle[] = [];
    for (let i = 0; i < 48; i++) {
      const angle = (Math.PI * 2 * i) / 48 + (Math.random() - 0.5) * 0.25;
      const speed = 1.6 + Math.random() * 4.2;
      newParticles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        size: 2 + Math.random() * 3.5,
        alpha: 1,
        decay: 0.012 + Math.random() * 0.014,
        color: palette[i % palette.length],
      });
    }
    sparklesRef.current.push(...newParticles);
  }, [burstSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const setSize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    setSize();
    window.addEventListener('resize', setSize, { passive: true });

    // Adaptive particle count for mobile fluency
    const isSmallScreen = width < 480;
    const flakeCount = isSmallScreen ? 68 : 105;

    const flakes: Snowflake[] = Array.from({ length: flakeCount }, (_, i) => {
      const layer = (i % 3) as 0 | 1 | 2;
      const r =
        layer === 2
          ? 2.4 + Math.random() * 2.2
          : layer === 1
          ? 1.4 + Math.random() * 1.4
          : 0.8 + Math.random() * 0.9;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r,
        speedY: (0.35 + layer * 0.35) + Math.random() * 0.55,
        speedX: (Math.random() - 0.5) * 0.35,
        swingAmp: 0.3 + Math.random() * 0.9,
        swingSpeed: 0.008 + Math.random() * 0.015,
        phase: Math.random() * Math.PI * 2,
        opacity: layer === 2 ? 0.82 : layer === 1 ? 0.58 : 0.35,
        layer,
      };
    });

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // Draw snowflakes
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.phase += f.swingSpeed;
        f.y += f.speedY;
        f.x += f.speedX + Math.sin(f.phase) * f.swingAmp;

        if (f.y > height + 12) {
          f.y = -10;
          f.x = Math.random() * width;
        }
        if (f.x > width + 12) f.x = -10;
        if (f.x < -12) f.x = width + 10;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        if (warmModeRef.current && f.layer === 2 && i % 4 === 0) {
          ctx.fillStyle = `rgba(253, 230, 138, ${f.opacity})`;
        } else {
          ctx.fillStyle = `rgba(255, 255, 255, ${f.opacity})`;
        }
        ctx.fill();
      }

      // Draw burst sparkles
      const sparkles = sparklesRef.current;
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const p = sparkles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.045; // subtle gravity
        p.vx *= 0.985;
        p.alpha -= p.decay;

        if (p.alpha <= 0.02) {
          sparkles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', setSize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="snow-canvas"
      aria-hidden="true"
    />
  );
};
