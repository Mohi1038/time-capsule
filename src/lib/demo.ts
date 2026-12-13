export const DEMO_USER_ID = "demo-user-elena";
export const DEMO_EMAIL = "demo@timecapsule.local";

export function isDemoUserId(userId?: string | null): boolean {
  return userId === DEMO_USER_ID;
}

export const SAMPLE_READ_ONLY_ERROR =
  "this is a sample preview. create your own space to save changes.";
