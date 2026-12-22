// Update check: runs every time the app starts (Windows, Android, iPhone; not in a plain browser).
// It asks GitHub for the latest release and compares its tag (v0.1.N)
// with window.ANIMATOR_VERSION from version.js, which CI writes on every build.
{
  // The public download channel (only the finished apps, no code) comes first; the code repository can then be private.
  const REPOS = ['Maqrato60/Animator-releases', 'Maqrato60/Animator-'];
  const current = window.ANIMATOR_VERSION || '0.0.0';
  const cap = window.Capacitor;
  const platform = window.AnimatorDesktop ? 'windows' : cap?.isNativePlatform?.() ? cap.getPlatform() : 'web';
  const t = (k, v) => window.I18N ? I18N.t(k, v) : k;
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

  const assetOf = rel => (rel.assets || []).find(a => a.name === ASSET[platform]);

  // Windows: download in the background inside the app, then offer a restart. Never opens a browser.
  async function windowsUpdate(version, asset) {
    const D = window.AnimatorDesktop;
    if (!D.downloadUpdate) return D.installUpdate(asset.browser_download_url);
    const box = show(t('upDownloading', { v: version }), t('upBg'), [[t('upLater'), hide]]);
    const bar = document.createElement('div'); bar.className = 'bar'; bar.innerHTML = '<i></i>'; box.append(bar);
    const pct = document.createElement('div'); pct.className = 's'; box.append(pct);
    try {
      await D.downloadUpdate(asset.browser_download_url, version, p => { bar.firstChild.style.width = Math.round(p * 100) + '%'; pct.textContent = Math.round(p * 100) + '%'; });
      show(t('upReady', { v: version }), t('upReadySub'), [[t('upLater'), hide], [t('upRestartNow'), () => { show(t('upInstalling'), t('upRestart')); D.applyUpdate(); }, true]]);
    } catch (e) {
      show(t('upDlFail'), t('upNet'), [[t('close'), hide], [t('upRetry'), () => windowsUpdate(version, asset), true]]);
    }
  }

  async function install(version, release) {
    const asset = assetOf(release);
    if (platform === 'windows' && asset) return windowsUpdate(version, asset);
    if (platform === 'android' && asset) {
      show(t('upApk'), t('upApkSub'), [[t('close'), hide]]);
      return openUrl(asset.browser_download_url);
    }
    // iPhone: sideloaded apps cannot replace themselves; show the release page.
    show(t('upIos', { v: version }), t('upIosSub'), [[t('close'), hide]]);
    return openUrl(release.html_url);
  }

  async function check() {
    show(t('upChecking'), t('upYouHave', { v: current }));
    try {
      // newest release that really has the file for this device (a half-finished build is skipped)
      let all = [], ok = false;
      for (const repo of REPOS) {
        try {
          const r = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=10`, { headers: { Accept: 'application/vnd.github+json' } });
          if (r.ok) { all = all.concat(await r.json()); ok = true; }
        } catch {}
      }
      if (!ok) throw new Error('no release channel');
      const list = all.filter(x => !x.draft && !x.prerelease && (platform === 'ios' || assetOf(x)));
      list.sort((a, b) => isNewer(String(a.tag_name).replace(/^v/, ''), String(b.tag_name).replace(/^v/, '')) ? -1 : 1);
      const rel = list[0], latest = rel ? String(rel.tag_name || '').replace(/^v/, '') : '';
      if (latest && isNewer(latest, current)) {
        if (platform === 'windows') return windowsUpdate(latest, assetOf(rel));   // starts on its own, like Spotify
        show(t('upAvail', { v: latest }), t('upHave', { v: current }), [[t('upLater'), hide], [t('upUpdate'), () => install(latest, rel), true]]);
      } else {
        show(t('upToDate'), t('upVersion', { v: current }), [], 2500);
      }
    } catch (e) {
      show(t('upFail'), t('upNet'), [], 3000);
    }
  }

  window.AnimatorUpdates = { check, current, platform };
  if (platform !== 'web') setTimeout(check, 600);
}
