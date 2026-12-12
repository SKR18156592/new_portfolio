lucide.createIcons();

document.getElementById('footer-year').textContent = new Date().getFullYear();

// ==========================================
// CLICK TRACKING (GoatCounter)
// ==========================================
// Counts what visitors do (resume opens, contact clicks, project links, chat use),
// without cookies or personal data. Results appear under the dashboard's events.
// GoatCounter loads async and skips localhost, so a missing counter is simply ignored.
function trackEvent(name, title = name) {
    try {
        window.goatcounter?.count?.({ path: name, title, event: true });
    } catch {
        // Tracking must never break the page.
    }
}

const CERTIFICATE_HOSTS = ['coursera.org', 'academy.langchain.com', 'udemy.com'];

function eventForClick(el) {
    if (el.dataset.track) return el.dataset.track;
    const href = el.getAttribute('href') || '';
    if (!href) return null;
    if (href.startsWith('mailto:')) return 'contact-email';
    if (href.startsWith('tel:')) return 'contact-phone-call';
    if (href.includes('wa.me/')) return 'contact-whatsapp';
    if (href === '#contact') return 'get-in-touch';
    if (href.endsWith('suman_resume.pdf')) return el.hasAttribute('download') ? 'resume-download' : 'resume-open-pdf';
    if (href.includes('linkedin.com/in/')) return 'profile-linkedin';
    if (href.includes('leetcode.com/')) return 'profile-leetcode';
    if (/^https:\/\/github\.com\/SKR18156592\/?(\?.*)?$/.test(href)) return 'profile-github';

    const repo = href.match(/^https:\/\/github\.com\/SKR18156592\/([^/?#]+)/)?.[1];
    if (repo) return `${el.closest('#github-repos') ? 'repo' : 'project-github'}-${repo.toLowerCase()}`;
    if (href.includes('track-sr-8532.vercel.app')) return 'project-demo-irontrack';
    if (href.includes('pypi.org/project/codebeat')) return 'project-pypi-codebeat';
    if (CERTIFICATE_HOSTS.some(host => href.includes(host))) return 'certificate-verify';
    return null;
}

document.addEventListener('click', (e) => {
    const el = e.target.closest('a, button');
    const name = el && eventForClick(el);
    if (name) trackEvent(name, el.getAttribute('aria-label') || el.textContent.trim().slice(0, 80) || name);
}, { capture: true, passive: true });

// Focus moves into the preview when it opens and back to the button that opened it on close.
let resumeOpener = null;

function openResumeModal() {
    const modal = document.getElementById('resume-modal');
    // The PDF is about 550 KB, so it only loads the first time someone opens the preview.
    const frame = document.getElementById('resume-frame');
    if (!frame.src) frame.src = frame.dataset.src;
    resumeOpener = document.activeElement;
    trackEvent('resume-preview', 'Opened résumé preview');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.body.style.overflow = 'hidden';
    document.getElementById('resume-modal-close').focus();
}

function closeResumeModal() {
    const modal = document.getElementById('resume-modal');
    if (modal.classList.contains('hidden')) return;
    modal.classList.remove('flex');
    modal.classList.add('hidden');
    document.body.style.overflow = 'auto';
    resumeOpener?.focus({ preventScroll: true });
    resumeOpener = null;
}

document.getElementById('resume-modal').addEventListener('click', (e) => {
    if (e.target.id === 'resume-modal') {
        closeResumeModal();
    }
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        closeResumeModal();
        closeDiagram();
        if (isChatOpen) toggleChat();
    }
});

function initScrollReveal() {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const revealElements = document.querySelectorAll('.reveal-on-scroll, .reveal-child');

    revealElements.forEach(el => {
        el.classList.add('reveal-init');
    });

    const observer = new IntersectionObserver((entries, obs) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const target = entry.target;

                if (target.classList.contains('reveal-child')) {
                    const parent = target.parentElement;
                    if (parent) {
                        const siblings = Array.from(parent.querySelectorAll('.reveal-child'));
                        const index = siblings.indexOf(target);
                        target.style.transitionDelay = `${(index % 4) * 90}ms`;
                    }
                }

                target.classList.add('reveal-active');
                obs.unobserve(target);
            }
        });
    }, {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    });

    revealElements.forEach(el => observer.observe(el));
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initScrollReveal);
} else {
    initScrollReveal();
}

const filterButtons = document.querySelectorAll('.filter-btn');
const projectCards = document.querySelectorAll('.project-card-item');

filterButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        const filter = btn.getAttribute('data-filter');

        filterButtons.forEach(b => {
            b.classList.remove('active-filter');
            b.setAttribute('aria-selected', 'false');
            b.tabIndex = -1;
        });
        btn.classList.add('active-filter');
        btn.setAttribute('aria-selected', 'true');
        btn.tabIndex = 0;

        // The "More projects" heading only makes sense when every project is showing.
        document.getElementById('more-projects-label')?.classList.toggle('hidden', filter !== 'all');

        projectCards.forEach(card => {
            // Cancel a pending hide from an earlier click so quick filter changes can't leave the card hidden.
            clearTimeout(card.hideTimer);
            const category = card.getAttribute('data-category');
            if (filter === 'all' || category === filter) {
                card.classList.remove('hidden');
                requestAnimationFrame(() => {
                    card.style.opacity = '1';
                    card.style.transform = 'translateY(0) scale(1)';
                });
            } else {
                card.style.opacity = '0';
                card.style.transform = 'translateY(12px) scale(0.97)';
                card.hideTimer = setTimeout(() => card.classList.add('hidden'), 250);
            }
        });
    });
});

// Tabs keyboard pattern: Tab reaches the selected filter; arrow keys, Home and End move
// between filters and select them.
document.querySelector('[role="tablist"]')?.addEventListener('keydown', (e) => {
    const tabs = [...filterButtons];
    const current = tabs.indexOf(document.activeElement);
    if (current === -1) return;
    const next = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const target = tabs[(next + tabs.length) % tabs.length];
    target.focus();
    target.click();
});

// Rows that scroll sideways (filter tabs on phones, chat chips): fade the right edge while more is hidden.
function updateScrollFade(row) {
    const hasMore = row.scrollLeft + row.clientWidth < row.scrollWidth - 4;
    row.classList.toggle('has-more', hasMore);
}

const fadeRows = [document.getElementById('filter-scroll'), document.getElementById('chat-chips')];
fadeRows.forEach(row => {
    row.addEventListener('scroll', () => updateScrollFade(row), { passive: true });
    updateScrollFade(row);
});
window.addEventListener('resize', () => fadeRows.forEach(updateScrollFade));

// ==========================================
// ENLARGE PROJECT DIAGRAMS (PHONES)
// ==========================================
// On phones the diagrams shrink until their labels can't be read, so tapping one
// opens a copy at a readable size in an overlay that scrolls sideways.
const diagramModal = document.getElementById('diagram-modal');
const diagramBody = document.getElementById('diagram-modal-body');
let diagramOpener = null;
const phoneQuery = window.matchMedia('(max-width: 639px)');

function openDiagram(visual) {
    const svg = visual.querySelector('svg');
    diagramBody.replaceChildren(svg.cloneNode(true));
    diagramBody.style.backgroundColor = visual.style.backgroundColor;
    diagramModal.classList.remove('hidden');
    diagramModal.classList.add('flex');
    document.body.style.overflow = 'hidden';
    diagramBody.scrollLeft = 0;
    // Move focus into the dialog, and remember where to return it on close.
    diagramOpener = document.activeElement;
    document.getElementById('diagram-modal-close').focus();
}

function closeDiagram() {
    if (diagramModal.classList.contains('hidden')) return;
    diagramModal.classList.remove('flex');
    diagramModal.classList.add('hidden');
    diagramBody.replaceChildren();
    document.body.style.overflow = 'auto';
    diagramOpener?.focus?.({ preventScroll: true });
    diagramOpener = null;
}

document.querySelectorAll('.project-card-item .project-visual').forEach(visual => {
    if (!visual.querySelector(':scope > svg')) return; // screenshots, not diagrams

    const hint = document.createElement('button');
    hint.type = 'button';
    hint.className = 'sm:hidden absolute bottom-2 right-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-studio-ink text-banana-400 border-[1.5px] border-banana-400 text-[10px] font-mono font-bold';
    hint.setAttribute('aria-label', 'Enlarge diagram');
    hint.innerHTML = '<i data-lucide="maximize-2" class="w-3 h-3"></i><span>Tap to enlarge</span>';
    // Extra bottom padding on phones keeps the hint off the diagram (sm:p-4 resets it).
    visual.classList.add('relative', 'pb-10');
    visual.appendChild(hint);

    visual.addEventListener('click', () => {
        if (phoneQuery.matches) openDiagram(visual);
    });
});

// ==========================================
// PROJECT POINTS
// ==========================================
// Each project card shows a one-line summary; its detailed points stay hidden (CSS) until
// the "Read more" link at the end of that summary opens them.
document.querySelectorAll('.project-points').forEach(list => {
    const card = list.closest('.project-card-item');
    const summary = list.previousElementSibling?.classList.contains('project-tagline') ? list.previousElementSibling : null;
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'inline-flex items-center gap-1 align-baseline text-sm font-semibold text-studio-ripe underline underline-offset-4 decoration-2 hover:text-studio-ink transition-colors';
    toggle.setAttribute('aria-expanded', 'false');
    if (!list.id) list.id = `project-points-${document.querySelectorAll('.project-points[id]').length + 1}`;
    toggle.setAttribute('aria-controls', list.id);
    toggle.innerHTML = '<span>Read more</span><i data-lucide="chevron-down" class="w-3.5 h-3.5 transition-transform"></i>';
    // A plain space, not a margin, so the link starts flush left when it wraps to a new line.
    if (summary) summary.append(' ', toggle);
    else list.before(toggle);

    toggle.addEventListener('click', () => {
        const open = card.classList.toggle('points-open');
        toggle.setAttribute('aria-expanded', String(open));
        toggle.querySelector('span').textContent = open ? 'Show less' : 'Read more';
        toggle.querySelector('svg')?.classList.toggle('rotate-180', open);
    });
});
lucide.createIcons();

document.getElementById('diagram-modal-close').addEventListener('click', closeDiagram);
diagramModal.addEventListener('click', (e) => {
    if (e.target === diagramModal) closeDiagram();
});

const phrases = [
    "GenAI & Machine Learning Engineer",
    "Building Practical AI Systems",
    "IIT Kharagpur Alumnus"
];
let phraseIndex = 0;
let charIndex = phrases[0].length;
let isDeleting = true;
let typewriterTimer = null;
const typewriterEl = document.getElementById('typewriter-text');

function typeEffect() {
    if (document.hidden) return;

    const currentPhrase = phrases[phraseIndex];
    if (isDeleting) {
        typewriterEl.textContent = currentPhrase.substring(0, charIndex - 1);
        charIndex--;
    } else {
        typewriterEl.textContent = currentPhrase.substring(0, charIndex + 1);
        charIndex++;
    }

    let delay = isDeleting ? 45 : 90;

    if (!isDeleting && charIndex === currentPhrase.length) {
        isDeleting = true;
        delay = 1800;
    } else if (isDeleting && charIndex === 0) {
        isDeleting = false;
        phraseIndex = (phraseIndex + 1) % phrases.length;
        delay = 400;
    }

    typewriterTimer = setTimeout(typeEffect, delay);
}
// Visitors who ask for reduced motion keep the first phrase, without the typing animation.
const typewriterEnabled = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (typewriterEnabled) typewriterTimer = setTimeout(typeEffect, 1800);

document.addEventListener('visibilitychange', () => {
    if (!typewriterEnabled) return;
    if (document.hidden) {
        if (typewriterTimer) clearTimeout(typewriterTimer);
    } else {
        typeEffect();
    }
});

function showToast(message) {
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toast-message');
    toastMessage.textContent = message;
    toast.classList.remove('opacity-0', 'pointer-events-none');
    toast.classList.add('opacity-100');
    setTimeout(() => {
        toast.classList.remove('opacity-100');
        toast.classList.add('opacity-0', 'pointer-events-none');
    }, 2500);
}

function copyToClipboard(text, successMsg = 'Copied to clipboard!') {
    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(() => showToast(successMsg));
    } else {
        const input = document.createElement('textarea');
        input.value = text;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
        showToast(successMsg);
    }
}

const scrollProgress = document.getElementById('scroll-progress');
const backToTopBtn = document.getElementById('back-to-top');
const sections = document.querySelectorAll('section[id]');
const navLinks = document.querySelectorAll('#desktop-nav .nav-link');
let ticking = false;

window.addEventListener('scroll', () => {
    if (!ticking) {
        window.requestAnimationFrame(() => {
            const winScroll = window.scrollY;
            const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
            const scrolled = height > 0 ? (winScroll / height) * 100 : 0;
            scrollProgress.style.width = scrolled + '%';

            if (winScroll > 400) {
                backToTopBtn.classList.remove('opacity-0', 'pointer-events-none');
                backToTopBtn.classList.add('opacity-100', 'pointer-events-auto');
            } else {
                backToTopBtn.classList.add('opacity-0', 'pointer-events-none');
                backToTopBtn.classList.remove('opacity-100', 'pointer-events-auto');
            }

            let current = '';
            sections.forEach(section => {
                const sectionTop = section.offsetTop - 140;
                if (winScroll >= sectionTop) {
                    current = section.getAttribute('id');
                }
            });

            navLinks.forEach(link => {
                const active = link.getAttribute('href') === `#${current}`;
                link.classList.toggle('bg-banana-400', active);
                // Screen readers hear which section the visitor is in, not just sighted users.
                if (active) link.setAttribute('aria-current', 'location');
                else link.removeAttribute('aria-current');
            });

            ticking = false;
        });
        ticking = true;
    }
}, { passive: true });

backToTopBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
});

const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const mobileMenu = document.getElementById('mobile-menu');
const menuIcon = document.getElementById('menu-icon');
const closeIcon = document.getElementById('close-icon');
const mobileLinks = document.querySelectorAll('.mobile-link');

function toggleMobileMenu() {
    const isOpen = !mobileMenu.classList.contains('hidden');
    mobileMenu.classList.toggle('hidden');
    menuIcon.classList.toggle('hidden', !isOpen);
    closeIcon.classList.toggle('hidden', isOpen);
    mobileMenuBtn.setAttribute('aria-expanded', !isOpen);
}

mobileMenuBtn.addEventListener('click', toggleMobileMenu);

mobileLinks.forEach(link => {
    link.addEventListener('click', () => {
        mobileMenu.classList.add('hidden');
        menuIcon.classList.remove('hidden');
        closeIcon.classList.add('hidden');
        mobileMenuBtn.setAttribute('aria-expanded', 'false');
    });
});

const form = document.getElementById('contact-form');
const statusDiv = document.getElementById('form-status');
const submitBtn = document.getElementById('form-submit-btn');
const formInputs = form.querySelectorAll('input:not([type="hidden"]):not([name="botcheck"]), textarea');
const formPanel = document.getElementById('contact-form-panel');
const successPanel = document.getElementById('contact-success');
const SUBMIT_LABEL = '<span>Send message</span><i data-lucide="arrow-right" class="w-[18px] h-[18px]"></i>';
const FIELD_ERROR_CLASSES = ['!border-studio-ripe', 'focus:!ring-studio-ripe/20'];

function showFormStatus(html) {
    statusDiv.className = 'flex items-start gap-2.5 p-3.5 rounded-xl bg-studio-peach border-[1.5px] border-studio-ripe/40 text-sm text-studio-ink animate-scale-in';
    statusDiv.innerHTML = `<i data-lucide="alert-circle" class="w-[18px] h-[18px] text-studio-ripe shrink-0 mt-px"></i><span>${html}</span>`;
    lucide.createIcons({ root: statusDiv });
}

function hideFormStatus() {
    statusDiv.className = 'hidden';
    statusDiv.innerHTML = '';
}

// The form uses novalidate so errors show in the page's style rather than the
// browser's bubbles; each invalid field gets a red border and a line under it.
function setFieldError(field, message) {
    field.classList.toggle(FIELD_ERROR_CLASSES[0], !!message);
    field.classList.toggle(FIELD_ERROR_CLASSES[1], !!message);
    field.setAttribute('aria-invalid', String(!!message));
    let note = document.getElementById(`${field.id}-error`);
    if (!message) return note?.remove();
    if (!note) {
        note = document.createElement('p');
        note.id = `${field.id}-error`;
        note.className = 'mt-1.5 text-xs font-medium text-studio-ripe';
        field.setAttribute('aria-describedby', note.id);
        field.insertAdjacentElement('afterend', note);
    }
    note.textContent = message;
}

function fieldMessage(field) {
    if (field.validity.valueMissing) return `Please enter your ${field.name}.`;
    if (field.validity.typeMismatch) return 'Please enter a valid email address.';
    return '';
}

function validateContactForm() {
    let firstInvalid = null;
    form.querySelectorAll('[required]').forEach(field => {
        const message = fieldMessage(field);
        setFieldError(field, message);
        if (message && !firstInvalid) firstInvalid = field;
    });
    firstInvalid?.focus();
    return !firstInvalid;
}

// Once a field has been flagged, re-check it as the visitor fixes it.
form.querySelectorAll('[required]').forEach(field => {
    field.addEventListener('input', () => {
        if (field.getAttribute('aria-invalid') === 'true') setFieldError(field, fieldMessage(field));
    });
});

function setFormSending(sending) {
    submitBtn.disabled = sending;
    formInputs.forEach(input => input.disabled = sending);
    submitBtn.innerHTML = sending
        ? '<svg class="w-[18px] h-[18px] animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity="0.3" stroke-width="3"/><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg><span>Sending…</span>'
        : SUBMIT_LABEL;
    if (!sending) lucide.createIcons({ root: submitBtn });
}

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideFormStatus();
    if (!validateContactForm()) return;

    const payload = Object.fromEntries(new FormData(form));
    payload.subject = `Portfolio: ${payload.topic || 'New message'} from ${payload.name}`;
    payload.from_name = 'Portfolio contact form';

    setFormSending(true);
    try {
        const response = await fetch('https://api.web3forms.com/submit', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        const result = await response.json();

        if (response.status === 200 && result.success) {
            trackEvent('contact-form-sent', 'Sent a message through the contact form');
            const firstName = payload.name.trim().split(/\s+/)[0];
            document.getElementById('contact-success-text').textContent =
                `Thanks, ${firstName}. Suman will reply to ${payload.email} soon.`;
            formPanel.classList.add('hidden');
            successPanel.classList.remove('hidden');
            successPanel.classList.add('flex', 'animate-scale-in');
            successPanel.focus();
            form.reset();
        } else {
            throw new Error(result.message || 'Submission failed');
        }
    } catch (error) {
        showFormStatus(`Your message couldn't be sent. Please try again, or email <a href="mailto:sumanraj4176@gmail.com" class="font-semibold underline underline-offset-2 hover:text-studio-ripe">sumanraj4176@gmail.com</a> directly.`);
    } finally {
        setFormSending(false);
    }
});

document.getElementById('contact-send-another').addEventListener('click', () => {
    successPanel.classList.add('hidden');
    successPanel.classList.remove('flex', 'animate-scale-in');
    formPanel.classList.remove('hidden');
    document.getElementById('contact-name').focus();
});

function escapeHTML(str) {
    return str ? str.replace(/[&<>'"]/g, 
        tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
    ) : '';
}

const REPOS_ON_PHONES = 4;

function renderRepos(repos, container) {
    if (!repos || repos.length === 0) {
        container.innerHTML = `
            <div class="col-span-full p-8 text-center hard-card rounded-xl border-[2px] border-studio-ink text-studio-ink text-sm font-mono">
                No public repositories found.
            </div>
        `;
        return;
    }

    // Cycle the project-card colors so the repo grid matches the cards above it.
    const repoColors = ['bg-banana-300', 'bg-vine-200', 'bg-studio-apricot'];
    container.innerHTML = repos.map((repo, i) => {
        const safeUrl = (repo.html_url && repo.html_url.startsWith('https://github.com/')) 
            ? repo.html_url 
            : `https://github.com/SKR18156592/${encodeURIComponent(repo.name)}`;

        return `
            <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" aria-label="View repository ${escapeHTML(repo.name)} on GitHub" class="group hard-card p-7 flex flex-col justify-between shadow-[4px_4px_0_#191A17] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[7px_7px_0_#191A17] duration-300 reveal-child ${repoColors[i % repoColors.length]}${i >= REPOS_ON_PHONES ? ' repo-extra' : ''}">
                <div>
                    <div class="flex items-center justify-between mb-4">
                        <div class="flex items-center gap-2.5 text-studio-ink font-mono text-sm">
                            <span class="w-4 h-4 flex items-center justify-center shrink-0 text-vine-600">
                                <i data-lucide="folder-git-2" class="w-4 h-4"></i>
                            </span>
                            <span class="font-bold text-studio-ink truncate max-w-[180px] group-hover:underline">${escapeHTML(repo.name)}</span>
                        </div>
                        <span class="w-4 h-4 flex items-center justify-center shrink-0">
                            <i data-lucide="arrow-up-right" class="w-4 h-4 text-studio-ink/50 group-hover:text-studio-ink transition-colors"></i>
                        </span>
                    </div>
                    <p class="text-sm font-body text-studio-ink/80 line-clamp-2 leading-relaxed mb-6">
                        ${escapeHTML(repo.description) || 'Public repository on GitHub.'}
                    </p>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs font-mono text-studio-ink/75 pt-4 border-t-[1.5px] border-studio-ink/20">
                    <div class="flex items-center gap-3">
                        ${repo.language ? `
                            <span class="flex items-center gap-1.5 text-studio-ink font-bold whitespace-nowrap">
                                <span class="w-2.5 h-2.5 rounded-full bg-studio-ripe"></span>
                                ${escapeHTML(repo.language)}
                            </span>
                        ` : ''}
                        <span class="flex items-center gap-1">
                            <span class="w-3.5 h-3.5 flex items-center justify-center shrink-0">
                                <i data-lucide="star" class="w-3.5 h-3.5"></i>
                            </span>
                            ${repo.stargazers_count}
                        </span>
                        <span class="flex items-center gap-1">
                            <span class="w-3.5 h-3.5 flex items-center justify-center shrink-0">
                                <i data-lucide="git-fork" class="w-3.5 h-3.5"></i>
                            </span>
                            ${repo.forks_count}
                        </span>
                    </div>
                    <span class="whitespace-nowrap shrink-0">${new Date(repo.pushed_at || repo.updated_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}</span>
                </div>
            </a>
        `;
    }).join('');

    // Phones show the first few repositories; the rest wait behind a "Show all" button
    // (CSS hides .repo-extra below 640px while the grid has .repos-collapsed).
    document.getElementById('repos-show-all')?.remove();
    if (repos.length > REPOS_ON_PHONES) {
        container.classList.add('repos-collapsed');
        const more = document.createElement('button');
        more.type = 'button';
        more.id = 'repos-show-all';
        more.dataset.track = 'repos-show-all';
        more.className = 'sm:hidden mt-6 w-full py-3 rounded-xl bg-banana-200 border-[2px] border-studio-ink text-studio-ink text-sm font-mono font-bold shadow-[3px_3px_0_#191A17] active:scale-95 transition-transform';
        more.textContent = `Show all ${repos.length} repositories`;
        more.setAttribute('aria-controls', container.id);
        more.addEventListener('click', () => {
            container.classList.remove('repos-collapsed');
            more.remove();
            // The button is gone, so keep keyboard focus on the first newly shown repository.
            container.querySelector('.repo-extra')?.focus();
        });
        container.after(more);
    }

    lucide.createIcons();

    const dynamicRepos = container.querySelectorAll('.reveal-child');
    dynamicRepos.forEach((el, idx) => {
        el.classList.add('reveal-init');
        el.style.transitionDelay = `${(idx % 3) * 100}ms`;
        setTimeout(() => el.classList.add('reveal-active'), 50);
    });
}

async function fetchGitHubRepos() {
    const username = 'SKR18156592';
    const container = document.getElementById('repos-container');
    const cacheKey = `gh_repos_v2_${username}`;
    const cacheExpiryKey = `${cacheKey}_expiry`;

    // Storage can throw (blocked site data, some private modes) or hold junk, so
    // the cache is strictly optional: any failure just means a fresh fetch.
    let cachedRepos = null;
    let cacheExpiry = 0;
    try {
        cachedRepos = JSON.parse(localStorage.getItem(cacheKey));
        cacheExpiry = Number(localStorage.getItem(cacheExpiryKey));
    } catch {
        cachedRepos = null;
    }
    if (!Array.isArray(cachedRepos)) cachedRepos = null;

    if (cachedRepos && Date.now() < cacheExpiry) {
        renderRepos(cachedRepos, container);
        return;
    }

    try {
        const response = await fetch(`https://api.github.com/users/${username}/repos?sort=pushed&per_page=30`);
        
        if (response.status === 403) {
            throw new Error('GitHub API rate limit exceeded (HTTP 403).');
        }
        if (!response.ok) {
            throw new Error(`GitHub API error: ${response.status}`);
        }
        
        const repos = (await response.json())
            .filter(repo => {
                const name = repo.name.toLowerCase();
                return !['portfolio', 'new_portfolio', 'suman-portfolio-backend', 'skr18156592'].includes(name);
            })
            // Keep only what renderRepos uses; the full API payload is large. Sorted and dated by
            // the last code push, so editing a repo's description doesn't move it to the top.
            .map(({ name, html_url, description, language, stargazers_count, forks_count, pushed_at }) =>
                ({ name, html_url, description, language, stargazers_count, forks_count, pushed_at }));

        renderRepos(repos, container);

        // A failed write (quota, blocked storage) only skips caching.
        try {
            localStorage.setItem(cacheKey, JSON.stringify(repos));
            localStorage.setItem(cacheExpiryKey, (Date.now() + 1000 * 60 * 30).toString());
        } catch (storageErr) {
            console.warn('Could not cache repositories:', storageErr.message);
        }
    } catch (err) {
        console.warn(err.message);
        if (cachedRepos) {
            renderRepos(cachedRepos, container);
        } else {
            container.innerHTML = `
                <div class="col-span-full p-6 text-center hard-card rounded-xl border-[2px] border-studio-ink text-studio-ink text-sm font-mono">
                    Unable to fetch repositories dynamically (${err.message.includes('403') ? 'API rate limit reached' : 'temporary network issue'}). Please visit <a href="https://github.com/SKR18156592" target="_blank" rel="noopener noreferrer" class="text-vine-600 underline font-bold">github.com/SKR18156592</a> directly.
                </div>
            `;
        }
    }
}

fetchGitHubRepos();

// ==========================================
// AI PORTFOLIO ASSISTANT CHAT SCRIPT        
// ==========================================
const chatToggle = document.getElementById('ai-chat-toggle');
const chatModal = document.getElementById('ai-chat-modal');
const chatClose = document.getElementById('ai-chat-close');
const chatForm = document.getElementById('ai-chat-form');
const chatInput = document.getElementById('ai-chat-input');
const chatMessages = document.getElementById('ai-chat-messages');
const chatSend = document.getElementById('ai-chat-send');
let isSending = false;
// Recent turns sent with each message so the assistant can follow up (kept in memory only).
const chatHistory = [];
const MAX_HISTORY_MESSAGES = 8;

const chatWelcome = document.getElementById('chat-welcome');
const chatSuggestions = document.getElementById('chat-suggestions');
const chatChipsBar = document.getElementById('chat-chips-bar');
const chatChips = document.getElementById('chat-chips');
const chatCharCount = document.getElementById('chat-char-count');
let isChatOpen = false;
let chatCloseTimer;

function toggleChat() {
    isChatOpen = !isChatOpen;
    chatToggle.setAttribute('aria-expanded', String(isChatOpen));
    // On phones the chat covers the screen, so the page behind it shouldn't scroll.
    document.body.classList.toggle('overflow-hidden', isChatOpen && phoneQuery.matches);
    clearTimeout(chatCloseTimer);

    if (isChatOpen) {
        trackEvent('chat-open', 'Opened the AI twin chat');
        positionChatPanel();
        chatModal.classList.remove('hidden');
        chatModal.classList.add('flex');
        // Let the browser paint the start state so the open transition runs.
        requestAnimationFrame(() => requestAnimationFrame(() => chatModal.classList.add('is-open')));
        // The chips can't be measured while the panel is hidden, so check the fade once it shows.
        updateScrollFade(chatChips);
        // Focusing on phones would pop the keyboard over the suggestions.
        if (!phoneQuery.matches) chatInput.focus();
    } else {
        chatModal.classList.remove('is-open');
        // Matches the CSS transition; a timer rather than transitionend, which
        // never fires when reduced motion turns the transition off.
        chatCloseTimer = setTimeout(() => {
            chatModal.classList.remove('flex');
            chatModal.classList.add('hidden');
        }, 280);
        chatToggle.focus({ preventScroll: true });
    }
}

// Once the chat starts, the suggestion list gives way to a compact row of chips.
function setChatStarted(started) {
    chatSuggestions.classList.toggle('hidden', started);
    chatChipsBar.classList.toggle('hidden', !started);
    if (started) updateScrollFade(chatChips);
}

function resetChat() {
    if (isSending) return;
    chatHistory.length = 0;
    while (chatWelcome.nextSibling) chatWelcome.nextSibling.remove();
    setChatStarted(false);
    chatInput.value = '';
    updateChatInput();
    chatMessages.scrollTop = 0;
    if (!phoneQuery.matches) chatInput.focus();
}

// ==========================================
// DRAGGABLE CHAT BUTTON
// ==========================================
// Visitors can drag the AI twin button out of their way. On release it snaps to the
// nearer side of the screen, and the chat panel opens beside it (desktop; on phones
// the panel fills the screen). The spot is kept until the tab is closed.
const TOGGLE_EDGE = 24;      // same inset as the back-to-top button (bottom-6 / right-6)
const TOGGLE_TOP_LIMIT = 88; // keeps the button below the sticky header
const DRAG_THRESHOLD = 6;    // px of movement before a press counts as a drag, so taps still open the chat
const TOGGLE_POS_KEY = 'chat_toggle_pos';
let togglePos = null;        // { side: 'left' | 'right', bottom: px }; null means the default corner
let toggleDrag = null;
let suppressToggleClickUntil = 0;

try {
    const saved = JSON.parse(sessionStorage.getItem(TOGGLE_POS_KEY));
    if (saved && ['left', 'right'].includes(saved.side) && Number.isFinite(saved.bottom)) togglePos = saved;
} catch {
    togglePos = null;
}

function clampToggleBottom(bottom) {
    const max = window.innerHeight - chatToggle.offsetHeight - TOGGLE_TOP_LIMIT;
    return Math.max(TOGGLE_EDGE, Math.min(bottom, max));
}

// Desktop only: opens the panel above the button, or below it when there's more room there.
// When the button sits mid-screen and neither has room, the panel opens beside it instead.
const CHAT_PANEL_MAX_HEIGHT = 640;
const CHAT_PANEL_MIN_HEIGHT = 440;

function positionChatPanel() {
    const s = chatModal.style;
    if (phoneQuery.matches || !togglePos) {
        s.left = s.right = s.top = s.bottom = s.height = s.transformOrigin = '';
        return;
    }
    const gap = 12;
    const vh = window.innerHeight;
    const side = togglePos.side;
    const bottom = clampToggleBottom(togglePos.bottom);
    const height = chatToggle.offsetHeight;
    const spaceAbove = vh - (bottom + height + gap) - TOGGLE_EDGE;
    const spaceBelow = bottom - gap - TOGGLE_EDGE;
    const openUp = spaceAbove >= spaceBelow;
    const space = Math.max(spaceAbove, spaceBelow);

    if (space >= Math.min(CHAT_PANEL_MIN_HEIGHT, vh - 2 * TOGGLE_EDGE - height - gap)) {
        s.left = side === 'left' ? `${TOGGLE_EDGE}px` : 'auto';
        s.right = side === 'right' ? `${TOGGLE_EDGE}px` : 'auto';
        s.top = openUp ? 'auto' : `${vh - bottom + gap}px`;
        s.bottom = openUp ? `${bottom + height + gap}px` : 'auto';
        s.height = `${Math.min(CHAT_PANEL_MAX_HEIGHT, space)}px`;
        s.transformOrigin = `${openUp ? 'bottom' : 'top'} ${side}`;
        return;
    }

    const panelHeight = Math.min(CHAT_PANEL_MAX_HEIGHT, vh - 2 * TOGGLE_EDGE);
    const buttonCenter = vh - bottom - height / 2;
    const top = Math.max(TOGGLE_EDGE, Math.min(buttonCenter - panelHeight / 2, vh - TOGGLE_EDGE - panelHeight));
    const inset = `${TOGGLE_EDGE + chatToggle.offsetWidth + gap}px`;
    s.left = side === 'left' ? inset : 'auto';
    s.right = side === 'right' ? inset : 'auto';
    s.top = `${top}px`;
    s.bottom = 'auto';
    s.height = `${panelHeight}px`;
    s.transformOrigin = `center ${side}`;
}

function applyTogglePosition() {
    const s = chatToggle.style;
    if (!togglePos) {
        s.left = s.right = s.top = s.bottom = '';
        backToTopBtn.style.bottom = '';
    } else {
        const bottom = clampToggleBottom(togglePos.bottom);
        s.top = 'auto';
        s.bottom = `${bottom}px`;
        s.left = togglePos.side === 'left' ? `${TOGGLE_EDGE}px` : 'auto';
        s.right = togglePos.side === 'right' ? `${TOGGLE_EDGE}px` : 'auto';
        // On the right edge near the bottom, the back-to-top button moves up above it
        // (but not while the chat button is hidden over the hero or contact form).
        const backToTopHeight = backToTopBtn.offsetHeight || 52;
        const hidden = chatToggle.classList.contains('invisible');
        const overlaps = !hidden && togglePos.side === 'right' && bottom < TOGGLE_EDGE + backToTopHeight + 12;
        backToTopBtn.style.bottom = overlaps ? `${bottom + chatToggle.offsetHeight + 12}px` : '';
    }
    positionChatPanel();
}

chatToggle.classList.add('touch-none', 'select-none');
chatToggle.title = 'Ask my AI twin (drag to move)';

chatToggle.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const rect = chatToggle.getBoundingClientRect();
    toggleDrag = { id: e.pointerId, startX: e.clientX, startY: e.clientY, dx: e.clientX - rect.left, dy: e.clientY - rect.top, moving: false };
    // Capture from the start so a quick flick that leaves the button on its first move is still tracked.
    try {
        chatToggle.setPointerCapture(e.pointerId);
    } catch {
        // Not an active pointer (e.g. a synthetic event); the drag still works while over the button.
    }
});

chatToggle.addEventListener('pointermove', (e) => {
    if (!toggleDrag || e.pointerId !== toggleDrag.id) return;
    if (!toggleDrag.moving) {
        if (Math.hypot(e.clientX - toggleDrag.startX, e.clientY - toggleDrag.startY) < DRAG_THRESHOLD) return;
        toggleDrag.moving = true;
        chatToggle.style.transition = 'none';
        chatToggle.style.cursor = 'grabbing';
    }
    const x = Math.max(0, Math.min(e.clientX - toggleDrag.dx, window.innerWidth - chatToggle.offsetWidth));
    const y = Math.max(0, Math.min(e.clientY - toggleDrag.dy, window.innerHeight - chatToggle.offsetHeight));
    Object.assign(chatToggle.style, { left: `${x}px`, top: `${y}px`, right: 'auto', bottom: 'auto' });
});

function endToggleDrag(e) {
    if (!toggleDrag || e.pointerId !== toggleDrag.id) return;
    const wasDragging = toggleDrag.moving;
    toggleDrag = null;
    if (!wasDragging) return;

    // The click that follows a drag shouldn't open or close the chat.
    suppressToggleClickUntil = performance.now() + 400;
    chatToggle.style.cursor = '';

    const rect = chatToggle.getBoundingClientRect();
    togglePos = {
        side: rect.left + rect.width / 2 < window.innerWidth / 2 ? 'left' : 'right',
        bottom: window.innerHeight - rect.bottom,
    };
    togglePos.bottom = clampToggleBottom(togglePos.bottom);
    try {
        sessionStorage.setItem(TOGGLE_POS_KEY, JSON.stringify(togglePos));
    } catch {
        // Blocked storage only means the spot isn't remembered.
    }

    // Glide to the edge, then switch to right/bottom offsets so it stays put on resize.
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const targetLeft = togglePos.side === 'left' ? TOGGLE_EDGE : window.innerWidth - rect.width - TOGGLE_EDGE;
    const targetTop = window.innerHeight - togglePos.bottom - rect.height;
    chatToggle.style.transition = reduceMotion ? 'none' : 'left 0.25s cubic-bezier(0.16, 1, 0.3, 1), top 0.25s cubic-bezier(0.16, 1, 0.3, 1)';
    chatToggle.style.left = `${targetLeft}px`;
    chatToggle.style.top = `${targetTop}px`;
    setTimeout(() => {
        chatToggle.style.transition = '';
        applyTogglePosition();
    }, reduceMotion ? 0 : 260);
}

chatToggle.addEventListener('pointerup', endToggleDrag);
chatToggle.addEventListener('pointercancel', endToggleDrag);
window.addEventListener('resize', () => { if (togglePos) applyTogglePosition(); });
phoneQuery.addEventListener('change', positionChatPanel);
if (togglePos) applyTogglePosition();

// "Try it live" on the AI Twin project card.
function openAiTwin() {
    if (!isChatOpen) toggleChat();
}

// The hero fills the first screen under the sticky header (.hero-fill in index.html),
// so the header's real height is shared as --header-h; it changes when the menu wraps.
const siteHeader = document.querySelector('header');
function updateHeaderHeight() {
    if (siteHeader) document.documentElement.style.setProperty('--header-h', `${siteHeader.offsetHeight}px`);
}
updateHeaderHeight();
window.addEventListener('resize', updateHeaderHeight, { passive: true });

// A link to /#ask (used by the engineering notes) opens the chat straight away.
if (location.hash === '#ask') {
    history.replaceState(null, '', location.pathname + location.search);
    openAiTwin();
}

chatToggle.addEventListener('click', () => {
    if (performance.now() < suppressToggleClickUntil) return;
    toggleChat();
});
chatClose.addEventListener('click', toggleChat);
document.getElementById('ai-chat-reset').addEventListener('click', resetChat);

// The floating chat button would sit on top of the contact form's send button, and on
// phones on top of the hero's buttons, so it steps aside while either is on screen.
const heroActions = document.getElementById('hero-actions');
const contactSection = document.getElementById('contact');
const onScreen = new Map();

function updateChatToggleVisibility() {
    const covering = onScreen.get(contactSection) || (phoneQuery.matches && onScreen.get(heroActions));
    chatToggle.classList.toggle('opacity-0', covering);
    chatToggle.classList.toggle('invisible', covering);
    if (togglePos) applyTogglePosition();
}

const chatToggleObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => onScreen.set(entry.target, entry.isIntersecting));
    updateChatToggleVisibility();
}, { rootMargin: '0px 0px -120px 0px' });
[heroActions, contactSection].forEach(section => chatToggleObserver.observe(section));
phoneQuery.addEventListener('change', updateChatToggleVisibility);

function formatMarkdown(text) {
    if (!text) return '';
    
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/```\w*\n?([\s\S]*?)\n?```/g, '<pre class="bg-studio-ink text-banana-400 p-2.5 rounded-xl my-1.5 font-mono text-xs overflow-x-auto"><code>$1</code></pre>')
        .replace(/`([^`]+)`/g, '<code class="bg-banana-200 px-1 py-0.5 rounded text-xs font-mono font-bold text-studio-ink">$1</code>')
        // Markdown links, https only. Quotes are excluded from the URL so it can't break out of href.
        .replace(/\[([^\]\n]+)\]\((https:\/\/[^\s)"']+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="font-bold text-vine-600 underline underline-offset-2 hover:text-studio-ripe">$1</a>')
        .replace(/###(.*?)(?:<br>|\n|$)/g, '<strong class="block text-studio-ink font-display font-extrabold text-xs sm:text-sm mt-1.5 mb-0.5 tracking-tight">$1</strong>')
        .replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-studio-ink">$1</strong>')
        .replace(/^\s*[\*\-]\s+(.*)$/gm, '<div class="flex items-start gap-1.5 my-0.5 pl-0.5"><span class="text-studio-ripe font-bold shrink-0">•</span><span class="flex-1 leading-normal">$1</span></div>')
        .replace(/^\s*(\d+)\.\s+(.*)$/gm, '<div class="flex items-start gap-1.5 my-0.5 pl-0.5"><span class="font-mono font-bold text-vine-600 shrink-0">$1.</span><span class="flex-1 leading-normal">$2</span></div>')
        // Remaining newlines become line breaks, except next to block elements that already break the line.
        .replace(/\n/g, '<br>')
        .replace(/<br>\s*(?=<div|<pre|<strong class="block)/g, '')
        .replace(/(<\/div>|<\/pre>)\s*<br>/g, '$1')
        .replace(/(?:<br>\s*){3,}/g, '<br><br>')
        .replace(/^(?:<br>\s*)+|(?:<br>\s*)+$/g, '')
        .trim();
}

const AI_AVATAR = '<img src="suman-kumar-raj-224.webp" alt="" width="28" height="28" class="w-7 h-7 rounded-full object-cover border border-studio-ink/20 shrink-0">';

function formatTime(date = new Date()) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

// AI replies get a name/time line and a copy button; failed requests get a retry button instead.
// Fills an AI message: a reply (with Copy), an error (with Try again when it can be
// retried), or a reply still streaming in (pending: no actions yet, marked busy so screen
// readers announce it once it's complete). Called again on the same element to finish it.
function renderAiMessage(msgDiv, text, { error = false, retryText = null, pending = false } = {}) {
    const bubbleTone = error
        ? 'bg-studio-peach border-studio-ripe/40'
        : 'bg-white border-studio-ink/15';
    const action = pending ? ''
        : error && retryText
            ? `<button type="button" class="chat-retry inline-flex items-center gap-1 font-semibold text-studio-ripe hover:text-studio-ink transition-colors"><i data-lucide="rotate-cw" class="w-3 h-3"></i>Try again</button>`
            : error ? '' : `<button type="button" class="chat-copy inline-flex items-center gap-1 hover:text-studio-ink transition-colors" aria-label="Copy reply"><i data-lucide="copy" class="w-3 h-3"></i>Copy</button>`;
    msgDiv.innerHTML = `
        ${AI_AVATAR}
        <div class="min-w-0 max-w-[85%]">
            <div class="mb-1 text-[11px] font-semibold text-studio-ink/55">Suman's AI Twin <span class="font-normal text-studio-ink/40">&middot; ${formatTime()}</span></div>
            <div class="chat-bubble px-3.5 py-2.5 rounded-2xl rounded-tl-md border ${bubbleTone} text-studio-ink leading-relaxed break-words shadow-[0_1px_2px_rgba(25,26,23,0.06)]"${pending ? ' aria-busy="true"' : ''}>${formatMarkdown(text)}</div>
            ${action ? `<div class="mt-1.5 ml-1 flex gap-3 text-[11px] text-studio-ink/45">${action}</div>` : ''}
        </div>`;
    msgDiv.querySelector('.chat-copy')?.addEventListener('click', () => {
        navigator.clipboard?.writeText(text).then(() => showToast('Reply copied'), () => {});
    });
    msgDiv.querySelector('.chat-retry')?.addEventListener('click', () => {
        if (isSending) return;
        msgDiv.remove();
        sendChatMessage(retryText, { retry: true });
    });
}

function appendMessage(sender, text, options = {}) {
    const isUser = sender === 'user';
    const msgDiv = document.createElement('div');
    msgDiv.className = `chat-msg-in flex ${isUser ? 'flex-col items-end' : 'items-start gap-2.5'}`;

    if (isUser) {
        msgDiv.innerHTML = `
            <div class="px-3.5 py-2.5 rounded-2xl rounded-br-md bg-studio-ink text-banana-50 max-w-[85%] leading-relaxed whitespace-pre-wrap break-words">${escapeHTML(text)}</div>
            <span class="mt-1 mr-1 text-[11px] text-studio-ink/40">${formatTime()}</span>`;
    } else {
        renderAiMessage(msgDiv, text, options);
    }
    chatMessages.appendChild(msgDiv);
    if (!isUser) lucide.createIcons({ root: msgDiv });
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return msgDiv;
}

function showTypingIndicator() {
    const typingDiv = document.createElement('div');
    typingDiv.id = 'ai-typing-indicator';
    typingDiv.className = 'chat-msg-in flex items-start gap-2.5';
    typingDiv.innerHTML = `
        ${AI_AVATAR}
        <div>
            <div class="mb-1 text-[11px] font-semibold text-studio-ink/55">Suman's AI Twin</div>
            <div class="px-4 py-3 rounded-2xl rounded-tl-md bg-white border border-studio-ink/15 flex items-center gap-1" role="status" aria-label="AI is typing">
                <span class="w-1.5 h-1.5 rounded-full bg-studio-ink/50 animate-bounce"></span>
                <span class="w-1.5 h-1.5 rounded-full bg-studio-ink/50 animate-bounce [animation-delay:150ms]"></span>
                <span class="w-1.5 h-1.5 rounded-full bg-studio-ink/50 animate-bounce [animation-delay:300ms]"></span>
            </div>
        </div>
    `;
    chatMessages.appendChild(typingDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function setChatBusy(busy) {
    isSending = busy;
    chatInput.disabled = busy;
    updateChatInput();
    if (busy) {
        showTypingIndicator();
    } else {
        document.getElementById('ai-typing-indicator')?.remove();
        if (!phoneQuery.matches) chatInput.focus();
    }
}

// The input grows with its text (up to its max height), the send button only
// enables when there's something to send, and a counter appears near the limit.
function updateChatInput() {
    chatInput.style.height = 'auto';
    chatInput.style.height = `${chatInput.scrollHeight}px`;
    chatSend.disabled = isSending || !chatInput.value.trim();
    const length = chatInput.value.length;
    chatCharCount.classList.toggle('hidden', length < 800);
    chatCharCount.textContent = `${length}/1000`;
}

chatInput.addEventListener('input', updateChatInput);
chatInput.addEventListener('keydown', (e) => {
    // Enter sends; Shift+Enter adds a line. Skip while an IME is composing text.
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        chatForm.requestSubmit();
    }
});

function sendPresetQuery(query) {
    if (isSending) return;
    sendChatMessage(query);
}

// What visitors ask the AI twin, counted by topic only: the browser sends GoatCounter a
// topic name like "chat-topic/projects", never the question text. The first matching rule
// wins, so specific projects come before the general "projects" topic.
const CHAT_TOPICS = [
    ['project-irontrack', /irontrack|workout|fitness/],
    ['project-fingerprint', /fingerprint|liveness|spoof|\bpad\b/],
    ['project-lendingclub', /lending ?club|loan|credit risk/],
    ['project-codebeat', /codebeat|profil(er|ing)|pypi/],
    ['project-research-assistant', /research assistant|multi-?agent research/],
    ['project-mytaskmanager', /task ?manager/],
    ['project-ai-twin', /ai twin|this (chat|bot|assistant)|how (were|was|are) you (built|made)/],
    ['current-role', /uptime|current(ly)? (role|job|company|work)|where does he work|working (now|at)/],
    ['contact', /contact|e-?mail|phone|reach|hire|linkedin|whatsapp|\bcall\b|get in touch/],
    ['availability', /availab|notice period|relocat|remote|salary|ctc|open to|start date|join/],
    ['education', /educat|degree|\biit\b|kharagpur|gate|college|cgpa|stud(y|ied)|graduat/],
    ['experience', /experience|intern|\bjob|\bwork|compan|makemybrain|mentor|teaching|algozenith/],
    ['skills', /skill|stack|tech|language|python|langgraph|langchain|\brag\b|pytorch|tensorflow|framework|tools?\b/],
    ['projects', /project|built|build|github|portfolio/],
    ['about', /who is|about (him|suman)|hobb|background|himself/],
];

function chatTopic(text) {
    const q = text.toLowerCase();
    return CHAT_TOPICS.find(([, pattern]) => pattern.test(q))?.[0] ?? 'other';
}

async function sendChatMessage(text, { retry = false } = {}) {
    if (!text || isSending) return;

    setChatStarted(true);
    if (!retry) {
        appendMessage('user', text);
        const topic = chatTopic(text);
        trackEvent(`chat-topic/${topic}`, `AI twin question about: ${topic.replace(/-/g, ' ')}`);
    }
    chatInput.value = '';
    setChatBusy(true);

    const stream = { msgDiv: null };
    try {
        const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: text, history: chatHistory.slice(-MAX_HISTORY_MESSAGES), stream: true })
        });

        // Errors caught before the model runs (rate limit, bad input, not configured)
        // come back as plain JSON, as do replies from a server that doesn't stream.
        const streaming = res.ok && res.body && (res.headers.get('content-type') || '').includes('ndjson');
        const result = streaming
            ? await readReplyStream(res, stream)
            : await res.json().then(data => res.ok && data.reply ? data : { error: data.reply || "Sorry, I couldn't process that." }, () => ({ error: "Sorry, I couldn't process that." }));

        setChatBusy(false);
        if (result.reply) {
            trackEvent('chat-message', 'Asked the AI twin a question');
            if (stream.msgDiv) {
                renderAiMessage(stream.msgDiv, result.reply);
                lucide.createIcons({ root: stream.msgDiv });
            } else {
                appendMessage('ai', result.reply);
            }
            // Only successful exchanges become context for follow-up questions. The server
            // signs each reply and ignores history turns without a valid signature.
            if (result.sig) chatHistory.push({ role: 'user', content: text }, { role: 'assistant', content: result.reply, sig: result.sig });
        } else {
            stream.msgDiv?.remove();
            appendMessage('ai', result.error, { error: true, retryText: streaming || res.status >= 500 || res.status === 429 ? text : null });
        }
    } catch (err) {
        setChatBusy(false);
        stream.msgDiv?.remove();
        appendMessage('ai', "I couldn't reach the server. Check your connection and try again.", { error: true, retryText: text });
    }
}

// Reads the server's newline-delimited JSON stream ({delta} pieces, then {done, sig} or
// {error}) and shows the reply as it arrives. The bubble is created on the first piece,
// replacing the typing dots, and stored in `stream.msgDiv` so the caller can finish it.
async function readReplyStream(res, stream) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let reply = '';
    let bubble = null;
    let frame = 0;

    // Re-render at most once per frame; markdown is re-parsed from the full text each time.
    const render = () => {
        frame = 0;
        const nearBottom = chatMessages.scrollHeight - chatMessages.scrollTop - chatMessages.clientHeight < 80;
        bubble.innerHTML = formatMarkdown(reply);
        if (nearBottom) chatMessages.scrollTop = chatMessages.scrollHeight;
    };

    try {
        for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });

            let newline;
            while ((newline = buffer.indexOf('\n')) >= 0) {
                const line = buffer.slice(0, newline).trim();
                buffer = buffer.slice(newline + 1);
                if (!line) continue;
                const event = JSON.parse(line);

                if (event.delta) {
                    reply += event.delta;
                    if (!stream.msgDiv) {
                        document.getElementById('ai-typing-indicator')?.remove();
                        stream.msgDiv = appendMessage('ai', '', { pending: true });
                        bubble = stream.msgDiv.querySelector('.chat-bubble');
                    }
                    if (!frame) frame = requestAnimationFrame(render);
                } else if (event.done) {
                    return { reply, sig: event.sig };
                } else if (event.error) {
                    return { error: event.error };
                }
            }
        }
        return { error: 'The reply was cut off. Please try again.' };
    } finally {
        cancelAnimationFrame(frame);
        reader.releaseLock();
    }
}

chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    sendChatMessage(chatInput.value.trim());
});

// ==========================================
// BUTTON ACTIONS
// ==========================================
// Buttons declare what they do with data attributes instead of inline onclick handlers,
// so the Content-Security-Policy can forbid inline scripts:
//   data-action="open-resume | close-resume | open-ai-twin"
//   data-copy="text to copy"  data-copy-message="toast text"
//   data-preset="question to send to the AI twin"
const buttonActions = {
    'open-resume': openResumeModal,
    'close-resume': closeResumeModal,
    'open-ai-twin': openAiTwin,
};

document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action], [data-copy], [data-preset]');
    if (!el) return;
    if (el.dataset.copy) copyToClipboard(el.dataset.copy, el.dataset.copyMessage);
    else if (el.dataset.preset) sendPresetQuery(el.dataset.preset);
    else buttonActions[el.dataset.action]?.();
});
