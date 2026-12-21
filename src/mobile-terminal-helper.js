// Mobile helper for the CloudCLI Shell tab: paste box, extra keys, and scroll buttons.
// Injected into CloudCLI's dist/index.html by patch-cloudcli.ps1 (re-applied on every server start).
(function () {
  'use strict';
  if (window.__mobileTermHelper) return;
  window.__mobileTermHelper = true;

  const isTouch = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;
  if (!isTouch && !/[?&]termhelper=1/.test(location.search)) return;

  const KEYS = [
    ['Esc', '\x1b'], ['⇧Tab', '\x1b[Z'],
    ['↑', '\x1b[A'], ['↓', '\x1b[B'], ['←', '\x1b[D'], ['→', '\x1b[C'],
  ];

  const css = `
    #mth-bar{position:fixed;left:0;right:0;z-index:2147483000;display:none;gap:6px;padding:6px 8px;
      background:#18181b;border-top:1px solid #3f3f46;overflow-x:auto;-webkit-overflow-scrolling:touch;
      bottom:calc(var(--mth-kb,0px) + env(safe-area-inset-bottom,0px))}
    #mth-bar button,#mth-sheet button{flex:0 0 auto;min-width:40px;height:36px;padding:0 10px;border-radius:8px;
      border:1px solid #52525b;background:#27272a;color:#f4f4f5;font:600 14px system-ui,sans-serif;touch-action:manipulation}
    #mth-bar button:active,#mth-sheet button:active{background:#3f3f46}
    #mth-bar .mth-primary{background:#2563eb;border-color:#2563eb}
    #mth-bar .mth-sep{flex:0 0 1px;background:#3f3f46;margin:4px 2px}
    #mth-sheet{position:fixed;inset:0;z-index:2147483001;display:none;background:rgba(0,0,0,.55);align-items:flex-end}
    #mth-sheet .mth-panel{width:100%;box-sizing:border-box;background:#18181b;border-top:1px solid #3f3f46;padding:12px;
      padding-bottom:calc(12px + env(safe-area-inset-bottom,0px))}
    #mth-sheet textarea{width:100%;box-sizing:border-box;min-height:110px;border-radius:8px;border:1px solid #52525b;
      background:#09090b;color:#f4f4f5;font:16px ui-monospace,Menlo,monospace;padding:8px}
    #mth-sheet .mth-row{display:flex;gap:8px;margin-top:10px;justify-content:flex-end;flex-wrap:wrap}
    #mth-sheet .mth-hint{color:#a1a1aa;font:13px system-ui,sans-serif;margin:0 0 8px}
    body.mth-on .xterm{padding-bottom:52px;box-sizing:border-box}
    /* Hide CloudCLI's built-in mobile terminal key bar; this toolbar replaces it. */
    body.mth-on .fixed.inset-x-0.z-20:has(> .pointer-events-auto.overflow-x-auto > button){display:none!important}
  `;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  // ---- find the visible terminal ----
  function activeTerm() {
    const terms = [...document.querySelectorAll('.xterm')].filter(el => {
      const r = el.getBoundingClientRect();
      return el.offsetParent !== null && r.width > 0 && r.height > 0;
    });
    const el = terms[terms.length - 1];
    if (!el) return null;
    return { el, ta: el.querySelector('textarea.xterm-helper-textarea'), vp: el.querySelector('.xterm-viewport') };
  }

  // Raw keystrokes: xterm forwards insertText input events straight to the shell.
  function sendRaw(data) {
    const t = activeTerm();
    if (!t || !t.ta) return false;
    t.ta.dispatchEvent(new InputEvent('input', { data, inputType: 'insertText', bubbles: true, cancelable: true }));
    return true;
  }

  // Pasted text: go through xterm's paste path so bracketed paste applies (multi-line text won't auto-submit).
  function sendPaste(text) {
    const t = activeTerm();
    if (!t || !t.ta) return false;
    try {
      const dt = new DataTransfer();
      dt.setData('text/plain', text);
      const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
      if (ev.clipboardData && ev.clipboardData.getData('text/plain') === text) {
        t.ta.dispatchEvent(ev);
        return true;
      }
    } catch (e) { /* fall through */ }
    return sendRaw(text.replace(/\r?\n/g, '\r'));
  }

  function scrollTerm(dir) {
    const t = activeTerm();
    if (!t || !t.vp) return;
    if (dir === 'end') t.vp.scrollTop = t.vp.scrollHeight;
    else if (dir === 'top') t.vp.scrollTop = 0;
    else t.vp.scrollTop += dir * Math.max(60, t.vp.clientHeight * 0.8);
  }

  // ---- UI ----
  const bar = document.createElement('div');
  bar.id = 'mth-bar';
  function btn(label, onTap, cls) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    if (cls) b.className = cls;
    // pointerdown + preventDefault keeps the on-screen keyboard from closing/opening on every tap
    b.addEventListener('pointerdown', e => e.preventDefault());
    b.addEventListener('click', e => { e.preventDefault(); onTap(); });
    return b;
  }
  const sep = () => Object.assign(document.createElement('span'), { className: 'mth-sep' });

  // Slash commands: type the command, then Enter separately so Claude Code doesn't treat it as a paste.
  const slash = cmd => { if (sendRaw(cmd)) setTimeout(() => sendRaw('\r'), 150); };
  const logoutBtn = btn('Logout', () => {
    // Two taps to confirm, so a stray tap doesn't sign you out.
    if (logoutBtn.dataset.armed) {
      delete logoutBtn.dataset.armed;
      logoutBtn.textContent = 'Logout';
      slash('/logout');
    } else {
      logoutBtn.dataset.armed = '1';
      logoutBtn.textContent = 'Tap to confirm';
      setTimeout(() => { delete logoutBtn.dataset.armed; logoutBtn.textContent = 'Logout'; }, 3000);
    }
  });

  bar.append(btn('Paste', openSheet, 'mth-primary'), btn('Enter', () => sendRaw('\r'), 'mth-primary'), sep());
  KEYS.forEach(([label, seq]) => bar.append(btn(label, () => sendRaw(seq))));
  bar.append(sep(), btn('Login', () => slash('/login')), logoutBtn, sep(),
    btn('⇞', () => scrollTerm(-1)),
    btn('⇟', () => scrollTerm(1)),
    btn('⤓', () => scrollTerm('end')));

  const sheet = document.createElement('div');
  sheet.id = 'mth-sheet';
  sheet.innerHTML = `<div class="mth-panel">
      <p class="mth-hint">Long-press the box and tap <b>Paste</b>, then send it to the terminal.</p>
      <textarea autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></textarea>
      <div class="mth-row"></div></div>`;
  const area = sheet.querySelector('textarea');
  const row = sheet.querySelector('.mth-row');
  function closeSheet() { sheet.style.display = 'none'; area.value = ''; }
  function submit(withEnter) {
    const text = area.value;
    closeSheet();
    if (text) sendPaste(text);
    if (withEnter) setTimeout(() => sendRaw('\r'), 50);
  }
  row.append(
    btn('Cancel', closeSheet),
    btn('Send', () => submit(false)),
    Object.assign(btn('Send + Enter', () => submit(true)), { style: 'background:#2563eb;border-color:#2563eb' }));
  // the sheet's own buttons must not swallow focus from the textarea paste flow
  sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });

  function openSheet() {
    sheet.style.display = 'flex';
    setTimeout(() => area.focus(), 50);
    // Try the clipboard API too; it only works on HTTPS/localhost, so failure is expected over plain http.
    if (navigator.clipboard && navigator.clipboard.readText) {
      navigator.clipboard.readText().then(t => { if (t && !area.value) area.value = t; }).catch(() => {});
    }
  }

  function mount() {
    if (!document.body) return;
    document.body.append(bar, sheet);
    // Keep the bar above the on-screen keyboard.
    const vv = window.visualViewport;
    if (vv) {
      const place = () => {
        const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
        bar.style.setProperty('--mth-kb', kb + 'px');
      };
      vv.addEventListener('resize', place);
      vv.addEventListener('scroll', place);
      place();
    }
    // Only show the bar while a terminal is on screen.
    let fittedEl = null;
    const update = () => {
      const t = activeTerm();
      bar.style.display = t ? 'flex' : 'none';
      document.body.classList.toggle('mth-on', !!t);
      // The padding that keeps the last lines above the bar only counts once the terminal re-fits,
      // so nudge its container size; CloudCLI's ResizeObserver then re-fits rows/cols.
      if (t && t.el !== fittedEl) {
        fittedEl = t.el;
        const p = t.el.parentElement;
        if (p) {
          p.style.height = (p.clientHeight - 1) + 'px';
          requestAnimationFrame(() => requestAnimationFrame(() => { p.style.height = ''; }));
        }
      }
    };
    // Polling is cheaper than observing the terminal's constantly-changing DOM.
    setInterval(update, 700);
    update();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
