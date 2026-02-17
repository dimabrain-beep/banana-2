
export interface StylePreset {
  id: string;
  name: string;
  promptSuffix: string;
  color: string;
}

export interface LightingPreset {
  id: string;
  name: string;
  promptSuffix: string;
}

export interface CameraPreset {
  id: string;
  name: string;
  promptSuffix: string;
}

export interface AnglePreset {
  id: string;
  name: string;
  promptSuffix: string;
}

export type AspectRatio = '1:1' | '3:4' | '4:3' | '9:16' | '16:9' | '21:9' | 'A4' | 'Custom';

export type ModelId = 'gemini-2.5-flash-image' | 'gemini-3-pro-image-preview';

export type ImageSize = '1K' | '2K' | '4K';

export type VideoResolution = '720p' | '1080p';

export interface HistoryItem {
  id: string;
  url: string;
  timestamp: number;
  type: 'upload' | 'generation';
  prompt?: string;
  variants?: string[];
  video?: string;
  model?: string;
  ratio?: string;
}

export interface Persona {
  id: string;
  name: string;
  images: string[]; // Up to 5 images for character consistency
}

export interface ElementSlot {
  image: string | null;
  description: string;
}

export interface ElementsData {
  persona: Persona | null;
  clothes: ElementSlot;
  location: ElementSlot;
  item: ElementSlot;
  lightingRef: string | null;
}

export interface RelightConfig {
  brightness: number;
  color: string;
  hardness: 'soft' | 'hard';
  azimuth: number;
  elevation: number;
}

export interface ContextFile {
  name: string;
  mimeType: string;
  data: string;
  size: number;
}

export interface StoryAsset {
  id: string;
  name: string;
  type: 'character' | 'location';
  image: string;
}

export interface StoryboardScene {
  id: string;
  scene_number: number;
  description: string;
  visual_notes: string;
  camera_angle: string;
  character_ids: string[];
  location_id?: string;
  generated_image?: string;
  generated_video?: string;
  status: 'pending' | 'generating' | 'completed' | 'failed';
  video_status?: 'pending' | 'generating' | 'completed' | 'failed';
}

export interface StoryboardProject {
  id: string;
  name: string;
  script: string;
  scenes: StoryboardScene[];
  aspectRatio: AspectRatio;
  lastUpdated: number;
  contextFiles?: ContextFile[];
  referenceImages?: string[];
}

export interface ChatLine {
  role: 'user' | 'model';
  text: string;
}

export interface AppSession {
  timestamp: number;
  sourceImages: string[];
  activeSourceIndices: number[];
  personas: Persona[];
  activePersonaId: string | null;
  generationHistory: HistoryItem[];
  elementsData: ElementsData;
  storyboardProjects: StoryboardProject[];
  activeStoryboardId: string | null;
  prompt: string;
}
