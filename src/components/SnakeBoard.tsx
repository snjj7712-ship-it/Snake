import React, { useEffect, useRef } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import {
  Direction,
  GRID_SIZE,
  GameState,
  Point,
  WallMode,
} from '../types/game';

interface SnakeBoardProps {
  snake: Point[];
  food: Point | null;
  direction: Direction;
  gameState: GameState;
  wallMode: WallMode;
  score: number;
  bestScore: number;
  isNewBest: boolean;
  onStart: () => void;
  onResume: () => void;
  onSwipeDirection: (dir: Direction) => void;
}

export const SnakeBoard: React.FC<SnakeBoardProps> = ({
  snake,
  food,
  direction,
  gameState,
  wallMode,
  score,
  bestScore,
  isNewBest,
  onStart,
  onResume,
  onSwipeDirection,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;

    const renderBoard = () => {
      const rect = wrapper.getBoundingClientRect();
      const size = Math.max(240, Math.floor(rect.width));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);

      const cellSize = size / GRID_SIZE;

      // Checkerboard arena surface for crisp spatial alignment
      for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          ctx.fillStyle = (x + y) % 2 === 0 ? '#101923' : '#131E2A';
          ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
        }
      }

      // Subtle border indicator for Wrap vs Solid walls
      if (wallMode === 'WRAP') {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.strokeRect(2, 2, size - 4, size - 4);
        ctx.restore();
      } else {
        ctx.save();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, size - 2, size - 2);
        ctx.restore();
      }

      // Draw Food (apple with leaf detail for shape + color clarity)
      if (food) {
        const cx = food.x * cellSize + cellSize / 2;
        const cy = food.y * cellSize + cellSize / 2;
        const radius = cellSize * 0.36;

        // Soft ambient glow behind fruit
        ctx.fillStyle = 'rgba(244, 63, 94, 0.18)';
        ctx.beginPath();
        ctx.arc(cx, cy, radius * 1.4, 0, Math.PI * 2);
        ctx.fill();

        // Fruit body
        ctx.fillStyle = '#F43F5E';
        ctx.beginPath();
        ctx.arc(cx, cy + radius * 0.08, radius, 0, Math.PI * 2);
        ctx.fill();

        // Crisp specular highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
        ctx.beginPath();
        ctx.arc(
          cx - radius * 0.3,
          cy - radius * 0.22,
          radius * 0.24,
          0,
          Math.PI * 2
        );
        ctx.fill();

        // Small green leaf stem
        ctx.fillStyle = '#34D399';
        ctx.beginPath();
        ctx.ellipse(
          cx + radius * 0.16,
          cy - radius * 0.85,
          radius * 0.32,
          radius * 0.16,
          -Math.PI / 5,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      // Draw Snake from tail to head
      for (let i = snake.length - 1; i >= 0; i--) {
        const seg = snake[i];
        const isHead = i === 0;
        const isTail = i === snake.length - 1;
        const progress = snake.length > 1 ? i / (snake.length - 1) : 0;

        // Smooth emerald interpolation from head (#34D399) to tail (#059669)
        const r = Math.round(52 - progress * 47);
        const g = Math.round(211 - progress * 61);
        const b = Math.round(153 - progress * 48);

        const pad = isHead ? cellSize * 0.07 : isTail ? cellSize * 0.16 : cellSize * 0.11;
        const x = seg.x * cellSize + pad;
        const y = seg.y * cellSize + pad;
        const segSize = cellSize - pad * 2;
        const cornerRadius = isHead ? cellSize * 0.28 : cellSize * 0.22;

        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.beginPath();
        ctx.roundRect(x, y, segSize, segSize, cornerRadius);
        ctx.fill();

        // Head directional eyes
        if (isHead) {
          const eyeRadius = Math.max(1.8, cellSize * 0.085);
          const pupilRadius = eyeRadius * 0.55;
          const centerX = seg.x * cellSize + cellSize / 2;
          const centerY = seg.y * cellSize + cellSize / 2;
          const forwardOffset = cellSize * 0.16;
          const sideOffset = cellSize * 0.19;

          let leftEye: Point;
          let rightEye: Point;
          let pupilShift: Point;

          switch (direction) {
            case 'UP':
              leftEye = { x: centerX - sideOffset, y: centerY - forwardOffset };
              rightEye = { x: centerX + sideOffset, y: centerY - forwardOffset };
              pupilShift = { x: 0, y: -eyeRadius * 0.25 };
              break;
            case 'DOWN':
              leftEye = { x: centerX - sideOffset, y: centerY + forwardOffset };
              rightEye = { x: centerX + sideOffset, y: centerY + forwardOffset };
              pupilShift = { x: 0, y: eyeRadius * 0.25 };
              break;
            case 'LEFT':
              leftEye = { x: centerX - forwardOffset, y: centerY - sideOffset };
              rightEye = { x: centerX - forwardOffset, y: centerY + sideOffset };
              pupilShift = { x: -eyeRadius * 0.25, y: 0 };
              break;
            case 'RIGHT':
              leftEye = { x: centerX + forwardOffset, y: centerY - sideOffset };
              rightEye = { x: centerX + forwardOffset, y: centerY + sideOffset };
              pupilShift = { x: eyeRadius * 0.25, y: 0 };
              break;
          }

          [leftEye, rightEye].forEach((eye) => {
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(eye.x, eye.y, eyeRadius, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#0F172A';
            ctx.beginPath();
            ctx.arc(
              eye.x + pupilShift.x,
              eye.y + pupilShift.y,
              pupilRadius,
              0,
              Math.PI * 2
            );
            ctx.fill();
          });
        }
      }

      ctx.restore();
    };

    renderBoard();

    const observer = new ResizeObserver(() => {
      renderBoard();
    });
    observer.observe(wrapper);

    return () => observer.disconnect();
  }, [snake, food, direction, wallMode]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.changedTouches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    const touch = e.changedTouches[0];
    if (!start || !touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    touchStartRef.current = null;

    if (Math.abs(dx) < 22 && Math.abs(dy) < 22) return;

    if (Math.abs(dx) > Math.abs(dy)) {
      onSwipeDirection(dx > 0 ? 'RIGHT' : 'LEFT');
    } else {
      onSwipeDirection(dy > 0 ? 'DOWN' : 'UP');
    }
  };

  const showOverlay = gameState !== 'PLAYING';

  return (
    <div
      ref={wrapperRef}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative aspect-square w-full overflow-hidden rounded-xl border border-slate-800 bg-[#101923] touch-none select-none"
    >
      <canvas
        ref={canvasRef}
        className="block h-full w-full"
        aria-label="Snake game board"
      />

      {showOverlay && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B1118]/82 px-6 text-center backdrop-blur-[3px] transition-opacity duration-150">
          {gameState === 'TITLE_MENU' && (
            <>
              <h2 className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight text-slate-50">
                Ready to Play
              </h2>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-slate-300">
                Collect apples to grow longer. Avoid running into yourself
                {wallMode === 'SOLID' ? ' or the arena walls.' : '; walls wrap across.'}
              </p>
              <button
                type="button"
                onClick={onStart}
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 transition-transform duration-150 hover:bg-emerald-400 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                Start Game
              </button>
              <p className="mt-3 font-[family-name:var(--font-mono)] text-xs text-slate-400">
                Press Space or Enter
              </p>
            </>
          )}

          {gameState === 'PAUSED' && (
            <>
              <h2 className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight text-slate-50">
                Game Paused
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                Current score: <span className="font-[family-name:var(--font-mono)] font-semibold tabular-nums text-slate-100">{score}</span>
              </p>
              <div className="mt-6 flex items-center gap-3">
                <button
                  type="button"
                  onClick={onResume}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 transition-transform duration-150 hover:bg-emerald-400 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  Resume
                </button>
                <button
                  type="button"
                  onClick={onStart}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-5 py-3 text-sm font-medium text-slate-200 transition-colors duration-150 hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Restart
                </button>
              </div>
            </>
          )}

          {(gameState === 'GAME_OVER' || gameState === 'WON') && (
            <>
              <h2 className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight text-slate-50">
                {gameState === 'WON' ? 'Board Cleared' : 'Game Over'}
              </h2>
              <div className="mt-3 flex items-center gap-3 text-sm text-slate-300">
                <span>
                  Score{' '}
                  <strong className="font-[family-name:var(--font-mono)] tabular-nums text-slate-50">
                    {score}
                  </strong>
                </span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span>
                  Best{' '}
                  <strong className="font-[family-name:var(--font-mono)] tabular-nums text-slate-50">
                    {bestScore}
                  </strong>
                </span>
              </div>
              {isNewBest && score > 0 && (
                <p className="mt-2 text-xs font-medium text-amber-400">
                  New personal best
                </p>
              )}
              <button
                type="button"
                onClick={onStart}
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 transition-transform duration-150 hover:bg-emerald-400 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Play Again
              </button>
              <p className="mt-3 font-[family-name:var(--font-mono)] text-xs text-slate-400">
                Press Space to play again
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
};
