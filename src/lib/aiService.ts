import type { StudyDocumentType } from '../types/univerx';

export type AiActionKind =
  | 'create_with_ai'
  | 'prepare_by_topic'
  | 'improve_text'
  | 'build_outline'
  | 'create_slides';

export interface AiServiceResponse {
  available: false;
  status: 'coming_soon';
  message: 'Tez orada';
  action: AiActionKind;
}

export interface AiDocumentServiceContract {
  readonly enabled: false;
  readonly statusLabel: 'Tez orada';
  requestAction: (action: AiActionKind, payload: { type: StudyDocumentType; topic?: string }) => AiServiceResponse;
}

/**
 * Modular AI document service interface for UniverX Study Workspace.
 * Strictly disabled at this stage: NO live LLM calls, NO simulated AI output, NO API keys.
 */
export const aiDocumentService: AiDocumentServiceContract = {
  enabled: false,
  statusLabel: 'Tez orada',
  requestAction(action) {
    return {
      available: false,
      status: 'coming_soon',
      message: 'Tez orada',
      action,
    };
  },
};

export const AI_STUDY_ACTIONS: { id: AiActionKind; label: string; description: string }[] = [
  {
    id: 'create_with_ai',
    label: 'AI yordamida yaratish',
    description: 'Hujjat qoralamasini aqlli yordamchi bilan tayyorlash.',
  },
  {
    id: 'prepare_by_topic',
    label: 'Mavzu asosida tayyorlash',
    description: 'Mavzu nomi bo‘yicha dastlabki tuzilma yaratish.',
  },
  {
    id: 'improve_text',
    label: 'Matnni yaxshilash',
    description: 'Imlo, uslub va ravonlikni oshirish.',
  },
  {
    id: 'build_outline',
    label: 'Reja tuzish',
    description: 'Bob va bo‘limlar rejasini shakllantirish.',
  },
  {
    id: 'create_slides',
    label: 'Slayd yaratish',
    description: 'Taqdimot uchun slaydlar ketma-ketligini tayyorlash.',
  },
];
