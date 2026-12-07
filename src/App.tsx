import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SnakeBoard } from './components/SnakeBoard';
import {
  DIRECTION_VECTORS,
  Direction,
  GRID_SIZE,
  GameState,
  INITIAL_SNAKE,
  OPPOSITE_DIRECTION,
  Point,
  SPEED_CONFIGS,
  SpeedPreset,
  WallMode,
} from './types/game';
import { soundEngine } from './utils/sound';

const BEST_SCORE_STORAGE_KEY = 'snake_arcade_best_score_v1';

function getStoredBestScore(): number {
  try {
    const raw = localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score: number) {
  try {
    localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(score));
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

function spawnFoodForSnake(occupiedSnake: Point[]): Point | null {
  const occupied = new Set(occupiedSnake.map((seg) => `${seg.x},${seg.y}`));
  const freeCells: Point[] = [];

  for (let x = 0; x < GRID_SIZE; x++) {
    for (let y = 0; y < GRID_SIZE; y++) {
      if (!occupied.has(`${x},${y}`)) {
        freeCells.push({ x, y });
      }
    }
  }

  if (freeCells.length === 0) return null;
  return freeCells[Math.floor(Math.random() * freeCells.length)];
}

export default function App() {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [snake, setSnake] = useState<Point[]>(INITIAL_SNAKE);
  const [food, setFood] = useState<Point | null>(() => spawnFoodForSnake(INITIAL_SNAKE));
  const [direction, setDirection] = useState<Direction>('RIGHT');
  const [score, setScore] = useState<number>(0);
  const [bestScore, setBestScore] = useState<number>(() => getStoredBestScore());
  const [isNewBest, setIsNewBest] = useState<boolean>(false);
  const [speedPreset, setSpeedPreset] = useState<SpeedPreset>('CLASSIC');
  const [wallMode, setWallMode] = useState<WallMode>('SOLID');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // Mutable refs for deterministic tick stepping without stale closures
  const snakeRef = useRef<Point[]>(INITIAL_SNAKE);
  const foodRef = useRef<Point | null>(food);
  const directionRef = useRef<Direction>('RIGHT');
  const queueRef = useRef<Direction[]>([]);
  const scoreRef = useRef<number>(0);
  const bestScoreRef = useRef<number>(bestScore);
  const gameStateRef = useRef<GameState>('TITLE_MENU');
  const speedPresetRef = useRef<SpeedPreset>(speedPreset);
  const wallModeRef = useRef<WallMode>(wallMode);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    speedPresetRef.current = speedPreset;
  }, [speedPreset]);

  useEffect(() => {
    wallModeRef.current = wallMode;
  }, [wallMode]);

  useEffect(() => {
    soundEngine.setEnabled(soundEnabled);
  }, [soundEnabled]);

  const clearLoopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const getCurrentTickMs = useCallback(() => {
    const cfg = SPEED_CONFIGS[speedPresetRef.current];
    return Math.max(cfg.minMs, Math.round(cfg.baseMs - scoreRef.current * cfg.stepMs));
  }, []);

  const finishGame = useCallback(
    (won: boolean) => {
      clearLoopTimer();
      const nextState: GameState = won ? 'WON' : 'GAME_OVER';
      gameStateRef.current = nextState;
      setGameState(nextState);

      if (won) {
        soundEngine.playWin();
      } else {
        soundEngine.playGameOver();
      }
    },
    [clearLoopTimer]
  );

  const scheduleNextTick = useCallback(
    (stepFn: () => void) => {
      clearLoopTimer();
      timerRef.current = window.setTimeout(() => {
        if (gameStateRef.current === 'PLAYING') {
          stepFn();
        }
      }, getCurrentTickMs());
    },
    [clearLoopTimer, getCurrentTickMs]
  );

  const stepGame = useCallback(() => {
    if (gameStateRef.current !== 'PLAYING') return;

    if (queueRef.current.length > 0) {
      const nextDir = queueRef.current.shift()!;
      directionRef.current = nextDir;
      setDirection(nextDir);
    }

    const currentSnake = snakeRef.current;
    const head = currentSnake[0];
    const vec = DIRECTION_VECTORS[directionRef.current];
    let nextX = head.x + vec.x;
    let nextY = head.y + vec.y;

    if (wallModeRef.current === 'WRAP') {
      nextX = (nextX + GRID_SIZE) % GRID_SIZE;
      nextY = (nextY + GRID_SIZE) % GRID_SIZE;
    } else if (nextX < 0 || nextX >= GRID_SIZE || nextY < 0 || nextY >= GRID_SIZE) {
      finishGame(false);
      return;
    }

    const nextHead: Point = { x: nextX, y: nextY };
    const currentFood = foodRef.current;
    const willEat =
      currentFood !== null && nextHead.x === currentFood.x && nextHead.y === currentFood.y;

    // Exclude tail tip from self-collision check when not growing this tick
    const collisionBody = willEat ? currentSnake : currentSnake.slice(0, -1);
    const hitSelf = collisionBody.some(
      (seg) => seg.x === nextHead.x && seg.y === nextHead.y
    );

    if (hitSelf) {
      finishGame(false);
      return;
    }

    const nextSnake = [nextHead, ...currentSnake];
    if (!willEat) {
      nextSnake.pop();
    }

    snakeRef.current = nextSnake;
    setSnake(nextSnake);

    if (willEat) {
      const nextScore = scoreRef.current + 1;
      scoreRef.current = nextScore;
      setScore(nextScore);

      if (nextScore > bestScoreRef.current) {
        bestScoreRef.current = nextScore;
        setBestScore(nextScore);
        setIsNewBest(true);
        saveBestScore(nextScore);
      }

      soundEngine.playEat(nextScore);

      const nextFood = spawnFoodForSnake(nextSnake);
      foodRef.current = nextFood;
      setFood(nextFood);

      if (!nextFood) {
        finishGame(true);
        return;
      }
    }

    scheduleNextTick(stepGame);
  }, [finishGame, scheduleNextTick]);

  const startGame = useCallback(() => {
    clearLoopTimer();

    const freshSnake = INITIAL_SNAKE.map((p) => ({ ...p }));
    const freshFood = spawnFoodForSnake(freshSnake);

    snakeRef.current = freshSnake;
    foodRef.current = freshFood;
    directionRef.current = 'RIGHT';
    queueRef.current = [];
    scoreRef.current = 0;
    gameStateRef.current = 'PLAYING';

    setSnake(freshSnake);
    setFood(freshFood);
    setDirection('RIGHT');
    setScore(0);
    setIsNewBest(false);
    setGameState('PLAYING');

    soundEngine.playPause(false);
    scheduleNextTick(stepGame);
  }, [clearLoopTimer, scheduleNextTick, stepGame]);

  const togglePause = useCallback(() => {
    if (gameStateRef.current === 'PLAYING') {
      clearLoopTimer();
      gameStateRef.current = 'PAUSED';
      setGameState('PAUSED');
      soundEngine.playPause(true);
    } else if (gameStateRef.current === 'PAUSED') {
      gameStateRef.current = 'PLAYING';
      setGameState('PLAYING');
      soundEngine.playPause(false);
      scheduleNextTick(stepGame);
    }
  }, [clearLoopTimer, scheduleNextTick, stepGame]);

  const queueDirection = useCallback((nextDir: Direction) => {
    if (gameStateRef.current !== 'PLAYING') return;

    const lastPlanned =
      queueRef.current.length > 0
        ? queueRef.current[queueRef.current.length - 1]
        : directionRef.current;

    if (nextDir === lastPlanned || OPPOSITE_DIRECTION[lastPlanned] === nextDir) {
      return;
    }

    if (queueRef.current.length < 2) {
      queueRef.current.push(nextDir);
      soundEngine.playTurn();
    }
  }, []);

  useEffect(() => {
    return () => clearLoopTimer();
  }, [clearLoopTimer]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();

      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        e.preventDefault();
      }

      if (key === ' ' || key === 'enter') {
        const state = gameStateRef.current;
        if (state === 'TITLE_MENU' || state === 'GAME_OVER' || state === 'WON') {
          startGame();
        } else if (key === ' ') {
          togglePause();
        }
        return;
      }

      if (key === 'r') {
        startGame();
        return;
      }

      if (key === 'm') {
        setSoundEnabled((prev) => !prev);
        return;
      }

      if (key === 'arrowup' || key === 'w') queueDirection('UP');
      else if (key === 'arrowdown' || key === 's') queueDirection('DOWN');
      else if (key === 'arrowleft' || key === 'a') queueDirection('LEFT');
      else if (key === 'arrowright' || key === 'd') queueDirection('RIGHT');
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [queueDirection, startGame, togglePause]);

  const currentTickSpeed = Math.max(
    SPEED_CONFIGS[speedPreset].minMs,
    Math.round(SPEED_CONFIGS[speedPreset].baseMs - score * SPEED_CONFIGS[speedPreset].stepMs)
  );

  const isPlayingOrPaused = gameState === 'PLAYING' || gameState === 'PAUSED';

  return (
    <div className="min-h-screen bg-[#0B1118] text-slate-100 flex flex-col">
      {/* Compact single-row header */}
      <header className="border-b border-slate-800/80 bg-[#0B1118]">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          <span className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0">
            Snake Arcade
          </span>

          <div className="hidden sm:flex items-center gap-4 text-sm text-slate-400">
            <span>
              Score{' '}
              <strong className="font-[family-name:var(--font-mono)] font-semibold tabular-nums text-slate-100">
                {score}
              </strong>
            </span>
            <span aria-hidden="true" className="text-slate-700">
              ·
            </span>
            <span>
              Best{' '}
              <strong className="font-[family-name:var(--font-mono)] font-semibold tabular-nums text-emerald-400">
                {bestScore}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-[#111A24] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors duration-150 hover:border-slate-700 hover:bg-slate-800/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4 text-slate-500" aria-hidden="true" />
              )}
              <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Arena Workspace */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 py-6 sm:px-6 lg:py-8">
        <div className="grid w-full grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,560px)_1fr] lg:gap-10">
          {/* Primary Focal Anchor: Game Canvas */}
          <div className="mx-auto w-full max-w-[560px]">
            <SnakeBoard
              snake={snake}
              food={food}
              direction={direction}
              gameState={gameState}
              wallMode={wallMode}
              score={score}
              bestScore={bestScore}
              isNewBest={isNewBest}
              onStart={startGame}
              onResume={togglePause}
              onSwipeDirection={queueDirection}
            />

            {/* Touch D-Pad for mobile and tablet viewports */}
            <div
              className="mt-5 grid grid-cols-3 grid-rows-2 gap-2.5 max-w-[228px] mx-auto lg:hidden"
              role="group"
              aria-label="Directional controls"
            >
              <button
                type="button"
                onClick={() => queueDirection('UP')}
                aria-label="Move up"
                className="col-start-2 row-start-1 flex min-h-[48px] min-w-[48px] items-center justify-center rounded-lg border border-slate-800 bg-[#111A24] text-slate-200 active:bg-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-400 cursor-pointer"
              >
                <ChevronUp className="h-6 w-6" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => queueDirection('LEFT')}
                aria-label="Move left"
                className="col-start-1 row-start-2 flex min-h-[48px] min-w-[48px] items-center justify-center rounded-lg border border-slate-800 bg-[#111A24] text-slate-200 active:bg-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-400 cursor-pointer"
              >
                <ChevronLeft className="h-6 w-6" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => queueDirection('DOWN')}
                aria-label="Move down"
                className="col-start-2 row-start-2 flex min-h-[48px] min-w-[48px] items-center justify-center rounded-lg border border-slate-800 bg-[#111A24] text-slate-200 active:bg-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-400 cursor-pointer"
              >
                <ChevronDown className="h-6 w-6" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => queueDirection('RIGHT')}
                aria-label="Move right"
                className="col-start-3 row-start-2 flex min-h-[48px] min-w-[48px] items-center justify-center rounded-lg border border-slate-800 bg-[#111A24] text-slate-200 active:bg-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-400 cursor-pointer"
              >
                <ChevronRight className="h-6 w-6" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Right Structural Panel: Stats, Settings & Controls */}
          <aside className="mx-auto flex w-full max-w-[560px] flex-col gap-6 rounded-xl border border-slate-800 bg-[#111A24] p-6 lg:max-w-none">
            {/* Score & Length Readout */}
            <div className="grid grid-cols-3 gap-4 border-b border-slate-800/80 pb-5">
              <div>
                <div className="text-xs font-medium text-slate-400">Score</div>
                <div className="mt-1 font-[family-name:var(--font-mono)] text-2xl font-bold tabular-nums text-slate-50">
                  {score}
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-slate-400">Best Score</div>
                <div className="mt-1 font-[family-name:var(--font-mono)] text-2xl font-bold tabular-nums text-emerald-400">
                  {bestScore}
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-slate-400">Length</div>
                <div className="mt-1 font-[family-name:var(--font-mono)] text-2xl font-bold tabular-nums text-slate-200">
                  {snake.length}
                </div>
              </div>
            </div>

            {/* Action Controls */}
            <div className="flex flex-wrap items-center gap-3">
              {isPlayingOrPaused ? (
                <button
                  type="button"
                  onClick={togglePause}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors duration-150 hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {gameState === 'PAUSED' ? (
                    <>
                      <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                      Resume
                    </>
                  ) : (
                    <>
                      <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
                      Pause
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startGame}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors duration-150 hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  {gameState === 'TITLE_MENU' ? 'Start Game' : 'Play Again'}
                </button>
              )}

              <button
                type="button"
                onClick={startGame}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800/60 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors duration-150 hover:bg-slate-700/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Restart
              </button>
            </div>

            {/* Game Settings */}
            <div className="space-y-4 border-t border-slate-800/80 pt-5">
              <div>
                <div className="flex items-center justify-between text-xs font-medium text-slate-400 mb-2">
                  <span>Speed</span>
                  <span className="font-[family-name:var(--font-mono)] tabular-nums text-slate-300">
                    {currentTickSpeed} ms/tick
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#0B1118] p-1 border border-slate-800/80">
                  {(['CHILL', 'CLASSIC', 'TURBO'] as SpeedPreset[]).map((preset) => {
                    const active = speedPreset === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setSpeedPreset(preset)}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-slate-800 text-slate-50 shadow-sm'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {SPEED_CONFIGS[preset].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-400 mb-2">Walls</div>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#0B1118] p-1 border border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => setWallMode('SOLID')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                      wallMode === 'SOLID'
                        ? 'bg-slate-800 text-slate-50 shadow-sm'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Solid Walls
                  </button>
                  <button
                    type="button"
                    onClick={() => setWallMode('WRAP')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                      wallMode === 'WRAP'
                        ? 'bg-slate-800 text-slate-50 shadow-sm'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Wrap Around
                  </button>
                </div>
              </div>
            </div>

            {/* Keyboard Shortcuts Reference */}
            <div className="border-t border-slate-800/80 pt-5">
              <h3 className="text-xs font-semibold text-slate-300 mb-3">Controls</h3>
              <dl className="space-y-2 text-xs text-slate-400">
                <div className="flex items-center justify-between gap-4">
                  <dt>Move</dt>
                  <dd className="font-[family-name:var(--font-mono)] text-slate-200">
                    Arrow Keys / WASD
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt>Pause / Resume</dt>
                  <dd className="font-[family-name:var(--font-mono)] text-slate-200">
                    Space
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt>Quick Restart</dt>
                  <dd className="font-[family-name:var(--font-mono)] text-slate-200">
                    R
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt>Toggle Sound</dt>
                  <dd className="font-[family-name:var(--font-mono)] text-slate-200">
                    M
                  </dd>
                </div>
              </dl>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
