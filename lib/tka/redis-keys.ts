export const TKA_SESSION_KEY = (sessionId: string) => `tka:session:${sessionId}`;
/** HASH of item id → answer, next to the session JSON. */
export const TKA_ANSWERS_KEY = (sessionId: string) => `tka:session:${sessionId}:answers`;
export const TKA_SESSION_TTL = 60 * 60 * 24; // 24h (no time limit on tryout)

export const TKA_LB_KEY = (runId: number) => `tka:lb:${runId}:alltime`;
export const TKA_LB_CLASS_KEY = (runId: number, classId: number) =>
  `tka:lb:${runId}:class:${classId}:alltime`;

export const TKA_STREAK_KEY = (enrollmentId: number) => `tka:streak:${enrollmentId}`;
export const TKA_STREAK_TTL = 60 * 60 * 25; // 25h
