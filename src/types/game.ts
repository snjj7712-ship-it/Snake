export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'WON';

export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export type SpeedPreset = 'CHILL' | 'CLASSIC' | 'TURBO';

export type WallMode = 'SOLID' | 'WRAP';

export interface Point {
  x: number;
  y: number;
}

export interface SpeedConfig {
  label: string;
  baseMs: number;
  minMs: number;
  stepMs: number;
}

export const GRID_SIZE = 20;

export const DIRECTION_VECTORS: Record<Direction, Point> = {
  UP: { x: 0, y: -1 },
  DOWN: { x: 0, y: 1 },
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 },
};

export const OPPOSITE_DIRECTION: Record<Direction, Direction> = {
  UP: 'DOWN',
  DOWN: 'UP',
  LEFT: 'RIGHT',
  RIGHT: 'LEFT',
};

export const SPEED_CONFIGS: Record<SpeedPreset, SpeedConfig> = {
  CHILL: { label: 'Chill', baseMs: 165, minMs: 95, stepMs: 1.5 },
  CLASSIC: { label: 'Classic', baseMs: 125, minMs: 65, stepMs: 2 },
  TURBO: { label: 'Turbo', baseMs: 90, minMs: 48, stepMs: 2 },
};

export const INITIAL_SNAKE: Point[] = [
  { x: 10, y: 10 },
  { x: 9, y: 10 },
  { x: 8, y: 10 },
];
