import React, { useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Scene } from './components/Scene';
import { GridCell } from './types';
import { HALF_LENGTH, HALF_WIDTH } from './constants';

const App: React.FC = () => {
  const [hoverInfo, setHoverInfo] = useState<{ cell: GridCell | null; count: number; isLocked: boolean }>({ 
      cell: null, count: 0, isLocked: false 
  });
  const [showTrajectories, setShowTrajectories] = useState(false);

  const handleCellHover = (cell: GridCell | null, count: number, isLocked: boolean) => {
    setHoverInfo({ cell, count, isLocked });
  };

  const getFormattedCoords = () => {
    if (!hoverInfo.cell) return "--";
    const xMeters = Math.round(hoverInfo.cell.x + HALF_LENGTH);
    const zMeters = Math.round(hoverInfo.cell.z + HALF_WIDTH);
    return `${xMeters}M X ${zMeters}M`;
  };

  return (
    <div className="w-full h-screen relative font-sans text-gray-200 antialiased select-none bg-black">
      
      <div className="absolute inset-0 z-0">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [0, 25, 30], fov: 45, near: 0.01, far: 2000 }} // Closer camera
          gl={{ antialias: false, stencil: false, depth: true }} // Optimize for postprocessing
        >
          <Scene onCellHover={handleCellHover} showTrajectories={showTrajectories} />
        </Canvas>
      </div>

      {/* UI Overlay */}
      <div className="absolute top-6 left-6 z-10 w-80">
        <div className="flex flex-col p-6 bg-zinc-900/50 backdrop-blur-xl border border-white/10 rounded-3xl shadow-2xl space-y-4 transition-all duration-300 hover:bg-zinc-900/60 hover:border-white/20">
          
          <div className="flex items-center justify-between h-6">
             <div className="text-[10px] font-bold tracking-[0.2em] text-orange-400/80 uppercase">
                Kinetix Hoop Arc
             </div>
             <div className={`px-2 py-0.5 bg-red-500/20 border border-red-500/30 rounded-full text-[9px] text-red-400 font-bold tracking-wider transition-opacity duration-200 ${hoverInfo.isLocked ? 'opacity-100 animate-pulse' : 'opacity-0'}`}>
                 LOCKED
             </div>
          </div>

          <div className="flex flex-col space-y-1">
            <div className="text-xs text-gray-500 font-medium tracking-wide uppercase">Coordinates</div>
            <div className="text-2xl font-light tracking-tight text-white/90 font-mono">
              {getFormattedCoords()}
            </div>
          </div>
          
          <div className="flex flex-col space-y-1">
            <div className="text-xs text-gray-500 font-medium tracking-wide uppercase">Data Source</div>
            <div className="text-sm text-gray-300 font-mono">
               {hoverInfo.cell ? `${hoverInfo.count} Attempts Analysis` : 'Waiting for input...'}
            </div>
          </div>

          {/* Controls */}
          <div className="pt-2">
             <button 
                onClick={() => setShowTrajectories(prev => !prev)}
                className={`w-full py-2.5 rounded-xl text-[10px] font-bold tracking-widest transition-all duration-300 uppercase border ${
                  showTrajectories 
                    ? 'bg-yellow-500/20 border-yellow-500/50 text-yellow-300 shadow-[0_0_15px_rgba(234,179,8,0.15)]' 
                    : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/10 hover:text-white'
                }`}
             >
                {showTrajectories ? 'Hide Trajectories' : 'Show Trajectories'}
             </button>
          </div>

          <div className={`text-[10px] text-gray-600 text-center transition-opacity duration-500 font-medium tracking-wider ${hoverInfo.cell ? 'opacity-0' : 'opacity-100'}`}>
            HOVER TO ANALYZE • CLICK TO LOCK
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="absolute bottom-6 left-6 z-10">
        <div className="px-5 py-3 bg-zinc-900/50 backdrop-blur-xl border border-white/10 rounded-full shadow-xl flex items-center space-x-6">
          <div className="flex items-center space-x-2.5">
             <div className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]"></div>
             <span className="text-[10px] font-bold tracking-widest text-gray-300 uppercase">Basket</span>
          </div>
          <div className="flex items-center space-x-2.5">
             <div className="w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.6)]"></div>
             <span className="text-[10px] font-bold tracking-widest text-gray-300 uppercase">Miss</span>
          </div>
        </div>
      </div>
      
      {/* Decorative corners - Removed as per minimalist request */}

    </div>
  );
};

export default App;