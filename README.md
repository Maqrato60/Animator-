# Animator

A 2D skeletal animation editor (English UI) that will get its own self-trained AI for in-betweening.

- `web/`: the editor itself (plain HTML/JS, no build step). Open `web/index.html` in a browser to run it.
- Android and iPhone apps: Capacitor wraps `web/` (`capacitor.config.json`). The `android/` and `ios/` folders are generated in CI.
- Windows app: Electron in `desktop/`.
- `.github/workflows/build.yml` builds `Animator.apk`, `Animator-Setup.exe`, `Animator-Portable.exe` and `Animator-iPhone.ipa` on every push to `main` and attaches them to a GitHub release.

Project format `animator/v1` and the AI plug-in hook (`Animator.registerInbetween`) are described at the top of `web/app.js`.
