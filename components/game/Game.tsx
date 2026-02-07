'use client';

import { Suspense, useRef, useState, useCallback, useEffect, useMemo } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Sky, PointerLockControls } from '@react-three/drei';
import * as THREE from 'three';
import { useGameState } from '@/lib/hooks/useGameState';
import { useKeyboard } from '@/lib/hooks/useKeyboard';
import {
  GameState,
  BlockType,
  BLOCK_COLORS,
  BLOCK_NAMES,
  ChunkData,
  CHUNK_SIZE,
  CHUNK_HEIGHT,
  RENDER_DISTANCE,
} from '@/lib/types';
import { generateChunk, getBlock, setBlock } from '@/lib/voxel/terrain';
import styles from './Game.module.css';

// Voxel chunk mesh component
function ChunkMesh({ chunk, chunks }: { chunk: ChunkData; chunks: Map<string, ChunkData> }) {
  const meshRef = useRef<THREE.Mesh>(null);

  const geometry = useMemo(() => {
    const positions: number[] = [];
    const colors: number[] = [];
    const normals: number[] = [];

    const addFace = (
      x: number, y: number, z: number,
      nx: number, ny: number, nz: number,
      color: THREE.Color
    ) => {
      // Determine face vertices based on normal
      let v0: number[], v1: number[], v2: number[], v3: number[];

      if (ny !== 0) {
        // Top/bottom face
        const offset = ny > 0 ? 1 : 0;
        v0 = [x, y + offset, z];
        v1 = [x + 1, y + offset, z];
        v2 = [x + 1, y + offset, z + 1];
        v3 = [x, y + offset, z + 1];
      } else if (nx !== 0) {
        // Left/right face
        const offset = nx > 0 ? 1 : 0;
        v0 = [x + offset, y, z];
        v1 = [x + offset, y + 1, z];
        v2 = [x + offset, y + 1, z + 1];
        v3 = [x + offset, y, z + 1];
      } else {
        // Front/back face
        const offset = nz > 0 ? 1 : 0;
        v0 = [x, y, z + offset];
        v1 = [x + 1, y, z + offset];
        v2 = [x + 1, y + 1, z + offset];
        v3 = [x, y + 1, z + offset];
      }

      // Two triangles for the quad
      const verts = ny > 0 || nx < 0 || nz > 0
        ? [v0, v1, v2, v0, v2, v3]
        : [v0, v2, v1, v0, v3, v2];

      for (const v of verts) {
        positions.push(v[0], v[1], v[2]);
        colors.push(color.r, color.g, color.b);
        normals.push(nx, ny, nz);
      }
    };

    const worldX = chunk.x * CHUNK_SIZE;
    const worldZ = chunk.z * CHUNK_SIZE;

    for (let x = 0; x < CHUNK_SIZE; x++) {
      for (let z = 0; z < CHUNK_SIZE; z++) {
        for (let y = 0; y < CHUNK_HEIGHT; y++) {
          const index = x + z * CHUNK_SIZE + y * CHUNK_SIZE * CHUNK_SIZE;
          const block = chunk.blocks[index];

          if (block === BlockType.AIR || block === BlockType.WATER) continue;

          const color = new THREE.Color(BLOCK_COLORS[block as BlockType]);
          const wx = worldX + x;
          const wz = worldZ + z;

          // Check each face
          if (getBlock(chunks, wx, y + 1, wz) === BlockType.AIR) {
            addFace(wx, y, wz, 0, 1, 0, color);
          }
          if (getBlock(chunks, wx, y - 1, wz) === BlockType.AIR) {
            addFace(wx, y, wz, 0, -1, 0, color.clone().multiplyScalar(0.6));
          }
          if (getBlock(chunks, wx + 1, y, wz) === BlockType.AIR) {
            addFace(wx, y, wz, 1, 0, 0, color.clone().multiplyScalar(0.8));
          }
          if (getBlock(chunks, wx - 1, y, wz) === BlockType.AIR) {
            addFace(wx, y, wz, -1, 0, 0, color.clone().multiplyScalar(0.8));
          }
          if (getBlock(chunks, wx, y, wz + 1) === BlockType.AIR) {
            addFace(wx, y, wz, 0, 0, 1, color.clone().multiplyScalar(0.9));
          }
          if (getBlock(chunks, wx, y, wz - 1) === BlockType.AIR) {
            addFace(wx, y, wz, 0, 0, -1, color.clone().multiplyScalar(0.9));
          }
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));

    return geo;
  }, [chunk, chunks]);

  return (
    <mesh ref={meshRef} geometry={geometry}>
      <meshLambertMaterial vertexColors />
    </mesh>
  );
}

// Water plane component
function WaterPlane() {
  return (
    <mesh position={[0, 14.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[1000, 1000]} />
      <meshStandardMaterial
        color="#3498db"
        transparent
        opacity={0.6}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

// Player controller component
function Player({
  onBlockPlace,
  onBlockDestroy,
  chunks,
}: {
  onBlockPlace: () => void;
  onBlockDestroy: () => void;
  chunks: Map<string, ChunkData>;
}) {
  const { camera } = useThree();
  const { movement } = useKeyboard();

  const velocity = useRef(new THREE.Vector3());
  const position = useRef(new THREE.Vector3(8, 30, 8));
  const isFlying = useRef(true);
  const [selectedBlock, setSelectedBlock] = useState<BlockType>(BlockType.STONE);

  // Scroll to change block
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      const blocks = [BlockType.GRASS, BlockType.DIRT, BlockType.STONE, BlockType.SAND, BlockType.WOOD, BlockType.BRICK, BlockType.GLASS];
      const currentIdx = blocks.indexOf(selectedBlock);
      const delta = e.deltaY > 0 ? 1 : -1;
      const newIdx = (currentIdx + delta + blocks.length) % blocks.length;
      setSelectedBlock(blocks[newIdx]);
    };

    window.addEventListener('wheel', handleWheel);
    return () => window.removeEventListener('wheel', handleWheel);
  }, [selectedBlock]);

  // Handle block placement/destruction
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);

      // Simple raycast against blocks
      const dir = raycaster.ray.direction.clone();
      const pos = camera.position.clone();

      for (let t = 0; t < 6; t += 0.1) {
        const checkPos = pos.clone().add(dir.clone().multiplyScalar(t));
        const bx = Math.floor(checkPos.x);
        const by = Math.floor(checkPos.y);
        const bz = Math.floor(checkPos.z);

        const block = getBlock(chunks, bx, by, bz);
        if (block !== BlockType.AIR && block !== BlockType.WATER) {
          if (e.button === 0) {
            // Left click - destroy
            setBlock(chunks, bx, by, bz, BlockType.AIR);
            onBlockDestroy();
          } else if (e.button === 2) {
            // Right click - place
            const prevPos = pos.clone().add(dir.clone().multiplyScalar(t - 0.1));
            const px = Math.floor(prevPos.x);
            const py = Math.floor(prevPos.y);
            const pz = Math.floor(prevPos.z);
            if (getBlock(chunks, px, py, pz) === BlockType.AIR) {
              setBlock(chunks, px, py, pz, selectedBlock);
              onBlockPlace();
            }
          }
          break;
        }
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    document.addEventListener('mousedown', handleClick);
    document.addEventListener('contextmenu', handleContextMenu);

    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('contextmenu', handleContextMenu);
    };
  }, [camera, chunks, selectedBlock, onBlockPlace, onBlockDestroy]);

  useFrame((_, delta) => {
    const speed = isFlying.current ? 20 : 10;
    const moveSpeed = speed * delta;

    // Get camera direction
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();

    const right = new THREE.Vector3();
    right.crossVectors(forward, new THREE.Vector3(0, 1, 0));

    // Movement input
    const moveDir = new THREE.Vector3();
    if (movement.forward) moveDir.add(forward);
    if (movement.backward) moveDir.sub(forward);
    if (movement.left) moveDir.sub(right);
    if (movement.right) moveDir.add(right);
    moveDir.normalize();

    // Apply movement
    position.current.add(moveDir.multiplyScalar(moveSpeed));

    // Vertical movement for flying
    if (isFlying.current) {
      if (movement.jump) position.current.y += moveSpeed;
      if (movement.crouch) position.current.y -= moveSpeed;
    } else {
      // Simple gravity
      velocity.current.y -= 30 * delta;
      position.current.y += velocity.current.y * delta;

      // Ground collision
      const groundY = 25; // Approximate
      if (position.current.y < groundY) {
        position.current.y = groundY;
        velocity.current.y = 0;
        if (movement.jump) {
          velocity.current.y = 10;
        }
      }
    }

    // Toggle flying
    if (movement.fly) {
      isFlying.current = !isFlying.current;
    }

    camera.position.copy(position.current);
  });

  return null;
}

// Main game world
function GameWorld({
  onBlockPlace,
  onBlockDestroy,
}: {
  onBlockPlace: () => void;
  onBlockDestroy: () => void;
}) {
  const [chunks, setChunks] = useState<Map<string, ChunkData>>(new Map());
  const [chunkVersion, setChunkVersion] = useState(0);

  // Generate initial chunks
  useEffect(() => {
    const newChunks = new Map<string, ChunkData>();

    for (let cx = -RENDER_DISTANCE; cx <= RENDER_DISTANCE; cx++) {
      for (let cz = -RENDER_DISTANCE; cz <= RENDER_DISTANCE; cz++) {
        const key = `${cx},${cz}`;
        newChunks.set(key, generateChunk(cx, cz));
      }
    }

    setChunks(newChunks);
  }, []);

  // Force re-render when blocks change
  const handleBlockPlace = useCallback(() => {
    setChunkVersion((v) => v + 1);
    onBlockPlace();
  }, [onBlockPlace]);

  const handleBlockDestroy = useCallback(() => {
    setChunkVersion((v) => v + 1);
    onBlockDestroy();
  }, [onBlockDestroy]);

  return (
    <>
      <ambientLight intensity={0.4} />
      <directionalLight position={[50, 100, 50]} intensity={1} castShadow />
      <Sky sunPosition={[100, 50, 100]} />

      <WaterPlane />

      {Array.from(chunks.values()).map((chunk) => (
        <ChunkMesh
          key={`${chunk.x},${chunk.z}-${chunkVersion}`}
          chunk={chunk}
          chunks={chunks}
        />
      ))}

      <Player
        onBlockPlace={handleBlockPlace}
        onBlockDestroy={handleBlockDestroy}
        chunks={chunks}
      />

      <PointerLockControls />
    </>
  );
}

export default function Game() {
  const {
    state,
    stats,
    highScore,
    play,
    pause,
    resume,
    reset,
    addBlockPlaced,
    addBlockDestroyed,
    isPlaying,
  } = useGameState();

  const [selectedBlock, setSelectedBlock] = useState<BlockType>(BlockType.STONE);

  // Handle escape for pause
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && state === GameState.PLAYING) {
        pause();
        document.exitPointerLock();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [state, pause]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className={styles.container}>
      {isPlaying && (
        <Canvas
          camera={{ fov: 75, near: 0.1, far: 1000, position: [8, 30, 8] }}
          style={{ width: '100vw', height: '100vh' }}
        >
          <Suspense fallback={null}>
            <GameWorld
              onBlockPlace={addBlockPlaced}
              onBlockDestroy={addBlockDestroyed}
            />
          </Suspense>
        </Canvas>
      )}

      {isPlaying && (
        <div className={styles.hud}>
          <div className={styles.stats}>
            <div>Score: {stats.score}</div>
            <div>Time: {formatTime(stats.sessionTime)}</div>
            <div>Blocks Placed: {stats.blocksPlaced}</div>
            <div>Blocks Destroyed: {stats.blocksDestroyed}</div>
          </div>
          <div className={styles.crosshair}>+</div>
          <div className={styles.controls}>
            WASD - Move • Space - Jump/Up • Shift - Down • F - Toggle Fly<br />
            Left Click - Destroy • Right Click - Place • Scroll - Change Block<br />
            ESC - Pause
          </div>
          <div className={styles.selectedBlock}>
            Selected: {BLOCK_NAMES[selectedBlock]}
          </div>
        </div>
      )}

      {state === GameState.MENU && (
        <div className={styles.overlay}>
          <h1 className={styles.title}>VOXEL WORLD</h1>
          <p className={styles.subtitle}>Explore, build, and create in an infinite voxel world!</p>
          <div className={styles.features}>
            <p>🌍 Procedurally generated terrain</p>
            <p>🏗️ Build with multiple block types</p>
            <p>✈️ Fly mode for easy exploration</p>
            <p>🎯 Score based on blocks placed/destroyed + time</p>
          </div>
          <button onClick={play}>START GAME</button>
          {highScore > 0 && <p className={styles.highScore}>High Score: {highScore}</p>}
        </div>
      )}

      {state === GameState.PAUSED && (
        <div className={styles.overlay}>
          <h2>PAUSED</h2>
          <p className={styles.pauseStats}>
            Score: {stats.score} • Time: {formatTime(stats.sessionTime)}
          </p>
          <button onClick={resume}>RESUME</button>
          <button className={styles.secondaryBtn} onClick={reset}>QUIT TO MENU</button>
        </div>
      )}
    </div>
  );
}
