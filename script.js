// Frontlines Foundation — static site interactions
// 1) Scroll-triggered reveal animations (several playful variants)
// 2) Count-up animation for stat numbers
// 3) Sticky header shadow on scroll
// 4) Mobile nav toggle
// 5) Person-card profile modal (Who We Are page)
// 6) Contact form (no backend — shows an inline confirmation)

document.addEventListener('DOMContentLoaded', () => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Scroll reveal (fade-up, slide, tilt, pop, underline…) ---------- */
  const revealSelector = '.reveal, .reveal-scale, .reveal-left, .reveal-right, .reveal-rotate, .reveal-pop, .reveal-underline';
  const revealEls = document.querySelectorAll(revealSelector);

  /* ---------- Count-up numbers ---------- */
  // Elements like <p class="count-up reveal-pop">36k+</p> get their leading
  // number animated from 0 up to the target when they scroll into view.
  const countEls = document.querySelectorAll('.count-up');
  countEls.forEach((el) => {
    const raw = el.textContent.trim();
    const match = raw.match(/^([\d,.]+)(.*)$/);
    if (!match) return;
    el.dataset.target = match[1].replace(/,/g, '');
    el.dataset.suffix = match[2] || '';
    if (!prefersReducedMotion) {
      el.textContent = `0${el.dataset.suffix}`;
    }
  });

  function animateCount(el) {
    const target = parseFloat(el.dataset.target);
    if (Number.isNaN(target) || prefersReducedMotion) return;
    const suffix = el.dataset.suffix || '';
    const duration = 1300;
    const start = performance.now();

    function tick(now) {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3); // easeOutCubic
      const value = Math.round(target * eased);
      el.textContent = `${value}${suffix}`;
      if (t < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  // Count-up numbers live inside a reveal-pop wrapper, not on a reveal class
  // themselves, so they need to be watched in their own right — otherwise the
  // observer only ever sees the wrapper and animateCount() never fires.
  const observedEls = new Set([...revealEls, ...countEls]);

  if ('IntersectionObserver' in window && observedEls.size) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            if (entry.target.classList.contains('count-up')) {
              animateCount(entry.target);
            }
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: '0px 0px -40px 0px' }
    );

    observedEls.forEach((el) => {
      // Stagger items that share a parent grid (news cards, stat tiles, pills)
      const delay = el.dataset.delay || 0;
      el.style.setProperty('--reveal-delay', `${delay}ms`);
      observer.observe(el);
    });
  } else {
    // No IntersectionObserver support (or reduced motion) — just show everything
    revealEls.forEach((el) => el.classList.add('is-visible'));
    countEls.forEach((el) => {
      el.textContent = `${el.dataset.target}${el.dataset.suffix}`;
    });
  }

  /* ---------- Header: inset floating pill at top, full-bleed bar on scroll ---------- */
  const header = document.getElementById('site-header');
  const headerInner = document.getElementById('site-header-inner');

  // At the very top: header sits inset from the viewport edges with rounded
  // corners and a translucent, blurred background (the "floating card" look).
  const TOP_HEADER_CLASSES = ['pt-3', 'px-3', 'md:pt-4', 'md:px-4'];
  const TOP_INNER_CLASSES = ['rounded-2xl', 'bg-cream-50/85', 'backdrop-blur-md', 'shadow-sm', 'ring-1', 'ring-ink/10'];

  // Once scrolled: header snaps to a solid, full-width, square-cornered bar.
  const SCROLLED_HEADER_CLASSES = ['pt-0', 'px-0'];
  const SCROLLED_INNER_CLASSES = ['rounded-none', 'bg-cream-50/95', 'backdrop-blur', 'shadow-md'];

  const onScroll = () => {
    if (!header || !headerInner) return;
    const scrolled = window.scrollY > 8;
    header.classList.remove(...(scrolled ? TOP_HEADER_CLASSES : SCROLLED_HEADER_CLASSES));
    header.classList.add(...(scrolled ? SCROLLED_HEADER_CLASSES : TOP_HEADER_CLASSES));
    headerInner.classList.remove(...(scrolled ? TOP_INNER_CLASSES : SCROLLED_INNER_CLASSES));
    headerInner.classList.add(...(scrolled ? SCROLLED_INNER_CLASSES : TOP_INNER_CLASSES));
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile nav toggle ---------- */
  const menuBtn = document.getElementById('menu-toggle');
  const mobileNav = document.getElementById('mobile-nav');
  if (menuBtn && mobileNav) {
    menuBtn.addEventListener('click', () => {
      const isOpen = mobileNav.classList.toggle('flex');
      mobileNav.classList.toggle('hidden');
      menuBtn.setAttribute('aria-expanded', String(isOpen));
    });

    mobileNav.querySelectorAll('a, button').forEach((el) => {
      el.addEventListener('click', () => {
        mobileNav.classList.add('hidden');
        mobileNav.classList.remove('flex');
        menuBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* ---------- Person-card profile modal ---------- */
  const modal = document.getElementById('profile-modal');
  const personCards = document.querySelectorAll('.person-card');

  if (modal && personCards.length) {
    const panel = modal.querySelector('.modal-panel');
    const nameEl = modal.querySelector('[data-field="name"]');
    const titleEl = modal.querySelector('[data-field="title"]');
    const bioEl = modal.querySelector('[data-field="bio"]');
    const linkedinEl = modal.querySelector('[data-field="linkedin"]');
    const emailEl = modal.querySelector('[data-field="email"]');
    const closeBtn = modal.querySelector('[data-modal-close]');
    let lastFocused = null;
    let closeTimer = null;

    function openModal(card) {
      clearTimeout(closeTimer);
      lastFocused = document.activeElement;
      nameEl.textContent = card.dataset.name || '';
      titleEl.textContent = card.dataset.title || '';
      bioEl.textContent = card.dataset.bio || '';
      linkedinEl.href = card.dataset.linkedin || '#';
      emailEl.href = card.dataset.email ? `mailto:${card.dataset.email}` : '#';
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      document.body.classList.add('overflow-hidden');
      requestAnimationFrame(() => modal.classList.add('is-open'));
      document.addEventListener('keydown', onKeydown);
      closeBtn.focus();
    }

    function closeModal() {
      modal.classList.remove('is-open');
      document.body.classList.remove('overflow-hidden');
      document.removeEventListener('keydown', onKeydown);
      closeTimer = setTimeout(() => {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        if (lastFocused) lastFocused.focus();
      }, prefersReducedMotion ? 0 : 300);
    }

    function onKeydown(e) {
      if (e.key === 'Escape') closeModal();
    }

    personCards.forEach((card) => {
      card.addEventListener('click', () => openModal(card));
    });

    modal.addEventListener('click', (e) => {
      if (!panel.contains(e.target)) closeModal();
    });
    closeBtn.addEventListener('click', closeModal);
  }

  /* ---------- Contact form ---------- */
  // Static site, no backend: submitting just resets the form and shows a
  // friendly inline confirmation instead of actually sending anything.
  const contactForm = document.getElementById('contact-form');
  if (contactForm) {
    const successEl = document.getElementById('form-success');
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      contactForm.reset();
      if (successEl) {
        successEl.classList.remove('hidden');
        requestAnimationFrame(() => successEl.classList.add('is-visible'));
      }
    });
  }
});
