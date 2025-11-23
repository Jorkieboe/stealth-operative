import React, { useState, useCallback } from 'react';
import { GameScene } from './components/GameScene';
import { UI } from './components/UI';
import { GameStatus } from './types';

export default function App() {
  const [gameStatus, setGameStatus] = useState<GameStatus>(GameStatus.MENU);
  const [hasKey, setHasKey] = useState(false);

  const startGame = useCallback(() => {
    setGameStatus(GameStatus.PLAYING);
    setHasKey(false);
  }, []);

  const handleGameOver = useCallback((won: boolean) => {
    setGameStatus(won ? GameStatus.VICTORY : GameStatus.GAME_OVER);
  }, []);

  const resetGame = useCallback(() => {
    setGameStatus(GameStatus.PLAYING);
    setHasKey(false);
  }, []);

  const handleKeyPickup = useCallback(() => {
    setHasKey(true);
  }, []);

  return (
    <div className="relative w-full h-full bg-slate-900 text-white font-sans">
      {/* The 3D Game Scene is always mounted but we reset it via key when restarting */}
      {gameStatus !== GameStatus.MENU && (
        <GameScene
          key={gameStatus === GameStatus.PLAYING ? 'game-active' : 'game-ended'}
          onGameOver={handleGameOver}
          isPaused={gameStatus !== GameStatus.PLAYING}
          onKeyPickup={handleKeyPickup}
        />
      )}

      {/* UI Overlay */}
      <UI
        gameStatus={gameStatus}
        onStart={startGame}
        onRestart={resetGame}
        hasKey={hasKey}
      />
    </div>
  );
}