# Linux In Web

A fully functional **graphical Linux desktop** running entirely in your web browser using the v86 emulator. Experience a complete GUI environment with mouse and keyboard support - no installation required!

![Screenshot](main.png)

## 🚀 Quick Start

1. Serve this folder with a simple static server:

```bash
python3 -m http.server 8000
# or
npx serve
```

2. Open `http://localhost:8000/vm.html` in a modern web browser (Chrome, Edge, or Firefox recommended)

3. Click **Start VM** to boot the graphical Linux desktop

4. Wait 30-60 seconds for the desktop environment to load

5. Use your **mouse and keyboard** to interact with the GUI - click on icons, open applications, explore!

## ✨ Features

- **Full GUI Desktop** - Complete graphical interface with Fluxbox window manager
- **Pre-installed Applications** - Firefox browser, file manager, text editors, media players, games
- **Mouse & Keyboard Support** - Full interactive desktop experience
- **100% Offline** - All assets served locally, no internet required after setup
- **Save/Restore State** - Save your VM session and restore it later
- **Screenshot Capture** - Take screenshots of your desktop
- **Fullscreen Mode** - Expand to full screen for immersive experience
- **Bring Your Own ISO** - Load any GUI Linux ISO (Tiny Core, Puppy Linux, etc.)

## 📦 Bundled Assets

All files are included locally - **no internet connection required**:

### v86 Emulator (`vendor/v86/`)

- `libv86.js` - v86 emulator library
- `v86.wasm` / `v86-fallback.wasm` - WebAssembly binaries for CPU emulation
- `seabios.bin` (128 KB) - System BIOS firmware
- `vgabios.bin` (36 KB) - VGA graphics BIOS

### Operating Systems (`vendor/`)

- `dsl-4.11.rc1.iso` (51 MB) - **Damn Small Linux** with full GUI desktop (default)
- `alpine-virt-3.18.4-x86.iso` (45 MB) - Alpine Linux (terminal-only, backup)

All assets were downloaded from official sources following [v86 documentation](https://github.com/copy/v86#readme).

## 🔄 Using Different Operating Systems

The default OS is **Damn Small Linux** (bundled locally), but you can load other GUI Linux distributions:

### Recommended GUI Linux ISOs

- **Damn Small Linux** (50MB) - Included by default, full desktop with Firefox
- **Tiny Core Linux** (23MB) - Minimal but extensible GUI
- **Puppy Linux** (~300MB) - Full-featured desktop with many apps
- **Kolibri OS** (4MB) - Ultra-lightweight GUI OS

### How to Load a Different ISO

1. Download your preferred GUI Linux ISO
2. Click **Load ISO** button in the web interface
3. Select the downloaded ISO file
4. Click **Start VM** to boot from your custom ISO
5. The file stays in memory for the session only; refresh to reset

## 🎯 What You Can Do

### Desktop Applications

- **File Manager** - Browse and manage files graphically
- **Firefox Browser** - Surf the web (with network limitations)
- **Text Editor** - Edit documents and code
- **Terminal Emulator** - Access command line when needed
- **Media Players** - View images, play audio
- **Games & Demos** - Try included applications and demos

### Mouse & Keyboard Interaction

- Click icons to launch applications
- Right-click for context menus
- Drag windows around the desktop
- Use keyboard shortcuts within apps
- Type normally in any text field

## ⌨️ Keyboard Shortcuts

- `Ctrl+Alt+R` - Restart VM
- `Ctrl+Alt+S` - Take screenshot of desktop
- `F11` - Toggle fullscreen mode
- Regular keyboard input works normally inside the VM

## 🛠️ Technical Details

### Technology Stack

- **v86** - x86 virtualization in JavaScript/WebAssembly
- **Damn Small Linux** - Full GUI desktop environment (~50MB)
- **WebAssembly** - Provides near-native performance
- **Fluxbox** - Lightweight window manager (included in DSL)

### Browser Requirements

- Modern browser with WebAssembly support
- **Chrome/Edge 90+** (Recommended for best performance)
- Firefox 78+
- Safari 14+
- Minimum 4GB system RAM recommended for smooth GUI operation

### Performance Notes

- **All assets load locally** - no internet required after initial setup
- GUI requires more resources than terminal-only (256MB VM RAM allocated)
- Emulation speed depends on your CPU
- **Recommended:** Desktop/laptop with modern CPU (2015 or newer)
- Mobile devices will have limited performance due to emulation overhead
- First boot takes 30-60 seconds to load the desktop environment

## 📝 Troubleshooting

### VM Won't Start

- **Verify files exist:** Check that `vendor/dsl-4.11.rc1.iso` and `vendor/v86/` files are present
- **Try refreshing the page** and clearing browser cache
- **Check browser console** (F12) for error messages
- Ensure browser has **WebAssembly support** (all modern browsers do)
- Try a different browser (Chrome/Edge recommended)

### Slow Performance or Black Screen

- **Wait longer** - GUI desktop takes 30-60 seconds to fully load
- **Close other browser tabs** to free up memory
- **Try Chrome/Edge** for best WebAssembly performance
- Ensure your device isn't throttling CPU (check for overheating)
- If screen stays black after 2 minutes, refresh and try again

### Mouse/Keyboard Not Working

- **Click inside the VM screen** to focus the window
- Try clicking the screen area first before using keyboard
- Check browser console for errors
- Refresh page and restart VM

### Missing Files

If you cloned this repo without the ISO files:
1. Download `dsl-4.11.rc1.iso` from [Damn Small Linux mirrors](http://www.damnsmalllinux.org/download.html)
2. Place it in the `vendor/` directory
3. Or use **Load ISO** button to load any GUI Linux ISO manually

## 🔗 Links

- [v86 GitHub](https://github.com/copy/v86) - The emulator powering this VM
- [Damn Small Linux](http://www.damnsmalllinux.org/) - The GUI Linux distribution used
- [v86 Demos](https://copy.sh/v86/) - Official v86 demo site with more OS examples

## 📄 License

This project uses v86 emulator which is licensed under BSD-2-Clause.

## 🎉 Enjoy Your GUI Desktop!

Experience a full Linux desktop environment with mouse, keyboard, applications, and more - all running in your browser. No installation, no virtual machine software needed. Click around, explore the file system, try applications, and have fun! 🖥️✨

