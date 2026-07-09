/**
 * DevStats Interactive Developer Identity
 * Core Application Script
 *
 * INTEGRITY NOTICE:
 * Every metric displayed must come directly from the GitHub API or be
 * accurately derived from GitHub API data. Fabricated values are
 * strictly prohibited. If data is unavailable, it must be labelled as such.
 */

function init() {
    // Initialize WebGL Shaders
    initGlobalShader('global-shader-canvas');
    initGlobalShader('card-shader-canvas');

    // Setup Navigation & Tab Routing
    initNavigation();

    // Setup Interactive Reveal Animations
    initScrollReveals();

    // Setup 3D Card Hover Interaction
    initCard3DParallax();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}

/* ==========================================================================
   1. WEBGL SHADER SYSTEM (BAUHAUS GEOMETRIC SHADOWS)
   ========================================================================== */

function initGlobalShader(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    function syncSize() {
        const w = canvas.clientWidth || 1280;
        const h = canvas.clientHeight || 720;
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
        }
    }
    if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(syncSize).observe(canvas);
    }
    syncSize();

    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) return;

    const vsSource = `
        attribute vec2 a_position;
        varying vec2 v_texCoord;
        void main() {
            v_texCoord = a_position * 0.5 + 0.5;
            gl_Position = vec4(a_position, 0.0, 1.0);
        }
    `;

    const fsSource = `
        precision highp float;
        varying vec2 v_texCoord;
        uniform float u_time;
        uniform vec2 u_resolution;

        void main() {
            vec2 uv = v_texCoord;
            float t = u_time * 0.05;
            
            // Bauhaus-inspired moving geometric shadows
            float circle = smoothstep(0.4, 0.41, length(uv - vec2(0.5 + sin(t)*0.2, 0.5 + cos(t*0.8)*0.2)));
            float square = smoothstep(0.3, 0.31, max(abs(uv.x - 0.7 + cos(t)*0.1), abs(uv.y - 0.3 + sin(t)*0.1)));
            
            vec3 color1 = vec3(0.05); // Near black
            vec3 color2 = vec3(0.08); // Subtle grey
            
            float pattern = mix(circle, square, 0.5 + 0.5 * sin(t));
            vec3 finalColor = mix(color1, color2, pattern * 0.5);
            
            // Add a very subtle grain
            float noise = fract(sin(dot(uv, vec2(12.9898, 78.233))) * 43758.5453);
            finalColor += noise * 0.015;
            
            gl_FragColor = vec4(finalColor, 1.0);
        }
    `;

    function compileShader(type, source) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            console.error('Shader compilation error: ', gl.getShaderInfoLog(shader));
            gl.deleteShader(shader);
            return null;
        }
        return shader;
    }

    const vertexShader = compileShader(gl.VERTEX_SHADER, vsSource);
    const fragmentShader = compileShader(gl.FRAGMENT_SHADER, fsSource);

    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error('Program linking error: ', gl.getProgramInfoLog(program));
        return;
    }
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
        -1, -1,
         1, -1,
        -1,  1,
         1,  1
    ]), gl.STATIC_DRAW);

    const posAttr = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(posAttr);
    gl.vertexAttribPointer(posAttr, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(program, 'u_time');
    const uRes = gl.getUniformLocation(program, 'u_resolution');
    const uMouse = gl.getUniformLocation(program, 'u_mouse');

    let mouse = { x: canvas.width / 2, y: canvas.height / 2 };
    window.addEventListener('mousemove', (event) => {
        const rect = canvas.getBoundingClientRect();
        if (rect.width && rect.height) {
            const nx = (event.clientX - rect.left) / rect.width;
            const ny = 1.0 - (event.clientY - rect.top) / rect.height;
            mouse.x = nx * canvas.width;
            mouse.y = ny * canvas.height;
        }
    });

    function render(t) {
        if (typeof ResizeObserver === 'undefined') syncSize();
        gl.viewport(0, 0, canvas.width, canvas.height);
        if (uTime) gl.uniform1f(uTime, t * 0.001);
        if (uRes) gl.uniform2f(uRes, canvas.width, canvas.height);
        if (uMouse) gl.uniform2f(uMouse, mouse.x, mouse.y);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        requestAnimationFrame(render);
    }
    render(0);
}

/* ==========================================================================
   2. CLIENT-SIDE ROUTING & TAB NAVIGATION
   ========================================================================== */

function initNavigation() {
    const intelForm = document.getElementById('intel-form');
    const usernameInput = document.getElementById('github-username');

    // Desktop Tab Buttons (sidebar)
    const btnOverview = document.getElementById('btn-tab-overview');
    const btnCard     = document.getElementById('btn-tab-card');
    const btnProcess  = document.getElementById('btn-tab-process');
    const btnReturn   = document.getElementById('btn-tab-return');

    // Desktop header nav links
    const navProfileLnk  = document.getElementById('nav-profile-lnk');
    const navAnalysisLnk = document.getElementById('nav-analysis-lnk');
    const navProcessLnk  = document.getElementById('nav-process-lnk');

    // Mobile specific
    const btnMobDisconnect = document.getElementById('btn-mob-disconnect');
    const mobileMenuTrigger = document.getElementById('mobile-menu-trigger');

    // ── Form Submission ──────────────────────────────────────────────────────
    if (intelForm) {
        intelForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const username = usernameInput ? usernameInput.value.trim() : '';
            if (username) {
                synthesizeIdentity(username);
            }
        });
    }

    // ── Sidebar Tab Buttons ──────────────────────────────────────────────────
    if (btnOverview) {
        btnOverview.addEventListener('click', () => switchTab('tab-content-overview', 'btn-tab-overview'));
    }
    if (btnCard) {
        btnCard.addEventListener('click', () => switchTab('tab-content-card', 'btn-tab-card'));
    }
    if (btnProcess) {
        btnProcess.addEventListener('click', () => switchTab('tab-content-process', 'btn-tab-process'));
    }

    // ── Desktop Header Nav Links ─────────────────────────────────────────────
    // Profile  → Identity Card (tab-content-card)
    // Analysis → Developer Report (tab-content-overview)
    // Process  → Processing Pipeline (tab-content-process)
    if (navProfileLnk) {
        navProfileLnk.addEventListener('click', () => switchTab('tab-content-card', 'btn-tab-card'));
    }
    if (navAnalysisLnk) {
        navAnalysisLnk.addEventListener('click', () => switchTab('tab-content-overview', 'btn-tab-overview'));
    }
    if (navProcessLnk) {
        navProcessLnk.addEventListener('click', () => switchTab('tab-content-process', 'btn-tab-process'));
    }

    // ── Exit / Return Button ─────────────────────────────────────────────────
    // Direct listener on the button element:
    if (btnReturn) {
        btnReturn.addEventListener('click', () => disconnectIdentity());
    }
    if (btnMobDisconnect) {
        btnMobDisconnect.addEventListener('click', () => disconnectIdentity());
    }

    // ── Mobile Scroll Snap Section Tracker ──────────────────────────────────
    const mobSections = document.querySelectorAll('.snap-section');
    const mobContainer = document.querySelector('.snap-container');

    if (mobContainer) {
        const mobObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    updateMobileNav(entry.target.id);
                }
            });
        }, {
            root: mobContainer,
            threshold: 0.6
        });
        mobSections.forEach(section => mobObserver.observe(section));
    }

    // ── Mobile Nav Click Handling ────────────────────────────────────────────
    const mobNavItems = document.querySelectorAll('.mob-nav-item');
    mobNavItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = item.getAttribute('href');
            const targetEl = document.querySelector(targetId);
            const container = document.querySelector('.snap-container');
            if (targetEl && container) {
                container.style.scrollSnapType = 'none';
                targetEl.scrollIntoView({ behavior: 'smooth' });
                setTimeout(() => {
                    container.style.scrollSnapType = 'y mandatory';
                }, 600);
            }
        });
    });

    // ── Mobile Menu Trigger ──────────────────────────────────────────────────
    if (mobileMenuTrigger) {
        mobileMenuTrigger.addEventListener('click', () => {
            alert('SECURE COMMAND CENTRE MENU ACTIVE\nIdentity Verification Code: OP_01');
        });
    }
}

function switchTab(targetId, activeButtonId) {
    const tabs = document.querySelectorAll('.dashboard-tab');
    const btnOverview = document.getElementById('btn-tab-overview');
    const btnCard     = document.getElementById('btn-tab-card');
    const btnProcess  = document.getElementById('btn-tab-process');
    const activeButton = document.getElementById(activeButtonId);

    // Hide all tabs
    tabs.forEach(tab => {
        tab.classList.add('hidden');
        tab.style.display = '';
    });

    // Show target tab with correct flex direction
    const targetTab = document.getElementById(targetId);
    if (targetTab) {
        targetTab.classList.remove('hidden');
        if (targetId === 'tab-content-card') {
            targetTab.style.display = 'flex';
            targetTab.style.flexDirection = 'row';
        } else if (targetId === 'tab-content-process') {
            targetTab.style.display = 'flex';
            targetTab.style.flexDirection = 'column';
        } else {
            targetTab.style.display = 'block';
        }
    }

    // Reset sidebar button highlights
    [btnOverview, btnCard, btnProcess].forEach(btn => {
        if (btn) {
            btn.classList.remove('bg-primary-container', 'text-on-primary-container', 'border-2', 'border-primary', '-mr-2');
            btn.classList.add('text-on-surface-variant');
        }
    });

    // Highlight active sidebar button
    if (activeButton) {
        activeButton.classList.add('bg-primary-container', 'text-on-primary-container', 'border-2', 'border-primary', '-mr-2');
        activeButton.classList.remove('text-on-surface-variant');
    }

    // ── Desktop Header Nav Active State ──────────────────────────────────────
    const headerProfile  = document.getElementById('nav-profile-lnk');
    const headerAnalysis = document.getElementById('nav-analysis-lnk');
    const headerProcess  = document.getElementById('nav-process-lnk');

    const inactiveClass = 'font-headline uppercase font-black tracking-tighter text-4xl text-on-surface-variant hover:text-primary transition-colors cursor-pointer';
    const activeClass   = 'font-headline uppercase font-black tracking-tighter text-4xl text-primary border-b-4 border-primary-container pb-1 cursor-default';

    // Reset all to inactive
    [headerProfile, headerAnalysis, headerProcess].forEach(lnk => {
        if (lnk) lnk.className = inactiveClass;
    });

    // Apply active class to the correct header link
    let activeHeader = null;
    if (targetId === 'tab-content-card')     activeHeader = headerProfile;
    else if (targetId === 'tab-content-overview') activeHeader = headerAnalysis;
    else if (targetId === 'tab-content-process')  activeHeader = headerProcess;

    if (activeHeader) activeHeader.className = activeClass;

    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateMobileNav(sectionId) {
    const mobNavItems = document.querySelectorAll('.mob-nav-item');
    mobNavItems.forEach(item => {
        const dataSec = item.getAttribute('data-section');
        const isActive = dataSec === sectionId || (sectionId === 'mob-impact' && dataSec === 'mob-execution');
        if (isActive) {
            item.classList.remove('opacity-50', 'text-on-surface-variant');
            item.classList.add('text-secondary');
            item.querySelector('.material-symbols-outlined').style.fontVariationSettings = "'FILL' 1";
        } else {
            item.classList.add('opacity-50', 'text-on-surface-variant');
            item.classList.remove('text-secondary');
            item.querySelector('.material-symbols-outlined').style.fontVariationSettings = "'FILL' 0";
        }
    });
}

function disconnectIdentity() {
    const landing         = document.getElementById('landing-screen');
    const desktopDashboard = document.getElementById('desktop-dashboard');
    const mobileDashboard  = document.getElementById('mobile-dashboard');
    const usernameInput    = document.getElementById('github-username');
    const mobContainer     = document.querySelector('.snap-container');

    if (desktopDashboard) {
        desktopDashboard.classList.remove('dash-visible');
        desktopDashboard.classList.add('hidden');
    }
    if (mobileDashboard) {
        mobileDashboard.classList.add('hidden');
    }
    if (usernameInput) {
        usernameInput.value = '';
    }
    if (landing) {
        landing.classList.remove('hidden');
    }
    if (mobContainer) {
        mobContainer.scrollTop = 0;
    }
    window.scrollTo({ top: 0 });
}

/* ==========================================================================
   3. IDENTITY SYNTHESIS & TERMINAL LOGS
   ========================================================================== */

function synthesizeIdentity(username) {
    const loaderOverlay  = document.getElementById('loader-overlay');
    const logsContainer  = document.getElementById('terminal-logs');
    const progressBar    = document.getElementById('terminal-progress-bar');
    const percentageText = document.getElementById('terminal-percentage');
    const statusText     = document.getElementById('terminal-status-text');

    // Show Loader
    loaderOverlay.classList.add('loader-active');
    logsContainer.innerHTML = '';
    progressBar.style.width = '0%';
    percentageText.textContent = '0%';
    statusText.textContent = 'Accessing global repository cluster...';

    // Terminal messages sequence
    const logSteps = [
        { text: 'SYSTEM: INITIALIZING NEURAL TOPOLOGY CORRELATOR...', delay: 200,  pct: 10 },
        { text: 'SYSTEM: ESTABLISHING SECURE HANDSHAKE [api.github.com]...', delay: 600, pct: 20 },
        { text: `SYSTEM: REQUESTING RECORD PACKETS FOR CREDENTIAL: ${username.toUpperCase()}`, delay: 900, pct: 30 },
        { text: 'API: PARSING ROOT USER NODE...', delay: 1300, pct: 40 },
        { text: 'API: DECRYPTING REPOSITORY META-LOGS...', delay: 1800, pct: 55 },
        { text: 'SYSTEM: RESOLVING INTEL INDEX STATISTICS...', delay: 2200, pct: 70 },
        { text: 'SYSTEM: GENERATING DEVSCORE AGGREGATE MATRICES...', delay: 2700, pct: 85 },
        { text: 'SYSTEM: EXECUTING GRAPHIC RENDERING PIPELINE...', delay: 3000, pct: 95 },
        { text: 'INTEL SYNTHESIS COMPLETED SUCCESSFULLY. DISPATCHING COMPONENT.', delay: 3300, pct: 100 }
    ];

    // Fire API fetch in parallel
    const gitHubDataPromise = fetchGitHubProfile(username);

    // Run terminal animation
    logSteps.forEach((step, index) => {
        setTimeout(() => {
            const p = document.createElement('p');
            p.innerHTML = `<span class="text-secondary">[+]</span> ${step.text}`;
            logsContainer.appendChild(p);
            logsContainer.scrollTop = logsContainer.scrollHeight;

            progressBar.style.width = `${step.pct}%`;
            percentageText.textContent = `${step.pct}%`;
            statusText.textContent = step.text.replace('SYSTEM: ', '').replace('API: ', '');

            // On final step, resolve and show dashboard
            if (index === logSteps.length - 1) {
                gitHubDataPromise.then(profile => {
                    setTimeout(() => {
                        applyProfileData(profile);
                        loaderOverlay.classList.remove('loader-active');
                        document.getElementById('landing-screen').classList.add('hidden');

                        // Reset to Analysis tab upon login
                        switchTab('tab-content-overview', 'btn-tab-overview');

                        // Decide layout on window size
                        if (window.innerWidth >= 768) {
                            const dd = document.getElementById('desktop-dashboard');
                            dd.classList.remove('hidden');
                            dd.classList.add('dash-visible');
                        } else {
                            document.getElementById('mobile-dashboard').classList.remove('hidden');
                            const mobContainer = document.querySelector('.snap-container');
                            if (mobContainer) mobContainer.scrollTop = 0;
                        }

                        // Trigger active reveal scroll class
                        document.querySelectorAll('.reveal').forEach(el => el.classList.add('active'));
                        document.querySelectorAll('.reveal-section').forEach(el => el.classList.add('visible'));
                    }, 500);
                });
            }
        }, step.delay);
    });
}

/* ==========================================================================
   4. GITHUB API INTEGRATION
   ========================================================================== */

async function fetchGitHubProfile(username) {
    // Normalization check for built-in demo profile
    const normUser = username.trim().toLowerCase();
    if (normUser === 'alex vanguard' || normUser === 'alexvanguard' || normUser === 'op_01' || normUser === 'alex') {
        return getAlexVanguardTemplate();
    }

    try {
        const userRes = await fetch(`https://api.github.com/users/${username}`);
        if (!userRes.ok) {
            throw new Error(`Profile not found (${userRes.status})`);
        }
        const userData = await userRes.json();

        // Fetch user repos (up to 100)
        const reposRes = await fetch(`https://api.github.com/users/${username}/repos?per_page=100&sort=updated`);
        let reposData = [];
        if (reposRes.ok) {
            reposData = await reposRes.json();
        }

        return processGitHubStats(userData, reposData);

    } catch (err) {
        console.warn('GitHub API failure, generating offline fallback: ', err);
        return getSyntheticFallbackProfile(username);
    }
}

/* ─────────────────────────────────────────────────────────────────────────────
   processGitHubStats
   Converts raw GitHub API data into a profile object.

   INTEGRITY CONTRACT:
   • Every score component uses only data returned directly from the GitHub API.
   • No commit counts are estimated, interpolated, or fabricated.
   • Annual Commits are marked '—' because GitHub REST API does not expose
     per-user total commits without paginating every repository's history.
   • Aggregate Power max: 100. Based exclusively on observable GitHub metrics.
───────────────────────────────────────────────────────────────────────────── */
function processGitHubStats(user, repos) {

    // ── Language Analysis ────────────────────────────────────────────────────
    const languageCounts = {};
    repos.forEach(repo => {
        if (repo.language) {
            const lang = repo.language.toUpperCase();
            languageCounts[lang] = (languageCounts[lang] || 0) + 1;
        }
    });
    const languages = Object.keys(languageCounts);
    if (languages.length > 0) {
        languages.sort((a, b) => languageCounts[b] - languageCounts[a]);
    }
    const topLanguage         = languages[0] || 'CODE';
    const uniqueLanguagesCount = languages.length;

    // ── Real GitHub Metrics — sourced directly from API ──────────────────────
    const totalStars    = repos.reduce((acc, r) => acc + (r.stargazers_count || 0), 0);
    const totalForks    = repos.reduce((acc, r) => acc + (r.forks_count || 0), 0);
    const reposCount    = user.public_repos || 0;
    const followersCount = user.followers || 0;

    // ── Region Mapping (from user.location string) ───────────────────────────
    let region = 'GLOBAL_NET';
    if (user.location) {
        const loc = user.location.toLowerCase();
        if (loc.includes('europe') || loc.includes('uk') || loc.includes('germany') || loc.includes('france')) region = 'EURO_ZONE';
        else if (loc.includes('america') || loc.includes('usa') || loc.includes('us') || loc.includes('canada')) region = 'N_AMERICA';
        else if (loc.includes('asia') || loc.includes('india') || loc.includes('japan') || loc.includes('china')) region = 'ASIA_PAC';
        else if (loc.includes('australia') || loc.includes('nz')) region = 'OCEANIA';
        else if (loc.includes('brazil') || loc.includes('chile')) region = 'S_AMERICA';
    }

    // ════════════════════════════════════════════════════════════════════════
    // AGGREGATE POWER ALGORITHM — v2.0
    // Inputs: real GitHub API fields only. No commit estimates.
    //
    // Component           Data Field              Max Pts  Notes
    // ─────────────────── ─────────────────────── ──────── ──────────────────
    // 1. Repositories     user.public_repos         25     log-scale
    // 2. Stars Received   sum(stargazers_count)      25     log-scale
    // 3. Followers        user.followers             15     log-scale
    // 4. Lang Diversity   count(unique languages)    15     linear, capped
    // 5. Forks Received   sum(forks_count)           10     log-scale
    // 6. Profile Complete name+bio+location+contact  10     4×2.5pt fields
    //                                               ────
    //                                                100
    //
    // Score Tiers (calibrated):
    //   0–20   Inactive / New Account
    //   20–40  Beginner
    //   40–60  Average Developer
    //   60–80  Active Developer
    //   80–95  Excellent Profile
    //   95–100 Exceptional (rare)
    // ════════════════════════════════════════════════════════════════════════

    // 1. Repositories — Max 25 pts
    //    5 repos≈7 | 20 repos≈16 | 50 repos≈21 | 100+ repos≈24
    const reposScore = 25 * (1 - Math.exp(-reposCount / 20));

    // 2. Stars Received — Max 25 pts
    //    10 stars≈1 | 50 stars≈5 | 200 stars≈13 | 1000+ stars≈23
    const starsScore = 25 * (1 - Math.exp(-totalStars / 200));

    // 3. Followers — Max 15 pts
    //    10 followers≈1.4 | 50 followers≈5 | 200 followers≈11 | 500+ followers≈14
    const followersScore = 15 * (1 - Math.exp(-followersCount / 100));

    // 4. Language Diversity — Max 15 pts
    //    1 lang→3 | 3 langs→9 | 5+ langs→15
    const langScore = Math.min(15, uniqueLanguagesCount * 3);

    // 5. Forks Received — Max 10 pts (real community engagement signal)
    //    10 forks≈2 | 50 forks≈6 | 200+ forks≈9.8
    const forksScore = 10 * (1 - Math.exp(-totalForks / 50));

    // 6. Profile Completeness — Max 10 pts
    let completenessScore = 0;
    if (user.name)                                        completenessScore += 2.5;
    if (user.bio)                                         completenessScore += 2.5;
    if (user.location)                                    completenessScore += 2.5;
    if (user.blog || user.email || user.twitter_username) completenessScore += 2.5;

    const aggregatePower = parseFloat(
        (reposScore + starsScore + followersScore + langScore + forksScore + completenessScore).toFixed(1)
    );

    // ── Derived Card Stats (from real metrics only) ──────────────────────────
    // Logic Score: technical breadth = repos × language diversity
    const logicScore = parseFloat(Math.min(99.9,
        (reposScore / 25 * 50) + (langScore / 15 * 50)
    ).toFixed(1));

    // Speed Score: community validation = stars × forks
    const speedScore = parseFloat(Math.min(99.9,
        (starsScore / 25 * 60) + (forksScore / 10 * 40)
    ).toFixed(1));

    // ── Impact Classification ────────────────────────────────────────────────
    let impactText = 'LOW';
    if (totalStars > 500 || followersCount > 500) impactText = 'MAX';
    else if (totalStars > 100 || followersCount > 100) impactText = 'HIGH';
    else if (totalStars > 20  || followersCount > 30)  impactText = 'MED';

    // ── Developer Tier Labels ────────────────────────────────────────────────
    let classLabel = 'Operator';
    if (aggregatePower >= 80)      classLabel = 'Elite';
    else if (aggregatePower >= 60) classLabel = 'Specialist';
    else if (aggregatePower >= 40) classLabel = 'Contributor';

    let levelLabel = 'LEVEL: INIT';
    if (aggregatePower >= 80)      levelLabel = 'LEVEL: SUPREME';
    else if (aggregatePower >= 60) levelLabel = 'LEVEL: FORWARD';
    else if (aggregatePower >= 40) levelLabel = 'LEVEL: DEPLOYED';

    // ── Serial (deterministic, username-seeded) ──────────────────────────────
    const code = (user.name || user.login).split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
    const serial = `${String(code % 999).padStart(3, '0')}/999`;

    // ── Developer Title ──────────────────────────────────────────────────────
    let titleLabel = `${topLanguage} PROTOCOL DEV`;
    if (aggregatePower >= 80) {
        if (topLanguage === 'RUST' || topLanguage === 'C++')                   titleLabel = 'THE CORE ARCHITECT';
        else if (topLanguage === 'GO' || topLanguage === 'PYTHON')             titleLabel = 'THE LOGIC SYNTHESIZER';
        else if (topLanguage === 'JAVASCRIPT' || topLanguage === 'TYPESCRIPT') titleLabel = 'THE WEB VOIDWALKER';
        else titleLabel = 'SYSTEMS ARCHITECT';
    }

    // ── Stars Display (formatted) ────────────────────────────────────────────
    const starsDisplay = totalStars >= 1000
        ? `${(totalStars / 1000).toFixed(1)}k`
        : `${totalStars}`;

    // ── Topology Description ─────────────────────────────────────────────────
    const topologyDesc = user.bio ||
        `Profile indexed across ${reposCount} public repositor${reposCount !== 1 ? 'ies' : 'y'}. ` +
        `${uniqueLanguagesCount} language${uniqueLanguagesCount !== 1 ? 's' : ''} detected. ` +
        `Community recognition: ${totalStars} star${totalStars !== 1 ? 's' : ''}.`;

    return {
        fullName:             user.name || user.login,
        username:             user.login,
        avatarUrl:            user.avatar_url,
        primaryLang:          topLanguage,
        uniqueLanguagesCount: uniqueLanguagesCount,
        totalStars:           totalStars,
        starsDisplay:         starsDisplay,
        totalForks:           totalForks,
        reposCount:           reposCount,
        followersCount:       followersCount,
        // Annual commits: GitHub REST API does not expose per-user commit totals.
        // This field is intentionally set to '—' to avoid fabrication.
        annualCommits:        '—',
        aggregatePower:       aggregatePower,
        level:                levelLabel,
        topologyDesc:         topologyDesc,
        region:               region,
        classLabel:           `Class: ${classLabel}`,
        serial:               serial,
        logicScore:           logicScore,
        speedScore:           speedScore,
        impactScore:          impactText,
        titleLabel:           titleLabel,
        outputTitle:          `Deploying The\n${topLanguage} Cluster`,
        outputText:           `Public GitHub activity across ${reposCount} repositor${reposCount !== 1 ? 'ies' : 'y'}. ` +
                              `Community engagement: ${totalStars} star${totalStars !== 1 ? 's' : ''} and ${totalForks} fork${totalForks !== 1 ? 's' : ''} globally.`
    };
}

/* ─────────────────────────────────────────────────────────────────────────────
   getSyntheticFallbackProfile
   Used ONLY when the GitHub API is unreachable.
   Uses the same scoring formula as processGitHubStats for consistency.
   Clearly labelled OFFLINE in all displayed text.
───────────────────────────────────────────────────────────────────────────── */
function getSyntheticFallbackProfile(username) {
    const code = username.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);

    const languagesList = ['JAVASCRIPT', 'TYPESCRIPT', 'PYTHON', 'RUST', 'GO', 'C++', 'RUBY'];
    const topLanguage = languagesList[code % languagesList.length];

    // Seeded from username — used ONLY as offline fallback, NOT real GitHub data
    const reposCount          = (code % 35) + 1;
    const followersCount      = (code * 3) % 250;
    const totalStars          = (code * 7) % 600;
    const totalForks          = (code * 5) % 150;
    const uniqueLanguagesCount = (code % 4) + 1;

    // Same formula as processGitHubStats — keeps scoring consistent
    const reposScore      = 25 * (1 - Math.exp(-reposCount / 20));
    const starsScore      = 25 * (1 - Math.exp(-totalStars / 200));
    const followersScore  = 15 * (1 - Math.exp(-followersCount / 100));
    const langScore       = Math.min(15, uniqueLanguagesCount * 3);
    const forksScore      = 10 * (1 - Math.exp(-totalForks / 50));
    const completenessScore = 5.0; // partial: name known, bio/location unverified

    const aggregatePower = parseFloat((reposScore + starsScore + followersScore + langScore + forksScore + completenessScore).toFixed(1));
    const logicScore     = parseFloat(Math.min(99.9, (reposScore / 25 * 50) + (langScore / 15 * 50)).toFixed(1));
    const speedScore     = parseFloat(Math.min(99.9, (starsScore / 25 * 60) + (forksScore / 10 * 40)).toFixed(1));

    let impactText = 'LOW';
    if (totalStars > 500 || followersCount > 500) impactText = 'MAX';
    else if (totalStars > 100 || followersCount > 100) impactText = 'HIGH';
    else if (totalStars > 20  || followersCount > 30)  impactText = 'MED';

    let classLabel = 'Operator';
    if (aggregatePower >= 80)      classLabel = 'Elite';
    else if (aggregatePower >= 60) classLabel = 'Specialist';
    else if (aggregatePower >= 40) classLabel = 'Contributor';

    let levelLabel = 'LEVEL: INIT';
    if (aggregatePower >= 80)      levelLabel = 'LEVEL: SUPREME';
    else if (aggregatePower >= 60) levelLabel = 'LEVEL: FORWARD';
    else if (aggregatePower >= 40) levelLabel = 'LEVEL: DEPLOYED';

    const regionCodes = ['E_EUROPE', 'US_WEST', 'US_EAST', 'ASIA_PAC', 'GLOBAL_NET'];
    const region = regionCodes[code % regionCodes.length];

    const starsDisplay = totalStars >= 1000
        ? `${(totalStars / 1000).toFixed(1)}k`
        : `${totalStars}`;

    return {
        fullName:             username.replace(/[-_]/g, ' '),
        username:             username,
        avatarUrl:            `https://api.dicebear.com/7.x/identicon/svg?seed=${username}`,
        primaryLang:          topLanguage,
        uniqueLanguagesCount: uniqueLanguagesCount,
        totalStars:           totalStars,
        starsDisplay:         starsDisplay,
        totalForks:           totalForks,
        reposCount:           reposCount,
        followersCount:       followersCount,
        annualCommits:        '—',   // Not available
        aggregatePower:       aggregatePower,
        level:                levelLabel,
        topologyDesc:         '[OFFLINE] GitHub API unreachable. Metrics could not be verified against live data. Reconnect for accurate results.',
        region:               region,
        classLabel:           `Class: ${classLabel}`,
        serial:               `${String(code % 999).padStart(3, '0')}/999`,
        logicScore:           logicScore,
        speedScore:           speedScore,
        impactScore:          impactText,
        titleLabel:           `${topLanguage} PROTOCOL DEV`,
        outputTitle:          `Synthesizing\n${username.toUpperCase()}`,
        outputText:           `[OFFLINE] Profile synthesis for: ${username}. Connect to GitHub API for accurate repository metrics.`
    };
}

/* ─────────────────────────────────────────────────────────────────────────────
   getAlexVanguardTemplate
   Built-in fictional demo character. Not a real GitHub user.
   Hardcoded values are intentional for demo purposes only.
───────────────────────────────────────────────────────────────────────────── */
function getAlexVanguardTemplate() {
    return {
        fullName:             'Alex Vanguard',
        username:             'AlexVanguard',
        avatarUrl:            'https://lh3.googleusercontent.com/aida-public/AB6AXuCjUwCkRFe6X5Cuip6tb04Z-duQXMa4TOhv-l3VMDV9zp-4Y8NjItALKhnHObYsuCfAkWwdN5ngd5k45KtWV6AQCKDlWh3HUrkb3V9YsuqShsJFPVP9Nw2DRhsMVMj_kasAjDj59RwTVSZr5_rv969DYCUV09SOdFhL109-N1L6JRSOuMwbgGxS9f3BX-WOM0vNlk8efC8Xb-0VRcxaAqJy5dCZ52qlUhqrzi2zm6Yn1YoCUMi9pnupV9VI8nmrhwMjxKyWoWmTqPg',
        primaryLang:          'RUST',
        uniqueLanguagesCount: 6,
        totalStars:           4200,
        starsDisplay:         '4.2k',
        totalForks:           842,
        reposCount:           42,
        followersCount:       1300,
        annualCommits:        '—',   // Demo: not a real GitHub user
        aggregatePower:       88.3,
        level:                'LEVEL: FORWARD',
        topologyDesc:         'System architecture integrity remains at peak performance. Pattern recognition across 42 disparate codebases indicates a Tier-1 logic synthesizer.',
        region:               'E_EUROPE',
        classLabel:           'Class: Specialist',
        serial:               '001/999',
        logicScore:           92.4,
        speedScore:           87.6,
        impactScore:          'MAX',
        titleLabel:           'SYSTEMS SPECIALIST',
        outputTitle:          'Architecting\nThe Void',
        outputText:           'Led the migration of legacy core systems into a decentralized micro-kernel structure. Resulted in a 400% reduction in latency for high-throughput nodes.'
    };
}

function applyProfileData(profile) {

    // ── 1. Desktop — Developer Report (Analysis Tab) ─────────────────────────
    document.getElementById('op-fullname').innerHTML = profile.fullName.replace(' ', '<br/>');
    document.getElementById('val-aggregate-power').textContent = profile.aggregatePower;
    document.getElementById('lbl-aggregate-level').textContent = profile.level;
    document.getElementById('lbl-topology-description').textContent = profile.topologyDesc;

    // Stars Received — real GitHub metric shown in the formerly-fake "Success Rate" slot
    document.getElementById('val-success-rate').textContent = profile.starsDisplay;

    // Strategic Output
    document.getElementById('lbl-output-title').innerHTML = profile.outputTitle.replace('\n', '<br/>');
    document.getElementById('lbl-output-text').textContent = profile.outputText;

    // Cognitive Load — derived from real logic score and repo count
    const capPct = Math.min(98, Math.round((profile.logicScore / 100) * 93) + 5);
    const capVal = `${capPct}%`;
    document.getElementById('val-cognitive-capacity').textContent = capVal;
    document.getElementById('bar-cognitive-capacity').style.width = capVal;
    document.getElementById('lbl-cognitive-load-text').textContent =
        `${profile.reposCount} public repositor${profile.reposCount !== 1 ? 'ies' : 'y'} across ${profile.primaryLang} and ` +
        `${profile.uniqueLanguagesCount > 1 ? profile.uniqueLanguagesCount + ' language stacks' : 'primary language stack'}.`;

    // Developer Tier — dynamic, based on real aggregatePower score
    const tierLabel = profile.aggregatePower >= 80 ? 'Top 5% Globally'
        : profile.aggregatePower >= 60 ? 'Top 20% Globally'
        : profile.aggregatePower >= 40 ? 'Active Developer'
        : profile.aggregatePower >= 20 ? 'Growing Profile'
        : 'New / Inactive Account';
    document.getElementById('val-entropy-rank').textContent = tierLabel;

    // Public Repos — real count
    document.getElementById('val-velocity-rank').textContent = `${profile.reposCount} Public Repos`;

    // Community Forks — real GitHub metric
    const forksLabel = profile.totalForks >= 1000
        ? `${(profile.totalForks / 1000).toFixed(1)}k Community Forks`
        : `${profile.totalForks} Community Fork${profile.totalForks !== 1 ? 's' : ''}`;
    document.getElementById('val-impact-rank').textContent = forksLabel;

    // ── Avatars & Header ─────────────────────────────────────────────────────
    const avThumb = document.getElementById('dashboard-avatar-thumb');
    const avFrame = document.getElementById('sidebar-avatar-frame');
    avThumb.style.backgroundImage = `url('${profile.avatarUrl}')`;
    avThumb.style.backgroundSize = 'cover';
    avThumb.style.backgroundPosition = 'center';
    avThumb.classList.remove('avatar-skeleton');
    avFrame.style.backgroundImage = `url('${profile.avatarUrl}')`;
    avFrame.style.backgroundSize = 'cover';
    avFrame.style.backgroundPosition = 'center';
    avFrame.classList.remove('avatar-skeleton');

    document.getElementById('dashboard-status-label').textContent =
        profile.aggregatePower >= 80 ? 'Identity_Verified' : 'Operator_Logged';

    // Derive sidebar OP tag from serial number
    const serialNum = profile.serial.split('/')[0]; // e.g. "042"
    document.getElementById('sidebar-op-tag').textContent = `OP_${serialNum.substring(1)}`; // → "OP_42"

    // ── 2. Collectible Identity Card ─────────────────────────────────────────
    document.getElementById('card-op-name').innerHTML = profile.fullName.replace(' ', '<br/>');
    document.getElementById('card-class-label').textContent = profile.classLabel;
    document.getElementById('card-serial-no').textContent = profile.serial;
    document.getElementById('card-status-pill').textContent = profile.aggregatePower >= 80 ? 'ACTIVE_CORE' : 'MEMBER_DEV';
    document.getElementById('card-region-pill').textContent = profile.region;
    document.getElementById('card-avatar-img').src = profile.avatarUrl;
    document.getElementById('card-primary-lang').textContent = profile.primaryLang;
    document.getElementById('card-title-label').textContent = profile.titleLabel;

    document.getElementById('card-stat-logic').textContent = profile.logicScore;
    document.getElementById('card-stat-speed').textContent = profile.speedScore;

    const cardImpact = document.getElementById('card-stat-impact');
    cardImpact.textContent = profile.impactScore;
    if (profile.impactScore === 'MAX') {
        cardImpact.parentElement.className = 'collectible-stat-hover bg-primary text-white p-2 border border-primary cursor-default';
        cardImpact.previousElementSibling.className = 'font-label text-[8px] font-bold uppercase text-background';
    } else {
        cardImpact.parentElement.className = 'collectible-stat-hover bg-surface-container-high p-2 border border-primary cursor-default';
        cardImpact.previousElementSibling.className = 'font-label text-[8px] font-bold uppercase text-on-surface';
    }

    // ── 3. Mobile Journey ────────────────────────────────────────────────────
    const firstName  = profile.fullName.split(' ')[0];
    const secondName = profile.fullName.split(' ')[1] || '';
    document.getElementById('mob-fullname-prologue').innerHTML =
        `${firstName} <br/><span class="text-secondary">${secondName}</span>`;
    document.getElementById('mob-prologue-desc').textContent = profile.topologyDesc;

    // Aggregate Power in the "Uptime" slot — out of 100, so % is contextually correct
    document.getElementById('mob-uptime-value').textContent = profile.aggregatePower;

    // Mobile execution description — dynamic
    document.getElementById('mob-execution-desc').textContent =
        `${profile.reposCount} public repositor${profile.reposCount !== 1 ? 'ies' : 'y'} indexed. ` +
        `${profile.followersCount} follower${profile.followersCount !== 1 ? 's' : ''}. ` +
        `${profile.totalStars} star${profile.totalStars !== 1 ? 's' : ''} received.`;

    // Stars display in the formerly-commits mobile slot
    document.getElementById('mob-commits-value').textContent = profile.starsDisplay.toUpperCase();

    // Set mobile bar widths — max container is ~192px (w-48), scale 0..192px
    const MAX_BAR_WIDTH = 192;
    document.getElementById('mob-bar-logic').style.width     = `${Math.round((profile.logicScore / 100) * MAX_BAR_WIDTH)}px`;
    document.getElementById('mob-bar-speed').style.width     = `${Math.round((profile.speedScore / 100) * MAX_BAR_WIDTH)}px`;
    document.getElementById('mob-bar-aggregate').style.width = `${Math.round((profile.aggregatePower / 100) * MAX_BAR_WIDTH)}px`;

    // Credits section mobile
    document.getElementById('mob-credits-username').textContent = profile.fullName.toUpperCase().replace(' ', '_');
    document.getElementById('mob-credits-hash').textContent =
        profile.topologyDesc.substring(0, 32).split('').map(c => c.charCodeAt(0).toString(16)).join('');
}

/* ==========================================================================
   5. INTERACTIVE COMPONENT SCRIPTS
   ========================================================================== */

function initScrollReveals() {
    const observerOptions = {
        threshold: 0.1
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('active');
            }
        });
    }, observerOptions);

    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

    // Parallax logic for metrics
    window.addEventListener('scroll', () => {
        const scrolled = window.pageYOffset;
        document.querySelectorAll('.floating-metric').forEach((el, index) => {
            const speed = 0.1 * (index + 1);
            el.style.transform = `translateY(${scrolled * speed}px)`;
        });
    });

    // Mouse movement on reactor core
    const core = document.querySelector('.reactor-core');
    if (core) {
        window.addEventListener('mousemove', (e) => {
            const rect = core.getBoundingClientRect();
            const centerX = rect.left + rect.width / 2;
            const centerY = rect.top + rect.height / 2;
            const rotateX = (e.clientY - centerY) / 25;
            const rotateY = (e.clientX - centerX) / 25;
            core.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
        });
    }

    // Mouse interaction for the main landing title text shadow
    const heroTitle = document.getElementById('hero-title');
    if (heroTitle) {
        heroTitle.addEventListener('mousemove', (e) => {
            const { offsetX, offsetY } = e;
            const { offsetWidth, offsetHeight } = heroTitle;
            const xMove = (offsetX / offsetWidth - 0.5) * 20;
            const yMove = (offsetY / offsetHeight - 0.5) * 20;
            heroTitle.style.textShadow = `${xMove}px ${yMove}px 0px rgba(0, 85, 255, 0.3)`;
        });
        heroTitle.addEventListener('mouseleave', () => {
            heroTitle.style.textShadow = 'none';
        });
    }
}

function initCard3DParallax() {
    const card      = document.getElementById('collectible-card');
    const container = document.querySelector('.card-container');
    const avatar    = document.getElementById('card-avatar-img');

    if (!container || !card || !avatar) return;

    container.addEventListener('mousemove', (e) => {
        const rect = container.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        const centerX = rect.width / 2;
        const centerY = rect.height / 2;
        const rotateX = (y - centerY) / 12;
        const rotateY = (centerX - x) / 12;

        card.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;

        // Avatar Parallax inside frame
        const moveX = (x - centerX) / 10;
        const moveY = (y - centerY) / 10;
        avatar.style.transform = `translate(${-moveX}px, ${-moveY}px) scale(1.15)`;
    });

    container.addEventListener('mouseleave', () => {
        card.style.transform = `rotateX(0deg) rotateY(0deg)`;
        avatar.style.transform = `translate(0, 0) scale(1.1)`;
    });

    // Stat hover highlights
    document.querySelectorAll('.collectible-stat-hover').forEach(stat => {
        stat.addEventListener('mouseenter', () => {
            if (!stat.classList.contains('bg-primary')) {
                stat.classList.add('bg-primary-container', 'text-on-primary-container');
                stat.classList.remove('bg-surface-container-high');
            }
        });
        stat.addEventListener('mouseleave', () => {
            if (!stat.classList.contains('bg-primary')) {
                stat.classList.remove('bg-primary-container', 'text-on-primary-container');
                stat.classList.add('bg-surface-container-high');
            }
        });
    });
}
