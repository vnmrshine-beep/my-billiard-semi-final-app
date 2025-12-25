
import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { RefreshCw, Grid, Zap, Target, X, Maximize2 } from 'lucide-react';
import { Point, Spin, BallType } from './types';
import { BALL_RADIUS, POCKET_RADIUS, TABLE_PADDING } from './constants';

const App: React.FC = () => {
  const [cuePos, setCuePos] = useState<Point>({ x: 200, y: 1050 });
  const [objPos, setObjPos] = useState<Point>({ x: 400, y: 400 });
  const [spin, setSpin] = useState<Spin>({ vertical: 0, horizontal: 0 }); 
  const [dragging, setDragging] = useState<BallType | 'SPIN' | 'TABLE' | 'MODAL_SPIN' | null>(null);
  const [activeBallMode, setActiveBallMode] = useState<BallType | null>(null);
  const [targetPocket, setTargetPocket] = useState<Point | null>(null);
  const [powerLevel, setPowerLevel] = useState<number>(70); // 0-100
  const [gridOpacity, setGridOpacity] = useState<number>(0.08);
  const [isSpinModalOpen, setIsSpinModalOpen] = useState(false);

  const SVG_WIDTH = 800;
  const SVG_HEIGHT = 1400; 
  const PLAY_AREA_WIDTH = SVG_WIDTH - TABLE_PADDING * 2;
  const PLAY_AREA_HEIGHT = SVG_HEIGHT - TABLE_PADDING * 2;

  const pockets: Point[] = useMemo(() => [
    { x: TABLE_PADDING, y: TABLE_PADDING },
    { x: SVG_WIDTH - TABLE_PADDING, y: TABLE_PADDING },
    { x: TABLE_PADDING - POCKET_RADIUS * 0.5, y: SVG_HEIGHT / 2 },
    { x: SVG_WIDTH - TABLE_PADDING + POCKET_RADIUS * 0.5, y: SVG_HEIGHT / 2 },
    { x: TABLE_PADDING, y: SVG_HEIGHT - TABLE_PADDING },
    { x: SVG_WIDTH - TABLE_PADDING, y: SVG_HEIGHT - TABLE_PADDING },
  ], [SVG_HEIGHT, SVG_WIDTH]);

  const getPocketEntryPoint = useCallback((pocket: Point) => {
    const isMiddle = Math.abs(pocket.y - SVG_HEIGHT / 2) < 10;
    const centerX = SVG_WIDTH / 2;
    const centerY = SVG_HEIGHT / 2;
    
    if (isMiddle) {
        const dx = centerX - pocket.x;
        const dist = Math.abs(dx);
        const shift = POCKET_RADIUS * 0.5;
        return { x: pocket.x + (dx / dist) * shift, y: pocket.y };
    }

    const dx = centerX - pocket.x;
    const dy = centerY - pocket.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const shift = POCKET_RADIUS * 0.8;
    return { x: pocket.x + (dx / dist) * shift, y: pocket.y + (dy / dist) * shift };
  }, [SVG_WIDTH, SVG_HEIGHT]);

  const diamonds = useMemo(() => {
    const list: Point[] = [];
    const railOffset = TABLE_PADDING / 2;
    for (let i = 1; i <= 3; i++) {
      const x = TABLE_PADDING + (PLAY_AREA_WIDTH / 4) * i;
      list.push({ x, y: railOffset }, { x, y: SVG_HEIGHT - railOffset });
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
      if (dist < minDist) { minDist = dist; closest = pockets[i]; }
    }
    return closest;
  }, [pockets]);

  const cuePathLength = useMemo(() => (powerLevel / 10) * 150, [powerLevel]);

  const handleMouseDown = (type: BallType | 'SPIN' | 'TABLE' | 'MODAL_SPIN') => (e: React.MouseEvent | React.TouchEvent) => {
    if (type === BallType.CUE || type === BallType.OBJECT) setActiveBallMode(type);
    setDragging(type);
  };

  const updateSpinFromPoint = useCallback((clientX: number, clientY: number, elementId: string) => {
    const pad = document.getElementById(elementId);
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const radius = rect.width / 2;
    
    let dx = (clientX - centerX) / radius;
    let dy = (clientY - centerY) / radius;
    
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > 1) {
      dx /= dist;
      dy /= dist;
    }
    
    setSpin({ horizontal: dx, vertical: -dy });
  }, []);

  const handleMouseMove = useCallback((e: MouseEvent | TouchEvent) => {
    if (!dragging) return;
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    if (dragging === 'SPIN') {
      updateSpinFromPoint(clientX, clientY, 'spin-pad-ui');
      return;
    }

    if (dragging === 'MODAL_SPIN') {
      updateSpinFromPoint(clientX, clientY, 'modal-spin-pad');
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
        setObjPos({ x, y });
        setTargetPocket(findClosestPocket({ x, y }));
      }
    }
  }, [dragging, activeBallMode, findClosestPocket, updateSpinFromPoint, SVG_HEIGHT, SVG_WIDTH]);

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
      if (Math.abs(angleDiff) > Math.PI * 0.98) actualFinalAngle = incomingAngle + (Math.PI * 0.98 * (angleDiff > 0 ? 1 : -1));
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
      const segments = [];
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
        for (const p of pockets) { if (Math.sqrt((nextPos.x-p.x)**2 + (nextPos.y-p.y)**2) < POCKET_RADIUS * 1.1) { scratch = p; break; } }
        if (scratch) { segments.push({ start: { ...currentPos }, end: scratch, isScratch: true }); break; }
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
    
    const R_UI = 31.5; 
    const offset = 2 * R_UI * Math.sin(Math.min(cutAngleDeg, 90) * Math.PI / 180);
    
    return { ghostPos: { x: gX, y: gY }, cutAngleDeg: cutAngleDeg.toFixed(1), cutAngleRaw, isImpossible, objPathAngle, cueSegments, visualOffset: offset * side, entryPoint: currentTargetPoint };
  }, [cuePos, objPos, targetPocket, spin, cuePathLength, pockets, SVG_HEIGHT, SVG_WIDTH, getPocketEntryPoint]);

  const resetAll = () => {
    setCuePos({ x: 200, y: 1050 });
    setObjPos({ x: 400, y: 400 });
    setSpin({ vertical: 0, horizontal: 0 });
    setTargetPocket(null);
    setActiveBallMode(null);
    setPowerLevel(70);
  };

  return (
    <div className="h-screen w-screen bg-[#111] flex items-center justify-center p-0 md:p-4 overflow-hidden select-none">
      
      {/* APP CONTAINER: CENTERED BOUNDED FRAME */}
      <div className="relative w-full h-full md:max-h-[900px] md:max-w-[500px] flex flex-col items-center justify-center md:rounded-[2.5rem] overflow-hidden">
        
        {/* INTERACTIVE BOX (THE MAIN APP FRAME) */}
        <div className="relative w-full flex-1 bg-[#050505] overflow-hidden flex shadow-2xl md:border md:border-neutral-800 md:rounded-[2rem]">
            
            {/* LEFT COLUMN (SIDEBAR) */}
            <div className="w-14 md:w-16 h-full bg-black border-r border-neutral-900 flex flex-col items-center py-4 md:py-6 gap-3 md:gap-4 z-50 shrink-0 relative">
              
              <Zap size={14} className={powerLevel > 85 ? 'text-yellow-400 animate-pulse' : 'text-neutral-600'} />

              <div className="flex flex-col-reverse justify-between h-[30%] w-full px-2.5 gap-0.5">
                {[1,2,3,4,5,6,7,8,9,10].map((step) => {
                  const val = step * 10;
                  const isActive = powerLevel >= val;
                  return (
                    <button 
                      key={step}
                      onClick={() => setPowerLevel(val)}
                      className={`flex-1 w-full border border-black transition-all rounded-[1px] ${
                        isActive ? 'bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]' : 'bg-neutral-900'
                      }`}
                    />
                  );
                })}
              </div>
              <span className="text-[9px] font-black text-neutral-500 tabular-nums">{powerLevel}%</span>

              <div className="flex flex-col gap-2.5 mt-1">
                  <button onClick={() => setGridOpacity(prev => prev === 0 ? 0.08 : 0)} className={`w-10 h-10 rounded-lg flex items-center justify-center transition-all ${gridOpacity > 0 ? 'text-blue-400 bg-neutral-900' : 'text-neutral-600 bg-neutral-900'} border border-neutral-800`}>
                      <Grid size={16} />
                  </button>
                  <button onClick={resetAll} className="w-10 h-10 bg-neutral-900 border border-neutral-800 rounded-lg flex items-center justify-center active:scale-95 text-neutral-400">
                      <RefreshCw size={16} />
                  </button>
              </div>

              <div className="flex flex-col items-center gap-1 mt-1">
                  <div className="relative w-10 h-10 bg-white rounded-full flex items-center justify-center border-2 border-neutral-800 shadow-inner cursor-crosshair group">
                    <div 
                      id="spin-pad-ui" 
                      onMouseDown={handleMouseDown('SPIN')} 
                      onTouchStart={handleMouseDown('SPIN')} 
                      className="absolute inset-0 z-10" 
                    />
                    <div className="absolute inset-y-1.5 left-1/2 w-[1px] bg-neutral-200/50 pointer-events-none"></div>
                    <div className="absolute inset-x-1.5 top-1/2 h-[1px] bg-neutral-200/50 pointer-events-none"></div>
                    <div 
                      className="absolute w-2 h-2 bg-red-600 rounded-full border border-white shadow-md pointer-events-none" 
                      style={{ 
                        left: `${50 + spin.horizontal * 40}%`, 
                        top: `${50 - spin.vertical * 40}%`, 
                        transform: 'translate(-50%, -50%)' 
                      }} 
                    />
                    <button 
                      onClick={() => setIsSpinModalOpen(true)}
                      className="absolute -bottom-1 -right-1 z-20 bg-blue-600 rounded-full p-0.5 border border-white/20 shadow-lg"
                    >
                      <Maximize2 size={8} />
                    </button>
                  </div>
              </div>

              <div className="flex flex-col gap-2 mt-1">
                <button 
                  onClick={() => setActiveBallMode(activeBallMode === BallType.OBJECT ? null : BallType.OBJECT)} 
                  className={`w-10 h-10 rounded-lg flex items-center justify-center transition-all ${activeBallMode === BallType.OBJECT ? 'ring-2 ring-yellow-500' : 'bg-neutral-900 border-neutral-800'} border`}>
                  <div className="w-6 h-6 rounded-full bg-yellow-500 border border-black/30 flex items-center justify-center shadow-md relative overflow-hidden">
                      <div className="w-full h-full bg-gradient-to-tr from-black/20 to-transparent absolute"></div>
                      <div className="w-3 h-3 rounded-full bg-white flex items-center justify-center relative z-10">
                          <span className="text-[6px] text-black font-black">9</span>
                      </div>
                  </div>
                </button>

                <button 
                  onClick={() => setActiveBallMode(activeBallMode === BallType.CUE ? null : BallType.CUE)} 
                  className={`w-10 h-10 rounded-lg flex items-center justify-center transition-all ${activeBallMode === BallType.CUE ? 'ring-2 ring-blue-500' : 'bg-neutral-900 border-neutral-800'} border`}>
                  <div className="w-6 h-6 rounded-full bg-white border border-black/10 flex items-center justify-center shadow-md relative">
                      <div className="w-1 h-1 rounded-full bg-red-600 absolute top-1/4 left-1/4"></div>
                  </div>
                </button>
              </div>
            </div>

            {/* MAIN CONTENT AREA */}
            <div className="flex-1 flex flex-col h-full bg-black relative">
              
              {/* UNIFIED HEADER AREA */}
              <div className="h-[18%] w-full flex flex-col bg-black border-b border-neutral-900/50 overflow-hidden">
                <div className="h-[25%] w-full flex flex-col items-center justify-center px-4 pt-1.5">
                  <div className="flex items-center gap-1.5">
                      <Target size={10} className="text-blue-500" />
                      <span className="text-[7px] font-bold text-neutral-400 uppercase tracking-[0.1em] whitespace-nowrap">GÓC CẮT & CONTACT VISUAL</span>
                  </div>
                  <div className="flex items-center justify-center mt-0">
                      <span className={`text-xl font-black tabular-nums tracking-tighter ${physics.isImpossible ? 'text-red-500' : 'text-white'}`}>
                          {physics.cutAngleDeg}°
                      </span>
                  </div>
                </div>

                <div className="h-[75%] w-full flex items-center justify-center relative bg-[#050505]">
                  <div className="relative w-full max-w-md h-full flex items-center justify-center">
                      <div className="absolute w-[85%] h-[0.5px] bg-neutral-800/60"></div>
                      <div className="relative w-[63px] h-[63px] bg-yellow-500 rounded-full border-2 border-black/30 shadow-[0_6px_25px_rgba(0,0,0,0.6)] flex items-center justify-center z-10 overflow-hidden">
                          <div className="w-full h-full bg-gradient-to-tr from-black/40 to-transparent absolute inset-0"></div>
                          <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-inner relative z-20">
                              <span className="text-black font-black text-[14px]">9</span>
                          </div>
                      </div>
                      <div 
                          className="absolute w-[63px] h-[63px] rounded-full border-2 border-white/60 bg-white/5 backdrop-blur-[3px] z-20 transition-transform duration-75 ease-out shadow-[0_6px_25px_rgba(255,255,255,0.05)] flex items-center justify-center pointer-events-none"
                          style={{ transform: `translateX(${physics.visualOffset}px)` }}
                      >
                          <div className="w-1.5 h-1.5 bg-red-600 rounded-full shadow-[0_0_10px_rgba(220,38,38,1)] border border-white/20"></div>
                          <div className="absolute h-full w-[0.5px] bg-white/30"></div>
                          <div className="absolute w-full h-[0.5px] bg-white/30"></div>
                      </div>
                  </div>
                </div>
              </div>

              {/* TABLE AREA */}
              <div className="flex-1 w-full relative flex items-center justify-center bg-[#0a0a0a] overflow-hidden p-1 pb-2">
                <svg 
                  id="billiards-svg" 
                  viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`} 
                  className="h-full w-auto max-w-full drop-shadow-[0_20px_60px_rgba(0,0,0,1)]" 
                  onMouseDown={handleMouseDown('TABLE')} 
                  onTouchStart={handleMouseDown('TABLE')}
                  preserveAspectRatio="xMidYMid meet"
                >
                  <defs>
                    <clipPath id="ball-9-clip-table"><circle cx={objPos.x} cy={objPos.y} r={BALL_RADIUS} /></clipPath>
                    <radialGradient id="felt-grad" cx="50%" cy="50%" r="55%">
                      <stop offset="0%" stopColor="#0d548d" />
                      <stop offset="100%" stopColor="#04121e" />
                    </radialGradient>
                  </defs>

                  <rect x={TABLE_PADDING} y={TABLE_PADDING} width={PLAY_AREA_WIDTH} height={PLAY_AREA_HEIGHT} fill="url(#felt-grad)" rx="4" />
                  
                  {gridOpacity > 0 && (
                    <g stroke={`rgba(255,255,255,${gridOpacity})`} strokeWidth="1">
                      {[1, 2, 3].map(i => <line key={`v-${i}`} x1={TABLE_PADDING + (PLAY_AREA_WIDTH / 4) * i} y1={TABLE_PADDING} x2={TABLE_PADDING + (PLAY_AREA_WIDTH / 4) * i} y2={SVG_HEIGHT - TABLE_PADDING} />)}
                      {[1, 2, 3, 4, 5, 6, 7].map(i => <line key={`h-${i}`} x1={TABLE_PADDING} y1={TABLE_PADDING + (PLAY_AREA_HEIGHT / 8) * i} x2={SVG_WIDTH - TABLE_PADDING} y2={TABLE_PADDING + (PLAY_AREA_HEIGHT / 8) * i} />)}
                    </g>
                  )}

                  <g fill="#0c0c0c" stroke="#000" strokeWidth="2">
                    <rect x="0" y="0" width={SVG_WIDTH} height={TABLE_PADDING} />
                    <rect x="0" y={SVG_HEIGHT - TABLE_PADDING} width={SVG_WIDTH} height={TABLE_PADDING} />
                    <rect x="0" y="0" width={TABLE_PADDING} height={SVG_HEIGHT} />
                    <rect x={SVG_WIDTH - TABLE_PADDING} y="0" width={TABLE_PADDING} height={SVG_HEIGHT} />
                  </g>

                  <g fill="#ccc">
                    {diamonds.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={3} stroke="#000" strokeWidth="1" />)}
                  </g>

                  {!physics.isImpossible && (
                    <>
                      <line x1={objPos.x} y1={objPos.y} x2={physics.entryPoint.x} y2={physics.entryPoint.y} stroke="rgba(255,255,255,0.4)" strokeWidth="2" strokeDasharray="10 6" />
                      {physics.cueSegments.map((seg, i) => (
                        <line 
                          key={i} 
                          x1={seg.start.x} y1={seg.start.y} x2={seg.end.x} y2={seg.end.y} 
                          stroke={seg.isScratch ? "#ef4444" : "#00f6ff"} 
                          strokeWidth={4 - i * 0.5} opacity={1 - i * 0.2} 
                          strokeLinecap="round" strokeDasharray="10 8" 
                          className={i === 0 ? "animate-pulse" : ""}
                        />
                      ))}
                      <circle cx={physics.ghostPos.x} cy={physics.ghostPos.y} r={BALL_RADIUS} fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="1" strokeDasharray="5 3" />
                      <line x1={cuePos.x} y1={cuePos.y} x2={physics.ghostPos.x} y2={physics.ghostPos.y} stroke="rgba(255,255,255,0.6)" strokeWidth="1.5" strokeDasharray="6 4" />
                    </>
                  )}

                  {pockets.map((p, i) => (
                    <g key={i} onClick={() => setTargetPocket(targetPocket?.x === p.x && targetPocket?.y === p.y ? null : p)} className="cursor-pointer">
                      <circle cx={p.x} cy={p.y} r={POCKET_RADIUS} fill="#000" />
                      {targetPocket?.x === p.x && targetPocket?.y === p.y && (
                        <circle cx={p.x} cy={p.y} r={POCKET_RADIUS + 5} fill="none" stroke={physics.isImpossible ? "#f00" : "#22c55e"} strokeWidth="4" className="animate-pulse" />
                      )}
                    </g>
                  ))}

                  {/* SIGNATURE ON TABLE - MOVED TO LOWER SECTION (around y=1100) AND REDUCED FONT SIZE */}
                  <text 
                    x={SVG_WIDTH / 2} 
                    y={1100} 
                    fontSize="24" 
                    fontWeight="900" 
                    fill="rgba(255,255,255,0.06)" 
                    textAnchor="middle" 
                    letterSpacing="10" 
                    className="uppercase select-none pointer-events-none"
                  >
                    DESIGNER BY MẠNH LINH
                  </text>

                  <g onMouseDown={handleMouseDown(BallType.OBJECT)} onTouchStart={handleMouseDown(BallType.OBJECT)} className="cursor-grab active:cursor-grabbing">
                    <circle cx={objPos.x} cy={objPos.y} r={BALL_RADIUS} fill="#fff" stroke={activeBallMode === BallType.OBJECT ? "#eab308" : "#000"} strokeWidth={activeBallMode === BallType.OBJECT ? "2" : "1"} />
                    <rect x={objPos.x - BALL_RADIUS} y={objPos.y - BALL_RADIUS * 0.5} width={BALL_RADIUS * 2} height={BALL_RADIUS} fill="#eab308" clipPath="url(#ball-9-clip-table)" />
                    <text x={objPos.x} y={objPos.y + 4} fontSize="10" fill="#000" textAnchor="middle" fontWeight="900">9</text>
                  </g>

                  <g onMouseDown={handleMouseDown(BallType.CUE)} onTouchStart={handleMouseDown(BallType.CUE)} className="cursor-grab active:cursor-grabbing">
                    <circle cx={cuePos.x} cy={cuePos.y} r={BALL_RADIUS} fill="#fff" stroke={activeBallMode === BallType.CUE ? "#2563eb" : "#000"} strokeWidth={activeBallMode === BallType.CUE ? "2" : "1"} />
                    <circle cx={cuePos.x + spin.horizontal * (BALL_RADIUS * 0.6)} cy={cuePos.y - spin.vertical * (BALL_RADIUS * 0.6)} r="2" fill="#dc2626" />
                  </g>
                </svg>
              </div>
            </div>
        </div>

        {/* BOTTOM FOOTER STRIP: MAINTAINED SIZE BUT SMALLER TEXT IN SINGLE LINE */}
        <div className="w-full h-14 md:h-16 flex items-center justify-center bg-black z-10 shrink-0 border-t border-neutral-900/50">
            <span className="text-[10px] md:text-[12px] font-black tracking-[0.5em] text-neutral-400 uppercase select-none pointer-events-none whitespace-nowrap opacity-80">
                DESIGNER BY MẠNH LINH
            </span>
        </div>

        {/* SPIN MODAL */}
        {isSpinModalOpen && (
          <div className="absolute inset-0 z-[100] bg-black/95 backdrop-blur-xl flex flex-col items-center justify-center p-6 animate-[fadeIn_0.2s_ease-out]">
            <div className="absolute top-8 right-8 flex gap-4">
                <button onClick={() => setSpin({ vertical: 0, horizontal: 0 })} className="bg-neutral-800 hover:bg-neutral-700 text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-colors">
                  <RefreshCw size={18} /> RESET
                </button>
                <button onClick={() => setIsSpinModalOpen(false)} className="bg-white/10 hover:bg-white/20 text-white p-3 rounded-full transition-colors">
                  <X size={32} />
                </button>
            </div>
            <div className="flex flex-col items-center gap-12 w-full max-w-2xl">
              <h2 className="text-xl font-black tracking-[0.5em] text-neutral-500 uppercase text-center">CULE / TRÔ / ÁP PHÊ</h2>
              <div 
                id="modal-spin-pad"
                onMouseDown={handleMouseDown('MODAL_SPIN')}
                onTouchStart={handleMouseDown('MODAL_SPIN')}
                className="relative w-[280px] h-[280px] md:w-[400px] md:h-[400px] bg-white rounded-full border-[10px] border-neutral-900 shadow-[0_0_120px_rgba(255,255,255,0.1)] cursor-crosshair overflow-hidden"
              >
                <div className="absolute inset-y-0 left-1/2 w-[1.5px] bg-neutral-200 pointer-events-none"></div>
                <div className="absolute inset-x-0 top-1/2 h-[1.5px] bg-neutral-200 pointer-events-none"></div>
                <div className="absolute inset-0 border-[25px] border-white/60 rounded-full pointer-events-none"></div>
                <div 
                  className="absolute w-12 h-12 md:w-16 md:h-16 bg-red-600 rounded-full border-4 border-white shadow-[0_0_40px_rgba(220,38,38,0.8)] pointer-events-none transform transition-transform duration-75 ease-out" 
                  style={{ 
                    left: `${50 + spin.horizontal * 50}%`, 
                    top: `${50 - spin.vertical * 50}%`, 
                    transform: 'translate(-50%, -50%)' 
                  }} 
                />
              </div>
              <div className="flex gap-12 md:gap-20 w-full justify-center text-center">
                 <div className="flex flex-col gap-1">
                    <span className="text-neutral-500 font-bold uppercase text-[10px] tracking-widest">Dọc (Cule/Trô)</span>
                    <span className="text-3xl md:text-4xl font-black text-white">{ (spin.vertical * 100).toFixed(0) }%</span>
                 </div>
                 <div className="flex flex-col gap-1">
                    <span className="text-neutral-500 font-bold uppercase text-[10px] tracking-widest">Ngang (Áp phê)</span>
                    <span className="text-3xl md:text-4xl font-black text-white">{ (spin.horizontal * 100).toFixed(0) }%</span>
                 </div>
              </div>
            </div>
          </div>
        )}

        <style>{`
          @keyframes fadeIn {
            from { opacity: 0; transform: scale(0.98); }
            to { opacity: 1; transform: scale(1); }
          }
        `}</style>
      </div>
    </div>
  );
};

export default App;
