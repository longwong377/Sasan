# The downloadable build

In the main folder, `npm run build`. Then here:

```bash
npm install
```

```bash
npm run pack:win
```

The finished folder appears in `out`. `pack:linux` and `pack:mac` work the same way; the Mac one must be made and signed on a Mac.

Saves are one plain file, `saves.json`, in the user's own application folder, with the last good copy beside it. F11 or Alt+Enter leaves full screen. Start with `--windowed` for a window.

`steam` holds the draft store text and the upload script. Nothing has been uploaded.
