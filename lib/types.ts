export enum GameState {
  MENU = 'menu',
  PLAYING = 'playing',
  PAUSED = 'paused',
  GAME_OVER = 'game_over',
}

export enum BlockType {
  AIR = 0,
  GRASS = 1,
  DIRT = 2,
  STONE = 3,
  SAND = 4,
  WATER = 5,
  WOOD = 6,
  LEAVES = 7,
  BRICK = 8,
  GLASS = 9,
}

export const BLOCK_COLORS: Record<BlockType, string> = {
  [BlockType.AIR]: '#000000',
  [BlockType.GRASS]: '#4a8f3c',
  [BlockType.DIRT]: '#8b6b4c',
  [BlockType.STONE]: '#808080',
  [BlockType.SAND]: '#e6d59e',
  [BlockType.WATER]: '#3498db',
  [BlockType.WOOD]: '#6b4423',
  [BlockType.LEAVES]: '#2d5a1d',
  [BlockType.BRICK]: '#b35a3a',
  [BlockType.GLASS]: '#add8e6',
};

export const BLOCK_NAMES: Record<BlockType, string> = {
  [BlockType.AIR]: 'Air',
  [BlockType.GRASS]: 'Grass',
  [BlockType.DIRT]: 'Dirt',
  [BlockType.STONE]: 'Stone',
  [BlockType.SAND]: 'Sand',
  [BlockType.WATER]: 'Water',
  [BlockType.WOOD]: 'Wood',
  [BlockType.LEAVES]: 'Leaves',
  [BlockType.BRICK]: 'Brick',
  [BlockType.GLASS]: 'Glass',
};

export interface ChunkData {
  x: number;
  z: number;
  blocks: Uint8Array;
}

export interface PlayerState {
  position: [number, number, number];
  rotation: [number, number];
  velocity: [number, number, number];
  isFlying: boolean;
  selectedBlock: BlockType;
}

export interface GameStats {
  blocksPlaced: number;
  blocksDestroyed: number;
  sessionTime: number;
  score: number;
}

export const CHUNK_SIZE = 16;
export const CHUNK_HEIGHT = 64;
export const RENDER_DISTANCE = 3;
