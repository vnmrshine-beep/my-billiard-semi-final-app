import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { RefreshCw, Grid, Zap, Target } from 'lucide-react';
import { Point, Spin, BallType } from './types';
import { BALL_RADIUS, POCKET_RADIUS, TABLE_PADDING } from './constants';

const App: React.FC = () => {
  const [cuePos, setCuePos] = useState<Point>({ x: 200, y: 1200 });
  const [objPos, setObjPos] = useState<Point>({ x: 400, y: 400 });
  const [spin, setSpin] = useState<Spin>({ vertical: 0, horizontal: 0 }); 
  const [dragging, setDragging] = useState<BallType | 'SPIN' | 'TABLE' | null>(null);
  const [activeBallMode, setActiveBallMode] = useState<BallType | null>(null);
  const [targetPocket, setTargetPocket] = useState<Point | null>(null);
  const [powerLevel, setPowerLevel] = useState<number>(70); // 0-100
  const [gridOpacity, setGridOpacity] = useState<number>(0.08);

  const SVG_WIDTH = 800;
  const SVG_HEIGHT = 1600; 
  const PLAY_AREA_WIDTH = SVG_WIDTH - TABLE_PADDING * 2;
  const PLAY_AREA_HEIGHT = SVG_HEIGHT - TABLE_PADDING * 2;

  const pockets: Point[] = useMemo(() => [
    { x: TABLE_PADDING, y: TABLE_PADDING },
    { x: SVG_WIDTH - TABLE_PADDING, y: TABLE_PADDING },
    // Middle pockets: Shifted outwards by 0.5 * POCKET_RADIUS so 3/4 of the hole is in the rail
    { x: TABLE_PADDING - POCKET_RADIUS * 0.5, y: SVG_HEIGHT / 2 },
    { x: SVG_WIDTH - TABLE_PADDING + POCKET_RADIUS * 0.5, y: SVG_HEIGHT / 2 },
    { x: TABLE_PADDING, y: SVG_HEIGHT - TABLE_PADDING },
    { x: SVG_WIDTH - TABLE_PADDING, y: SVG_HEIGHT - TABLE_PADDING },
  ], []);

  /**
   * Calculates the target entry point.
   * For corner pockets, mouth of the pocket (80% radius).
   * For middle pockets, shifted to the cushion edge (0.5 radius from the new offset center).
   */
  const getPocketEntryPoint = useCallback((pocket: Point) => {
    const isMiddle = Math.abs(pocket.y - SVG_HEIGHT / 2) < 10;
    const centerX = SVG_WIDTH / 2;
    const centerY = SVG_HEIGHT / 2;
    
    if (isMiddle) {
        // Since pocket center is at TABLE_PADDING +/- 0.5*R, 
        // shifting it 0.5*R towards the center puts the entry point exactly at the rail edge
        const dx = centerX - pocket.x;
        const dist = Math.abs(dx);
        const shift = POCKET_RADIUS * 0.5;
        return {
            x: pocket.x + (dx / dist) * shift,
            y: pocket.y
        };
    }

    // Corner pockets logic
    const dx = centerX - pocket.x;
    const dy = centerY - pocket.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const shift = POCKET_RADIUS * 0.8;
    return {
        x: pocket.x + (dx / dist) * shift,
        y: pocket.y + (dy / dist) * shift
    };
  }, [SVG_WIDTH, SVG_HEIGHT]);

  const diamonds = useMemo(() => {
    const list: Point[] = [];
    const railOffset = TABLE_PADDING / 2;

    for (let i = 1; i <= 3; i++) {
      const x = TABLE_PADDING + (PLAY_AREA_WIDTH / 4) * i;
      list.push({ x, y: railOffset });
      list.push({ x, y: SVG_HEIGHT - railOffset });
    }

    for (let i = 1; i <= 7; i++) {
      const y = TABLE_PADDING + (PLAY_AREA_HEIGHT / 8) * i;
      if (Math.abs(y - SVG_HEIGHT / 2) < 5) continue;
      list.push({ x: railOffset, y });
      list.push({ x: SVG_WIDTH - railOffset, y });
    }
    return list;
  }, [PLAY_AREA_WIDTH, PLAY_AREA_HEIGHT, SVG_HEIGHT, SVG_WIDTH]);

  const findClosestPocket = useCallback((pos: Point) => {
    let closest = pockets[0];
    let minDist = Math.sqrt((pos.x - pockets[0].x) ** 2 + (pos.y - pockets[0].y) ** 2);
    
    for (let i = 1; i < pockets.length; i++) {
      const dist = Math.sqrt((pos.x - pockets[i].x) ** 2 + (pos.y - pockets[i].y) ** 2);
      if (dist < minDist) {
        minDist = dist;
        closest = pockets[i];
      }
    }
    return closest;
  }, [pockets]);

  const cuePathLength = useMemo(() => (powerLevel / 10) * 150, [powerLevel]);

  const handleMouseDown = (type: BallType | 'SPIN' | 'TABLE') => (e: React.MouseEvent | React.TouchEvent) => {
    if (type === BallType.CUE || type === BallType.OBJECT) {
        setActiveBallMode(type);
    }
    setDragging(type);
  };

  const handleMouseMove = useCallback((e: MouseEvent | TouchEvent) => {
    if (!dragging) return;
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    if (dragging === 'SPIN') {
      const spinPad = document.getElementById('spin-pad-ui');
      if (spinPad) {
        const rect = spinPad.getBoundingClientRect();
        const centerY = rect.top + rect.height / 2;
        const radius = rect.height / 2;
        let dy = (clientY - centerY) / radius;
        dy = Math.max(-1, Math.min(1, dy));
        setSpin({ horizontal: 0, vertical: -dy });
      }
      return;
    }

    const svg = document.getElementById('billiards-svg');
    if (svg) {
      const rect = svg.getBoundingClientRect();
      const scaleX = SVG_WIDTH / rect.width;
      const scaleY = SVG_HEIGHT / rect.height;
      const x_svg = (clientX - rect.left) * scaleX;
      const y_svg = (clientY - rect.top) * scaleY;

      const x = Math.max(TABLE_PADDING + BALL_RADIUS, Math.min(SVG_WIDTH - TABLE_PADDING - BALL_RADIUS, x_svg));
      const y = Math.max(TABLE_PADDING + BALL_RADIUS, Math.min(SVG_HEIGHT - TABLE_PADDING - BALL_RADIUS, y_svg));
      
      if (dragging === BallType.CUE || (dragging === 'TABLE' && activeBallMode === BallType.CUE)) {
        setCuePos({ x, y });
      } else if (dragging === BallType.OBJECT || (dragging === 'TABLE' && activeBallMode === BallType.OBJECT)) {
        const newObjPos = { x, y };
        setObjPos(newObjPos);
        setTargetPocket(findClosestPocket(newObjPos));
      }
    }
  }, [dragging, activeBallMode, findClosestPocket]);

  const handleMouseUp = useCallback(() => setDragging(null), []);

  useEffect(() => {
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('touchmove', handleMouseMove, { passive: false });
    window.addEventListener('touchend', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchmove', handleMouseMove);
      window.removeEventListener('touchend', handleMouseUp);
    };
  }, [handleMouseMove, handleMouseUp]);

  const physics = useMemo(() => {
    const currentTargetPoint = targetPocket ? getPocketEntryPoint(targetPocket) : { x: objPos.x + (objPos.x - cuePos.x), y: objPos.y + (objPos.y - cuePos.y) };
    
    const dxP = currentTargetPoint.x - objPos.x;
    const dyP = currentTargetPoint.y - objPos.y;
    const objPathAngle = Math.atan2(dyP, dxP);
    
    const gX = objPos.x - Math.cos(objPathAngle) * (BALL_RADIUS * 2);
    const gY = objPos.y - Math.sin(objPathAngle) * (BALL_RADIUS * 2);
    
    const dxC = gX - cuePos.x;
    const dyC = gY - cuePos.y;
    const incomingAngle = Math.atan2(dyC, dxC);
    
    let cutAngleRaw = incomingAngle - objPathAngle;
    while (cutAngleRaw > Math.PI) cutAngleRaw -= 2 * Math.PI;
    while (cutAngleRaw < -Math.PI) cutAngleRaw += 2 * Math.PI;
    
    const cutAngleDeg = Math.abs(cutAngleRaw * 180 / Math.PI);
    const isImpossible = targetPocket ? cutAngleDeg > 89 : false;
    
    const side = cutAngleRaw >= 0 ? 1 : -1;
    const tangentAngle = objPathAngle + (side * Math.PI / 2);
    
    const vStunMag = Math.abs(Math.sin(cutAngleRaw));
    const vStunX = Math.cos(tangentAngle) * vStunMag;
    const vStunY = Math.sin(tangentAngle) * vStunMag;
    
    const spinIntensity = 1.8; 
    const rollingMag = Math.abs(Math.cos(cutAngleRaw)) * spin.vertical * spinIntensity;
    
    const vSpinX = Math.cos(incomingAngle) * rollingMag;
    const vSpinY = Math.sin(incomingAngle) * rollingMag;
    
    let finalVX = vStunX + vSpinX;
    let finalVY = vStunY + vSpinY;
    
    const totalMag = Math.sqrt(finalVX * finalVX + finalVY * finalVY);
    
    let actualFinalAngle = incomingAngle;
    let finalPathLength = 0;

    if (totalMag > 0.001) {
      actualFinalAngle = Math.atan2(finalVY, finalVX);
      let angleDiff = actualFinalAngle - incomingAngle;
      while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
      while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;
      if (Math.abs(angleDiff) > Math.PI * 0.98) {
        actualFinalAngle = incomingAngle + (Math.PI * 0.98 * (angleDiff > 0 ? 1 : -1));
      }
      finalPathLength = cuePathLength * Math.min(1.5, totalMag + 0.2);
    } else {
      actualFinalAngle = tangentAngle;
      finalPathLength = cuePathLength * 0.1;
    }

    const calculatePath = (start: Point, angle: number, length: number) => {
      if (length < 2) return [];
      let currentPos = { ...start };
      let currentAngle = angle;
      let remainingDist = length;
      const segments: { start: Point; end: Point; isScratch?: boolean }[] = [];
      
      for (let i = 0; i < 4; i++) {
        const vx = Math.cos(currentAngle);
        const vy = Math.sin(currentAngle);
        let tMin = remainingDist;
        let wallHit: 'top' | 'bottom' | 'left' | 'right' | null = null;
        
        const lb = TABLE_PADDING + BALL_RADIUS, rb = SVG_WIDTH - TABLE_PADDING - BALL_RADIUS;
        const tb = TABLE_PADDING + BALL_RADIUS, bb = SVG_HEIGHT - TABLE_PADDING - BALL_RADIUS;
        
        if (vx < 0) { const t = (lb - currentPos.x) / vx; if (t > 0.1 && t < tMin) { tMin = t; wallHit = 'left'; } }
        else if (vx > 0) { const t = (rb - currentPos.x) / vx; if (t > 0.1 && t < tMin) { tMin = t; wallHit = 'right'; } }
        if (vy < 0) { const t = (tb - currentPos.y) / vy; if (t > 0.1 && t < tMin) { tMin = t; wallHit = 'top'; } }
        else if (vy > 0) { const t = (bb - currentPos.y) / vy; if (t > 0.1 && t < tMin) { tMin = t; wallHit = 'bottom'; } }
        
        let nextPos = { x: currentPos.x + vx * tMin, y: currentPos.y + vy * tMin };
        
        let scratch = null;
        for (const p of pockets) {
            const d = Math.sqrt((nextPos.x-p.x)**2 + (nextPos.y-p.y)**2);
            if (d < POCKET_RADIUS * 1.1) { scratch = p; break; }
        }
        
        if (scratch) {
          segments.push({ start: { ...currentPos }, end: scratch, isScratch: true });
          break;
        }
        
        segments.push({ start: { ...currentPos }, end: nextPos });
        remainingDist -= tMin;
        if (!wallHit || remainingDist <= 1) break;
        
        const sideSpin = spin.horizontal * 0.45;
        if (wallHit === 'top' || wallHit === 'bottom') {
            currentAngle = -currentAngle;
            currentAngle = Math.atan2(Math.sin(currentAngle), Math.cos(currentAngle) + (wallHit === 'top' ? sideSpin : -sideSpin));
        } else {
            currentAngle = Math.PI - currentAngle;
            currentAngle = Math.atan2(Math.sin(currentAngle) + (wallHit === 'left' ? -sideSpin : sideSpin), Math.cos(currentAngle));
        }
        currentPos = nextPos;
      }
      return segments;
    };

    const cueSegments = calculatePath({ x: gX, y: gY }, actualFinalAngle, finalPathLength);
    const R_UI = 40; 
    let offset = 0;
    const absAngle = Math.abs(cutAngleDeg);
    if (absAngle <= 30) offset = (absAngle / 30) * R_UI;
    else {
      const t = (absAngle - 30) / (88.8 - 30);
      const clampedT = Math.min(Math.max(t, 0), 1);
      offset = R_UI + (clampedT * R_UI);
    }
    const visualOffset = offset * side;

    return { ghostPos: { x: gX, y: gY }, cutAngleDeg: cutAngleDeg.toFixed(1), cutAngleRaw, isImpossible, objPathAngle, cueSegments, visualOffset, entryPoint: currentTargetPoint };
  }, [cuePos, objPos, targetPocket, spin, cuePathLength, pockets, SVG_HEIGHT, SVG_WIDTH, PLAY_AREA_WIDTH, PLAY_AREA_HEIGHT, getPocketEntryPoint]);

  return (
    <div className="flex h-screen w-screen bg-[#050505] text-white font-sans overflow-hidden select-none">
      
      {/* LEFT COLUMN */}
      <div className="w-16 md:w-28 h-full bg-black border-r border-neutral-900 flex flex-col items-center py-4 md:py-6 gap-4 md:gap-6 z-50 shrink-0 shadow-2xl">
        
        {/* 10-SEGMENT POWER SELECTOR */}
        <div className="flex flex-col items-center gap-1.5 md:gap-2 h-[45%] w-full px-2">
           <Zap size={14} className={powerLevel > 85 ? 'text-yellow-400 animate-pulse' : 'text-neutral-500'} />
           <div className="flex flex-col-reverse justify-between h-full w-full py-1">
              {[1,2,3,4,5,6,7,8,9,10].map((step) => {
                const val = step * 10;
                const isActive = powerLevel >= val;
                return (
                  <button 
                    key={step}
                    onClick={() => setPowerLevel(val)}
                    className={`flex-1 w-full border border-black/50 transition-all rounded-sm ${
                      isActive 
                        ? (val > 80 ? 'bg-amber-500' : 'bg-blue-500') 
                        : 'bg-neutral-900'
                    }`}
                  />
                );
              })}
           </div>
           <span className="text-[9px] md:text-[10px] font-black text-neutral-400 tabular-nums">{powerLevel}%</span>
        </div>

        {/* SPIN SELECTOR */}
        <div className="flex flex-col items-center gap-1">
            <div className="relative w-12 h-12 md:w-16 md:h-16 bg-white rounded-full flex items-center justify-center border-2 md:border-4 border-neutral-800 shadow-[inset_0_2px_10px_rgba(0,0,0,0.5)] cursor-crosshair overflow-hidden group">
              <div id="spin-pad-ui" onMouseDown={handleMouseDown('SPIN')} onTouchStart={handleMouseDown('SPIN')} className="absolute inset-0 z-10" />
              <div className="absolute inset-y-2 left-1/2 w-[1px] bg-neutral-200/50 pointer-events-none"></div>
              <div className="absolute w-2.5 h-2.5 md:w-3 md:h-3 bg-red-600 rounded-full border border-white shadow-md pointer-events-none transition-transform" 
                   style={{ left: `50%`, top: `${50 - spin.vertical * 40}%`, transform: 'translate(-50%, -50%)' }} />
            </div>
            <span className="text-[8px] md:text-[10px] font-bold text-neutral-500 uppercase tracking-tighter">Cule/Trô</span>
        </div>

        {/* BALL SELECTION BUTTONS */}
        <div className="flex flex-col gap-3 md:gap-4">
          <button 
            onClick={() => setActiveBallMode(activeBallMode === BallType.OBJECT ? null : BallType.OBJECT)} 
            className={`w-10 h-10 md:w-12 md:h-12 rounded-lg md:rounded-xl flex items-center justify-center transition-all ${activeBallMode === BallType.OBJECT ? 'bg-yellow-500/20 scale-105 md:scale-110 shadow-[0_0_15px_rgba(234,179,8,0.4)] border-yellow-500' : 'bg-neutral-900 border-neutral-800'} border`}>
            <div className="w-6 h-6 md:w-8 md:h-8 rounded-full bg-yellow-500 border border-black/30 flex items-center justify-center shadow-md relative overflow-hidden">
                <div className="w-3 h-3 md:w-4 md:h-4 rounded-full bg-white flex items-center justify-center">
                    <span className="text-[6px] md:text-[8px] text-black font-black">9</span>
                </div>
            </div>
          </button>

          <button 
            onClick={() => setActiveBallMode(activeBallMode === BallType.CUE ? null : BallType.CUE)} 
            className={`w-10 h-10 md:w-12 md:h-12 rounded-lg md:rounded-xl flex items-center justify-center transition-all ${activeBallMode === BallType.CUE ? 'bg-blue-600/20 scale-105 md:scale-110 shadow-[0_0_15px_rgba(37,99,235,0.4)] border-blue-500' : 'bg-neutral-900 border-neutral-800'} border`}>
            <div className="w-6 h-6 md:w-8 md:h-8 rounded-full bg-white border border-black/10 flex items-center justify-center shadow-md relative">
                <div className="w-1 h-1 rounded-full bg-red-600 absolute top-1/4 left-1/4"></div>
            </div>
          </button>
        </div>

        {/* UTILITIES */}
        <div className="mt-auto flex flex-col gap-2 md:gap-3 pb-4">
            <button onClick={() => setGridOpacity(prev => prev === 0 ? 0.08 : 0)} className={`w-10 h-10 md:w-12 md:h-12 rounded-lg md:rounded-xl flex items-center justify-center transition-all ${gridOpacity > 0 ? 'text-blue-400 bg-neutral-900 border-blue-900/50 border' : 'text-neutral-600 bg-neutral-900 border-transparent border'}`}>
                <Grid size={18} />
            </button>
            <button onClick={() => { setCuePos({ x: 200, y: 1200 }); setObjPos({ x: 400, y: 400 }); setSpin({ vertical: 0, horizontal: 0 }); setTargetPocket(null); setActiveBallMode(null); setPowerLevel(70); }} className="w-10 h-10 md:w-12 md:h-12 bg-neutral-900 border border-neutral-800 rounded-lg md:rounded-xl flex items-center justify-center active:scale-95 text-neutral-400">
                <RefreshCw size={18} />
            </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col h-full bg-[#080808]">
        
        {/* CUT ANGLE INFO */}
        <div className="h-[10%] md:h-[15%] w-full flex flex-col items-center justify-center border-b border-neutral-900 bg-gradient-to-b from-black to-transparent px-4 pt-1">
            <div className="flex items-center gap-1.5 md:gap-2 mb-0 md:mb-1">
                <Target size={12} className="text-blue-500" />
                <span className="text-[10px] md:text-xs font-bold text-neutral-500 uppercase tracking-widest">Góc Cắt</span>
            </div>
            <div className="flex items-baseline gap-1 md:gap-2">
                <span className={`text-4xl md:text-6xl font-black tabular-nums tracking-tighter ${physics.isImpossible ? 'text-red-500' : 'text-white'}`}>
                    {physics.cutAngleDeg}°
                </span>
                {physics.isImpossible && <span className="text-red-500 text-[10px] md:text-xs font-bold animate-pulse">!</span>}
            </div>
        </div>

        {/* VISUAL AIMING AID */}
        <div className="h-[20%] md:h-[15%] w-full flex items-center justify-center border-b border-neutral-900 bg-black/40 overflow-hidden relative">
            <div className="absolute top-1 md:top-2 left-4 text-[9px] md:text-[10px] font-bold text-neutral-600 uppercase tracking-[0.2em]">Contact Visual / Điểm Ngắm</div>
            <div className="relative w-full max-w-sm h-full flex items-center justify-center px-4">
                <div className="absolute inset-0 opacity-5 pointer-events-none flex justify-center items-center">
                    <div className="w-[1px] h-full bg-white"></div>
                </div>
                
                <div className="relative w-[60px] h-[60px] md:w-[80px] md:h-[80px] bg-yellow-500 rounded-full border-2 border-black/50 shadow-2xl flex items-center justify-center z-10 overflow-hidden">
                    <div className="w-1/2 h-full bg-white/20 absolute -right-2 transform rotate-12"></div>
                    <div className="w-6 h-6 md:w-8 md:h-8 bg-white rounded-full flex items-center justify-center shadow-inner">
                        <span className="text-black font-black text-sm md:text-lg">9</span>
                    </div>
                </div>

                <div 
                    className="absolute w-[60px] h-[60px] md:w-[80px] md:h-[80px] rounded-full border-2 border-white/60 bg-white/10 backdrop-blur-[2px] z-20 transition-transform duration-75 ease-out shadow-lg flex items-center justify-center"
                    style={{ 
                        transform: `translateX(${physics.visualOffset * (window.innerWidth < 768 ? 0.75 : 1)}px)`,
                    }}
                >
                    <div className="w-1.5 h-1.5 md:w-2 md:h-2 bg-red-600 rounded-full shadow-[0_0_8px_rgba(220,38,38,0.8)]"></div>
                    <div className="absolute h-full w-[1px] bg-white/20"></div>
                </div>
            </div>
        </div>

        {/* TABLE SECTION */}
        <div className="h-[70%] w-full relative flex items-center justify-center p-2 md:p-4 bg-neutral-950/50 overflow-hidden">
          <svg 
            id="billiards-svg" 
            viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`} 
            className="h-full w-auto max-w-full drop-shadow-[0_20px_50px_rgba(0,0,0,0.8)] rounded-md" 
            onMouseDown={handleMouseDown('TABLE')} 
            onTouchStart={handleMouseDown('TABLE')}
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              <clipPath id="ball-9-clip"><circle cx={objPos.x} cy={objPos.y} r={BALL_RADIUS} /></clipPath>
              <radialGradient id="felt-grad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#0a5b9e" />
                <stop offset="100%" stopColor="#042a4a" />
              </radialGradient>
              <radialGradient id="diamond-grad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#fefefe" />
                <stop offset="100%" stopColor="#d1d1d1" />
              </radialGradient>
            </defs>

            {/* Table Felt */}
            <rect x={TABLE_PADDING} y={TABLE_PADDING} width={PLAY_AREA_WIDTH} height={PLAY_AREA_HEIGHT} fill="url(#felt-grad)" rx="8" />
            
            {/* Grid */}
            {gridOpacity > 0 && (
              <g stroke={`rgba(255,255,255,${gridOpacity})`} strokeWidth="1">
                {[1, 2, 3].map(i => <line key={`v-${i}`} x1={TABLE_PADDING + (PLAY_AREA_WIDTH / 4) * i} y1={TABLE_PADDING} x2={TABLE_PADDING + (PLAY_AREA_WIDTH / 4) * i} y2={SVG_HEIGHT - TABLE_PADDING} />)}
                {[1, 2, 3, 4, 5, 6, 7].map(i => <line key={`h-${i}`} x1={TABLE_PADDING} y1={TABLE_PADDING + (PLAY_AREA_HEIGHT / 8) * i} x2={SVG_WIDTH - TABLE_PADDING} y2={TABLE_PADDING + (PLAY_AREA_HEIGHT / 8) * i} />)}
              </g>
            )}

            {/* Rails */}
            <g fill="#1a1a1a" stroke="#000" strokeWidth="2">
              <rect x="0" y="0" width={SVG_WIDTH} height={TABLE_PADDING} />
              <rect x="0" y={SVG_HEIGHT - TABLE_PADDING} width={SVG_WIDTH} height={TABLE_PADDING} />
              <rect x="0" y="0" width={TABLE_PADDING} height={SVG_HEIGHT} />
              <rect x={SVG_WIDTH - TABLE_PADDING} y="0" width={TABLE_PADDING} height={SVG_HEIGHT} />
            </g>

            {/* Diamonds */}
            <g>
              {diamonds.map((d, i) => (
                <circle 
                  key={`diamond-${i}`} 
                  cx={d.x} 
                  cy={d.y} 
                  r={4} 
                  fill="url(#diamond-grad)" 
                  stroke="rgba(0,0,0,0.3)" 
                  strokeWidth="1" 
                />
              ))}
            </g>

            {/* Trajectories */}
            {!physics.isImpossible && (
              <>
                <line 
                    x1={objPos.x} y1={objPos.y} 
                    x2={physics.entryPoint.x} 
                    y2={physics.entryPoint.y} 
                    stroke="rgba(255,255,255,0.4)" strokeWidth="2.5" strokeDasharray="10 5" 
                />

                {physics.cueSegments.map((seg, i) => (
                  <line 
                    key={i} 
                    x1={seg.start.x} y1={seg.start.y} x2={seg.end.x} y2={seg.end.y} 
                    stroke={seg.isScratch ? "#ef4444" : "#00f6ff"} 
                    strokeWidth={seg.isScratch ? 6 : (4 - i * 0.8)} 
                    opacity={0.9 - i * 0.2} 
                    strokeLinecap="round" 
                    strokeDasharray="10 6" 
                    className={i === 0 ? "animate-[pulse_1.5s_infinite]" : ""}
                  />
                ))}
                
                <circle cx={physics.ghostPos.x} cy={physics.ghostPos.y} r={BALL_RADIUS} fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="1" strokeDasharray="4 2" opacity="0.6" />
                <line x1={cuePos.x} y1={cuePos.y} x2={physics.ghostPos.x} y2={physics.ghostPos.y} stroke="white" strokeWidth="1.5" strokeDasharray="6 3" opacity="0.5" />
              </>
            )}

            {/* Pockets */}
            {pockets.map((p, i) => (
              <g key={i} onClick={(e) => { e.stopPropagation(); setTargetPocket(targetPocket?.x === p.x && targetPocket?.y === p.y ? null : p); }} className="cursor-pointer">
                <circle cx={p.x} cy={p.y} r={POCKET_RADIUS} fill="#000" />
                {targetPocket?.x === p.x && targetPocket?.y === p.y && (
                  <circle cx={p.x} cy={p.y} r={POCKET_RADIUS + 6} fill="none" stroke={physics.isImpossible ? "#f00" : "#22c55e"} strokeWidth="4" className="animate-pulse" />
                )}
              </g>
            ))}

            {/* Object Ball - Clickable to move */}
            <g 
                onMouseDown={handleMouseDown(BallType.OBJECT)} 
                onTouchStart={handleMouseDown(BallType.OBJECT)} 
                className="cursor-grab active:cursor-grabbing"
            >
              <circle cx={objPos.x} cy={objPos.y} r={BALL_RADIUS} fill="#fff" stroke={activeBallMode === BallType.OBJECT ? "#eab308" : "#000"} strokeWidth={activeBallMode === BallType.OBJECT ? "3" : "1"} />
              <rect x={objPos.x - BALL_RADIUS} y={objPos.y - BALL_RADIUS * 0.5} width={BALL_RADIUS * 2} height={BALL_RADIUS} fill="#eab308" clipPath="url(#ball-9-clip)" />
              <text x={objPos.x} y={objPos.y + 4} fontSize="11" fill="#000" textAnchor="middle" fontWeight="900">9</text>
            </g>

            {/* Cue Ball - Clickable to move */}
            <g 
                onMouseDown={handleMouseDown(BallType.CUE)} 
                onTouchStart={handleMouseDown(BallType.CUE)} 
                className="cursor-grab active:cursor-grabbing"
            >
              <circle cx={cuePos.x} cy={cuePos.y} r={BALL_RADIUS} fill="#fff" stroke={activeBallMode === BallType.CUE ? "#2563eb" : "#000"} strokeWidth={activeBallMode === BallType.CUE ? "3" : "1"} />
              <circle cx={cuePos.x} cy={cuePos.y - spin.vertical * 8} r="3" fill="#dc2626" />
            </g>
          </svg>

          {/* SIGNATURE */}
          <div 
            className="absolute bottom-4 left-1.5 md:bottom-6 md:left-2 flex flex-col items-center select-none pointer-events-none border border-neutral-700/80 px-0.5 py-3 md:px-1 md:py-4 rounded-sm bg-black/40 backdrop-blur-sm" 
            style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
          >
            <span className="text-[9px] md:text-[11px] font-bold tracking-[0.4em] uppercase text-neutral-200 whitespace-nowrap drop-shadow-md">
              Designer by Mạnh Linh
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;