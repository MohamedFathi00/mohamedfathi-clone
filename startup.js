// Keep native lazy loading from downloading offscreen project galleries on 3G.
// Runtime scripts remain native defer scripts, so their parallel downloads and
// original execution order do not depend on a second loader/network waterfall.
(() => {
    const query=new URLSearchParams(location.search);
    document.documentElement.dataset.introState=(!location.hash||location.hash==='#hero')&&!query.has('project')&&query.get('intro')!=='0'?'pending':'done';
    document.documentElement.dataset.introState='done';
    document.dispatchEvent(new CustomEvent('mavis:lab-intro'));
    let started = false;
    const start = () => {
        if (started || document.readyState === 'loading') return;
        const css = document.querySelector('link[href^="style.css?"]');
        if (!css?.sheet) return;
        started = true;
        // Native lazy loading may fetch several screens ahead on 3G. Only
        // request project captures when they are actually close to view.
        const images = [...document.querySelectorAll('img[data-deferred-src]')];
        const reveal = image => { image.src = image.dataset.deferredSrc; };
        if ('IntersectionObserver' in window) {
            const observer = new IntersectionObserver(entries => entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                reveal(entry.target);
                observer.unobserve(entry.target);
            }), {rootMargin: '200px'});
            images.forEach(image => observer.observe(image));
        } else images.forEach(reveal);
    };
    document.addEventListener('DOMContentLoaded', start, {once: true});
    document.querySelector('link[href^="style.css?"]')?.addEventListener('load', start, {once: true});
    start();
})();
