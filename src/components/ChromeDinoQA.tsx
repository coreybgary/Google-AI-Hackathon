import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';

interface ChromeDinoQAProps {
  isFeedLocked: boolean;
  schemaCompliancePct: number;
}

interface Obstacle {
  id: number;
  x: number;
  width: number;
  height: number;
  label: string;
}

const OBSTACLE_LABELS = ['MICROS', '10X', 'DRIFT', 'NULL', 'DUP', '-$4.2K'];

const GROUND_Y = 92;
const DINO_X = 48;
const DINO_W = 36;
const DINO_H = 38;

// Pixel-art Chrome T-Rex SVG (crisp 20x22 grid)
const PixelTRexSvg: React.FC<{
  legFrame: 0 | 1;
  crashed: boolean;
  locked: boolean;
}> = ({ legFrame, crashed, locked }) => {
  const fill = locked ? '#047857' : '#334155';
  return (
    <svg
      width={DINO_W}
      height={DINO_H}
      viewBox="0 0 20 22"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Head & Snout */}
      <rect x="10" y="0" width="8" height="1" fill={fill} />
      <rect x="9" y="1" width="10" height="5" fill={fill} />
      <rect x="9" y="6" width="5" height="2" fill={fill} />
      <rect x="14" y="7" width="4" height="1" fill={fill} />
      {/* Eye */}
      {crashed ? (
        <>
          <rect x="11" y="2" width="1" height="1" fill="#FFFFFF" />
          <rect x="13" y="2" width="1" height="1" fill="#FFFFFF" />
          <rect x="12" y="3" width="1" height="1" fill="#FFFFFF" />
        </>
      ) : (
        <rect x="12" y="2" width="2" height="2" fill="#FFFFFF" />
      )}
      {/* Neck & Torso */}
      <rect x="7" y="7" width="6" height="3" fill={fill} />
      <rect x="5" y="9" width="8" height="6" fill={fill} />
      <rect x="4" y="10" width="9" height="4" fill={fill} />
      {/* Tiny Arm */}
      <rect x="13" y="10" width="3" height="1" fill={fill} />
      <rect x="15" y="11" width="1" height="2" fill={fill} />
      {/* Tail */}
      <rect x="0" y="9" width="1" height="3" fill={fill} />
      <rect x="1" y="10" width="1" height="3" fill={fill} />
      <rect x="2" y="11" width="2" height="3" fill={fill} />
      <rect x="3" y="12" width="2" height="3" fill={fill} />
      {/* Lower Hip */}
      <rect x="5" y="15" width="6" height="2" fill={fill} />
      {/* Legs (alternating stride) */}
      {legFrame === 0 ? (
        <>
          <rect x="5" y="17" width="2" height="4" fill={fill} />
          <rect x="5" y="21" width="3" height="1" fill={fill} />
          <rect x="9" y="17" width="2" height="2" fill={fill} />
          <rect x="9" y="19" width="3" height="1" fill={fill} />
        </>
      ) : (
        <>
          <rect x="5" y="17" width="2" height="2" fill={fill} />
          <rect x="5" y="19" width="3" height="1" fill={fill} />
          <rect x="9" y="17" width="2" height="4" fill={fill} />
          <rect x="9" y="21" width="3" height="1" fill={fill} />
        </>
      )}
    </svg>
  );
};

// Pixel-art Cactus SVG
const PixelCactusSvg: React.FC<{ width: number; height: number }> = ({
  width,
  height,
}) => (
  <svg
    width={width}
    height={height}
    viewBox="0 0 12 18"
    shapeRendering="crispEdges"
    aria-hidden="true"
  >
    <rect x="5" y="1" width="2" height="17" fill="#475569" />
    <rect x="4" y="2" width="4" height="16" fill="#475569" />
    <rect x="1" y="5" width="2" height="5" fill="#475569" />
    <rect x="2" y="9" width="3" height="2" fill="#475569" />
    <rect x="9" y="4" width="2" height="6" fill="#475569" />
    <rect x="7" y="8" width="3" height="2" fill="#475569" />
  </svg>
);

export const ChromeDinoQA: React.FC<ChromeDinoQAProps> = ({
  isFeedLocked,
  schemaCompliancePct,
}) => {
  const [status, setStatus] = useState<'idle' | 'running' | 'crashed'>('idle');
  const [dinoY, setDinoY] = useState(0); // height above ground
  const [legFrame, setLegFrame] = useState<0 | 1>(0);
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({
    status: 'idle' as 'idle' | 'running' | 'crashed',
    dinoY: 0,
    velY: 0,
    obstacles: [] as Obstacle[],
    nextId: 1,
    spawnTimer: 0,
    score: 0,
    frameCount: 0,
  });

  const resetAndStart = useCallback(() => {
    stateRef.current = {
      status: 'running',
      dinoY: 0,
      velY: 9.8,
      obstacles: [{ id: 1, x: 540, width: 18, height: 28, label: 'MICROS' }],
      nextId: 2,
      spawnTimer: 45,
      score: 0,
      frameCount: 0,
    };
    setDinoY(0);
    setObstacles(stateRef.current.obstacles);
    setScore(0);
    setStatus('running');
  }, []);

  const triggerJump = useCallback(() => {
    const s = stateRef.current;
    if (s.status === 'idle' || s.status === 'crashed') {
      resetAndStart();
      return;
    }
    if (s.dinoY <= 1) {
      s.velY = 9.8;
    }
  }, [resetAndStart]);

  useEffect(() => {
    if (status !== 'running') return;
    let rafId = 0;

    const tick = () => {
      const s = stateRef.current;
      if (s.status !== 'running') return;

      s.frameCount++;
      // Physics
      s.dinoY += s.velY;
      s.velY -= 0.62;
      if (s.dinoY < 0) {
        s.dinoY = 0;
        s.velY = 0;
      }

      // Move obstacles
      const speed = Math.min(8.5, 4.8 + s.score / 250);
      s.obstacles = s.obstacles
        .map((o) => ({ ...o, x: o.x - speed }))
        .filter((o) => o.x + o.width > -20);

      // Spawn new QA anomaly cacti
      s.spawnTimer--;
      if (s.spawnTimer <= 0) {
        const label =
          OBSTACLE_LABELS[Math.floor(Math.random() * OBSTACLE_LABELS.length)];
        const h = 24 + (s.nextId % 2) * 8;
        s.obstacles.push({
          id: s.nextId++,
          x: 720,
          width: 18,
          height: h,
          label,
        });
        s.spawnTimer = 62 + Math.floor(Math.random() * 44);
      }

      // Collision check (generous pixel hitbox)
      const dinoLeft = DINO_X + 8;
      const dinoRight = DINO_X + DINO_W - 8;
      const dinoBottom = s.dinoY;
      for (const o of s.obstacles) {
        const obsLeft = o.x + 2;
        const obsRight = o.x + o.width - 2;
        if (dinoRight > obsLeft && dinoLeft < obsRight && dinoBottom < o.height - 4) {
          s.status = 'crashed';
          setStatus('crashed');
          setHighScore((prev) => Math.max(prev, Math.floor(s.score)));
          return;
        }
      }

      s.score += 0.25;
      if (s.frameCount % 6 === 0) {
        setLegFrame((f) => (f === 0 ? 1 : 0));
      }
      setDinoY(s.dinoY);
      setObstacles([...s.obstacles]);
      setScore(Math.floor(s.score));

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [status]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      e.preventDefault();
      triggerJump();
    }
  };

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onClick={triggerJump}
      role="region"
      aria-label="Pre-Flight QA Chrome Dinosaur Runner"
      className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-slate-900 transition-colors hover:border-slate-300"
    >
      <div className="flex items-center justify-between gap-4 mb-1">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-900">
            {isFeedLocked
              ? 'Feed Verified — Meridian Track Clear'
              : status === 'crashed'
                ? 'Anomaly Hit — Click or Press Space to Retry'
                : 'No Unverified Feeds Allowed · Pre-Flight QA Runner'}
          </span>
          <span className="hidden sm:inline text-slate-400" aria-hidden="true">
            ·
          </span>
          <span className="hidden sm:inline text-slate-500">
            {status === 'running'
              ? 'Press Space or click to jump over QA defects'
              : `Schema ${schemaCompliancePct.toFixed(1)}% · Click track or press Space to jump`}
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono tabular-nums shrink-0">
          <span className="text-slate-400">
            HI {String(highScore).padStart(5, '0')}
          </span>
          <span className="font-semibold text-slate-900">
            {String(score).padStart(5, '0')}
          </span>
          {status === 'crashed' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                resetAndStart();
              }}
              aria-label="Restart QA Dino Runner"
              className="p-1 text-slate-600 hover:text-slate-900 rounded"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Horizon Track */}
      <div className="relative h-[106px] w-full overflow-hidden">
        {/* Ground Dotted Line */}
        <div
          className="absolute left-0 right-0 border-b border-dashed border-slate-300"
          style={{ top: `${GROUND_Y}px` }}
        />

        {/* Subtle pixel clouds */}
        <div className="absolute top-3 left-[22%] w-10 h-2 bg-slate-100 rounded-xs" />
        <div className="absolute top-6 left-[64%] w-14 h-2 bg-slate-100 rounded-xs" />

        {/* T-Rex */}
        <div
          className="absolute will-change-transform"
          style={{
            left: `${DINO_X}px`,
            top: `${GROUND_Y - DINO_H - dinoY}px`,
          }}
        >
          <PixelTRexSvg
            legFrame={legFrame}
            crashed={status === 'crashed'}
            locked={isFeedLocked}
          />
        </div>

        {/* Idle static preview cactus or live scrolling obstacles */}
        {status === 'idle' ? (
          <div
            className="absolute flex flex-col items-center"
            style={{
              left: '520px',
              top: `${GROUND_Y - 28}px`,
            }}
          >
            <PixelCactusSvg width={18} height={28} />
            <span className="text-[9px] font-mono text-slate-400 mt-1">
              USD_MICROS
            </span>
          </div>
        ) : (
          obstacles.map((o) => (
            <div
              key={o.id}
              className="absolute flex flex-col items-center will-change-transform"
              style={{
                left: `${o.x}px`,
                top: `${GROUND_Y - o.height}px`,
              }}
            >
              <PixelCactusSvg width={o.width} height={o.height} />
              <span className="text-[9px] font-mono text-slate-500 mt-1">
                {o.label}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
