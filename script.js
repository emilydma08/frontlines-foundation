// Frontlines Foundation — static site interactions
// 1) Scroll-triggered reveal animations (several playful variants)
// 2) Count-up animation for stat numbers
// 3) Sticky header shadow on scroll
//    (scribble underlines + highlighter marks draw in via CSS once their
//    parent reveal element gets .is-visible)
// 4) Mobile nav toggle
// 5) Person-card profile modal (Who We Are page)
// 6) Contact form (sends to Basin, then shows an inline confirmation)

document.addEventListener('DOMContentLoaded', () => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Scroll reveal (fade-up, slide, tilt, pop…) ---------- */
  const revealSelector = '.reveal, .reveal-left, .reveal-right, .reveal-pop';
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

  /* ---------- Header: soft drop shadow once the page is scrolled ---------- */
  const header = document.getElementById('site-header');
  if (header) {
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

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
    const photoEl = modal.querySelector('[data-field="photo"]');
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
      if (photoEl) {
        // Reuse the card's headshot; cards without one just hide the photo
        const cardImg = card.querySelector('img');
        photoEl.hidden = !cardImg;
        if (cardImg) photoEl.src = cardImg.src;
      }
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
  // Sends the form to Basin (the form's action URL) in the background, then
  // shows the thank-you message, or an error message if the send fails.
  const contactForm = document.getElementById('contact-form');
  if (contactForm) {
    const successEl = document.getElementById('form-success');
    const errorEl = document.getElementById('form-error');
    const submitBtn = contactForm.querySelector('[type="submit"]');

    const show = (el) => {
      if (!el) return;
      el.classList.remove('hidden');
      requestAnimationFrame(() => el.classList.add('is-visible'));
    };
    const hide = (el) => {
      if (!el) return;
      el.classList.add('hidden');
      el.classList.remove('is-visible');
    };

    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      hide(successEl);
      hide(errorEl);
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.classList.add('opacity-60');
      }
      try {
        const res = await fetch(contactForm.action, {
          method: 'POST',
          body: new FormData(contactForm),
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) throw new Error(`Form send failed (${res.status})`);
        contactForm.reset();
        show(successEl);
      } catch (err) {
        show(errorEl);
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.classList.remove('opacity-60');
        }
      }
    });
  }
});
