// ===== Aurora Shader Background — raw WebGL, vanilla =====
// Adapted from a Three.js / React component to fit this no-build site (pure HTML/CSS/JS).
// Recolored to the site accent (red by default, follows the theme). The full-detail
// shader stays in continuous motion on a real GPU, pauses only while the tab is
// hidden, and falls back to the animated CSS rays on phones, reduced-motion setups,
// software renderers, or FX "Low".
(function initAurora() {
    const canvas = document.getElementById('auroraBg');
    const hero = document.getElementById('hero');
    if (!canvas || !hero) return;
    window.__auroraRunning = false;
    window.__auroraFrameCount = 0;

    function useCssFallback(mode) {
        window.__auroraMode = mode;
        window.__auroraActive = false;
        canvas.style.display = 'none';
        hero.classList.remove('aurora-on');
    }

    // Read before creating/compiling any GL resources. Old releases persisted
    // a heavy default, so only the new explicit preference enables WebGL.
    let selectedFx = window.__fxLevel || 'low';
    try { selectedFx = window.__fxLevel || localStorage.getItem('mavis-fx-v2') || 'low'; } catch (_) {}
    if (selectedFx !== 'high') {
        useCssFallback('css-lightweight');
        window.__auroraRefresh = function () {
            if (window.__fxLevel === 'high') initAurora();
        };
        return;
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        useCssFallback('reduced-motion');
        return;
    }

    // Phones already have the lightweight CSS glow and particle fallback. Avoid
    // creating a WebGL context at all there: even a hidden canvas keeps fragment
    // shaders running and drains battery while the visitor scrolls the page.
    if (window.matchMedia('(max-width: 768px)').matches) {
        useCssFallback('css-mobile');
        return;
    }

    let gl;
    try {
        gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: false, powerPreference: 'high-performance' })
            || canvas.getContext('experimental-webgl');
    } catch (e) { gl = null; }
    if (!gl) { useCssFallback('css-no-webgl'); return; }

    // Headless Chrome and some remote sessions expose SwiftShader. Running the
    // dense fragment shader there uses the CPU, so keep the same visual language
    // through the composited CSS rays instead of degrading the shader for everyone.
    const rendererInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = rendererInfo ? String(gl.getParameter(rendererInfo.UNMASKED_RENDERER_WEBGL) || '') : '';
    if (/swiftshader|llvmpipe|software rasterizer|microsoft basic render/i.test(renderer)) {
        useCssFallback('css-software');
        return;
    }
    window.__auroraRenderer = renderer || 'hardware-webgl';

    const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.0,1.0);}';
    const FRAG =
        'precision highp float;' +
        'uniform float iTime;uniform vec2 iResolution;uniform vec3 uColor;\n' +
        '#define NUM_OCTAVES 3\n' +
        'float rand(vec2 n){return fract(sin(dot(n,vec2(12.9898,4.1414)))*43758.5453);}' +
        'float noise(vec2 p){vec2 ip=floor(p);vec2 u=fract(p);u=u*u*(3.0-2.0*u);' +
        'float res=mix(mix(rand(ip),rand(ip+vec2(1.0,0.0)),u.x),mix(rand(ip+vec2(0.0,1.0)),rand(ip+vec2(1.0,1.0)),u.x),u.y);return res*res;}' +
        'float fbm(vec2 x){float v=0.0;float a=0.3;vec2 shift=vec2(100);mat2 rot=mat2(cos(0.5),sin(0.5),-sin(0.5),cos(0.5));' +
        'for(int i=0;i<NUM_OCTAVES;++i){v+=a*noise(x);x=rot*x*2.0+shift;a*=0.4;}return v;}' +
        'vec4 tanh4(vec4 x){x=clamp(x,-8.0,8.0);vec4 e=exp(2.0*x);return (e-1.0)/(e+1.0);}' +
        'void main(){' +
        'vec2 shake=vec2(sin(iTime*1.2)*0.005,cos(iTime*2.1)*0.005);' +
        'vec2 p=((gl_FragCoord.xy+shake*iResolution.xy)-iResolution.xy*0.5)/iResolution.y*mat2(6.0,-4.0,4.0,6.0);' +
        'vec2 v;vec4 o=vec4(0.0);' +
        'float f=2.0+fbm(p+vec2(iTime*5.0,0.0))*0.5;' +
        'for(float i=0.0;i<35.0;i++){' +
        'v=p+cos(i*i+(iTime+p.x*0.08)*0.025+i*vec2(13.0,11.0))*3.5+vec2(sin(iTime*3.0+i)*0.003,cos(iTime*3.5-i)*0.003);' +
        'float tailNoise=fbm(v+vec2(iTime*0.5,i))*0.3*(1.0-(i/50.0));' +
        // Tint the aurora with the site accent (red by default) instead of the original blue.
        'vec3 tint=uColor*vec3(0.85+0.40*sin(i*0.22+iTime*0.4),0.60+0.45*cos(i*0.30+iTime*0.5),0.70+0.45*sin(i*0.40+iTime*0.3));' +
        'vec4 auroraColors=vec4(tint,1.0);' +
        'vec4 currentContribution=auroraColors*exp(sin(i*i+iTime*0.8))/length(max(v,vec2(v.x*f*0.015,v.y*1.5)));' +
        'float thinnessFactor=smoothstep(0.0,1.0,i/35.0)*0.6;' +
        'o+=currentContribution*(1.0+tailNoise*0.8)*thinnessFactor;}' +
        'o=tanh4(pow(o/100.0,vec4(1.6)));' +
        'gl_FragColor=o*1.5;}';

    function sh(type, src) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('aurora:', gl.getShaderInfoLog(s)); return null; }
        return s;
    }
    const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) { useCssFallback('css-shader-error'); return; }
    const prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { useCssFallback('css-shader-error'); return; }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // fullscreen triangle
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uTime = gl.getUniformLocation(prog, 'iTime');
    const uRes = gl.getUniformLocation(prog, 'iResolution');
    const uCol = gl.getUniformLocation(prog, 'uColor');

    // Keep the original high-detail spatial resolution. FX "Low" uses the CSS
    // fallback instead of silently showing a visibly softer WebGL render.
    function fxScale() {
        const fx = window.__fxLevel || 'mid';
        if (fx === 'high') return 0.85;
        return 0.62;
    }
    function accent() {
        const v = getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb').trim();
        const a = (v || '225, 29, 46').split(',').map(function (n) { return Math.max(0.04, parseFloat(n) / 255); });
        return [a[0], a[1], a[2]];
    }
    let col = accent();

    function resize() {
        const s = fxScale();
        const w = Math.max(2, Math.floor(window.innerWidth * s));
        const h = Math.max(2, Math.floor(window.innerHeight * s));
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
        gl.uniform2f(uRes, w, h);
    }

    // Continuous site-wide motion on supported hardware. Page Visibility is the
    // only automatic pause so visitors never see the background freeze mid-page.
    let t = 0, raf = null, running = false, tabVis = !document.hidden, frame = 0, last = 0;
    function loop(now) {
        if (!running) return;
        raf = requestAnimationFrame(loop);
        if (!last) last = now;
        const elapsed = now - last;
        const frameInterval = (window.__fxLevel || 'mid') === 'high' ? 22 : 28;
        if (elapsed < frameInterval) return;
        const dt = Math.min(0.05, elapsed / 1000);
        last = now;
        t += dt;
        if ((frame++ % 16) === 0) col = accent();  // follow theme/accent changes cheaply
        gl.uniform1f(uTime, t);
        gl.uniform3f(uCol, col[0], col[1], col[2]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        window.__auroraFrameCount += 1;
    }
    function start() {
        if (running || !tabVis || (window.__fxLevel && window.__fxLevel !== 'high')) return;
        running = true;
        window.__auroraRunning = true;
        window.__auroraMode = 'webgl-continuous';
        last = 0;
        resize();
        raf = requestAnimationFrame(loop);
    }
    function stop() {
        running = false;
        window.__auroraRunning = false;
        if (raf) { cancelAnimationFrame(raf); raf = null; }
    }

    document.addEventListener('visibilitychange', function () { tabVis = !document.hidden; tabVis ? start() : stop(); });
    let rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(resize, 200); }, { passive: true });

    // A lost GL context (backgrounded tab, GPU reset) otherwise leaves a dead
    // canvas drawing nothing while the rAF loop keeps running.
    canvas.addEventListener('webglcontextlost', function (e) {
        e.preventDefault();
        stop();
        useCssFallback('css-context-lost');
    }, false);

    // Hook for the theme/FX panel (accent + FX-level changes)
    window.__auroraRefresh = function () {
        col = accent();
        if (window.__fxLevel !== 'high') {
            canvas.style.display = 'none';
            hero.classList.remove('aurora-on');
            window.__auroraMode = 'css-low';
            stop();
        } else {
            canvas.style.display = '';
            hero.classList.add('aurora-on');
            window.__auroraActive = true;
            resize();
            start();
        }
    };

    window.__auroraActive = true;     // tells the particle network to stand down
    window.__auroraMode = 'webgl-continuous';
    hero.classList.add('aurora-on');  // CSS drops the conic rays while the aurora is on
    resize();
    start();
})();
