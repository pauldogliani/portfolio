/* Native navigation, accessible animations and optional page interactions. */
(() => {
  'use strict';
  const root = document.documentElement;
  const header = document.querySelector('.site-header');
  const menu = document.querySelector('.menu-toggle');
  const progress = document.querySelector('.reading-progress span');
  const hero = document.querySelector('.hero');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Normal page links work without JavaScript. Reveal content as it enters view.
  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    root.classList.add('js');
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: .05, rootMargin: '0px 0px 0px 0px' });
    document.querySelectorAll('.reveal').forEach(element => {
      if (element.getBoundingClientRect().top < window.innerHeight * .96)
        element.classList.add('visible');
      else observer.observe(element);
    });
  }
  let framePending = false;
  function drawScroll() {
    framePending = false;
    const y = window.scrollY || 0;
    const max = root.scrollHeight - window.innerHeight;
    if (progress) progress.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
    if (header && !header.classList.contains('inner-header'))
      header.classList.toggle('is-scrolled', y > 30);
    if (hero && !reduceMotion.matches && hero.getBoundingClientRect().bottom > 0)
      hero.style.setProperty('--hero-offset', Math.min(y * .15, 115) + 'px');
    if (!reduceMotion.matches)
      root.style.setProperty('--decor-offset', Math.min(y * .07, 60) + 'px');
  }
  function scheduleScroll() {
    if (!framePending) {
      framePending = true;
      requestAnimationFrame(drawScroll);
    }
  }
  window.addEventListener('scroll', scheduleScroll, { passive: true });
  window.addEventListener('resize', scheduleScroll, { passive: true });
  window.addEventListener('load', scheduleScroll);
  scheduleScroll();

  // A small, controlled pointer parallax on the project illustrations.
  if (!reduceMotion.matches && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.querySelectorAll('.project-visual').forEach(visual => {
      visual.addEventListener('pointermove', event => {
        const bounds = visual.getBoundingClientRect();
        visual.style.setProperty('--art-x', ((event.clientX - bounds.left) / bounds.width - .5) * 7 + 'px');
        visual.style.setProperty('--art-y', ((event.clientY - bounds.top) / bounds.height - .5) * 7 + 'px');
      });
      visual.addEventListener('pointerleave', () => {
        visual.style.setProperty('--art-x', '0px');
        visual.style.setProperty('--art-y', '0px');
      });
    });
  }

  // Parcours: animate only the part already reached. The upcoming internship
  // stays dashed, so the drawing reflects the actual status of the studies.
  const journey = document.getElementById('journey-route');
  const completedRoute = document.getElementById('journey-completed-route');
  const progressMarker = document.getElementById('journey-progress-marker');
  if (journey && completedRoute && progressMarker && typeof completedRoute.getTotalLength === 'function') {
    const length = completedRoute.getTotalLength();
    function renderProgress(fraction) {
      const distance = length * Math.max(0, Math.min(1, fraction));
      completedRoute.style.strokeDasharray = String(length);
      completedRoute.style.strokeDashoffset = String(length - distance);
      const point = completedRoute.getPointAtLength(distance);
      progressMarker.setAttribute('transform', 'translate(' + point.x + ' ' + point.y + ')');
    }
    function animateProgress() {
      if (reduceMotion.matches) {
        renderProgress(1);
        return;
      }
      let started;
      function tick(now) {
        if (started === undefined) started = now;
        const t = Math.min(1, (now - started) / 2000);
        renderProgress(1 - Math.pow(1 - t, 3));
        if (t < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }
    if (reduceMotion.matches) renderProgress(1);
    else {
      renderProgress(0);
      if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver(entries => {
          if (entries.some(entry => entry.isIntersecting)) {
            observer.disconnect();
            animateProgress();
          }
        }, { threshold: .18 });
        observer.observe(journey);
      } else animateProgress();
    }
  }

  // Mobile navigation.
  if (header && menu) {
    function closeMenu() {
      header.classList.remove('menu-open');
      menu.setAttribute('aria-expanded', 'false');
      menu.setAttribute('aria-label', 'Ouvrir le menu');
    }
    menu.addEventListener('click', () => {
      const opening = !header.classList.contains('menu-open');
      header.classList.toggle('menu-open', opening);
      menu.setAttribute('aria-expanded', String(opening));
      menu.setAttribute('aria-label', opening ? 'Fermer le menu' : 'Ouvrir le menu');
    });
    header.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
    document.addEventListener('click', event => {
      if (header.classList.contains('menu-open') && !header.contains(event.target)) closeMenu();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && header.classList.contains('menu-open')) {
        closeMenu();
        menu.focus();
      }
    });
    const desktop = window.matchMedia('(min-width: 801px)');
    if (desktop.addEventListener) desktop.addEventListener('change', event => {
      if (event.matches) closeMenu();
    });
  }

  // Only the Projects page has study dialogs.
  const dialog = document.getElementById('case-dialog');
  if (dialog) {
    const content = document.getElementById('case-content');
    const index = document.getElementById('case-index');
    const close = document.getElementById('close-case');
    let trigger = null;
    function afterClose() {
      document.body.classList.remove('dialog-open');
      if (trigger) trigger.focus({ preventScroll: true });
    }
    function dismiss() {
      if (typeof dialog.close === 'function') dialog.close();
      else { dialog.removeAttribute('open'); afterClose(); }
    }
    document.querySelectorAll('[data-open]').forEach(button => {
      button.addEventListener('click', () => {
        const key = button.dataset.open;
        const template = document.getElementById('case-' + key);
        if (!template) return;
        trigger = button;
        content.replaceChildren(template.content.cloneNode(true));
        index.textContent = 'PROJET / ' + (key === 'reseau' ? '01' : '02');
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
        document.body.classList.add('dialog-open');
        dialog.scrollTop = 0;
        close.focus({ preventScroll: true });
      });
    });
    close.addEventListener('click', dismiss);
    dialog.addEventListener('close', afterClose);
    dialog.addEventListener('click', event => { if (event.target === dialog) dismiss(); });
  }

  // Contact page only. Local-file fallback when Clipboard API is unavailable.
  const copy = document.getElementById('copy-email');
  const email = document.getElementById('email-address');
  const status = document.getElementById('copy-status');
  if (copy && email && status) {
    let resetTimer;
    copy.addEventListener('click', async () => {
      const address = email.textContent.trim();
      let success = false;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(address);
          success = true;
        }
      } catch (_) {}
      if (!success) {
        const field = document.createElement('textarea');
        field.value = address;
        field.setAttribute('readonly', '');
        field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
        document.body.appendChild(field);
        field.select();
        try { success = document.execCommand('copy'); } catch (_) {}
        field.remove();
        copy.focus({ preventScroll: true });
      }
      window.clearTimeout(resetTimer);
      if (success) {
        copy.classList.add('copied');
        copy.querySelector('span').textContent = 'Copié !';
        status.textContent = 'Adresse e-mail copiée.';
        resetTimer = window.setTimeout(() => {
          copy.classList.remove('copied');
          copy.querySelector('span').textContent = 'Copier';
          status.textContent = '';
        }, 3500);
      } else {
        const range = document.createRange();
        range.selectNodeContents(email);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        status.textContent = 'Adresse sélectionnée : utilisez Ctrl+C ou la commande Copier.';
      }
    });
  }
})();
