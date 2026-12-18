// Update check: runs every time the app starts (Windows, Android, iPhone; not in a plain browser).
// It asks GitHub for the latest release of Maqrato60/Animator- and compares its tag (v0.1.N)
// with window.ANIMATOR_VERSION from version.js, which CI writes on every build.
{
  const REPO = 'Maqrato60/Animator-';
  const current = window.ANIMATOR_VERSION || '0.0.0';
  const cap = window.Capacitor;
  const platform = window.AnimatorDesktop ? 'windows' : cap?.isNativePlatform?.() ? cap.getPlatform() : 'web';
  const ASSET = { windows: 'Animator-Setup.exe', android: 'Animator.apk', ios: 'Animator-iPhone.ipa' };

  const isNewer = (a, b) => {
    const x = a.split('.').map(n => parseInt(n, 10) || 0), y = b.split('.').map(n => parseInt(n, 10) || 0);
    for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
    return false;
  };

  const css = document.createElement('style');
  css.textContent = `
#upd{position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 64px);transform:translateX(-50%);z-index:20;width:min(460px,calc(100% - 24px));
  background:#1e1f24;color:#f2f2f5;border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.35);padding:12px 14px;display:flex;gap:12px;align-items:center;font:14px/1.4 Manrope,system-ui,sans-serif}
#upd[hidden]{display:none}
#upd .t{flex:1}#upd b{font-size:15px}
#upd .s{color:#a6a6b2;font-size:13px}
#upd button{min-height:40px;border-radius:10px;border:0;padding:0 14px;font-weight:700;background:#2e2f37;color:#f2f2f5;cursor:pointer}
#upd button.go{background:#ff4f2e;color:#fff}
#upd .bar{height:6px;border-radius:3px;background:#2e2f37;overflow:hidden;margin-top:6px}
#upd .bar i{display:block;height:100%;width:0;background:#ff4f2e}`;
  document.head.append(css);
  const box = document.createElement('div');
  box.id = 'upd'; box.hidden = true; box.setAttribute('role', 'status');
  document.body.append(box);

  let hideT;
  function show(title, sub, buttons = [], ms = 0) {
    clearTimeout(hideT);
    box.innerHTML = '';
    const t = document.createElement('div'); t.className = 't';
    const b = document.createElement('b'); b.textContent = title; t.append(b);
    if (sub) { const s = document.createElement('div'); s.className = 's'; s.textContent = sub; t.append(s); }
    box.append(t);
    for (const [label, fn, go] of buttons) {
      const btn = document.createElement('button'); btn.textContent = label; if (go) btn.className = 'go';
      btn.onclick = fn; box.append(btn);
    }
    box.hidden = false;
    if (ms) hideT = setTimeout(() => { box.hidden = true; }, ms);
    return t;
  }
  const hide = () => { box.hidden = true; };

  async function openUrl(url) {
    if (cap?.Plugins?.Browser) return cap.Plugins.Browser.open({ url });
    window.open(url, '_blank');
  }

  async function install(version, release) {
    const asset = (release.assets || []).find(a => a.name === ASSET[platform]);
    if (platform === 'windows' && asset) {
      const t = show(`Downloading Animator ${version}`, 'The app restarts when the update is installed.');
      const bar = document.createElement('div'); bar.className = 'bar'; bar.innerHTML = '<i></i>'; t.append(bar);
      try {
        await window.AnimatorDesktop.installUpdate(asset.browser_download_url, p => { bar.firstChild.style.width = Math.round(p * 100) + '%'; });
      } catch (e) {
        show('Update failed', String(e?.message || e), [['Open download page', () => window.AnimatorDesktop.openExternal(release.html_url)], ['Close', hide]]);
      }
      return;
    }
    if (platform === 'android' && asset) {
      show('Downloading update', 'When it finishes, open Animator.apk to install it.', [['Close', hide]]);
      return openUrl(asset.browser_download_url);
    }
    // iPhone: sideloaded apps cannot replace themselves; show the release page.
    show(`Animator ${version} is ready`, 'Download the new .ipa and install it again with Sideloadly.', [['Close', hide]]);
    return openUrl(release.html_url);
  }

  async function check() {
    show('Checking for updates…', `You have Animator ${current}`);
    try {
      const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const rel = await r.json();
      const latest = String(rel.tag_name || '').replace(/^v/, '');
      if (latest && isNewer(latest, current)) {
        show(`Update available: ${latest}`, `You have ${current}.`, [['Later', hide], ['Update', () => install(latest, rel), true]]);
      } else {
        show('Animator is up to date', `Version ${current}`, [], 2500);
      }
    } catch (e) {
      show('Could not check for updates', 'Check your internet connection.', [], 3000);
    }
  }

  window.AnimatorUpdates = { check, current, platform };
  if (platform !== 'web') setTimeout(check, 600);
}
