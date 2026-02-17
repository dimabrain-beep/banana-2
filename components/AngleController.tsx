
import React, { useState, useRef, useEffect } from 'react';
import { Icons } from './Icon';

interface AngleControllerProps {
  azimuth: number;
  elevation: number;
  zoom: number;
  onChange: (azimuth: number, elevation: number, zoom: number) => void;
}

const AngleController: React.FC<AngleControllerProps> = ({ azimuth, elevation, zoom, onChange }) => {
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef({ 
    startX: 0, 
    startY: 0, 
    startAz: 0, 
    startEl: 0 
  });

  const getAngleName = (az: number, el: number) => {
    let horizontal = "Front";
    const absAz = Math.abs(az);
    if (absAz > 45 && absAz < 135) horizontal = az > 0 ? "Left Profile" : "Right Profile";
    else if (absAz >= 135) horizontal = "Back";
    
    let vertical = "Eye Level";
    if (el > 20) vertical = "High Angle";
    else if (el < -20) vertical = "Low Angle";
    return `${horizontal} / ${vertical}`;
  };

  const startDrag = (clientX: number, clientY: number) => {
    setIsDragging(true);
    dragRef.current = { 
      startX: clientX, 
      startY: clientY, 
      startAz: azimuth, 
      startEl: elevation 
    };
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    startDrag(e.clientX, e.clientY);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches[0]) {
      startDrag(e.touches[0].clientX, e.touches[0].clientY);
    }
  };

  useEffect(() => {
    const handleMove = (clientX: number, clientY: number) => {
      if (!isDragging) return;
      
      const deltaX = clientX - dragRef.current.startX;
      const deltaY = clientY - dragRef.current.startY;
      
      let newAzimuth = dragRef.current.startAz + deltaX * 0.5;
      while (newAzimuth > 180) newAzimuth -= 360;
      while (newAzimuth < -180) newAzimuth += 360;
      
      const newElevation = Math.max(-90, Math.min(90, dragRef.current.startEl - deltaY * 0.5));
      onChange(newAzimuth, newElevation, zoom);
    };

    const onMouseMove = (e: MouseEvent) => handleMove(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches[0]) {
        handleMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onEnd = () => setIsDragging(false);

    if (isDragging) {
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onEnd);
      window.addEventListener('touchmove', onTouchMove, { passive: false });
      window.addEventListener('touchend', onEnd);
    }

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onEnd);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onEnd);
    };
  }, [isDragging, zoom, onChange]);

  return (
    <div className="space-y-4 select-none w-full">
      <div 
        onMouseDown={handleMouseDown}
        onTouchStart={handleTouchStart}
        className={`relative w-full h-full min-h-[140px] bg-transparent flex items-center justify-center overflow-hidden transition-all duration-300 touch-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      >
        <div style={{ perspective: '1000px' }} className="w-full h-full flex items-center justify-center pointer-events-none">
          <div 
            className="relative w-12 h-12 transform-style-3d transition-transform duration-150 ease-out"
            style={{ transform: `rotateX(${-elevation}deg) rotateY(${azimuth}deg)` }}
          >
            {/* 3D Box Faces */}
            <div className="absolute inset-0 border-2 border-lime-400 bg-lime-400/10 flex items-center justify-center font-black text-[8px] text-lime-400 tracking-tighter backface-visible shadow-[0_0_20px_rgba(163,230,53,0.3)]" style={{ transform: 'translateZ(24px)' }}>
               <div className="opacity-40"><Icons.Light className="w-4 h-4" /></div>
            </div>
            <div className="absolute inset-0 border border-zinc-800 bg-zinc-900/40" style={{ transform: 'translateZ(-24px) rotateY(180deg)' }}></div>
            <div className="absolute inset-0 border border-zinc-800 bg-zinc-900/40" style={{ transform: 'rotateY(90deg) translateZ(24px)' }}></div>
            <div className="absolute inset-0 border border-zinc-800 bg-zinc-900/40" style={{ transform: 'rotateY(-90deg) translateZ(24px)' }}></div>
            <div className="absolute inset-0 border border-zinc-800 bg-zinc-900/40" style={{ transform: 'rotateX(90deg) translateZ(24px)' }}></div>
            <div className="absolute inset-0 border border-zinc-800 bg-zinc-900/40" style={{ transform: 'rotateX(-90deg) translateZ(24px)' }}></div>
          </div>
        </div>

        {/* Dynamic Arrows */}
        <div className="absolute inset-0 flex flex-col items-center justify-between py-2 pointer-events-none opacity-20 group-hover:opacity-40 transition-opacity">
           <Icons.ArrowUp className="w-3 h-3" />
           <div className="flex w-full items-center justify-between px-2">
              <Icons.ArrowLeft className="w-3 h-3" />
              <Icons.ArrowRight className="w-3 h-3" />
           </div>
           <Icons.ArrowDown className="w-3 h-3" />
        </div>

        <div className="absolute bottom-2 left-4 text-[8px] font-mono font-bold text-zinc-600 flex gap-3 pointer-events-none uppercase tracking-widest">
          <span>{Math.round(azimuth)}°</span>
          <span>{Math.round(elevation)}°</span>
        </div>
      </div>
    </div>
  );
};

export default AngleController;
