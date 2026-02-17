import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Icons } from './Icon';
import { HistoryItem } from '../types';

interface CompareModalProps {
  isOpen: boolean;
  onClose: () => void;
  history: HistoryItem[];
  initialLeft?: string;
  initialRight?: string;
}

export const CompareModal: React.FC<CompareModalProps> = ({ isOpen, onClose, history, initialLeft, initialRight }) => {
  const [leftId, setLeftId] = useState<string>(initialLeft || history[0]?.id || '');
  const [rightId, setRightId] = useState<string>(initialRight || history[1]?.id || '');
  const [sliderX, setSliderX] = useState(50);
  const [mode, setMode] = useState<'slider' | 'side'>('slider');
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const leftItem = history.find(h => h.id === leftId);
  const rightItem = history.find(h => h.id === rightId);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(5, Math.min(95, ((e.clientX - rect.left) / rect.width) * 100));
    setSliderX(x);
  }, [isDragging]);

  const handleTouchMove = useCallback((e: TouchEvent) => {
    if (!isDragging || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(5, Math.min(95, ((e.touches[0].clientX - rect.left) / rect.width) * 100));
    setSliderX(x);
  }, [isDragging]);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', () => setIsDragging(false));
      window.addEventListener('touchmove', handleTouchMove);
      window.addEventListener('touchend', () => setIsDragging(false));
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', () => setIsDragging(false));
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', () => setIsDragging(false));
    };
  }, [isDragging, handleMouseMove, handleTouchMove]);

  useEffect(() => {
    if (initialLeft) setLeftId(initialLeft);
    if (initialRight) setRightId(initialRight);
  }, [initialLeft, initialRight]);

  const downloadItem = (item: HistoryItem) => {
    const url = item.video || item.url;
    const ext = item.video ? 'mp4' : 'png';
    const a = document.createElement('a');
    a.href = url;
    a.download = `banana-${item.id}.${ext}`;
    a.click();
  };

  if (!isOpen) return null;

  const imageHistory = history.filter(h => !h.video);

  return (
    <div className="fixed inset-0 z-[250] bg-black/95 backdrop-blur-xl flex flex-col animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex items-center justify-between px-8 py-5 border-b border-zinc-800/50">
        <div className="flex items-center gap-4">
          <div className="w-8 h-8 bg-lime-400 rounded-lg flex items-center justify-center">
            <Icons.Compare className="w-4 h-4 text-black" />
          </div>
          <h2 className="text-[13px] font-black uppercase tracking-[0.3em] text-white">Compare</h2>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex bg-zinc-900 p-1 rounded-xl border border-zinc-800">
            <button onClick={() => setMode('slider')} className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${mode === 'slider' ? 'bg-zinc-800 text-lime-400' : 'text-zinc-500'}`}>Slider</button>
            <button onClick={() => setMode('side')} className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${mode === 'side' ? 'bg-zinc-800 text-lime-400' : 'text-zinc-500'}`}>Side by Side</button>
          </div>
          <button onClick={onClose} className="p-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-400 hover:text-white transition-colors">
            <Icons.Close className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Selectors */}
      <div className="flex items-center gap-4 px-8 py-4 border-b border-zinc-800/30">
        <div className="flex-1 flex items-center gap-3">
          <span className="text-[9px] font-black text-zinc-600 uppercase tracking-widest w-6">A</span>
          <select value={leftId} onChange={e => setLeftId(e.target.value)} className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-[11px] text-zinc-300 outline-none">
            {imageHistory.map(h => <option key={h.id} value={h.id} className="bg-zinc-950">{h.prompt?.slice(0, 60) || `Image ${h.id.slice(-4)}`}</option>)}
          </select>
          {leftItem && <button onClick={() => downloadItem(leftItem)} className="p-2 text-zinc-600 hover:text-lime-400 transition-colors"><Icons.Download className="w-4 h-4" /></button>}
        </div>
        <div className="w-px h-6 bg-zinc-800" />
        <div className="flex-1 flex items-center gap-3">
          <span className="text-[9px] font-black text-zinc-600 uppercase tracking-widest w-6">B</span>
          <select value={rightId} onChange={e => setRightId(e.target.value)} className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-[11px] text-zinc-300 outline-none">
            {imageHistory.map(h => <option key={h.id} value={h.id} className="bg-zinc-950">{h.prompt?.slice(0, 60) || `Image ${h.id.slice(-4)}`}</option>)}
          </select>
          {rightItem && <button onClick={() => downloadItem(rightItem)} className="p-2 text-zinc-600 hover:text-lime-400 transition-colors"><Icons.Download className="w-4 h-4" /></button>}
        </div>
      </div>

      {/* Compare Area */}
      <div className="flex-1 flex items-center justify-center p-8 overflow-hidden">
        {(!leftItem || !rightItem) ? (
          <div className="text-center opacity-20 space-y-3">
            <Icons.Compare className="w-16 h-16 mx-auto" />
            <p className="text-[11px] font-black uppercase tracking-widest">Select images to compare</p>
          </div>
        ) : mode === 'side' ? (
          <div className="flex gap-6 h-full w-full max-w-6xl">
            <div className="flex-1 flex flex-col gap-3">
              <div className="text-[9px] font-black text-zinc-600 uppercase tracking-widest text-center">A</div>
              <div className="flex-1 rounded-[2.5rem] overflow-hidden border border-zinc-800 bg-black">
                <img src={leftItem.url} className="w-full h-full object-contain" />
              </div>
            </div>
            <div className="flex-1 flex flex-col gap-3">
              <div className="text-[9px] font-black text-zinc-600 uppercase tracking-widest text-center">B</div>
              <div className="flex-1 rounded-[2.5rem] overflow-hidden border border-zinc-800 bg-black">
                <img src={rightItem.url} className="w-full h-full object-contain" />
              </div>
            </div>
          </div>
        ) : (
          <div
            ref={containerRef}
            className="relative w-full max-w-4xl h-full max-h-[70vh] rounded-[3rem] overflow-hidden border border-zinc-800 bg-black cursor-col-resize select-none"
            onMouseDown={() => setIsDragging(true)}
            onTouchStart={() => setIsDragging(true)}
          >
            {/* Right image (B) - full */}
            <img src={rightItem.url} className="absolute inset-0 w-full h-full object-contain" />
            {/* Left image (A) - clipped */}
            <div className="absolute inset-0 overflow-hidden" style={{ width: `${sliderX}%` }}>
              <img src={leftItem.url} className="absolute inset-0 w-full h-full object-contain" style={{ width: `${100 / sliderX * 100}%`, maxWidth: 'none' }} />
            </div>
            {/* Divider line */}
            <div className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_20px_rgba(255,255,255,0.5)]" style={{ left: `${sliderX}%` }}>
              <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-white shadow-2xl flex items-center justify-center">
                <Icons.Columns className="w-4 h-4 text-black" />
              </div>
            </div>
            {/* Labels */}
            <div className="absolute top-6 left-6 px-3 py-1.5 bg-black/80 rounded-xl text-[9px] font-black uppercase text-white tracking-widest">A</div>
            <div className="absolute top-6 right-6 px-3 py-1.5 bg-black/80 rounded-xl text-[9px] font-black uppercase text-white tracking-widest">B</div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CompareModal;
