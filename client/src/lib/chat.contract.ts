// Chat widget model. The concierge is deterministic and local: no external
// chatbot backend, no LLM calls, no fake-live-agent implication. Answers come
// from offlineAnswer() below and human handoff happens via WhatsApp.

export type ChatRole = 'user' | 'bot';

export interface ChatMessageModel {
  id: string;
  role: ChatRole;
  text: string;
  at: number;
  link?: string;
  linkLabel?: string;
}

export interface OfflineAnswerSet {
  pricing: string;
  project: string;
  human: string;
  duration: string;
  fallback: string;
}

// Deterministic offline answers. These never pretend to be AI reasoning.
export function offlineAnswer(input: string, answers: OfflineAnswerSet): string {
  const q = input.toLowerCase();
  if (q.includes('pric') || q.includes('harga') || q.includes('cost') || q.includes('paket') || q.includes('package')) {
    return answers.pricing;
  }
  if (q.includes('track') || q.includes('lacak') || q.includes('status') || q.includes('order') || q.includes('proyek')) {
    return answers.project;
  }
  if (q.includes('human') || q.includes('admin') || q.includes('cs') || q.includes('whatsapp') || q.includes('wa') || q.includes('tim')) {
    return answers.human;
  }
  if (q.includes('lama') || q.includes('long') || q.includes('duration') || q.includes('waktu')) {
    return answers.duration;
  }
  return answers.fallback;
}
