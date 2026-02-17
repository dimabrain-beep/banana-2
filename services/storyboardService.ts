
import { GoogleGenAI, Type } from "@google/genai";
import { StoryboardScene, StoryboardProject, ElementsData, AspectRatio, ModelId, ContextFile } from "../types";
import { generateEditedImage } from "./geminiService";

export const parseScriptToStoryboard = async (
    script: string, 
    contextFiles: ContextFile[] = [], 
    referenceImages: string[] = [],
    mixerLore?: ElementsData
): Promise<StoryboardScene[]> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const parts: any[] = [];
    
    let loreContext = "";
    if (mixerLore) {
        if (mixerLore.persona) loreContext += `\nCHARACTER LORE: Main subject is named "${mixerLore.persona.name}". `;
        if (mixerLore.clothes.description) loreContext += `\nOUTFIT LORE: Subject is wearing ${mixerLore.clothes.description}. `;
        if (mixerLore.location.description) loreContext += `\nENVIRONMENT LORE: Scene takes place in ${mixerLore.location.description}. `;
        if (mixerLore.item.description) loreContext += `\nOBJECT LORE: Important object involved: ${mixerLore.item.description}. `;
    }

    // Add script text
    parts.push({ text: `Act as a professional cinematographer. Convert the provided materials into a detailed visual storyboard consisting of exactly 12 scenes. Ensure each scene has a unique camera angle and maintains visual continuity.
    
    LORE CONTEXT (MUST BE RESPECTED IN DESCRIPTIONS):
    ${loreContext}

    Primary Script/Idea: "${script}"` });

    // Add context files (PDFs, Text)
    contextFiles.forEach(file => {
        const base64 = file.data.includes(',') ? file.data.split(',')[1] : file.data;
        parts.push({
            inlineData: {
                data: base64,
                mimeType: file.mimeType
            }
        });
        parts.push({ text: `File Context: ${file.name}` });
    });

    // Add reference images
    referenceImages.forEach((img, i) => {
        if (!img.includes(',')) return;
        const base64 = img.split(',')[1];
        const mime = img.split(',')[0].split(':')[1].split(';')[0];
        parts.push({
            inlineData: {
                data: base64,
                mimeType: mime
            }
        });
        parts.push({ text: `Visual Reference ${i+1}` });
    });

    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: { parts },
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        scene_number: { type: Type.INTEGER },
                        description: { type: Type.STRING, description: "Detailed narrative description of the scene action" },
                        visual_notes: { type: Type.STRING, description: "Instructions on lighting, textures, and composition" },
                        camera_angle: { type: Type.STRING, description: "Specific camera lens and angle (e.g. 85mm Close-up, Low Angle Wide)" }
                    },
                    required: ["scene_number", "description", "visual_notes", "camera_angle"]
                }
            }
        }
    });
    
    const scenes: any[] = JSON.parse(response.text || "[]");
    return scenes.map((s, i) => ({
        ...s,
        id: `scene-${Date.now()}-${i}`,
        status: 'pending',
        character_ids: []
    }));
};

export const enhanceStoryboardScript = async (idea: string): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `You are a world-class Hollywood screenwriter. Transform this short storyboard idea into an elaborate, professional screenplay script. Focus on visual storytelling, character actions, and environmental details.
        
        Idea: "${idea}"`,
        config: {
            systemInstruction: "Return ONLY the expanded script text. Do not include scene numbers yet, just the narrative and dialogue.",
        },
    });
    return response.text?.trim() || idea;
};

export const enhanceScenePrompt = async (description: string, camera: string): Promise<{ description: string, visual_notes: string }> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Act as a professional script doctor and cinematographer. Enhance the following scene description and camera directions to be more atmospheric and visually rich for an AI image generator.
        
        Original Description: ${description}
        Original Camera: ${camera}`,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    description: { type: Type.STRING },
                    visual_notes: { type: Type.STRING }
                },
                required: ["description", "visual_notes"]
            }
        }
    });
    return JSON.parse(response.text || `{"description": "${description}", "visual_notes": "Cinematic"}`);
};

export const generateSceneFrame = async (
    scene: StoryboardScene,
    elements: ElementsData,
    aspectRatio: AspectRatio,
    model: ModelId
): Promise<string> => {
    const prompt = `STORYBOARD FRAME ${scene.scene_number}: ${scene.description}. Visual Style: ${scene.visual_notes}. Camera Perspective: ${scene.camera_angle}. High production value, cinematic composition.`;
    return await generateEditedImage(null, [], elements, prompt, aspectRatio, model);
};
