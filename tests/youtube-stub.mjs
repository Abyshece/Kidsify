

/** Real lengths don’t matter here: every song lasts 100 s, unless a test sets window.__len. */

/** A YouTube player for tests: same API, no network, 5x faster. Put it in place of the real script. */
export const stub = `(() => {
  const SPEED = 5;
  window.__bad = new Set(); window.__hang = new Set(); window.__decks = []; window.__blockAll = !!window.__startBlocked; window.__asked = {}; window.__from = {};
  class Player {
    constructor(el, o) {
      this.o = o; this.vol = 100; this.m = false; this.st = -1; this.t = 0; this.at = 0; this.id = null;
      const f = document.createElement("iframe"); f.title = "stub"; el.replaceWith(f); this.el = f;
      window.__decks.push(this); setTimeout(() => o.events.onReady(), 50);
    }
    set(s) { if (this.st === 1 && s !== 1) this.t = this.getCurrentTime(); if (s === 1 && this.st !== 1) this.at = performance.now(); this.st = s; setTimeout(() => this.o.events.onStateChange({ data: s }), 0); }
    loadVideoById({ videoId, startSeconds }) {
      this.set(3); this.id = videoId; this.t = startSeconds; window.__from[videoId] = startSeconds; clearTimeout(this.lt); clearTimeout(this.et);
      if (window.__onLoad) window.__onLoad(this.el, videoId);
      if (window.__hang.has(videoId)) return;
      if (window.__hangNext > 0) return void window.__hangNext--; // this time it never comes
      if (window.__needTap && !this.m) { this.lt = setTimeout(() => { this.st = -1; this.o.events.onAutoplayBlocked(); }, 100); return; }
      // like the real one: says no the first times it is asked for a video, then plays it
      const nr = (window.__asked[videoId] = (window.__asked[videoId] ?? 0) + 1);
      this.lt = setTimeout(() => { if (nr <= (window.__refuse ?? 0) || window.__blockAll || window.__bad.has(videoId)) { this.st = -1; return this.o.events.onError({ data: 150 }); } this.set(1); }, window.__slow ?? 150);
    }
    getVideoData() { return { video_id: this.id }; }
    playVideo() { if (this.id && this.st !== 1) this.set(1); }
    pauseVideo() { if (this.st === 1 || this.st === 3) this.set(2); }
    seekTo(s) {
      // window.__stuck: a place further on never loads, what has played already does
      if (window.__stuck && this.st === 1 && s > this.getCurrentTime()) { this.set(3); this.t = s; this.lost = true; return; }
      this.t = s; this.at = performance.now();
      if (this.lost) { this.lost = false; this.set(1); }
    }
    mute() { this.m = true; } unMute() { this.m = false; } isMuted() { return this.m; }
    setVolume(v) { this.vol = v; } getVolume() { return this.vol; } getPlayerState() { return this.st; }
    stall() { this.t = this.getCurrentTime(); this.st = 3; clearTimeout(this.lt); }
    getCurrentTime() { return this.st === 1 ? this.t + ((performance.now() - this.at) / 1000) * SPEED : this.t; }
    getDuration() { return this.id && (this.st !== 3 || this.lost) ? window.__len ?? 100 : 0; }
    destroy() { this.st = -1; this.el.remove(); window.__decks = window.__decks.filter((d) => d !== this); }
  }
  window.YT = { Player }; setTimeout(() => window.onYouTubeIframeAPIReady(), 20);
  // sample what comes out of the speakers
  window.__log = [];
  setInterval(() => window.__log.push({ t: performance.now(), v: window.__decks.map((d) => (d.st === 1 && !d.m ? d.vol : 0)) }), 20);
})();`;
