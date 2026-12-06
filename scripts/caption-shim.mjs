/**
 * Injects an on-screen caption bar into the page while recording, so the
 * demo video stays understandable when watched muted.
 *
 * Usage from the recorder:
 *   await setCaption(page, 'Send a recurring care plan', '5 GNOT x 6 months');
 */
export const CAPTION_SHIM = `
(() => {
  if (window.__wpCaption) return;
  const bar = document.createElement('div');
  bar.id = '__wpCaptionBar';
  bar.style.cssText = [
    'position:fixed', 'left:0', 'right:0', 'bottom:0', 'z-index:2147483647',
    'padding:26px 48px 30px', 'pointer-events:none',
    'font-family:Inter,-apple-system,Segoe UI,Roboto,sans-serif',
    'background:linear-gradient(180deg,rgba(14,12,26,0) 0%,rgba(14,12,26,.86) 46%,rgba(14,12,26,.94) 100%)',
    'color:#fff', 'opacity:0', 'transition:opacity .35s ease',
  ].join(';');
  const title = document.createElement('div');
  title.style.cssText = 'font-size:30px;font-weight:600;letter-spacing:.2px;line-height:1.25';
  const sub = document.createElement('div');
  sub.style.cssText = 'font-size:18px;font-weight:400;opacity:.82;margin-top:6px;line-height:1.4';
  bar.appendChild(title);
  bar.appendChild(sub);
  const mount = () => {
    if (!document.body) return setTimeout(mount, 50);
    document.body.appendChild(bar);
  };
  mount();
  window.__wpCaption = (t, s) => {
    title.textContent = t || '';
    sub.textContent = s || '';
    bar.style.opacity = (t || s) ? '1' : '0';
  };
})();
`;
