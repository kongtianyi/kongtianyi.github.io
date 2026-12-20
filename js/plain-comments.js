(() => {
  'use strict';
  const root = document.querySelector('#SOHUCS[data-thread]');
  if (!root) return;
  const { api, thread } = root.dataset;
  const offline = location.protocol === 'file:';
  const enabled = !offline && !!api && !!thread;

  // Only static markup lives here. All visitor and server text uses textContent.
  root.innerHTML = `
    <div class="pc-heading">
      <h2>
        <svg aria-hidden="true" viewBox="0 0 20 20" shape-rendering="crispEdges">
          <path fill="var(--ink)" d="M2 1h16v2h2v12h-2v2H9v2H3v-2H2v-2H0V3h2z"/>
          <path fill="var(--paper)" d="M2 3h16v12H7v2H5v-2H2z"/>
          <path fill="var(--accent)" d="M4 5h12v2H4zM4 9h8v2H4z"/>
        </svg>
        留言
      </h2>
      <p id="pc-hint">无需登录，审核后显示。</p>
    </div>
    <form class="pc-editor">
      <div class="pc-target" hidden>
        <span></span>
        <button type="button" class="pc-cancel">取消回复</button>
      </div>
      <textarea name="body" rows="3" required maxlength="2000" aria-label="留言内容"
        aria-describedby="pc-hint" placeholder="留两句话吧……"></textarea>
      <input name="website" type="text" hidden tabindex="-1" autocomplete="off" aria-hidden="true">
      <div class="pc-fields">
        <input name="nickname" type="text" maxlength="24" autocomplete="nickname"
          aria-label="昵称（选填，默认过客）" placeholder="昵称（选填）">
        <input name="email" type="email" maxlength="254" autocomplete="email" inputmode="email"
          aria-label="邮箱（选填，默认仅博主可见）" placeholder="邮箱（选填，默认仅博主可见）">
      </div>
      <div class="pc-toolbar">
        <label class="pc-visibility"><input type="checkbox" name="emailPublic">公开我的邮箱</label>
        <span class="pc-count" aria-hidden="true"></span>
        <button type="submit">发表留言</button>
      </div>
    </form>
    <p role="status" class="pc-status"></p>
    <ol class="pc-list"></ol>
    <p role="status" class="pc-message"></p>
    <button type="button" class="pc-more" hidden>更多留言 ↓</button>`;

  const $ = selector => root.querySelector(selector);
  const form = $('form');
  const { body, nickname, email, emailPublic, website } = form.elements;
  const send = $('button[type="submit"]');
  const status = $('.pc-status');
  const target = $('.pc-target');
  const cancel = $('.pc-cancel');
  const list = $('.pc-list');
  const message = $('.pc-message');
  const more = $('.pc-more');
  let parentId = null;
  let next = null;

  if (!enabled) {
    $('#pc-hint').textContent = offline ? '离线预览，无法收发留言。' : '留言暂未开放。';
    body.disabled = nickname.disabled = email.disabled = emailPublic.disabled = send.disabled = true;
    return;
  }

  async function request(payload) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const url = new URL('/api/comments', api);
      const options = { signal: controller.signal, credentials: 'omit' };
      if (payload) {
        options.method = 'POST';
        options.headers = { 'Content-Type': 'application/json' };
        options.body = JSON.stringify(payload);
      } else {
        url.searchParams.set('thread', thread);
        if (next != null) url.searchParams.set('before', next);
      }
      const response = await fetch(url, options);
      const data = await response.json();
      if (!response.ok && typeof data?.error === 'string' && data.error.trim()) return { error: data.error };
      if (!response.ok || (payload ? data?.status !== 'pending' : !Array.isArray(data?.comments))) {
        throw new Error('Invalid comments response');
      }
      return data;
    } catch {
      return { error: payload ? '未能确认提交结果。内容已保留，请稍后再试。' : '暂时无法读取留言。' };
    } finally {
      clearTimeout(timer);
    }
  }

  function replyTo(comment) {
    parentId = comment?.id ?? null;
    target.hidden = !comment;
    $('.pc-target span').textContent = comment ? '回复 ' + comment.nickname : '';
    send.textContent = comment ? '发表回复' : '发表留言';
  }

  function updateCount() {
    $('.pc-count').textContent = body.value ? body.value.length + ' / 2000' : '';
    status.textContent = '';
  }
  body.addEventListener('input', updateCount);
  nickname.addEventListener('input', () => { status.textContent = ''; });
  email.addEventListener('input', () => {
    status.textContent = '';
    if (!email.value.trim()) emailPublic.checked = false;
  });
  cancel.addEventListener('click', () => {
    replyTo(null);
    status.textContent = '';
    body.focus();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (send.disabled) return;
    const text = body.value.trim();
    if (!text) {
      status.textContent = '请先写下留言内容。';
      body.focus();
      return;
    }
    const name = nickname.value.trim();
    if (['老肥', '博主'].includes(name)) {
      status.textContent = '这个昵称为博主保留，请换一个或留空。';
      nickname.focus();
      return;
    }

    if (emailPublic.checked && !email.value.trim()) {
      status.textContent = '请先填写要公开的邮箱。';
      email.focus();
      return;
    }
    send.disabled = cancel.disabled = emailPublic.disabled = body.readOnly = nickname.readOnly = email.readOnly = true;
    status.textContent = '正在提交……';
    try {
      const result = await request({
        thread, nickname: name, body: text, parentId, website: website.value,
        email: email.value.trim(), emailPublic: emailPublic.checked
      });
      if (result.error) {
        status.textContent = result.error;
        return;
      }
      body.value = '';
      email.value = '';
      emailPublic.checked = false;
      replyTo(null);
      updateCount();
      status.textContent = '留言已收到，审核通过后就会显示。';
    } finally {
      send.disabled = cancel.disabled = emailPublic.disabled = body.readOnly = nickname.readOnly = email.readOnly = false;
    }
  });

  const dateFormat = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false
  });
  function commentRow(comment) {
    const row = document.createElement('li');
    row.id = 'comment-' + comment.id;
    const head = document.createElement('header');
    const name = document.createElement('bdi');
    name.textContent = comment.nickname;
    head.append(name);
    if (comment.author) {
      const badge = document.createElement('span');
      badge.className = 'pc-author';
      badge.textContent = '博主';
      head.append(badge);
    }
    if (comment.email) {
      const mail = document.createElement('a');
      mail.href = 'mailto:' + encodeURIComponent(comment.email).replace('%40', '@');
      mail.textContent = comment.email;
      mail.className = 'pc-email';
      head.append(mail);
    }
    if (comment.replyTo) {
      const context = document.createElement('span');
      context.textContent = '回复 ' + comment.replyTo;
      head.append(context);
    }
    const time = document.createElement('time');
    const date = new Date(comment.createdAt * 1000);
    time.dateTime = date.toISOString();
    time.textContent = dateFormat.format(date).replaceAll('/', '.');
    const reply = document.createElement('button');
    reply.type = 'button';
    reply.className = 'pc-reply';
    reply.textContent = '回复';
    reply.setAttribute('aria-label', '回复 ' + comment.nickname);
    reply.addEventListener('click', () => {
      if (send.disabled) return;
      replyTo(comment);
      status.textContent = '';
      body.focus({ preventScroll: true });
      form.scrollIntoView({ block: 'center' });
    });
    head.append(time, reply);
    const content = document.createElement('p');
    content.textContent = comment.body;
    row.append(head, content);
    return row;
  }

  async function loadComments() {
    if (more.disabled) return;
    more.disabled = true;
    message.textContent = '正在读取留言……';
    try {
      const result = await request();
      if (result.error) {
        message.textContent = result.error;
        more.textContent = '重新加载';
        more.hidden = false;
        return;
      }
      const rows = result.comments.map(commentRow);
      list.append(...rows);
      if (next != null && rows.length) {
        rows[0].tabIndex = -1;
        rows[0].focus({ preventScroll: true });
      }
      next = result.next;
      more.hidden = next == null;
      more.textContent = '更多留言 ↓';
      message.textContent = list.children.length ? '' : '还没有留言。';
    } finally {
      more.disabled = false;
    }
  }
  more.addEventListener('click', loadComments);
  loadComments();
})();
