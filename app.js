/**
 * DevStats Interactive Developer Identity
 * Core Application Script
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

    // Desktop Tab Buttons
    const btnOverview = document.getElementById('btn-tab-overview');
    const btnCard = document.getElementById('btn-tab-card');
    const btnProcess = document.getElementById('btn-tab-process');
    const btnReturn = document.getElementById('btn-tab-return');

    // Desktop header click handlers
    const navProfileLnk = document.getElementById('nav-profile-lnk');
    const navAnalysisLnk = document.getElementById('nav-analysis-lnk');
    const navProcessLnk = document.getElementById('nav-process-lnk');

    // Mobile specific
    const btnMobDisconnect = document.getElementById('btn-mob-disconnect');
    const mobileMenuTrigger = document.getElementById('mobile-menu-trigger');

    // Submitting Form
    if (intelForm) {
        intelForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const username = usernameInput ? usernameInput.value.trim() : '';
            if (username) {
                synthesizeIdentity(username);
            }
        });
    }

    // Overview Tab
    if (btnOverview) {
        btnOverview.addEventListener('click', () => {
            switchTab('tab-content-overview', 'btn-tab-overview');
        });
    }

    // Card Tab
    if (btnCard) {
        btnCard.addEventListener('click', () => {
            switchTab('tab-content-card', 'btn-tab-card');
        });
    }

    // Process Tab
    if (btnProcess) {
        btnProcess.addEventListener('click', () => {
            switchTab('tab-content-process', 'btn-tab-process');
        });
    }

    if (navProcessLnk) {
        navProcessLnk.addEventListener('click', () => {
            switchTab('tab-content-process', 'btn-tab-process');
        });
    }

    if (navProfileLnk) {
        navProfileLnk.addEventListener('click', () => {
            switchTab('tab-content-card', 'btn-tab-card');
        });
    }

    if (navAnalysisLnk) {
        navAnalysisLnk.addEventListener('click', () => {
            switchTab('tab-content-overview', 'btn-tab-overview');
        });
    }

    // Return to Landing Screen
    if (btnReturn) {
        btnReturn.addEventListener('click', () => {
            disconnectIdentity();
        });
    }

    if (btnMobDisconnect) {
        btnMobDisconnect.addEventListener('click', () => {
            disconnectIdentity();
        });
    }

    // Mobile scroll snap section tracker
    const mobSections = document.querySelectorAll('.snap-section');
    const mobContainer = document.querySelector('.snap-container');

    if (mobContainer) {
        const mobObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const id = entry.target.id;
                    updateMobileNav(id);
                }
            });
        }, {
            root: mobContainer,
            threshold: 0.6
        });
        mobSections.forEach(section => mobObserver.observe(section));
    }

    // Mobile nav click handling
    const mobNavItems = document.querySelectorAll('.mob-nav-item');
    mobNavItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = item.getAttribute('href');
            const targetEl = document.querySelector(targetId);
            const mobContainer = document.querySelector('.snap-container');
            if (targetEl && mobContainer) {
                // Temporarily disable scroll snapping to bypass browser scroll hijacking
                mobContainer.style.scrollSnapType = 'none';
                targetEl.scrollIntoView({ behavior: 'smooth' });
                setTimeout(() => {
                    mobContainer.style.scrollSnapType = 'y mandatory';
                }, 600);
            }
        });
    });

    // Mobile menu trigger simulation
    if (mobileMenuTrigger) {
        mobileMenuTrigger.addEventListener('click', () => {
            alert("SECURE COMMAND CENTRE MENU ACTIVE\nIdentity Verification Code: OP_01");
        });
    }
}

function switchTab(targetId, activeButtonId) {
    const tabs = document.querySelectorAll('.dashboard-tab');
    const btnOverview = document.getElementById('btn-tab-overview');
    const btnCard = document.getElementById('btn-tab-card');
    const btnProcess = document.getElementById('btn-tab-process');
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

    // Add highlight to active button
    if (activeButton) {
        activeButton.classList.add('bg-primary-container', 'text-on-primary-container', 'border-2', 'border-primary', '-mr-2');
        activeButton.classList.remove('text-on-surface-variant');
    }

    // Reset desktop header highlights
    const headerProfile = document.getElementById('nav-profile-lnk');
    const headerAnalysis = document.getElementById('nav-analysis-lnk');
    const headerProcess = document.getElementById('nav-process-lnk');
    [headerProfile, headerAnalysis, headerProcess].forEach(lnk => {
        if (lnk) {
            lnk.className = "font-headline uppercase font-black tracking-tighter text-4xl text-on-surface-variant hover:text-primary transition-colors cursor-pointer";
        }
    });

    // Highlight active desktop header
    let activeHeader = null;
    if (targetId === 'tab-content-card') activeHeader = headerProfile;
    else if (targetId === 'tab-content-overview') activeHeader = headerAnalysis;
    else if (targetId === 'tab-content-process') activeHeader = headerProcess;

    if (activeHeader) {
        activeHeader.className = "font-headline uppercase font-black tracking-tighter text-4xl text-primary border-b-4 border-primary-container pb-1 cursor-default";
    }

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
    const landing = document.getElementById('landing-screen');
    const desktopDashboard = document.getElementById('desktop-dashboard');
    const mobileDashboard = document.getElementById('mobile-dashboard');
    const usernameInput = document.getElementById('github-username');
    const mobContainer = document.querySelector('.snap-container');

    // Reset layout displays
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
    const loaderOverlay = document.getElementById('loader-overlay');
    const logsContainer = document.getElementById('terminal-logs');
    const progressBar = document.getElementById('terminal-progress-bar');
    const percentageText = document.getElementById('terminal-percentage');
    const statusText = document.getElementById('terminal-status-text');

    // Show Loader
    loaderOverlay.classList.add('loader-active');
    logsContainer.innerHTML = '';
    progressBar.style.width = '0%';
    percentageText.textContent = '0%';
    statusText.textContent = 'Accessing global repository cluster...';

    // Terminal messages sequence
    const logSteps = [
        { text: 'SYSTEM: INITIALIZING NEURAL TOPOLOGY CORRELATOR...', delay: 200, pct: 10 },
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
                            if (mobContainer) {
                                mobContainer.scrollTop = 0;
                            }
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
    // Normalization check for default profile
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
        console.warn('GitHub API failure, generating fallback profile: ', err);
        return getSyntheticFallbackProfile(username);
    }
}

function processGitHubStats(user, repos) {
    // Dynamic Top Language
    const languageCounts = {};
    let topLanguage = 'HTML';
    
    repos.forEach(repo => {
        if (repo.language) {
            const lang = repo.language.toUpperCase();
            languageCounts[lang] = (languageCounts[lang] || 0) + 1;
        }
    });

    const languages = Object.keys(languageCounts);
    if (languages.length > 0) {
        languages.sort((a, b) => languageCounts[b] - languageCounts[a]);
        topLanguage = languages[0];
    }

    // Stars count
    const stars = repos.reduce((acc, r) => acc + (r.stargazers_count || 0), 0);

    // Estimate commits
    const commitsCount = repos.length * 12 + stars * 4 + (user.followers || 0) * 2;
    const formattedCommits = commitsCount >= 1000 ? `${(commitsCount / 1000).toFixed(1)}k` : `${commitsCount}`;

    // Region code mapping
    let region = 'GLOBAL_NET';
    if (user.location) {
        const loc = user.location.toLowerCase();
        if (loc.includes('europe') || loc.includes('uk') || loc.includes('germany') || loc.includes('france')) region = 'EURO_ZONE';
        else if (loc.includes('america') || loc.includes('usa') || loc.includes('us') || loc.includes('canada')) region = 'N_AMERICA';
        else if (loc.includes('asia') || loc.includes('india') || loc.includes('japan') || loc.includes('china')) region = 'ASIA_PAC';
        else if (loc.includes('australia') || loc.includes('nz')) region = 'OCEANIA';
        else if (loc.includes('brazil') || loc.includes('chile')) region = 'S_AMERICA';
    }

    const reposCount = user.public_repos || 0;
    const gistsCount = user.public_gists || 0;
    const followersCount = user.followers || 0;
    const uniqueLanguagesCount = languages.length;

    // 1. Repositories (Quantity & Consistency) — Max 20 points
    const reposWeight = Math.min(20, reposCount * 0.5);

    // 2. Gists (Snippets & Tools) — Max 5 points
    const gistsWeight = Math.min(5, gistsCount * 0.5);

    // 3. Commits / Contributions (Velocity) — Max 15 points
    const commitsWeight = Math.min(15, commitsCount / 80);

    // 4. Stargazers (Quality & Popularity) — Max 20 points
    const starsWeight = 20 * (1 - Math.exp(-stars / 500));

    // 5. Followers (Community Reach) — Max 15 points
    const followersWeight = 15 * (1 - Math.exp(-followersCount / 300));

    // 6. Language Diversity (Versatility) — Max 15 points
    const languagesWeight = Math.min(15, uniqueLanguagesCount * 3);

    // 7. Profile Completeness (Details) — Max 10 points
    let completenessWeight = 0;
    if (user.name) completenessWeight += 2.5;
    if (user.bio) completenessWeight += 2.5;
    if (user.location) completenessWeight += 2.5;
    if (user.blog || user.email || user.twitter_username) completenessWeight += 2.5;

    const aggregatePower = parseFloat((reposWeight + gistsWeight + commitsWeight + starsWeight + followersWeight + languagesWeight + completenessWeight).toFixed(1));

    // Back-calculate scores for standard dashboard visual scales (scaled out of 100)
    const logicScore = parseFloat(Math.min(99.9, (reposWeight / 20 * 40) + (languagesWeight / 15 * 35) + (starsWeight / 20 * 25)).toFixed(1));
    const speedScore = parseFloat(Math.min(99.9, (commitsWeight / 15 * 45) + (gistsWeight / 5 * 30) + (followersWeight / 15 * 25)).toFixed(1));

    let impactText = 'MED';
    if (stars > 100 || followersCount > 200) {
        impactText = 'MAX';
    } else if (stars > 20 || followersCount > 50) {
        impactText = 'HIGH';
    }

    // Class label assignment
    let classLabel = 'Operator';
    if (aggregatePower >= 90) classLabel = 'Elite';
    else if (aggregatePower >= 75) classLabel = 'Specialist';

    // Seed-based deterministic serial
    const code = (user.name || user.login).split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const serial = `${String(code % 999).padStart(3, '0')}/999`;

    // Title selection based on top language
    let title = 'THE SPECIALIST';
    if (aggregatePower >= 90) {
        if (topLanguage === 'RUST' || topLanguage === 'C++') title = 'THE CORE ARCHITECT';
        else if (topLanguage === 'GO' || topLanguage === 'PYTHON') title = 'THE LOGIC SYNTHESIZER';
        else if (topLanguage === 'JAVASCRIPT' || topLanguage === 'TYPESCRIPT') title = 'THE WEB VOIDWALKER';
        else title = 'SYSTEMS ARCHITECT';
    } else {
        title = `${topLanguage} PROTOCOL DEV`;
    }

    return {
        fullName: user.name || user.login,
        username: user.login,
        avatarUrl: user.avatar_url,
        primaryLang: topLanguage,
        annualCommits: formattedCommits,
        successRate: `${Math.min(99.9, 90 + (repos.length % 9) + (stars % 2) * 0.9).toFixed(1)}%`,
        aggregatePower: aggregatePower,
        level: aggregatePower >= 90 ? 'LEVEL: SUPREME' : (aggregatePower >= 75 ? 'LEVEL: FORWARD' : 'LEVEL: DEPLOYED'),
        topologyDesc: user.bio || `System logic validation completed. Dynamic pattern correlation mapping identified across ${repos.length} nodes.`,
        region: region,
        classLabel: `Class: ${classLabel}`,
        serial: serial,
        logicScore: logicScore,
        speedScore: speedScore,
        impactScore: impactText,
        outputTitle: `Deploying The\n${topLanguage} Cluster`,
        outputText: `Led local code repository optimizations. Maintained consistent code velocity for public profile contributions. Stargazer support stands at ${stars} globally.`
    };
}

function getSyntheticFallbackProfile(username) {
    // Generate seeded parameters based on username length and characters
    const len = username.length;
    const code = username.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);

    const languagesList = ['JAVASCRIPT', 'TYPESCRIPT', 'PYTHON', 'RUST', 'GO', 'C++', 'RUBY'];
    const topLanguage = languagesList[code % languagesList.length];

    // Seed variables to behave deterministically based on username
    const reposCount = (code % 35) + 1; // 1 to 35 repos
    const gistsCount = code % 6; // 0 to 5 gists
    const followersCount = (code * 3) % 250; // 0 to 249 followers
    const stars = (code * 7) % 600; // 0 to 599 stars
    const commitsCount = (reposCount * 12) + (stars * 3) + (followersCount * 2);
    const uniqueLanguagesCount = (code % 4) + 1; // 1 to 4 unique languages

    const reposWeight = Math.min(20, reposCount * 0.5);
    const gistsWeight = Math.min(5, gistsCount * 0.5);
    const commitsWeight = Math.min(15, commitsCount / 80);
    const starsWeight = 20 * (1 - Math.exp(-stars / 500));
    const followersWeight = 15 * (1 - Math.exp(-followersCount / 300));
    const languagesWeight = Math.min(15, uniqueLanguagesCount * 3);
    const completenessWeight = 7.5; // fallback defaults: Name + Bio + Location

    const aggregate = parseFloat((reposWeight + gistsWeight + commitsWeight + starsWeight + followersWeight + languagesWeight + completenessWeight).toFixed(1));

    const logic = parseFloat(Math.min(99.9, (reposWeight / 20 * 40) + (languagesWeight / 15 * 35) + (starsWeight / 20 * 25)).toFixed(1));
    const speed = parseFloat(Math.min(99.9, (commitsWeight / 15 * 45) + (gistsWeight / 5 * 30) + (followersWeight / 15 * 25)).toFixed(1));

    const regionCodes = ['E_EUROPE', 'US_WEST', 'US_EAST', 'ASIA_PAC', 'GLOBAL_NET'];
    const region = regionCodes[code % regionCodes.length];

    return {
        fullName: username.replace(/[-_]/g, ' '),
        username: username,
        avatarUrl: `https://api.dicebear.com/7.x/identicon/svg?seed=${username}`,
        primaryLang: topLanguage,
        annualCommits: commitsCount >= 1000 ? `${(commitsCount / 1000).toFixed(1)}k` : `${commitsCount}`,
        successRate: `${(95 + (code % 5) * 0.9).toFixed(1)}%`,
        aggregatePower: aggregate,
        level: aggregate >= 90 ? 'LEVEL: SUPREME' : (aggregate >= 75 ? 'LEVEL: FORWARD' : 'LEVEL: DEPLOYED'),
        topologyDesc: 'API retrieval fallback. Synthesized dynamic pattern verification using localized network statistics models.',
        region: region,
        classLabel: aggregate >= 90 ? 'Class: Elite' : (aggregate >= 75 ? 'Class: Specialist' : 'Class: Operator'),
        serial: `${String(code % 999).padStart(3, '0')}/999`,
        logicScore: logic,
        speedScore: speed,
        impactScore: aggregate >= 90 ? 'MAX' : (aggregate >= 75 ? 'HIGH' : 'MED'),
        outputTitle: `Synchronizing\n${username.toUpperCase()}`,
        outputText: `Generated a high-fidelity synthetic model for ${username}. Profile stats reflect relative repo indices and logical complexity parameters.`
    };
}

function getAlexVanguardTemplate() {
    return {
        fullName: 'Alex Vanguard',
        username: 'AlexVanguard',
        avatarUrl: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCjUwCkRFe6X5Cuip6tb04Z-duQXMa4TOhv-l3VMDV9zp-4Y8NjItALKhnHObYsuCfAkWwdN5ngd5k45KtWV6AQCKDlWh3HUrkb3V9YsuqShsJFPVP9Nw2DRhsMVMj_kasAjDj59RwTVSZr5_rv969DYCUV09SOdFhL109-N1L6JRSOuMwbgGxS9f3BX-WOM0vNlk8efC8Xb-0VRcxaAqJy5dCZ52qlUhqrzi2zm6Yn1YoCUMi9pnupV9VI8nmrhwMjxKyWoWmTqPg',
        primaryLang: 'RUST',
        annualCommits: '12.4k',
        successRate: '99.1%',
        aggregatePower: 88.3,
        level: 'LEVEL: FORWARD',
        topologyDesc: 'System architecture integrity remains at peak performance. Pattern recognition across 42 disparate codebases indicates a Tier-1 logic synthesizer.',
        region: 'E_EUROPE',
        classLabel: 'Class: Specialist',
        serial: '001/999',
        logicScore: 92.4,
        speedScore: 87.6,
        impactScore: 'MAX',
        outputTitle: 'Architecting\nThe Void',
        outputText: 'Led the migration of legacy core systems into a decentralized micro-kernel structure. Resulted in a 400% reduction in latency for high-throughput nodes.'
    };
}

function applyProfileData(profile) {
    // 1. Desktop Dashboard UI Mapping
    document.getElementById('op-fullname').innerHTML = profile.fullName.replace(' ', '<br/>');
    document.getElementById('val-aggregate-power').textContent = profile.aggregatePower;
    document.getElementById('lbl-aggregate-level').textContent = profile.level;
    document.getElementById('lbl-topology-description').textContent = profile.topologyDesc;
    document.getElementById('val-annual-commits').textContent = profile.annualCommits;
    document.getElementById('val-success-rate').textContent = profile.successRate;

    // Strategic Output
    document.getElementById('lbl-output-title').innerHTML = profile.outputTitle.replace('\n', '<br/>');
    document.getElementById('lbl-output-text').textContent = profile.outputText;

    // Cognitive load
    const capVal = profile.logicScore > 90 ? '94%' : '82%';
    document.getElementById('val-cognitive-capacity').textContent = capVal;
    document.getElementById('bar-cognitive-capacity').style.width = capVal;
    document.getElementById('lbl-cognitive-load-text').textContent = `Handling 4 parallel product life-cycles with top development velocity in ${profile.primaryLang}.`;

    // Dynamic metrics
    document.getElementById('val-entropy-rank').textContent = profile.aggregatePower > 90 ? 'Top 0.1% Globally' : 'Top 1% Globally';
    document.getElementById('val-velocity-rank').textContent = profile.logicScore > 90 ? '+28% Efficiency Gain' : '+15% Efficiency Gain';
    document.getElementById('val-impact-rank').textContent = profile.impactScore === 'MAX' ? 'Critical Assets Secured' : 'Global Repos Synced';

    // Avatars & Header details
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
    
    document.getElementById('dashboard-status-label').textContent = profile.aggregatePower > 90 ? 'Identity_Verified' : 'Operator_Logged';
    // Fix: extract the numeric part of serial (e.g. "001/999" → "001" → "01")
    const serialNum = profile.serial.split('/')[0]; // "001"
    document.getElementById('sidebar-op-tag').textContent = `OP_${serialNum.substring(1)}`; // skip leading zero → "01"

    // 2. Collectible Card Mapping
    document.getElementById('card-op-name').innerHTML = profile.fullName.replace(' ', '<br/>');
    document.getElementById('card-class-label').textContent = profile.classLabel;
    document.getElementById('card-serial-no').textContent = profile.serial;
    document.getElementById('card-status-pill').textContent = profile.aggregatePower > 90 ? 'ACTIVE_CORE' : 'MEMBER_DEV';
    document.getElementById('card-region-pill').textContent = profile.region;
    document.getElementById('card-avatar-img').src = profile.avatarUrl;
    document.getElementById('card-primary-lang').textContent = profile.primaryLang;
    
    // Title mapping
    let shortTitle = 'DEVELOPER';
    if (profile.classLabel.includes('Elite')) shortTitle = 'THE ARCHITECT';
    else if (profile.primaryLang === 'RUST') shortTitle = 'SYSTEMS SPECIALIST';
    else shortTitle = 'DATA INTEGRATOR';
    document.getElementById('card-title-label').textContent = shortTitle;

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

    // 3. Mobile Journey Mapping
    document.getElementById('mob-fullname-prologue').innerHTML = `${profile.fullName.split(' ')[0]} <br/><span class="text-secondary">${profile.fullName.split(' ')[1] || ''}</span>`;
    document.getElementById('mob-prologue-desc').textContent = profile.topologyDesc;
    document.getElementById('mob-uptime-value').textContent = profile.successRate.replace('%', '');
    document.getElementById('mob-commits-value').textContent = profile.annualCommits.toUpperCase();

    // Set mobile bar widths — max container is ~192px (w-48), scale to 0..192px
    const MAX_BAR_WIDTH = 192;
    document.getElementById('mob-bar-logic').style.width = `${Math.round((profile.logicScore / 100) * MAX_BAR_WIDTH)}px`;
    document.getElementById('mob-bar-speed').style.width = `${Math.round((profile.speedScore / 100) * MAX_BAR_WIDTH)}px`;
    document.getElementById('mob-bar-aggregate').style.width = `${Math.round((profile.aggregatePower / 100) * MAX_BAR_WIDTH)}px`;

    // Credits section mobile
    document.getElementById('mob-credits-username').textContent = profile.fullName.toUpperCase().replace(' ', '_');
    document.getElementById('mob-credits-hash').textContent = profile.topologyDesc.substring(0, 32).split('').map(c => c.charCodeAt(0).toString(16)).join('');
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
            const mouseX = e.clientX;
            const mouseY = e.clientY;

            const rotateX = (mouseY - centerY) / 25;
            const rotateY = (mouseX - centerX) / 25;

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
    const card = document.getElementById('collectible-card');
    const container = document.querySelector('.card-container');
    const avatar = document.getElementById('card-avatar-img');

    if (!container || !card || !avatar) return;

    container.addEventListener('mousemove', (e) => {
        const rect = container.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        // Card Rotation calculations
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
