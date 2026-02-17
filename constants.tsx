
import { StylePreset, LightingPreset, CameraPreset, AnglePreset, AspectRatio, ModelId, ImageSize } from './types';

export const ASPECT_RATIOS: AspectRatio[] = ['1:1', '3:4', '4:3', '9:16', '16:9', '21:9', 'A4', 'Custom'];

export const IMAGE_SIZES: ImageSize[] = ['1K', '2K', '4K'];

export const MODELS: { id: ModelId; name: string; description: string; isPro: boolean }[] = [
  { 
    id: 'gemini-2.5-flash-image', 
    name: 'Nano Flash', 
    description: 'Ultra-fast generations', 
    isPro: false 
  },
  { 
    id: 'gemini-3-pro-image-preview', 
    name: 'Nano Pro', 
    description: 'High-fidelity / Studio Grade', 
    isPro: true 
  },
];

export const STYLES: StylePreset[] = [
  { id: 'realistic', name: 'Realistic', promptSuffix: 'photorealistic, highly detailed, 8k resolution, raw photo', color: 'bg-emerald-500' },
  { id: 'cyberpunk', name: 'Cyberpunk', promptSuffix: 'cyberpunk style, neon lights, futuristic city, high tech, vibrant colors', color: 'bg-pink-500' },
  { id: 'ghibli', name: 'Studio Ghibli', promptSuffix: 'studio ghibli style, anime, beautiful scenery, detailed clouds, hand drawn', color: 'bg-blue-400' },
  { id: 'watercolor', name: 'Watercolor', promptSuffix: 'watercolor painting, artistic, soft blending, wet on wet, pastel colors', color: 'bg-indigo-400' },
  { id: 'noir', name: 'Noir', promptSuffix: 'film noir, black and white, high contrast, dramatic shadows, mystery', color: 'bg-zinc-500' },
  { id: '3drender', name: '3D Render', promptSuffix: '3d render, pixar style, cgi, octane render, smooth textures, cute', color: 'bg-red-400' },
  { id: 'cinematic', name: 'Cinematic', promptSuffix: 'cinematic shot, movie scene, dramatic lighting, anamorphic lens', color: 'bg-blue-600' },
];

export const LIGHTING: LightingPreset[] = [
  { id: 'natural', name: 'Natural Light', promptSuffix: 'natural lighting, sunlight, daylight' },
  { id: 'studio', name: 'Studio', promptSuffix: 'studio lighting, professional lighting, controlled environment' },
  { id: 'neon', name: 'Neon', promptSuffix: 'neon lighting, cyber aesthetics, colorful glow' },
  { id: 'golden', name: 'Golden Hour', promptSuffix: 'golden hour, warm sunlight, sunset glow' },
  { id: 'dramatic', name: 'Dramatic', promptSuffix: 'dramatic lighting, chiaroscuro, high contrast shadows' },
];

export const CAMERA: CameraPreset[] = [
  { id: 'default', name: 'Default Lens', promptSuffix: '' },
  { id: 'wide', name: 'Wide Angle', promptSuffix: 'wide angle lens, broad view, 24mm' },
  { id: 'macro', name: 'Macro', promptSuffix: 'macro photography, close up, high detail, shallow depth of field' },
  { id: 'telephoto', name: 'Telephoto', promptSuffix: 'telephoto lens, compressed perspective, 85mm' },
];

export const ANGLES: (AnglePreset & { icon: string })[] = [
  { id: 'front', name: 'Front View', promptSuffix: 'front view, eye level shot, looking at camera', icon: 'front' },
  { id: 'profile', name: 'Side Profile', promptSuffix: 'side profile view, looking sideways', icon: 'side' },
  { id: 'low_angle', name: 'Low Angle', promptSuffix: 'low angle shot, looking up, heroic perspective', icon: 'low' },
  { id: 'high_angle', name: 'High Angle', promptSuffix: 'high angle shot, looking down from above', icon: 'high' },
];
