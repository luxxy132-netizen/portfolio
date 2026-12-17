// 한수정 포트폴리오: 아이콘, 메뉴, 첫 화면 등장, 도표가 화면에 들어올 때 한 번 움직이기, 도표 툴팁
(() => {
  const root = document.documentElement;

  // 아이콘 (Lucide). 불러오기에 실패해도 글자는 그대로 읽힌다
  if (window.lucide) window.lucide.createIcons({ attrs: { 'aria-hidden': 'true' } });
  // 저니맵 표정: 선 아이콘의 점 같은 눈을 진한 동그라미로 채운다
  document.querySelectorAll('.jm-face svg').forEach((svg) => {
    svg.querySelectorAll('line, path').forEach((el) => {
      const b = el.getBBox();
      if (b.width > 0.6 || b.height > 0.6) return;
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('cx', b.x + b.width / 2); c.setAttribute('cy', b.y + b.height / 2);
      c.setAttribute('r', '1.9'); c.setAttribute('fill', 'currentColor'); c.setAttribute('stroke', 'none');
      el.replaceWith(c);
    });
  });

  // 첫 화면은 불러온 뒤 한 번 등장
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('is-loading')));

  // 모바일 메뉴
  const nav = document.getElementById('nav');
  const toggle = nav && nav.querySelector('.nav__toggle');
  if (toggle) {
    const set = (open) => {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    };
    toggle.addEventListener('click', () => set(!nav.classList.contains('is-open')));
    nav.querySelectorAll('.nav__links a').forEach((a) => a.addEventListener('click', () => set(false)));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
  }

  // 리텐션 100칸: 2칸만 빨강
  document.querySelectorAll('.dots').forEach((box) => {
    const frag = document.createDocumentFragment();
    for (let k = 0; k < 100; k++) {
      const i = document.createElement('i');
      i.style.setProperty('--k', k);
      if (k < 2) i.className = 'on';
      frag.appendChild(i);
    }
    box.appendChild(frag);
  });

  // 도표: 화면에 35% 들어오면 .in 을 붙이고 다시는 떼지 않는다
  const targets = document.querySelectorAll('[data-in]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('in'));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.35 });
    targets.forEach((el) => io.observe(el));
  }

  // 도표 툴팁: 마우스를 올리면 값, 키보드로도 읽힌다
  const tip = document.getElementById('tip');
  if (tip) {
    const show = (el) => {
      const r = el.getBoundingClientRect();
      tip.textContent = el.dataset.tip;
      tip.style.left = r.left + r.width / 2 + 'px';
      tip.style.top = r.top + 'px';
      tip.classList.add('on');
    };
    const hide = () => tip.classList.remove('on');
    document.querySelectorAll('[data-tip]').forEach((el) => {
      el.setAttribute('tabindex', '0');
      if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', el.dataset.tip);
      el.addEventListener('mouseenter', () => show(el));
      el.addEventListener('mouseleave', hide);
      el.addEventListener('focus', () => show(el));
      el.addEventListener('blur', hide);
    });
    window.addEventListener('scroll', hide, { passive: true });
  }
})();

