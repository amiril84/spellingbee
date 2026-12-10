// Exam recordings stay in memory until the results page, so an answer that failed to score can be sent again.
const store = new Map<string, Blob>();

export const keepAudio = (sessionId: string, idx: number, blob: Blob) => store.set(`${sessionId}:${idx}`, blob);
export const keptAudio = (sessionId: string, idx: number) => store.get(`${sessionId}:${idx}`);
