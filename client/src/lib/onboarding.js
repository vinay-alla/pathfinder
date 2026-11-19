// Onboarding answers are kept until the user creates an account
const ONBOARD_KEY = "pf_onboarding";
export const saveOnboarding = (data) => {
  try {
    sessionStorage.setItem(ONBOARD_KEY, JSON.stringify(data));
  } catch {
    /* storage blocked: onboarding answers just won't carry over */
  }
};
export const loadOnboarding = () => {
  try {
    return JSON.parse(sessionStorage.getItem(ONBOARD_KEY)) || null;
  } catch {
    return null;
  }
};
