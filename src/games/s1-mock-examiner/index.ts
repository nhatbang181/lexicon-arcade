import type { GameDefinition } from '../registry';
import S1MockExaminer from './S1MockExaminer';

export const S1_GAME_DEFINITION: GameDefinition = {
  id: 's1',
  code: 'S1',
  skill: 'speaking',
  skillLabelVi: 'Speaking',
  title: 'Mock Examiner',
  subtitleVi:
    'Thi thử Part 1–2–3 với giọng giám khảo thu sẵn, ghi âm, transcript, chỉ số fluency; gói chấm cho Claude để có 4 tiêu chí.',
  milestone: 'M5',
  estMinutes: [12, 18],
  requires: { audio: true, mic: true, ai: true },
  modes: ['training', 'exam'],
  load: () => Promise.resolve({ default: S1MockExaminer }),
};

export * from './engine';
export * from './speakingLoader';
export { WaveformPauseStrip } from './WaveformPauseStrip';
export { VerbatimGate } from './VerbatimGate';
export {
  MultimodalExportCard,
  triggerSyncCopyPrompt,
  triggerSyncShareOrDownloadAudio,
} from './MultimodalExportCard';
export { Take2Hud } from './Take2Hud';
export { MasterStoriesDrawer } from './MasterStoriesDrawer';
export { ReverseSpeakingFlow } from './ReverseSpeakingFlow';
export { S1MockExaminer };
export default S1MockExaminer;
