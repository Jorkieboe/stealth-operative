import React from 'react';
import { GameStatus } from '../types';
import { Skull, Eye, Crosshair, Footprints, MousePointer2, Ear, MoveDown } from 'lucide-react';

interface UIProps {
  gameStatus: GameStatus;
  onStart: () => void;
  onRestart: () => void;
  hasKey?: boolean;
}

export const UI = ({ gameStatus, onStart, onRestart, hasKey }: UIProps) => {
  if (gameStatus === GameStatus.PLAYING) {
    return (
      <>
        {/* Crosshair */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-40">
          <div className="w-2 h-2 bg-white rounded-full shadow-[0_0_4px_rgba(0,0,0,0.5)] opacity-80" />
        </div>

        <div className="absolute top-0 left-0 w-full h-full pointer-events-none p-6 flex flex-col justify-between z-30">
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-bold tracking-wider text-sky-500 drop-shadow-md">STEALTH OPS</h1>
            <div className="text-sm text-slate-400 flex flex-col gap-1 bg-black/50 p-3 rounded-lg w-fit backdrop-blur-sm">
              <div className="flex items-center gap-2"><Footprints size={16} /> <span>WASD to Move</span></div>
              <div className="flex items-center gap-2"><MousePointer2 size={16} /> <span>Mouse to Look</span></div>
              <div className="flex items-center gap-2"><MoveDown size={16} /> <span>C to Toggle Crouch</span></div>
              <div className="flex items-center gap-2"><Skull size={16} /> <span>F to Kill (Close Range)</span></div>
              <div className="flex items-center gap-2"><div className="w-4 h-4 rounded-full bg-stone-400" /> <span>G to Throw Rock</span></div>
            </div>
          </div>
          <div className="text-center text-white/50 text-xs flex flex-col items-center gap-2">
            <div>Eliminate all targets. Remain unseen.</div>
            <div className="flex items-center gap-1 text-sky-300 opacity-50">
              <Ear size={14} /> <span>Guards can hear running footsteps</span>
            </div>
            {hasKey && (
              <div className="flex items-center gap-2 text-yellow-400 font-bold bg-yellow-900/30 px-4 py-2 rounded-full border border-yellow-500/50 animate-pulse">
                <div className="w-3 h-3 rounded-full bg-yellow-400 shadow-[0_0_10px_rgba(250,204,21,0.5)]" />
                <span>KEY ACQUIRED</span>
              </div>
            )}
          </div>
        </div>
      </>
    );
  }

  return (
    <div className="absolute top-0 left-0 w-full h-full flex items-center justify-center bg-black/90 backdrop-blur-sm z-50">
      <div className="bg-slate-800 border border-slate-600 p-8 rounded-xl shadow-2xl max-w-md text-center">

        {gameStatus === GameStatus.MENU && (
          <>
            <div className="mb-6 flex justify-center">
              <div className="bg-sky-900 p-4 rounded-full">
                <Crosshair size={48} className="text-sky-400" />
              </div>
            </div>
            <h1 className="text-4xl font-bold text-white mb-2">INFILTRATOR 3D</h1>
            <p className="text-slate-400 mb-8">
              First Person Stealth. <br />
              Silence is your ally. Noise is your enemy.
            </p>
            <button
              onClick={onStart}
              className="bg-sky-600 hover:bg-sky-500 text-white font-bold py-3 px-8 rounded transition-all hover:scale-105"
            >
              ENTER MISSION
            </button>
          </>
        )}

        {gameStatus === GameStatus.GAME_OVER && (
          <>
            <div className="mb-6 flex justify-center">
              <div className="bg-red-900 p-4 rounded-full">
                <Eye size={48} className="text-red-500" />
              </div>
            </div>
            <h1 className="text-4xl font-bold text-red-500 mb-2">MIA</h1>
            <p className="text-slate-300 mb-8">
              Target compromised. Extraction failed.
            </p>
            <button
              onClick={onRestart}
              className="bg-slate-600 hover:bg-slate-500 text-white font-bold py-3 px-8 rounded transition-all hover:scale-105"
            >
              RETRY
            </button>
          </>
        )}

        {gameStatus === GameStatus.VICTORY && (
          <>
            <div className="mb-6 flex justify-center">
              <div className="bg-green-900 p-4 rounded-full">
                <Skull size={48} className="text-green-400" />
              </div>
            </div>
            <h1 className="text-4xl font-bold text-green-500 mb-2">CLEAN SWEEP</h1>
            <p className="text-slate-300 mb-8">
              All targets neutralized. No alarms triggered.
            </p>
            <button
              onClick={onRestart}
              className="bg-sky-600 hover:bg-sky-500 text-white font-bold py-3 px-8 rounded transition-all hover:scale-105"
            >
              NEXT MISSION
            </button>
          </>
        )}
      </div>
    </div>
  );
};