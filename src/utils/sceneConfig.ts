import type { SceneIdentifyResult } from '../types/card';

export const MAX_SCENE_OBJECTS_MIN = 1;
export const MAX_SCENE_OBJECTS_MAX = 8;
export const DEFAULT_MAX_SCENE_OBJECTS = 4;
export const MAX_SCENE_OBJECTS_STORAGE_KEY = 'hualo_max_scene_objects';

export const SCENE_OBJECT_PRESETS = [2, 4, 6, 8] as const;

export const SCENE_FALLBACK_BOXES: readonly [number, number, number, number][] = [
  [12, 8, 48, 38],
  [12, 54, 48, 86],
  [52, 8, 88, 38],
  [52, 54, 88, 86],
  [14, 34, 46, 66],
  [54, 34, 86, 66],
  [32, 6, 68, 34],
  [32, 64, 68, 94],
];

export function clampMaxSceneObjects(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return DEFAULT_MAX_SCENE_OBJECTS;
  return Math.max(
    MAX_SCENE_OBJECTS_MIN,
    Math.min(MAX_SCENE_OBJECTS_MAX, Math.round(num)),
  );
}

export function readStoredMaxSceneObjects(): number {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_MAX_SCENE_OBJECTS;
    }
    const raw = window.localStorage.getItem(MAX_SCENE_OBJECTS_STORAGE_KEY);
    if (raw === null) return DEFAULT_MAX_SCENE_OBJECTS;
    return clampMaxSceneObjects(raw);
  } catch {
    return DEFAULT_MAX_SCENE_OBJECTS;
  }
}

export function writeStoredMaxSceneObjects(value: number): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      MAX_SCENE_OBJECTS_STORAGE_KEY,
      String(clampMaxSceneObjects(value)),
    );
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export interface SceneOpeningDialogue {
  questionEn: string;
  questionVi: string;
  suggestedReplies: string[];
}

export function buildSceneOpeningDialogue(
  sceneResult: SceneIdentifyResult,
  visibleCount: number,
): SceneOpeningDialogue {
  const customEn = sceneResult.openingQuestionEn?.trim();
  const customVi = sceneResult.openingQuestionVi?.trim();
  const customReplies = Array.isArray(sceneResult.suggestedReplies)
    ? sceneResult.suggestedReplies
        .map((r) => r.trim())
        .filter(Boolean)
        .slice(0, 3)
    : [];

  const visibleObjects = sceneResult.objects.slice(
    0,
    Math.max(1, visibleCount),
  );
  const first = visibleObjects[0];
  const second = visibleObjects[1];

  const fallbackReplies: string[] = [];
  if (first && second) {
    fallbackReplies.push(`I use the ${first.word} every day.`);
    fallbackReplies.push(`The ${first.word} is next to the ${second.word}.`);
    fallbackReplies.push(`I like the ${second.word} the most.`);
  } else if (first) {
    fallbackReplies.push(`I see a ${first.word} right here.`);
    fallbackReplies.push(`I use this ${first.word} every day.`);
  } else {
    fallbackReplies.push('I see a neat place here.');
    fallbackReplies.push('Tell me more about it.');
  }

  if (customEn) {
    return {
      questionEn: customEn,
      questionVi:
        customVi ||
        'Lumi đang hỏi bạn về đồ vật bạn vừa chụp — hãy nghe và thử trả lời nhé!',
      suggestedReplies: customReplies.length > 0 ? customReplies : fallbackReplies,
    };
  }

  if (first && second) {
    return {
      questionEn: `I spotted a ${first.word} and a ${second.word} in your photo! Which one do you use the most every day?`,
      questionVi: `Mình thấy ${first.meaningVi || first.word} và ${second.meaningVi || second.word} trong ảnh! Bạn hay dùng món nào nhất mỗi ngày?`,
      suggestedReplies: customReplies.length > 0 ? customReplies : fallbackReplies,
    };
  }

  if (first) {
    return {
      questionEn: `Nice shot of this ${first.word}! Where do you usually keep it at home?`,
      questionVi: `Ảnh chụp ${first.meaningVi || first.word} đẹp quá! Bạn thường để nó ở đâu trong nhà?`,
      suggestedReplies: customReplies.length > 0 ? customReplies : fallbackReplies,
    };
  }

  return {
    questionEn: 'What can you tell me about the things in this photo?',
    questionVi: 'Bạn có thể kể thêm về những đồ vật trong ảnh này không?',
    suggestedReplies: customReplies.length > 0 ? customReplies : fallbackReplies,
  };
}
