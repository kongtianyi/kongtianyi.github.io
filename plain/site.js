(() => {
  const asset = document.currentScript.src;
  const $ = selector => document.querySelector(selector);
  const root = document.documentElement;
  const mode = $('#mode');

  mode.setAttribute('aria-pressed', root.dataset.mode === 'dark');
  mode.addEventListener('click', () => {
    const dark = root.dataset.mode !== 'dark';
    root.dataset.mode = dark ? 'dark' : 'light';
    mode.setAttribute('aria-pressed', dark);
    try { localStorage.setItem('plain-mode', root.dataset.mode); } catch {}
  });
  const excerpts = $('#excerpts');
  if (excerpts) {
    function renderExcerpts(show) {
      root.dataset.excerpts = String(show);
      excerpts.setAttribute('aria-pressed', show);
      excerpts.textContent = show ? '隐藏摘要' : '显示摘要';
    }
    renderExcerpts(root.dataset.excerpts === 'true');
    excerpts.addEventListener('click', () => {
      renderExcerpts(root.dataset.excerpts !== 'true');
      try { localStorage.setItem('plain-excerpts', root.dataset.excerpts); } catch {}
    });
  }

  // Native pagination is preserved in the unfiltered view. Topic filters cover
  // the entire archive, including entries beyond the first page.
  const filters = $('.filters');
  if (filters) {
    const list = $('.stories');
    const recent = Array.from(list.children);
    const all = recent.concat(Array.from($('#older').content.children));
    $('#shuffle-post')?.addEventListener('click', () => {
      const post = all[Math.floor(Math.random() * all.length)];
      if (post) window.location.assign(post.querySelector('h2 a').getAttribute('href'));
    });
    const more = $('.more');
    const pager = $('.pager');
    let selected;
    function append() {
      list.append(...selected.splice(0, 10));
      more.hidden = !selected.length;
      more.querySelector('button').textContent = '再看 ' + Math.min(10, selected.length) + ' 篇 ↓';
    }
    more.querySelector('button').addEventListener('click', () => {
      const next = selected[0];
      append();
      next.querySelector('h2 a').focus({ preventScroll: true });
    });
    for (const button of filters.children) {
      button.addEventListener('click', () => {
        const scope = button.dataset.scope;
        for (const item of filters.children) item.setAttribute('aria-pressed', item === button);
        list.replaceChildren();
        if (pager) pager.hidden = scope !== '全部';
        selected = scope === '全部' ? recent.slice() : all.filter(item => item.dataset.section === scope);
        $('.status').textContent = scope + ' · ' + (scope === '全部' ? all.length : selected.length) + ' 篇';
        if (!selected.length) list.textContent = '这个主题还没有文章。';
        append();
      });
    }
  }

  const finder = $('#finder');
  const field = finder.querySelector('input');
  const status = finder.querySelector('p');
  const results = finder.querySelector('.results');
  function search() {
    if (!window.postIndex) return;
    const query = field.value.trim().toLowerCase();
    const words = query.split(/\s+/);
    const matches = window.postIndex.filter(post => {
      const haystack = [post.title, post.tags, post.text].join(' ').toLowerCase();
      return words.every(word => haystack.includes(word));
    });
    status.textContent = !query ? '最近文章' : matches.length ? '找到 ' + matches.length + ' 篇文章' : '没有找到相关文章，试试其他关键词。';
    results.replaceChildren();
    for (const post of query ? matches : matches.slice(0, 6)) {
      const item = document.createElement('a');
      item.href = location.protocol === 'file:'
        ? new URL('../' + post.path.slice(1) + 'index.html', asset).href : post.path;
      item.textContent = post.title;
      const excerpt = document.createElement('small');
      const start = Math.max(0, post.text.toLowerCase().indexOf(words[0]) - 12);
      excerpt.textContent = post.date + '　' + (start ? '…' : '') + post.text.slice(start, start + 72);
      item.append(excerpt);
      results.append(item);
    }
    results.scrollTop = 0;
  }
  function openSearch() {
    finder.showModal();
    field.focus();
    field.select();
    if (window.postIndex) return search();
    status.textContent = '正在读取文章…';
    const index = document.createElement('script');
    index.src = new URL('search.js', asset).href;
    index.onload = search;
    index.onerror = () => { status.textContent = '读取失败，请关闭后重试。'; };
    document.head.append(index);
  }
  $('#open-search').addEventListener('click', openSearch);
  field.addEventListener('input', search);
  finder.querySelector('form').addEventListener('submit', event => {
    if (!event.submitter) event.preventDefault();
  });
  field.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      results.querySelector('a')?.click();
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== '/' || event.metaKey || event.altKey || event.ctrlKey ||
        event.target.matches('input, textarea, [contenteditable]') || $('dialog[open]')) return;
    event.preventDefault();
    openSearch();
  });
  $('#support')?.addEventListener('click', () => $('#rewards').showModal());
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
  }

  // A single short pixel burst, with no pointer tracking or animation loop.
  const clicks = matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)');
  document.addEventListener('click', event => {
    if (!clicks.matches || !event.detail || event.target.closest('input, textarea, label, .prose, .pet-cat, dialog, [contenteditable]')) return;
    if (window.getSelection()?.isCollapsed === false) return;
    const pop = document.createElement('span');
    pop.className = 'pixel-pop';
    pop.setAttribute('aria-hidden', 'true');
    pop.style.left = event.clientX + 'px';
    pop.style.top = event.clientY + 'px';
    document.body.append(pop);
    setTimeout(() => pop.remove(), 420);
  });
})();
