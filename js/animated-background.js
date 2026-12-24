/**
 * SIDI-CAM — Composant indépendant AnimatedBackground (Diaporama / Carrousel léger)
 * Chargement différé après le contenu principal (requestIdleCallback).
 * Zéro dépendance externe, CLS = 0, pause automatique sur visibilitychange,
 * support prefers-reduced-motion et mode allégé mobile / connexion lente (2g/3g/saveData).
 */
(function (global) {
  'use strict';

  const DEFAULT_CONFIG = {
    enabled: true,
    animatedBackground: {
      enabled: true,
      slideIntervalMs: 6500,
      maxSlidesOnLowBandwidth: 5,
      showDecorativeGrid: true,
      showReticle: true,
      slides: [
        {
          id: 'blueprint-svg',
          type: 'svg-blueprint',
          indexLabel: '01',
          alt: "Plan d'architecture en traits lumineux",
        },
      ],
    },
  };

  function isLowBandwidthOrMobile() {
    const conn = global.navigator && (global.navigator.connection || global.navigator.mozConnection || global.navigator.webkitConnection);
    if (conn) {
      if (conn.saveData) return true;
      const eff = String(conn.effectiveType || '').toLowerCase();
      if (eff === 'slow-2g' || eff === '2g' || eff === '3g') return true;
    }
    return global.innerWidth < 768;
  }

  function prefersReducedMotion() {
    return Boolean(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function createBlueprintSvgMarkup() {
    return `
      <div class="sidi-bg-blueprint-wrap" aria-hidden="true">
        <svg class="sidi-bg-blueprint-svg" viewBox="0 0 640 400" xmlns="http://www.w3.org/2000/svg">
          <!-- Grille & emprise parcelle -->
          <rect class="sidi-bp-stroke" x="70" y="255" width="500" height="95" rx="2" />
          <line class="sidi-bp-stroke" x1="40" y1="302" x2="600" y2="302" />
          <!-- Volume RDC + R+1 contemporain cubique -->
          <rect class="sidi-bp-stroke sidi-bp-stroke--white sidi-bp-stroke--delay" x="130" y="155" width="380" height="145" />
          <rect class="sidi-bp-stroke sidi-bp-stroke--white sidi-bp-stroke--delay" x="240" y="85" width="230" height="70" />
          <!-- Véranda, brise-soleil & grandes baies -->
          <rect class="sidi-bp-stroke sidi-bp-stroke--gold sidi-bp-stroke--delay2" x="155" y="185" width="95" height="75" />
          <rect class="sidi-bp-stroke sidi-bp-stroke--gold sidi-bp-stroke--delay2" x="285" y="180" width="120" height="120" />
          <rect class="sidi-bp-stroke sidi-bp-stroke--delay2" x="265" y="105" width="140" height="32" />
          <!-- Lignes de cotes -->
          <line class="sidi-bp-stroke sidi-bp-stroke--delay2" x1="130" y1="326" x2="510" y2="326" />
        </svg>
      </div>
    `;
  }

  function createSlideNode(slide, isFirst) {
    const el = document.createElement('div');
    el.className = 'sidi-bg-slide' + (isFirst ? ' is-active' : '');
    el.setAttribute('data-bg-slide', slide.id || '');

    if (slide.type === 'svg-blueprint') {
      el.innerHTML = createBlueprintSvgMarkup();
      return el;
    }

    const srcDesktop = slide.srcDesktop || slide.src || '';
    const srcMobile = slide.srcMobile || srcDesktop;
    const img = document.createElement('img');
    img.alt = slide.alt || '';
    img.decoding = 'async';
    img.loading = 'eager';
    img.fetchPriority = isFirst ? 'auto' : 'low';
    if (srcMobile && srcDesktop && srcMobile !== srcDesktop) {
      img.srcset = `${srcMobile} 640w, ${srcDesktop} 1280w`;
      img.sizes = '100vw';
    }
    img.src = isLowBandwidthOrMobile() ? srcMobile : srcDesktop;
    el.appendChild(img);
    return el;
  }

  async function loadConfig(configUrl) {
    if (global.__SIDICAM_BG_CONFIG__) return global.__SIDICAM_BG_CONFIG__;
    try {
      const res = await fetch(configUrl || 'background.config.json', { cache: 'default' });
      if (res.ok) {
        const json = await res.json();
        global.__SIDICAM_BG_CONFIG__ = json;
        return json;
      }
    } catch (_) {}
    return DEFAULT_CONFIG;
  }

  function createAnimatedBackground(options) {
    const opts = options || {};
    let timer = null;
    let currentIdx = 0;
    let slides = [];
    let slideNodes = [];
    let layerEl = null;
    let indexEl = null;
    let destroyed = false;

    async function init() {
      if (global.SIDICAM_BG_ENABLED === false) return null;
      const cfg = await loadConfig(opts.configUrl);
      if (!cfg || cfg.enabled === false) return null;
      const bgCfg = cfg.animatedBackground || DEFAULT_CONFIG.animatedBackground;
      if (bgCfg.enabled === false) return null;

      const allSlides = Array.isArray(bgCfg.slides) ? bgCfg.slides : [];
      if (allSlides.length === 0) return null;

      const lowBw = isLowBandwidthOrMobile();
      const maxLow = Number(bgCfg.maxSlidesOnLowBandwidth) || allSlides.length;
      slides = lowBw ? allSlides.slice(0, maxLow) : allSlides;

      layerEl = document.createElement('div');
      layerEl.id = 'sidiAnimatedBg';
      layerEl.className = 'sidi-bg-layer';
      layerEl.setAttribute('aria-hidden', 'true');

      const slidesWrap = document.createElement('div');
      slidesWrap.className = 'sidi-bg-slides';

      slideNodes = slides.map((s, idx) => {
        const node = createSlideNode(s, idx === 0);
        slidesWrap.appendChild(node);
        return node;
      });
      layerEl.appendChild(slidesWrap);

      const scrim = document.createElement('div');
      scrim.className = 'sidi-bg-scrim';
      layerEl.appendChild(scrim);

      if (bgCfg.showDecorativeGrid !== false && !lowBw) {
        const grid = document.createElement('div');
        grid.className = 'sidi-bg-grid';
        layerEl.appendChild(grid);
      }

      if (bgCfg.showReticle !== false && !lowBw) {
        const reticle = document.createElement('div');
        reticle.className = 'sidi-bg-reticle';
        layerEl.appendChild(reticle);
      }

      indexEl = document.createElement('div');
      indexEl.className = 'sidi-bg-index';
      indexEl.textContent = slides[0].indexLabel || '01';
      layerEl.appendChild(indexEl);

      document.documentElement.classList.add('has-sidi-bg');
      document.body.classList.add('has-sidi-bg');
      document.body.insertBefore(layerEl, document.body.firstChild);

      if (!prefersReducedMotion() && slides.length > 1) {
        startRotation(Number(bgCfg.slideIntervalMs) || 6500);
        document.addEventListener('visibilitychange', handleVisibility);
      }
      return layerEl;
    }

    function showSlide(nextIdx) {
      if (!slideNodes.length || destroyed) return;
      slideNodes[currentIdx]?.classList.remove('is-active');
      currentIdx = (nextIdx + slideNodes.length) % slideNodes.length;
      slideNodes[currentIdx]?.classList.add('is-active');
      if (indexEl) {
        indexEl.textContent = slides[currentIdx].indexLabel || String(currentIdx + 1).padStart(2, '0');
      }
    }

    function startRotation(intervalMs) {
      stopRotation();
      if (document.hidden || prefersReducedMotion() || slideNodes.length <= 1) return;
      timer = global.setInterval(() => {
        showSlide(currentIdx + 1);
      }, intervalMs);
    }

    function stopRotation() {
      if (timer) {
        global.clearInterval(timer);
        timer = null;
      }
    }

    function handleVisibility() {
      if (!layerEl) return;
      if (document.hidden) {
        layerEl.classList.add('is-paused');
        stopRotation();
      } else {
        layerEl.classList.remove('is-paused');
        const cfg = global.__SIDICAM_BG_CONFIG__;
        const interval = (cfg && cfg.animatedBackground && cfg.animatedBackground.slideIntervalMs) || 6500;
        startRotation(interval);
      }
    }

    function destroy() {
      destroyed = true;
      stopRotation();
      document.removeEventListener('visibilitychange', handleVisibility);
      document.documentElement.classList.remove('has-sidi-bg');
      document.body.classList.remove('has-sidi-bg');
      if (layerEl && layerEl.parentNode) layerEl.parentNode.removeChild(layerEl);
    }

    return { init, destroy, showSlide };
  }

  global.SIDICAM_ANIMATED_BG = {
    create: createAnimatedBackground,
    loadConfig,
  };

  function bootAfterContent() {
    const instance = createAnimatedBackground();
    const run = () => instance.init();
    if ('requestIdleCallback' in global) {
      global.requestIdleCallback(run, { timeout: 600 });
    } else {
      global.setTimeout(run, 120);
    }
    global.SIDICAM_ANIMATED_BG.instance = instance;
  }

  if (document.readyState === 'complete') {
    bootAfterContent();
  } else {
    global.addEventListener('load', bootAfterContent, { once: true });
  }
})(window);
