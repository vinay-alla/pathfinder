// Loads third-party sign-in SDKs once, on demand.
const loaded = new Map();
export function loadScript(src) {
  if (!loaded.has(src)) {
    loaded.set(
      src,
      new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = src;
        s.async = true;
        s.onload = resolve;
        s.onerror = () => {
          loaded.delete(src);
          reject(new Error("Couldn't load the sign-in service. Check your connection."));
        };
        document.head.appendChild(s);
      })
    );
  }
  return loaded.get(src);
}

export const GOOGLE_SDK = "https://accounts.google.com/gsi/client";
export const APPLE_SDK = "https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js";

// Friendly text for ?error= codes from the GitHub redirect flow
export const OAUTH_ERRORS = {
  github_not_configured: "GitHub sign-in isn't set up on this server yet.",
  app_url_missing: "The server's APP_URL isn't set, so GitHub sign-in can't redirect back.",
  github_state: "The GitHub sign-in expired. Please try again.",
  github_denied: "GitHub sign-in was cancelled.",
  github_token: "GitHub didn't accept the sign-in. Please try again.",
  github_failed: "GitHub sign-in failed. Please try again or use another option.",
};
