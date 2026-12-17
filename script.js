/* Native navigation, accessible animations and optional page interactions. */
(() => {
  'use strict';
  const root = document.documentElement;
  const header = document.querySelector('.site-header');
  const menu = document.querySelector('.menu-toggle');
  const progress = document.querySelector('.reading-progress span');
  const hero = document.querySelector('.hero');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Normal page links work without JavaScript. Reveal content as it enters view,
  // staggering elements that arrive together.
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    root.classList.add('js');
    let batch = 0, batchTimer;
    function show(element) {
      const delay = Math.min(batch++, 5) * 90;
      element.style.setProperty('--reveal-delay', delay + 'ms');
      element.classList.add('visible');
      // Once arrived, hover transitions take over without the entry delay.
      window.setTimeout(() => {
        element.classList.add('revealed');
        element.style.removeProperty('--reveal-delay');
      }, delay + 1400);
      window.clearTimeout(batchTimer);
      batchTimer = window.setTimeout(() => { batch = 0; }, 80);
    }
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          show(entry.target);
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: .08, rootMargin: '0px 0px -6% 0px' });
    const pending = [];
    document.querySelectorAll('.reveal').forEach(element => {
      if (element.getBoundingClientRect().top < window.innerHeight * .96) pending.push(element);
      else observer.observe(element);
    });
    // Two frames so the hidden state is painted first and the entrance animates.
    requestAnimationFrame(() => requestAnimationFrame(() => pending.forEach(show)));
  }
  const heroMedia = hero && hero.querySelector('.hero-media');
  let heroScroll = 0, heroX = 0, heroY = 0;
  function moveHero() {
    if (heroMedia) heroMedia.style.transform =
      'translate3d(' + (heroX * -18).toFixed(2) + 'px,' + (heroScroll + heroY * -12).toFixed(2) + 'px,0)';
  }
  let framePending = false;
  let lastY = window.scrollY || 0;
  const photo = document.querySelector('.about-photo-bg');
  function drawScroll() {
    framePending = false;
    const y = window.scrollY || 0;
    if (header && !reduceMotion.matches) {
      const dy = y - lastY;
      if (y < 120 || dy < -6) header.classList.remove('is-hidden');
      else if (dy > 6 && !header.classList.contains('menu-open')) header.classList.add('is-hidden');
      if (Math.abs(dy) > 6 || y < 120) lastY = y;
    }
    if (photo && !reduceMotion.matches) {
      const box = photo.parentElement.getBoundingClientRect();
      if (box.bottom > 0 && box.top < window.innerHeight)
        photo.style.setProperty('--shift', ((box.top + box.height / 2 - window.innerHeight / 2) * -.12).toFixed(1) + 'px');
    }
    const max = root.scrollHeight - window.innerHeight;
    if (progress) progress.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
    if (header && !header.classList.contains('inner-header'))
      header.classList.toggle('is-scrolled', y > 30);
    if (hero && !reduceMotion.matches && hero.getBoundingClientRect().bottom > 0) {
      heroScroll = Math.min(y * .15, 115);
      moveHero();
    }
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
  if (!reduceMotion.matches && fine) {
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


  // Pointer effects (mouse / trackpad only): hero depth, card tilt and spotlight,
  // magnetic buttons. Each update is batched into one animation frame.
  if (fine && !reduceMotion.matches) {
    function onFrame(element, handler) {
      let frame = 0, last;
      element.addEventListener('pointermove', event => {
        last = event;
        if (!frame) frame = requestAnimationFrame(() => { frame = 0; handler(last, element.getBoundingClientRect()); });
      });
    }

    if (heroMedia) {
      let tx = 0, ty = 0, frame = 0;
      function ease() {
        heroX += (tx - heroX) * .08;
        heroY += (ty - heroY) * .08;
        moveHero();
        frame = Math.abs(tx - heroX) + Math.abs(ty - heroY) > .0005 ? requestAnimationFrame(ease) : 0;
      }
      hero.addEventListener('pointermove', event => {
        tx = event.clientX / window.innerWidth - .5;
        ty = event.clientY / window.innerHeight - .5;
        if (!frame) frame = requestAnimationFrame(ease);
      });
      hero.addEventListener('pointerleave', () => {
        tx = ty = 0;
        if (!frame) frame = requestAnimationFrame(ease);
      });
    }

    const tilts = [['.skill-card', 5], ['.cv-card', 4], ['.profile-card', 9]];
    for (const [selector, strength] of tilts) {
      document.querySelectorAll(selector).forEach(card => {
        onFrame(card, (event, box) => {
          const x = (event.clientX - box.left) / box.width - .5;
          const y = (event.clientY - box.top) / box.height - .5;
          card.style.setProperty('--ry', (x * strength).toFixed(2) + 'deg');
          card.style.setProperty('--rx', (-y * strength).toFixed(2) + 'deg');
        });
        card.addEventListener('pointerleave', () => {
          card.style.setProperty('--rx', '0deg');
          card.style.setProperty('--ry', '0deg');
        });
      });
    }

    document.querySelectorAll('.project-card, .skill-card').forEach(card => {
      onFrame(card, (event, box) => {
        card.style.setProperty('--sx', event.clientX - box.left + 'px');
        card.style.setProperty('--sy', event.clientY - box.top + 'px');
      });
    });

    document.querySelectorAll('.button, .nav-contact').forEach(button => {
      onFrame(button, (event, box) => {
        button.style.setProperty('--mag-x', ((event.clientX - box.left - box.width / 2) * .16).toFixed(1) + 'px');
        button.style.setProperty('--mag-y', ((event.clientY - box.top - box.height / 2) * .22).toFixed(1) + 'px');
      });
      button.addEventListener('pointerleave', () => {
        button.style.setProperty('--mag-x', '0px');
        button.style.setProperty('--mag-y', '0px');
      });
    });
  }

  // Smooth page change: fade the content out, then follow the link.
  // Only plain left-clicks on links to another page of this site.
  if (!reduceMotion.matches) {
    document.addEventListener('click', event => {
      const link = event.target.closest('a[href]');
      if (!link || event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if ((link.target && link.target !== '_self') || link.hasAttribute('download')) return;
      const url = new URL(link.href, location.href);
      if (url.protocol !== location.protocol || url.host !== location.host) return;
      if (!/(\.html?|\/)$/.test(url.pathname) || url.pathname === location.pathname) return;
      event.preventDefault();
      root.classList.add('is-leaving');
      window.setTimeout(() => { location.href = url.href; }, 260);
    });
    // Coming back with the browser's Back button restores the page from cache.
    window.addEventListener('pageshow', event => {
      if (event.persisted) root.classList.remove('is-leaving');
    });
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
    let closing = false;
    function dismiss() {
      if (closing) return;
      if (typeof dialog.close !== 'function') { dialog.removeAttribute('open'); afterClose(); return; }
      if (reduceMotion.matches) { dialog.close(); return; }
      closing = true;
      dialog.classList.add('is-closing');
      window.setTimeout(() => {
        dialog.close();
        dialog.classList.remove('is-closing');
        closing = false;
      }, 260);
    }
    dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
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
