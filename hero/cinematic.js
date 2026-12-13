export class HeroForge {
  constructor(host) {
    this.host = host;
    this.video = host.querySelector('video');
    this.playButton = host.querySelector('[data-film-play]');
    this.chapters = [...host.querySelectorAll('[data-film-chapter]')];
    this.motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.manual = false;
    this.completed = false;
    this.autoplayRejected = false;
    this.video.loop = false;
    this.visible = false;
    this.loaded = false;
    this.failed = false;
    this.request = 0;
    this.frame = 0;
    this.events = new AbortController();
    const options = { signal: this.events.signal };
    this.playButton.addEventListener('click', () => this.play(), options);
    document.getElementById('heroEngineReplay')?.addEventListener('click', () => {
      if (this.failed) return;
      this.video.currentTime = 0;
      this.play();
    }, options);
    this.chapters.forEach(button => button.addEventListener('click', () => {
      if (this.failed) return;
      this.load();
      const seek = () => { this.video.currentTime = Number(button.dataset.filmChapter); this.play(); };
      if (this.video.readyState) seek();
      else this.video.addEventListener('loadedmetadata', seek, { once: true, signal: this.events.signal });
    }, options));
    this.video.addEventListener('playing', () => {
      this.host.dataset.filmState = 'playing';
      this.playButton.hidden = true;
      this.tick();
    }, options);
    this.video.addEventListener('pause', () => {
      cancelAnimationFrame(this.frame);
      this.paint();
      if (!this.failed) this.host.dataset.filmState = this.video.ended ? 'ended' : 'paused';
      this.playButton.hidden = this.failed;
    }, options);
    this.video.addEventListener('ended', () => {
      this.manual = false;
      this.completed = true;
      this.host.dataset.filmState = 'ended';
      this.playButton.hidden = false;
      this.translate();
    }, options);
    this.video.addEventListener('error', () => {
      this.failed = true;
      this.host.dataset.filmState = 'error';
      this.video.hidden = true;
      this.playButton.hidden = true;
      this.chapters.forEach(button => { button.disabled = true; });
      const replay = document.getElementById('heroEngineReplay');
      if (replay) replay.disabled = true;
      this.translate();
    }, options);
    this.video.addEventListener('timeupdate', () => this.paint(), options);
    document.addEventListener('visibilitychange', () => this.update(), options);
    for (const event of ['mavis:modal-open', 'mavis:modal-close', 'mavis:lab-intro']) {
      document.addEventListener(event, () => this.update(), options);
    }
    this.observer = new IntersectionObserver(entries => {
      this.visible = entries[0].isIntersecting;
      this.update();
    }, { threshold: 0.2 });
    this.observer.observe(host);
    this.languageObserver = new MutationObserver(() => this.translate());
    this.languageObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    window.addEventListener('pagehide', e => {
      this.stop();
      if (!e.persisted) {
        this.events.abort();
        this.observer.disconnect();
        this.languageObserver.disconnect();
      }
    }, options);
    window.addEventListener('pageshow', () => this.update(), options);
    this.translate();
  }
  translate() {
    const ar = document.documentElement.lang === 'ar';
    const labels = ar ? ['اختيار', 'نقل الطلب', 'بناء', 'فحص', 'تجهيز', 'تسليم'] : ['Choose', 'Transfer', 'Build', 'Test', 'Prepare', 'Deliver'];
    this.chapters.forEach((button, i) => {
      button.querySelector('span').textContent = labels[i];
      button.setAttribute('aria-label', (ar ? 'انتقل إلى: ' : 'Go to: ') + labels[i]);
    });
    this.playButton.textContent = this.video.ended ? (ar ? 'شاهدها مرة أخرى' : 'Watch again') : (ar ? 'شاهد رحلة البناء' : 'Watch the build');
    const status = this.host.querySelector('[data-film-status]');
    status.textContent = this.failed
      ? (ar ? 'الفيديو غير متاح الآن. الصورة التوضيحية معروضة.' : 'Video unavailable. Showing the still preview.')
      : (ar ? 'تصوّر لرحلة بناء موقعك' : 'A visual story of your website build');
  }
  blocked() {
    return document.hidden || !this.visible || ['pending','opening'].includes(document.documentElement.dataset.introState)
      || !!document.querySelector('#labBoot,.universe-modal.active');
  }
  load() {
    if (this.loaded || this.failed) return;
    this.loaded = true;
    this.video.muted = true;
    this.video.src = matchMedia('(max-width: 767px)').matches ? this.video.dataset.mobileSrc : this.video.dataset.src;
    this.video.load();
  }
  stop() {
    this.request++;
    this.video.pause();
    cancelAnimationFrame(this.frame);
  }
  async play() {
    if (this.failed) return;
    this.manual = true;
    this.autoplayRejected = false;
    this.completed = false;
    if (this.video.ended) this.video.currentTime = 0;
    await this.update();
  }
  async update() {
    // Start once when visible; pause behind the opening or an overlay. Re-entry
    // resumes an unfinished film, while a completed film requires Watch again.
    const automatic = this.motion && !this.completed && !this.autoplayRejected
      && !navigator.connection?.saveData;
    if (this.blocked() || (!this.manual && !automatic)) {
      this.stop();
      return;
    }
    if (this.video.ended && !this.manual) return;
    this.load();
    if (!this.video.paused || this.failed) return;
    const request = ++this.request;
    try {
      await this.video.play();
      if (request === this.request && this.blocked()) this.stop();
    } catch {
      if (request !== this.request || this.failed) return;
      this.autoplayRejected = true;
      this.host.dataset.filmState = 'paused';
      this.playButton.hidden = false;
    }
  }
  setMotion(active) {
    this.motion = active;
    this.manual = false;
    this.update();
  }
  paint() {
    const duration = this.video.duration || 24;
    const time = this.video.currentTime || 0;
    const stage = this.chapters.reduce((active, button, i) => time >= Number(button.dataset.filmChapter) ? i : active, 0);
    this.host.style.setProperty('--film-progress', String(Math.min(1, time / duration)));
    this.chapters.forEach((button, i) => {
      const start=Number(button.dataset.filmChapter),end=Number(this.chapters[i+1]?.dataset.filmChapter)||duration;
      button.parentElement.style.setProperty('--step-progress',String(Math.max(0,Math.min(1,(time-start)/(end-start)))));
      button.parentElement.dataset.done=String(time>=end);
      if (i === stage) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
  }
  tick() {
    cancelAnimationFrame(this.frame);
    this.paint();
    if (!this.video.paused && !this.video.ended) this.frame = requestAnimationFrame(() => this.tick());
  }
}
