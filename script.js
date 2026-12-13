// ===== Image fallback (CSP-safe) =====
// Every <img> in index.html carries an inline onerror that hides the image and
// reveals the placeholder next to it. script-src has no 'unsafe-hashes', and a
// hash never covers an inline event handler, so Chrome blocks all of them: a
// broken image currently shows a broken icon and the placeholder never appears.
// This delegated listener restores exactly that behaviour without inline script.
// `error` does not bubble from media, hence the capture phase.
function revealImageFallback(img) {
    if (!img || img.tagName !== 'IMG') return;
    img.style.display = 'none';
    const holder = img.closest('picture') || img;
    // stage-cinematic-hero.mjs appends a <noscript> copy after every deferred
    // image, so the placeholder is not always the immediate next sibling.
    let fallback = holder.nextElementSibling;
    while (fallback && fallback.tagName === 'NOSCRIPT') fallback = fallback.nextElementSibling;
    if (fallback && fallback.style) fallback.style.display = 'flex';
}
document.addEventListener('error', (event) => revealImageFallback(event.target), true);
// Images that already failed before this file ran never fire the event again.
document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('img').forEach((img) => {
        if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) revealImageFallback(img);
    });
});

// ===== Decorative motion budget =====
// CSS loops in hidden dialogs/off-screen sections otherwise keep ticking even
// when Low FX disables WebGL. Preserve finite entrance/feedback animations.
const fxPausedAnimations = new Set();
function syncDecorativeMotion(target = document) {
    const low = (document.documentElement.dataset.fx || 'low') === 'low';
    if (!low) {
        fxPausedAnimations.forEach(animation => {
            if (animation.playState === 'paused' && animation.effect?.target?.isConnected) animation.play();
        });
        fxPausedAnimations.clear();
        return;
    }
    fxPausedAnimations.forEach(animation => {
        if (animation.playState === 'idle' || !animation.effect?.target?.isConnected) fxPausedAnimations.delete(animation);
    });
    if (!target.getAnimations) return;
    target.getAnimations().forEach(animation => {
        if (animation.playState === 'running' && animation.effect?.getTiming().iterations === Infinity) {
            animation.pause();
            fxPausedAnimations.add(animation);
        }
    });
}
// Many letter/entrance animations start together. Inspect them in one batch,
// rather than repeatedly resolving animation styles during the same frame.
const fxAnimationTargets = new Set();
let fxAnimationFrame = 0;
document.addEventListener('animationstart', event => {
    fxAnimationTargets.add(event.target);
    if (fxAnimationFrame) return;
    fxAnimationFrame = requestAnimationFrame(() => {
        fxAnimationFrame = 0;
        fxAnimationTargets.forEach(target => syncDecorativeMotion(target));
        fxAnimationTargets.clear();
    });
});

// ===== Shared dialog focus handling =====
// One implementation for every overlay on the page (mobile nav drawer, theme
// panel, image lightbox). Each of these used to either hand-roll its own Tab
// handling or have none at all, which let keyboard users tab straight out of an
// open overlay into the content behind it.
const A11Y_FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// `extra` is an element outside the container that stays in the tab cycle ·
// the nav drawer keeps its own toggle button reachable.
function a11yFocusables(container, extra) {
    const nodes = extra ? [extra] : [];
    container.querySelectorAll(A11Y_FOCUSABLE).forEach((el) => {
        if (el.offsetParent !== null) nodes.push(el);
    });
    return nodes;
}

// Keeps Tab cycling inside `container` while isOpen() reports true.
function installFocusTrap(container, isOpen, extra) {
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Tab' || !isOpen()) return;
        const nodes = a11yFocusables(container, extra);
        if (nodes.length === 0) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        const active = document.activeElement;
        const inside = container.contains(active) || (extra && active === extra);
        if (e.shiftKey) {
            if (active === first || !inside) { e.preventDefault(); last.focus(); }
        } else if (active === last || !inside) {
            e.preventDefault();
            first.focus();
        }
    });
}

// Remembers what had focus before an overlay opened so it can be handed back.
function a11yRestorer() {
    let opener = null;
    return {
        remember() { opener = document.activeElement; },
        restore() {
            if (opener && typeof opener.focus === 'function' && opener.offsetParent !== null) opener.focus();
            opener = null;
        }
    };
}

// ===== Privacy-first, first-party analytics =====
// Aggregates only an allowed action name and an optional project slug. No
// cookies, fingerprint, visitor identifier, form values, URLs or personal data.
(function () {
    const allowed = new Set(['page_view', 'project_open', 'project_visit', 'project_share', 'similar_click', 'shortlist_add', 'shortlist_remove', 'shortlist_start', 'brief_complete', 'contact_telegram', 'contact_whatsapp', 'concept_open', 'concept_apply', 'compare_interaction', 'voice_recorded', 'voice_shared']);
    const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';

    window.__mavisTrack = function (event, project = '') {
        if (local || navigator.doNotTrack === '1' || !allowed.has(event)) return;
        const safeProject = /^[a-z0-9-]{1,64}$/.test(project) ? project : '';
        const body = JSON.stringify({ event, project: safeProject });
        try {
            if (navigator.sendBeacon) {
                /* analytics endpoint not deployed */
            } else {
                /* analytics endpoint not deployed */
            }
        } catch { /* analytics must never affect the visitor experience */ }
    };

    window.__mavisTrack('page_view');
})();

// ===== Kick LIVE Status + Hover Preview =====
(function() {
    const KICK_USER = 'mohamedmavis';
    const wrap = document.getElementById('navLiveWrap');
    const pill = document.getElementById('navLive');
    const label = document.getElementById('navLiveLabel');
    const previewStatus = document.getElementById('livePreviewStatus');
    const stage = document.getElementById('livePreviewStage');
    const offlineBox = document.getElementById('livePreviewOffline');
    if (!wrap || !pill) return;

    let isLive = false;
    let hasKnownState = false;
    let iframeInjected = false;
    let currentState = null;

    function updateAccessibleLabel(live) {
        const status = live === true ? 'LIVE' : live === false ? 'OFFLINE' : 'STATUS';
        pill.setAttribute('aria-label', window.__lang === 'ar'
            ? `${status}: Kick: يفتح في تبويب جديد`
            : `${status}: Kick: opens in a new tab`);
    }

    function setState(live) {
        currentState = live;
        const known = typeof live === 'boolean';
        const state = live === true ? 'true' : live === false ? 'false' : 'unknown';
        if (known) { isLive = live; hasKnownState = true; }
        pill.setAttribute('data-live', state);
        if (label) label.textContent = live === true ? 'LIVE' : live === false ? 'OFFLINE' : 'STATUS';
        updateAccessibleLabel(live);
        if (previewStatus) {
            previewStatus.setAttribute('data-live', state);
            previewStatus.replaceChildren();
            const dot = document.createElement('span');
            dot.className = 'live-dot';
            previewStatus.append(dot, live === true ? 'LIVE' : live === false ? 'OFFLINE' : 'STATUS');
        }
        if (offlineBox) {
            const offlineTitle = offlineBox.querySelector('span');
            const offlineHelp = offlineBox.querySelector('small');
            if (live == null) {
                if (offlineTitle) offlineTitle.textContent = 'Status Unavailable';
                if (offlineHelp) offlineHelp.textContent = 'Open Kick to check the stream directly';
            } else if (live === false) {
                if (offlineTitle) offlineTitle.textContent = 'Currently Offline';
                if (offlineHelp) offlineHelp.textContent = 'Follow on Kick to catch the next stream';
            }
        }
        // Inject / remove the player iframe
        if (live === true && !iframeInjected && stage) {
            if (offlineBox) offlineBox.style.display = 'none';
            const ifr = document.createElement('iframe');
            ifr.src = 'https://player.kick.com/' + KICK_USER + '?muted=true&autoplay=true';
            ifr.title = 'Mohamed Fathi on YouTube';
            ifr.allow = 'autoplay; fullscreen; picture-in-picture';
            ifr.loading = 'lazy';
            stage.appendChild(ifr);
            iframeInjected = true;
        } else if (live !== true && iframeInjected && stage) {
            const ifr = stage.querySelector('iframe');
            if (ifr) ifr.remove();
            iframeInjected = false;
            if (offlineBox) offlineBox.style.display = '';
        }
        document.dispatchEvent(new CustomEvent('mavis:kick-status', { detail: { live } }));
    }

    let lastSuccess = 0;
    let intervalId = null;
    async function poll() {
        try {
            const r = await fetch('/api/live', { cache: 'no-store' });
            if (r.ok) {
                const d = await r.json();
                if (typeof d.isLive === 'boolean') {
                    setState(d.isLive);
                    lastSuccess = Date.now();
                } else if (!hasKnownState) {
                    setState(null);
                }
            }
        } catch (e) { /* keep previous state */ }
    }
    function startPoll() { if (!intervalId) intervalId = setInterval(poll, 60000); }
    function stopPoll() { if (intervalId) { clearInterval(intervalId); intervalId = null; } }
    function onVisibilityChange() {
        if (document.visibilityState === 'visible') {
            if (Date.now() - lastSuccess >= 60000) poll();
            startPoll();
        } else { stopPoll(); }
    }

    poll();
    if (document.visibilityState === 'visible') startPoll();
    document.addEventListener('visibilitychange', onVisibilityChange);
    document.addEventListener('mavis:language', () => updateAccessibleLabel(currentState));
})();

// ===== MaviS Universe dialogs =====
(function () {
    const modals = new Map(Array.from(document.querySelectorAll('.universe-modal')).map((modal) => [modal.id, modal]));
    if (!modals.size) return;

    let activeModal = null;
    let returnFocus = null;

    function focusModal(modal) {
        const focusTarget = modal.querySelector('.universe-close, .terminal-input-row input, button, a[href], input, textarea');
        if (focusTarget) focusTarget.focus({ preventScroll: true });
        return modal.contains(document.activeElement);
    }

    function closeModal(id, restoreFocus = true) {
        const modal = modals.get(id);
        if (!modal || !modal.classList.contains('active')) return;
        modal.classList.remove('active');
        modal.setAttribute('aria-hidden', 'true');
        if (activeModal === modal) activeModal = null;
        if (![...modals.values()].some((item) => item.classList.contains('active'))) document.body.classList.remove('modal-open');
        if (restoreFocus && returnFocus && typeof returnFocus.focus === 'function' && returnFocus.offsetParent !== null) returnFocus.focus();
        if (restoreFocus) returnFocus = null;
        document.dispatchEvent(new CustomEvent('mavis:modal-close', { detail: { id } }));
    }

    function openModal(id, opener) {
        const modal = modals.get(id);
        if (!modal) return;
        if (activeModal && activeModal !== modal) closeModal(activeModal.id, false);
        returnFocus = opener || document.activeElement;
        activeModal = modal;
        modal.classList.add('active');
        modal.setAttribute('aria-hidden', 'false');
        modal.setAttribute('tabindex', '-1');
        document.body.classList.add('modal-open');
        modal.focus({ preventScroll: true });
        const focusFirst = () => focusModal(modal);
        modal.addEventListener('transitionend', () => {
            if (activeModal === modal && modal.classList.contains('active')) focusFirst();
        }, { once: true });
        requestAnimationFrame(() => {
            if (!focusFirst()) setTimeout(focusFirst, 60);
        });
        // `.universe-modal` transitions `visibility` for 250 ms. Chromium can
        // reject focus while that transition still treats the dialog as
        // hidden, so make one final focus pass after the reveal completes.
        setTimeout(focusFirst, 280);
        document.dispatchEvent(new CustomEvent('mavis:modal-open', { detail: { id } }));
    }

    window.__mavisOpenModal = openModal;
    window.__mavisCloseModal = closeModal;

    modals.forEach((modal) => installFocusTrap(modal, () => modal.classList.contains('active')));

    // A pointer click can apply its default focus after the click listener has
    // opened a dialog. If that sends focus back to the opener, immediately
    // return it to the active modal so background controls never stay active.
    document.addEventListener('focusin', (event) => {
        if (activeModal && !activeModal.contains(event.target)) focusModal(activeModal);
    });

    document.querySelectorAll('[data-modal-close]').forEach((button) => {
        button.addEventListener('click', () => {
            if (button.hasAttribute('data-launcher-open')) return;
            closeModal(button.dataset.modalClose);
        });
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && activeModal) closeModal(activeModal.id);
    });

    document.querySelectorAll('[data-launcher-open]').forEach((button) => {
        button.addEventListener('click', () => {
            if (button.id !== 'projectDetailSimilar') document.dispatchEvent(new CustomEvent('mavis:project-prefill-clear'));
            const parent = button.closest('.universe-modal.active');
            if (parent) closeModal(parent.id, false);
            openModal('projectLauncherModal', button);
        });
    });

    const terminalOpen = document.getElementById('terminalOpen');
    if (terminalOpen) terminalOpen.addEventListener('click', () => openModal('terminalModal', terminalOpen));
})();

// ===== Curated website view =====
(function () {
    const grid = document.getElementById('websitesGrid');
    const controls = document.getElementById('workViewControls');
    const status = document.getElementById('workViewStatus');
    if (!grid || !controls || !status) return;

    const cards = Array.from(grid.querySelectorAll('.website-card'));
    const buttons = Array.from(controls.querySelectorAll('[data-work-view]'));
    let view = 'all';

    function announce(count) {
        status.textContent = window.__lang === 'ar'
            ? `يتم عرض ${count} مشروع${view === 'featured' ? ' مميز' : ''}`
            : `Showing ${count} ${view === 'featured' ? 'featured ' : ''}projects`;
    }

    function setView(nextView) {
        view = nextView === 'all' ? 'all' : 'featured';
        let visibleCount = 0;
        cards.forEach((card) => {
            const visible = view === 'all' || card.dataset.featured === 'true';
            card.classList.toggle('project-filtered', !visible);
            card.setAttribute('aria-hidden', String(!visible));
            if (visible) visibleCount += 1;
        });
        buttons.forEach((button) => {
            const active = button.dataset.workView === view;
            button.classList.toggle('active', active);
            button.setAttribute('aria-pressed', String(active));
        });
        grid.dataset.view = view;
        grid.scrollLeft = 0;
        announce(visibleCount);
        document.dispatchEvent(new CustomEvent('mavis:project-filter', { detail: { view, visibleCount } }));
    }

    buttons.forEach((button) => button.addEventListener('click', () => setView(button.dataset.workView)));
    document.addEventListener('mavis:language', () => announce(cards.filter((card) => !card.classList.contains('project-filtered')).length));
    setView('all');
})();

// ===== Website project intelligence modal =====
(function () {
    const modal = document.getElementById('projectDetailModal');
    const grid = document.getElementById('websitesGrid');
    const image = document.getElementById('projectDetailImage');
    const title = document.getElementById('projectDetailTitle');
    const summary = document.getElementById('projectDetailSummary');
    const tags = document.getElementById('projectDetailTags');
    const highlights = document.getElementById('projectDetailHighlights');
    const indexLabel = document.getElementById('projectDetailIndex');
    const address = document.getElementById('projectDetailAddress');
    const visit = document.getElementById('projectDetailVisit');
    const admin = document.getElementById('projectDetailAdmin');
    const scenes = document.getElementById('projectDetailScenes');
    const media = modal?.querySelector('.project-detail-media');
    const galleryControls = document.getElementById('projectDetailGalleryControls');
    const galleryPrev = document.getElementById('projectDetailPrev');
    const galleryNext = document.getElementById('projectDetailNext');
    const galleryCurrent = document.getElementById('projectDetailMediaCurrent');
    const galleryTotal = document.getElementById('projectDetailMediaTotal');
    const previewSwitch = document.getElementById('projectDetailPreviewSwitch');
    const previewStatus = document.getElementById('projectDetailPreviewStatus');
    const similar = document.getElementById('projectDetailSimilar');
    const projectPrev = document.getElementById('projectDetailProjectPrev');
    const projectNext = document.getElementById('projectDetailProjectNext');
    const projectCounter = document.getElementById('projectDetailProjectCounter');
    const shortlistToggle = document.getElementById('projectDetailShortlist');
    const shareButton = document.getElementById('projectDetailShare');
    const actionStatus = document.getElementById('projectDetailActionStatus');
    const shortlistBar = document.getElementById('projectShortlistBar');
    const shortlistCount = document.getElementById('projectShortlistCount');
    const shortlistChips = document.getElementById('projectShortlistChips');
    const shortlistClear = document.getElementById('projectShortlistClear');
    const shortlistStart = document.getElementById('projectShortlistStart');
    const shortlistStatus = document.getElementById('projectShortlistStatus');
    if (!modal || !grid || !image || !title || !summary || !tags || !highlights || !indexLabel || !address || !visit || !media || !galleryControls || !galleryPrev || !galleryNext || !galleryCurrent || !galleryTotal || !previewSwitch || !previewStatus || !similar || !projectPrev || !projectNext || !projectCounter || !shortlistToggle || !shareButton || !actionStatus || !shortlistBar || !shortlistCount || !shortlistChips || !shortlistClear || !shortlistStart || !shortlistStatus) return;

    const profiles = {
        "NOVYRA Stories": {
                "title": [
                        "NOVYRA Stories",
                        "نوفيرا ستوريز"
                ],
                "sector": [
                        "Reading platform",
                        "منصة قراءة"
                ],
                "experience": [
                        "Arabic & English",
                        "عربي وإنجليزي"
                ],
                "delivery": [
                        "Live product",
                        "منتج منشور"
                ],
                "tags": [
                        "React",
                        "TypeScript",
                        "Supabase"
                ],
                "summary": [
                        "A platform for reading and writing novels and short stories, in Arabic and English. Accounts, a developer panel, a content studio and a real library, built and maintained as a product.",
                        "منصة لقراءة وكتابة الروايات والقصص القصيرة بالعربي والإنجليزي. حسابات ولوحة مطوّر واستوديو محتوى ومكتبة حقيقية، متبنية ومتحافظ عليها كمنتج."
                ]
        },
        "NOVYRA Rank": {
                "title": [
                        "NOVYRA Rank",
                        "نوفيرا رانك"
                ],
                "sector": [
                        "AI & SEO tools",
                        "أدوات ذكاء اصطناعي وسيو"
                ],
                "experience": [
                        "Credit plans",
                        "خطط اشتراك"
                ],
                "delivery": [
                        "SaaS platform",
                        "منصة SaaS"
                ],
                "tags": [
                        "Node.js",
                        "React",
                        "SQLite"
                ],
                "summary": [
                        "An all-in-one AI, SEO and content tools platform: credit plans, per-model controls, owner dashboards and a rotating set of AI providers so the tools stay usable without a paid key.",
                        "منصة أدوات متكاملة للذكاء الاصطناعي والسيو والمحتوى: خطط نقاط وتحكم لكل موديل ولوحة مالك، ومجموعة مزودي ذكاء اصطناعي بتتبدل عشان الأدوات تفضل شغالة من غير مفتاح مدفوع."
                ]
        },
        "Portfolio Site": {
                "title": [
                        "Portfolio Site",
                        "موقع البورتفوليو"
                ],
                "sector": [
                        "Personal brand",
                        "هوية شخصية"
                ],
                "experience": [
                        "Single page",
                        "صفحة واحدة"
                ],
                "delivery": [
                        "Live website",
                        "موقع منشور"
                ],
                "tags": [
                        "HTML",
                        "CSS",
                        "JavaScript"
                ],
                "summary": [
                        "My own portfolio: one page that carries the work, the stack and the way to get in touch, without a framework in the way.",
                        "البورتفوليو بتاعي: صفحة واحدة فيها الشغل والتقنيات وطريقة التواصل، من غير أي framework في النص."
                ]
        },
        "NOVYRA Hub": {
                "title": [
                        "NOVYRA Hub",
                        "نوفيرا هاب"
                ],
                "sector": [
                        "Links hub",
                        "صفحة روابط"
                ],
                "experience": [
                        "One tap per channel",
                        "ضغطة لكل قناة"
                ],
                "delivery": [
                        "Live website",
                        "موقع منشور"
                ],
                "tags": [
                        "Links",
                        "Mobile",
                        "Fast"
                ],
                "summary": [
                        "One small page that replaces a list of links in a bio: every channel, one tap, fast on a phone and quick to update.",
                        "صفحة صغيرة بتغني عن قائمة روابط في البايو: كل القنوات بضغطة، سريعة على الموبايل وسهلة التحديث."
                ]
        },
        "Bain El Sotour": {
                "title": [
                        "Bain El Sotour",
                        "بين السطور"
                ],
                "sector": [
                        "Tech blog",
                        "مدونة تقنية"
                ],
                "experience": [
                        "Arabic editorial",
                        "تحرير عربي"
                ],
                "delivery": [
                        "Live blog",
                        "مدونة منشورة"
                ],
                "tags": [
                        "SEO",
                        "Blogger",
                        "Navy & silver"
                ],
                "summary": [
                        "An Arabic technology blog: news, tutorials and explainers, with a navy and silver identity, designed thumbnails and a template I control end to end.",
                        "مدونة تقنية عربية: أخبار وشروحات ودروس، بهوية كحلي وسيلفر، وصور مصممة لكل مقال، وقالب متحكم فيه من الألف للياء."
                ]
        },
        "NORAI News": {
                "title": [
                        "NORAI News",
                        "نوراي نيوز"
                ],
                "sector": [
                        "News platform",
                        "منصة أخبار"
                ],
                "experience": [
                        "Auto-refreshing feed",
                        "تحديث تلقائي للأخبار"
                ],
                "delivery": [
                        "Private build",
                        "نسخة خاصة"
                ],
                "tags": [
                        "News",
                        "Admin",
                        "Arabic"
                ],
                "summary": [
                        "An Arabic news platform: breaking ticker, sliders, categories, weather and an admin dashboard with roles, permissions and analytics. The build runs privately for now.",
                        "منصة أخبار عربية: شريط عاجل وسلايدر وأقسام وطقس، ولوحة إدارة بأدوار وصلاحيات وتحليلات. النسخة شغالة بشكل خاص حاليًا."
                ]
        },
        "Bakeeza": {
                "title": [
                        "Bakeeza",
                        "بكيجا"
                ],
                "sector": [
                        "AI assistant",
                        "مساعد ذكي"
                ],
                "experience": [
                        "Arabic voice",
                        "صوت عربي"
                ],
                "delivery": [
                        "Live prototype",
                        "نموذج منشور"
                ],
                "tags": [
                        "Voice",
                        "Gemini",
                        "Workers"
                ],
                "summary": [
                        "A small voice assistant on the web: press the mic, talk in Arabic, get a spoken answer. Clean code, tests, and a name still being decided.",
                        "مساعد صوتي صغير على الويب: دوس على المايك، اتكلم عربي، وترد عليك بالإجابة صوتيًا. كود نظيف واختبارات، والاسم لسه بيتحدد."
                ]
        },
        "NOVYRA Download Manager": {
                "title": [
                        "NOVYRA Download Manager",
                        "نوفيرا داونلود مانجر"
                ],
                "sector": [
                        "Desktop software",
                        "برنامج كمبيوتر"
                ],
                "experience": [
                        "Windows, Arabic & English",
                        "ويندوز، عربي وإنجليزي"
                ],
                "delivery": [
                        "Installer + portable",
                        "إسطوانة تعريف + نسخة محمولة"
                ],
                "tags": [
                        "Electron",
                        "Extensions",
                        "Dark only"
                ],
                "summary": [
                        "A Windows download manager with Chrome and Edge capture: multi-connection downloads, pause and resume, scheduling, speed limits and a checksum check. Dark only, by choice.",
                        "برنامج تحميلات لويندوز مع التقاط من كروم وإيدج: تحميل متعدد الاتصالات وإيقاف واستكمال وجدولة وتحديد سرعة وفحص checksum. دارك بس، وده اختيار."
                ]
        },
        "NOVYRA System Fixer": {
                "title": [
                        "NOVYRA System Fixer",
                        "نوفيرا سيستم فيكسر"
                ],
                "sector": [
                        "Desktop software",
                        "برنامج كمبيوتر"
                ],
                "experience": [
                        "Windows repair",
                        "إصلاح ويندوز"
                ],
                "delivery": [
                        "Installer + portable",
                        "إسطوانة تعريف + نسخة محمولة"
                ],
                "tags": [
                        "Electron",
                        "PowerShell",
                        "Dark only"
                ],
                "summary": [
                        "A Windows repair and cleanup app: a real scan every time it opens, signed Microsoft downloads, SFC and DISM, startup apps, temp cleanup and an undo path.",
                        "برنامج إصلاح وتنظيف لويندوز: فحص حقيقي كل مرة يفتح، وتحميلات مايكروسوفت موثقة، وأوامر SFC وDISM، وبرامج البداية، وتنظيف الملفات المؤقتة، وطريق رجوع."
                ]
        },
        "AdBlock Pro": {
                "title": [
                        "AdBlock Pro",
                        "أدبلوك برو"
                ],
                "sector": [
                        "Android app",
                        "تطبيق أندرويد"
                ],
                "experience": [
                        "Arabic & English",
                        "عربي وإنجليزي"
                ],
                "delivery": [
                        "Sideload build",
                        "نسخة APK"
                ],
                "tags": [
                        "Android",
                        "Filter engine",
                        "Privacy"
                ],
                "summary": [
                        "An Android ad blocker and privacy app: a filter engine loaded with public rule lists, local VPN blocking, a private browser tab and 21 screens built from a supplied identity.",
                        "تطبيق حجب إعلانات وخصوصية لأندرويد: محرك فلاتر بقواعد عامة، وحجب عبر VPN محلي، ومتصفح خاص، و21 شاشة مبنية على هوية محددة."
                ]
        }
};

    const cards = Array.from(grid.querySelectorAll('.website-card'));
    const shortlistKey = 'mavis-project-shortlist';
    let activeCard = null;
    let activeGallery = [];
    let activeGalleryIndex = 0;
    let activeMobilePreview = '';
    let gallerySwapTimer = 0;
    let pointerStartX = null;
    let previewMode = 'desktop';
    let routeSyncing = false;
    let shortlist = [];
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    function cardTitle(card) {
        return card.querySelector('.overlay-title')?.textContent.trim()
            || card.querySelector('.featured-title')?.textContent.trim()
            || card.querySelector('.placeholder-title')?.textContent.trim()
            || card.querySelector('img')?.alt
            || 'Mohamed Fathi Project';
    }

    function localText(pair) {
        return pair?.[window.__lang === 'ar' ? 1 : 0] || pair?.[0] || '';
    }

    function slugify(value) {
        return String(value || 'project').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64) || 'project';
    }

    cards.forEach((card) => { card.dataset.projectSlug = slugify(cardTitle(card)); });

    function projectData(card) {
        const rawTitle = cardTitle(card);
        const profile = profiles[rawTitle] || {};
        const liveLink = card.querySelector('.website-overlay a[href]');
        return {
            slug: card.dataset.projectSlug,
            title: localText(profile.title) || rawTitle,
            rawTitle,
            type: requestTypeFor(card, profile, rawTitle),
            url: liveLink?.href || ''
        };
    }

    try {
        const saved = JSON.parse(localStorage.getItem(shortlistKey) || '[]');
        if (Array.isArray(saved)) shortlist = saved.filter((item) => cards.some((card) => card.dataset.projectSlug === item.slug)).slice(0, 3);
    } catch { shortlist = []; }

    function saveShortlist() {
        try { localStorage.setItem(shortlistKey, JSON.stringify(shortlist)); } catch { /* keep current-session state */ }
    }

    function renderShortlist() {
        const langAr = window.__lang === 'ar';
        shortlistBar.hidden = shortlist.length === 0;
        shortlistCount.textContent = String(shortlist.length);
        shortlistChips.replaceChildren(...shortlist.map((item) => {
            const chip = document.createElement('span');
            const label = document.createElement('b');
            const remove = document.createElement('button');
            const card = cards.find((candidate) => candidate.dataset.projectSlug === item.slug);
            label.textContent = card ? projectData(card).title : item.rawTitle;
            remove.type = 'button';
            remove.textContent = '×';
            remove.setAttribute('aria-label', langAr ? `إزالة ${label.textContent} من المراجع` : `Remove ${label.textContent} from shortlist`);
            remove.addEventListener('click', () => {
                shortlist = shortlist.filter((entry) => entry.slug !== item.slug);
                saveShortlist();
                renderShortlist();
                window.__mavisTrack?.('shortlist_remove', item.slug);
            });
            chip.append(label, remove);
            return chip;
        }));
        cards.forEach((card) => card.classList.toggle('is-shortlisted', shortlist.some((item) => item.slug === card.dataset.projectSlug)));
        if (activeCard) {
            const active = shortlist.some((item) => item.slug === activeCard.dataset.projectSlug);
            const full = !active && shortlist.length >= 3;
            shortlistToggle.classList.toggle('active', active);
            shortlistToggle.setAttribute('aria-pressed', String(active));
            shortlistToggle.disabled = full;
            const label = shortlistToggle.querySelector('span');
            if (label) label.textContent = full
                ? (langAr ? 'اكتملت المراجع' : 'Shortlist full')
                : active
                    ? (langAr ? 'ضمن المراجع' : 'Shortlisted')
                    : (langAr ? 'أضف للمراجع' : 'Add to shortlist');
        }
        shortlistStatus.textContent = langAr
            ? `${shortlist.length} من 3 مشاريع مختارة`
            : `${shortlist.length} of 3 projects selected`;
    }

    function setPreviewMode(nextMode) {
        const mobileAvailable = Boolean(activeMobilePreview) || (activeGallery.length > 0 && activeGallery.every(entry => typeof entry === 'object' && entry.mobile));
        previewMode = nextMode === 'mobile' && mobileAvailable ? 'mobile' : 'desktop';
        media.dataset.previewMode = previewMode;
        previewSwitch.querySelectorAll('[data-project-preview]').forEach((button) => {
            if (button.dataset.projectPreview === 'mobile') button.disabled = !mobileAvailable;
            const active = button.dataset.projectPreview === previewMode;
            button.classList.toggle('active', active);
            button.setAttribute('aria-pressed', String(active));
        });
        previewStatus.textContent = window.__lang === 'ar'
            ? `المعاينة الحالية: ${previewMode === 'mobile' ? 'موبايل' : 'ديسكتوب'}`
            : `Current preview: ${previewMode === 'mobile' ? 'mobile' : 'desktop'}`;
        const previewNote = document.getElementById('projectDetailPreviewNote');
        if (previewNote) {
            previewNote.hidden = mobileAvailable;
            previewNote.textContent = window.__lang === 'ar'
                ? 'لقطة الموبايل مش متاحة للمشروع ده. تقدر تشوف المعاينة كاملة هنا أو تفتح الموقع نفسه.'
                : 'No mobile capture available for this project. View the full preview here or visit the website.';
        }
        if (activeGallery.length) showGalleryImage(activeGalleryIndex, false);
    }

    function requestTypeFor(card, profile, projectTitle) {
        if (card.dataset.projectType) return card.dataset.projectType;
        const signal = `${projectTitle} ${profile.sector?.[0] || ''} ${(profile.tags || []).join(' ')}`.toLowerCase();
        if (/discord|bot|automation/.test(signal)) return 'Discord bot or automation';
        if (/commerce|store|shop|tebex/.test(signal)) return 'E-commerce store';
        return 'Website / web app';
    }

    function galleryAlt(projectTitle) {
        const label = localText(activeGallery[activeGalleryIndex]?.label);
        if (label) return `${projectTitle}: ${label}`;
        if (activeGallery.length < 2) return `${projectTitle} preview`;
        return window.__lang === 'ar'
            ? `لقطة ${activeGalleryIndex + 1} من ${activeGallery.length} لمشروع ${projectTitle}`
            : `${projectTitle} screenshot ${activeGalleryIndex + 1} of ${activeGallery.length}`;
    }

    function gallerySource(entry) {
        if (typeof entry === 'object') return previewMode === 'mobile' ? entry.mobile || entry.src : entry.src;
        return previewMode === 'mobile' && activeGallery.length === 1 && activeMobilePreview ? activeMobilePreview : entry;
    }

    function showGalleryImage(nextIndex, animate = true) {
        if (!activeGallery.length) return;
        activeGalleryIndex = (nextIndex + activeGallery.length) % activeGallery.length;
        const nextSource = gallerySource(activeGallery[activeGalleryIndex]);
        const projectTitle = title.textContent.trim() || 'Mohamed Fathi Project';
        const swap = () => {
            const settle = () => image.classList.remove('is-changing');
            image.addEventListener('load', settle, { once: true });
            image.src = nextSource;
            image.alt = galleryAlt(projectTitle);
            galleryCurrent.textContent = String(activeGalleryIndex + 1);
            galleryTotal.textContent = String(activeGallery.length);
            scenes?.querySelectorAll('button').forEach((button, index) => {
                const active = index === activeGalleryIndex;
                button.classList.toggle('active', active);
                button.setAttribute('aria-pressed', String(active));
            });
            if (image.complete) requestAnimationFrame(settle);
            window.setTimeout(settle, 260);
            if (activeGallery.length > 1) {
                const preloadNext = new Image();
                const preloadPrev = new Image();
                preloadNext.src = gallerySource(activeGallery[(activeGalleryIndex + 1) % activeGallery.length]);
                preloadPrev.src = gallerySource(activeGallery[(activeGalleryIndex - 1 + activeGallery.length) % activeGallery.length]);
            }
        };
        window.clearTimeout(gallerySwapTimer);
        if (animate && !reducedMotion.matches) {
            image.classList.add('is-changing');
            gallerySwapTimer = window.setTimeout(swap, 85);
        } else {
            swap();
        }
    }

    function configureGallery(card, projectImage, preserveIndex) {
        const isDiscordGallery = card.id === 'discordBotsCard';
        const projectGallery = profiles[cardTitle(card)]?.gallery;
        const hasProjectGallery = Array.isArray(projectGallery) && projectGallery.length > 0;
        const capturedMobileSlugs = new Set(['cliff-haven-tulum', 'omar-afandy-seafood', 'pharmacy-e-commerce-demo', 'elkoptan-automotive', 'mavis-personal-site', 'fnn-dental-clinics', '7amoo-creator-page', 'abu-adamz-creator-page', 'aboohamza-creator-page', '7antera-creator-page']);
        activeMobilePreview = card.dataset.mobilePreview || (capturedMobileSlugs.has(card.dataset.projectSlug) ? `shots/${card.dataset.projectSlug}-mobile.webp` : '');
        if (hasProjectGallery) {
            activeGallery = projectGallery;
            activeGalleryIndex = preserveIndex ? activeGalleryIndex : 0;
        } else if (isDiscordGallery) {
            activeGallery = Array.from({ length: 14 }, (_, index) => `discord-${index + 1}.webp`);
            const visibleSource = projectImage?.dataset.deferredSrc || projectImage?.getAttribute('src') || '';
            const visibleIndex = Number(visibleSource.match(/discord-(\d+)\.webp/i)?.[1] || 1) - 1;
            activeGalleryIndex = preserveIndex ? activeGalleryIndex : Math.max(0, visibleIndex);
        } else {
            activeGallery = [projectImage?.dataset.deferredSrc || projectImage?.getAttribute('src') || 'shots/devlogo-terminal.webp'];
            activeGalleryIndex = 0;
        }
        const hasGallery = activeGallery.length > 1;
        galleryControls.hidden = !hasGallery;
        media.classList.toggle('has-gallery', hasGallery);
        media.classList.toggle('has-project-gallery', hasProjectGallery);
        if (scenes) {
            scenes.hidden = !hasProjectGallery;
            scenes.replaceChildren(...(hasProjectGallery ? activeGallery.map((entry, index) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.textContent = localText(entry.label);
                button.setAttribute('aria-controls', 'projectDetailImage');
                button.addEventListener('click', () => showGalleryImage(index));
                return button;
            }) : []));
        }
        showGalleryImage(activeGalleryIndex, false);
    }

    function render(card) {
        const preserveGalleryIndex = activeCard === card && modal.classList.contains('active');
        const changedCard = activeCard !== card;
        activeCard = card;
        const projectTitle = cardTitle(card);
        const profile = profiles[projectTitle] || {
            sector: ['Digital product', 'منتج رقمي'],
            experience: ['Responsive experience', 'تجربة متجاوبة'],
            delivery: ['Production-ready', 'جاهز للإنتاج'],
            tags: ['Web', 'Responsive', 'Mobile'],
            summary: ['A focused digital experience designed, built and refined around a clear product goal.', 'تجربة رقمية مركزة تم تصميمها وتنفيذها وتحسينها حول هدف واضح للمنتج.']
        };
        const projectImage = card.querySelector('.browser-viewport img, .featured-preview img, img');
        const liveLink = card.querySelector('.website-overlay a[href]');
        const cardIndex = cards.indexOf(card) + 1;
        title.textContent = localText(profile.title) || projectTitle;
        summary.textContent = localText(profile.summary);
        indexLabel.textContent = `PROJECT ${String(cardIndex).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
        projectCounter.textContent = `${cardIndex} / ${cards.length}`;
        configureGallery(card, projectImage, preserveGalleryIndex);
        if (changedCard) setPreviewMode('desktop');
        tags.replaceChildren(...profile.tags.map((tag) => {
            const item = document.createElement('span');
            item.textContent = window.__mavisLabel?.(tag) || tag;
            return item;
        }));
        const labels = window.__lang === 'ar' ? ['المجال', 'التجربة', 'التسليم'] : ['SECTOR', 'EXPERIENCE', 'DELIVERY'];
        const values = [profile.sector, profile.experience, profile.delivery];
        highlights.replaceChildren(...values.map((value, itemIndex) => {
            const item = document.createElement('div');
            const label = document.createElement('span');
            const content = document.createElement('strong');
            label.textContent = labels[itemIndex];
            content.textContent = localText(value);
            item.append(label, content);
            return item;
        }));
        if (liveLink) {
            visit.hidden = false;
            visit.href = liveLink.href;
            address.textContent = new URL(liveLink.href).host;
        } else {
            visit.hidden = true;
            visit.removeAttribute('href');
            address.textContent = window.__lang === 'ar' ? 'غير منشور حاليًا' : 'Not published yet';
        }
        if (admin) {
            admin.hidden = !profile.adminUrl;
            if (profile.adminUrl) admin.href = profile.adminUrl;
            else admin.removeAttribute('href');
        }
        renderShortlist();
    }

    function projectUrl(card) {
        const url = new URL(location.href);
        url.searchParams.set('project', card.dataset.projectSlug);
        url.hash = 'websites';
        return url;
    }

    function shareProjectUrl(card) {
        return new URL(`/project/${encodeURIComponent(card.dataset.projectSlug)}`, location.origin);
    }

    function syncProjectUrl(card, mode = 'push') {
        if (routeSyncing) return;
        const url = projectUrl(card);
        history[mode === 'replace' ? 'replaceState' : 'pushState']({ mavisProject: card.dataset.projectSlug }, '', url);
    }

    function clearProjectUrl() {
        const url = new URL(location.href);
        if (!url.searchParams.has('project')) return;
        url.searchParams.delete('project');
        history.replaceState({}, '', `${url.pathname}${url.search}${url.hash || '#websites'}`);
    }

    function navigationCards() {
        const visible = cards.filter((card) => !card.classList.contains('project-filtered'));
        return activeCard && visible.includes(activeCard) ? visible : cards;
    }

    function open(card, options = {}) {
        render(card);
        if (options.syncUrl !== false) syncProjectUrl(card, options.replaceUrl ? 'replace' : 'push');
        if (options.track !== false) window.__mavisTrack?.('project_open', card.dataset.projectSlug);
        window.__mavisOpenModal?.('projectDetailModal', card);
    }

    function goProject(direction) {
        if (!activeCard) return;
        const available = navigationCards();
        const current = Math.max(0, available.indexOf(activeCard));
        const nextCard = available[(current + direction + available.length) % available.length];
        const panel = modal.querySelector('.project-detail-dialog');
        panel.classList.remove('project-detail-switching');
        void panel.offsetWidth;
        panel.classList.add('project-detail-switching');
        render(nextCard);
        syncProjectUrl(nextCard, 'replace');
        window.__mavisTrack?.('project_open', nextCard.dataset.projectSlug);
        window.setTimeout(() => panel.classList.remove('project-detail-switching'), 360);
    }

    async function shareProject() {
        if (!activeCard) return;
        const data = projectData(activeCard);
        const url = shareProjectUrl(activeCard).toString();
        try {
            if (navigator.share) await navigator.share({ title: data.title, text: summary.textContent.trim(), url });
            else await navigator.clipboard.writeText(url);
            actionStatus.textContent = window.__lang === 'ar' ? 'تم نسخ رابط المشروع' : 'Project link copied';
            shareButton.classList.add('confirmed');
            window.setTimeout(() => shareButton.classList.remove('confirmed'), 1200);
            window.__mavisTrack?.('project_share', data.slug);
        } catch (error) {
            if (error?.name !== 'AbortError') actionStatus.textContent = window.__lang === 'ar' ? 'تعذر نسخ الرابط' : 'Could not copy the link';
        }
    }

    function hintText() {
        return window.__lang === 'ar' ? 'اضغط للتفاصيل' : 'CLICK FOR DETAILS';
    }

    galleryPrev.addEventListener('click', () => showGalleryImage(activeGalleryIndex - 1));
    galleryNext.addEventListener('click', () => showGalleryImage(activeGalleryIndex + 1));
    projectPrev.addEventListener('click', () => goProject(-1));
    projectNext.addEventListener('click', () => goProject(1));
    previewSwitch.querySelectorAll('[data-project-preview]').forEach((button) => {
        button.addEventListener('click', () => setPreviewMode(button.dataset.projectPreview));
    });
    shareButton.addEventListener('click', shareProject);
    shortlistToggle.addEventListener('click', () => {
        if (!activeCard) return;
        const data = projectData(activeCard);
        const exists = shortlist.some((item) => item.slug === data.slug);
        if (exists) {
            shortlist = shortlist.filter((item) => item.slug !== data.slug);
            window.__mavisTrack?.('shortlist_remove', data.slug);
        } else if (shortlist.length < 3) {
            shortlist.push(data);
            window.__mavisTrack?.('shortlist_add', data.slug);
        }
        saveShortlist();
        renderShortlist();
    });
    shortlistClear.addEventListener('click', () => {
        shortlist = [];
        saveShortlist();
        renderShortlist();
    });
    shortlistStart.addEventListener('click', () => {
        if (!shortlist.length) return;
        const references = shortlist.map((item) => {
            const card = cards.find((candidate) => candidate.dataset.projectSlug === item.slug);
            return card ? projectData(card) : item;
        });
        document.dispatchEvent(new CustomEvent('mavis:project-prefill', { detail: { references } }));
        window.__mavisOpenModal?.('projectLauncherModal', shortlistStart);
        window.__mavisTrack?.('shortlist_start');
    });
    visit.addEventListener('click', () => {
        if (activeCard) window.__mavisTrack?.('project_visit', activeCard.dataset.projectSlug);
    });
    similar.addEventListener('click', () => {
        if (!activeCard) return;
        const projectTitle = cardTitle(activeCard);
        const profile = profiles[projectTitle] || {};
        const liveLink = activeCard.querySelector('.website-overlay a[href]');
        window.__mavisTrack?.('similar_click', activeCard.dataset.projectSlug);
        document.dispatchEvent(new CustomEvent('mavis:project-prefill', {
            detail: {
                title: localText(profile.title) || projectTitle,
                type: requestTypeFor(activeCard, profile, projectTitle),
                url: liveLink?.href || ''
            }
        }));
    });

    document.addEventListener('keydown', (event) => {
        if (!modal.classList.contains('active')) return;
        if (event.key === 'ArrowLeft') {
            event.preventDefault();
            if (activeGallery.length > 1) showGalleryImage(activeGalleryIndex - 1);
            else goProject(-1);
        } else if (event.key === 'ArrowRight') {
            event.preventDefault();
            if (activeGallery.length > 1) showGalleryImage(activeGalleryIndex + 1);
            else goProject(1);
        }
    });

    media.addEventListener('pointerdown', (event) => {
        if (event.pointerType === 'mouse' || event.target.closest('button')) return;
        pointerStartX = event.clientX;
    }, { passive: true });
    media.addEventListener('pointerup', (event) => {
        if (pointerStartX === null) return;
        const distance = pointerStartX - event.clientX;
        pointerStartX = null;
        if (Math.abs(distance) > 45) {
            if (activeGallery.length > 1) showGalleryImage(activeGalleryIndex + (distance > 0 ? 1 : -1));
            else goProject(distance > 0 ? 1 : -1);
        }
    }, { passive: true });
    media.addEventListener('pointercancel', () => { pointerStartX = null; }, { passive: true });

    cards.forEach((card) => {
        const hint = document.createElement('span');
        hint.className = 'website-detail-hint';
        hint.textContent = hintText();
        card.append(hint);
        card.tabIndex = 0;
        card.setAttribute('aria-haspopup', 'dialog');
        card.setAttribute('aria-label', `${hintText()}: ${cardTitle(card)}`);
        card.addEventListener('click', (event) => {
            if (event.target.closest('a, button')) return;
            open(card);
        });
        card.addEventListener('keydown', (event) => {
            if (event.target !== card || (event.key !== 'Enter' && event.key !== ' ')) return;
            event.preventDefault();
            open(card);
        });
    });

    document.addEventListener('mavis:language', () => {
        cards.forEach((card) => {
            const hint = card.querySelector('.website-detail-hint');
            if (hint) hint.textContent = hintText();
            card.setAttribute('aria-label', `${hintText()}: ${cardTitle(card)}`);
        });
        setPreviewMode(previewMode);
        if (activeCard && modal.classList.contains('active')) render(activeCard);
        renderShortlist();
    });
    document.addEventListener('mavis:modal-close', (event) => {
        if (event.detail.id === 'projectDetailModal' && !routeSyncing) clearProjectUrl();
    });
    window.addEventListener('popstate', () => {
        const slug = new URL(location.href).searchParams.get('project');
        const card = cards.find((item) => item.dataset.projectSlug === slug);
        routeSyncing = true;
        if (card) open(card, { syncUrl: false });
        else if (modal.classList.contains('active')) window.__mavisCloseModal?.('projectDetailModal', false);
        routeSyncing = false;
    });
    setPreviewMode('desktop');
    renderShortlist();
    window.setTimeout(() => {
        const slug = new URL(location.href).searchParams.get('project');
        const card = cards.find((item) => item.dataset.projectSlug === slug);
        if (!card) return;
        routeSyncing = true;
        open(card, { syncUrl: false });
        routeSyncing = false;
    }, 60);
})();

// ===== Project launcher wizard =====
(function () {
    const modal = document.getElementById('projectLauncherModal');
    const next = document.getElementById('launcherNext');
    const back = document.getElementById('launcherBack');
    const nav = document.getElementById('launcherNav');
    const validation = document.getElementById('launcherValidation');
    const result = document.getElementById('launcherResult');
    const summary = document.getElementById('launcherSummary');
    const whatsapp = document.getElementById('launcherWhatsApp');
    const telegram = document.getElementById('launcherTelegram');
    const copy = document.getElementById('launcherCopy');
    const edit = document.getElementById('launcherEdit');
    const detailsInput = document.getElementById('launcherDetails');
    const linkInput = document.getElementById('launcherLink');
    const language = document.getElementById('launcherLanguage');
    const contactActions = document.getElementById('launcherContactActions');
    const reference = document.getElementById('launcherReference');
    const referenceTitle = document.getElementById('launcherReferenceTitle');
    const referenceClear = document.getElementById('launcherReferenceClear');
    const estimateLevel = document.getElementById('launcherEstimateLevel');
    const estimateTime = document.getElementById('launcherEstimateTime');
    const estimateNote = document.getElementById('launcherEstimateNote');
    if (!modal || !next || !back || !nav || !result || !summary || !whatsapp || !telegram || !copy || !edit || !detailsInput || !linkInput || !language || !contactActions || !reference || !referenceTitle || !referenceClear || !estimateLevel || !estimateTime || !estimateNote) return;

    const COPY = {
        en: {
            kicker: 'PROJECT REQUEST', languageLabel: 'FORM LANGUAGE', title: 'Turn your idea into a clear brief.',
            desc: 'Four focused steps, then send your request privately.', step1: 'What do you want to build?',
            step2: 'Where is the project now?', step3: 'How big is the first release?', timeline: 'Preferred timing',
            step4: 'Add the useful context.', details: 'Project details', detailsPlaceholder: 'Goals, audience, must-have features...',
            link: 'Reference or current link (optional)', ready: 'Your brief is ready.',
            readyDesc: 'Review it, copy it, or send it through your preferred channel.', edit: 'Edit answers', copy: 'Copy brief',
            copied: 'Copied', copyFail: 'Select and copy the text', sendLabel: 'CHOOSE WHERE TO SEND', whatsapp: 'WhatsApp',
            telegram: 'Telegram', back: 'Back', next: 'Continue', finish: 'Build my brief', required: 'Choose an option to continue.', reference: 'REFERENCE PROJECT', referenceClearAria: 'Clear reference project',
            estimateKicker: 'INITIAL DIRECTION', estimateTime: 'EXPECTED RANGE', estimateFocused: 'Focused build', estimateStandard: 'Complete experience', estimateAdvanced: 'Advanced system', estimateFocusedTime: '7 to 14 days', estimateStandardTime: '2 to 4 weeks', estimateAdvancedTime: '4 to 8 weeks', estimateNote: 'An initial planning range. Final timing is confirmed after reviewing the complete brief.',
            languageAria: 'Project form language', contactsAria: 'Project contact options', whatsappAria: 'Send the project brief to Mohamed on WhatsApp',
            telegramAria: 'Share the brief through Telegram'
        },
        ar: {
            kicker: 'طلب مشروع جديد', languageLabel: 'لغة الطلب', title: 'خلّي فكرتك طلب واضح.',
            desc: 'أربع خطوات مركزة وبعدها ابعت طلبك بشكل خاص.', step1: 'محتاج تنفّذ إيه؟',
            step2: 'المشروع واقف فين حاليًا؟', step3: 'حجم أول نسخة قد إيه؟', timeline: 'الوقت المفضل',
            step4: 'ضيف التفاصيل اللي تساعدنا.', details: 'تفاصيل المشروع', detailsPlaceholder: 'المشروع لمين؟ وهدفه إيه؟ ومحتاج فيه إيه؟',
            link: 'رابط مرجعي أو رابط المشروع الحالي (اختياري)', ready: 'طلبك جاهز.',
            readyDesc: 'راجعه أو انسخه أو ابعته بالطريقة المناسبة ليك.', edit: 'عدّل الإجابات', copy: 'انسخ الطلب',
            copied: 'تم النسخ', copyFail: 'حدد النص وانسخه', sendLabel: 'اختار طريقة الإرسال', whatsapp: 'واتساب',
            telegram: 'تيليجرام', back: 'رجوع', next: 'التالي', finish: 'جهّز الطلب', required: 'اختار إجابة علشان تكمل.', reference: 'المشروع المرجعي', referenceClearAria: 'إزالة المشروع المرجعي',
            estimateKicker: 'الاتجاه المبدئي', estimateTime: 'المدة المتوقعة', estimateFocused: 'تنفيذ مركّز', estimateStandard: 'تجربة متكاملة', estimateAdvanced: 'نظام متقدم', estimateFocusedTime: '7 إلى 14 يومًا', estimateStandardTime: '2 إلى 4 أسابيع', estimateAdvancedTime: '4 إلى 8 أسابيع', estimateNote: 'ده نطاق تخطيط مبدئي، والمدة النهائية تتأكد بعد مراجعة كل تفاصيل الطلب.',
            languageAria: 'لغة نموذج طلب المشروع', contactsAria: 'طرق إرسال طلب المشروع', whatsappAria: 'إرسال الطلب لمحمد على واتساب',
            telegramAria: 'إرسال طلب المشروع على تيليجرام'
        }
    };
    const CONCEPT_TERMS = {
        en: {
            cinematic: 'Cinematic', minimal: 'Minimal', editorial: 'Editorial', crimson: 'Crimson', cyan: 'Cyber cyan', violet: 'Violet', gold: 'Signal gold', focused: 'Focused', immersive: 'Immersive',
            Hero: 'Hero', Services: 'Services', Portfolio: 'Portfolio', 'Social proof': 'Social proof', Store: 'Store', Contact: 'Contact'
        },
        ar: {
            cinematic: 'سينمائي', minimal: 'مينيمال', editorial: 'تحريري', crimson: 'قرمزي', cyan: 'سماوي سايبر', violet: 'بنفسجي', gold: 'ذهبي', focused: 'مركّز', immersive: 'غني',
            Hero: 'الواجهة الرئيسية', Services: 'الخدمات', Portfolio: 'الأعمال', 'Social proof': 'آراء وتجارب العملاء', Store: 'المتجر', Contact: 'التواصل'
        }
    };

    let step = 1;
    let showingResult = false;
    let briefLang = window.__lang === 'ar' ? 'ar' : 'en';
    let languageTouched = false;
    let prefillContext = null;
    let prefillPristine = false;

    function selected(field) {
        return modal.querySelector('[data-launcher-field="' + field + '"] button.selected');
    }

    function selectedLabel(field) {
        const button = selected(field);
        if (!button) return briefLang === 'ar' ? 'غير محدد' : 'Not specified';
        return briefLang === 'ar' ? (button.dataset.labelAr || button.textContent.trim()) : (button.dataset.labelEn || button.dataset.value || button.textContent.trim());
    }

    function selectValue(field, value) {
        const group = modal.querySelector('[data-launcher-field="' + field + '"]');
        if (!group) return;
        group.querySelectorAll('button').forEach((button) => button.classList.toggle('selected', button.dataset.value === value));
    }

    function prefilledDetails() {
        if (!prefillContext) return '';
        const names = prefillContext.references.map((item) => item.title).join(briefLang === 'ar' ? '، ' : ', ');
        const concept = prefillContext.concept;
        if (concept) {
            const terms = CONCEPT_TERMS[briefLang];
            const style = terms[concept.style] || concept.styleLabel;
            const palette = terms[concept.palette] || concept.paletteLabel;
            const density = terms[concept.density] || concept.densityLabel;
            const sections = (concept.sectionCodes.length ? concept.sectionCodes.map((item) => terms[item] || item) : concept.sections).join(briefLang === 'ar' ? '، ' : ', ');
            return briefLang === 'ar'
                ? `اتجاه التصميم المختار: ${style}، ألوان ${palette}، تجربة ${density}. السكشنات المطلوبة: ${sections}. أحتاج تصميمًا وهوية مخصصين للمشروع.`
                : `Selected design direction: ${style}, ${palette} palette, ${density} experience. Required sections: ${sections}. I need a custom design and identity for the project.`;
        }
        return briefLang === 'ar'
            ? `أرغب في تنفيذ مشروع مستوحى من ${names} مع تصميم وهوية مخصصين للمشروع الجديد.`
            : `I would like a project inspired by ${names}, with a custom design and identity for the new product.`;
    }

    function syncReference() {
        reference.hidden = !prefillContext;
        if (!prefillContext) return;
        referenceTitle.textContent = prefillContext.references.map((item) => item.title).join(' · ');
        referenceClear.setAttribute('aria-label', COPY[briefLang].referenceClearAria);
        if (prefillPristine) detailsInput.value = prefilledDetails();
    }

    function clearReference() {
        const selectedType = selected('type');
        const clearPrefilledType = Boolean(prefillContext && prefillContext.type && selectedType?.dataset.value === prefillContext.type);
        if (prefillContext && prefillPristine) detailsInput.value = '';
        if (prefillContext && linkInput.value === prefillContext.url) linkInput.value = '';
        if (clearPrefilledType) selectedType.classList.remove('selected');
        prefillContext = null;
        prefillPristine = false;
        reference.hidden = true;
    }

    function render() {
        modal.querySelectorAll('[data-launcher-step]').forEach((panel) => {
            const active = Number(panel.dataset.launcherStep) === step && !showingResult;
            panel.hidden = !active;
            panel.classList.toggle('active', active);
        });
        result.hidden = !showingResult;
        nav.hidden = showingResult;
        back.disabled = step === 1;
        modal.querySelectorAll('[data-launcher-dot]').forEach((dot) => {
            const number = Number(dot.dataset.launcherDot);
            dot.classList.toggle('active', number === step && !showingResult);
            dot.classList.toggle('done', number < step || showingResult);
        });
        validation.textContent = '';
        next.textContent = step === 4 ? COPY[briefLang].finish : COPY[briefLang].next;
    }

    modal.querySelectorAll('[data-launcher-field] button').forEach((button) => {
        button.dataset.labelEn = button.textContent.trim();
        button.addEventListener('click', () => {
            button.closest('[data-launcher-field]').querySelectorAll('button').forEach((option) => option.classList.toggle('selected', option === button));
            validation.textContent = '';
        });
    });
    detailsInput.addEventListener('input', () => { if (prefillContext) prefillPristine = false; });
    referenceClear.addEventListener('click', clearReference);

    function validStep() {
        if (step === 1) return Boolean(selected('type'));
        if (step === 2) return Boolean(selected('stage'));
        if (step === 3) return Boolean(selected('scope') && selected('timeline'));
        return true;
    }

    function estimateBrief() {
        const type = selected('type')?.dataset.value || '';
        const stage = selected('stage')?.dataset.value || '';
        const scope = selected('scope')?.dataset.value || '';
        let score = 0;
        if (/E-commerce|Discord|AI creative/.test(type)) score += 1;
        if (/existing project/.test(stage)) score += 1;
        if (/Complete product/.test(scope)) score += 1;
        if (/Advanced system/.test(scope)) score += 3;
        if ((prefillContext?.references.length || 0) > 1) score += 1;
        const tier = score >= 4 ? 'Advanced' : score >= 2 ? 'Standard' : 'Focused';
        const copySet = COPY[briefLang];
        return tier === 'Advanced'
            ? { level: copySet.estimateAdvanced, time: copySet.estimateAdvancedTime, note: copySet.estimateNote }
            : tier === 'Standard'
                ? { level: copySet.estimateStandard, time: copySet.estimateStandardTime, note: copySet.estimateNote }
                : { level: copySet.estimateFocused, time: copySet.estimateFocusedTime, note: copySet.estimateNote };
    }

    function referenceSummaryLines() {
        const items = prefillContext?.references || [];
        if (!items.length) return [];
        const heading = briefLang === 'ar' ? '⭐ مشاريع مرجعية مختارة:' : '⭐ Selected portfolio references:';
        return [heading, ...items.map((item) => `• ${item.title}${item.url ? `: ${item.url}` : ''}`), ''];
    }

    function conceptSummaryLines() {
        const concept = prefillContext?.concept;
        if (!concept) return [];
        const terms = CONCEPT_TERMS[briefLang];
        const style = terms[concept.style] || concept.styleLabel;
        const palette = terms[concept.palette] || concept.paletteLabel;
        const density = terms[concept.density] || concept.densityLabel;
        const sections = concept.sectionCodes.length ? concept.sectionCodes.map((item) => terms[item] || item) : concept.sections;
        return briefLang === 'ar' ? [
            '🎨 اتجاه التصميم المختار:',
            `• الشكل: ${style}`,
            `• الألوان: ${palette}`,
            `• عمق التجربة: ${density}`,
            `• السكشنات: ${sections.join('، ')}`,
            ''
        ] : [
            '🎨 Selected design direction:',
            `• Style: ${style}`,
            `• Palette: ${palette}`,
            `• Experience depth: ${density}`,
            `• Sections: ${sections.join(', ')}`,
            ''
        ];
    }

    function voiceSummaryLines() {
        const voice = window.__mavisVoiceBrief;
        if (!voice?.recorded) return [];
        const duration = `${Math.floor(voice.durationSeconds / 60)}:${String(voice.durationSeconds % 60).padStart(2, '0')}`;
        return briefLang === 'ar'
            ? ['🎙️ شرح صوتي:', `تم تسجيل ملف صوتي مدته ${duration} وهو جاهز للإرفاق بشكل منفصل.`, '']
            : ['🎙️ Voice brief:', `A ${duration} voice note is ready to attach separately.`, ''];
    }

    function summaryText(estimate) {
        const details = detailsInput.value.trim();
        const link = linkInput.value.trim();
        const lines = briefLang === 'ar' ? [
            '📩 طلب مشروع جديد', '━━━━━━━━━━━━━━━━━━', '', 'مرحبًا يا محمد 👋',
            'أرغب في بدء مشروع جديد معك، وهذه تفاصيل الطلب:', '', '🧩 نوع المشروع:', selectedLabel('type'), '',
            '📌 حالة المشروع حاليًا:', selectedLabel('stage'), '', '📦 حجم النسخة الأولى:', selectedLabel('scope'), '',
            '⏱️ الوقت المفضل للتنفيذ:', selectedLabel('timeline'), '', '🧭 التقدير المبدئي:', `${estimate.level} · ${estimate.time}`, '',
            ...referenceSummaryLines(), ...conceptSummaryLines(), ...voiceSummaryLines(), '📝 تفاصيل المشروع:', details || 'لم تتم إضافة تفاصيل أخرى.', '',
            '🔗 الرابط المرجعي أو الحالي:', link || 'لا يوجد رابط مرفق.', '', '━━━━━━━━━━━━━━━━━━',
            'في انتظار معرفة الخطوة التالية والتكلفة المتوقعة. 🙏', 'المصدر: محمد فتحي — البورتفوليو'
        ] : [
            '📩 NEW PROJECT REQUEST', '━━━━━━━━━━━━━━━━━━', '', 'Hi Mohamed 👋',
            "I'd like to start a new project with you. Here is the brief:", '', '🧩 Project type:', selectedLabel('type'), '',
            '📌 Current project stage:', selectedLabel('stage'), '', '📦 First-release scope:', selectedLabel('scope'), '',
            '⏱️ Preferred timing:', selectedLabel('timeline'), '', '🧭 Initial estimate:', `${estimate.level} · ${estimate.time}`, '',
            ...referenceSummaryLines(), ...conceptSummaryLines(), ...voiceSummaryLines(), '📝 Project details:', details || 'No additional details provided.', '',
            '🔗 Reference or current link:', link || 'No reference link provided.', '', '━━━━━━━━━━━━━━━━━━',
            'I look forward to your recommended next step and estimated cost. 🙏', 'Source: Mohamed Fathi — portfolio'
        ];
        return lines.join('\n');
    }

    function refreshSummary() {
        const estimate = estimateBrief();
        estimateLevel.textContent = estimate.level;
        estimateTime.textContent = estimate.time;
        estimateNote.textContent = estimate.note;
        const text = summaryText(estimate);
        summary.textContent = text;
        whatsapp.href = 'https://wa.me/201208161641?text=' + encodeURIComponent(text);
        telegram.href = 'https://t.me/share/url?url=&text=' + encodeURIComponent(text);
    }

    function buildSummary() {
        refreshSummary();
        showingResult = true;
        render();
        window.__mavisTrack?.('brief_complete');
    }

    function applyLanguage() {
        const copySet = COPY[briefLang];
        modal.dataset.briefLang = briefLang;
        modal.setAttribute('lang', briefLang);
        const closeButton = modal.querySelector('button[data-modal-close]');
        closeButton.removeAttribute('data-i18n-aria');
        closeButton.setAttribute('aria-label', briefLang === 'ar' ? 'إغلاق طلب المشروع' : 'Close project request');
        modal.querySelectorAll('[data-launcher-copy]').forEach((element) => {
            const value = copySet[element.dataset.launcherCopy];
            if (value) element.textContent = value;
        });
        modal.querySelectorAll('[data-launcher-field] button').forEach((button) => {
            button.textContent = briefLang === 'ar' ? button.dataset.labelAr : button.dataset.labelEn;
        });
        language.querySelectorAll('[data-launcher-lang]').forEach((button) => {
            const active = button.dataset.launcherLang === briefLang;
            button.classList.toggle('active', active);
            button.setAttribute('aria-pressed', String(active));
        });
        language.setAttribute('aria-label', copySet.languageAria);
        contactActions.setAttribute('aria-label', copySet.contactsAria);
        whatsapp.setAttribute('aria-label', copySet.whatsappAria);
        telegram.setAttribute('aria-label', copySet.telegramAria);
        detailsInput.placeholder = copySet.detailsPlaceholder;
        detailsInput.dir = briefLang === 'ar' ? 'rtl' : 'ltr';
        linkInput.dir = 'ltr';
        syncReference();
        if (showingResult) refreshSummary();
        render();
    }

    next.addEventListener('click', () => {
        if (!validStep()) {
            validation.textContent = COPY[briefLang].required;
            return;
        }
        if (step < 4) step += 1;
        else buildSummary();
        render();
    });

    back.addEventListener('click', () => {
        if (showingResult) { showingResult = false; step = 4; }
        else if (step > 1) step -= 1;
        render();
    });

    copy.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(summary.textContent);
            copy.textContent = COPY[briefLang].copied;
            setTimeout(() => { copy.textContent = COPY[briefLang].copy; }, 1400);
        } catch (error) {
            copy.textContent = COPY[briefLang].copyFail;
        }
    });

    edit.addEventListener('click', () => {
        showingResult = false;
        step = 4;
        render();
    });

    language.querySelectorAll('[data-launcher-lang]').forEach((button) => {
        button.addEventListener('click', () => {
            languageTouched = true;
            briefLang = button.dataset.launcherLang === 'ar' ? 'ar' : 'en';
            applyLanguage();
        });
    });

    document.addEventListener('mavis:language', (event) => {
        if (!languageTouched) briefLang = event.detail.lang === 'ar' ? 'ar' : 'en';
        applyLanguage();
    });
    document.addEventListener('mavis:project-prefill', (event) => {
        const detail = event.detail || {};
        const incoming = Array.isArray(detail.references) && detail.references.length ? detail.references : [detail];
        const references = incoming.slice(0, 3).map((item) => ({
            title: String(item.title || item.rawTitle || 'Project').slice(0, 90),
            type: String(item.type || 'Website / web app'),
            url: /^https:\/\//i.test(String(item.url || '')) ? String(item.url) : ''
        }));
        const types = [...new Set(references.map((item) => item.type))];
        const incomingConcept = detail.concept && typeof detail.concept === 'object' ? detail.concept : null;
        const safeConcept = incomingConcept ? {
            style: String(incomingConcept.style || '').slice(0, 24),
            styleLabel: String(incomingConcept.styleLabel || incomingConcept.style || '').slice(0, 40),
            palette: String(incomingConcept.palette || '').slice(0, 24),
            paletteLabel: String(incomingConcept.paletteLabel || incomingConcept.palette || '').slice(0, 40),
            density: String(incomingConcept.density || '').slice(0, 24),
            densityLabel: String(incomingConcept.densityLabel || incomingConcept.density || '').slice(0, 40),
            sections: Array.isArray(incomingConcept.sections) ? incomingConcept.sections.map((item) => String(item).slice(0, 40)).slice(0, 6) : [],
            sectionCodes: Array.isArray(incomingConcept.sectionCodes) ? incomingConcept.sectionCodes.map((item) => String(item).slice(0, 40)).slice(0, 6) : []
        } : null;
        prefillContext = {
            references,
            type: types.length === 1 ? types[0] : '',
            url: references.find((item) => item.url)?.url || '',
            concept: safeConcept
        };
        prefillPristine = true;
        step = 1;
        showingResult = false;
        selectValue('type', prefillContext.type);
        linkInput.value = prefillContext.url;
        applyLanguage();
    });
    document.addEventListener('mavis:project-prefill-clear', clearReference);
    document.addEventListener('mavis:voice-brief-change', () => { if (showingResult) refreshSummary(); });
    document.addEventListener('mavis:modal-open', (event) => {
        if (event.detail.id === 'projectLauncherModal') applyLanguage();
    });
    telegram.addEventListener('click', () => window.__mavisTrack?.('contact_telegram'));
    whatsapp.addEventListener('click', () => window.__mavisTrack?.('contact_whatsapp'));
    applyLanguage();
})();

// ===== Mobile dock active state =====
(function () {
    const dock = document.querySelector('.mobile-dock');
    if (!dock) return;
    const links = Array.from(dock.querySelectorAll('a[href^="#"]'));
    let ticking = false;
    let positions = [];
    function measureDock() {
        positions = links.map(link => {
            const target = document.querySelector(link.getAttribute('href'));
            return {link, top: target ? target.getBoundingClientRect().top + scrollY : Infinity};
        });
        update();
    }

    function update() {
        ticking = false;
        let active = links[0];
        const threshold = scrollY + innerHeight * .45;
        positions.forEach(({link, top}) => {
            if (top <= threshold) active = link;
        });
        links.forEach((link) => link.classList.toggle('active', link === active));
    }

    window.addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(update);
    }, { passive: true });
    window.addEventListener('resize', measureDock, {passive: true});
    document.addEventListener('mavis:language', () => requestAnimationFrame(measureDock));
    document.addEventListener('mavis:project-filter', () => requestAnimationFrame(measureDock));
    if ('ResizeObserver' in window) new ResizeObserver(measureDock).observe(document.body);
    measureDock();
})();

// ===== Secret MaviS terminal =====
(function () {
    const input = document.getElementById('terminalInput');
    const output = document.getElementById('terminalOutput');
    const modal = document.getElementById('terminalModal');
    const quickCommands = document.getElementById('terminalQuickCommands');
    const clock = document.getElementById('terminalClock');
    const mode = document.getElementById('terminalMode');
    const canvas = document.getElementById('terminalMatrix');
    const bootProgress = document.getElementById('terminalBootProgress');
    if (!input || !output || !modal || !quickCommands || !clock || !mode || !canvas || !bootProgress) return;

    let bootToken = 0;
    let clockTimer = 0;
    let matrixFrame = 0;
    let matrixLastFrame = 0;
    let matrixDrops = [];

    function stamp() {
        return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date());
    }

    function syncMeta() {
        clock.textContent = stamp();
        mode.textContent = (document.documentElement.dataset.mode || 'dark').toUpperCase() + ' / ' + (window.__lang || 'en').toUpperCase();
    }

    function line(text, className, localized = false) {
        const paragraph = document.createElement('p');
        paragraph.className = ['terminal-line-in', className || ''].filter(Boolean).join(' ');
        if (localized && window.__lang === 'ar') paragraph.dir = 'rtl';
        const time = document.createElement('span');
        time.className = 'terminal-time';
        time.textContent = stamp();
        paragraph.append(time, document.createTextNode(text));
        output.appendChild(paragraph);
        output.scrollTop = output.scrollHeight;
    }

    function response(text, className = 'terminal-answer') {
        line(text, className, true);
    }

    function sizeMatrix() {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
        canvas.width = Math.max(1, Math.floor(rect.width * dpr));
        canvas.height = Math.max(1, Math.floor(rect.height * dpr));
        const columns = Math.max(1, Math.floor(canvas.width / (15 * dpr)));
        matrixDrops = Array.from({ length: columns }, () => Math.random() * -36);
    }

    function startMatrix() {
        window.cancelAnimationFrame(matrixFrame);
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        sizeMatrix();
        const context = canvas.getContext('2d');
        if (!context) return;
        const glyphs = '01<>/{}[]MAVISDEV';
        function draw(now) {
            matrixFrame = window.requestAnimationFrame(draw);
            if (!modal.classList.contains('active') || now - matrixLastFrame < 70) return;
            matrixLastFrame = now;
            const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
            const fontSize = 12 * dpr;
            context.fillStyle = 'rgba(2, 5, 4, .13)';
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.font = `${fontSize}px ui-monospace, monospace`;
            matrixDrops.forEach((drop, index) => {
                const isAccent = index % 7 === 0;
                context.fillStyle = isAccent ? 'rgba(255, 35, 60, .72)' : 'rgba(73, 255, 36, .66)';
                context.fillText(glyphs[Math.floor(Math.random() * glyphs.length)], index * 15 * dpr, drop * fontSize);
                matrixDrops[index] = drop * fontSize > canvas.height && Math.random() > .985 ? Math.random() * -18 : drop + 1;
            });
        }
        matrixFrame = window.requestAnimationFrame(draw);
    }

    function stopMatrix() {
        window.cancelAnimationFrame(matrixFrame);
        matrixFrame = 0;
        const context = canvas.getContext('2d');
        context?.clearRect(0, 0, canvas.width, canvas.height);
    }

    function typedLine(text, className, token, done) {
        const paragraph = document.createElement('p');
        paragraph.className = ['terminal-line-in', className || ''].filter(Boolean).join(' ');
        if (window.__lang === 'ar') paragraph.dir = 'rtl';
        const time = document.createElement('span');
        const content = document.createTextNode('');
        time.className = 'terminal-time';
        time.textContent = stamp();
        paragraph.append(time, content);
        output.appendChild(paragraph);
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let cursor = reduced ? text.length : 0;
        if (reduced) content.nodeValue = text;
        function typeNext() {
            if (token !== bootToken || !modal.classList.contains('active')) return;
            if (cursor < text.length) {
                cursor += 3;
                content.nodeValue = text.slice(0, cursor);
                output.scrollTop = output.scrollHeight;
                window.setTimeout(typeNext, 4 + Math.random() * 5);
                return;
            }
            done();
        }
        typeNext();
    }

    function boot() {
        const token = ++bootToken;
        const ar = window.__lang === 'ar';
        const messages = ar ? [
            ['[تشغيل] بنجهّز الكونسول التفاعلي...', 'terminal-info'],
            ['[جلسة] التجربة دي شغّالة على جهازك.', 'terminal-info'],
            ['[المشاريع] قائمة المشاريع جاهزة للتصفّح.', 'terminal-info'],
            ['[تمام] شغل البرمجة والمحتوى جاهز للعرض.', 'terminal-info'],
            ['[جاهز] اكتب help عشان تشوف الأوامر.', 'terminal-ready']
        ] : [
            ['[BOOT] Initializing encrypted developer shell...', 'terminal-info'],
            ['[AUTH] Developer identity verified // ROOT access.', 'terminal-info'],
            ['[SCAN] 10 products and platforms indexed.', 'terminal-info'],
            ['[OK] Developer / creator systems mounted.', 'terminal-info'],
            ['[READY] Interactive console online. Type help to begin.', 'terminal-ready']
        ];
        output.replaceChildren();
        input.disabled = true;
        bootProgress.style.width = '0%';
        let index = 0;
        function nextMessage() {
            if (token !== bootToken || !modal.classList.contains('active')) return;
            const [text, className] = messages[index];
            typedLine(text, className, token, () => {
                index += 1;
                bootProgress.style.width = `${Math.round(index / messages.length * 100)}%`;
                if (index < messages.length) window.setTimeout(nextMessage, 70);
                else {
                    input.disabled = false;
                    input.focus({ preventScroll: true });
                }
            });
        }
        window.setTimeout(nextMessage, 120);
    }

    function run(command) {
        const cmd = command.trim().toLowerCase();
        if (!cmd) return;
        line('mohamed@portfolio:~$ ' + cmd, 'terminal-command');
        const ar = window.__lang === 'ar';
        const responses = {
            help: ar ? 'الأوامر: about, projects, sites, skills, contact, clear, close' : 'Commands: about, projects, sites, skills, contact, clear, close',
            about: ar ? 'محمد فتحي: مطوّر من الإسكندرية، ببني مواقع وتطبيقات ومنتجات تحت NOVYRA.' : 'Mohamed Fathi: developer from Alexandria, building websites, apps and products under NOVYRA.',
            projects: ar ? '10 مشاريع. اضغط على أي كارت في قسم المواقع لفتح ملف المشروع الكامل.' : '10 projects. Select any website card to open its full project file.',
            sites: ar ? 'المواقع جاهزة للفحص: معاينة، تفاصيل التنفيذ، التقنيات ورابط الزيارة في بوب‑أب مستقل.' : 'Sites are inspectable: preview, delivery details, stack and live link in a dedicated popup.',
            skills: 'HTML · CSS · JavaScript · TypeScript · React · Node.js · Electron · SQL · AI',
            contact: 'WhatsApp: +20 120 816 1641 | GitHub: github.com/MohamedFathi00 | Behance: behance.net/-mohamedfathib',
            youtube: 'youtube.com/@mohamedfathi.official'
        };
        if (cmd === 'clear') {
            output.replaceChildren();
            response(ar ? 'تم تنظيف الشاشة. الكونسول جاهز.' : 'Console cleared. Ready.', 'terminal-info');
            return;
        }
        if (cmd === 'close') { window.__mavisCloseModal?.('terminalModal'); return; }
        if (responses[cmd]) response(responses[cmd]);
        else response(ar ? 'أمر غير معروف. اكتب help.' : 'Unknown command. Type help.', 'terminal-error');
    }

    input.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        run(input.value);
        input.value = '';
    });
    quickCommands.addEventListener('click', (event) => {
        const button = event.target.closest('[data-terminal-command]');
        if (!button) return;
        run(button.dataset.terminalCommand);
        input.focus({ preventScroll: true });
    });
    document.addEventListener('mavis:modal-open', (event) => {
        if (event.detail.id !== 'terminalModal') return;
        syncMeta();
        if (!clockTimer) clockTimer = window.setInterval(syncMeta, 1000);
        startMatrix();
        boot();
    });
    document.addEventListener('mavis:modal-close', (event) => {
        if (event.detail.id !== 'terminalModal') return;
        bootToken += 1;
        stopMatrix();
        if (clockTimer) window.clearInterval(clockTimer);
        clockTimer = 0;
    });
    window.addEventListener('resize', () => {
        if (modal.classList.contains('active')) sizeMatrix();
    }, { passive: true });
    document.addEventListener('mavis:language', syncMeta);
    syncMeta();
})();

// ===== Theme / Accent Color Picker =====
(function() {
    const btn = document.getElementById('themePickerBtn');
    const panel = document.getElementById('themePanel');
    const swatches = document.querySelectorAll('.theme-sw');
    if (!btn || !panel) return;

    function hexToRgb(hex) {
        const h = hex.replace('#', '');
        const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }

    function applyAccent(accent, glow) {
        const [r, g, b] = hexToRgb(accent);
        const channel = (value) => {
            const c = value / 255;
            return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        };
        const luminance = 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
        const whiteContrast = 1.05 / (luminance + 0.05);
        const ink = whiteContrast >= 4.5 ? '#ffffff' : '#07070b';
        const dark = `rgb(${Math.round(r * 0.54)}, ${Math.round(g * 0.54)}, ${Math.round(b * 0.54)})`;
        const gradient = ink === '#ffffff'
            ? `linear-gradient(135deg, ${dark}, ${accent})`
            : `linear-gradient(135deg, ${accent}, ${glow})`;
        const root = document.documentElement;
        root.style.setProperty('--accent', accent);
        root.style.setProperty('--accent-ink', ink);
        root.style.setProperty('--accent-glow', `rgba(${r}, ${g}, ${b}, 0.55)`);
        root.style.setProperty('--accent-glow-soft', `rgba(${r}, ${g}, ${b}, 0.15)`);
        root.style.setProperty('--accent-glow-strong', `rgba(${r}, ${g}, ${b}, 0.65)`);
        root.style.setProperty('--gradient-accent', gradient);
        root.style.setProperty('--accent-rgb', `${r}, ${g}, ${b}`);
        // Update theme-color meta + active swatch
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', accent);
        swatches.forEach(s => s.classList.toggle('active', s.dataset.accent === accent));
        try { localStorage.setItem('mavis-accent', JSON.stringify({ accent, glow })); } catch (e) {}
    }

    // Restore saved accent
    try {
        const saved = JSON.parse(localStorage.getItem('mavis-accent') || 'null');
        if (saved && saved.accent) applyAccent(saved.accent, saved.glow);
        else swatches.forEach(s => s.classList.toggle('active', s.dataset.accent === '#e11d2e'));
    } catch (e) {
        swatches.forEach(s => s.classList.toggle('active', s.dataset.accent === '#e11d2e'));
    }

    const panelFocus = a11yRestorer();
    function togglePanel(open) {
        const wasOpen = panel.classList.contains('open');
        const isOpen = open !== undefined ? open : !wasOpen;
        if (isOpen === wasOpen) return;
        if (isOpen) panelFocus.remember();
        panel.classList.toggle('open', isOpen);
        btn.setAttribute('aria-expanded', isOpen);
        panel.setAttribute('aria-hidden', !isOpen);
        if (isOpen) {
            // Land the keyboard user on the first control inside the panel.
            // The panel transitions out of visibility:hidden and .focus() on a
            // still-hidden element is silently a no-op, so retry next frame if
            // the first attempt did not take.
            const focusFirst = () => {
                if (!panel.classList.contains('open') || panel.contains(document.activeElement)) return true;
                const first = a11yFocusables(panel)[0];
                if (first) first.focus();
                return panel.contains(document.activeElement);
            };
            if (!focusFirst()) {
                panel.addEventListener('transitionend', focusFirst, { once: true });
                requestAnimationFrame(focusFirst);
                setTimeout(focusFirst, 280);
            }
        } else {
            panelFocus.restore();
        }
    }
    installFocusTrap(panel, () => panel.classList.contains('open'));

    // The mode / FX / SFX segments are groups of mutually exclusive toggle
    // buttons. `.active` styled them but announced nothing, so a screen reader
    // user could not tell which option was selected. aria-pressed matches the
    // pattern the language segment already uses.
    function syncSeg(seg, isOn) {
        seg.querySelectorAll('button').forEach((b) => {
            const on = isOn(b);
            b.classList.toggle('active', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
    }

    btn.addEventListener('click', (e) => { e.stopPropagation(); togglePanel(); });

    swatches.forEach(sw => {
        sw.addEventListener('click', () => {
            applyAccent(sw.dataset.accent, sw.dataset.glow || sw.dataset.accent);
            if (window.__particlesRefresh) window.__particlesRefresh();
        });
    });

    // ---- Theme Mode (Dark / Light) ----
    const modeSeg = document.getElementById('tpMode');
    function applyMode(mode) {
        document.documentElement.setAttribute('data-mode', mode);
        localStorage.setItem('mode', mode);
        if (modeSeg) syncSeg(modeSeg, (b) => b.dataset.mode === mode);
    }
    if (modeSeg) {
        modeSeg.querySelectorAll('button').forEach(b => b.addEventListener('click', () => applyMode(b.dataset.mode)));
        applyMode(localStorage.getItem('mode') || 'dark');
    }

    // ---- FX Level (Low / Mid / High) ----
    const fxSeg = document.getElementById('tpFx');
    function defaultFxTier() {
        try {
            const conn = navigator.connection;
            if (conn && conn.saveData) return 'low';
        } catch (e) {}
        if (window.innerWidth <= 768) return 'low';
        return 'low';
    }
    function applyFx(fx) {
        window.__fxLevel = fx;
        document.documentElement.setAttribute('data-fx', fx);
        localStorage.setItem('mavis-fx-v2', fx);
        if (fxSeg) syncSeg(fxSeg, (b) => b.dataset.fx === fx);
        if (window.__particlesRefresh) window.__particlesRefresh();
        if (window.__auroraRefresh) window.__auroraRefresh();
        syncDecorativeMotion();
    }
    if (fxSeg) {
        fxSeg.querySelectorAll('button').forEach(b => b.addEventListener('click', () => applyFx(b.dataset.fx)));
        applyFx(localStorage.getItem('mavis-fx-v2') || defaultFxTier());
    }

    // ---- Hover SFX (On / Off) ----
    const sfxSeg = document.getElementById('tpSfx');
    let sfxOn = (localStorage.getItem('mavis-sfx') || 'off') === 'on';
    let audioCtx = null;
    function blip() {
        if (!sfxOn) return;
        try {
            audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
            const o = audioCtx.createOscillator(), g = audioCtx.createGain();
            o.type = 'sine'; o.frequency.value = 520;
            g.gain.value = 0.04;
            o.connect(g); g.connect(audioCtx.destination);
            o.start();
            g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.08);
            o.stop(audioCtx.currentTime + 0.09);
        } catch (e) {}
    }
    window.__hoverSfx = blip;
    function applySfx(on) {
        sfxOn = on;
        localStorage.setItem('mavis-sfx', on ? 'on' : 'off');
        if (sfxSeg) syncSeg(sfxSeg, (b) => (b.dataset.sfx === 'on') === on);
    }
    if (sfxSeg) {
        sfxSeg.querySelectorAll('button').forEach(b => b.addEventListener('click', () => applySfx(b.dataset.sfx === 'on')));
        applySfx(sfxOn);
        // attach hover sound to interactive elements
        document.querySelectorAll('a, button').forEach(el => el.addEventListener('mouseenter', blip));
    }

    // ---- Close button + Reset ----
    const closeBtn = document.getElementById('themePanelClose');
    if (closeBtn) closeBtn.addEventListener('click', () => togglePanel(false));
    const resetBtn = document.getElementById('tpReset');
    if (resetBtn) resetBtn.addEventListener('click', () => {
        applyAccent('#e11d2e', '#ff4d6d');
        applyMode('dark');
        applyFx('low');
        applySfx(false);
        if (window.__particlesRefresh) window.__particlesRefresh();
    });

    // Close on outside click / Escape
    document.addEventListener('click', (e) => {
        if (!panel.contains(e.target) && e.target !== btn && !btn.contains(e.target)) togglePanel(false);
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') togglePanel(false);
    });
})();

// ===== Char-by-char Hero Name Reveal =====
(function() {
    const wrap = document.getElementById('heroNameText');
    if (!wrap) return;
    const firstEl = wrap.querySelector('.name-first');
    const lastEl = wrap.querySelector('.name-last');
    if (!firstEl || !lastEl) return;

    const firstText = firstEl.textContent;
    const lastText = lastEl.textContent;

    function splitToChars(text, startDelay, accent) {
        let html = '';
        for (let i = 0; i < text.length; i++) {
            const ch = text[i];
            const delay = (startDelay + i * 40).toFixed(0);
            html += '<span class="hero-char' + (accent ? ' hero-char-accent' : '') + '" style="--ch-delay:' + delay + 'ms">' + (ch === ' ' ? '&nbsp;' : ch) + '</span>';
        }
        return html;
    }

    firstEl.innerHTML = splitToChars(firstText, 0, false);
    lastEl.innerHTML = splitToChars(lastText, firstText.length * 40, true);
})();

// ===== Tilt Hover on Cards (3D mouse-follow tilt) =====
(function() {
    if (window.matchMedia('(pointer: coarse)').matches) return; // skip touch devices
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const selector = '.social-card:not(.social-card-featured)';
    const cards = document.querySelectorAll(selector);
    if (!cards.length) return;

    const MAX_TILT = 6; // degrees
    const SCALE = 1.015;

    cards.forEach(card => {
        let rafId = null;
        let pending = null;

        card.style.transformStyle = 'preserve-3d';
        card.style.willChange = 'transform';

        function apply(ev) {
            const rect = card.getBoundingClientRect();
            const px = (ev.clientX - rect.left) / rect.width;
            const py = (ev.clientY - rect.top) / rect.height;
            const rx = (py - 0.5) * -MAX_TILT * 2;
            const ry = (px - 0.5) * MAX_TILT * 2;
            // Preserve existing transforms (e.g. translateY from hover) by setting a CSS var
            card.style.setProperty('--tilt-x', rx.toFixed(2) + 'deg');
            card.style.setProperty('--tilt-y', ry.toFixed(2) + 'deg');
            card.style.setProperty('--tilt-scale', SCALE);
            rafId = null;
        }

        card.addEventListener('mousemove', (ev) => {
            pending = ev;
            if (rafId) return;
            rafId = requestAnimationFrame(() => apply(pending));
        });

        card.addEventListener('mouseleave', () => {
            card.style.setProperty('--tilt-x', '0deg');
            card.style.setProperty('--tilt-y', '0deg');
            card.style.setProperty('--tilt-scale', '1');
        });
    });
})();

// ===== Cursor Spotlight on Cards (sets --gx/--gy CSS vars; rAF-throttled, cheap) =====
(function() {
    if (window.matchMedia('(pointer: coarse)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cards = document.querySelectorAll('.about-do, .stat-card, .social-card, .website-card');
    if (!cards.length) return;
    cards.forEach(card => {
        let raf = null, lastEv = null;
        function apply() {
            const r = card.getBoundingClientRect();
            if (r.width && r.height) {
                const x = ((lastEv.clientX - r.left) / r.width * 100).toFixed(1);
                const y = ((lastEv.clientY - r.top) / r.height * 100).toFixed(1);
                card.style.setProperty('--gx', x + '%');
                card.style.setProperty('--gy', y + '%');
            }
            raf = null;
        }
        card.addEventListener('pointermove', (e) => {
            lastEv = e;
            if (raf) return;
            raf = requestAnimationFrame(apply);
        }, { passive: true });
    });
})();

// ===== Horizontal Decks: 3D Coverflow (cards lean based on position) =====
(function() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const decks = document.querySelectorAll('.projects-grid, .gfx-grid');
    if (!decks.length) return;

    const deckUpdates = [];
    let deckDispatcherOn = false;
    let deckTicking = false;
    function runDeckFrame() {
        if (deckTicking) return;
        deckTicking = true;
        requestAnimationFrame(() => {
            deckTicking = false;
            for (let i = 0; i < deckUpdates.length; i++) deckUpdates[i]();
        });
    }
    function ensureDeckDispatcher() {
        if (deckDispatcherOn) return;
        deckDispatcherOn = true;
        window.addEventListener('scroll', runDeckFrame, { passive: true });
        window.addEventListener('resize', runDeckFrame, { passive: true });
    }

    decks.forEach(deck => {
        // Skip if inside a cinema section (cinema JS handles transforms)
        if (deck.closest('.cinema-section')) return;
        const items = Array.from(deck.children);
        items.forEach((item, i) => {
            item.classList.add('coverflow-card');
            item.style.setProperty('--reveal-delay', (i * 60) + 'ms');
        });

        function updateCoverflow() {
            const deckRect = deck.getBoundingClientRect();
            const centerX = deckRect.left + deckRect.width / 2;
            const span = Math.max(1, deckRect.width * 0.45);
            const centers = items.map(item => {
                const r = item.getBoundingClientRect();
                return r.left + r.width / 2;
            });

            items.forEach((item, i) => {
                const dist = centers[i] - centerX;
                const t = Math.max(-1.4, Math.min(1.4, dist / span));
                const tAbs = Math.abs(t);
                const tClamped = Math.max(-1, Math.min(1, t));

                // scale: 1 at center, down to 0.86 at edges
                const scale = 1 - tAbs * 0.10;
                // rotateY: 0 at center, ±14° at edges
                const rotateY = -tClamped * 14;
                // opacity: 1 at center, down to 0.55 at far edges
                const opacity = 1 - Math.min(0.45, tAbs * 0.35);
                // translateZ: closer to viewer at center
                const translateZ = -tAbs * 60;

                item.style.transform =
                    'perspective(1600px) translateZ(' + translateZ.toFixed(1) + 'px) scale(' + scale.toFixed(3) + ') rotateY(' + rotateY.toFixed(2) + 'deg)';
                item.style.opacity = opacity.toFixed(3);
            });
        }

        deckUpdates.push(updateCoverflow);
        ensureDeckDispatcher();

        // Run on horizontal scroll of the deck itself
        deck.addEventListener('scroll', runDeckFrame, { passive: true });

        // Initial setup
        requestAnimationFrame(updateCoverflow);
        setTimeout(updateCoverflow, 400);
        setTimeout(updateCoverflow, 1200);
    });
})();

// ===== Generic Cinema Sections (vertical scroll => horizontal 3D translate) =====
(function() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const DESKTOP_MIN = 901;
    const sections = document.querySelectorAll('.cinema-section');
    const started = new WeakSet();

    // Declared before the first setupCinema() pass below: runCinema() pushes into
    // cinemaInstances, and a `const` is in its temporal dead zone until this line
    // runs. Declaring it further down threw a ReferenceError on the very first
    // synchronous pass, which aborted the rest of this IIFE and left the resize
    // and load retry listeners unregistered.
    const cinemaInstances = [];
    let cinemaDispatcherOn = false;
    let cinemaTicking = false;
    function onCinemaScroll() {
        if (cinemaTicking) return;
        cinemaTicking = true;
        requestAnimationFrame(() => {
            cinemaTicking = false;
            for (let i = 0; i < cinemaInstances.length; i++) cinemaInstances[i].update();
        });
    }
    function onCinemaResize() {
        for (let i = 0; i < cinemaInstances.length; i++) cinemaInstances[i].measure();
        for (let i = 0; i < cinemaInstances.length; i++) cinemaInstances[i].update();
    }
    function ensureCinemaDispatcher() {
        if (cinemaDispatcherOn) return;
        cinemaDispatcherOn = true;
        window.addEventListener('scroll', onCinemaScroll, { passive: true });
        window.addEventListener('resize', onCinemaResize, { passive: true });
    }

    sections.forEach(setupCinema);

    // The width was previously read once, at script execution. If the viewport
    // reported < 900px at that instant (tablet in portrait, a window resized
    // later, or layout not yet settled) the horizontal sections never
    // initialised and only the first card or two were ever reachable.
    // Re-check on resize and start any section that has not run yet.
    let cinemaResizeTimer;
    window.addEventListener('resize', function () {
        clearTimeout(cinemaResizeTimer);
        cinemaResizeTimer = setTimeout(function () {
            sections.forEach(setupCinema);
        }, 250);
    }, { passive: true });

    // Deferred scripts can execute before the viewport has settled at its final
    // width, so retry once the page has fully loaded.
    window.addEventListener('load', function () { sections.forEach(setupCinema); });
    setTimeout(function () { sections.forEach(setupCinema); }, 800);

    function setupCinema(section) {
        if (window.innerWidth < DESKTOP_MIN) return;
        const stage = section.querySelector('.websites-cinema-stage') || section;
        if (started.has(stage)) return;
        const row = stage.querySelector('.cinema-row');
        const progressFill = stage.querySelector('.cinema-progress-fill');
        if (!row) return;

        started.add(stage);
        runCinema(stage, row, progressFill);
    }

    function runCinema(section, row, progressFill) {

    const cards = Array.from(row.children);
    if (!cards.length) return;

    let viewportW = 0;
    let viewportH = 0;
    let sectionH = 0;
    let maxX = 0;
    let startX = 0, endX = 0;
    let geoms = [];
    let visibleCards = cards;

    // Below 900px the CSS switches these rows to native horizontal scrolling.
    // The inline styles written here are more specific than the stylesheet, so
    // they have to be cleared or a shrunk window keeps the desktop runway
    // height and the JS card transforms.
    function releaseToMobile() {
        section.style.height = '';
        row.style.transform = '';
        if (progressFill) progressFill.style.width = '';
        cards.forEach(c => {
            c.style.transform = '';
            c.style.opacity = '';
            c.style.zIndex = '';
        });
    }

    function measure() {
        if (window.innerWidth < DESKTOP_MIN) { releaseToMobile(); return; }
        viewportW = window.innerWidth;
        viewportH = window.innerHeight;
        visibleCards = cards.filter((card) => getComputedStyle(card).display !== 'none');
        cards.filter((card) => !visibleCards.includes(card)).forEach((card) => {
            card.style.transform = '';
            card.style.opacity = '';
            card.style.zIndex = '';
        });
        // Snapshot each visible card's left + width within row
        geoms = visibleCards.map(c => ({ left: c.offsetLeft, width: c.offsetWidth }));
        // maxX so the LAST card ends centered in the viewport (not cut off)
        const first = geoms[0], last = geoms[geoms.length - 1];
        startX = first ? viewportW / 2 - (first.left + first.width / 2) : 0;
        endX = last ? viewportW / 2 - (last.left + last.width / 2) : 0;
        maxX = Math.abs(endX - startX);
        // Set section height so vertical scroll = full horizontal runway
        const vh = window.innerHeight;
        const runway = Math.max(vh * 0.5, maxX * 0.62);
        section.style.height = (vh + runway) + 'px';
        sectionH = section.offsetHeight;
    }

    // Only run this cinema's scroll math while it's actually on screen
    let active = false;
    if ('IntersectionObserver' in window) {
        new IntersectionObserver((entries) => {
            active = entries[0].isIntersecting;
            if (active) requestAnimationFrame(update);
        }, { rootMargin: '100px 0px 100px 0px' }).observe(section);
    } else {
        active = true;
    }

    function update() {
        if (!active) return;
        if (window.innerWidth < DESKTOP_MIN) return;
        const sectionRect = section.getBoundingClientRect();
        const vh = viewportH;
        // progress through the section (sticky pinned area)
        const total = Math.max(1, sectionH - vh);
        const scrolled = Math.max(0, Math.min(1, -sectionRect.top / total));

        // Translate the row horizontally
        const x = startX + scrolled * (endX - startX);
        row.style.transform = 'translate3d(' + x.toFixed(1) + 'px, 0, 0)';

        // Update progress bar
        if (progressFill) progressFill.style.width = (scrolled * 100).toFixed(2) + '%';

        // For each card, compute distance from viewport center -> apply scale/rotate/opacity
        const centerX = viewportW / 2;
        const span = Math.max(1, viewportW * 0.5);
        visibleCards.forEach((card, i) => {
            const g = geoms[i];
            if (!g) return;
            const cardCenter = g.left + g.width / 2 + x;
            const dist = cardCenter - centerX;
            const t = Math.max(-1.4, Math.min(1.4, dist / span));
            const tAbs = Math.abs(t);
            const tClamped = Math.max(-1, Math.min(1, dist / span));
            // scale: center card pops (1.0), neighbors recede to 0.82
            const isPartner = card.classList.contains('partner-card');
            const scale = isPartner ? 1 : 1 - tAbs * 0.18;
            // rotateY: gentle lean
            const rotateY = isPartner ? 0 : -tClamped * 18;
            // translateZ: center lifts toward viewer above the stack
            const translateZ = isPartner ? 0 : (1 - Math.min(1, tAbs)) * 80;
            // opacity: side cards stay readable
            const opacity = isPartner ? 1 : 1 - Math.min(0.5, tAbs * 0.42);
            // zIndex: center on top of the overlapping deck
            const zIndex = 200 - Math.min(199, Math.round(tAbs * 100));

            card.style.transform =
                'perspective(1600px) translateZ(' + translateZ.toFixed(1) + 'px) scale(' + scale.toFixed(3) + ') rotateY(' + rotateY.toFixed(2) + 'deg)';
            card.style.opacity = opacity.toFixed(3);
            card.style.zIndex = zIndex;
        });
    }

    measure();
    update();
    // Re-measure after layout settles (images load)
    setTimeout(measure, 400);
    setTimeout(() => { measure(); update(); }, 1200);

    cinemaInstances.push({ measure: measure, update: update });
    ensureCinemaDispatcher();
    }

    document.addEventListener('mavis:project-filter', () => requestAnimationFrame(onCinemaResize));
    document.addEventListener('mavis:language', () => requestAnimationFrame(onCinemaResize));
})();

// ===== Particle Network (Hero Canvas) - performance-optimized =====
(function() {
    const canvas = document.getElementById('particles');
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { canvas.style.display = 'none'; return; }
    // Low means no continuously redrawn particle canvas, not just fewer dots.
    if ((window.__fxLevel || 'low') === 'low') { canvas.style.display = 'none'; return; }
    if (window.__auroraActive) { canvas.style.display = 'none'; return; } // aurora shader replaces the particle network
    const ctx = canvas.getContext('2d', { alpha: true });
    let dots = [];
    let rafId = null;
    let running = false;
    let heroVisible = true;
    let tabVisible = true;

    // FX level: window.__fxLevel = 'low' | 'mid' | 'high'  (default mid)
    function countForFx() {
        const w = window.innerWidth;
        const base = w < 600 ? 22 : w < 1024 ? 40 : 60;
        const fx = window.__fxLevel || 'mid';
        if (fx === 'low') return Math.round(base * 0.45);
        if (fx === 'high') return Math.round(base * 1.35);
        return base;
    }
    const MAX_DIST = 140;

    function accentRgb() {
        const v = getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb').trim();
        return v || '225, 29, 46';
    }
    let rgb = accentRgb();

    function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        canvas.width = Math.floor(window.innerWidth * dpr);
        canvas.height = Math.floor(window.innerHeight * dpr);
        canvas.style.width = window.innerWidth + 'px';
        canvas.style.height = window.innerHeight + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function init() {
        resize();
        const count = countForFx();
        dots = [];
        for (let i = 0; i < count; i++) {
            dots.push({
                x: Math.random() * window.innerWidth,
                y: Math.random() * window.innerHeight,
                vx: (Math.random() - 0.5) * 0.5,
                vy: (Math.random() - 0.5) * 0.5
            });
        }
    }

    function draw() {
        const w = window.innerWidth, h = window.innerHeight;
        ctx.clearRect(0, 0, w, h);
        const n = dots.length;
        for (let i = 0; i < n; i++) {
            const d = dots[i];
            d.x += d.vx; d.y += d.vy;
            if (d.x < 0 || d.x > w) d.vx *= -1;
            if (d.y < 0 || d.y > h) d.vy *= -1;
            ctx.beginPath();
            ctx.arc(d.x, d.y, 1.6, 0, 6.283);
            ctx.fillStyle = `rgba(${rgb},0.35)`;
            ctx.fill();
            for (let j = i + 1; j < n; j++) {
                const d2 = dots[j];
                const dx = d.x - d2.x, dy = d.y - d2.y;
                const distSq = dx * dx + dy * dy;
                if (distSq < MAX_DIST * MAX_DIST) {
                    const dist = Math.sqrt(distSq);
                    ctx.beginPath();
                    ctx.moveTo(d.x, d.y);
                    ctx.lineTo(d2.x, d2.y);
                    ctx.strokeStyle = `rgba(${rgb},${(0.13 * (1 - dist / MAX_DIST)).toFixed(3)})`;
                    ctx.stroke();
                }
            }
        }
        rafId = requestAnimationFrame(draw);
    }

    function start() {
        if (running || !heroVisible || !tabVisible) return;
        running = true;
        rgb = accentRgb();
        rafId = requestAnimationFrame(draw);
    }
    function stop() {
        running = false;
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }

    // Only animate while the hero is on screen (canvas is fixed full-page but particles only matter at top)
    const hero = document.getElementById('hero');
    if (hero && 'IntersectionObserver' in window) {
        new IntersectionObserver((entries) => {
            heroVisible = entries[0].isIntersecting;
            document.body.classList.toggle('hero-hidden', !heroVisible);
            heroVisible ? start() : stop();
        }, { threshold: 0 }).observe(hero);
    }
    document.addEventListener('visibilitychange', () => {
        tabVisible = !document.hidden;
        tabVisible ? start() : stop();
    });

    // expose a re-init hook for FX level / accent changes
    window.__particlesRefresh = function() { init(); rgb = accentRgb(); };

    let rt;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { init(); }, 200); }, { passive: true });

    init();
    start();
})();

// ===== Typing Animation (bilingual) =====
const ROLES = {
    en: ["Web & App Developer", "Founder of NOVYRA", "AI & Automation Builder", "Content Creator"],
    ar: ["مطوّر مواقع وتطبيقات", "مؤسس NOVYRA", "ببني أنظمة ذكية وأتمتة", "صانع محتوى"]
};
function currentRoles() { return ROLES[window.__lang === 'ar' ? 'ar' : 'en']; }

let titleIndex = 0;
let charIndex = 0;
let isDeleting = false;
const typingEl = document.getElementById('typingText');

function typeEffect() {
    if (!typingEl) return;
    const roles = currentRoles();
    if (titleIndex >= roles.length) titleIndex = 0;
    const current = roles[titleIndex];
    let speed;

    if (isDeleting) {
        charIndex--;
        typingEl.textContent = current.substring(0, charIndex);
        speed = 40;
    } else {
        charIndex++;
        typingEl.textContent = current.substring(0, charIndex);
        speed = 80;
    }

    if (!isDeleting && charIndex === current.length) {
        speed = 2000;
        isDeleting = true;
    } else if (isDeleting && charIndex === 0) {
        isDeleting = false;
        titleIndex = (titleIndex + 1) % roles.length;
        speed = 400;
    }

    setTimeout(typeEffect, speed);
}

// Reset typing when language changes
window.__resetTyping = function() { charIndex = 0; isDeleting = false; titleIndex = 0; if (typingEl) typingEl.textContent = ''; };

typeEffect();

// ===== Navbar Scroll Effect =====
const navbar = document.getElementById('navbar');

function onScroll() {
    const y = window.scrollY;
    navbar.classList.toggle('scrolled', y > 50);
    updateActiveNav(y);
    updateScrollProgress(y);
    updateBackToTop(y);
}

// rAF-throttle the main scroll handler so it runs at most once per frame (perf)
let _mainTick = false;
function _mainScrollTick() {
    if (_mainTick) return;
    _mainTick = true;
    requestAnimationFrame(() => { onScroll(); _mainTick = false; });
}
window.addEventListener('scroll', _mainScrollTick, { passive: true });

// ===== Scroll Progress Bar (cache docHeight; recompute on resize) =====
const scrollProgress = document.getElementById('scrollProgress');
let _docHeight = document.documentElement.scrollHeight - window.innerHeight;
let _docHeightTimer;
window.addEventListener('resize', () => {
    clearTimeout(_docHeightTimer);
    _docHeightTimer = setTimeout(() => { _docHeight = document.documentElement.scrollHeight - window.innerHeight; }, 200);
}, { passive: true });
// Recompute once after cinema sections set their heights
setTimeout(() => { _docHeight = document.documentElement.scrollHeight - window.innerHeight; }, 1500);

function updateScrollProgress(y) {
    const progress = _docHeight > 0 ? Math.max(0, Math.min(1, y / _docHeight)) : 0;
    scrollProgress.style.transform = 'scaleX(' + progress + ')';
}

// ===== Back to Top =====
const backToTop = document.getElementById('backToTop');

function updateBackToTop(y) {
    backToTop.classList.toggle('visible', y > 400);
}

backToTop.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
});

// ===== Mobile Menu =====
const navMenuBtn = document.getElementById('navMenuBtn');
const navLinks = document.getElementById('navLinks');

if (navMenuBtn && navLinks) {
    const setMenu = (open) => {
        const wasOpen = navLinks.classList.contains('open');
        navMenuBtn.classList.toggle('active', open);
        navLinks.classList.toggle('open', open);
        navMenuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        // Lock the page behind the drawer, otherwise the content scrolls under it.
        document.body.classList.toggle('menu-open', open);
        if (open && !wasOpen) {
            // Move focus into the drawer so keyboard users land on the first link.
            const firstLink = navLinks.querySelector('a[href]');
            if (firstLink) firstLink.focus();
        } else if (!open && wasOpen) {
            // Restore focus to the toggle when the drawer closes.
            navMenuBtn.focus();
        }
    };

    navMenuBtn.setAttribute('aria-expanded', 'false');
    navMenuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        setMenu(!navLinks.classList.contains('open'));
    });

    navLinks.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => setMenu(false));
    });

    // Tap outside the drawer, or press Escape, to close it.
    document.addEventListener('click', (e) => {
        if (navLinks.classList.contains('open') && !navLinks.contains(e.target) && e.target !== navMenuBtn && !navMenuBtn.contains(e.target)) {
            setMenu(false);
        }
    });
    document.addEventListener('keydown', (e) => {
        if (!navLinks.classList.contains('open')) return;
        if (e.key === 'Escape') setMenu(false);
    });
    // Tab cycling comes from the shared trap; the toggle stays in the cycle.
    installFocusTrap(navLinks, () => navLinks.classList.contains('open'), navMenuBtn);
}

// ===== Active Nav on Scroll (cached offsets; no per-frame layout reads) =====
const sections = document.querySelectorAll('main > section[id], body > section[id]');
const navItems = document.querySelectorAll('.nav-links a');
let _sectionTops = [];
function cacheSectionTops() {
    const marker = Math.max(160, Math.min(240, innerHeight * .25));
    _sectionTops = Array.from(sections).filter(s => s.getClientRects().length).map(s => ({ id: s.getAttribute('id'), top: s.offsetTop - marker }));
}
cacheSectionTops();
let _navTimer;
window.addEventListener('resize', () => { clearTimeout(_navTimer); _navTimer = setTimeout(cacheSectionTops, 200); }, { passive: true });
setTimeout(cacheSectionTops, 1500);
let _lastActive = '';

// Fonts, filters and native offscreen rendering can change section heights
// after startup. Recompute navigation/progress once per resize delivery.
if ('ResizeObserver' in window) {
    let sectionLayoutFrame = 0;
    const sectionLayoutObserver = new ResizeObserver(() => {
        if (sectionLayoutFrame) return;
        sectionLayoutFrame = requestAnimationFrame(() => {
            sectionLayoutFrame = 0;
            _docHeight = document.documentElement.scrollHeight - innerHeight;
            cacheSectionTops();
            updateActiveNav(scrollY);
            updateScrollProgress(scrollY);
        });
    });
    sections.forEach(section => sectionLayoutObserver.observe(section));
}

function updateActiveNav(y) {
    let current = '';
    for (let i = 0; i < _sectionTops.length; i++) {
        if (y >= _sectionTops[i].top) current = _sectionTops[i].id;
    }
    if (current === _lastActive) return;
    _lastActive = current;
    navItems.forEach(item => {
        item.classList.toggle('active', item.getAttribute('href') === `#${current}`);
    });
}

// ===== Section Scroll Entrance =====
document.querySelectorAll('.section, section.hero').forEach(section => {
    // Hero has its own animations, skip it
    if (section.classList.contains('hero')) return;
    // Journey has its own choreographed reveal; skip the section-level one
    if (section.id === 'journey') return;
    section.classList.add('section-reveal');
});

const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('revealed');
            sectionObserver.unobserve(entry.target);
        }
    });
}, { threshold: 0.08, rootMargin: '0px 0px -60px 0px' });

document.querySelectorAll('.section-reveal').forEach(el => sectionObserver.observe(el));

// ===== Fade-in on Scroll =====
const fadeEls = document.querySelectorAll('.fade-in');

const fadeObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            fadeObserver.unobserve(entry.target);
        }
    });
}, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

fadeEls.forEach(el => fadeObserver.observe(el));

// ===== Stat Counter Animation =====
const statNumbers = document.querySelectorAll('.stat-number');

const counterObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            const el = entry.target;
            const target = parseInt(el.getAttribute('data-target'));
            const duration = 1500;
            const startTime = performance.now();
            el.textContent = '0';

            function animateCount(currentTime) {
                const elapsed = currentTime - startTime;
                const progress = Math.min(elapsed / duration, 1);
                const eased = 1 - Math.pow(1 - progress, 3);
                el.textContent = Math.floor(eased * target);

                if (progress < 1) {
                    requestAnimationFrame(animateCount);
                } else {
                    el.textContent = target;
                }
            }

            requestAnimationFrame(animateCount);
            counterObserver.unobserve(el);
        }
    });
}, { threshold: 0.3 });

statNumbers.forEach(el => counterObserver.observe(el));

// ===== Skill Bar Animation =====
const skillBars = document.querySelectorAll('.skill-bar-fill');

const skillBarObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            const el = entry.target;
            const width = el.getAttribute('data-width');
            el.style.setProperty('--target-width', width + '%');
            el.classList.add('animate');
            skillBarObserver.unobserve(el);
        }
    });
}, { threshold: 0.3 });

skillBars.forEach(el => skillBarObserver.observe(el));

// ===== Skill Hexagons 3D Burst + Wave =====
const skillsSection = document.getElementById('skillsSection');

if (skillsSection) {
    const allBadges = skillsSection.querySelectorAll('.tool-card');

    // Assign random burst rotations
    allBadges.forEach((badge, i) => {
        const rz = (i % 2 === 0 ? 1 : -1) * (10 + Math.random() * 20);
        badge.style.setProperty('--burst-rz', rz.toFixed(1) + 'deg');
        badge.style.setProperty('--anim-delay', (i * 80) + 'ms');
        badge.style.setProperty('--wave-delay', (i * 150 + 800) + 'ms');
    });

    const skillsObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                allBadges.forEach((badge, i) => {
                    badge.style.animationDelay = (i * 80) + 'ms';
                    badge.classList.add('animate');
                    // Add wave after burst entrance completes
                    setTimeout(() => {
                        badge.classList.add('wave');
                    }, i * 80 + 700);
                });
                skillsObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1 });

    skillsObserver.observe(skillsSection);
}

// ===== Dark / Light Mode (applied on load; controlled via CUSTOMIZE panel) =====
(function() {
    const mode = localStorage.getItem('mode') || 'dark';
    document.documentElement.setAttribute('data-mode', mode);
})();

// ===== Smooth Scroll =====
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function(e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            const offset = 80;
            const top = target.getBoundingClientRect().top + window.pageYOffset - offset;
            window.scrollTo({ top: top, behavior: 'smooth' });
        }
    });
});



// ===== Website URL Bars Clickable =====
(function() {
    const grid = document.getElementById('websitesGrid');
    if (!grid) return;
    grid.querySelectorAll('.browser-url').forEach(url => {
        url.addEventListener('click', () => {
            const card = url.closest('.website-card');
            const link = card.querySelector('.website-overlay a');
            if (link) window.open(link.href, '_blank', 'noopener,noreferrer');
        });
    });
})();

// ===== Lightbox =====
const lightbox = document.getElementById('lightbox');
const lightboxImg = document.getElementById('lightboxImg');

// The lightbox already carried role="dialog"/aria-modal, but nothing moved
// focus into it, kept focus inside it, or handed focus back on close: so a
// keyboard user opened it and was left tabbing through the page behind it.
const lightboxFocus = a11yRestorer();
const lightboxClose = lightbox.querySelector('.lightbox-close');
lightbox.setAttribute('aria-hidden', 'true');

function openLightbox(src, alt) {
    lightboxFocus.remember();
    lightboxImg.hidden = false;
    lightboxImg.src = src;
    if (alt) lightboxImg.alt = alt;
    lightbox.classList.add('active');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (lightboxClose) lightboxClose.focus();
}

function closeLightbox() {
    if (!lightbox.classList.contains('active')) return;
    lightbox.classList.remove('active');
    lightbox.setAttribute('aria-hidden', 'true');
    lightboxImg.hidden = true;
    lightboxImg.removeAttribute('src');
    document.body.style.overflow = '';
    lightboxFocus.restore();
}

// These thumbnails were plain <img> with a click handler: not focusable, so the
// lightbox could not be opened by keyboard at all. role=button + tabindex makes
// them real controls (the alt text becomes the accessible name) and gives focus
// somewhere to return to when the lightbox closes.
document.querySelectorAll('.project-thumb img').forEach(img => {
    img.setAttribute('role', 'button');
    img.setAttribute('tabindex', '0');
    img.addEventListener('click', (e) => {
        if (e.target.closest('.project-overlay')) return;
        openLightbox(img.src, img.alt);
    });
    img.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
        e.preventDefault();
        openLightbox(img.src, img.alt);
    });
});

lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox || e.target.classList.contains('lightbox-close')) {
        closeLightbox();
    }
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLightbox();
});

installFocusTrap(lightbox, () => lightbox.classList.contains('active'));


// ===== Premium Enhancements =====
(function() {
    const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    document.body.classList.toggle('is-touch-device', isTouchDevice);
    document.body.classList.toggle('reduced-motion', prefersReducedMotion.matches);

    if (prefersReducedMotion.matches && typingEl) {
        typingEl.textContent = currentRoles()[0];
    }

    // ===== Staggered Section Entrances =====
    const staggerParents = document.querySelectorAll('.stagger-children');
    if (staggerParents.length) {
        const staggerObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;

                Array.from(entry.target.children).forEach((child, index) => {
                    child.style.setProperty('--stagger-delay', `${index * 100}ms`);
                });

                entry.target.classList.add('stagger-visible');
                staggerObserver.unobserve(entry.target);
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

        staggerParents.forEach(parent => staggerObserver.observe(parent));
    }

    // ===== Touch Equivalents For Hover States =====
    if (isTouchDevice) {
        const touchTargets = document.querySelectorAll('.btn, .social-icon, .project-card, .nav-links a, .back-to-top');

        touchTargets.forEach(el => {
            el.addEventListener('touchstart', () => {
                el.classList.add('touch-active');
            }, { passive: true });

            el.addEventListener('touchend', () => {
                setTimeout(() => el.classList.remove('touch-active'), 180);
            }, { passive: true });

            el.addEventListener('touchcancel', () => {
                el.classList.remove('touch-active');
            }, { passive: true });
        });
    }

    // ===== Magnetic Button Effect =====
    if (!isTouchDevice && !prefersReducedMotion.matches) {
        document.querySelectorAll('.btn-primary, .btn-outline').forEach(btn => {
            let raf = null, lastEv = null;
            btn.addEventListener('mousemove', (e) => {
                lastEv = e;
                if (raf) return;
                raf = requestAnimationFrame(() => {
                    raf = null;
                    const rect = btn.getBoundingClientRect();
                    const x = lastEv.clientX - rect.left - rect.width / 2;
                    const y = lastEv.clientY - rect.top - rect.height / 2;
                    btn.style.transform = `translate(${x * 0.15}px, ${y * 0.15}px)`;
                });
            }, { passive: true });

            btn.addEventListener('mouseleave', () => {
                if (raf) { cancelAnimationFrame(raf); raf = null; }
                btn.style.transform = '';
            });
        });
    }

    // Hero Name char reveal is handled at top of script.js (replaced old typewriter)

    // ===== Reduced Motion Live Updates =====
    function applyMotionMode(e) {
        document.body.classList.toggle('reduced-motion', e.matches);
    }

    if (typeof prefersReducedMotion.addEventListener === 'function') {
        prefersReducedMotion.addEventListener('change', applyMotionMode);
    } else if (typeof prefersReducedMotion.addListener === 'function') {
        prefersReducedMotion.addListener(applyMotionMode);
    }
})();

// ===== Word-by-word Title Reveal (premium headline entrance) =====
(function() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const titles = document.querySelectorAll('.section-title');
    if (!titles.length) return;

    function splitTitle(title) {
        const nodes = Array.from(title.childNodes);
        const frag = document.createDocumentFragment();
        let wi = 0;
        nodes.forEach(node => {
            if (node.nodeType === 3) { // text node -> split into words, keep spaces
                node.textContent.split(/(\s+)/).forEach(part => {
                    if (part === '') return;
                    if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
                    const s = document.createElement('span');
                    s.className = 'rv-word';
                    s.style.setProperty('--wi', wi++);
                    s.textContent = part;
                    frag.appendChild(s);
                });
            } else if (node.nodeType === 1) { // element (the <em> gradient word) -> one unit
                const s = document.createElement('span');
                s.className = 'rv-word';
                s.style.setProperty('--wi', wi++);
                s.appendChild(node.cloneNode(true));
                frag.appendChild(s);
            }
        });
        title.innerHTML = '';
        title.appendChild(frag);
        title.classList.remove('fade-in', 'visible');
        title.classList.add('rv');
    }

    const io = new IntersectionObserver((entries) => {
        entries.forEach(e => {
            if (e.isIntersecting) {
                e.target.classList.add('rv-in');
                io.unobserve(e.target);
            }
        });
    }, { threshold: 0.2, rootMargin: '0px 0px -8% 0px' });

    function setupAll() {
        titles.forEach(t => {
            t.classList.remove('rv-in');
            splitTitle(t);
            io.observe(t);
        });
    }
    setupAll();

    // Safety net: reveal any title already in view shortly after load, in case
    // the IntersectionObserver is delayed. setTimeout fires even in background tabs.
    setTimeout(function() {
        titles.forEach(function(t) {
            if (t.classList.contains('rv-in')) return;
            const r = t.getBoundingClientRect();
            if (r.top < (window.innerHeight || 900) && r.bottom > 0) t.classList.add('rv-in');
        });
    }, 2600);

    // Re-split after a language switch (i18n replaces the title innerHTML).
    // i18n's click handler is registered first, so it resets innerHTML synchronously
    // before this setTimeout(0) re-splits. setTimeout works in background tabs too.
    const langSeg = document.getElementById('tpLang');
    if (langSeg) {
        langSeg.querySelectorAll('button').forEach(b => {
            b.addEventListener('click', () => setTimeout(setupAll, 0));
        });
    }
})();

// ===== Journey Timeline: choreographed reveal + scroll-fill line + comet =====
(function() {
    const journey = document.querySelector('.journey');
    if (!journey) return;
    const items = Array.from(journey.querySelectorAll('.journey-item'));
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Reduced motion / no IO -> show everything, full line, lit dots, no scroll work
    if (reduce || !('IntersectionObserver' in window)) {
        journey.style.setProperty('--jp', '1');
        items.forEach(i => i.classList.add('lit'));
        return;
    }

    // Choreographed reveal: each card + its parts animate in as it enters view
    journey.classList.add('reveal-on');
    // Reveal and illumination share reversible scroll progress below.

    // Glowing comet that rides the leading edge of the fill
    const comet = document.createElement('div');
    comet.className = 'journey-comet';
    comet.setAttribute('aria-hidden', 'true');
    journey.appendChild(comet);

    // Relative position (0..1) of each dot, so it ignites as the fill passes it
    let dotPos = [];
    function measure() {
        const h = journey.offsetHeight || 1;
        dotPos = items.map(i => (i.offsetTop + 20) / h);
    }
    measure();

    // Center line fills as you scroll (--jp drives a clip-path + comet position)
    let visible = false, ticking = false;
    function update() {
        const r = journey.getBoundingClientRect();
        const vh = window.innerHeight;
        const start = vh * 0.78, end = vh * 0.42;
        const span = r.height + (start - end);
        const p = span > 0 ? Math.max(0, Math.min(1, (start - r.top) / span)) : 1;
        journey.style.setProperty('--jp', p.toFixed(3));
        journey.classList.toggle('fill-active', p > 0.015 && p < 0.985);
        for (let i = 0; i < items.length; i++) {
            const reached = p > 0 && p >= dotPos[i];
            items[i].classList.toggle('lit', reached);
            items[i].classList.toggle('in', reached);
        }
        ticking = false;
    }
    new IntersectionObserver((e) => {
        visible = e[0].isIntersecting;
        requestAnimationFrame(update);
    }, { rootMargin: '0px' }).observe(journey);
    function onJourneyScroll() {
        if (visible && !ticking) { ticking = true; requestAnimationFrame(update); }
    }
    window.addEventListener('scroll', onJourneyScroll, { passive: true });
    window.addEventListener('resize', () => { measure(); if (visible) update(); }, { passive: true });
    document.addEventListener('mavis:language', () => requestAnimationFrame(() => { measure(); update(); }));
    journey.style.setProperty('--jp', '0');
    update();
})();

// ===== Discord showcase gallery =====
(function() {
    const captions = [
        'LSPD Active Duty Dashboard',
        'Operations Log System',
        'SWAT Application System',
        'LSPD Reports & Complaints',
        'Operations Incident Report',
        'Evidence Documentation',
        'SWAT Team Recruitment',
        'LSPD Duty Time Tracking',
        'Bloods Store Welcome',
        'New Member Invite Tracking',
        'Apex Legends Product Showcase',
        'Product Details & Requirements',
        'Order Completed',
        'Bloods Store Ticket Center'
    ];
    const total = captions.length;
    const gallery = document.getElementById('galleryLightbox');
    const img = document.getElementById('galleryImg');
    const caption = document.getElementById('galleryCaption');
    const current = document.getElementById('galleryCurrent');
    const totalEl = document.getElementById('galleryTotal');
    const thumbs = document.getElementById('galleryThumbs');
    const prev = document.getElementById('galleryPrev');
    const next = document.getElementById('galleryNext');
    const closeBtn = gallery && gallery.querySelector('.gallery-close');
    const card = document.getElementById('discordBotsCard');
    if (!gallery || !img || !card || !caption || !current || !totalEl || !thumbs) return;

    const focus = a11yRestorer();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let index = 0;
    let thumbBtns = [];
    totalEl.textContent = String(total);

    function buildThumbs() {
        if (thumbBtns.length) return;
        const fragment = document.createDocumentFragment();
        for (let i = 0; i < total; i++) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'gallery-thumb';
            button.dataset.i = String(i);
            button.setAttribute('aria-label', 'Show screenshot ' + (i + 1));
            const thumb = document.createElement('img');
            thumb.src = 'discord-' + (i + 1) + '.webp';
            thumb.alt = captions[i];
            thumb.loading = 'lazy';
            thumb.decoding = 'async';
            button.appendChild(thumb);
            fragment.appendChild(button);
        }
        thumbs.appendChild(fragment);
        thumbBtns = Array.from(thumbs.querySelectorAll('.gallery-thumb'));
        thumbBtns.forEach((button) => {
            button.addEventListener('click', (event) => {
                event.stopPropagation();
                show(Number(button.dataset.i));
            });
        });
    }

    function show(nextIndex) {
        index = (nextIndex + total) % total;
        img.hidden = false;
        img.src = 'discord-' + (index + 1) + '.webp';
        img.alt = captions[index];
        caption.textContent = captions[index];
        current.textContent = String(index + 1);
        thumbBtns.forEach((button, buttonIndex) => {
            const active = buttonIndex === index;
            button.classList.toggle('active', active);
            button.setAttribute('aria-current', active ? 'true' : 'false');
            if (active) {
                button.scrollIntoView({
                    block: 'nearest',
                    inline: 'center',
                    behavior: reducedMotion.matches ? 'auto' : 'smooth'
                });
            }
        });
    }

    function open(startIndex) {
        focus.remember();
        buildThumbs();
        stopPreviewTimer();
        gallery.classList.add('active');
        gallery.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        show(typeof startIndex === 'number' ? startIndex : 0);
        if (closeBtn) closeBtn.focus();
    }

    function close() {
        if (!gallery.classList.contains('active')) return;
        gallery.classList.remove('active');
        gallery.setAttribute('aria-hidden', 'true');
        img.hidden = true;
        img.removeAttribute('src');
        document.body.style.overflow = '';
        focus.restore();
        syncPreviewTimer();
    }

    const previewImg = document.getElementById('discordPreviewImg');
    const previewPrev = document.getElementById('discordPreviewPrev');
    const previewNext = document.getElementById('discordPreviewNext');
    const previewExpand = document.getElementById('discordPreviewExpand');
    const previewCurrent = document.getElementById('discordPreviewCurrent');
    const previewTotal = document.getElementById('discordPreviewTotal');
    const previewEl = document.getElementById('discordPreview');
    let previewIndex = 0;
    let previewTimer = null;
    let previewVisible = false;
    let previewPaused = reducedMotion.matches;
    let previewSwapTimer = null;

    if (previewTotal) previewTotal.textContent = String(total);

    function updatePreview() {
        if (!previewImg) return;
        clearTimeout(previewSwapTimer);
        previewImg.style.opacity = '0';
        previewSwapTimer = setTimeout(() => {
            previewImg.src = 'discord-' + (previewIndex + 1) + '.webp';
            previewImg.alt = captions[previewIndex];
            if (previewCurrent) previewCurrent.textContent = String(previewIndex + 1);
            previewImg.style.opacity = '1';
        }, reducedMotion.matches ? 0 : 130);
    }

    function previewGoTo(nextIndex) {
        previewIndex = (nextIndex + total) % total;
        updatePreview();
    }

    function stopPreviewTimer() {
        if (previewTimer) clearInterval(previewTimer);
        previewTimer = null;
    }

    function syncPreviewTimer() {
        const shouldRun = previewVisible && !previewPaused && !document.hidden && !gallery.classList.contains('active');
        if (!shouldRun) { stopPreviewTimer(); return; }
        if (!previewTimer) previewTimer = setInterval(() => previewGoTo(previewIndex + 1), 5500);
    }

    if (previewPrev) previewPrev.addEventListener('click', (event) => { event.stopPropagation(); previewGoTo(previewIndex - 1); });
    if (previewNext) previewNext.addEventListener('click', (event) => { event.stopPropagation(); previewGoTo(previewIndex + 1); });
    if (previewExpand) previewExpand.addEventListener('click', (event) => { event.stopPropagation(); open(previewIndex); });
    if (previewImg) {
        previewImg.setAttribute('role', 'button');
        previewImg.setAttribute('tabindex', '0');
        previewImg.addEventListener('click', (event) => { event.stopPropagation(); open(previewIndex); });
        previewImg.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            open(previewIndex);
        });
    }

    if (previewEl) {
        const pause = () => { previewPaused = true; syncPreviewTimer(); };
        const resume = () => { previewPaused = reducedMotion.matches; syncPreviewTimer(); };
        previewEl.addEventListener('mouseenter', pause);
        previewEl.addEventListener('mouseleave', resume);
        previewEl.addEventListener('focusin', pause);
        previewEl.addEventListener('focusout', (event) => {
            if (!previewEl.contains(event.relatedTarget)) resume();
        });
        if ('IntersectionObserver' in window) {
            new IntersectionObserver((entries) => {
                previewVisible = entries[0].isIntersecting;
                syncPreviewTimer();
            }, { threshold: 0.2 }).observe(previewEl);
        } else {
            previewVisible = true;
        }
    }

    reducedMotion.addEventListener('change', () => {
        previewPaused = reducedMotion.matches;
        syncPreviewTimer();
    });
    document.addEventListener('visibilitychange', syncPreviewTimer);

    gallery.addEventListener('click', (event) => {
        if (event.target.hasAttribute('data-gallery-close')) close();
    });
    if (prev) prev.addEventListener('click', (event) => { event.stopPropagation(); show(index - 1); });
    if (next) next.addEventListener('click', (event) => { event.stopPropagation(); show(index + 1); });

    document.addEventListener('keydown', (event) => {
        if (!gallery.classList.contains('active')) return;
        if (event.key === 'Escape') close();
        else if (event.key === 'ArrowLeft') show(index - 1);
        else if (event.key === 'ArrowRight') show(index + 1);
    });

    let startX = 0;
    gallery.addEventListener('touchstart', (event) => { startX = event.changedTouches[0].screenX; }, { passive: true });
    gallery.addEventListener('touchend', (event) => {
        const diff = startX - event.changedTouches[0].screenX;
        if (Math.abs(diff) > 50) show(diff > 0 ? index + 1 : index - 1);
    }, { passive: true });

    installFocusTrap(gallery, () => gallery.classList.contains('active'));
    syncPreviewTimer();
})();

// ===== Motion Graphics cards + player dialog =====
(function () {
    const grid = document.getElementById('motionGrid');
    const modal = document.getElementById('motionPlayerModal');
    const player = document.getElementById('motionPlayer');
    const titleEl = document.getElementById('motionPlayerTitle');
    if (!grid || !modal || !player || !titleEl) return;

    const cards = Array.from(grid.querySelectorAll('.motion-card'));
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

    // A silent 3s loop is a nicety, not the content. It is skipped entirely on
    // touch, on a data saver, on the low FX tier and under reduced motion, so a
    // phone or a throttled connection never pays for four extra video fetches.
    // Deliberately NOT gated on data-fx. That tier defaults to 'low' for every
    // visitor (defaultFxTier() returns 'low' on both branches), and it exists to
    // stop *continuous* GPU work — the WebGL aurora and the particle canvas. A
    // 3-second muted 60 KB clip that only decodes while the pointer rests on one
    // card is a different cost class, and gating it there made the feature dead
    // code for everyone. The real user signals below still switch it off.
    function previewsAllowed() {
        if (reduceMotion.matches || !finePointer.matches) return false;
        try {
            const conn = navigator.connection;
            if (conn && conn.saveData) return false;
        } catch (error) { /* connection API is absent in Safari */ }
        return true;
    }

    let previewing = null;

    function stopPreview(card) {
        if (!card) return;
        const video = card.querySelector('.motion-preview');
        card.classList.remove('is-previewing');
        if (video && !video.paused) video.pause();
        if (previewing === card) previewing = null;
    }

    function startPreview(card) {
        if (!previewsAllowed() || previewing === card || modal.classList.contains('active')) return;
        const video = card.querySelector('.motion-preview');
        if (!video) return;
        stopPreview(previewing);
        previewing = card;
        if (!video.getAttribute('src')) {
            const src = video.dataset.previewSrc;
            if (!src) return;
            video.setAttribute('src', src);
        }
        const played = video.play();
        if (played && typeof played.catch === 'function') {
            played.then(() => { if (previewing === card) card.classList.add('is-previewing'); })
                  .catch(() => stopPreview(card));
        } else {
            card.classList.add('is-previewing');
        }
    }

    cards.forEach((card) => {
        const button = card.querySelector('.motion-card-open');
        if (!button) return;
        card.addEventListener('pointerenter', () => startPreview(card));
        card.addEventListener('pointerleave', () => stopPreview(card));
        button.addEventListener('focus', () => startPreview(card));
        button.addEventListener('blur', () => stopPreview(card));
        button.addEventListener('click', () => open(button));
    });

    // A card scrolled out of the cinema row keeps decoding frames otherwise.
    if ('IntersectionObserver' in window) {
        const seen = new IntersectionObserver((entries) => {
            entries.forEach((entry) => { if (!entry.isIntersecting) stopPreview(entry.target); });
        }, { threshold: 0.15 });
        cards.forEach((card) => seen.observe(card));
    }

    function formatTime(seconds) {
        const total = Math.round(Number(seconds) || 0);
        return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
    }

    function open(button) {
        stopPreview(previewing);
        const src = button.dataset.motionSrc;
        if (!src) return;
        titleEl.textContent = button.dataset.motionTitle || '';
        player.setAttribute('poster', button.dataset.motionPoster || '');
        player.setAttribute('src', src);
        player.load();
        if (typeof window.__mavisOpenModal === 'function') window.__mavisOpenModal('motionPlayerModal', button);
        const played = player.play();
        // A blocked autoplay is fine: the dialog still shows a ready player with
        // its poster and native controls.
        if (played && typeof played.catch === 'function') played.catch(() => {});
    }

    // Detaching the source is what actually frees the decoded buffer and stops
    // any in-flight range requests; pausing alone leaves both alive.
    document.addEventListener('mavis:modal-close', (event) => {
        if (!event.detail || event.detail.id !== 'motionPlayerModal') return;
        player.pause();
        player.removeAttribute('src');
        player.removeAttribute('poster');
        player.load();
    });

    document.addEventListener('mavis:modal-open', (event) => {
        if (event.detail && event.detail.id !== 'motionPlayerModal') stopPreview(previewing);
    });

    // The button's own text is the title plus its tag chips, which reads long and
    // never says what activating it does. A spoken label fixes that, and still
    // contains the visible title so WCAG 2.5.3 holds.
    function labelCards() {
        // Read the already-translated word out of the DOM rather than keeping a
        // second copy of the string here; i18n.js stays the only place it lives.
        const verbEl = document.getElementById('motionPlayWord');
        const verb = (verbEl && verbEl.textContent.trim()) || 'Play showreel';
        cards.forEach((card) => {
            const button = card.querySelector('.motion-card-open');
            if (!button) return;
            const title = button.dataset.motionTitle || '';
            button.setAttribute('aria-label', title + ' \u2014 ' + verb + ' (' + formatTime(button.dataset.motionSeconds) + ')');
        });
    }
    labelCards();
    document.addEventListener('mavis:language', labelCards);
})();
