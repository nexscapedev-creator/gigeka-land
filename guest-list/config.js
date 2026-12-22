/* GigEka guest list settings (public: nothing secret goes here).
   Sign-ups go to the /api functions, which hold the database and email keys on the server.
   turnstileSiteKey: the Cloudflare Turnstile site key; leave empty to skip the bot check.
   demo: true keeps sign-ups in this browser only (for trying the page without the API). */
window.GL_CONFIG = {
  api: "/api",
  siteUrl: "https://gigeka.lk",
  instagram: "gigeka.lk",
  turnstileSiteKey: "0x4AAAAAAG6nJdFtpM7p3eWN",
  demo: false
};
