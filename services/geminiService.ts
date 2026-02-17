
import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";
import { AspectRatio, ModelId, ImageSize, VideoResolution, ElementsData, ContextFile, RelightConfig } from "../types";

const checkApiKey = async (): Promise<void> => {
    if ((window as any).aistudio && (window as any).aistudio.hasSelectedApiKey) {
        const hasKey = await (window as any).aistudio.hasSelectedApiKey();
        if (!hasKey) {
            await (window as any).aistudio.openSelectKey();
        }
    }
};

const extractBase64 = (dataUrl: string) => {
  const match = dataUrl.match(/^data:(image\/[a-z]+|application\/[a-z]+|text\/[a-z]+);base64,(.+)$/);
  return match ? { mimeType: match[1], data: match[2] } : null;
};

export const enhancePrompt = async (prompt: string): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `You are a professional Nano Banana Studio prompt engineer.
        Transform this short idea into an elaborate, high-fidelity, cinematic image generation prompt.
        Focus on professional terminology: specific camera lenses, lighting setups, and material detail.
        
        Original idea: "${prompt}"`,
        config: {
            systemInstruction: "Return ONLY the enhanced prompt text. No explanations, no quotes.",
        },
    });
    return response.text?.trim() || prompt;
};

export const generateRelightedImage = async (
    sourceImage: string,
    config: RelightConfig,
    model: ModelId = 'gemini-2.5-flash-image'
): Promise<string> => {
    if (model === 'gemini-3-pro-image-preview') await checkApiKey();
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

    const data = extractBase64(sourceImage);
    if (!data) throw new Error("Invalid source image.");

    const systemInstruction = `You are a professional AI lighting engine specialized in 3D-aware image relighting.

TASK: Relight the provided photograph while preserving all original image content and structure.

INSTRUCTIONS:
1. DO NOT generate or create new content.
2. DO NOT change the subject, composition, or objects.
3. DO NOT apply flat color overlays or filters.
4. DO ANALYZE the 3D depth, geometric structure, surface orientations, and material properties.
5. DO APPLY virtual light from the specified direction, recalculating shadows and highlights based on geometry.
6. ENSURE photorealistic interaction, correct light falloff, and consistent rim lighting.

OUTPUT: Return ONLY the relighted image with new lighting conditions applied. No text, no explanation.`;

    const prompt = `RELIGHT OPERATION:
- Light direction: Azimuth ${config.azimuth}°, Elevation ${config.elevation}°
- Light quality: ${config.hardness} (Soft=diffused, Hard=sharp)
- Light intensity: ${config.brightness}%
- Light color: ${config.color}`;

    const response = await ai.models.generateContent({
        model,
        contents: {
            parts: [
                { inlineData: data },
                { text: prompt }
            ]
        },
        config: {
            systemInstruction: systemInstruction,
        }
    });

    const candidate = response.candidates?.[0];
    const imagePart = candidate?.content.parts.find(p => p.inlineData);
    if (imagePart?.inlineData) {
        return `data:${imagePart.inlineData.mimeType};base64,${imagePart.inlineData.data}`;
    }
    throw new Error("Relighting sequence failed to return image data.");
};

export const generateEditedImage = async (
    sourceImage: string | null,
    referenceImages: string[],
    elements: ElementsData,
    prompt: string,
    aspectRatio: AspectRatio,
    model: ModelId,
    imageSize: ImageSize = '1K',
    contextFiles: ContextFile[] = []
): Promise<string> => {
    if (model === 'gemini-3-pro-image-preview') await checkApiKey();
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const parts: any[] = [];
    
    contextFiles.forEach(file => {
        const data = extractBase64(file.data);
        if (data) {
            parts.push({ text: `REFERENCE DOCUMENT: ${file.name}` });
            parts.push({ inlineData: data });
        }
    });
    
    if (elements.persona && elements.persona.images.length > 0) {
        parts.push({ text: `CHARACTER CONSISTENCY REFERENCE: Character "${elements.persona.name}".` });
        elements.persona.images.forEach(img => {
            const data = extractBase64(img);
            if (data) parts.push({ inlineData: data });
        });
    }

    if (elements.clothes.image) {
        const data = extractBase64(elements.clothes.image);
        if (data) {
            parts.push({ text: `CLOTHING REFERENCE: ${elements.clothes.description}` });
            parts.push({ inlineData: data });
        }
    }

    if (elements.location.image) {
        const data = extractBase64(elements.location.image);
        if (data) {
            parts.push({ text: `LOCATION REFERENCE: ${elements.location.description}` });
            parts.push({ inlineData: data });
        }
    }

    if (elements.item.image) {
        const data = extractBase64(elements.item.image);
        if (data) {
            parts.push({ text: `OBJECT REFERENCE: ${elements.item.description}` });
            parts.push({ inlineData: data });
        }
    }

    if (elements.lightingRef) {
        const data = extractBase64(elements.lightingRef);
        if (data) {
            parts.push({ text: "LIGHTING REFERENCE: Mimic atmosphere." });
            parts.push({ inlineData: data });
        }
    }
    
    for (const ref of referenceImages.slice(0, 5)) {
        const data = extractBase64(ref);
        if (data) parts.push({ inlineData: data });
    }
    
    if (sourceImage) {
        const data = extractBase64(sourceImage);
        if (data) parts.push({ inlineData: data });
    }
    
    // Fallback prompt if user left it empty but provided mixer assets
    const effectivePrompt = prompt.trim() || "Synthesize a high-quality cinematic composition using the provided visual references and character attributes. Maintain photorealistic quality and professional lighting.";
    parts.push({ text: `MAIN PROMPT: ${effectivePrompt}` });

    const response = await ai.models.generateContent({
        model,
        contents: { parts },
        config: {
            imageConfig: {
                aspectRatio: aspectRatio === 'Custom' ? '1:1' : aspectRatio,
                ...(model === 'gemini-3-pro-image-preview' ? { imageSize } : {})
            }
        }
    });

    const candidate = response.candidates?.[0];
    const imagePart = candidate?.content.parts.find(p => p.inlineData);
    if (imagePart?.inlineData) {
        return `data:${imagePart.inlineData.mimeType};base64,${imagePart.inlineData.data}`;
    }
    throw new Error("Generation failed.");
};

export const generateImageBatch = async (
    sourceImage: string | null,
    referenceImages: string[],
    elements: ElementsData,
    prompt: string,
    aspectRatio: AspectRatio,
    model: ModelId = 'gemini-2.5-flash-image',
    contextFiles: ContextFile[] = []
): Promise<string[]> => {
    const promises = Array(4).fill(null).map(() => 
        generateEditedImage(sourceImage, referenceImages, elements, prompt, aspectRatio, model, '1K', contextFiles)
    );
    return await Promise.all(promises);
};

export const generateVeoVideo = async (
    sourceImage: string | null,
    prompt: string,
    aspectRatio: AspectRatio,
    resolution: VideoResolution = '720p',
    contextFiles: ContextFile[] = []
): Promise<string> => {
    await checkApiKey();
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const ratio = aspectRatio === '9:16' ? '9:16' : '16:9';
    
    let finalPrompt = prompt;
    if (contextFiles.length > 0) {
        finalPrompt += "\n\nRefer to context documents for cinematic details.";
    }

    const input: any = {
        model: 'veo-3.1-fast-generate-preview',
        prompt: finalPrompt || "Cinematic video generation from provided image source.",
        config: {
            numberOfVideos: 1,
            resolution,
            aspectRatio: ratio
        }
    };

    if (sourceImage) {
        const data = extractBase64(sourceImage);
        if (data) {
            input.image = {
                mimeType: data.mimeType,
                imageBytes: data.data
            };
        }
    }

    let operation: any = await ai.models.generateVideos(input);
    while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 5000));
        operation = await ai.operations.getVideosOperation({ operation });
    }
    if (operation.error) throw new Error((operation.error as any).message);
    const uri = operation.response?.generatedVideos?.[0]?.video?.uri;
    const res = await fetch(`${uri}&key=${process.env.API_KEY}`);
    const blob = await res.blob();
    return URL.createObjectURL(blob);
};
