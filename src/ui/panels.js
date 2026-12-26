import { portfolio } from '../data/portfolio.js';

const ORDER = ['intro', 'about', 'projects', 'experience', 'skills', 'certifications', 'contact'];

const sectionMeta = {
  intro: { index: '00 / 06', kicker: 'THE SKY BALLOON', title: 'Prince Vyas', subtitle: 'A floating sakura sanctuary built from curiosity, engineering, and quiet craft.' },
  about: { index: '01 / 06', kicker: 'THE TORII GATE', title: 'A little about me', subtitle: 'Curiosity first. Honest engineering, always.' },
  projects: { index: '02 / 06', kicker: 'THE TWISTED BLADE', title: 'Projects & Case Studies', subtitle: 'Select any build below to inspect full architecture, metrics, screenshots, and links.' },
  experience: { index: '03 / 06', kicker: 'THE WATERFALL PATH', title: 'The journey so far', subtitle: 'Academic path, competitions, and shipped milestones.' },
  skills: { index: '04 / 06', kicker: 'THE PAGODA', title: 'My toolkit', subtitle: 'Foundations practiced daily alongside the frontiers I am exploring.' },
  certifications: { index: '05 / 06', kicker: 'THE EMA SHRINE', title: 'Learning milestones', subtitle: '10 verified programmes, certifications, and achievements.' },
  contact: { index: '06 / 06', kicker: 'THE TIMBER BRIDGE', title: 'Let’s make something', subtitle: 'Open to internships, collaborations, and conversations about software.' }
};

const esc = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

function introContent() {
  return `
    <div class="story-card story-card-wide">
      <div class="story-portrait-row">
        <img src="${esc(portfolio.photo)}" alt="${esc(portfolio.name)}" class="story-portrait" />
        <div>
          <p class="story-lead-sm">${esc(portfolio.role)}</p>
          <p class="story-lead-dim">${esc(portfolio.location)}</p>
        </div>
      </div>
      <p>${esc(portfolio.intro)}</p>
      <div class="story-facts">
        <div><small>INSTITUTION</small><b>MMCOE, Pune</b></div>
        <div><small>DEGREE</small><b>B.Tech CS (2024–28)</b></div>
        <div><small>SHIPPED</small><b>${portfolio.projects.length} Projects · ${portfolio.certifications.length} Certs</b></div>
        <div><small>GITHUB</small><b>@princevyas01</b></div>
      </div>
      <div class="story-links">
        <a class="story-inline-link" href="${esc(portfolio.linkedin)}" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>
        <a class="story-inline-link" href="${esc(portfolio.github)}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
        <a class="story-inline-link" href="mailto:${esc(portfolio.email)}">Email ↗</a>
      </div>
      <p class="story-note">Click any glowing pearl point across the island — or step using ‹ › above — to travel there and open its details.</p>
    </div>
  `;
}

function aboutContent() {
  return `
    <div class="story-card story-card-wide">
      <div class="story-portrait-row">
        <img src="${esc(portfolio.photo)}" alt="${esc(portfolio.name)}" class="story-portrait" />
        <div>
          <p class="story-lead-sm">${esc(portfolio.degree)}</p>
          <p class="story-lead-dim">${esc(portfolio.location)}</p>
        </div>
      </div>
      ${portfolio.aboutParagraphs.map((para) => `<p>${esc(para)}</p>`).join('')}
      <div class="story-facts">
        ${portfolio.highlights.map((h) => `<div><small>${esc(h.label.toUpperCase())}</small><b>${esc(h.value)}</b></div>`).join('')}
      </div>
      <p class="story-inline-tags"><strong>Languages:</strong> ${portfolio.languages.map((l) => `${esc(l.name)} (${esc(l.level)})`).join(' · ')}</p>
      <p class="story-note">Strengths: ${portfolio.strengths.map((s) => esc(s)).join(' · ')}</p>
    </div>
  `;
}

function projectsListHTML() {
  return `<div class="story-projects-grid">${portfolio.projects.map((p) => `
    <article class="story-entry story-entry-clickable" data-open-project="${esc(p.slug)}" role="button" tabindex="0" aria-label="Open full details for ${esc(p.title)}">
      <div class="story-entry-meta">
        <span>Project ${esc(p.number)} · ${esc(p.category)}</span>
        <span class="story-entry-status">${esc(p.status)}</span>
      </div>
      <h3>${esc(p.title)}</h3>
      <p>${esc(p.summary)}</p>
      <div class="story-inline-tags">${p.tags.map((t) => esc(t)).join(' · ')}</div>
      <div class="story-entry-foot">
        <span class="story-inline-link">Full details &amp; gallery →</span>
        ${p.url ? `<a class="story-quiet-link" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer" data-stop-prop>GitHub ↗</a>` : ''}
        ${p.liveUrl ? `<a class="story-quiet-link" href="${esc(p.liveUrl)}" target="_blank" rel="noopener noreferrer" data-stop-prop>Live ↗</a>` : ''}
      </div>
    </article>
  `).join('')}</div>`;
}

function projectDetailHTML(p) {
  return `
    <div class="story-card story-card-wide">
      <button type="button" class="story-back-sub" id="story-project-list-back">← All ${portfolio.projects.length} projects</button>
      <div class="story-entry-meta" style="margin-top:10px">
        <span>${esc(p.number)} · ${esc(p.category)} · ${esc(p.year)}</span>
        <span class="story-entry-status">${esc(p.status)}</span>
      </div>
      <h3 class="story-case-title">${esc(p.title)}</h3>
      <p class="story-entry-sub">${esc(p.role)}</p>
      <div class="story-links" style="margin:14px 0 18px">
        ${p.url ? `<a class="story-inline-link" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">View GitHub Repo ↗</a>` : ''}
        ${p.liveUrl ? `<a class="story-inline-link" href="${esc(p.liveUrl)}" target="_blank" rel="noopener noreferrer">Open Live Demo ↗</a>` : ''}
      </div>
      ${p.metrics?.length ? `<div class="story-facts">${p.metrics.map((mItem) => `<div><small>${esc(mItem.label.toUpperCase())}</small><b>${esc(mItem.value)}</b></div>`).join('')}</div>` : ''}
      ${p.gallery?.length ? `<div class="story-gallery story-gallery-top">${p.gallery.map((g) => `<figure><img src="${esc(g.src)}" alt="${esc(g.caption)}" decoding="async" /><figcaption>${esc(g.caption)}</figcaption></figure>`).join('')}</div>` : ''}
      <div class="story-group"><h3>CONTEXT &amp; OWNERSHIP</h3><p class="story-case-p">${esc(p.context)}</p></div>
      <div class="story-group"><h3>CONSTRAINTS &amp; ENGINEERING</h3><p class="story-case-p">${esc(p.process)}</p></div>
      <div class="story-group"><h3>IMPACT &amp; RESULTS</h3><p class="story-case-p">${esc(p.impact)}</p></div>
      ${(p.detailSections || []).map((sec) => `
        <div class="story-group">
          <h3>${esc(sec.heading)}</h3>
          ${sec.rows?.length ? `<div class="story-spec-table">${sec.rows.map((r) => `<div class="story-spec-row"><span class="story-spec-label">${esc(r.label)}</span><span class="story-spec-val">${esc(r.value)}</span></div>`).join('')}</div>` : ''}
          ${sec.items?.length ? `<ul class="story-detail-list">${sec.items.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>` : ''}
          ${sec.note ? `<p class="story-note">${esc(sec.note)}</p>` : ''}
        </div>
      `).join('')}
      <div class="story-inline-tags" style="margin:16px 0">${p.tags.map((t) => esc(t)).join(' · ')}</div>
    </div>
  `;
}

function experienceContent() {
  return `<div class="story-stack-grid">${portfolio.experience.map((item) => `
    <article class="story-entry story-card">
      <div class="story-entry-meta"><span>${esc(item.date)}</span><span class="story-entry-status">${esc(item.org)}</span></div>
      <h3>${esc(item.title)}</h3>
      <p>${esc(item.detail)}</p>
    </article>
  `).join('')}</div>`;
}

function skillsContent() {
  return `<div class="story-projects-grid">${portfolio.skills.map((group) => `
    <section class="story-card story-skill-card">
      <h3>${esc(group.group)}</h3>
      <p>${group.items.map((item) => esc(item)).join('  ·  ')}</p>
    </section>
  `).join('')}</div><p class="story-note">No arbitrary percentage bars — every tool here powers shipped projects or active exploration.</p>`;
}

function certificationsContent() {
  return `<div class="story-certs-grid">${portfolio.certifications.map((item, idx) => `
    <article class="story-entry story-entry-clickable" data-open-cert="${idx}" role="button" tabindex="0">
      <div class="story-entry-meta">
        <span>${esc(item.issuer)}</span>
        <span class="story-entry-status">${esc(item.year)}</span>
      </div>
      <h3>${esc(item.name)}</h3>
      <p>${esc(item.summary)}</p>
      <div class="story-entry-foot">
        <span class="story-inline-link">Preview certificate →</span>
        ${item.verifyUrl ? `<a class="story-quiet-link" href="${esc(item.verifyUrl)}" target="_blank" rel="noopener noreferrer" data-stop-prop>Verify ↗</a>` : ''}
      </div>
    </article>
  `).join('')}</div>`;
}

function certDetailHTML(c) {
  return `
    <div class="story-card story-card-wide">
      <button type="button" class="story-back-sub" id="story-cert-list-back">← All ${portfolio.certifications.length} credentials</button>
      <div class="story-entry-meta" style="margin-top:10px"><span>${esc(c.issuer)}</span><span class="story-entry-status">${esc(c.year)}</span></div>
      <h3 class="story-case-title">${esc(c.name)}</h3>
      <p>${esc(c.summary)}</p>
      ${c.credentialId ? `<p class="story-inline-tags">Credential ID: ${esc(c.credentialId)}</p>` : ''}
      ${c.verifyUrl ? `<div class="story-links" style="margin:12px 0 18px"><a class="story-inline-link" href="${esc(c.verifyUrl)}" target="_blank" rel="noopener noreferrer">Verify online ↗</a></div>` : ''}
      <div class="story-gallery"><figure><img src="${esc(c.image)}" alt="${esc(c.name)}" /></figure></div>
    </div>
  `;
}

function contactContent() {
  return `
    <div class="story-contact-grid">
      <div class="story-card story-contact-info">
        <p>${esc(portfolio.availability)}</p>
        <div class="story-links">
          <a class="story-inline-link" href="mailto:${esc(portfolio.email)}">${esc(portfolio.email)} ↗</a>
          <button type="button" id="story-copy-email" class="story-copy-btn">Copy Email</button>
          <a class="story-inline-link" href="${esc(portfolio.linkedin)}" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>
          <a class="story-inline-link" href="${esc(portfolio.github)}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
          <a class="story-inline-link" href="${esc(portfolio.portfolioRepo)}" target="_blank" rel="noopener noreferrer">Portfolio Repo ↗</a>
        </div>
        <p class="story-note">Based in ${esc(portfolio.location)}. Send a direct message using the form — powered by the exact same Web3Forms workflow as the main portfolio.</p>
      </div>
      <form id="story-contact-form" class="story-card story-form" novalidate>
        <input type="checkbox" name="botcheck" style="display:none" tabindex="-1" autocomplete="off" />
        <label class="story-field">
          <span>NAME</span>
          <input type="text" name="name" placeholder="Your name" required />
        </label>
        <label class="story-field">
          <span>EMAIL</span>
          <input type="email" name="email" placeholder="you@example.com" required />
        </label>
        <label class="story-field">
          <span>MESSAGE</span>
          <textarea name="message" rows="4" placeholder="Tell me about the role, project, or idea..." required></textarea>
        </label>
        <button type="submit" class="story-submit-btn" id="story-contact-submit">Send Message →</button>
        <p class="story-form-status" id="story-form-status" role="alert" aria-live="polite"></p>
      </form>
    </div>
  `;
}

const contentBuilders = {
  intro: introContent,
  about: aboutContent,
  projects: projectsListHTML,
  experience: experienceContent,
  skills: skillsContent,
  certifications: certificationsContent,
  contact: contactContent
};

export function createPanelController({ onNavigate, onClose, onRouteChange } = {}) {
  const view = document.getElementById('story-view');
  const backButton = document.getElementById('story-back');
  const prevButton = document.getElementById('story-prev');
  const nextButton = document.getElementById('story-next');
  const kicker = document.getElementById('story-kicker');
  const index = document.getElementById('story-index');
  const title = document.getElementById('story-title');
  const subtitle = document.getElementById('story-subtitle');
  const content = document.getElementById('story-content');
  let active = null;

  function showProjectDetail(slug, { syncUrl = true } = {}) {
    const p = portfolio.projects.find((item) => item.slug === slug);
    if (!p) return false;
    content.innerHTML = projectDetailHTML(p);
    content.parentElement.scrollTop = 0;
    content.querySelector('#story-project-list-back')?.addEventListener('click', () => {
      content.innerHTML = projectsListHTML();
      content.parentElement.scrollTop = 0;
      wireDynamicHandlers();
      onRouteChange?.('projects', null, { push: true });
    });
    if (syncUrl) onRouteChange?.('projects', p.slug, { push: true });
    return true;
  }

  function showCertDetail(certIdx, { syncUrl = true } = {}) {
    const idx = Number(certIdx);
    const c = Number.isInteger(idx) ? portfolio.certifications[idx] : null;
    if (!c) return false;
    content.innerHTML = certDetailHTML(c);
    content.parentElement.scrollTop = 0;
    content.querySelector('#story-cert-list-back')?.addEventListener('click', () => {
      content.innerHTML = certificationsContent();
      content.parentElement.scrollTop = 0;
      wireDynamicHandlers();
      onRouteChange?.('certifications', null, { push: true });
    });
    if (syncUrl) onRouteChange?.('certifications', String(idx), { push: true });
    return true;
  }

  function wireDynamicHandlers() {
    content.querySelectorAll('[data-stop-prop]').forEach((a) => {
      a.addEventListener('click', (e) => e.stopPropagation());
    });
    content.querySelectorAll('[data-open-project]').forEach((card) => {
      const openCase = () => showProjectDetail(card.dataset.openProject, { syncUrl: true });
      card.addEventListener('click', openCase);
      card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCase(); } });
    });
    content.querySelectorAll('[data-open-cert]').forEach((card) => {
      const openCert = () => showCertDetail(card.dataset.openCert, { syncUrl: true });
      card.addEventListener('click', openCert);
      card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCert(); } });
    });
    content.querySelector('#story-copy-email')?.addEventListener('click', async (e) => {
      try {
        await navigator.clipboard.writeText(portfolio.email);
        e.target.textContent = 'Copied!';
        window.setTimeout(() => { e.target.textContent = 'Copy Email'; }, 1600);
      } catch {
        e.target.textContent = portfolio.email;
      }
    });
    const form = content.querySelector('#story-contact-form');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const statusEl = content.querySelector('#story-form-status');
        const submitBtn = content.querySelector('#story-contact-submit');
        if (form.botcheck?.checked) {
          statusEl.textContent = 'Message sent successfully.';
          statusEl.dataset.state = 'ok';
          form.reset();
          return;
        }
        const name = form.name.value.trim();
        const email = form.email.value.trim();
        const message = form.message.value.trim();
        if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !message) {
          statusEl.textContent = 'Please enter your name, a valid email address, and a message.';
          statusEl.dataset.state = 'err';
          return;
        }
        const accessKey = import.meta.env.VITE_WEB3FORMS_ACCESS_KEY;
        if (!accessKey || accessKey === 'your_access_key_here') {
          statusEl.textContent = 'Web3Forms key not found in this local build. Add VITE_WEB3FORMS_ACCESS_KEY to .env and rebuild, or email princevyas13456@gmail.com directly.';
          statusEl.dataset.state = 'err';
          return;
        }
        submitBtn.disabled = true;
        submitBtn.textContent = 'Sending...';
        statusEl.textContent = '';
        try {
          const response = await fetch('https://api.web3forms.com/submit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
              access_key: accessKey,
              name,
              email,
              message,
              subject: `New Portfolio Contact Form Message from ${name}`,
              from_name: 'Prince Vyas Portfolio'
            })
          });
          const result = await response.json();
          if (response.ok && result.success) {
            statusEl.textContent = 'Message sent successfully — thank you for reaching out!';
            statusEl.dataset.state = 'ok';
            form.reset();
          } else {
            statusEl.textContent = result.message || 'Submission failed. Please try again or email directly.';
            statusEl.dataset.state = 'err';
          }
        } catch {
          statusEl.textContent = 'Network error. Please try again later or email directly.';
          statusEl.dataset.state = 'err';
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Send Message →';
        }
      });
    }
  }

  function close({ notify = true } = {}) {
    if (!active) return;
    active = null;
    view.classList.remove('is-open');
    view.setAttribute('aria-hidden', 'true');
    if (notify) onClose?.();
  }

  function open(key, { projectSlug = null, certIndex = null, syncUrl = true } = {}) {
    const meta = sectionMeta[key];
    const builder = contentBuilders[key];
    if (!meta || !builder) return;
    active = key;
    kicker.textContent = meta.kicker;
    index.textContent = meta.index;
    title.textContent = meta.title;
    subtitle.textContent = meta.subtitle;
    content.innerHTML = builder();
    content.parentElement.scrollTop = 0;
    wireDynamicHandlers();
    let activeSub = null;
    if (key === 'projects' && projectSlug && showProjectDetail(projectSlug, { syncUrl: false })) {
      activeSub = projectSlug;
    } else if (key === 'certifications' && certIndex !== null && certIndex !== undefined && showCertDetail(certIndex, { syncUrl: false })) {
      activeSub = String(certIndex);
    }
    view.classList.add('is-open');
    view.setAttribute('aria-hidden', 'false');
    if (syncUrl) onRouteChange?.(key, activeSub, { push: true });
  }

  function step(delta) {
    const idx = active ? ORDER.indexOf(active) : 0;
    const nextKey = ORDER[(idx + delta + ORDER.length) % ORDER.length];
    onNavigate?.(nextKey);
  }

  backButton.addEventListener('click', () => close({ notify: true }));
  prevButton.addEventListener('click', () => step(-1));
  nextButton.addEventListener('click', () => step(1));

  // Clicking empty backdrop outside the cards hides the cards while staying right at the zoomed landmark!
  view.addEventListener('click', (event) => {
    if (event.target === view) close({ notify: false });
  });

  window.addEventListener('keydown', (event) => {
    if (!active) return;
    if (event.key === 'Escape') close({ notify: true });
  });

  return { open, close, get active() { return active; } };
}
