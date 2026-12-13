// ===== MaviS Project Lab: concept direction, project evolution and voice brief =====
(function () {
    const modal = document.getElementById('conceptStudioModal');
    const openButton = document.getElementById('conceptStudioOpen');
    const preview = document.getElementById('conceptPreview');
    const status = document.getElementById('conceptPreviewStatus');
    const controls = document.getElementById('conceptControls');
    const reset = document.getElementById('conceptReset');
    const apply = document.getElementById('conceptApply');
    if (!modal || !openButton || !preview || !status || !controls || !reset || !apply) return;

    const COPY = {
        en: {
            kicker: 'YOUR PROJECT / FIRST DIRECTION', title: 'Make it feel like you.',
            desc: 'Choose a visual system and the sections you need. The preview responds instantly.', live: 'LIVE PREVIEW',
            style: 'Visual direction', cinematic: 'Cinematic', cinematicHelp: 'Bold, atmospheric, story-led', minimal: 'Minimal', minimalHelp: 'Clean, direct, conversion-led', editorial: 'Editorial', editorialHelp: 'Premium, typographic, refined',
            palette: 'Color signal', crimson: 'Crimson', cyan: 'Cyber cyan', violet: 'Violet', gold: 'Signal gold',
            density: 'Experience depth', focused: 'Focused', focusedHelp: 'Fast path to action', immersive: 'Immersive', immersiveHelp: 'Richer story and motion',
            sections: 'Required sections', hero: 'Hero', services: 'Services', portfolio: 'Portfolio', proof: 'Social proof', store: 'Store', contact: 'Contact',
            rendering: 'REAL-TIME DIRECTION', previewCta: 'START', previewEyebrow: 'BUILT AROUND YOUR GOAL', previewTitle: 'A sharper digital first impression.', previewText: 'Clear story. Confident structure. One focused next step.', previewExplore: 'Explore', previewFooter: 'READY TO SHAPE',
            reset: 'Reset direction', apply: 'Use this direction', sectionUnit: 'sections', appliedTitle: 'Custom concept direction'
        },
        ar: {
            kicker: 'مشروعك / أول خطوة', title: 'خلّي التصميم يعبّر عنك.',
            desc: 'اختار شكل التصميم والأقسام اللي محتاجها، وشوف المعاينة بتتغيّر قدّامك.', live: 'معاينة مباشرة',
            style: 'شكل التصميم', cinematic: 'سينمائي', cinematicHelp: 'طابع قوي وحركة بتحكي الفكرة', minimal: 'بسيط', minimalHelp: 'واضح ومباشر ومن غير زحمة', editorial: 'تحريري', editorialHelp: 'خطوط واضحة وترتيب هادي',
            palette: 'مجموعة الألوان', crimson: 'قرمزي', cyan: 'سماوي', violet: 'بنفسجي', gold: 'ذهبي',
            density: 'عمق التجربة', focused: 'مركّز', focusedHelp: 'أسرع طريق للهدف', immersive: 'غني', immersiveHelp: 'قصة وحركة وتفاصيل أكثر',
            sections: 'الأقسام المطلوبة', hero: 'الواجهة', services: 'الخدمات', portfolio: 'الأعمال', proof: 'آراء العملاء', store: 'المتجر', contact: 'التواصل',
            rendering: 'معاينة بتتحدّث فورًا', previewCta: 'ابدأ', previewEyebrow: 'معمول على مقاس فكرتك', previewTitle: 'خلّي أول انطباع أقوى.', previewText: 'فكرة واضحة، وترتيب سهل، وخطوة جاية مفهومة.', previewExplore: 'شوف أكتر', previewFooter: 'جاهز للتطوير',
            reset: 'ابدأ من جديد', apply: 'استخدم الشكل ده', sectionUnit: 'قسم', appliedTitle: 'تصميم حسب طلبك'
        }
    };
    const names = {
        en: { cinematic: 'Cinematic', minimal: 'Minimal', editorial: 'Editorial', crimson: 'Crimson', cyan: 'Cyber cyan', violet: 'Violet', gold: 'Signal gold', focused: 'Focused', immersive: 'Immersive' },
        ar: { cinematic: 'سينمائي', minimal: 'بسيط', editorial: 'تحريري', crimson: 'قرمزي', cyan: 'سماوي', violet: 'بنفسجي', gold: 'ذهبي', focused: 'مركّز', immersive: 'غني' }
    };
    const defaults = { style: 'cinematic', palette: 'crimson', density: 'focused', sections: ['Hero', 'Services', 'Portfolio', 'Contact'] };
    let state = { ...defaults, sections: [...defaults.sections] };

    function lang() { return window.__lang === 'ar' ? 'ar' : 'en'; }
    function selectedSections() {
        return Array.from(controls.querySelectorAll('#conceptSections input:checked')).map((input) => ({
            value: input.value,
            label: lang() === 'ar' ? input.dataset.labelAr : input.value
        }));
    }
    function save() {
        try { localStorage.setItem('mavis-concept-direction', JSON.stringify(state)); } catch { /* optional device-only memory */ }
    }
    function refreshPreview(animate = true) {
        state.sections = selectedSections().map((item) => item.value);
        preview.dataset.style = state.style;
        preview.dataset.palette = state.palette;
        preview.dataset.density = state.density;
        modal.dataset.palette = state.palette;
        const palettes = {crimson:'225,29,46',cyan:'18,220,236',violet:'159,99,255',gold:'243,182,41'};
        modal.style.setProperty('--concept-ui-rgb', palettes[state.palette]);
        preview.querySelector('.concept-preview-hero').hidden = !state.sections.includes('Hero');
        preview.style.setProperty('--concept-sections', String(Math.max(1, state.sections.length)));
        if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
            preview.classList.remove('is-refreshing');
            void preview.offsetWidth;
            preview.classList.add('is-refreshing');
        }
        const copy = COPY[lang()];
        const headlines = lang() === 'ar'
            ? {cinematic:'فكرتك تستاهل حضور قوي.',minimal:'ببساطة، كل حاجة في مكانها.',editorial:'كل تفصيلة بتحكي حكايتك.'}
            : {cinematic:'Your idea. Impossible to ignore.',minimal:'Less noise. More clarity.',editorial:'Every detail tells your story.'};
        preview.querySelector('[data-concept-copy="previewTitle"]').textContent = headlines[state.style];
        preview.querySelector('[data-concept-copy="previewText"]').textContent = state.density === 'immersive'
            ? (lang() === 'ar' ? 'رحلة فيها تفاصيل أكتر، وقصة أوضح لكل جزء في مشروعك.' : 'A richer journey, with room for your story and every detail.')
            : copy.previewText;
        const summaries = lang() === 'ar'
            ? {Hero:'أول انطباع عن البراند',Services:'الخدمات اللي بتقدّمها',Portfolio:'نماذج من شغلك', 'Social proof':'تجارب وآراء عملائك',Store:'منتجاتك وطريقة عرضها',Contact:'طريقة سهلة للتواصل'}
            : {Hero:'Your first impression',Services:'What you offer',Portfolio:'Selected work', 'Social proof':'Customer experiences',Store:'Your product collection',Contact:'An easy way to connect'};
        const modules = document.getElementById('conceptPreviewModules');
        if (modules) {
            modules.replaceChildren(...selectedSections().map((item, index) => {
                const card = document.createElement('article');
                const number = document.createElement('small');
                number.textContent = String(index + 1).padStart(2, '0');
                const label = document.createElement('b');
                label.textContent = item.label;
                card.dataset.section = item.value;
                const summary = document.createElement('p');
                summary.className = 'concept-module-summary';
                summary.textContent = summaries[item.value];
                card.append(number, label, summary, document.createElement('i'), document.createElement('i'));
                return card;
            }));
        }
        const sectionUnit = lang() === 'ar' && state.sections.length > 2 ? 'أقسام' : copy.sectionUnit;
        apply.disabled = state.sections.length === 0;
        preview.querySelector('[data-concept-copy="previewCta"]').disabled = apply.disabled;
        status.textContent = apply.disabled
            ? (lang() === 'ar' ? 'اختار قسم واحد على الأقل عشان نكمل.' : 'Choose at least one section to continue.')
            : `${names[lang()][state.style]} · ${names[lang()][state.palette]} · ${names[lang()][state.density]} · ${state.sections.length} ${sectionUnit}`;
        save();
    }
    function activate(group, value) {
        state[group] = value;
        controls.querySelectorAll(`[data-concept-group="${group}"] button`).forEach((button) => {
            const active = button.dataset.value === value;
            button.classList.toggle('active', active);
            button.setAttribute('aria-pressed', String(active));
        });
    }
    function applyCopy() {
        const copy = COPY[lang()];
        modal.dataset.lang = lang();
        modal.querySelectorAll('[data-concept-copy]').forEach((element) => {
            const value = copy[element.dataset.conceptCopy];
            if (value) element.textContent = value;
        });
        modal.querySelectorAll('.concept-palette button').forEach(button => button.setAttribute('aria-label', copy[button.dataset.value]));
        const deviceLabel = modal.querySelector('.concept-preview-page footer>span');
        if (deviceLabel) deviceLabel.textContent = lang() === 'ar' ? 'كمبيوتر / موبايل' : 'DESKTOP / MOBILE';
        refreshPreview(false);
    }
    function restore() {
        try {
            const saved = JSON.parse(localStorage.getItem('mavis-concept-direction') || 'null');
            if (saved && ['cinematic', 'minimal', 'editorial'].includes(saved.style) && ['crimson', 'cyan', 'violet', 'gold'].includes(saved.palette) && ['focused', 'immersive'].includes(saved.density)) {
                state = { ...defaults, ...saved, sections: Array.isArray(saved.sections) ? saved.sections.slice(0, 6) : [...defaults.sections] };
            }
        } catch { state = { ...defaults, sections: [...defaults.sections] }; }
        activate('style', state.style);
        activate('palette', state.palette);
        activate('density', state.density);
        controls.querySelectorAll('#conceptSections input').forEach((input) => { input.checked = state.sections.includes(input.value); });
        refreshPreview(false);
    }

    controls.querySelectorAll('[data-concept-group] button').forEach((button) => {
        button.addEventListener('click', () => {
            activate(button.closest('[data-concept-group]').dataset.conceptGroup, button.dataset.value);
            refreshPreview();
        });
    });
    controls.querySelectorAll('#conceptSections input').forEach((input) => {
        input.addEventListener('change', () => {
            refreshPreview();
        });
    });
    preview.querySelector('[data-concept-copy="previewCta"]').addEventListener('click', () => apply.click());
    reset.addEventListener('click', () => {
        state = { ...defaults, sections: [...defaults.sections] };
        activate('style', state.style);
        activate('palette', state.palette);
        activate('density', state.density);
        controls.querySelectorAll('#conceptSections input').forEach((input) => { input.checked = state.sections.includes(input.value); });
        refreshPreview();
    });
    openButton.addEventListener('click', () => {
        restore();
        applyCopy();
        window.__mavisOpenModal?.('conceptStudioModal', openButton);
        window.__mavisTrack?.('concept_open');
    });
    apply.addEventListener('click', () => {
        const copy = COPY[lang()];
        const sections = selectedSections();
        document.dispatchEvent(new CustomEvent('mavis:project-prefill', {
            detail: {
                title: copy.appliedTitle,
                type: 'Website / web app',
                concept: {
                    style: state.style,
                    styleLabel: names[lang()][state.style],
                    palette: state.palette,
                    paletteLabel: names[lang()][state.palette],
                    density: state.density,
                    densityLabel: names[lang()][state.density],
                    sections: sections.map((item) => item.label),
                    sectionCodes: state.sections.slice()
                }
            }
        }));
        window.__mavisOpenModal?.('projectLauncherModal', apply);
        window.__mavisTrack?.('concept_apply');
    });
    document.addEventListener('mavis:language', applyCopy);
    restore();
    applyCopy();
})();

(function () {
    const modal = document.getElementById('projectDetailModal');
    const media = modal?.querySelector('.project-detail-media');
    const blueprint = document.getElementById('projectDetailBlueprint');
    const switcher = document.getElementById('projectDetailStorySwitch');
    const title = document.getElementById('projectDetailTitle');
    const summary = document.getElementById('projectDetailSummary');
    const sector = document.getElementById('projectBlueprintSector');
    const blueprintTitle = document.getElementById('projectBlueprintTitle');
    const blueprintSummary = document.getElementById('projectBlueprintSummary');
    const blueprintCode = document.getElementById('projectBlueprintCode');
    const projectIndex = document.getElementById('projectDetailIndex');
    const galleryControls = document.getElementById('projectDetailGalleryControls');
    const status = document.getElementById('projectDetailStoryStatus');
    if (!modal || !media || !blueprint || !switcher || !title || !summary || !sector || !blueprintTitle || !blueprintSummary || !blueprintCode || !galleryControls || !status) return;

    const COPY = {
        en: { evolution: 'PROJECT EVOLUTION', before: 'Before', after: 'After', blueprint: 'PLANNING BLUEPRINT', story: 'STORY', experience: 'EXPERIENCE', action: 'ACTION', summary: 'Structure, story and conversion path before the final visual layer.', beforeStatus: 'Showing the planning blueprint', afterStatus: 'Showing the delivered experience' },
        ar: { evolution: 'تطوّر المشروع', before: 'قبل', after: 'بعد', blueprint: 'تخطيط قبل التنفيذ', story: 'القصة', experience: 'التجربة', action: 'الهدف', summary: 'بنرتّب الفكرة والأقسام وخطوات الزائر قبل ما نضيف التصميم النهائي.', beforeStatus: 'بتشوف التخطيط قبل التنفيذ', afterStatus: 'بتشوف الشكل النهائي' }
    };
    let view = 'after';

    function lang() { return window.__lang === 'ar' ? 'ar' : 'en'; }
    function setView(next, announce = true) {
        view = next === 'before' ? 'before' : 'after';
        media.dataset.storyView = view;
        blueprint.setAttribute('aria-hidden', String(view !== 'before'));
        switcher.querySelectorAll('[data-project-story]').forEach((button) => {
            const active = button.dataset.projectStory === view;
            button.classList.toggle('active', active);
            button.setAttribute('aria-pressed', String(active));
        });
        galleryControls.style.visibility = view === 'before' ? 'hidden' : '';
        if (announce) status.textContent = view === 'before' ? COPY[lang()].beforeStatus : COPY[lang()].afterStatus;
    }
    function populate() {
        const activeTitle = title.textContent.trim() || 'MaviS Project';
        const sectorValue = document.querySelector('#projectDetailHighlights > div strong')?.textContent.trim() || (lang() === 'ar' ? 'منتج رقمي' : 'DIGITAL PRODUCT');
        sector.textContent = sectorValue;
        blueprintTitle.textContent = activeTitle;
        blueprintSummary.textContent = COPY[lang()].summary;
        blueprintCode.textContent = (projectIndex?.textContent || 'PROJECT 01 / 19').replace('PROJECT ', 'MV / ');
        setView('after', false);
    }
    function applyCopy() {
        const copy = COPY[lang()];
        switcher.setAttribute('aria-label', lang() === 'ar' ? 'عرض المشروع قبل وبعد التنفيذ' : 'Before and after project view');
        modal.querySelectorAll('[data-project-story-copy]').forEach((element) => {
            const value = copy[element.dataset.projectStoryCopy];
            if (value) element.textContent = value;
        });
        populate();
    }

    switcher.querySelectorAll('[data-project-story]').forEach((button) => button.addEventListener('click', () => {
        setView(button.dataset.projectStory);
        window.__mavisTrack?.('compare_interaction', new URL(location.href).searchParams.get('project') || '');
    }));
    new MutationObserver(populate).observe(title, { childList: true, characterData: true, subtree: true });
    document.addEventListener('mavis:modal-open', (event) => { if (event.detail.id === 'projectDetailModal') populate(); });
    document.addEventListener('mavis:language', applyCopy);
    applyCopy();
})();

(function () {
    const root = document.getElementById('voiceBrief');
    const record = document.getElementById('voiceRecord');
    const stop = document.getElementById('voiceStop');
    const share = document.getElementById('voiceShare');
    const download = document.getElementById('voiceDownload');
    const remove = document.getElementById('voiceDelete');
    const audio = document.getElementById('voicePlayback');
    const timer = document.getElementById('voiceBriefTimer');
    const status = document.getElementById('voiceBriefStatus');
    const canvas = document.getElementById('voiceWaveform');
    if (!root || !record || !stop || !share || !download || !remove || !audio || !timer || !status || !canvas) return;

    const COPY = {
        en: { title: 'Add a voice brief', help: 'Recorded only on your device. Maximum 2 minutes.', record: 'Start recording', stop: 'Stop', share: 'Share audio', download: 'Download', remove: 'Remove', idle: 'Optional: explain the idea naturally instead of typing everything.', requesting: 'Waiting for microphone permission…', recording: 'Recording now: speak naturally.', ready: 'Voice brief ready. Share or download it, then attach it with your message.', denied: 'Microphone access was not allowed. You can continue with the written brief.', unsupported: 'Voice recording is not supported in this browser.', removed: 'Voice brief removed.', shareFail: 'Direct file sharing is unavailable here. Download the audio and attach it to your message.' },
        ar: { title: 'ضيف شرح صوتي', help: 'التسجيل بيتحفظ على جهازك بس، ومدته بحد أقصى دقيقتين.', record: 'ابدأ التسجيل', stop: 'وقّف التسجيل', share: 'شارك التسجيل', download: 'حمّل التسجيل', remove: 'امسح التسجيل', idle: 'اختياري: اشرح فكرتك براحتك بدل ما تكتب كل التفاصيل.', requesting: 'مستنيين إذن استخدام الميكروفون…', recording: 'التسجيل شغّال، اشرح فكرتك براحتك.', ready: 'التسجيل جاهز. شاركه أو حمّله وابعتُه مع الطلب.', denied: 'إذن الميكروفون مش متاح. تقدر تكمل بالطلب المكتوب.', unsupported: 'المتصفح ده مش بيدعم التسجيل الصوتي.', removed: 'التسجيل اتمسح.', shareFail: 'المشاركة المباشرة مش متاحة هنا. حمّل التسجيل وابعتُه مع الرسالة.' }
    };
    const supported = Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
    let recorder = null;
    let stream = null;
    let chunks = [];
    let blob = null;
    let file = null;
    let objectUrl = '';
    let startedAt = 0;
    let elapsedSeconds = 0;
    let timerId = 0;
    let maxTimer = 0;
    let audioContext = null;
    let analyser = null;
    let source = null;
    let drawRaf = 0;

    function lang() { return window.__lang === 'ar' ? 'ar' : 'en'; }
    function formatTime(seconds) { return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`; }
    function setStatus(key) { status.dataset.voiceState = key; status.textContent = COPY[lang()][key]; }
    function applyCopy() {
        root.querySelectorAll('[data-voice-copy]').forEach((element) => {
            const key = element.dataset.voiceCopy;
            const value = COPY[lang()][key];
            if (value && element !== status) element.textContent = value;
        });
        setStatus(status.dataset.voiceState || (blob ? 'ready' : supported ? 'idle' : 'unsupported'));
    }
    function updateGlobal() {
        window.__mavisVoiceBrief = blob ? { recorded: true, durationSeconds: elapsedSeconds, file, mimeType: blob.type } : { recorded: false, durationSeconds: 0, file: null, mimeType: '' };
        document.dispatchEvent(new CustomEvent('mavis:voice-brief-change', { detail: window.__mavisVoiceBrief }));
    }
    function stopTracks() {
        stream?.getTracks().forEach((track) => track.stop());
        stream = null;
        if (source) { try { source.disconnect(); } catch { /* already disconnected */ } source = null; }
        if (audioContext) { audioContext.close().catch(() => {}); audioContext = null; }
        analyser = null;
        cancelAnimationFrame(drawRaf);
        drawRaf = 0;
    }
    function drawIdle() {
        const context = canvas.getContext('2d');
        context.clearRect(0, 0, canvas.width, canvas.height);
        const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb').trim() || '225, 29, 46';
        for (let x = 8; x < canvas.width; x += 14) {
            const height = 5 + Math.abs(Math.sin(x * .047)) * 12;
            context.fillStyle = `rgba(${accent}, .22)`;
            context.fillRect(x, (canvas.height - height) / 2, 3, height);
        }
    }
    function drawLive() {
        if (!analyser) return;
        const data = new Uint8Array(analyser.frequencyBinCount);
        const context = canvas.getContext('2d');
        const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb').trim() || '225, 29, 46';
        const paint = () => {
            if (!analyser) return;
            analyser.getByteTimeDomainData(data);
            context.clearRect(0, 0, canvas.width, canvas.height);
            context.beginPath();
            for (let index = 0; index < data.length; index += 1) {
                const x = index / (data.length - 1) * canvas.width;
                const y = data[index] / 255 * canvas.height;
                index ? context.lineTo(x, y) : context.moveTo(x, y);
            }
            context.strokeStyle = `rgb(${accent})`;
            context.lineWidth = 2.2;
            context.shadowColor = `rgba(${accent}, .65)`;
            context.shadowBlur = 10;
            context.stroke();
            drawRaf = requestAnimationFrame(paint);
        };
        paint();
    }
    function updateTimer() {
        elapsedSeconds = Math.min(120, Math.floor((Date.now() - startedAt) / 1000));
        timer.textContent = formatTime(elapsedSeconds);
    }
    function downloadFile() {
        if (!objectUrl || !file) return;
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = file.name;
        document.body.append(link);
        link.click();
        link.remove();
    }
    function clearRecording(messageKey = 'removed') {
        if (recorder?.state === 'recording') recorder.stop();
        stopTracks();
        clearInterval(timerId);
        clearTimeout(maxTimer);
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        objectUrl = '';
        blob = null;
        file = null;
        audio.removeAttribute('src');
        audio.load();
        audio.hidden = true;
        share.hidden = true;
        download.hidden = true;
        remove.hidden = true;
        record.hidden = false;
        stop.hidden = true;
        elapsedSeconds = 0;
        timer.textContent = '00:00';
        root.classList.remove('is-recording', 'has-recording');
        setStatus(messageKey);
        drawIdle();
        updateGlobal();
    }
    function finishRecording() {
        updateTimer();
        clearInterval(timerId);
        clearTimeout(maxTimer);
        stopTracks();
        if (!chunks.length) { clearRecording('idle'); return; }
        const mimeType = recorder?.mimeType || chunks[0]?.type || 'audio/webm';
        blob = new Blob(chunks, { type: mimeType });
        const extension = mimeType.includes('ogg') ? 'ogg' : mimeType.includes('mp4') ? 'm4a' : 'webm';
        file = new File([blob], `mavis-project-brief-${new Date().toISOString().slice(0, 10)}.${extension}`, { type: mimeType });
        objectUrl = URL.createObjectURL(blob);
        audio.src = objectUrl;
        audio.hidden = false;
        share.hidden = false;
        download.hidden = false;
        remove.hidden = false;
        record.hidden = false;
        stop.hidden = true;
        root.classList.remove('is-recording');
        root.classList.add('has-recording');
        setStatus('ready');
        drawIdle();
        updateGlobal();
        window.__mavisTrack?.('voice_recorded');
    }
    async function startRecording() {
        if (!supported) { setStatus('unsupported'); return; }
        try {
            if (blob) clearRecording('idle');
            setStatus('requesting');
            stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
            const preferred = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].find((type) => MediaRecorder.isTypeSupported?.(type));
            recorder = preferred ? new MediaRecorder(stream, { mimeType: preferred }) : new MediaRecorder(stream);
            chunks = [];
            recorder.addEventListener('dataavailable', (event) => { if (event.data.size) chunks.push(event.data); });
            recorder.addEventListener('stop', finishRecording, { once: true });
            recorder.addEventListener('error', () => clearRecording('denied'), { once: true });
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (AudioContextClass) {
                audioContext = new AudioContextClass();
                analyser = audioContext.createAnalyser();
                analyser.fftSize = 256;
                source = audioContext.createMediaStreamSource(stream);
                source.connect(analyser);
                drawLive();
            }
            recorder.start(250);
            startedAt = Date.now();
            elapsedSeconds = 0;
            updateTimer();
            timerId = window.setInterval(updateTimer, 250);
            maxTimer = window.setTimeout(() => { if (recorder?.state === 'recording') recorder.stop(); }, 120000);
            record.hidden = true;
            stop.hidden = false;
            root.classList.add('is-recording');
            setStatus('recording');
        } catch { clearRecording('denied'); }
    }

    record.addEventListener('click', startRecording);
    stop.addEventListener('click', () => { if (recorder?.state === 'recording') recorder.stop(); });
    remove.addEventListener('click', () => clearRecording('removed'));
    download.addEventListener('click', downloadFile);
    share.addEventListener('click', async () => {
        if (!file) return;
        try {
            if (!navigator.share || (navigator.canShare && !navigator.canShare({ files: [file] }))) throw new Error('File sharing unavailable');
            await navigator.share({ files: [file], title: lang() === 'ar' ? 'شرح صوتي للمشروع' : 'Project voice brief' });
            window.__mavisTrack?.('voice_shared');
        } catch (error) {
            if (error?.name === 'AbortError') return;
            setStatus('shareFail');
        }
    });
    document.addEventListener('mavis:language', applyCopy);
    document.addEventListener('mavis:modal-close', (event) => {
        if (event.detail.id === 'projectLauncherModal' && recorder?.state === 'recording') recorder.stop();
    });
    window.addEventListener('beforeunload', () => { stopTracks(); if (objectUrl) URL.revokeObjectURL(objectUrl); });
    if (!supported) record.disabled = true;
    window.__mavisVoiceBrief = { recorded: false, durationSeconds: 0, file: null, mimeType: '' };
    drawIdle();
    applyCopy();
})();
