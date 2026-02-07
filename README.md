# Voxel World - Fishtank Game Template

A Minecraft-inspired voxel sandbox game built with Three.js and React Three Fiber. Explore procedurally generated terrain, build structures, and create your own world!

Inspired by [Biomes](https://github.com/ill-inc/biomes-game) - an open source MMORPG.

## Features

- **Procedural Terrain Generation** - Using simplex noise for natural-looking landscapes
- **Multiple Block Types** - Grass, dirt, stone, sand, wood, brick, glass
- **Building System** - Place and destroy blocks anywhere
- **Fly Mode** - Toggle between walking and flying for easy exploration
- **Score System** - Earn points for blocks placed/destroyed + time played

## Controls

| Key | Action |
|-----|--------|
| WASD | Move |
| Space | Jump / Fly Up |
| Shift | Fly Down |
| F | Toggle Fly Mode |
| Mouse | Look Around |
| Left Click | Destroy Block |
| Right Click | Place Block |
| Scroll Wheel | Change Block Type |
| Escape | Pause |

## Development

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build
```

## Tech Stack

- Next.js 14
- React 18
- Three.js
- React Three Fiber
- React Three Drei
- Simplex Noise (terrain generation)

## Architecture

### Voxel System

The world is divided into chunks (16x64x16 blocks). Each chunk is generated procedurally using simplex noise for terrain height and biome variation.

**Key files:**
- `lib/voxel/terrain.ts` - Chunk generation and block manipulation
- `lib/types.ts` - Block types and game constants

### Rendering

Chunks are rendered as merged meshes with vertex colors for performance. Only visible faces (exposed to air) are rendered.

### Customization

#### Adding New Block Types

1. Add to `BlockType` enum in `lib/types.ts`
2. Add color to `BLOCK_COLORS`
3. Add name to `BLOCK_NAMES`
4. Add to block selection array in `Game.tsx`

#### Modifying Terrain Generation

Edit `lib/voxel/terrain.ts`:
- `octaveNoise()` - Multi-octave noise for natural terrain
- `generateChunk()` - Main terrain generation logic

#### Adjusting World Size

In `lib/types.ts`:
- `CHUNK_SIZE` - Horizontal chunk size (default: 16)
- `CHUNK_HEIGHT` - Vertical chunk height (default: 64)
- `RENDER_DISTANCE` - How many chunks to render (default: 3)

## Performance Notes

- Chunks are regenerated when blocks change (could be optimized with dirty flags)
- Only visible faces are rendered (greedy meshing could further improve)
- Water is rendered as a separate transparent plane

## License

MIT
