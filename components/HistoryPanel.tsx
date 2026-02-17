import React, { useState, useMemo } from 'react';
import { Icons } from './Icon';
import { HistoryItem } from '../types';

interface HistoryPanelProps {
  isOpen: boolean;
  onClose: () => void;
  history: HistoryItem[];
  onUseAsReference: (url: string) => void;
  onDelete: (id: string) => void;
  onCompare: (id: string) => void;
  onDownload: (item: HistoryItem) => void;
  onToggleFavorite: (id: string) => void;
  favorites: Set<string>;
}

type FilterType = 'all' | 'photo' | 'video' | 'favorites';
type SortType = 'newest' | 'oldest';

export const HistoryPanel: React.FC<HistoryPanelProps> = ({
  isOpen, onClose, history, onUseAsReference, onDelete, onCompare, onDownload, onToggleFavorite, favorites
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
  const [sort, setSort] = useState<SortType>('newest');
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; item: HistoryItem } | null>(null);

  const filtered = useMemo(() => {
    let items = [...history];
    if (filter === 'photo') items = items.filter(h => !h.video);
    else if (filter === 'video') items = items.filter(h => !!h.video);
    else if (filter === 'favorites') items = items.filter(h => favorites.has(h.id));
    if (search.trim()) {
      const q = search.toLowerCase();
      items = items.filter(h => h.prompt?.toLowerCase().includes(q));
    }
    if (sort === 'oldest') items.reverse();
    return items;
  }, [history, filter, search, sort, favorites]);

  const handleContextMenu = (e: React.MouseEvent, item: HistoryItem) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, item });
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 z-[190] bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={onClose}
      />

      {/* Panel */}
      <div className={`fixed right-0 top-0 bottom-0 z-[195] w-[480px] bg-[#05050a] border-l border-zinc-800/60 flex flex-col shadow-2xl transition-transform duration-300 ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        {/* Header */}
        <div className="flex items-center justify-between px-8 py-6 border-b border-zinc-800/40">
          <div className="flex items-center gap-3">
            <Icons.History className="w-5 h-5 text-lime-400" />
            <h2 className="text-[13px] font-black uppercase tracking-[0.3em]">History</h2>
            <span className="px-2 py-0.5 bg-zinc-900 border border-zinc-800 rounded-lg text-[9px] font-black text-zinc-500">{history.length}</span>
          </div>
          <button onClick={onClose} className="p-2 text-zinc-600 hover:text-white transition-colors">
            <Icons.Close className="w-5 h-5" />
          </button>
        </div>

        {/* Search */}
        <div className="px-6 pt-5 pb-4 space-y-3">
          <div className="relative">
            <Icons.Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by prompt..."
              className="w-full bg-zinc-900/60 border border-zinc-800 rounded-2xl pl-11 pr-4 py-3 text-[12px] outline-none focus:border-lime-400/40 text-zinc-300 placeholder:text-zinc-700 transition-all"
            />
            {search && (
              <button onClick={() => setSearch('')} className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-white">
                <Icons.Close className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filters & Sort */}
          <div className="flex items-center justify-between">
            <div className="flex bg-zinc-900/50 p-1 rounded-xl border border-zinc-800/50">
              {(['all', 'photo', 'video', 'favorites'] as FilterType[]).map(f => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${filter === f ? 'bg-zinc-800 text-lime-400 shadow' : 'text-zinc-600 hover:text-zinc-400'}`}
                >
                  {f === 'favorites' && <Icons.Star className="w-3 h-3" />}
                  {f}
                </button>
              ))}
            </div>
            <button
              onClick={() => setSort(s => s === 'newest' ? 'oldest' : 'newest')}
              className="flex items-center gap-1.5 text-[9px] font-black uppercase text-zinc-600 hover:text-lime-400 transition-colors"
            >
              {sort === 'newest' ? <Icons.ArrowDown className="w-3.5 h-3.5" /> : <Icons.ArrowUp className="w-3.5 h-3.5" />}
              {sort}
            </button>
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto custom-scrollbar px-6 pb-8 space-y-3">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 opacity-20 space-y-3">
              <Icons.Search className="w-10 h-10" />
              <p className="text-[10px] font-black uppercase tracking-widest">Nothing found</p>
            </div>
          ) : filtered.map(item => (
            <div
              key={item.id}
              onContextMenu={e => handleContextMenu(e, item)}
              className="group flex items-start gap-4 p-3 rounded-2xl border border-zinc-800/40 bg-zinc-900/20 hover:border-zinc-700/60 hover:bg-zinc-900/40 transition-all cursor-context-menu"
            >
              {/* Thumbnail */}
              <div className="w-20 h-20 rounded-xl overflow-hidden border border-zinc-800/60 bg-black shrink-0">
                {item.video ? (
                  <video src={item.video} className="w-full h-full object-cover" muted />
                ) : item.variants ? (
                  <div className="w-full h-full grid grid-cols-2 gap-0.5 bg-zinc-900">
                    {item.variants.slice(0, 4).map((v, i) => <img key={i} src={v} className="w-full h-full object-cover" />)}
                  </div>
                ) : (
                  <img src={item.url} className="w-full h-full object-cover" />
                )}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0 py-1">
                <p className="text-[11px] text-zinc-400 line-clamp-2 leading-relaxed">
                  {item.prompt || 'No prompt'}
                </p>
                <div className="flex items-center gap-3 mt-2">
                  <span className="text-[9px] font-black uppercase text-zinc-700 tracking-wider">
                    {new Date(item.timestamp).toLocaleDateString()} {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  {item.video && <span className="text-[8px] font-black uppercase text-red-400/70 tracking-wider">VIDEO</span>}
                  {item.variants && <span className="text-[8px] font-black uppercase text-blue-400/70 tracking-wider">BATCH×4</span>}
                  {item.ratio && <span className="text-[8px] font-black uppercase text-zinc-700 tracking-wider">{item.ratio}</span>}
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-col gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                <button onClick={() => onToggleFavorite(item.id)} className={`p-2 rounded-xl transition-all hover:scale-110 active:scale-95 ${favorites.has(item.id) ? 'text-amber-400' : 'text-zinc-700 hover:text-amber-400'}`} title="Favourite">
                  <Icons.Star className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => onDownload(item)} className="p-2 rounded-xl text-zinc-700 hover:text-lime-400 transition-all hover:scale-110 active:scale-95" title="Download">
                  <Icons.Download className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => { onUseAsReference(item.url); onClose(); }} className="p-2 rounded-xl text-zinc-700 hover:text-lime-400 transition-all hover:scale-110 active:scale-95" title="Use as reference">
                  <Icons.RefreshCcw className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => { onCompare(item.id); onClose(); }} className="p-2 rounded-xl text-zinc-700 hover:text-lime-400 transition-all hover:scale-110 active:scale-95" title="Compare">
                  <Icons.Compare className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => onDelete(item.id)} className="p-2 rounded-xl text-zinc-700 hover:text-red-400 transition-all hover:scale-110 active:scale-95" title="Delete">
                  <Icons.Trash className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <>
          <div className="fixed inset-0 z-[300]" onClick={() => setContextMenu(null)} />
          <div
            className="fixed z-[310] bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl py-2 min-w-[180px] animate-in zoom-in-95 duration-150"
            style={{ left: contextMenu.x, top: contextMenu.y }}
          >
            {[
              { icon: <Icons.Download className="w-4 h-4" />, label: 'Download', action: () => onDownload(contextMenu.item) },
              { icon: <Icons.RefreshCcw className="w-4 h-4" />, label: 'Use as Reference', action: () => { onUseAsReference(contextMenu.item.url); onClose(); } },
              { icon: <Icons.Compare className="w-4 h-4" />, label: 'Compare', action: () => { onCompare(contextMenu.item.id); onClose(); } },
              { icon: favorites.has(contextMenu.item.id) ? <Icons.StarOff className="w-4 h-4" /> : <Icons.Star className="w-4 h-4" />, label: favorites.has(contextMenu.item.id) ? 'Unfavorite' : 'Favorite', action: () => onToggleFavorite(contextMenu.item.id) },
              { icon: <Icons.Trash className="w-4 h-4 text-red-400" />, label: 'Delete', action: () => onDelete(contextMenu.item.id), danger: true },
            ].map(({ icon, label, action, danger }) => (
              <button
                key={label}
                onClick={() => { action(); setContextMenu(null); }}
                className={`w-full flex items-center gap-3 px-5 py-3 text-[11px] font-semibold transition-colors ${danger ? 'text-red-400 hover:bg-red-500/10' : 'text-zinc-400 hover:bg-zinc-800 hover:text-white'}`}
              >
                {icon} {label}
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
};

export default HistoryPanel;
