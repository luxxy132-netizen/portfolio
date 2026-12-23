// 운영판에서 새로 짠 장들의 움직임. 화면에 들어올 때 한 번만, 읽는 순서대로 나온다
// 스크립트가 없거나 인쇄할 때는 전부 그냥 보인다 (.mo 는 여기서만 붙인다)
(() => {
  if (!('IntersectionObserver' in window) || !Element.prototype.animate) return;
  const OUT = 'cubic-bezier(.23, 1, .32, 1)', INOUT = 'cubic-bezier(.77, 0, .175, 1)';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stacked = matchMedia('(max-width: 1100px)').matches; // 칸이 세로로 쌓이는 폭
  const phone = matchMedia('(max-width: 820px)').matches;

  const FULL = 'inset(0 0 0 0)', RIGHT = 'inset(0 100% 0 0)', DOWN = 'inset(0 0 100% 0)';
  const kinds = {
    rise: [{ opacity: 0, translate: '0 12px' }, 500, OUT],
    arrow: [{ opacity: 0, translate: stacked ? '0 -8px' : '-8px 0' }, 350, OUT],
    pop: [{ opacity: 0, scale: '.92' }, 420, OUT],
    drop: [{ opacity: 0, translate: '0 -18px' }, 420, OUT],
    shot: [{ clipPath: DOWN }, 800, INOUT],
    line: [{ clipPath: RIGHT }, 750, INOUT],
    flow: [{ clipPath: phone ? DOWN : RIGHT }, 1000, INOUT],
    fill: [{ clipPath: 'inset(0 88% 0 0 round 16px)' }, 1100, OUT],
    mark: [{ backgroundColor: 'transparent' }, 400, 'ease'],
  };

  // [묶음, [[대상, 움직임, 시작(ms), 간격(ms)], …], 폰에서도 묶음째로 볼지]
  // 묶음 자체를 잘라 보여 주는 장은 안쪽 칸이 따로 감지되지 않으므로 묶음째로 본다
  const plan = [
    ['.o-idx', [['.shot img', 'shot', 0, 90]]],
    // 운영 프로세스: 선이 접수에서 공지까지 그어지고 단계가 따라 나온다
    ['.o-flow', [[':scope', 'flow', 0, 0], ['li', 'rise', 120, 110]], true],
    ['.o-two', [[':scope > div', 'rise', 0, 80]]],
    ['.o-log', [['span', 'rise', 0, 50]]],
    // VOC 반영: 접수 → 판단(코인이 쌓인다) → 반영
    ['.o-case', [
      [':scope > :nth-child(1)', 'rise', 0, 0], [':scope > :nth-child(2)', 'arrow', 220, 0],
      [':scope > :nth-child(3)', 'rise', 320, 0], ['.o-coin img', 'drop', 440, 80],
      [':scope > :nth-child(4)', 'arrow', 760, 0], [':scope > :nth-child(5)', 'rise', 860, 0]]],
    ['.o-ref', [['img', 'rise', 0, 0]]],
    ['.o-sum', [['.g4 > div', 'pop', 0, 60], ['.panel li', 'rise', 160, 80]]],
    // 경쟁작: 막대가 자라고 숫자가 붙는다
    ['.o-cmp', [['.b i', 'line', 0, 80], ['.b span', 'rise', 420, 80]]],
    ['.o-chain', [[':scope > :not(b)', 'arrow', 0, 90]]],
    ['.o-ab', [[':scope > div', 'rise', 0, 160]]],
    ['.o-wk', [
      [':scope > :first-child', 'rise', 0, 0], ['.bar i:first-child', 'line', 120, 0], ['.bar span', 'rise', 480, 0],
      ['.bar i:last-child', 'line', 520, 0], [':scope > :last-child', 'rise', 1000, 0]]],
    // 숏츠 결과: 업로드, 조회 다음에 한 박자 쉬고 이탈
    ['.o-fun', [['.media a', 'rise', 0, 70], ['.fn > div:not(.out)', 'rise', 160, 120], ['.fn .out', 'rise', 700, 0]]],
    // 채널 실험: 영상 하나가 세 채널로 갈라졌다가 게임으로 모인다
    ['.o-ch', [
      [':scope > :nth-child(1)', 'rise', 0, 0], [':scope > :nth-child(2)', 'arrow', 180, 0], ['.lanes li', 'arrow', 280, 70],
      [':scope > :nth-child(4)', 'arrow', 580, 0], ['.goal', 'pop', 680, 0]]],
    ['.o-days', [['li', 'rise', 0, 30], ['.k', 'mark', 620, 120]]],
    // 다음 과제: 유저가 지나가는 길을 따라간다
    ['.o-road .pics', [
      ['.c1', 'rise', 0, 0], ['.ar:nth-of-type(1)', 'arrow', 160, 0], ['.c2', 'rise', 240, 0], ['.ar:nth-of-type(2)', 'arrow', 400, 0],
      ['.c3', 'rise', 480, 0], ['.gg i', 'fill', 620, 0], ['.ar:nth-of-type(3)', 'arrow', 640, 0], ['.c4', 'rise', 720, 0]]],
    ['.o-ai', [['ol li', 'rise', 0, 70]]],
    ['.o-vid', [['.vd', 'rise', 0, 60]]],
    ['.o-card', [['img', 'pop', 0, 60]]],
    ['.o-club', [['.cb', 'rise', 0, 90]]],
  ];

  const play = (el, kind, delay) => {
    const [from, duration, easing] = kinds[kind];
    el.classList.remove('mo');
    if (reduce) el.animate([{ opacity: 0 }, {}], { duration: 200, easing: 'ease' });
    else el.animate([from, from.clipPath ? { clipPath: from.clipPath.includes('round') ? 'inset(0 0 0 0 round 16px)' : FULL } : {}],
      { duration, easing, delay, fill: 'backwards' });
  };

  const jobs = new Map();
  const io = new IntersectionObserver((entries) => {
    let n = 0;
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      // 넓은 화면은 정해 둔 순서대로, 쌓인 화면은 함께 들어온 것끼리만 짧게 어긋나게
      const list = jobs.get(en.target);
      const base = stacked ? n++ * 50 : 0;
      list.forEach(([el, kind, at]) => play(el, kind, base + at));
    });
  }, { rootMargin: stacked ? '0px 0px -12% 0px' : '0px 0px -25% 0px' });

  plan.forEach(([group, parts, whole]) => document.querySelectorAll(group).forEach((box) => {
    parts.forEach(([sel, kind, start, step]) => {
      const els = sel === ':scope' ? [box] : box.querySelectorAll(sel);
      els.forEach((el, i) => {
        if (!(kind === 'mark')) el.classList.add('mo');
        const each = stacked && !whole;
        const key = each ? el : box;
        const at = each ? (kind === 'mark' ? 300 : 0) : start + i * step;
        if (!jobs.has(key)) { jobs.set(key, []); io.observe(key); }
        jobs.get(key).push([el, kind, at]);
      });
    });
  }));
})();
