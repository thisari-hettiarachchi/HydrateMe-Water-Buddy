// Keep the source clips intact; only the transparent canvas reaches the desktop.
class VideoBuddy {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d', { willReadFrequently: true });
    this.clips = {};
    this.active = null;
    this.generation = 0;
    const sources = {
      idle: 'reminder.mp4',
      enter: 'walk.mp4',
      exit: 'walking right.mp4',
      drink: 'drink water and happy.mp4',
      snooze: 'snooze.mp4',
    };
    for (const [name, file] of Object.entries(sources)) {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.src = new URL(`../Videos/${file}`, window.location.href).href;
      this.clips[name] = video;
    }
  }

  static removeGreen(pixels) {
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      const dominance = (g - Math.max(r, b)) / Math.max(g, 1);
      const blend = Math.max(0, Math.min(1, (dominance - 0.08) / 0.19));
      const key = g > 18 ? blend * blend * (3 - 2 * blend) : 0;
      pixels[i + 3] = Math.round(255 * (1 - key));
      if (g > Math.max(r, b)) {
        pixels[i + 1] = Math.round(g - (g - Math.max(r, b)) * Math.min(1, blend * 1.5));
      }
    }
  }

  draw(video) {
    const { width, height } = this.canvas;
    this.context.drawImage(video, 0, 0, width, height);
    const frame = this.context.getImageData(0, 0, width, height);
    VideoBuddy.removeGreen(frame.data);
    this.context.putImageData(frame, 0, 0);
  }

  stop() {
    this.generation++;
    clearInterval(this.watchdog);
    this.watchdog = undefined;
    for (const video of Object.values(this.clips)) video.pause();
    if (this.active && this.frameId !== undefined) {
      this.active.cancelVideoFrameCallback(this.frameId);
    }
    this.frameId = undefined;
    this.active = null;
  }

  async play(name, { loop = true } = {}) {
    this.stop();
    const token = this.generation;
    const video = this.clips[name];
    this.active = video;
    video.loop = loop;
    video.currentTime = 0;
    const render = () => {
      if (token !== this.generation) return;
      this.lastFrameAt = performance.now();
      this.draw(video);
      this.frameId = video.requestVideoFrameCallback(render);
    };
    // Recover an interrupted loop after inactivity or sleep. A stopped buddy
    // has no watchdog, and one-shot response clips are never restarted here.
    if (loop) {
      this.lastFrameAt = performance.now();
      this.watchdog = setInterval(() => {
        if (token !== this.generation) return;
        if (!video.paused && !video.ended && performance.now() - this.lastFrameAt < 5000) return;
        this.lastFrameAt = performance.now();
        if (this.frameId !== undefined) video.cancelVideoFrameCallback(this.frameId);
        this.frameId = video.requestVideoFrameCallback(render);
        if (!video.paused || video.ended) video.currentTime = 0;
        video.play().catch((error) => console.error('Unable to resume buddy loop:', error));
      }, 2000);
    }
    try {
      await video.play();
      if (token !== this.generation) return 0;
      if (this.frameId !== undefined) video.cancelVideoFrameCallback(this.frameId);
      render();
      return Number.isFinite(video.duration) ? video.duration * 1000 : 0;
    } catch (error) {
      console.error(`Unable to play buddy clip: ${name}`, error);
      // Leave the last transparent frame visible if a clip cannot decode.
      return 0;
    }
  }
}

window.VideoBuddy = VideoBuddy;
