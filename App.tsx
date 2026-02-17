import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Icons } from './components/Icon';
import ParticleLoader from './components/ParticleLoader';
import AngleController from './components/AngleController';
import { ToastContainer, useToast } from './components/Toast';
import { CompareModal } from './components/CompareModal';
import { HistoryPanel } from './components/HistoryPanel';
import {
  ModelId, AspectRatio, ImageSize, VideoResolution, HistoryItem, AppSession, Persona,
  ElementsData, StoryboardProject, StoryboardScene, ContextFile, RelightConfig
} from './types';
import { STYLES, LIGHTING, CAMERA, MODELS, ASPECT_RATIOS, IMAGE_SIZES } from './constants';
import { generateEditedImage, generateImageBatch, generateVeoVideo, enhancePrompt, generateRelightedImage } from './services/geminiService';
import { saveSession, loadSession, exportSessionToFile, importSessionFromFile } from './services/storageService';
import { parseScriptToStoryboard, generateSceneFrame, enhanceStoryboardScript } from './services/storyboardService';

// ─── Design Tokens ───────────────────────────────────────────────────────────
const SHOT_TYPES = [
  { id: 'ecu', label: 'ECU', name: 'Extreme Close-Up', prompt: 'extreme close-up shot, ECU, macro detail' },
  { id: 'cu',  label: 'CU',  name: 'Close-Up',         prompt: 'close-up shot, CU, face detail' },
  { id: 'mcu', label: 'MCU', name: 'Med. Close-Up',    prompt: 'medium close-up shot, MCU, head and shoulders' },
  { id: 'ms',  label: 'MS',  name: 'Medium Shot',      prompt: 'medium shot, MS, waist up' },
  { id: 'mls', label: 'MLS', name: 'Med. Long Shot',   prompt: 'medium long shot, MLS, knees up' },
  { id: 'ls',  label: 'LS',  name: 'Long Shot',        prompt: 'long shot, LS, full body visible' },
  { id: 'els', label: 'ELS', name: 'Extreme Long',     prompt: 'extreme long shot, ELS, establishing, wide landscape' },
  { id: 'ots', label: 'OTS', name: 'Over-Shoulder',    prompt: 'over-the-shoulder shot, OTS' },
  { id: 'pov', label: 'POV', name: 'Point of View',    prompt: 'point of view shot, POV, first person perspective' },
  { id: 'aer', label: 'AER', name: 'Aerial',           prompt: 'aerial shot, bird\'s eye view, drone shot' },
];

const LENSES = [
  { id: '14',  label: '14mm',  prompt: 'ultra-wide 14mm lens, distorted perspective, vast' },
  { id: '24',  label: '24mm',  prompt: 'wide 24mm lens, cinematic wide angle' },
  { id: '35',  label: '35mm',  prompt: '35mm lens, natural perspective, reportage' },
  { id: '50',  label: '50mm',  prompt: '50mm lens, natural human eye perspective' },
  { id: '85',  label: '85mm',  prompt: '85mm portrait lens, beautiful bokeh, compressed' },
  { id: '135', label: '135mm', prompt: '135mm telephoto, compressed background, isolated subject' },
  { id: '200', label: '200mm', prompt: '200mm telephoto, extreme compression, candid' },
];

const MOVEMENTS = [
  { id: 'static',   label: 'Static',   prompt: 'static camera, locked off, no movement' },
  { id: 'handheld', label: 'Handheld', prompt: 'handheld camera, slight motion, documentary feel, shaky' },
  { id: 'dolly',    label: 'Dolly',    prompt: 'dolly shot, smooth horizontal camera movement' },
  { id: 'pan',      label: 'Pan',      prompt: 'panning shot, camera rotates horizontally' },
  { id: 'tilt',     label: 'Tilt',     prompt: 'tilt shot, camera rotates vertically' },
  { id: 'crane',    label: 'Crane',    prompt: 'crane shot, camera elevates dramatically' },
  { id: 'drone',    label: 'Drone',    prompt: 'drone shot, aerial, sweeping movement' },
  { id: 'rack',     label: 'Rack',     prompt: 'rack focus, depth of field shift, foreground to background' },
];

const COLOR_GRADES = [
  { id: 'none',    label: 'Natural',      prompt: '' },
  { id: 'teal',    label: 'Teal & Orange', prompt: 'teal and orange color grading, cinematic blockbuster look, Hollywood color grade' },
  { id: 'noir',    label: 'Film Noir',    prompt: 'film noir, desaturated, high contrast black and white, deep shadows' },
  { id: 'warm',    label: 'Warm Film',    prompt: 'warm film color grade, golden tones, kodak vision, analog film look' },
  { id: 'cold',    label: 'Cold Blue',    prompt: 'cold blue color grade, desaturated, clinical, winter mood' },
  { id: 'bleach',  label: 'Bleach',       prompt: 'bleach bypass, high contrast, desaturated, gritty, raw' },
  { id: 'cross',   label: 'Cross Process', prompt: 'cross-process color grade, shifted hues, experimental, vivid' },
  { id: 'vintage', label: 'Vintage',      prompt: 'vintage film look, grain, faded colors, 70s cinematography, vignette' },
];

type AppMode = 'studio' | 'storyboard' | 'relight' | 'moodboard';

interface MoodCard { id: string; url: string; tag: string; note: string; }

// ─── Main App ────────────────────────────────────────────────────────────────
const App: React.FC = () => {
  // Core state
  const [appMode, setAppMode] = useState<AppMode>('studio');
  const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth > 1024);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showHistoryPanel, setShowHistoryPanel] = useState(false);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [compareLeftId, setCompareLeftId] = useState<string>();
  const [compareRightId, setCompareRightId] = useState<string>();
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const { toasts, addToast, removeToast } = useToast();

  // Studio state
  const [sourceImages, setSourceImages] = useState<string[]>([]);
  const [activeSourceIndices, setActiveSourceIndices] = useState<number[]>([]);
  const [prompt, setPrompt] = useState('');
  const [mainContextFiles, setMainContextFiles] = useState<ContextFile[]>([]);
  const [model, setModel] = useState<ModelId>('gemini-2.5-flash-image');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('9:16');
  const [imageSize, setImageSize] = useState<ImageSize>('1K');
  const [isLoading, setIsLoading] = useState(false);
  const [videoMode, setVideoMode] = useState(false);
  const [batchMode, setBatchMode] = useState(false);
  const [generationHistory, setGenerationHistory] = useState<HistoryItem[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Cinematic controls
  const [shotType, setShotType] = useState<string>('ms');
  const [lens, setLens] = useState<string>('50');
  const [movement, setMovement] = useState<string>('static');
  const [colorGrade, setColorGrade] = useState<string>('none');
  const [selectedStyle, setSelectedStyle] = useState<string | null>(null);
  const [azimuth, setAzimuth] = useState(0);
  const [elevation, setElevation] = useState(0);
  const [zoom, setZoom] = useState(1.0);

  // Relight
  const [relightImage, setRelightImage] = useState<string | null>(null);
  const [relightConfig, setRelightConfig] = useState<RelightConfig>({ brightness: 50, color: '#ffffff', hardness: 'soft', azimuth: 0, elevation: 0 });

  // Elements (mixer)
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [activePersonaId, setActivePersonaId] = useState<string | null>(null);
  const [faceDescription, setFaceDescription] = useState('');
  const [elements, setElements] = useState<ElementsData>({
    persona: null,
    clothes: { image: null, description: '' },
    location: { image: null, description: '' },
    item: { image: null, description: '' },
    lightingRef: null,
  });

  // Storyboard
  const [storyboardProjects, setStoryboardProjects] = useState<StoryboardProject[]>([]);
  const [activeStoryboardId, setActiveStoryboardId] = useState<string | null>(null);
  const [scriptInput, setScriptInput] = useState('');
  const [projectNameInput, setProjectNameInput] = useState('Untitled Production');
  const [editingSceneId, setEditingSceneId] = useState<string | null>(null);
  const [videoRes, setVideoRes] = useState<VideoResolution>('720p');
  const [shotListView, setShotListView] = useState(false);

  // Mood Board
  const [moodCards, setMoodCards] = useState<MoodCard[]>([]);
  const [moodTags] = useState(['Tone', 'Color', 'Lighting', 'Location', 'Wardrobe', 'Prop', 'Mood', 'Reference']);
  const [activeMoodTag, setActiveMoodTag] = useState('Tone');
  const [draggedImg, setDraggedImg] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);

  const activeProject = storyboardProjects.find(p => p.id === activeStoryboardId);
  const mainFileInputRef = useRef<HTMLInputElement>(null);
  const relightUploadRef = useRef<HTMLInputElement>(null);
  const moodboardUploadRef = useRef<HTMLInputElement>(null);

  // ─── Session ────────────────────────────────────────────────────────────────
  useEffect(() => {
    loadSession().then(s => {
      if (s) {
        setSourceImages(s.sourceImages || []);
        setActiveSourceIndices(s.activeSourceIndices || []);
        setGenerationHistory(s.generationHistory || []);
        setPrompt(s.prompt || '');
        setPersonas(s.personas || []);
        setActivePersonaId(s.activePersonaId || null);
        setStoryboardProjects(s.storyboardProjects || []);
        setActiveStoryboardId(s.activeStoryboardId || null);
        if (s.elementsData) setElements(s.elementsData);
      }
    });
  }, []);

  useEffect(() => {
    const session: AppSession = {
      timestamp: Date.now(), sourceImages, activeSourceIndices,
      personas, activePersonaId, generationHistory,
      elementsData: elements, storyboardProjects, activeStoryboardId, prompt,
    };
    saveSession(session);
  }, [sourceImages, activeSourceIndices, generationHistory, prompt, personas, activePersonaId, elements, storyboardProjects, activeStoryboardId]);

  // ─── Handlers ───────────────────────────────────────────────────────────────
  const handleDragStart = (img: string) => setDraggedImg(img);
  const handleDrop = (target: keyof ElementsData | 'sources' | 'light' | 'relight' | 'mood') => {
    if (!draggedImg) return;
    if (target === 'sources') {
      setSourceImages(prev => { const n = [...prev, draggedImg!]; if (n.length === 1) setActiveSourceIndices([0]); return n; });
    } else if (target === 'light') {
      setElements(prev => ({ ...prev, lightingRef: draggedImg }));
    } else if (target === 'relight') {
      setRelightImage(draggedImg);
    } else if (target === 'mood') {
      const card: MoodCard = { id: Date.now().toString(), url: draggedImg!, tag: activeMoodTag, note: '' };
      setMoodCards(prev => [...prev, card]);
    } else {
      setElements(prev => ({ ...prev, [target]: { ...(prev[target] as any), image: draggedImg } }));
    }
    setDraggedImg(null); setDropTarget(null);
  };

  const handleDownload = useCallback((item: HistoryItem) => {
    const isVideo = !!item.video;
    const url = item.video || item.url;
    const ext = isVideo ? 'mp4' : 'png';
    const download = (u: string) => { const a = document.createElement('a'); a.href = u; a.download = `banana-${item.id.slice(-6)}.${ext}`; a.click(); };
    if (url.startsWith('data:') || url.startsWith('blob:')) { download(url); }
    else { fetch(url).then(r => r.blob()).then(b => { download(URL.createObjectURL(b)); }).catch(() => download(url)); }
    if (item.variants) item.variants.forEach((v, i) => setTimeout(() => { const a = document.createElement('a'); a.href = v; a.download = `banana-${item.id.slice(-6)}-v${i+1}.png`; a.click(); }, i * 200));
    addToast('Downloading...', 'success');
  }, [addToast]);

  const handleDeleteFromHistory = useCallback((id: string) => {
    setGenerationHistory(prev => prev.filter(h => h.id !== id));
    addToast('Removed', 'info');
  }, [addToast]);

  const handleToggleFavorite = useCallback((id: string) => {
    setFavorites(prev => { const n = new Set(prev); if (n.has(id)) { n.delete(id); addToast('Removed from favorites', 'info'); } else { n.add(id); addToast('★ Favorited', 'success'); } return n; });
  }, [addToast]);

  const handleOpenCompare = useCallback((id: string) => {
    setCompareLeftId(id);
    setCompareRightId(generationHistory.filter(h => h.id !== id && !h.video)[0]?.id);
    setShowCompareModal(true);
  }, [generationHistory]);

  const hasMixerAssets = () => !!(activePersonaId || elements.clothes.image || elements.location.image || elements.item.image);

  const buildCinematicSuffix = () => {
    const st = SHOT_TYPES.find(s => s.id === shotType)?.prompt || '';
    const ln = LENSES.find(l => l.id === lens)?.prompt || '';
    const mv = MOVEMENTS.find(m => m.id === movement)?.prompt || '';
    const cg = COLOR_GRADES.find(c => c.id === colorGrade)?.prompt || '';
    const st2 = selectedStyle ? STYLES.find(s => s.id === selectedStyle)?.promptSuffix || '' : '';
    const parts = [st, ln, mv, cg, st2].filter(Boolean);
    return parts.length ? `, ${parts.join(', ')}` : '';
  };

  const handleGenerate = async () => {
    if (appMode === 'relight') { handleGenerateRelight(); return; }
    if (!prompt.trim() && !hasMixerAssets()) { addToast('Add a prompt or visual references', 'warning'); return; }
    setIsLoading(true); setStatusMessage('Rendering frame...');
    try {
      const cinematicSuffix = buildCinematicSuffix();
      const angleDesc = ` Camera: ${azimuth}° azimuth, ${elevation}° elevation, ${zoom}x zoom.`;
      const faceDesc = faceDescription ? ` Face: ${faceDescription}.` : '';
      const fullPrompt = `${prompt}${faceDesc}${cinematicSuffix}${angleDesc}`;
      const primarySource = sourceImages[activeSourceIndices[0]] || null;
      const references = activeSourceIndices.slice(1).map(i => sourceImages[i]);
      const currentElements = { ...elements, persona: personas.find(p => p.id === activePersonaId) || null };
      let item: HistoryItem = { id: Date.now().toString(), url: '', timestamp: Date.now(), type: 'generation', prompt: fullPrompt || 'Visual synthesis', ratio: aspectRatio };

      if (videoMode) {
        const videoUrl = await generateVeoVideo(primarySource, fullPrompt, aspectRatio, '720p', mainContextFiles);
        item.video = videoUrl; item.url = videoUrl;
        addToast('Video generated 🎬', 'success');
      } else if (batchMode) {
        const variants = await generateImageBatch(primarySource, references, currentElements, fullPrompt, aspectRatio, model, mainContextFiles);
        item.variants = variants; item.url = variants[0];
        addToast('Batch of 4 ready ✨', 'success');
      } else {
        const url = await generateEditedImage(primarySource, references, currentElements, fullPrompt, aspectRatio, model, imageSize, mainContextFiles);
        item.url = url;
        addToast('Frame rendered ✨', 'success');
      }
      setGenerationHistory(prev => [item, ...prev]);
    } catch (e: any) { addToast(e.message || 'Generation failed', 'error'); }
    finally { setIsLoading(false); setStatusMessage(null); }
  };

  const handleGenerateRelight = async () => {
    if (!relightImage) return;
    setIsLoading(true); setStatusMessage('Baking photons...');
    try {
      const result = await generateRelightedImage(relightImage, relightConfig, model);
      const item: HistoryItem = { id: Date.now().toString(), url: result, timestamp: Date.now(), type: 'generation', prompt: `Relight: Az ${relightConfig.azimuth}°, El ${relightConfig.elevation}°`, ratio: '1:1' };
      setGenerationHistory(prev => [item, ...prev]);
      setRelightImage(result);
      addToast('Relight complete ✨', 'success');
    } catch (e: any) { addToast(e.message || 'Relight failed', 'error'); }
    finally { setIsLoading(false); setStatusMessage(null); }
  };

  const handleEnhancePrompt = async () => {
    if (!prompt.trim() || isLoading) return;
    setIsLoading(true); setStatusMessage('Enhancing...');
    try { const e = await enhancePrompt(prompt); setPrompt(e); addToast('Prompt enhanced ✨', 'success'); }
    catch { addToast('Enhancement failed', 'error'); }
    finally { setIsLoading(false); setStatusMessage(null); }
  };

  const handleUseAsReference = (url: string) => {
    if (appMode === 'relight') { setRelightImage(url); return; }
    setSourceImages(prev => { const n = [...prev, url]; setActiveSourceIndices([n.length - 1]); return n; });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, target: string) => {
    const files = Array.from(e.target.files || []) as File[];
    if (!files.length) return;
    if (target === 'main_context') {
      files.forEach(file => { const r = new FileReader(); r.onload = () => setMainContextFiles(prev => [...prev, { name: file.name, mimeType: file.type, data: r.result as string, size: file.size }]); r.readAsDataURL(file); });
      return;
    }
    if (target === 'face') {
      const personaId = Date.now().toString();
      const newPersona: Persona = { id: personaId, name: 'Subject', images: [] };
      let processed = 0;
      files.slice(0, 5).forEach(file => { const r = new FileReader(); r.onload = () => { newPersona.images.push(r.result as string); if (++processed === Math.min(files.length, 5)) { setPersonas(prev => [...prev, newPersona]); setActivePersonaId(personaId); } }; r.readAsDataURL(file); });
      return;
    }
    if (target === 'sources') {
      files.forEach(file => { const r = new FileReader(); r.onload = () => setSourceImages(prev => { const n = [...prev, r.result as string]; if (n.length === 1) setActiveSourceIndices([0]); return n; }); r.readAsDataURL(file); });
      return;
    }
    const r = new FileReader();
    r.onload = () => {
      const res = r.result as string;
      if (target === 'clothes') setElements(p => ({ ...p, clothes: { ...p.clothes, image: res } }));
      else if (target === 'location') setElements(p => ({ ...p, location: { ...p.location, image: res } }));
      else if (target === 'item') setElements(p => ({ ...p, item: { ...p.item, image: res } }));
      else if (target === 'light') setElements(p => ({ ...p, lightingRef: res }));
      else if (target === 'relight') setRelightImage(res);
      else if (target === 'mood') { const card: MoodCard = { id: Date.now().toString(), url: res, tag: activeMoodTag, note: '' }; setMoodCards(prev => [...prev, card]); }
    };
    r.readAsDataURL(files[0]);
  };

  // ─── Storyboard ─────────────────────────────────────────────────────────────
  const handleCreateStoryboard = async () => {
    if (!scriptInput.trim() || isLoading) return;
    setIsLoading(true); setStatusMessage('Synthesizing production...');
    try {
      const lore = { ...elements, persona: personas.find(p => p.id === activePersonaId) || null };
      const scenes = await parseScriptToStoryboard(scriptInput, mainContextFiles, sourceImages, lore);
      const proj: StoryboardProject = { id: `proj-${Date.now()}`, name: projectNameInput || 'Untitled', script: scriptInput, scenes, aspectRatio: '16:9', lastUpdated: Date.now(), contextFiles: mainContextFiles, referenceImages: sourceImages };
      setStoryboardProjects(prev => [...prev, proj]);
      setActiveStoryboardId(proj.id);
      addToast(`"${proj.name}" created 🎬`, 'success');
    } catch (e: any) { addToast('Storyboard failed: ' + e.message, 'error'); }
    finally { setIsLoading(false); setStatusMessage(null); }
  };

  const regenerateSingleScene = async (sceneId: string) => {
    if (!activeStoryboardId) return;
    const project = storyboardProjects.find(p => p.id === activeStoryboardId);
    const scene = project?.scenes.find(s => s.id === sceneId);
    if (!scene) return;
    setIsLoading(true); setStatusMessage(`Rendering scene ${scene.scene_number}...`);
    try {
      const elems = { ...elements, persona: personas.find(p => p.id === activePersonaId) || null };
      const url = await generateSceneFrame(scene, elems, project!.aspectRatio, model);
      setStoryboardProjects(prev => prev.map(p => p.id === activeStoryboardId ? { ...p, scenes: p.scenes.map(s => s.id === sceneId ? { ...s, generated_image: url, status: 'completed' as any } : s), lastUpdated: Date.now() } : p));
    } catch (e: any) { addToast('Regeneration failed', 'error'); }
    finally { setIsLoading(false); setStatusMessage(null); }
  };

  const generateSceneVideo = async (sceneId: string) => {
    if (!activeStoryboardId) return;
    const project = storyboardProjects.find(p => p.id === activeStoryboardId);
    const scene = project?.scenes.find(s => s.id === sceneId);
    if (!scene?.generated_image) return;
    setIsLoading(true); setStatusMessage(`Generating video for scene ${scene.scene_number}...`);
    try {
      const url = await generateVeoVideo(scene.generated_image, scene.description, '16:9', videoRes, mainContextFiles);
      setStoryboardProjects(prev => prev.map(p => p.id === activeStoryboardId ? { ...p, scenes: p.scenes.map(s => s.id === sceneId ? { ...s, generated_video: url, video_status: 'completed' as any } : s) } : p));
      addToast('Video generated 🎬', 'success');
    } catch (e: any) { addToast('Video failed: ' + e.message, 'error'); }
    finally { setIsLoading(false); setStatusMessage(null); }
  };

  const generateAllScenes = async () => {
    if (!activeStoryboardId) return;
    const project = storyboardProjects.find(p => p.id === activeStoryboardId);
    if (!project) return;
    setIsLoading(true);
    try {
      for (const scene of project.scenes) {
        if (scene.status === 'completed') continue;
        setStatusMessage(`Frame ${scene.scene_number}/${project.scenes.length}...`);
        const elems = { ...elements, persona: personas.find(p => p.id === activePersonaId) || null };
        const url = await generateSceneFrame(scene, elems, project.aspectRatio, model);
        setStoryboardProjects(prev => prev.map(p => p.id === activeStoryboardId ? { ...p, scenes: p.scenes.map(s => s.id === scene.id ? { ...s, generated_image: url, status: 'completed' as any } : s), lastUpdated: Date.now() } : p));
      }
      addToast('All scenes rendered ✨', 'success');
    } catch (e: any) { addToast('Render stopped: ' + e.message, 'error'); }
    finally { setIsLoading(false); setStatusMessage(null); }
  };

  // ─── Aspect ratio util ───────────────────────────────────────────────────────
  const getAspectRatioStyle = (ratio: string) => ({
    '1:1': 'aspect-square', '3:4': 'aspect-[3/4]', '4:3': 'aspect-[4/3]',
    '9:16': 'aspect-[9/16]', '16:9': 'aspect-video', '21:9': 'aspect-[21/9]',
  } as any)[ratio] || 'aspect-square';

  // ─── Sub-components ──────────────────────────────────────────────────────────
  const Pill = ({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) => (
    <button onClick={onClick} className={`px-3 py-1.5 rounded-full text-[10px] font-bold tracking-wide transition-all whitespace-nowrap border ${active ? 'bg-[#D4A843] text-black border-[#D4A843] shadow-[0_0_12px_rgba(212,168,67,0.3)]' : 'bg-transparent text-zinc-500 border-zinc-800 hover:border-zinc-600 hover:text-zinc-300'}`}>{label}</button>
  );

  const SectionLabel = ({ children }: { children: React.ReactNode }) => (
    <div className="flex items-center gap-3 mb-3">
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-zinc-800 to-transparent" />
      <span className="text-[9px] font-black uppercase tracking-[0.25em] text-zinc-600 shrink-0">{children}</span>
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-zinc-800 to-transparent" />
    </div>
  );

  const MixerSlot = ({ id, label, data, description, onDescChange }: { id: string; label: string; data: string | null; description: string; onDescChange: (v: string) => void }) => (
    <div onDragOver={e => { e.preventDefault(); setDropTarget(id); }} onDragLeave={() => setDropTarget(null)} onDrop={() => handleDrop(id as any)}
      className={`relative rounded-2xl border transition-all duration-200 overflow-hidden ${dropTarget === id ? 'border-[#D4A843] bg-[#D4A843]/5' : 'border-zinc-800/60 bg-zinc-900/20 hover:border-zinc-700/60'}`}>
      <div className="p-3 flex items-center gap-3">
        <div onClick={() => document.getElementById(`${id}-upload`)?.click()}
          className={`w-12 h-12 shrink-0 rounded-xl border-2 border-dashed cursor-pointer overflow-hidden flex items-center justify-center transition-all ${data ? 'border-[#D4A843]/60' : 'border-zinc-700 hover:border-zinc-500'}`}>
          {data ? <img src={data} className="w-full h-full object-cover" /> : <Icons.Plus className="w-4 h-4 text-zinc-600" />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[9px] font-black uppercase tracking-widest text-zinc-600 mb-1.5">{label}</div>
          <input type="text" value={description} onChange={e => onDescChange(e.target.value)} placeholder="Describe..." className="w-full bg-black/30 border border-zinc-800/50 rounded-lg px-2.5 py-1.5 text-[10px] text-zinc-300 outline-none focus:border-[#D4A843]/40 placeholder:text-zinc-700 transition-all" />
        </div>
        {data && <button onClick={() => { if (id === 'face') setActivePersonaId(null); else setElements(p => ({ ...p, [id]: { ...(p[id as keyof ElementsData] as any), image: null } })); }} className="p-1 text-zinc-700 hover:text-red-400 transition-colors shrink-0"><Icons.Close className="w-3 h-3" /></button>}
      </div>
      <input id={`${id}-upload`} type="file" className="hidden" onChange={e => handleFileUpload(e, id)} />
    </div>
  );

  // ─── Sidebar ─────────────────────────────────────────────────────────────────
  const SidebarContent = () => (
    <div className="h-full overflow-y-auto p-5 space-y-6 pb-32" style={{ scrollbarWidth: 'thin', scrollbarColor: '#27272a transparent' }}>

      {appMode === 'studio' && (
        <>
          {/* Master Assets */}
          <div>
            <SectionLabel>Master Assets</SectionLabel>
            <div onDragOver={e => { e.preventDefault(); setDropTarget('sources'); }} onDragLeave={() => setDropTarget(null)} onDrop={() => handleDrop('sources')}
              className={`min-h-[100px] rounded-2xl border-2 border-dashed transition-all cursor-pointer flex flex-col items-center justify-center p-3 ${dropTarget === 'sources' ? 'border-[#D4A843] bg-[#D4A843]/5' : sourceImages.length > 0 ? 'border-zinc-800/60 bg-zinc-900/20' : 'border-zinc-800 hover:border-zinc-700'}`}>
              {sourceImages.length > 0 ? (
                <div className="grid grid-cols-3 gap-1.5 w-full">
                  {sourceImages.map((img, idx) => (
                    <div key={idx} onClick={() => { const s = activeSourceIndices.includes(idx); setActiveSourceIndices(s ? activeSourceIndices.filter(i => i !== idx) : [...activeSourceIndices, idx]); }}
                      className={`relative aspect-square rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${activeSourceIndices.includes(idx) ? 'border-[#D4A843] shadow-[0_0_8px_rgba(212,168,67,0.4)]' : 'border-zinc-800/60 opacity-50 hover:opacity-75'}`}>
                      <img src={img} className="w-full h-full object-cover" />
                      <button onClick={e => { e.stopPropagation(); setSourceImages(p => p.filter((_, i) => i !== idx)); setActiveSourceIndices(p => p.filter(i => i !== idx).map(i => i > idx ? i - 1 : i)); }} className="absolute top-0.5 right-0.5 w-4 h-4 bg-red-500 rounded-full flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                        <Icons.Close className="w-2.5 h-2.5 text-white" />
                      </button>
                    </div>
                  ))}
                  <div onClick={() => document.getElementById('primary-src-up')?.click()} className="aspect-square rounded-xl border-2 border-dashed border-zinc-800 flex items-center justify-center cursor-pointer hover:border-zinc-600 transition-colors">
                    <Icons.Plus className="w-4 h-4 text-zinc-600" />
                  </div>
                </div>
              ) : (
                <div onClick={() => document.getElementById('primary-src-up')?.click()} className="flex flex-col items-center gap-2 opacity-30 hover:opacity-60 transition-opacity py-4">
                  <Icons.Image className="w-8 h-8" />
                  <span className="text-[9px] font-black uppercase tracking-widest">Drop or click</span>
                </div>
              )}
              <input id="primary-src-up" type="file" multiple className="hidden" onChange={e => handleFileUpload(e, 'sources')} />
            </div>
          </div>

          {/* Character & Mixer */}
          <div>
            <SectionLabel>Asset Mixer</SectionLabel>
            <div className="space-y-2">
              <MixerSlot id="face" label="Character" data={activePersonaId ? personas.find(p => p.id === activePersonaId)?.images[0] || null : null} description={faceDescription} onDescChange={setFaceDescription} />
              <MixerSlot id="clothes" label="Wardrobe" data={elements.clothes.image} description={elements.clothes.description} onDescChange={v => setElements(p => ({ ...p, clothes: { ...p.clothes, description: v } }))} />
              <MixerSlot id="location" label="Location" data={elements.location.image} description={elements.location.description} onDescChange={v => setElements(p => ({ ...p, location: { ...p.location, description: v } }))} />
              <MixerSlot id="item" label="Prop" data={elements.item.image} description={elements.item.description} onDescChange={v => setElements(p => ({ ...p, item: { ...p.item, description: v } }))} />
            </div>
          </div>

          {/* Shot Designer */}
          <div>
            <SectionLabel>Shot Designer</SectionLabel>
            <div className="space-y-4">
              {/* Shot Type */}
              <div>
                <div className="text-[9px] text-zinc-600 font-bold uppercase tracking-wider mb-2">Shot Size</div>
                <div className="flex flex-wrap gap-1.5">
                  {SHOT_TYPES.map(s => <Pill key={s.id} label={s.label} active={shotType === s.id} onClick={() => setShotType(s.id)} />)}
                </div>
                <div className="mt-1.5 text-[9px] text-zinc-600">{SHOT_TYPES.find(s => s.id === shotType)?.name}</div>
              </div>
              {/* Lens */}
              <div>
                <div className="text-[9px] text-zinc-600 font-bold uppercase tracking-wider mb-2">Lens</div>
                <div className="flex flex-wrap gap-1.5">
                  {LENSES.map(l => <Pill key={l.id} label={l.label} active={lens === l.id} onClick={() => setLens(l.id)} />)}
                </div>
              </div>
              {/* Movement */}
              <div>
                <div className="text-[9px] text-zinc-600 font-bold uppercase tracking-wider mb-2">Movement</div>
                <div className="flex flex-wrap gap-1.5">
                  {MOVEMENTS.map(m => <Pill key={m.id} label={m.label} active={movement === m.id} onClick={() => setMovement(m.id)} />)}
                </div>
              </div>
              {/* Color Grade */}
              <div>
                <div className="text-[9px] text-zinc-600 font-bold uppercase tracking-wider mb-2">Color Grade</div>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_GRADES.map(c => <Pill key={c.id} label={c.label} active={colorGrade === c.id} onClick={() => setColorGrade(c.id)} />)}
                </div>
              </div>
              {/* Style */}
              <div>
                <div className="text-[9px] text-zinc-600 font-bold uppercase tracking-wider mb-2">Visual Style</div>
                <div className="flex flex-wrap gap-1.5">
                  {STYLES.map(s => <Pill key={s.id} label={s.name} active={selectedStyle === s.id} onClick={() => setSelectedStyle(selectedStyle === s.id ? null : s.id)} />)}
                </div>
              </div>
            </div>
          </div>

          {/* Optics */}
          <div>
            <SectionLabel>Camera Optics</SectionLabel>
            <AngleController azimuth={azimuth} elevation={elevation} zoom={zoom} onChange={(a, e, z) => { setAzimuth(a); setElevation(e); setZoom(z); }} />
          </div>
        </>
      )}

      {appMode === 'relight' && (
        <div className="space-y-5">
          <SectionLabel>Light Direction</SectionLabel>
          <div className="h-40 rounded-2xl overflow-hidden border border-zinc-800/60 bg-black/20">
            <AngleController azimuth={relightConfig.azimuth} elevation={relightConfig.elevation} zoom={1.0} onChange={(a, e) => setRelightConfig(p => ({ ...p, azimuth: a, elevation: e }))} />
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {[{ id: 'top', label: 'Top', a: 0, e: 90 }, { id: 'front', label: 'Front', a: 0, e: 0 }, { id: 'back', label: 'Back', a: 180, e: 0 }, { id: 'left', label: 'Left', a: 90, e: 0 }, { id: 'right', label: 'Right', a: -90, e: 0 }, { id: 'low', label: 'Low', a: 0, e: -45 }].map(p => (
              <button key={p.id} onClick={() => setRelightConfig(prev => ({ ...prev, azimuth: p.a, elevation: p.e }))} className="py-2.5 rounded-xl border border-zinc-800/60 bg-zinc-900/20 text-[9px] font-black uppercase text-zinc-500 hover:text-[#D4A843] hover:border-[#D4A843]/40 transition-all">{p.label}</button>
            ))}
          </div>
          <SectionLabel>Light Parameters</SectionLabel>
          <div className="space-y-3">
            <div className="flex bg-zinc-900/40 p-1 rounded-xl border border-zinc-800/60">
              {(['soft', 'hard'] as const).map(h => (
                <button key={h} onClick={() => setRelightConfig(p => ({ ...p, hardness: h }))} className={`flex-1 py-2.5 rounded-lg text-[10px] font-black uppercase transition-all ${relightConfig.hardness === h ? 'bg-zinc-800 text-white' : 'text-zinc-600 hover:text-zinc-400'}`}>{h}</button>
              ))}
            </div>
            <div className="bg-zinc-900/20 border border-zinc-800/60 rounded-xl p-4 space-y-2">
              <div className="flex justify-between text-[9px] font-black uppercase"><span className="text-zinc-600">Brightness</span><span className="text-[#D4A843]">{relightConfig.brightness}%</span></div>
              <input type="range" min={10} max={100} value={relightConfig.brightness} onChange={e => setRelightConfig(p => ({ ...p, brightness: +e.target.value }))} className="w-full h-1 rounded-full appearance-none cursor-pointer accent-[#D4A843]" />
            </div>
            <div className="bg-zinc-900/20 border border-zinc-800/60 rounded-xl p-4 flex items-center justify-between">
              <span className="text-[9px] font-black uppercase text-zinc-600">Color</span>
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-mono text-zinc-400">{relightConfig.color}</span>
                <div className="relative w-7 h-7 rounded-full overflow-hidden border-2 border-zinc-700">
                  <input type="color" value={relightConfig.color} onChange={e => setRelightConfig(p => ({ ...p, color: e.target.value }))} className="absolute inset-0 w-[200%] h-[200%] cursor-pointer -translate-x-1/4 -translate-y-1/4 border-none" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {appMode === 'storyboard' && (
        <div className="space-y-4">
          <SectionLabel>Productions</SectionLabel>
          <button onClick={() => setActiveStoryboardId(null)} className="w-full py-3 rounded-xl border border-dashed border-zinc-800 text-[10px] font-black uppercase text-zinc-600 hover:text-[#D4A843] hover:border-[#D4A843]/40 transition-all flex items-center justify-center gap-2">
            <Icons.Plus className="w-3.5 h-3.5" /> New Production
          </button>
          <div className="space-y-2">
            {storyboardProjects.map(p => (
              <div key={p.id} onClick={() => setActiveStoryboardId(p.id)} className={`p-3 rounded-xl border cursor-pointer transition-all group ${activeStoryboardId === p.id ? 'border-[#D4A843]/60 bg-[#D4A843]/5' : 'border-zinc-800/60 bg-zinc-900/20 hover:border-zinc-700/60'}`}>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase truncate max-w-[130px] text-zinc-300">{p.name}</span>
                  <Icons.Film className={`w-3 h-3 ${activeStoryboardId === p.id ? 'text-[#D4A843]' : 'text-zinc-700'}`} />
                </div>
                <div className="text-[8px] text-zinc-600 mt-1">{p.scenes.length} scenes · {new Date(p.lastUpdated).toLocaleDateString()}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {appMode === 'moodboard' && (
        <div className="space-y-4">
          <SectionLabel>Tag Filter</SectionLabel>
          <div className="flex flex-wrap gap-1.5">
            {moodTags.map(tag => <Pill key={tag} label={tag} active={activeMoodTag === tag} onClick={() => setActiveMoodTag(tag)} />)}
          </div>
          <SectionLabel>Add Reference</SectionLabel>
          <button onClick={() => moodboardUploadRef.current?.click()} className="w-full py-3 rounded-xl border border-dashed border-zinc-800 text-[10px] font-black uppercase text-zinc-600 hover:text-[#D4A843] hover:border-[#D4A843]/40 transition-all flex items-center justify-center gap-2">
            <Icons.Upload className="w-3.5 h-3.5" /> Upload Image
          </button>
          <input ref={moodboardUploadRef} type="file" multiple className="hidden" onChange={e => handleFileUpload(e, 'mood')} />
          <div className="text-[9px] text-zinc-600 text-center">or drag any generated image here</div>
        </div>
      )}
    </div>
  );

  // ─── NAV MODES ───────────────────────────────────────────────────────────────
  const NAV_MODES = [
    { id: 'studio',     icon: <Icons.Sparkles className="w-3.5 h-3.5" />,    label: 'Studio' },
    { id: 'relight',    icon: <Icons.Light className="w-3.5 h-3.5" />,       label: 'Relight' },
    { id: 'storyboard', icon: <Icons.Clapperboard className="w-3.5 h-3.5" />, label: 'Production' },
    { id: 'moodboard',  icon: <Icons.Grid className="w-3.5 h-3.5" />,        label: 'Mood Board' },
  ];

  // ─── RENDER ──────────────────────────────────────────────────────────────────
  return (
    <div className="h-screen w-screen flex flex-col bg-[#030305] text-zinc-100 overflow-hidden" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>

      {/* ── HEADER ── */}
      <header className="h-14 border-b border-zinc-900/80 bg-[#030305]/95 backdrop-blur-2xl flex items-center justify-between px-5 z-[60] shrink-0">
        <div className="flex items-center gap-5">
          {/* Logo */}
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#D4A843] flex items-center justify-center shadow-[0_0_12px_rgba(212,168,67,0.4)]">
              <Icons.Film className="text-black w-3.5 h-3.5" />
            </div>
            <div className="hidden md:block">
              <div className="text-[11px] font-black tracking-[0.3em] uppercase leading-none">Banana Pro</div>
              <div className="text-[8px] text-zinc-600 tracking-[0.15em] uppercase">Studio</div>
            </div>
          </div>

          {/* Nav */}
          <nav className="flex items-center bg-zinc-900/60 border border-zinc-800/60 rounded-xl p-1 gap-0.5">
            {NAV_MODES.map(mode => (
              <button key={mode.id} onClick={() => setAppMode(mode.id as AppMode)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wide transition-all ${appMode === mode.id ? 'bg-zinc-800/80 text-[#D4A843]' : 'text-zinc-500 hover:text-zinc-300'}`}>
                {mode.icon}
                <span className="hidden sm:inline">{mode.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {/* Model selector */}
          <div className="hidden sm:flex items-center bg-zinc-900/60 border border-zinc-800/60 rounded-xl p-1 gap-0.5">
            {MODELS.map(m => (
              <button key={m.id} onClick={() => setModel(m.id)}
                className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all ${model === m.id ? 'bg-zinc-800 text-[#D4A843]' : 'text-zinc-600 hover:text-zinc-300'}`}>
                {m.isPro ? '✦ ' : ''}{m.name.split(' ')[1]}
              </button>
            ))}
          </div>

          {/* History */}
          <button onClick={() => setShowHistoryPanel(true)} className="relative p-2 text-zinc-500 hover:text-[#D4A843] transition-colors rounded-lg hover:bg-zinc-900/60">
            <Icons.History className="w-4.5 h-4.5 w-[18px] h-[18px]" />
            {generationHistory.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-[#D4A843] rounded-full text-[7px] font-black text-black flex items-center justify-center">
                {generationHistory.length > 9 ? '9+' : generationHistory.length}
              </span>
            )}
          </button>

          {/* Compare */}
          {generationHistory.filter(h => !h.video).length >= 2 && (
            <button onClick={() => { setCompareLeftId(generationHistory[0]?.id); setCompareRightId(generationHistory[1]?.id); setShowCompareModal(true); }} className="p-2 text-zinc-500 hover:text-[#D4A843] transition-colors rounded-lg hover:bg-zinc-900/60">
              <Icons.Compare className="w-[18px] h-[18px]" />
            </button>
          )}

          {/* Sidebar toggle */}
          <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 text-zinc-500 hover:text-[#D4A843] transition-colors rounded-lg hover:bg-zinc-900/60">
            <Icons.Sliders className="w-[18px] h-[18px]" />
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* ── SIDEBAR ── */}
        <aside className={`${isSidebarOpen ? 'w-72' : 'w-0'} hidden lg:block shrink-0 transition-all duration-300 border-r border-zinc-900/60 bg-[#040408] overflow-hidden`}>
          <div className="w-72 h-full"><SidebarContent /></div>
        </aside>

        {/* ── MAIN ── */}
        <main className="flex-1 flex flex-col min-w-0 bg-[#020204] relative">
          <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: 'thin', scrollbarColor: '#18181b transparent' }}>

            {/* ── STUDIO ── */}
            {appMode === 'studio' && (
              <div className="max-w-xl mx-auto px-6 py-8 pb-44 space-y-6">
                {generationHistory.length === 0 && (
                  <div className="h-[55vh] flex flex-col items-center justify-center opacity-10 space-y-3">
                    <Icons.Film className="w-14 h-14 text-[#D4A843]" />
                    <p className="text-[9px] font-black tracking-[0.8em] uppercase">Studio Ready</p>
                  </div>
                )}
                {generationHistory.map(item => (
                  <div key={item.id} className="group rounded-3xl overflow-hidden border border-zinc-800/50 bg-zinc-900/10 shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-500 hover:border-zinc-700/60 transition-all">
                    <div className={`relative w-full ${getAspectRatioStyle(item.ratio || '9:16')} bg-black overflow-hidden`}>
                      {item.video ? (
                        <video src={item.video} controls className="w-full h-full object-cover" />
                      ) : item.variants ? (
                        <div className="w-full h-full grid grid-cols-2 gap-0.5 bg-black">
                          {item.variants.map((v, i) => <img key={i} src={v} draggable onDragStart={() => handleDragStart(v)} className="w-full h-full object-cover" />)}
                        </div>
                      ) : (
                        <img src={item.url} draggable onDragStart={() => handleDragStart(item.url)} className="w-full h-full object-cover" />
                      )}
                      {/* Overlay */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-all duration-200">
                        <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
                          <div className="flex gap-2">
                            {[
                              { icon: <Icons.RefreshCcw className="w-4 h-4" />, action: () => handleUseAsReference(item.url), title: 'Use as reference' },
                              { icon: <Icons.Light className="w-4 h-4" />, action: () => { setAppMode('relight'); handleUseAsReference(item.url); }, title: 'Relight' },
                              ...(!item.video ? [{ icon: <Icons.Compare className="w-4 h-4" />, action: () => handleOpenCompare(item.id), title: 'Compare' }] : []),
                            ].map((btn, i) => (
                              <button key={i} onClick={btn.action} title={btn.title} className="p-2.5 bg-black/60 backdrop-blur-xl border border-white/10 rounded-xl hover:bg-[#D4A843] hover:text-black hover:border-transparent transition-all active:scale-90">
                                {btn.icon}
                              </button>
                            ))}
                          </div>
                          <button onClick={() => handleDownload(item)} title="Download" className="p-2.5 bg-black/60 backdrop-blur-xl border border-white/10 rounded-xl hover:bg-[#D4A843] hover:text-black hover:border-transparent transition-all active:scale-90">
                            <Icons.Download className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      {favorites.has(item.id) && <div className="absolute top-3 right-3 w-7 h-7 bg-[#D4A843] rounded-full flex items-center justify-center shadow-lg"><Icons.Star className="w-3.5 h-3.5 text-black" /></div>}
                      {item.ratio && <div className="absolute top-3 left-3 px-2 py-1 bg-black/70 rounded-lg text-[8px] font-black uppercase text-zinc-400 tracking-wider">{item.ratio}</div>}
                    </div>
                    <div className="px-5 py-3.5 flex items-center justify-between gap-3 border-t border-zinc-800/30">
                      <p className="text-[10px] text-zinc-600 italic line-clamp-1 flex-1">"{item.prompt?.slice(0, 80)}"</p>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button onClick={() => handleToggleFavorite(item.id)} className={`p-1.5 rounded-lg transition-all ${favorites.has(item.id) ? 'text-[#D4A843]' : 'text-zinc-700 hover:text-[#D4A843]'}`}><Icons.Star className="w-3.5 h-3.5" /></button>
                        <button onClick={() => handleDownload(item)} className="p-1.5 rounded-lg text-zinc-700 hover:text-[#D4A843] transition-all"><Icons.Download className="w-3.5 h-3.5" /></button>
                        <button onClick={() => handleDeleteFromHistory(item.id)} className="p-1.5 rounded-lg text-zinc-700 hover:text-red-400 transition-all"><Icons.Trash className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* ── RELIGHT ── */}
            {appMode === 'relight' && (
              <div onDragOver={e => { e.preventDefault(); setDropTarget('relight'); }} onDragLeave={() => setDropTarget(null)} onDrop={() => handleDrop('relight')}
                className="h-full flex items-center justify-center p-8">
                <div className="w-full max-w-lg">
                  {relightImage ? (
                    <div className="space-y-6 animate-in zoom-in-95 duration-400">
                      <div className="relative group aspect-square rounded-3xl overflow-hidden border border-zinc-800/60 shadow-2xl bg-black">
                        <img src={relightImage} className="w-full h-full object-cover" />
                        <button onClick={() => setRelightImage(null)} className="absolute top-4 right-4 p-3 bg-black/70 backdrop-blur rounded-xl opacity-0 group-hover:opacity-100 transition-all hover:bg-red-500/80">
                          <Icons.Close className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="text-center space-y-2">
                        <h2 className="text-2xl font-black uppercase tracking-tighter text-white">Relight</h2>
                        <p className="text-zinc-600 text-[12px]">Adjust light direction in the sidebar, then generate</p>
                      </div>
                      <button onClick={handleGenerateRelight} disabled={isLoading} className="w-full py-4 rounded-2xl bg-[#D4A843] text-black font-black uppercase tracking-widest text-[11px] hover:bg-[#e8c45a] transition-all active:scale-95 shadow-[0_0_30px_rgba(212,168,67,0.2)] disabled:opacity-40">
                        {isLoading ? 'Rendering...' : 'Apply Relight'}
                      </button>
                    </div>
                  ) : (
                    <div className="border-2 border-dashed border-zinc-800 rounded-3xl p-16 flex flex-col items-center gap-6 hover:border-zinc-700 transition-all">
                      <div className="w-20 h-20 rounded-2xl border-2 border-dashed border-zinc-700 flex items-center justify-center opacity-30">
                        <Icons.Light className="w-8 h-8" />
                      </div>
                      <div className="text-center space-y-2 opacity-40">
                        <h2 className="text-2xl font-black uppercase tracking-tighter">Relight Engine</h2>
                        <p className="text-[12px]">Drop an image here or drag from history</p>
                      </div>
                      <button onClick={() => relightUploadRef.current?.click()} className="px-8 py-3 bg-zinc-800 border border-zinc-700 rounded-xl text-[11px] font-black uppercase text-zinc-300 hover:bg-zinc-700 hover:text-white transition-all flex items-center gap-2">
                        <Icons.Upload className="w-4 h-4" /> Upload Image
                      </button>
                      <input ref={relightUploadRef} type="file" className="hidden" onChange={e => handleFileUpload(e, 'relight')} />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── STORYBOARD ── */}
            {appMode === 'storyboard' && (
              <div className="max-w-5xl mx-auto px-6 py-8 pb-16 space-y-8">
                {!activeStoryboardId ? (
                  <div className="max-w-xl mx-auto py-16 space-y-8 animate-in fade-in duration-400">
                    <div className="space-y-3">
                      <input value={projectNameInput} onChange={e => setProjectNameInput(e.target.value)} placeholder="Production Title"
                        className="w-full bg-transparent border-b border-zinc-800 text-3xl font-black uppercase text-center outline-none focus:border-[#D4A843] tracking-tighter py-2 placeholder:opacity-20 transition-colors" />
                      <div className="flex items-center justify-center gap-4 opacity-30 text-[9px] font-black uppercase tracking-widest">
                        <span>{personas.find(p => p.id === activePersonaId)?.name || 'Default Cast'}</span>
                        <span>·</span>
                        <span>{elements.location.description || 'No Location Set'}</span>
                      </div>
                    </div>
                    <div className="relative">
                      <textarea value={scriptInput} onChange={e => setScriptInput(e.target.value)} placeholder="Write your screenplay, story treatment, or scene description here... The AI will break it down into a professional storyboard with shot lists."
                        className="w-full h-52 bg-zinc-900/30 border border-zinc-800/60 rounded-2xl p-6 text-[13px] outline-none resize-none placeholder:text-zinc-800 focus:border-[#D4A843]/40 transition-all" />
                      <button onClick={async () => { if (!scriptInput.trim()) return; setIsLoading(true); setStatusMessage('Expanding script...'); const e = await enhanceStoryboardScript(scriptInput); setScriptInput(e); setIsLoading(false); setStatusMessage(null); }}
                        className="absolute right-4 bottom-4 p-2.5 bg-zinc-800/80 border border-zinc-700/60 rounded-xl text-[#D4A843] hover:scale-105 transition-all">
                        <Icons.Sparkles className="w-4 h-4" />
                      </button>
                    </div>
                    <button onClick={handleCreateStoryboard} disabled={!scriptInput.trim() || isLoading}
                      className="w-full py-5 bg-[#D4A843] text-black rounded-2xl font-black uppercase tracking-[0.3em] text-[12px] hover:bg-[#e8c45a] transition-all active:scale-95 shadow-[0_0_40px_rgba(212,168,67,0.15)] disabled:opacity-30 disabled:cursor-not-allowed">
                      Synthesize Production
                    </button>
                  </div>
                ) : (
                  <div className="space-y-8 animate-in fade-in duration-400">
                    {/* Header */}
                    <div className="flex items-center justify-between border-b border-zinc-900/60 pb-6">
                      <div className="flex items-center gap-4">
                        <button onClick={() => setActiveStoryboardId(null)} className="p-2 text-zinc-500 hover:text-[#D4A843] transition-colors rounded-xl hover:bg-zinc-900/60">
                          <Icons.ArrowLeft className="w-5 h-5" />
                        </button>
                        <div>
                          <h2 className="text-xl font-black uppercase tracking-tight">{activeProject?.name}</h2>
                          <p className="text-[9px] text-zinc-600 font-bold uppercase tracking-widest mt-0.5">{activeProject?.scenes.length} Scenes</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex bg-zinc-900/60 p-1 rounded-xl border border-zinc-800/60">
                          <button onClick={() => setShotListView(false)} className={`p-1.5 rounded-lg transition-all ${!shotListView ? 'bg-zinc-800 text-[#D4A843]' : 'text-zinc-600'}`}><Icons.Grid className="w-4 h-4" /></button>
                          <button onClick={() => setShotListView(true)} className={`p-1.5 rounded-lg transition-all ${shotListView ? 'bg-zinc-800 text-[#D4A843]' : 'text-zinc-600'}`}><Icons.LayoutTemplate className="w-4 h-4" /></button>
                        </div>
                        <div className="flex bg-zinc-900/60 p-1 rounded-xl border border-zinc-800/60">
                          <button onClick={() => setVideoRes('720p')} className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all ${videoRes === '720p' ? 'bg-zinc-800 text-[#D4A843]' : 'text-zinc-600'}`}>720p</button>
                          <button onClick={() => setVideoRes('1080p')} className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all ${videoRes === '1080p' ? 'bg-zinc-800 text-[#D4A843]' : 'text-zinc-600'}`}>1080p</button>
                        </div>
                        <button onClick={generateAllScenes} className="flex items-center gap-2 px-5 py-2.5 bg-[#D4A843] text-black rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-[#e8c45a] transition-all active:scale-95 shadow-[0_0_20px_rgba(212,168,67,0.2)]">
                          <Icons.Zap className="w-4 h-4" /> Full Render
                        </button>
                      </div>
                    </div>

                    {/* Shot List View */}
                    {shotListView ? (
                      <div className="border border-zinc-800/60 rounded-2xl overflow-hidden">
                        <div className="grid grid-cols-[40px_1fr_2fr_1fr_80px] gap-0 text-[8px] font-black uppercase tracking-widest text-zinc-600 bg-zinc-900/40 border-b border-zinc-800/60">
                          {['#', 'Shot', 'Description', 'Camera', 'Actions'].map(h => <div key={h} className="px-4 py-3">{h}</div>)}
                        </div>
                        {activeProject?.scenes.map(scene => (
                          <div key={scene.id} className="grid grid-cols-[40px_1fr_2fr_1fr_80px] gap-0 border-b border-zinc-800/30 hover:bg-zinc-900/20 transition-colors group">
                            <div className="px-4 py-4 text-[10px] font-black text-zinc-600">{scene.scene_number}</div>
                            <div className="px-4 py-4">
                              {scene.generated_image ? <img src={scene.generated_image} className="w-16 h-10 object-cover rounded-lg border border-zinc-800/60" /> : <div className="w-16 h-10 rounded-lg border border-zinc-800/60 bg-zinc-900/40 flex items-center justify-center"><Icons.Film className="w-3 h-3 text-zinc-700" /></div>}
                            </div>
                            <div className="px-4 py-4 text-[10px] text-zinc-400 leading-relaxed line-clamp-2">{scene.description}</div>
                            <div className="px-4 py-4 text-[9px] text-zinc-600 font-bold uppercase">{scene.camera_angle}</div>
                            <div className="px-4 py-4 flex items-center gap-1">
                              <button onClick={() => regenerateSingleScene(scene.id)} className="p-1.5 rounded-lg text-zinc-700 hover:text-[#D4A843] transition-colors"><Icons.RefreshCcw className="w-3 h-3" /></button>
                              <button onClick={() => generateSceneVideo(scene.id)} className="p-1.5 rounded-lg text-zinc-700 hover:text-red-400 transition-colors"><Icons.Film className="w-3 h-3" /></button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      /* Grid View */
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {activeProject?.scenes.map(scene => (
                          <div key={scene.id} className="rounded-2xl border border-zinc-800/50 bg-zinc-900/10 overflow-hidden group hover:border-zinc-700/60 transition-all">
                            <div className="aspect-video bg-black relative overflow-hidden">
                              {scene.generated_video ? <video src={scene.generated_video} controls className="w-full h-full object-cover" /> : scene.generated_image ? <img src={scene.generated_image} className="w-full h-full object-cover" /> : (
                                <div className="w-full h-full flex items-center justify-center opacity-10"><Icons.Film className="w-8 h-8" /></div>
                              )}
                              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center gap-2">
                                <button onClick={() => regenerateSingleScene(scene.id)} className="p-3 bg-white/10 backdrop-blur rounded-xl border border-white/10 hover:bg-[#D4A843] hover:text-black transition-all active:scale-90"><Icons.RefreshCcw className="w-4 h-4" /></button>
                                <button onClick={() => generateSceneVideo(scene.id)} className="p-3 bg-white/10 backdrop-blur rounded-xl border border-white/10 hover:bg-red-500 hover:text-white transition-all active:scale-90"><Icons.Film className="w-4 h-4" /></button>
                                {scene.generated_image && <button onClick={() => { const a = document.createElement('a'); a.href = scene.generated_image!; a.download = `scene-${scene.scene_number}.png`; a.click(); addToast('Downloaded', 'success'); }} className="p-3 bg-white/10 backdrop-blur rounded-xl border border-white/10 hover:bg-[#D4A843] hover:text-black transition-all active:scale-90"><Icons.Download className="w-4 h-4" /></button>}
                              </div>
                              <div className="absolute top-3 left-3 px-2.5 py-1 bg-black/80 rounded-lg text-[9px] font-black uppercase text-zinc-400 tracking-widest">S{scene.scene_number}</div>
                              {scene.status === 'completed' && <div className="absolute top-3 right-3 w-5 h-5 bg-[#D4A843] rounded-full flex items-center justify-center"><Icons.CheckCheck className="w-2.5 h-2.5 text-black" /></div>}
                            </div>
                            <div className="p-4 space-y-2">
                              {editingSceneId === scene.id ? (
                                <textarea value={scene.description} autoFocus onBlur={() => setEditingSceneId(null)}
                                  onChange={e => setStoryboardProjects(prev => prev.map(p => p.id === activeStoryboardId ? { ...p, scenes: p.scenes.map(s => s.id === scene.id ? { ...s, description: e.target.value } : s) } : p))}
                                  className="w-full bg-zinc-900/50 border border-zinc-800/60 rounded-xl p-3 text-[11px] text-zinc-300 outline-none focus:border-[#D4A843]/40 resize-none min-h-[72px]" />
                              ) : (
                                <p onClick={() => setEditingSceneId(scene.id)} className="text-[11px] text-zinc-500 leading-relaxed italic cursor-text hover:text-zinc-300 transition-colors line-clamp-3">"{scene.description}"</p>
                              )}
                              <div className="flex items-center justify-between">
                                <span className="text-[8px] font-black uppercase text-zinc-700 tracking-wider">{scene.camera_angle}</span>
                                <button onClick={() => setEditingSceneId(scene.id)} className="p-1 text-zinc-700 hover:text-[#D4A843] transition-colors"><Icons.Pencil className="w-3 h-3" /></button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ── MOOD BOARD ── */}
            {appMode === 'moodboard' && (
              <div onDragOver={e => { e.preventDefault(); setDropTarget('mood'); }} onDragLeave={() => setDropTarget(null)} onDrop={() => handleDrop('mood')}
                className={`min-h-full p-6 transition-all ${dropTarget === 'mood' ? 'bg-[#D4A843]/5' : ''}`}>
                {moodCards.length === 0 ? (
                  <div className="h-[60vh] flex flex-col items-center justify-center opacity-20 space-y-4">
                    <Icons.Image className="w-14 h-14" />
                    <p className="text-[9px] font-black tracking-[0.8em] uppercase">Drop images here</p>
                    <p className="text-[10px] text-zinc-600">Drag from history or upload references</p>
                  </div>
                ) : (
                  <div>
                    {/* Tag groups */}
                    {moodTags.filter(tag => moodCards.some(c => c.tag === tag)).map(tag => (
                      <div key={tag} className="mb-8">
                        <div className="flex items-center gap-3 mb-4">
                          <span className="text-[9px] font-black uppercase tracking-[0.3em] text-[#D4A843]">{tag}</span>
                          <div className="h-px flex-1 bg-zinc-800/60" />
                          <span className="text-[8px] text-zinc-700">{moodCards.filter(c => c.tag === tag).length}</span>
                        </div>
                        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
                          {moodCards.filter(c => c.tag === tag).map(card => (
                            <div key={card.id} className="group relative aspect-square rounded-xl overflow-hidden border border-zinc-800/50 hover:border-zinc-600/60 transition-all">
                              <img src={card.url} className="w-full h-full object-cover" />
                              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-all flex flex-col items-center justify-center gap-2 p-2">
                                <button onClick={() => { const a = document.createElement('a'); a.href = card.url; a.download = `mood-ref-${card.id}.png`; a.click(); }} className="p-2 bg-white/20 rounded-lg hover:bg-[#D4A843] hover:text-black transition-all"><Icons.Download className="w-3.5 h-3.5" /></button>
                                <button onClick={() => handleUseAsReference(card.url)} className="p-2 bg-white/20 rounded-lg hover:bg-[#D4A843] hover:text-black transition-all"><Icons.RefreshCcw className="w-3.5 h-3.5" /></button>
                                <button onClick={() => setMoodCards(prev => prev.filter(c => c.id !== card.id))} className="p-2 bg-white/20 rounded-lg hover:bg-red-500 transition-all"><Icons.Trash className="w-3.5 h-3.5" /></button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── BOTTOM CONTROLS (Studio + Relight) ── */}
          {(appMode === 'studio' || appMode === 'relight') && (
            <div className="absolute bottom-0 left-0 right-0 px-6 pb-6 pt-12 bg-gradient-to-t from-[#020204] via-[#020204]/95 to-transparent pointer-events-none">
              <div className="pointer-events-auto max-w-2xl mx-auto">
                {/* Context files indicator */}
                {mainContextFiles.length > 0 && (
                  <div className="flex items-center gap-2 mb-3 flex-wrap">
                    {mainContextFiles.map((f, i) => (
                      <div key={i} className="flex items-center gap-1.5 px-2.5 py-1 bg-zinc-900/80 border border-zinc-800/60 rounded-lg">
                        <Icons.File className="w-3 h-3 text-zinc-500" />
                        <span className="text-[9px] text-zinc-500 max-w-[80px] truncate">{f.name}</span>
                        <button onClick={() => setMainContextFiles(p => p.filter((_, j) => j !== i))} className="text-zinc-700 hover:text-red-400 transition-colors"><Icons.Close className="w-2.5 h-2.5" /></button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Main input bar */}
                <div className="bg-zinc-900/90 backdrop-blur-2xl border border-zinc-800/60 rounded-2xl p-2 shadow-2xl">
                  <div className="flex items-end gap-2">
                    <div className="relative flex-1">
                      <textarea value={prompt} onChange={e => setPrompt(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleGenerate(); }}
                        placeholder="Describe your vision..." rows={2}
                        className="w-full bg-transparent px-4 py-3 text-[13px] outline-none resize-none placeholder:text-zinc-700 text-zinc-100 leading-relaxed" />
                      <div className="absolute right-2 bottom-2 flex gap-1">
                        <button onClick={() => mainFileInputRef.current?.click()} className="p-1.5 text-zinc-600 hover:text-[#D4A843] transition-colors rounded-lg" title="Attach file">
                          <Icons.Paperclip className="w-4 h-4" />
                        </button>
                        <button onClick={handleEnhancePrompt} className="p-1.5 text-zinc-600 hover:text-[#D4A843] transition-colors rounded-lg" title="Enhance prompt">
                          <Icons.Sparkles className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <button onClick={handleGenerate} disabled={isLoading || (appMode === 'studio' && !prompt.trim() && !hasMixerAssets()) || (appMode === 'relight' && !relightImage)}
                      className={`shrink-0 h-14 w-14 rounded-xl font-black flex items-center justify-center transition-all ${isLoading ? 'bg-zinc-800 text-zinc-600 cursor-not-allowed' : 'bg-[#D4A843] text-black hover:bg-[#e8c45a] shadow-[0_0_20px_rgba(212,168,67,0.25)] active:scale-95'} disabled:opacity-30`}>
                      {isLoading ? <Icons.Loader className="animate-spin w-5 h-5" /> : appMode === 'relight' ? <Icons.Light className="w-5 h-5" /> : <Icons.Zap className="w-5 h-5" />}
                    </button>
                    <input ref={mainFileInputRef} type="file" multiple className="hidden" onChange={e => handleFileUpload(e, 'main_context')} />
                  </div>

                  {/* Bottom controls */}
                  <div className="flex items-center justify-between px-2 pb-1 pt-1 border-t border-zinc-800/40">
                    <div className="flex items-center gap-4">
                      {/* Mode buttons */}
                      <div className="flex items-center bg-black/40 rounded-lg p-0.5 border border-zinc-800/40">
                        <button onClick={() => { setVideoMode(false); setBatchMode(false); }} title="Image" className={`p-1.5 rounded-md transition-all ${!videoMode && !batchMode ? 'bg-zinc-800 text-[#D4A843]' : 'text-zinc-600 hover:text-zinc-400'}`}><Icons.Image className="w-3.5 h-3.5" /></button>
                        <button onClick={() => { setBatchMode(!batchMode); setVideoMode(false); }} title="Batch ×4" className={`p-1.5 rounded-md transition-all ${batchMode ? 'bg-zinc-800 text-[#D4A843]' : 'text-zinc-600 hover:text-zinc-400'}`}><Icons.Grid className="w-3.5 h-3.5" /></button>
                        <button onClick={() => { setVideoMode(!videoMode); setBatchMode(false); }} title="Video" className={`p-1.5 rounded-md transition-all ${videoMode ? 'bg-zinc-800 text-red-400' : 'text-zinc-600 hover:text-zinc-400'}`}><Icons.Film className="w-3.5 h-3.5" /></button>
                      </div>

                      {/* Aspect ratio */}
                      <select value={aspectRatio} onChange={e => setAspectRatio(e.target.value as any)}
                        className="bg-transparent text-[10px] font-bold text-zinc-500 outline-none cursor-pointer hover:text-zinc-300 transition-colors">
                        {ASPECT_RATIOS.map(r => <option key={r} value={r} className="bg-zinc-950">{r}</option>)}
                      </select>

                      {/* Active indicators */}
                      {shotType !== 'ms' && <span className="text-[9px] font-bold text-[#D4A843]/70">{SHOT_TYPES.find(s => s.id === shotType)?.label}</span>}
                      {colorGrade !== 'none' && <span className="text-[9px] font-bold text-[#D4A843]/70">{COLOR_GRADES.find(c => c.id === colorGrade)?.label}</span>}
                    </div>
                    <div className="text-[9px] text-zinc-700 font-bold">⌘↵ generate</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ── LOADING OVERLAY ── */}
      {isLoading && (
        <div className="fixed inset-0 z-[200] bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center space-y-6 animate-in fade-in duration-300">
          <div className="w-20 h-20"><ParticleLoader /></div>
          <div className="text-center space-y-2">
            <p className="text-[11px] font-black uppercase tracking-[1em] text-[#D4A843] animate-pulse pl-[1em]">{statusMessage || 'Processing'}</p>
            <p className="text-[9px] text-zinc-700 tracking-wider">Banana Pro Studio</p>
          </div>
        </div>
      )}

      {/* ── MODALS ── */}
      <ToastContainer toasts={toasts} onRemove={removeToast} />
      <HistoryPanel isOpen={showHistoryPanel} onClose={() => setShowHistoryPanel(false)} history={generationHistory} onUseAsReference={handleUseAsReference} onDelete={handleDeleteFromHistory} onCompare={handleOpenCompare} onDownload={handleDownload} onToggleFavorite={handleToggleFavorite} favorites={favorites} />
      <CompareModal isOpen={showCompareModal} onClose={() => setShowCompareModal(false)} history={generationHistory} initialLeft={compareLeftId} initialRight={compareRightId} />
    </div>
  );
};

export default App;
