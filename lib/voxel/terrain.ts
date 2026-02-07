import { createNoise2D } from 'simplex-noise';
import { BlockType, CHUNK_SIZE, CHUNK_HEIGHT, ChunkData } from '../types';

const noise2D = createNoise2D();

// Multi-octave noise for more natural terrain
function octaveNoise(x: number, z: number, octaves: number, persistence: number): number {
  let total = 0;
  let frequency = 1;
  let amplitude = 1;
  let maxValue = 0;

  for (let i = 0; i < octaves; i++) {
    total += noise2D(x * frequency * 0.02, z * frequency * 0.02) * amplitude;
    maxValue += amplitude;
    amplitude *= persistence;
    frequency *= 2;
  }

  return total / maxValue;
}

export function generateChunk(chunkX: number, chunkZ: number): ChunkData {
  const blocks = new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);

  const worldX = chunkX * CHUNK_SIZE;
  const worldZ = chunkZ * CHUNK_SIZE;

  for (let x = 0; x < CHUNK_SIZE; x++) {
    for (let z = 0; z < CHUNK_SIZE; z++) {
      const wx = worldX + x;
      const wz = worldZ + z;

      // Generate height using noise
      const heightNoise = octaveNoise(wx, wz, 4, 0.5);
      const height = Math.floor(20 + heightNoise * 15);

      // Secondary noise for biome variation
      const biomeNoise = octaveNoise(wx * 0.5, wz * 0.5, 2, 0.5);

      for (let y = 0; y < CHUNK_HEIGHT; y++) {
        const index = x + z * CHUNK_SIZE + y * CHUNK_SIZE * CHUNK_SIZE;

        if (y === 0) {
          // Bedrock layer (stone at bottom)
          blocks[index] = BlockType.STONE;
        } else if (y < height - 4) {
          // Deep stone
          blocks[index] = BlockType.STONE;
        } else if (y < height - 1) {
          // Dirt layer
          blocks[index] = BlockType.DIRT;
        } else if (y < height) {
          // Surface block based on biome
          if (biomeNoise > 0.3) {
            blocks[index] = BlockType.SAND; // Desert-ish areas
          } else {
            blocks[index] = BlockType.GRASS;
          }
        } else if (y < 15) {
          // Water level
          blocks[index] = BlockType.WATER;
        } else {
          blocks[index] = BlockType.AIR;
        }
      }

      // Add trees occasionally
      if (height > 15 && biomeNoise < 0.2) {
        const treeNoise = noise2D(wx * 0.3, wz * 0.3);
        if (treeNoise > 0.7 && x > 1 && x < CHUNK_SIZE - 2 && z > 1 && z < CHUNK_SIZE - 2) {
          // Tree trunk
          for (let ty = 0; ty < 5; ty++) {
            const y = height + ty;
            if (y < CHUNK_HEIGHT) {
              const index = x + z * CHUNK_SIZE + y * CHUNK_SIZE * CHUNK_SIZE;
              blocks[index] = BlockType.WOOD;
            }
          }
          // Tree leaves (simple sphere-ish)
          for (let lx = -2; lx <= 2; lx++) {
            for (let lz = -2; lz <= 2; lz++) {
              for (let ly = 3; ly <= 6; ly++) {
                if (Math.abs(lx) + Math.abs(lz) + Math.abs(ly - 4) < 5) {
                  const nx = x + lx;
                  const nz = z + lz;
                  const ny = height + ly;
                  if (nx >= 0 && nx < CHUNK_SIZE && nz >= 0 && nz < CHUNK_SIZE && ny < CHUNK_HEIGHT) {
                    const index = nx + nz * CHUNK_SIZE + ny * CHUNK_SIZE * CHUNK_SIZE;
                    if (blocks[index] === BlockType.AIR) {
                      blocks[index] = BlockType.LEAVES;
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }

  return { x: chunkX, z: chunkZ, blocks };
}

export function getBlock(chunks: Map<string, ChunkData>, x: number, y: number, z: number): BlockType {
  if (y < 0 || y >= CHUNK_HEIGHT) return BlockType.AIR;

  const chunkX = Math.floor(x / CHUNK_SIZE);
  const chunkZ = Math.floor(z / CHUNK_SIZE);
  const key = `${chunkX},${chunkZ}`;

  const chunk = chunks.get(key);
  if (!chunk) return BlockType.AIR;

  const localX = ((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
  const localZ = ((z % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
  const index = localX + localZ * CHUNK_SIZE + y * CHUNK_SIZE * CHUNK_SIZE;

  return chunk.blocks[index];
}

export function setBlock(chunks: Map<string, ChunkData>, x: number, y: number, z: number, blockType: BlockType): boolean {
  if (y < 0 || y >= CHUNK_HEIGHT) return false;

  const chunkX = Math.floor(x / CHUNK_SIZE);
  const chunkZ = Math.floor(z / CHUNK_SIZE);
  const key = `${chunkX},${chunkZ}`;

  const chunk = chunks.get(key);
  if (!chunk) return false;

  const localX = ((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
  const localZ = ((z % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
  const index = localX + localZ * CHUNK_SIZE + y * CHUNK_SIZE * CHUNK_SIZE;

  chunk.blocks[index] = blockType;
  return true;
}
