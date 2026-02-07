'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { GameState, GameStats } from '../types';

export function useGameState() {
  const [state, setState] = useState<GameState>(GameState.MENU);
  const [stats, setStats] = useState<GameStats>({
    blocksPlaced: 0,
    blocksDestroyed: 0,
    sessionTime: 0,
    score: 0,
  });
  const [highScore, setHighScore] = useState(0);
  const startTimeRef = useRef<number>(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const play = useCallback(() => {
    startTimeRef.current = Date.now();
    setStats({
      blocksPlaced: 0,
      blocksDestroyed: 0,
      sessionTime: 0,
      score: 0,
    });
    setState(GameState.PLAYING);
  }, []);

  const pause = useCallback(() => {
    setState(GameState.PAUSED);
  }, []);

  const resume = useCallback(() => {
    setState(GameState.PLAYING);
  }, []);

  const reset = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    setState(GameState.MENU);
  }, []);

  const addBlockPlaced = useCallback(() => {
    setStats((s) => ({
      ...s,
      blocksPlaced: s.blocksPlaced + 1,
      score: s.score + 10,
    }));
  }, []);

  const addBlockDestroyed = useCallback(() => {
    setStats((s) => ({
      ...s,
      blocksDestroyed: s.blocksDestroyed + 1,
      score: s.score + 5,
    }));
  }, []);

  // Update session time
  useEffect(() => {
    if (state === GameState.PLAYING) {
      timerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
        setStats((s) => ({
          ...s,
          sessionTime: elapsed,
          score: s.blocksPlaced * 10 + s.blocksDestroyed * 5 + elapsed,
        }));
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [state]);

  // Update high score
  useEffect(() => {
    if (stats.score > highScore) {
      setHighScore(stats.score);
    }
  }, [stats.score, highScore]);

  return {
    state,
    stats,
    highScore,
    play,
    pause,
    resume,
    reset,
    addBlockPlaced,
    addBlockDestroyed,
    isPlaying: state === GameState.PLAYING,
  };
}
