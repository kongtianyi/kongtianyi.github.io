(() => {
  const desk = document.querySelector('.desk');
  const part = selector => desk.querySelector(selector);
  const pet = part('.pet-cat');
  const meow = part('.cat-voice');
  const cat = part('#tabby');
  const back = part('.back');
  const tail = part('.tail');
  const far = part('.paw-far');
  const near = part('.paw-near');
  const face = part('.face');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  // Integer poses on the drawing's 174 × 100 grid. Extend the paws one at a
  // time, then let the head follow. Only the tail swings past the right edge.
  //               face x,y   expression  far paw   near paw   back y  tail
  const lift    = [58,  3,   'bright',   58,  8,   73, 10,     0,    'low'];
  const tuck    = [59,  1,   'squint',   57,  9,   74, 10,    -1,    'swing'];
  const reach   = [57,  3,   'squint',   54, 12,   74, 11,    -2,    'out'];
  const bow     = [55,  5,   'squint',   52, 14,   73, 14,    -3,    'level'];
  const arch    = [54,  7,   'squint',   51, 15,   73, 17,    -5,    'up'];
  const stretch = [53,  8,   'squint',   50, 16,   72, 18,    -6,    'up'];
  const yawn    = [53,  9,   'yawn',     50, 16,   72, 18,    -6,    'up'];
  const settle  = [57,  5,   'squint',   57,  9,   73, 11,     0,    'low'];
  const sequence = [
    [lift, 220], [tuck, 140], [reach, 115], [bow, 95], [arch, 100],
    [stretch, 180], [yawn, 650], [stretch, 320], [arch, 135], [bow, 120],
    [reach, 120], [tuck, 105], [lift, 210], [settle, 180]
  ];

  function pose([x, y, eyes, lx, ly, rx, ry, dy, curl]) {
    const move = (node, x, y) => node.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
    move(face, x, y);
    move(back, 0, dy);
    move(far, lx, ly);
    move(near, rx, ry);
    face.setAttribute('href', '#tabby-' + eyes);
    tail.setAttribute('href', '#tabby-' + curl + '-tail');
  }

  let timer;
  let visible = true;
  let first = true;
  function look(awake) {
    desk.toggleAttribute('data-awake', awake);
    cat.setAttribute('href', awake ? '#cat-peek' : '#cat-nap');
  }

  function rest() {
    clearTimeout(timer);
    look(false);
    desk.removeAttribute('data-peek');
    desk.removeAttribute('data-stretch');
    const paused = document.hidden || !visible;
    desk.toggleAttribute('data-paused', paused);
    if (!paused && !reduced.matches) {
      timer = setTimeout(wake, first ? 4800 : 24000 + Math.random() * 12000);
    }
  }

  function wake() {
    if (desk.hasAttribute('data-awake')) return;
    clearTimeout(timer);
    first = false;
    look(true);
    desk.removeAttribute('data-peek');
    if (reduced.matches) {
      timer = setTimeout(rest, 1300);
      return;
    }
    function play(frame) {
      if (frame === sequence.length) return rest();
      const [drawing, duration] = sequence[frame];
      pose(drawing);
      if (!frame) desk.setAttribute('data-stretch', '');
      timer = setTimeout(() => play(frame + 1), duration);
    }
    timer = setTimeout(() => play(0), 240);
  }

  pet.hidden = false;
  pet.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse' && !reduced.matches && !desk.hasAttribute('data-awake')) {
      cat.setAttribute('href', '#cat-peek');
      desk.setAttribute('data-peek', '');
    }
  });
  pet.addEventListener('pointerleave', () => {
    desk.removeAttribute('data-peek');
    if (!desk.hasAttribute('data-awake')) look(false);
  });
  // Let the screen finish its response even if the automatic stretch just ended.
  let response;
  pet.addEventListener('click', () => {
    wake();
    // Only a deliberate tap should make a sound. Let the current meow finish.
    if (meow?.paused) meow.play().catch(() => {});
    desk.setAttribute('data-pet', '');
    clearTimeout(response);
    response = setTimeout(() => desk.removeAttribute('data-pet'), reduced.matches ? 1300 : 2750);
  });
  document.addEventListener('visibilitychange', rest);
  reduced.addEventListener('change', rest);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (visible === entry.isIntersecting) return;
      visible = entry.isIntersecting;
      rest();
    }).observe(desk);
  }
  rest();
})();
