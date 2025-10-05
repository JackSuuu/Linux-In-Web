// VM Controller Script for Browser-based Linux VM using v86

let emulator = null;
let isRunning = false;
let isInitializing = false;
let cachedIsoBuffer = null;
let selectedIsoBuffer = null;
let selectedIsoName = null;
let selectedIsoSource = 'Damn Small Linux (GUI)';
const V86Constructor = typeof window !== 'undefined' ? (window.V86Starter || window.V86) : undefined;

const ISO_EXPECTED_SIZE = 53100000; // ~50 MB Damn Small Linux
const ISO_SOURCES = [
    {
        label: 'Local Damn Small Linux (bundled)',
        url: 'vendor/dsl-4.11.rc1.iso',
        size: 53100000,
    },
    {
        label: 'Local Alpine Linux (terminal only)',
        url: 'vendor/alpine-virt-3.18.4-x86.iso',
        size: 47185920,
    },
    {
        label: 'Tiny Core Linux with GUI',
        url: 'http://tinycorelinux.net/13.x/x86/release/TinyCore-current.iso',
        size: 23068672,
    },
];

// DOM Elements
const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');
const stopBtn = document.getElementById('stopBtn');
const screenshotBtn = document.getElementById('screenshotBtn');
const fullscreenBtn = document.getElementById('fullscreenBtn');
const saveStateBtn = document.getElementById('saveStateBtn');
const aboutBtn = document.getElementById('aboutBtn');
const startVMBtn = document.getElementById('startVMBtn');
const loadIsoBtn = document.getElementById('loadIsoBtn');
const isoFileInput = document.getElementById('isoFileInput');

const isoInfoElement = document.getElementById('isoInfo');

const statusElement = document.getElementById('status');
const vmStatusElement = document.getElementById('vmStatus');
const loadingOverlay = document.getElementById('loadingOverlay');
const welcomeMessage = document.getElementById('welcomeMessage');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const loadingDetail = document.getElementById('loadingDetail');

const aboutModal = document.getElementById('aboutModal');
const closeModal = document.querySelector('.close');

// Update status display
function updateStatus(message, vmStatus = null) {
    statusElement.textContent = message;
    if (vmStatus) {
        vmStatusElement.textContent = vmStatus;
    }
}

// Update loading progress
function updateProgress(percent, detail) {
    progressFill.style.width = percent + '%';
    progressText.textContent = Math.round(percent) + '%';
    if (detail) {
        loadingDetail.textContent = detail;
    }
}

// Initialize the VM
async function initializeVM() {
    if (isInitializing) {
        showNotification('⏳ VM is already starting up...', 'warning');
        return;
    }

    if (isRunning) {
        showNotification('⚠️ VM is already running.', 'warning');
        return;
    }

    if (!V86Constructor) {
        showNotification('❌ v86 library not loaded. Please refresh the page.', 'error');
        updateStatus('Error: v86 not loaded', 'Error');
        if (loadingDetail) {
            loadingDetail.textContent = 'v86 library failed to load. Please refresh the page and try again.';
            loadingDetail.style.color = '#F44336';
        }
        return;
    }

    isInitializing = true;
    welcomeMessage.classList.add('hidden');
    loadingOverlay.classList.remove('hidden');
    if (loadingDetail) {
        loadingDetail.style.color = '';
        loadingDetail.textContent = 'Preparing system image...';
    }
    updateProgress(0, 'Initializing v86 emulator...');
    updateStatus('Preparing VM...', 'Booting');

    startBtn.disabled = true;
    startVMBtn.disabled = true;
    loadIsoBtn.disabled = true;
    stopBtn.disabled = true;
    restartBtn.disabled = true;

    try {
        // If user selected a local ISO, use it
        if (selectedIsoBuffer) {
            const isoResult = await getIsoBuffer();
            setIsoInfo(isoResult.label);
            updateProgress(88, 'Starting emulator kernel...');
            createEmulator(isoResult.buffer);
        } else {
            // Let v86 handle the download internally (it has its own fetch logic)
            setIsoInfo('Remote Alpine ISO (v86 internal fetch)');
            updateProgress(50, 'v86 downloading ISO directly...');
            createEmulator(null); // v86 will use the URL from config
        }
    } catch (error) {
        console.error('Error preparing VM:', error);
        const help = error.helpText ? ` ${error.helpText}` : '';
        const message = error.message || 'Failed to prepare VM.';
        showNotification(`❌ ${message}`, 'error');
        updateStatus('Initialization failed', 'Error');
        setIsoInfo('Manual download required');
        if (loadingDetail) {
            loadingDetail.textContent = `${message}${help}`;
            loadingDetail.style.color = '#F44336';
        }
        loadingOverlay.classList.remove('hidden');
        startBtn.disabled = false;
        startVMBtn.disabled = false;
        loadIsoBtn.disabled = false;
        isInitializing = false;
    }
}

function createEmulator(cdromBuffer) {
    if (emulator) {
        try {
            emulator.stop();
        } catch (e) {
            console.warn('Previous emulator stop error:', e);
        }
        emulator = null;
    }

    // Ensure screen container exists and is visible
    const screenContainer = document.getElementById('screen_container');
    if (!screenContainer) {
        console.error('screen_container element not found!');
        showNotification('❌ Screen container missing', 'error');
        updateStatus('Initialization failed', 'Error');
        startBtn.disabled = false;
        startVMBtn.disabled = false;
        loadIsoBtn.disabled = false;
        isInitializing = false;
        return;
    }

    // v86 expects the container to already have a canvas and div element
    // Ensure they exist (they should be in the HTML already)
    if (!screenContainer.querySelector('canvas')) {
        const canvas = document.createElement('canvas');
        screenContainer.appendChild(canvas);
    }
    if (!screenContainer.querySelector('div')) {
        const div = document.createElement('div');
        screenContainer.appendChild(div);
    }
    
    // Ensure container is visible and has proper dimensions
    screenContainer.style.display = 'flex';
    screenContainer.style.minHeight = '600px';

    try {
        const config = {
            wasm_path: 'vendor/v86/v86.wasm',
            wasm_path_fallback: 'vendor/v86/v86-fallback.wasm',
            memory_size: 256 * 1024 * 1024, // 256 MB for GUI
            vga_memory_size: 16 * 1024 * 1024, // 16 MB for GUI
            screen_container: screenContainer,
            bios: {
                url: 'vendor/v86/seabios.bin',
            },
            vga_bios: {
                url: 'vendor/v86/vgabios.bin',
            },
            autostart: true,
            boot_order: 0x123,
            disable_mouse: false,
            disable_keyboard: false,
        };

        // Use cdrom buffer if provided, otherwise use LOCAL GUI Linux ISO
        if (cdromBuffer) {
            config.cdrom = { buffer: cdromBuffer };
        } else {
            // Use local Damn Small Linux ISO with GUI
            config.cdrom = { 
                url: 'vendor/dsl-4.11.rc1.iso',
                async: true,
                size: ISO_EXPECTED_SIZE,
            };
        }

        emulator = new V86Constructor(config);
    } catch (error) {
        console.error('Error initializing v86:', error);
        showNotification('❌ Failed to initialize VM', 'error');
        updateStatus('Initialization failed', 'Error');
        if (loadingDetail) {
            loadingDetail.textContent = 'Error: ' + error.message;
            loadingDetail.style.color = '#F44336';
        }
        startBtn.disabled = false;
        startVMBtn.disabled = false;
        loadIsoBtn.disabled = false;
        isInitializing = false;
        return;
    }

    let bootStarted = false;
    let progressValue = 88;

    const progressInterval = setInterval(() => {
        if (!bootStarted && progressValue < 96) {
            progressValue += Math.random() * 2;
            updateProgress(progressValue, 'Loading graphical environment...');
        }
    }, 400);

    emulator.add_listener('emulator-loaded', function() {
        bootStarted = true;
        updateProgress(96, 'GUI system loaded, starting desktop...');
    });

    emulator.add_listener('emulator-started', function() {
        clearInterval(progressInterval);
        updateProgress(100, 'Desktop ready!');

        setTimeout(() => {
            loadingOverlay.classList.add('hidden');
            isRunning = true;
            isInitializing = false;
            updateStatus('VM Running', 'Running');
            startBtn.disabled = true;
            startVMBtn.disabled = true;
            stopBtn.disabled = false;
            restartBtn.disabled = false;
            showNotification('�️ GUI Linux VM started!', 'success');
            console.log('%c�️ GUI Linux VM Started!', 'color: #2196F3; font-size: 16px; font-weight: bold;');
            console.log('%cYou should see a graphical desktop environment', 'color: #00BCD4; font-size: 12px;');
        }, 600);
    });

    emulator.add_listener('emulator-error', function(error) {
        console.error('Emulator error:', error);
        showNotification('❌ Emulator encountered an error', 'error');
        updateStatus('Emulator error', 'Error');
        if (loadingDetail) {
            loadingDetail.textContent = 'The emulator encountered a runtime error. Check console for details.';
            loadingDetail.style.color = '#F44336';
        }
        loadingOverlay.classList.remove('hidden');
        isInitializing = false;
        isRunning = false;
        startBtn.disabled = false;
        startVMBtn.disabled = false;
        loadIsoBtn.disabled = false;
    });
}

async function getIsoBuffer() {
    if (selectedIsoBuffer) {
        return {
            buffer: selectedIsoBuffer,
            label: `Local • ${selectedIsoName || 'Custom ISO'}`,
        };
    }

    if (cachedIsoBuffer) {
        return {
            buffer: cachedIsoBuffer,
            label: selectedIsoSource,
        };
    }

    const result = await fetchIsoFromSources();
    cachedIsoBuffer = result.buffer;
    selectedIsoSource = result.label;
    return result;
}

async function fetchIsoFromSources() {
    let lastError = null;
    const attemptedSources = [];

    for (const source of ISO_SOURCES) {
        try {
            updateProgress(4, `Connecting to ${source.label}...`);
            if (loadingDetail) {
                loadingDetail.textContent = `Downloading system image from ${source.label}...`;
            }

            const requestUrl = source.fetchUrl || source.url;
            const requestInit = {
                mode: source.requestMode || 'cors',
                cache: 'no-store',
                credentials: source.credentials || 'omit',
                ...(source.requestInit || {}),
            };

            const response = await fetch(requestUrl, requestInit);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status} ${response.statusText}`);
            }

            const total = parseInt(response.headers.get('content-length') || ISO_EXPECTED_SIZE, 10);

            if (!response.body || !response.body.getReader) {
                const arrayBuffer = await response.arrayBuffer();
                const buffer = new Uint8Array(arrayBuffer);
                if (loadingDetail) {
                    loadingDetail.style.color = '';
                }
                return {
                    buffer,
                    label: `Remote • ${source.label}`,
                };
            }

            const reader = response.body.getReader();
            const chunks = [];
            let received = 0;

            while (true) {
                const { done, value } = await reader.read();
                if (done) {
                    break;
                }
                if (value) {
                    chunks.push(value);
                    received += value.length;
                    const percent = total ? Math.min(85, (received / total) * 80) : Math.min(85, received / (1024 * 1024) * 2);
                    updateProgress(percent, `Downloading from ${source.label}... ${formatBytes(received)}${total ? ' / ' + formatBytes(total) : ''}`);
                }
            }

            const buffer = new Uint8Array(received);
            let offset = 0;
            for (const chunk of chunks) {
                buffer.set(chunk, offset);
                offset += chunk.length;
            }

            if (loadingDetail) {
                loadingDetail.style.color = '';
            }
            return {
                buffer,
                label: `Remote • ${source.label}`,
            };
        } catch (error) {
            lastError = error;
            console.warn(`Failed to download ISO from ${source.label}`, error);
            if (loadingDetail) {
                loadingDetail.textContent = `Failed to download from ${source.label}: ${error.message}`;
                loadingDetail.style.color = '#FFB020';
            }
            attemptedSources.push({ label: source.label, error: error.message });
            await new Promise((resolve) => setTimeout(resolve, 600));
        }
    }

    const fallbackMessage = 'Unable to download the Alpine ISO automatically after trying all mirrors.';
    const attemptedSummary = attemptedSources.length
        ? ` Mirrors tried: ${attemptedSources.map((entry) => `${entry.label} (${entry.error})`).join('; ')}.`
        : '';
    const error = new Error(fallbackMessage + (lastError ? ` Last error: ${lastError.message}.` : '') + attemptedSummary);
    error.helpText = 'Download the ISO directly from https://dl-cdn.alpinelinux.org/alpine/v3.18/releases/x86/alpine-virt-3.18.4-x86.iso (or place it at ./assets/alpine-virt-3.18.4-x86.iso on your host) and use “Load ISO”.';
    throw error;
}

function setIsoInfo(text) {
    if (isoInfoElement) {
        isoInfoElement.textContent = text;
    }
}

// Format bytes to human readable
function formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

// Stop VM
function stopVM() {
    if (emulator && isRunning) {
        emulator.stop();
        isRunning = false;
        updateStatus('VM Stopped', 'Stopped');
        startBtn.disabled = false;
        startVMBtn.disabled = false;
        stopBtn.disabled = true;
        restartBtn.disabled = true;
        loadIsoBtn.disabled = false;
        console.log('VM stopped');
    }
}

// Restart VM
function restartVM() {
    if (isInitializing) {
        showNotification('⏳ VM is still starting. Please wait.', 'warning');
        return;
    }

    if (emulator && isRunning) {
        updateStatus('Restarting VM...', 'Restarting');
        emulator.restart();
        setTimeout(() => {
            updateStatus('VM Running', 'Running');
        }, 2000);
        console.log('VM restarted');
    } else if (!emulator) {
        initializeVM();
    }
}

// Take screenshot
function takeScreenshot() {
    if (emulator && isRunning) {
        emulator.screen_make_screenshot();
        
        // Get screenshot as data URL
        const canvas = document.querySelector("#screen_container canvas");
        if (canvas) {
            canvas.toBlob(function(blob) {
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `vm-screenshot-${Date.now()}.png`;
                a.click();
                URL.revokeObjectURL(url);
                
                // Show notification
                showNotification('📸 Screenshot saved!', 'success');
            });
        }
    }
}

// Toggle fullscreen
function toggleFullscreen() {
    const container = document.getElementById('screen_container');
    
    if (!document.fullscreenElement) {
        container.requestFullscreen().catch(err => {
            console.error('Fullscreen error:', err);
            showNotification('⚠️ Fullscreen not available', 'warning');
        });
    } else {
        document.exitFullscreen();
    }
}

// Save VM state
function saveVMState() {
    if (emulator && isRunning) {
        emulator.save_state(function(error, state) {
            if (error) {
                console.error('Save state error:', error);
                showNotification('❌ Failed to save state', 'error');
                return;
            }
            
            // Save state to localStorage
            try {
                localStorage.setItem('vm-state', JSON.stringify(state));
                showNotification('💾 VM state saved!', 'success');
                console.log('State saved successfully');
            } catch (e) {
                console.error('LocalStorage error:', e);
                showNotification('⚠️ Failed to save to storage', 'warning');
            }
        });
    }
}

// Load VM state
function loadVMState() {
    try {
        const savedState = localStorage.getItem('vm-state');
        if (savedState && emulator) {
            emulator.restore_state(JSON.parse(savedState));
            showNotification('✅ VM state restored!', 'success');
            console.log('State restored successfully');
        }
    } catch (e) {
        console.error('Restore state error:', e);
    }
}

// Show notification
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 100px;
        right: 20px;
        padding: 15px 25px;
        background: ${type === 'success' ? '#4CAF50' : type === 'error' ? '#F44336' : type === 'warning' ? '#FF9800' : '#2196F3'};
        color: white;
        border-radius: 8px;
        box-shadow: 0 5px 15px rgba(0,0,0,0.3);
        z-index: 10000;
        animation: slideInRight 0.3s ease;
        font-weight: 500;
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// Add notification animations
const notificationStyle = document.createElement('style');
notificationStyle.textContent = `
    @keyframes slideInRight {
        from {
            transform: translateX(400px);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    @keyframes slideOutRight {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(400px);
            opacity: 0;
        }
    }
`;
document.head.appendChild(notificationStyle);

// Event Listeners
startBtn.addEventListener('click', initializeVM);
startVMBtn.addEventListener('click', initializeVM);
stopBtn.addEventListener('click', stopVM);
restartBtn.addEventListener('click', restartVM);
screenshotBtn.addEventListener('click', takeScreenshot);
fullscreenBtn.addEventListener('click', toggleFullscreen);
saveStateBtn.addEventListener('click', saveVMState);
loadIsoBtn.addEventListener('click', () => {
    if (isRunning || isInitializing) {
        showNotification('🔒 Stop the VM before loading a new ISO.', 'warning');
        return;
    }
    isoFileInput.value = '';
    isoFileInput.click();
});

isoFileInput.addEventListener('change', async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
        return;
    }

    if (file.size < 1024 * 1024) {
        showNotification('⚠️ ISO appears too small. Please double-check the file.', 'warning');
    }

    try {
        updateStatus('Loading local ISO...', 'Preparing');
        loadingOverlay.classList.remove('hidden');
        if (loadingDetail) {
            loadingDetail.style.color = '';
            loadingDetail.textContent = `Reading ${file.name} (${formatBytes(file.size)})...`;
        }
        startBtn.disabled = true;
        startVMBtn.disabled = true;
        loadIsoBtn.disabled = true;

        const arrayBuffer = await file.arrayBuffer();
        selectedIsoBuffer = new Uint8Array(arrayBuffer);
        selectedIsoName = file.name;
        cachedIsoBuffer = null;
    selectedIsoSource = `Local • ${file.name}`;
    setIsoInfo(`Local • ${file.name} (${formatBytes(file.size)})`);
    loadingDetail.textContent = `Loaded ${file.name}. Click “Start VM” to boot.`;
    loadingOverlay.classList.add('hidden');
    updateStatus('ISO loaded locally', 'Stopped');
        showNotification(`✅ Loaded ${file.name}`, 'success');
        startBtn.disabled = false;
        startVMBtn.disabled = false;
        loadIsoBtn.disabled = false;
    } catch (error) {
        console.error('Failed to read ISO file:', error);
        showNotification('❌ Failed to read ISO file', 'error');
        if (loadingDetail) {
            loadingDetail.textContent = 'Could not read the selected ISO. Please try again or choose a different file.';
            loadingDetail.style.color = '#F44336';
        }
        loadingOverlay.classList.add('hidden');
        startBtn.disabled = false;
        startVMBtn.disabled = false;
        loadIsoBtn.disabled = false;
    }
});

// About modal
aboutBtn.addEventListener('click', () => {
    aboutModal.classList.add('active');
});

closeModal.addEventListener('click', () => {
    aboutModal.classList.remove('active');
});

window.addEventListener('click', (e) => {
    if (e.target === aboutModal) {
        aboutModal.classList.remove('active');
    }
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    // Ctrl+Alt+R: Restart VM
    if (e.ctrlKey && e.altKey && e.key === 'r' && isRunning) {
        e.preventDefault();
        restartVM();
    }
    
    // Ctrl+Alt+S: Screenshot
    if (e.ctrlKey && e.altKey && e.key === 's' && isRunning) {
        e.preventDefault();
        takeScreenshot();
    }
    
    // F11: Fullscreen
    if (e.key === 'F11' && isRunning) {
        e.preventDefault();
        toggleFullscreen();
    }
});

// Handle fullscreen changes
document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) {
        fullscreenBtn.textContent = '🗗 Exit Fullscreen';
    } else {
        fullscreenBtn.textContent = '⛶ Fullscreen';
    }
});

// Initial button states
stopBtn.disabled = true;
restartBtn.disabled = true;
screenshotBtn.disabled = false;
fullscreenBtn.disabled = false;
saveStateBtn.disabled = false;

// Check for saved state on load
window.addEventListener('load', () => {
    const hasSavedState = localStorage.getItem('vm-state');
    if (hasSavedState) {
        console.log('💾 Saved VM state found');
    }

    if (window.location.protocol === 'file:') {
        console.warn('⚠️ WebAssembly assets cannot be fetched over file://. Please serve vm.html via a local HTTP server.');
        showNotification('⚠️ Serve this page via a local web server for the VM to load.', 'warning');
        if (loadingDetail) {
            loadingDetail.textContent = 'Tip: run `python3 -m http.server` in this folder and open http://localhost:8000/vm.html';
            loadingDetail.style.color = '#FFB020';
        }
    }
});

// Prevent accidental page close when VM is running
window.addEventListener('beforeunload', (e) => {
    if (isRunning) {
        e.preventDefault();
        e.returnValue = 'VM is still running. Are you sure you want to leave?';
        return e.returnValue;
    }
});

// Console welcome message
console.log('%c╔════════════════════════════════════════╗', 'color: #2196F3;');
console.log('%c║   �️ GUI Linux VM - v86 Edition      ║', 'color: #2196F3; font-weight: bold;');
console.log('%c╚════════════════════════════════════════╝', 'color: #2196F3;');
console.log('%c\nInteraction tips:', 'color: #00BCD4; font-weight: bold;');
console.log('%c• Use your mouse to click on the desktop', 'color: #00BCD4;');
console.log('%c• Try the menu button and applications', 'color: #00BCD4;');
console.log('%c• Right-click for context menus', 'color: #00BCD4;');
console.log('%c• Keyboard shortcuts: Ctrl+Alt+R (restart), Ctrl+Alt+S (screenshot)', 'color: #00BCD4;');
console.log('%c\nEnjoy your GUI desktop! 🚀', 'color: #4CAF50; font-weight: bold;');
