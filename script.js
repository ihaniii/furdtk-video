// Diagnostic Global Error Boundary
window.onerror = function(message, source, lineno, colno, error) {
    alert("حدث خطأ في التشغيل: " + message + "\nالسطر: " + lineno + "\nالملف: " + source);
    return false;
};

window.onunhandledrejection = function(event) {
    alert("حدث خطأ غير متوقع: " + event.reason);
};

// App State & Configuration
const imagesList = [
    { id: 'brand_logo', name: 'شعار فرضتك', url: 'images/logo.jpg' },
    { id: 'baskets', name: 'سلة المنتجات العضوية', url: 'images/baskets.png' },
    { id: 'strawberries', name: 'الفراولة الطازجة', url: 'images/strawberries.png' },
    { id: 'vegetables', name: 'خضار المزرعة اليومي', url: 'images/vegetables.png' }
];

let slides = [
    {
        id: 1,
        textAr: 'فرضتك | FURDTK',
        textEn: 'Quality is Always Fresh',
        duration: 4,
        textEffect: 'fade-up-glow',
        imageEffect: 'zoom-in',
        imageId: 'brand_logo',
        customImage: null
    },
    {
        id: 2,
        textAr: 'فواكه موسمية طازجة ومنعشة',
        textEn: 'Fresh & Juicy Seasonal Fruits',
        duration: 4.5,
        textEffect: 'kinetic-slide',
        imageEffect: 'pan-right',
        imageId: 'strawberries',
        customImage: null
    },
    {
        id: 3,
        textAr: 'خضروات قطف اليوم من المزرعة',
        textEn: 'Daily Harvest Organic Vegetables',
        duration: 4.5,
        textEffect: 'split-reveal',
        imageEffect: 'pan-left',
        imageId: 'vegetables',
        customImage: null
    },
    {
        id: 4,
        textAr: 'حمل تطبيق فرضتك الآن',
        textEn: 'Download FURDTK App Now',
        duration: 4,
        textEffect: 'classic-elegant',
        imageEffect: 'zoom-in',
        imageId: 'brand_logo',
        customImage: null
    }
];

let activeSlideIndex = 0;
let isPlaying = false;
let currentTime = 0; // Current playback time in seconds
let lastFrameTime = 0;
let animationFrameId = null;
let lastSlideIndex = -1;

// DOM Elements
const canvas = document.getElementById('video-canvas');
const ctx = canvas.getContext('2d');
const timelineContainer = document.getElementById('timeline-container');
const btnAddSlide = document.getElementById('btn-add-slide');
const btnPlayPause = document.getElementById('btn-play-pause');
const btnStop = document.getElementById('btn-stop');
const progressTrack = document.getElementById('progress-track');
const progressFill = document.getElementById('progress-fill');
const currentTimerLabel = document.getElementById('current-time');
const totalTimerLabel = document.getElementById('total-time');
const preloadedImagesGrid = document.getElementById('preloaded-images-grid');
const inpVideoFormat = document.getElementById('inp-video-format');
let currentFormat = '16-9';

// Inspector Inputs
const inpTextAr = document.getElementById('inp-text-ar');
const inpTextEn = document.getElementById('inp-text-en');
const inpDuration = document.getElementById('inp-duration');
const inpTextEffect = document.getElementById('inp-text-effect');
const inpImageEffect = document.getElementById('inp-image-effect');
const inpCustomFile = document.getElementById('inp-custom-file');

// Export Elements
const btnExportMp4 = document.getElementById('btn-export-mp4');
const btnExportWebm = document.getElementById('btn-export-webm');
const exportModal = document.getElementById('export-modal');
const exportPercentage = document.getElementById('export-percentage');
const progressCircle = document.getElementById('progress-circle');
const exportSuccessActions = document.getElementById('export-success-actions');
const btnDownloadVideo = document.getElementById('btn-download-video');
const btnCloseModal = document.getElementById('btn-close-modal');

// Audio Context & Synthesizer
let audioCtx = null;
let synthInterval = null;
let isMuted = false;
const btnAudioMute = document.getElementById('btn-audio-mute');
let audioDestination = null; // Stream node for recorder
let customAudio = null;
let customAudioSource = null;

// Voiceover state variables
let voiceoverMode = 'none'; // 'none', 'whole', 'slide'
let voiceMediaRecorder = null;
let voiceChunks = [];
let isVoiceRecording = false;
let recordingType = null; // 'whole' or 'slide'
let isExporting = false;

let globalVoiceoverBlob = null;
let globalVoiceoverUrl = null;
let globalVoiceoverAudio = null;
let globalVoiceoverSource = null;

// Gemini AI API Key
let geminiApiKey = localStorage.getItem('gemini_api_key') || '';

// Reusable audio element connector to mix into Web Audio context and capture stream
function connectVoiceoverAudio(audioEl) {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        audioDestination = audioCtx.createMediaStreamDestination();
    }
    try {
        const source = audioCtx.createMediaElementSource(audioEl);
        source.connect(audioCtx.destination);
        if (audioDestination) {
            source.connect(audioDestination);
        }
        return source;
    } catch (e) {
        console.warn("Audio element already connected or Web Audio error", e);
        return null;
    }
}

// Image Preloader cache
const imageCache = {};

// Initialize application
window.addEventListener('DOMContentLoaded', async () => {
    initPreloadedImages();
    await preloadImages();
    renderTimeline();
    selectSlide(0);
    updateTotalTimeLabel();
    setupEventListeners();
    initVoiceoverControls();
    initGeminiAI();
    
    // Draw initial frame
    drawFrame(0);
});

// Init visual list of preloaded images
function initPreloadedImages() {
    preloadedImagesGrid.innerHTML = '';
    imagesList.forEach(img => {
        const div = document.createElement('div');
        div.className = 'image-option';
        div.dataset.id = img.id;
        
        // Render image thumbnail and a delete button overlay
        div.innerHTML = `
            <img src="${img.url}" alt="${img.name}" title="${img.name}">
            <button class="img-delete-btn" onclick="deleteImage('${img.id}', event)">
                <i class="fa-solid fa-xmark"></i>
            </button>
        `;
        div.onclick = () => selectPreloadedImage(img.id);
        preloadedImagesGrid.appendChild(div);
    });
}

// Delete an image from selection list and clean up references
window.deleteImage = function(id, event) {
    event.stopPropagation();
    playAudioEffect('click');

    if (imagesList.length <= 1) {
        alert('يجب أن تتوفر صورة واحدة على الأقل في القائمة.');
        return;
    }

    // Remove from array list
    const index = imagesList.findIndex(img => img.id === id);
    if (index !== -1) {
        imagesList.splice(index, 1);
    }

    // Remove from image cache memory
    delete imageCache[id];

    // If any active slide was referencing the deleted image, fall back to the first available
    slides.forEach(slide => {
        if (slide.imageId === id) {
            slide.imageId = imagesList[0].id;
            slide.customImage = null;
        }
    });

    // Re-render UI views
    initPreloadedImages();
    renderTimeline();
    selectSlide(activeSlideIndex);
};

// Preload images into memory
function preloadImages() {
    const promises = [];
    
    // Preload slide images
    imagesList.forEach(img => {
        promises.push(new Promise((resolve) => {
            const domImage = new Image();
            domImage.src = img.url;
            domImage.onload = () => {
                imageCache[img.id] = domImage;
                resolve();
            };
            domImage.onerror = () => resolve();
        }));
    });
    
    // Preload shared brand logo
    promises.push(new Promise((resolve) => {
        const logoImg = new Image();
        logoImg.src = 'images/logo.jpg';
        logoImg.onload = () => {
            imageCache['brand_logo'] = logoImg;
            resolve();
        };
        logoImg.onerror = () => resolve();
    }));

    return Promise.all(promises);
}

// Render the Timeline Slide Cards
function renderTimeline() {
    timelineContainer.innerHTML = '';
    slides.forEach((slide, index) => {
        const activeClass = index === activeSlideIndex ? 'active' : '';
        const card = document.createElement('div');
        card.className = `slide-card ${activeClass}`;
        card.dataset.index = index;

        // Image source preview
        let imgSrc = '';
        if (slide.customImage) {
            imgSrc = slide.customImage;
        } else {
            const matchedImg = imagesList.find(i => i.id === slide.imageId);
            imgSrc = matchedImg ? matchedImg.url : 'images/baskets.png';
        }

        card.innerHTML = `
            <div class="slide-card-header">
                <span class="slide-badge">المشهد ${index + 1} (${slide.duration}ث)</span>
                <div class="slide-controls-btn">
                    <button class="icon-btn danger" onclick="deleteSlide(${index}, event)">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            </div>
            <img class="slide-card-thumb" src="${imgSrc}">
            <div class="slide-card-text">${slide.textAr || '(بدون نص)'}</div>
        `;

        card.onclick = () => selectSlide(index);
        timelineContainer.appendChild(card);
    });
}

// Select a slide to inspect & update editor view
function selectSlide(index) {
    if (index < 0 || index >= slides.length) return;
    activeSlideIndex = index;
    
    // Play UI sound effect
    playAudioEffect('click');
    
    // UI Update
    document.querySelectorAll('.slide-card').forEach((c, idx) => {
        if (idx === index) c.classList.add('active');
        else c.classList.remove('active');
    });

    const slide = slides[index];
    inpTextAr.value = slide.textAr;
    inpTextEn.value = slide.textEn;
    inpDuration.value = slide.duration;
    inpTextEffect.value = slide.textEffect;
    inpImageEffect.value = slide.imageEffect;

    // Set selected image visual class
    document.querySelectorAll('.image-option').forEach(opt => {
        if (opt.dataset.id === slide.imageId && !slide.customImage) {
            opt.classList.add('selected');
        } else {
            opt.classList.remove('selected');
        }
    });

    // Jump timeline to the start of this slide
    let timeSum = 0;
    for (let i = 0; i < index; i++) {
        timeSum += slides[i].duration;
    }
    currentTime = timeSum;
    updateProgressBar();
    drawFrame(currentTime);
    if (typeof updateSlideRecUI === 'function') {
        updateSlideRecUI();
    }
}

// Add new empty slide
function addSlide() {
    playAudioEffect('click');
    const newId = slides.length ? Math.max(...slides.map(s => s.id)) + 1 : 1;
    const newSlide = {
        id: newId,
        textAr: 'عنوان المشهد الجديد',
        textEn: 'New Slide Title',
        duration: 4,
        textEffect: 'kinetic-slide',
        imageEffect: 'zoom-in',
        imageId: 'baskets',
        customImage: null
    };
    slides.push(newSlide);
    renderTimeline();
    updateTotalTimeLabel();
    selectSlide(slides.length - 1);
}

// Delete slide
window.deleteSlide = function(index, event) {
    event.stopPropagation();
    playAudioEffect('click');
    if (slides.length <= 1) {
        alert('يجب أن يحتوي الفيديو على مشهد واحد على الأقل.');
        return;
    }
    if (slides[index] && slides[index].voiceoverAudio) {
        try {
            slides[index].voiceoverAudio.pause();
        } catch (e) {}
    }
    slides.splice(index, 1);
    
    if (activeSlideIndex >= slides.length) {
        activeSlideIndex = slides.length - 1;
    }
    renderTimeline();
    updateTotalTimeLabel();
    selectSlide(activeSlideIndex);
};

// Select Background Image
function selectPreloadedImage(id) {
    const slide = slides[activeSlideIndex];
    slide.imageId = id;
    slide.customImage = null;
    
    // Update thumbnail in timeline
    renderTimeline();
    
    // UI selection update
    document.querySelectorAll('.image-option').forEach(opt => {
        if (opt.dataset.id === id) opt.classList.add('selected');
        else opt.classList.remove('selected');
    });

    drawFrame(currentTime);
}

// Update Total Video Time Label
function getTotalDuration() {
    return slides.reduce((acc, slide) => acc + slide.duration, 0);
}

function updateTotalTimeLabel() {
    const total = getTotalDuration();
    totalTimerLabel.textContent = formatTime(total);
}

// Helper formatting seconds into mm:ss
function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
}

// Web Audio API Synthesizer (Organic Groove Track)
function startSynth() {
    if (isMuted) return;
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        audioDestination = audioCtx.createMediaStreamDestination();
    }
    
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }

    let beat = 0;
    const tempo = 120; // BPM
    const noteInterval = 60 / tempo / 2; // 8th note interval in seconds

    // Synthesize looping sequence
    let nextNoteTime = audioCtx.currentTime;

    function scheduler() {
        while (nextNoteTime < audioCtx.currentTime + 0.1) {
            playSynthStep(beat, nextNoteTime);
            nextNoteTime += noteInterval;
            beat = (beat + 1) % 16;
        }
    }

    synthInterval = setInterval(scheduler, 50);
}

function stopSynth() {
    if (synthInterval) {
        clearInterval(synthInterval);
        synthInterval = null;
    }
}

// Generates retro fresh synth notes dynamically
function playSynthStep(beat, time) {
    if (!audioCtx) return;

    // Output to speakers and record stream
    const masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(0.12, time);
    masterGain.connect(audioCtx.destination);
    if (audioDestination) {
        masterGain.connect(audioDestination);
    }

    // 1. Kick Drum (Beats 0, 4, 8, 12)
    if (beat % 4 === 0) {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(masterGain);

        osc.frequency.setValueAtTime(150, time);
        osc.frequency.exponentialRampToValueAtTime(0.01, time + 0.3);
        gain.gain.setValueAtTime(1.2, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.3);

        osc.start(time);
        osc.stop(time + 0.3);
    }

    // 2. High hat on off-beats
    if (beat % 2 === 1) {
        const noise = audioCtx.createOscillator(); // Or filtered white noise
        const gain = audioCtx.createGain();
        noise.type = 'triangle';
        noise.connect(gain);
        gain.connect(masterGain);

        noise.frequency.setValueAtTime(10000, time);
        gain.gain.setValueAtTime(0.08, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);

        noise.start(time);
        noise.stop(time + 0.06);
    }

    // 3. Melodic organic pluck notes
    // Pentatonic scale of G major: G (196Hz), A (220Hz), B (247Hz), D (293Hz), E (329Hz), G (392Hz)
    const melody = [196, 220, 247, 293, 329, 392, 440, 587];
    const sequence = [0, -1, 3, 5, 2, -1, 4, 7, 1, -1, 3, 6, 2, 5, 1, 0];
    const noteIdx = sequence[beat];

    if (noteIdx !== -1 && beat % 2 === 0) {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.connect(gain);
        gain.connect(masterGain);

        const freq = melody[noteIdx];
        osc.frequency.setValueAtTime(freq, time);
        gain.gain.setValueAtTime(0.4, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.4);

        osc.start(time);
        osc.stop(time + 0.4);
    }
}

// Play synthesized sound effects (Swoosh, Chimes, Clicks)
function playAudioEffect(type, timeOffset = 0) {
    if (isMuted && !audioDestination) return; // Record even if muted!
    
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        audioDestination = audioCtx.createMediaStreamDestination();
    }
    
    const time = audioCtx.currentTime + timeOffset;
    
    // Custom routing node
    const effectGain = audioCtx.createGain();
    effectGain.connect(audioCtx.destination);
    if (audioDestination) {
        effectGain.connect(audioDestination);
    }
    
    if (type === 'swoosh') {
        // Synthesize transition sweeps using frequency sweep on sawtooth oscillator
        const osc = audioCtx.createOscillator();
        const filter = audioCtx.createBiquadFilter();
        const gain = audioCtx.createGain();
        
        osc.type = 'sawtooth';
        filter.type = 'bandpass';
        filter.Q.setValueAtTime(3.0, time);
        
        osc.frequency.setValueAtTime(60, time);
        osc.frequency.exponentialRampToValueAtTime(650, time + 0.45);
        filter.frequency.setValueAtTime(80, time);
        filter.frequency.exponentialRampToValueAtTime(750, time + 0.45);
        
        gain.gain.setValueAtTime(0.001, time);
        gain.gain.linearRampToValueAtTime(0.12, time + 0.15);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.5);
        
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(effectGain);
        
        osc.start(time);
        osc.stop(time + 0.55);
    } else if (type === 'chime') {
        // Outro chime: chord G6 (1567Hz) -> B6 (1975Hz) -> D7 (2349Hz) -> G7 (3135Hz)
        const notes = [1567.98, 1975.53, 2349.32, 3135.96];
        notes.forEach((freq, idx) => {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, time + idx * 0.08);
            
            gain.gain.setValueAtTime(0.0, time);
            gain.gain.linearRampToValueAtTime(0.08, time + idx * 0.08 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, time + idx * 0.08 + 1.2);
            
            osc.connect(gain);
            gain.connect(effectGain);
            
            osc.start(time + idx * 0.08);
            osc.stop(time + idx * 0.08 + 1.3);
        });
    } else if (type === 'click') {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(750, time);
        osc.frequency.exponentialRampToValueAtTime(180, time + 0.08);
        
        gain.gain.setValueAtTime(0.08, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
        
        osc.connect(gain);
        gain.connect(effectGain);
        osc.start(time);
        osc.stop(time + 0.09);
    }
}

// Setup Event Listeners
function setupEventListeners() {
    btnAddSlide.addEventListener('click', addSlide);
    
    btnPlayPause.addEventListener('click', () => {
        if (isPlaying) {
            pauseVideo();
        } else {
            playVideo();
        }
    });

    btnStop.addEventListener('click', () => {
        pauseVideo();
        lastSlideIndex = -1;
        currentTime = 0;
        if (customAudio) customAudio.currentTime = 0;
        syncAudioPlayback();
        selectSlide(0);
        updateProgressBar();
        drawFrame(0);
    });

    progressTrack.addEventListener('click', (e) => {
        const rect = progressTrack.getBoundingClientRect();
        const clickRatio = (e.clientX - rect.left) / rect.width;
        const total = getTotalDuration();
        currentTime = clickRatio * total;
        if (customAudio) customAudio.currentTime = currentTime;
        syncAudioPlayback();
        updateProgressBar();
        drawFrame(currentTime);
    });

    // Inputs listener -> state updating
    inpTextAr.addEventListener('input', () => {
        slides[activeSlideIndex].textAr = inpTextAr.value;
        renderTimeline();
        drawFrame(currentTime);
    });

    inpTextEn.addEventListener('input', () => {
        slides[activeSlideIndex].textEn = inpTextEn.value;
        drawFrame(currentTime);
    });

    inpDuration.addEventListener('change', () => {
        let val = parseFloat(inpDuration.value);
        if (isNaN(val) || val < 1) val = 1;
        slides[activeSlideIndex].duration = val;
        renderTimeline();
        updateTotalTimeLabel();
        drawFrame(currentTime);
    });

    inpTextEffect.addEventListener('change', () => {
        slides[activeSlideIndex].textEffect = inpTextEffect.value;
        drawFrame(currentTime);
    });

    inpImageEffect.addEventListener('change', () => {
        slides[activeSlideIndex].imageEffect = inpImageEffect.value;
        drawFrame(currentTime);
    });

    // Custom image upload
    inpCustomFile.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const dataUrl = event.target.result;
            const img = new Image();
            img.src = dataUrl;
            img.onload = () => {
                // Cache custom image with unique base ID
                const customId = 'custom_' + Date.now();
                imageCache[customId] = img;
                
                // Assign to slide
                const slide = slides[activeSlideIndex];
                slide.customImage = dataUrl;
                slide.imageId = customId;
                
                renderTimeline();
                drawFrame(currentTime);
            };
        };
        reader.readAsDataURL(file);
    });

    // Mute synthesizer audio
    btnAudioMute.addEventListener('click', () => {
        isMuted = !isMuted;
        if (isMuted) {
            stopSynth();
            if (customAudio) customAudio.muted = true;
            btnAudioMute.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';
        } else {
            if (isPlaying && !customAudio) startSynth();
            if (customAudio) customAudio.muted = false;
            btnAudioMute.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
        }
    });

    // Custom background audio upload
    const inpCustomAudio = document.getElementById('inp-custom-audio');
    inpCustomAudio.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        playAudioEffect('click');
        const fileURL = URL.createObjectURL(file);

        if (!customAudio) {
            customAudio = new Audio();
            customAudio.crossOrigin = 'anonymous';
        }
        customAudio.src = fileURL;
        customAudio.load();

        customAudio.oncanplaythrough = () => {
            // Mute background synth loop
            stopSynth();
            
            if (!audioCtx) {
                audioCtx = new (window.AudioContext || window.webkitAudioContext)();
                audioDestination = audioCtx.createMediaStreamDestination();
            }
            
            if (!customAudioSource) {
                customAudioSource = audioCtx.createMediaElementSource(customAudio);
                customAudioSource.connect(audioCtx.destination);
                if (audioDestination) {
                    customAudioSource.connect(audioDestination);
                }
            }

            // Sync visual track metadata card
            document.querySelector('.audio-title').textContent = file.name.substring(0, 16) + '...';
            document.querySelector('.audio-author').textContent = 'الملف المرفوع';
        };
    });

    // Video Format Change Trigger
    inpVideoFormat.addEventListener('change', () => {
        playAudioEffect('click');
        updateVideoFormat(inpVideoFormat.value);
    });

    // Export Process Triggers
    btnExportMp4.addEventListener('click', () => exportVideoFile('mp4'));
    btnExportWebm.addEventListener('click', () => exportVideoFile('webm'));
    
    btnCloseModal.addEventListener('click', () => {
        exportModal.classList.remove('active');
    });
}

// Update aspect ratio of canvas and display element
function updateVideoFormat(format) {
    currentFormat = format;
    const videoFrame = document.querySelector('.video-frame');
    
    switch(format) {
        case '16-9':
            canvas.width = 1920;
            canvas.height = 1080;
            videoFrame.style.aspectRatio = '16/9';
            break;
        case '9-16':
            canvas.width = 1080;
            canvas.height = 1920;
            videoFrame.style.aspectRatio = '9/16';
            break;
        case '1-1':
            canvas.width = 1080;
            canvas.height = 1080;
            videoFrame.style.aspectRatio = '1/1';
            break;
        case '32-9':
            canvas.width = 1920;
            canvas.height = 540;
            videoFrame.style.aspectRatio = '32/9';
            break;
        case '4-5':
            canvas.width = 1080;
            canvas.height = 1350;
            videoFrame.style.aspectRatio = '4/5';
            break;
    }
    
    drawFrame(currentTime);
}

// Playback Logic
function playVideo() {
    if (isPlaying) return;
    isPlaying = true;
    lastSlideIndex = -1;
    btnPlayPause.innerHTML = '<i class="fa-solid fa-pause"></i>';
    lastFrameTime = performance.now();
    
    if (customAudio) {
        customAudio.currentTime = currentTime;
        customAudio.play();
    } else {
        startSynth();
    }
    
    syncAudioPlayback();
    
    animationFrameId = requestAnimationFrame(videoLoop);
}

function pauseVideo() {
    if (!isPlaying) return;
    isPlaying = false;
    btnPlayPause.innerHTML = '<i class="fa-solid fa-play"></i>';
    
    if (customAudio) {
        customAudio.pause();
    } else {
        stopSynth();
    }
    
    syncAudioPlayback();
    
    cancelAnimationFrame(animationFrameId);
}

function videoLoop(now) {
    if (!isPlaying) return;

    const delta = (now - lastFrameTime) / 1000;
    lastFrameTime = now;
    
    currentTime += delta;
    const totalDuration = getTotalDuration();

    if (currentTime >= totalDuration) {
        currentTime = 0; // Loop or stop
        pauseVideo();
        selectSlide(0);
        updateProgressBar();
        drawFrame(0);
        return;
    }

    updateProgressBar();
    drawFrame(currentTime);
    
    // Sync Timeline selected card
    let timeSum = 0;
    let foundIndex = 0;
    for (let i = 0; i < slides.length; i++) {
        timeSum += slides[i].duration;
        if (currentTime < timeSum) {
            foundIndex = i;
            break;
        }
    }
    if (foundIndex !== activeSlideIndex) {
        activeSlideIndex = foundIndex;
        // Select slide without changing timeline scroll/jumping cursor focus
        document.querySelectorAll('.slide-card').forEach((c, idx) => {
            if (idx === foundIndex) c.classList.add('active');
            else c.classList.remove('active');
        });
        // Sync active inputs
        const slide = slides[foundIndex];
        inpTextAr.value = slide.textAr;
        inpTextEn.value = slide.textEn;
        inpDuration.value = slide.duration;
        inpTextEffect.value = slide.textEffect;
        inpImageEffect.value = slide.imageEffect;
    }

    syncAudioPlayback();

    animationFrameId = requestAnimationFrame(videoLoop);
}

function updateProgressBar() {
    const total = getTotalDuration();
    const ratio = Math.min(100, (currentTime / total) * 100);
    progressFill.style.width = `${ratio}%`;
    currentTimerLabel.textContent = formatTime(currentTime);
}

// Core drawing engine
function drawFrame(globalTime) {
    const totalDur = getTotalDuration();
    if (globalTime < 0) globalTime = 0;
    if (globalTime > totalDur) globalTime = totalDur;

    // 1. Identify active slide and local slide progress time
    let timeAccumulator = 0;
    let targetSlide = slides[0];
    let slideIndex = 0;
    
    for (let i = 0; i < slides.length; i++) {
        const nextAccumulator = timeAccumulator + slides[i].duration;
        if (globalTime <= nextAccumulator) {
            targetSlide = slides[i];
            slideIndex = i;
            break;
        }
        timeAccumulator = nextAccumulator;
        if (i === slides.length - 1) { // Fallback at end
            targetSlide = slides[i];
            slideIndex = i;
        }
    }

    const localTime = globalTime - timeAccumulator;
    const progress = localTime / targetSlide.duration; // 0.0 -> 1.0

    // Trigger transition sound effects when crossing slide boundaries
    if (slideIndex !== lastSlideIndex) {
        if (lastSlideIndex !== -1) {
            playAudioEffect('swoosh');
            if (slideIndex === slides.length - 1) {
                // Outro major chime for final slide
                playAudioEffect('chime', 0.2);
            }
        }
        lastSlideIndex = slideIndex;
    }

    // Clear Canvas
    ctx.fillStyle = '#050507';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 2. Draw background image with Ken Burns effect
    const imgObj = imageCache[targetSlide.imageId];
    if (imgObj) {
        ctx.save();
        
        let scale = 1.0;
        let dx = 0;
        let dy = 0;
        let rotateRad = 0;
        
        // Define pan and zoom modifiers based on preset effects
        if (targetSlide.imageEffect === 'zoom-in') {
            scale = 1.0 + (0.15 * progress);
        } else if (targetSlide.imageEffect === 'zoom-out') {
            scale = 1.20 - (0.15 * progress);
        } else if (targetSlide.imageEffect === 'pan-right') {
            scale = 1.15;
            dx = -(scale - 1) * canvas.width * (1 - progress) * 0.5;
        } else if (targetSlide.imageEffect === 'pan-left') {
            scale = 1.15;
            dx = -(scale - 1) * canvas.width * progress * 0.5;
        } else if (targetSlide.imageEffect === 'pan-up') {
            scale = 1.15;
            dy = (scale - 1) * canvas.height * (1 - progress) * 0.5;
        } else if (targetSlide.imageEffect === 'pan-down') {
            scale = 1.15;
            dy = -(scale - 1) * canvas.height * (1 - progress) * 0.5;
        } else if (targetSlide.imageEffect === 'rotate-zoom') {
            scale = 1.0 + (0.12 * progress);
            rotateRad = (1.5 * progress) * Math.PI / 180; // 0 to 1.5 degrees
        }

        // Draw image keeping ratio
        const scaleFactor = Math.max(canvas.width / imgObj.width, canvas.height / imgObj.height) * scale;
        const w = imgObj.width * scaleFactor;
        const h = imgObj.height * scaleFactor;
        const x = (canvas.width - w) / 2 + dx;
        const y = (canvas.height - h) / 2 + dy;

        // Apply rotation if needed
        if (rotateRad !== 0) {
            ctx.translate(canvas.width / 2, canvas.height / 2);
            ctx.rotate(rotateRad);
            ctx.translate(-canvas.width / 2, -canvas.height / 2);
        }

        if (targetSlide.imageId === 'brand_logo') {
            // Crop out the 8% white outer borders from the source image
            const sx = imgObj.width * 0.08;
            const sy = imgObj.height * 0.08;
            const sw = imgObj.width * 0.84;
            const sh = imgObj.height * 0.84;
            ctx.drawImage(imgObj, sx, sy, sw, sh, x, y, w, h);
        } else {
            ctx.drawImage(imgObj, x, y, w, h);
        }
        ctx.restore();
    }

    // 3. Apply Cinematic Gradient overlay
    const overlayGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    overlayGrad.addColorStop(0, 'rgba(0, 0, 0, 0.4)');
    overlayGrad.addColorStop(0.5, 'rgba(0, 0, 0, 0.2)');
    overlayGrad.addColorStop(1, 'rgba(0, 0, 0, 0.85)');
    ctx.fillStyle = overlayGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 4. Draw Logo (Top-Left Accent branding)
    const logoImg = imageCache['brand_logo'];
    if (logoImg) {
        ctx.save();
        ctx.beginPath();
        drawRoundRectPath(ctx, 80, 80, 75, 75, 16);
        ctx.clip();
        // Crop 8% off the source margins to remove the white borders in watermark
        const sx = logoImg.width * 0.08;
        const sy = logoImg.height * 0.08;
        const sw = logoImg.width * 0.84;
        const sh = logoImg.height * 0.84;
        ctx.drawImage(logoImg, sx, sy, sw, sh, 80, 80, 75, 75);
        ctx.restore();
    } else {
        ctx.fillStyle = '#a3e635'; // Lime green
        ctx.beginPath();
        drawRoundRectPath(ctx, 80, 80, 75, 75, 16);
        ctx.fill();
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 28px Cairo';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    // Draw only bilingual brand name
    ctx.fillText('فرضتك | FURDTK', 175, 118);

    // 5. Draw Dynamic Text Effects
    drawTextWithEffects(targetSlide, progress);
}

// Kinetic & Premium typography drawer with responsive multi-line wrapping
function drawTextWithEffects(slide, progress) {
    const midX = canvas.width / 2;
    
    // Responsive text positioning based on format
    let midY = canvas.height * 0.72;
    if (currentFormat === '9-16') {
        midY = canvas.height * 0.60;
    } else if (currentFormat === '32-9') {
        midY = canvas.height * 0.56;
    } else if (currentFormat === '1-1' || currentFormat === '4-5') {
        midY = canvas.height * 0.68;
    }

    // Responsive fonts
    const baseArFontSize = Math.min(canvas.width * 0.065, 80);
    const baseEnFontSize = Math.min(canvas.width * 0.035, 40);
    const maxTextWidth = canvas.width * 0.85;
    
    ctx.save();
    
    // Shadows
    ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
    ctx.shadowBlur = 25;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 4;

    const effect = slide.textEffect;

    // Local timing segments
    const entryDuration = 0.20; // first 20% is entry animation
    const exitDuration = 0.15; // last 15% is exit animation
    
    let alpha = 1.0;
    let offsetY = 0;
    let letterRevealCount = 1.0;
    let scaleFactor = 1.0;

    // Stable state pulsating for Neon-pulse
    if (effect === 'neon-pulse') {
        ctx.shadowColor = 'rgba(163, 230, 53, 0.9)';
        ctx.shadowBlur = 15 + Math.sin(progress * Math.PI * 8) * 15;
        scaleFactor = 1.0 + Math.sin(progress * Math.PI * 8) * 0.03;
    }

    if (progress < entryDuration) {
        const t = progress / entryDuration; // 0.0 -> 1.0
        const ease = 1 - Math.pow(1 - t, 3);
        
        if (effect === 'fade-up-glow') {
            alpha = ease;
            offsetY = (1 - ease) * 60;
            ctx.shadowColor = `rgba(163, 230, 53, ${ease * 0.7})`;
            ctx.shadowBlur = 40;
        } else if (effect === 'kinetic-slide') {
            alpha = ease;
            offsetY = (1 - ease) * 100;
        } else if (effect === 'split-reveal') {
            alpha = 1.0;
            letterRevealCount = t;
        } else if (effect === 'typewriter') {
            letterRevealCount = progress; // Typewriter typing progress
        } else if (effect === 'blur-reveal') {
            alpha = ease;
            if (ctx && 'filter' in ctx) {
                try {
                    ctx.filter = `blur(${(1 - ease) * 25}px)`;
                } catch (e) {
                    console.warn(e);
                }
            }
        } else if (effect === 'bounce-in') {
            // Elastic bounce ease
            const bounce = Math.sin(t * Math.PI * 2.5) * Math.pow(2, -10 * t) + 1;
            scaleFactor = bounce;
            alpha = Math.min(1.0, t * 1.5);
        } else {
            alpha = ease;
        }
    } else if (progress > 1 - exitDuration) {
        const t = (1 - progress) / exitDuration; // 1.0 -> 0.0
        const ease = t * t; // ease in
        alpha = ease;
        if (effect === 'kinetic-slide') {
            offsetY = (ease - 1) * 80;
        } else if (effect === 'blur-reveal') {
            if (ctx && 'filter' in ctx) {
                try {
                    ctx.filter = `blur(${(1 - ease) * 25}px)`;
                } catch (e) {
                    console.warn(e);
                }
            }
        } else if (effect === 'bounce-in') {
            scaleFactor = ease;
        }
    }

    // Apply scale matrix if active
    if (scaleFactor !== 1.0) {
        ctx.translate(midX, midY);
        ctx.scale(scaleFactor, scaleFactor);
        ctx.translate(-midX, -midY);
    }

    let arTextHeight = 0;

    // DRAW ARABIC TEXT (PRIMARY)
    if (slide.textAr) {
        ctx.font = `900 ${baseArFontSize}px Cairo`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.direction = 'rtl';
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = alpha;

        const lineHeight = baseArFontSize * 1.35;

        if (effect === 'kinetic-slide') {
            ctx.translate(midX, midY + offsetY);
            arTextHeight = drawWrappedText(ctx, slide.textAr, 0, 0, maxTextWidth, lineHeight, 1.0);
            ctx.translate(-midX, -(midY + offsetY));
        } else if (effect === 'split-reveal' || effect === 'typewriter') {
            arTextHeight = drawWrappedText(ctx, slide.textAr, midX, midY + offsetY, maxTextWidth, lineHeight, letterRevealCount, effect === 'typewriter');
        } else {
            arTextHeight = drawWrappedText(ctx, slide.textAr, midX, midY + offsetY, maxTextWidth, lineHeight, 1.0);
        }
    }

    // DRAW ENGLISH SUBTEXT (SECONDARY)
    if (slide.textEn) {
        ctx.font = `600 ${baseEnFontSize}px Outfit`;
        ctx.fillStyle = '#a3e635'; // Lime green
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.direction = 'ltr';
        ctx.globalAlpha = alpha;

        if (effect === 'fade-up-glow' || effect === 'neon-pulse') {
            ctx.shadowColor = 'rgba(163, 230, 53, 0.8)';
            ctx.shadowBlur = 20;
        }

        const lineHeight = baseEnFontSize * 1.35;
        // Position English subtitle below the rendered Arabic text height
        const subtitleOffset = arTextHeight > 0 ? (arTextHeight / 2) + 35 : 60;
        drawWrappedText(ctx, slide.textEn, midX, midY + subtitleOffset + offsetY * 0.7, maxTextWidth, lineHeight, 1.0);
    }

    ctx.restore();
}

// Multi-line canvas wrapping draw utility with typewriter cursor support
function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, textRevealCount = 1.0, showCursor = false) {
    const words = text.split(' ');
    let line = '';
    const lines = [];
    
    for (let n = 0; n < words.length; n++) {
        let testLine = line + words[n] + ' ';
        let metrics = ctx.measureText(testLine);
        let testWidth = metrics.width;
        if (testWidth > maxWidth && n > 0) {
            lines.push(line);
            line = words[n] + ' ';
        } else {
            line = testLine;
        }
    }
    lines.push(line);
    
    const totalHeight = lines.length * lineHeight;
    let startY = y - (totalHeight / 2) + (lineHeight / 2);
    
    const fullText = lines.join(' ');
    const revealLen = Math.floor(fullText.length * textRevealCount);
    let charsDrawn = 0;
    
    // Blinking cursor state
    const isBlinkingOn = Math.floor(Date.now() / 400) % 2 === 0;
    
    for (let i = 0; i < lines.length; i++) {
        const lineText = lines[i].trim();
        const remainingToReveal = revealLen - charsDrawn;
        
        if (remainingToReveal <= 0) break;
        
        if (textRevealCount < 1.0) {
            const isLastRevealLine = (charsDrawn + lineText.length) >= revealLen;
            let textToDraw = lineText.substring(0, Math.min(lineText.length, remainingToReveal));
            
            // Draw typing cursor at active reveal character point
            if (showCursor && isLastRevealLine && isBlinkingOn) {
                textToDraw += '|';
            }
            ctx.fillText(textToDraw, x, startY + (i * lineHeight));
            charsDrawn += lineText.length + 1;
        } else {
            ctx.fillText(lineText, x, startY + (i * lineHeight));
        }
    }
    return totalHeight;
}

// MediaRecorder Video Export Loop
async function exportVideoFile(format = 'mp4') {
    pauseVideo();
    lastSlideIndex = -1;
    
    // UI state change
    exportSuccessActions.style.display = 'none';
    exportModal.classList.add('active');
    
    // Prep video recording
    const stream = canvas.captureStream(30); // 30 FPS
    
    // Setup Audio Stream from Synthesizer
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        audioDestination = audioCtx.createMediaStreamDestination();
    }
    
    // Add synthesized audio tracks
    const audioTrack = audioDestination.stream.getAudioTracks()[0];
    if (audioTrack) {
        stream.addTrack(audioTrack);
    }

    const recordedChunks = [];
    
    let selectedMimeType = 'video/mp4;codecs=h264';
    let fileExtension = 'mp4';
    
    if (format === 'webm') {
        selectedMimeType = 'video/webm;codecs=vp9,opus';
        fileExtension = 'webm';
    } else {
        // Auto-detect and prioritize MP4 formats (highly supported on Mac/Chrome/Safari)
        if (MediaRecorder.isTypeSupported('video/mp4;codecs=h264,aac')) {
            selectedMimeType = 'video/mp4;codecs=h264,aac';
        } else if (MediaRecorder.isTypeSupported('video/mp4;codecs=h264')) {
            selectedMimeType = 'video/mp4;codecs=h264';
        } else if (MediaRecorder.isTypeSupported('video/mp4')) {
            selectedMimeType = 'video/mp4';
        } else if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')) {
            selectedMimeType = 'video/webm;codecs=vp9,opus';
            fileExtension = 'webm';
        } else {
            selectedMimeType = 'video/webm';
            fileExtension = 'webm';
        }
    }

    const options = { mimeType: selectedMimeType, videoBitsPerSecond: 5000000 };
    
    let mediaRecorder;
    try {
        mediaRecorder = new MediaRecorder(stream, options);
    } catch (e) {
        // Broadest fallback
        console.warn('Selected mimeType failed, falling back to default recorder settings.');
        mediaRecorder = new MediaRecorder(stream);
        fileExtension = mediaRecorder.mimeType.includes('mp4') ? 'mp4' : 'webm';
    }

    mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
            recordedChunks.push(e.data);
        }
    };

    isExporting = true;
    currentTime = 0;
    syncAudioPlayback();

    // Play background audio source (fallback if not handled by syncAudioPlayback)
    if (customAudio) {
        customAudio.currentTime = 0;
        customAudio.play();
    } else {
        startSynth();
    }

    const totalDuration = getTotalDuration();
    let exportTime = 0;
    const intervalMs = 33; // ~30 FPS loop step

    mediaRecorder.start();

    // Fast synchronous rendering block representing record steps
    const timer = setInterval(() => {
        exportTime += intervalMs / 1000;
        currentTime = exportTime;
        
        // Render current export frames
        drawFrame(exportTime);
        syncAudioPlayback();

        // Update progress bar UI
        const percentage = Math.min(100, Math.floor((exportTime / totalDuration) * 100));
        exportPercentage.textContent = `${percentage}%`;
        
        // Radial circle progression indicator
        const radius = 50;
        const circumference = 2 * Math.PI * radius;
        const offset = circumference - (percentage / 100) * circumference;
        progressCircle.style.strokeDashoffset = offset;

        if (exportTime >= totalDuration) {
            clearInterval(timer);
            mediaRecorder.stop();
            
            isExporting = false;
            currentTime = 0;
            syncAudioPlayback();
            
            if (customAudio) {
                customAudio.pause();
                customAudio.currentTime = 0;
            } else {
                stopSynth();
            }

            // Create download link on finished recorder loop
            mediaRecorder.onstop = () => {
                const mime = mediaRecorder.mimeType || 'video/' + fileExtension;
                const blob = new Blob(recordedChunks, { type: mime });
                const videoURL = URL.createObjectURL(blob);
                
                btnDownloadVideo.onclick = () => {
                    const a = document.createElement('a');
                    a.href = videoURL;
                    a.download = `furdtk_promo_video.${fileExtension}`;
                    a.click();
                };

                // Show action buttons
                exportPercentage.textContent = '100%';
                progressCircle.style.strokeDashoffset = 0;
                exportSuccessActions.style.display = 'flex';
            };
        }
    }, intervalMs);
}

// Backwards-compatible rounded rectangle path helper for canvas
function drawRoundRectPath(ctx, x, y, width, height, radius) {
    if (ctx && typeof ctx.roundRect === 'function') {
        ctx.roundRect(x, y, width, height, radius);
    } else if (ctx) {
        // Safe fallback using arcTo
        ctx.moveTo(x + radius, y);
        ctx.arcTo(x + width, y, x + width, y + height, radius);
        ctx.arcTo(x + width, y + height, x, y + height, radius);
        ctx.arcTo(x, y + height, x, y, radius);
        ctx.arcTo(x, y, x + width, y, radius);
    }
}

// --- Voiceover & Microphone Recording Feature Logic ---

function initVoiceoverControls() {
    const inpVoiceoverMode = document.getElementById('inp-voiceover-mode');
    const wholeRecContainer = document.getElementById('whole-recording-container');
    const slideRecContainer = document.getElementById('slide-recording-container');

    const btnWholeRec = document.getElementById('btn-whole-rec');
    const btnWholePlay = document.getElementById('btn-whole-play');
    const btnWholeDel = document.getElementById('btn-whole-del');

    const btnSlideRec = document.getElementById('btn-slide-rec');
    const btnSlidePlay = document.getElementById('btn-slide-play');
    const btnSlideDel = document.getElementById('btn-slide-del');

    // Handle voiceover mode toggle
    inpVoiceoverMode.addEventListener('change', () => {
        voiceoverMode = inpVoiceoverMode.value;
        playAudioEffect('click');
        
        // Show/hide containers
        wholeRecContainer.style.display = voiceoverMode === 'whole' ? 'block' : 'none';
        slideRecContainer.style.display = voiceoverMode === 'slide' ? 'block' : 'none';
        
        updateWholeRecUI();
        updateSlideRecUI();
        syncAudioPlayback();
    });

    // --- Whole Video Voiceover Actions ---
    btnWholeRec.addEventListener('click', async () => {
        if (isVoiceRecording) {
            stopVoiceRecording();
        } else {
            await startVoiceRecording('whole');
        }
    });

    btnWholePlay.addEventListener('click', () => {
        if (globalVoiceoverAudio) {
            playAudioEffect('click');
            if (globalVoiceoverAudio.paused) {
                globalVoiceoverAudio.play();
                btnWholePlay.innerHTML = '<i class="fa-solid fa-pause"></i>';
                globalVoiceoverAudio.onended = () => {
                    btnWholePlay.innerHTML = '<i class="fa-solid fa-play"></i>';
                };
            } else {
                globalVoiceoverAudio.pause();
                btnWholePlay.innerHTML = '<i class="fa-solid fa-play"></i>';
            }
        }
    });

    btnWholeDel.addEventListener('click', () => {
        playAudioEffect('click');
        if (confirm("هل تريد حذف هذا التعليق الصوتي؟")) {
            if (globalVoiceoverAudio) {
                globalVoiceoverAudio.pause();
                globalVoiceoverAudio = null;
            }
            globalVoiceoverBlob = null;
            globalVoiceoverUrl = null;
            globalVoiceoverSource = null;
            updateWholeRecUI();
        }
    });

    // --- Slide Voiceover Actions ---
    btnSlideRec.addEventListener('click', async () => {
        if (isVoiceRecording) {
            stopVoiceRecording();
        } else {
            await startVoiceRecording('slide');
        }
    });

    btnSlidePlay.addEventListener('click', () => {
        const slide = slides[activeSlideIndex];
        if (slide && slide.voiceoverAudio) {
            playAudioEffect('click');
            if (slide.voiceoverAudio.paused) {
                slide.voiceoverAudio.play();
                btnSlidePlay.innerHTML = '<i class="fa-solid fa-pause"></i>';
                slide.voiceoverAudio.onended = () => {
                    btnSlidePlay.innerHTML = '<i class="fa-solid fa-play"></i>';
                };
            } else {
                slide.voiceoverAudio.pause();
                btnSlidePlay.innerHTML = '<i class="fa-solid fa-play"></i>';
            }
        }
    });

    btnSlideDel.addEventListener('click', () => {
        playAudioEffect('click');
        const slide = slides[activeSlideIndex];
        if (slide && confirm("هل تريد حذف التعليق الصوتي لهذا المشهد؟")) {
            if (slide.voiceoverAudio) {
                slide.voiceoverAudio.pause();
                slide.voiceoverAudio = null;
            }
            slide.voiceoverBlob = null;
            slide.voiceoverUrl = null;
            slide.voiceoverAudioSource = null;
            updateSlideRecUI();
            renderTimeline();
        }
    });
}

function updateWholeRecUI() {
    const btnWholePlay = document.getElementById('btn-whole-play');
    const btnWholeDel = document.getElementById('btn-whole-del');
    
    if (globalVoiceoverUrl) {
        btnWholePlay.style.display = 'inline-flex';
        btnWholeDel.style.display = 'inline-flex';
        btnWholePlay.innerHTML = '<i class="fa-solid fa-play"></i>';
    } else {
        btnWholePlay.style.display = 'none';
        btnWholeDel.style.display = 'none';
    }
}

function updateSlideRecUI() {
    const btnSlidePlay = document.getElementById('btn-slide-play');
    const btnSlideDel = document.getElementById('btn-slide-del');
    
    const slide = slides[activeSlideIndex];
    if (slide && slide.voiceoverUrl) {
        btnSlidePlay.style.display = 'inline-flex';
        btnSlideDel.style.display = 'inline-flex';
        btnSlidePlay.innerHTML = '<i class="fa-solid fa-play"></i>';
    } else {
        btnSlidePlay.style.display = 'none';
        btnSlideDel.style.display = 'none';
    }
}

async function startVoiceRecording(type) {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        voiceChunks = [];
        recordingType = type;
        
        // Stop playback during recording to prevent echo
        pauseVideo();
        
        voiceMediaRecorder = new MediaRecorder(stream);
        voiceMediaRecorder.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) {
                voiceChunks.push(e.data);
            }
        };
        
        voiceMediaRecorder.onstop = () => {
            const blob = new Blob(voiceChunks, { type: 'audio/webm' });
            const url = URL.createObjectURL(blob);
            const audio = new Audio(url);
            
            if (recordingType === 'whole') {
                globalVoiceoverBlob = blob;
                globalVoiceoverUrl = url;
                globalVoiceoverAudio = audio;
                globalVoiceoverAudio.addEventListener('canplaythrough', () => {
                    if (!globalVoiceoverSource) {
                        globalVoiceoverSource = connectVoiceoverAudio(globalVoiceoverAudio);
                    }
                });
                updateWholeRecUI();
            } else if (recordingType === 'slide') {
                const slide = slides[activeSlideIndex];
                if (slide) {
                    slide.voiceoverBlob = blob;
                    slide.voiceoverUrl = url;
                    slide.voiceoverAudio = audio;
                    slide.voiceoverAudio.addEventListener('canplaythrough', () => {
                        if (!slide.voiceoverAudioSource) {
                            slide.voiceoverAudioSource = connectVoiceoverAudio(slide.voiceoverAudio);
                        }
                    });
                }
                updateSlideRecUI();
                renderTimeline();
            }
            
            stream.getTracks().forEach(track => track.stop());
        };
        
        isVoiceRecording = true;
        voiceMediaRecorder.start();
        
        // Update UI status to recording
        if (type === 'whole') {
            document.getElementById('txt-whole-rec').textContent = 'إيقاف التسجيل';
            document.getElementById('whole-rec-status').style.display = 'inline-flex';
            document.getElementById('icon-whole-rec').className = 'fa-solid fa-square';
        } else {
            document.getElementById('txt-slide-rec').textContent = 'إيقاف التسجيل';
            document.getElementById('slide-rec-status').style.display = 'inline-flex';
            document.getElementById('icon-slide-rec').className = 'fa-solid fa-square';
        }
    } catch (err) {
        alert('تعذر الوصول إلى الميكروفون: ' + err.message);
    }
}

function stopVoiceRecording() {
    if (voiceMediaRecorder && isVoiceRecording) {
        voiceMediaRecorder.stop();
        isVoiceRecording = false;
        
        // Reset UI text and status
        document.getElementById('txt-whole-rec').textContent = 'ابدأ التسجيل';
        document.getElementById('whole-rec-status').style.display = 'none';
        document.getElementById('icon-whole-rec').className = 'fa-solid fa-circle';
        
        document.getElementById('txt-slide-rec').textContent = 'ابدأ التسجيل';
        document.getElementById('slide-rec-status').style.display = 'none';
        document.getElementById('icon-slide-rec').className = 'fa-solid fa-circle';
    }
}

function syncAudioPlayback() {
    // 1. Custom Background Music (if active and not muted)
    if (customAudio) {
        const shouldPlayMusic = (isPlaying || isExporting) && !isMuted;
        if (shouldPlayMusic) {
            if (customAudio.paused) {
                customAudio.play().catch(e => console.warn("customAudio play blocked", e));
            }
            if (Math.abs(customAudio.currentTime - currentTime) > 0.2) {
                customAudio.currentTime = currentTime % customAudio.duration;
            }
        } else {
            if (!customAudio.paused) customAudio.pause();
        }
    }

    // 2. Global continuous voiceover (if mode is 'whole' and exists)
    if (voiceoverMode === 'whole' && globalVoiceoverAudio) {
        const shouldPlayGlobal = (isPlaying || isExporting);
        const duration = globalVoiceoverAudio.duration;
        if (shouldPlayGlobal && currentTime < (duration || 999)) {
            if (globalVoiceoverAudio.paused) {
                globalVoiceoverAudio.play().catch(e => console.warn("globalVoiceoverAudio play blocked", e));
            }
            if (duration && Math.abs(globalVoiceoverAudio.currentTime - currentTime) > 0.2) {
                globalVoiceoverAudio.currentTime = currentTime;
            }
        } else {
            if (!globalVoiceoverAudio.paused) globalVoiceoverAudio.pause();
        }
    } else if (globalVoiceoverAudio) {
        if (!globalVoiceoverAudio.paused) globalVoiceoverAudio.pause();
    }

    // 3. Slide-specific voiceover (if mode is 'slide')
    slides.forEach((slide, index) => {
        let slideStart = 0;
        for (let i = 0; i < index; i++) {
            slideStart += slides[i].duration;
        }
        const slideEnd = slideStart + slide.duration;
        const localTime = currentTime - slideStart;

        if (voiceoverMode === 'slide' && slide.voiceoverAudio) {
            const isSlideActive = (isPlaying || isExporting) && (currentTime >= slideStart && currentTime < slideEnd);
            const audioDur = slide.voiceoverAudio.duration;
            
            if (isSlideActive && localTime < (audioDur || slide.duration)) {
                if (slide.voiceoverAudio.paused) {
                    slide.voiceoverAudio.play().catch(e => console.warn("slide audio play blocked", e));
                }
                if (audioDur && Math.abs(slide.voiceoverAudio.currentTime - localTime) > 0.2) {
                    slide.voiceoverAudio.currentTime = localTime;
                }
            } else {
                if (!slide.voiceoverAudio.paused) {
                    slide.voiceoverAudio.pause();
                }
                if (localTime < 0 || localTime > slide.duration) {
                    slide.voiceoverAudio.currentTime = 0;
                }
            }
        } else if (slide.voiceoverAudio) {
            if (!slide.voiceoverAudio.paused) {
                slide.voiceoverAudio.pause();
            }
        }
    });
}

// --- Gemini AI Assistant Integration ---

function initGeminiAI() {
    const btnApiSettings = document.getElementById('btn-api-settings');
    const apiModal = document.getElementById('api-modal');
    const btnCloseApi = document.getElementById('btn-close-api');
    const btnSaveApi = document.getElementById('btn-save-api');
    const inpApiKey = document.getElementById('inp-api-key');

    const btnAiApply = document.getElementById('btn-ai-apply');
    const inpAiPrompt = document.getElementById('inp-ai-prompt');
    const inpAiMode = document.getElementById('inp-ai-mode');

    // Load saved API key in modal input field
    inpApiKey.value = geminiApiKey;

    // Show/hide API modal
    btnApiSettings.addEventListener('click', () => {
        playAudioEffect('click');
        apiModal.classList.add('active');
    });

    btnCloseApi.addEventListener('click', () => {
        playAudioEffect('click');
        apiModal.classList.remove('active');
    });

    // Save API key
    btnSaveApi.addEventListener('click', () => {
        playAudioEffect('click');
        const key = inpApiKey.value.trim();
        geminiApiKey = key;
        localStorage.setItem('gemini_api_key', key);
        apiModal.classList.remove('active');
        playAudioEffect('chime');
    });

    // Apply AI generation
    btnAiApply.addEventListener('click', async () => {
        playAudioEffect('click');

        if (!geminiApiKey) {
            alert('يرجى تعيين مفتاح API لـ Gemini أولاً من الزر في أعلى الشاشة.');
            apiModal.classList.add('active');
            return;
        }

        const prompt = inpAiPrompt.value.trim();
        if (!prompt) {
            alert('يرجى كتابة ما تريد توليده أو تعديله.');
            return;
        }

        const mode = inpAiMode.value; // 'single' or 'multiple'
        
        // Show loading state
        btnAiApply.disabled = true;
        btnAiApply.innerHTML = '<span>جاري...</span>';
        
        try {
            const result = await callGeminiAPI(prompt, mode);
            if (result) {
                if (result.mode === 'single' && result.slide) {
                    // Update current slide
                    const slide = slides[activeSlideIndex];
                    if (slide) {
                        if (result.slide.textAr !== undefined) slide.textAr = result.slide.textAr;
                        if (result.slide.textEn !== undefined) slide.textEn = result.slide.textEn;
                        if (result.slide.duration !== undefined) slide.duration = parseFloat(result.slide.duration);
                        if (result.slide.textEffect !== undefined) slide.textEffect = result.slide.textEffect;
                        if (result.slide.imageEffect !== undefined) slide.imageEffect = result.slide.imageEffect;
                    }
                    selectSlide(activeSlideIndex);
                    renderTimeline();
                } else if (result.mode === 'multiple' && Array.isArray(result.slides)) {
                    // Rebuild slides list
                    slides = result.slides.map((s, idx) => {
                        return {
                            id: idx + 1,
                            textAr: s.textAr || 'عروض فرضتك اليومية',
                            textEn: s.textEn || 'FURDTK Daily Offers',
                            duration: parseFloat(s.duration) || 4.0,
                            textEffect: s.textEffect || 'kinetic-slide',
                            imageEffect: s.imageEffect || 'zoom-in',
                            imageId: imagesList[idx % imagesList.length].id,
                            customImage: null
                        };
                    });
                    renderTimeline();
                    selectSlide(0);
                    updateTotalTimeLabel();
                }
                playAudioEffect('chime');
                inpAiPrompt.value = ''; // Clear prompt
            }
        } catch (err) {
            alert('حدث خطأ أثناء الاتصال بـ Gemini: ' + err.message);
        } finally {
            btnAiApply.disabled = false;
            btnAiApply.innerHTML = '<span>تطبيق</span>';
        }
    });
}

async function callGeminiAPI(userPrompt, mode) {
    const systemPrompt = `You are a professional video advertising script and effects coordinator for the brand "FURDTK" (a fresh fruit and organic vegetables delivery store).
Your task is to parse the user's instructions and output a structured JSON configuration representing video slides.
You MUST output raw JSON matching the requested schema. Do not write any explanations or markdown formatting tags. Just the raw JSON content itself.

Animation presets available:
- textEffect: 'kinetic-slide', 'fade-up-glow', 'split-reveal', 'classic-elegant', 'neon-pulse', 'blur-reveal', 'typewriter', 'bounce-in'
- imageEffect: 'zoom-in', 'zoom-out', 'pan-right', 'pan-left', 'pan-up', 'pan-down', 'rotate-zoom', 'static'
- duration: number (between 2 and 15 seconds)

Mode is: '${mode}'

Response schema structure for single slide mode ('single'):
{
  "mode": "single",
  "slide": {
    "textAr": "Arabic promotional message",
    "textEn": "English subtext translation",
    "duration": 4.5,
    "textEffect": "kinetic-slide",
    "imageEffect": "zoom-in"
  }
}

Response schema structure for multiple slides mode ('multiple') - generate between 3 and 5 slides detailing a beautiful storyline (always end with a call to action to download the app / order now):
{
  "mode": "multiple",
  "slides": [
    {
      "textAr": "Arabic message for slide 1",
      "textEn": "English translation for slide 1",
      "duration": 4.0,
      "textEffect": "neon-pulse",
      "imageEffect": "zoom-out"
    },
    ...
  ]
}

User prompt: "${userPrompt}"
Generate the JSON output:`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`;
    
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            contents: [{
                parts: [{ text: systemPrompt }]
            }],
            generationConfig: {
                responseMimeType: "application/json"
            }
        })
    });

    if (!response.ok) {
        throw new Error('API request failed with status ' + response.status);
    }

    const data = await response.json();
    try {
        const text = data.candidates[0].content.parts[0].text;
        return JSON.parse(text);
    } catch (e) {
        throw new Error('تعذر تحليل استجابة الذكاء الاصطناعي كملف JSON صالح: ' + e.message);
    }
}


