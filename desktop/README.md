# The downloadable build

In the main folder, `npm run build`. Then here:

```bash
npm install
```

```bash
npm run pack:win
```

The finished folder appears in `out`. `pack:linux` and `pack:mac` work the same way; the Mac one must be made and signed on a Mac. No Mac package has been made yet.

`node pack.cjs linux --dry` (or `win32`, `darwin`) checks the build, the icon and the notices, and writes nothing.

Each package has `licences.txt` beside the program, for the libraries inside the game, and `LICENSE` and `LICENSES.chromium.html` for Electron and Chromium. Packing stops if a library in the main `package.json` has no notice.

Saves are one plain file, `saves.json`, in the user's own application folder, with the last good copy beside it. F11 or Alt+Enter leaves full screen. Start with `--windowed` for a window.

`steam` holds the draft store text and the upload scripts, one depot each for Windows and Linux, with placeholders where Steam's numbers go. Nothing has been uploaded.
