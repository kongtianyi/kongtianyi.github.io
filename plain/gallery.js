(() => {
  const article = document.currentScript.closest('article');
  const prose = article.querySelector('.prose');
  const defaultColumns = document.currentScript.hasAttribute('data-single') ? 1 : null;
  const viewer = article.querySelector('.photo-viewer');
  if (!prose || !viewer.showModal) return;

  // Markdown may produce separate paragraphs or a single paragraph with line breaks.
  // Leave links, captions, inline images and custom layouts to the author.
  function standaloneImages(p) {
    if (p.tagName !== 'P' || p.attributes.length || p.textContent.trim()) return [];
    const images = [];
    for (const child of p.children) {
      if (child.tagName === 'BR') continue;
      if (child.tagName !== 'IMG' || !child.getAttribute('src') ||
          child.matches('[class], [style], [usemap], [hidden], [onclick]')) return [];
      images.push(child);
    }
    return images;
  }

  // A standalone <!-- gallery: 2 --> starts a new run, even between adjacent photos.
  const runs = [];
  let columns = defaultColumns;
  let run;
  for (const p of prose.childNodes) {
    if (p.nodeType === Node.COMMENT_NODE) {
      const marker = p.data.trim().match(/^gallery:\s*([123])$/);
      if (marker) {
        columns = Number(marker[1]);
        run = null;
      }
      continue;
    }
    if (p.nodeType === Node.TEXT_NODE && !p.textContent.trim()) continue;
    const images = standaloneImages(p);
    if (!images.length) {
      run = null;
      columns = defaultColumns;
      continue;
    }
    if (!run) {
      run = { paragraphs: [], images: [], columns };
      runs.push(run);
    }
    run.paragraphs.push(p);
    run.images.push(...images);
  }
  if (!runs.length) return;

  const photos = runs.flatMap(item => item.images);
  const narrow = matchMedia('(max-width: 600px)');
  function photoTile(image) {
    const name = image.title.trim();
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'photo';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-label', '查看大图，' + (image.alt || name || '图片 ' + (photos.indexOf(image) + 1)));
    button.append(image);
    button.addEventListener('click', () => openPhoto(image));
    if (!name) return button;

    // Keep the caption outside the zoom button so it remains selectable.
    const figure = document.createElement('figure');
    figure.className = 'named-photo';
    const caption = document.createElement('figcaption');
    caption.textContent = name;
    figure.append(button, caption);
    return figure;
  }

  for (const { paragraphs, images, columns } of runs) {
    if (images.length === 1) {
      const tile = photoTile(images[0]);
      if (tile.matches('figure')) paragraphs[0].replaceWith(tile);
      else paragraphs[0].replaceChildren(tile);
      continue;
    }
    const group = document.createElement('div');
    group.className = 'photo-group';
    paragraphs[0].before(group);
    const tiles = images.map(image => {
      const tile = photoTile(image);
      // Proportional flex widths give every image the same height without cropping.
      // Wait for lazy images in place, without fetching them a second time.
      function measure() {
        const w = image.naturalWidth || Number(image.getAttribute('width'));
        const h = image.naturalHeight || Number(image.getAttribute('height'));
        if (w && h) tile.style.setProperty('--ratio', w / h);
      }
      image.addEventListener('load', measure, { once: true });
      measure();
      return tile;
    });
    paragraphs.forEach(p => p.remove());
    function arrange() {
      const count = columns ?? (narrow.matches ? 2 : 3);
      const rows = [];
      for (let i = 0; i < tiles.length; i += count) {
        const row = document.createElement('div');
        row.className = 'photo-row';
        row.append(...tiles.slice(i, i + count));
        rows.push(row);
      }
      group.replaceChildren(...rows);
    }
    arrange();
    if (!columns && tiles.length > 2) narrow.addEventListener('change', arrange);
  }

  const full = viewer.querySelector('img');
  let index;
  function show(position) {
    index = (position + photos.length) % photos.length;
    const image = photos[index];
    full.alt = image.alt;
    full.src = image.currentSrc || image.src;
    viewer.querySelector('output').textContent = (index + 1) + ' / ' + photos.length;
    viewer.querySelector('p').textContent = image.title.trim() || image.alt;
  }
  function openPhoto(image) {
    show(photos.indexOf(image));
    viewer.showModal();
  }
  for (const button of viewer.querySelectorAll('[data-step]')) {
    button.hidden = photos.length === 1;
    button.addEventListener('click', () => show(index + Number(button.dataset.step)));
  }
  viewer.querySelector('header button').addEventListener('click', () => viewer.close());
  viewer.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    show(index + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  let start;
  full.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  full.addEventListener('touchend', event => {
    if (!start || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) show(index + (dx < 0 ? 1 : -1));
  }, { passive: true });
  full.addEventListener('click', () => viewer.close());
})();
