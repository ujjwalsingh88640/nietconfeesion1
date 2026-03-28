/**
 * CampusWhisper — script.js
 * Anonymous campus social platform
 * All data stored in localStorage · No backend required
 */

'use strict';

/* ═══════════════════════════════════════════════════════════════
   CONFIG
═══════════════════════════════════════════════════════════════ */
const SECTIONS = {
  academics: {
    title: 'Academics',
    icon: '📚',
    desc: 'Post doubts, share notes, ask anything. No judgment.',
    color: '#38bdf8',
    cls: 'sect-academics',
  },
  confessions: {
    title: 'Confessions',
    icon: '💌',
    desc: 'Your anonymous vault. Speak your heart.',
    color: '#e879f9',
    cls: 'sect-confessions',
  },
  lostandfound: {
    title: 'Lost & Found',
    icon: '🎒',
    desc: 'Help reunite lost items with their owners.',
    color: '#34d399',
    cls: 'sect-lostandfound',
  },
  buzz: {
    title: 'Campus Buzz',
    icon: '🎤',
    desc: 'Memes, opinions, announcements. The campus pulse.',
    color: '#fb923c',
    cls: 'sect-buzz',
  },
};

const AVATAR_COLORS = [
  '#7b5cf5','#e879f9','#38bdf8','#34d399',
  '#fb923c','#f43f5e','#a78bfa','#67e8f9',
];

let currentSection = null; // active section key
let currentCommentPostId = null; // post being commented on
let commentImageData = null; // base64 for pending comment image

/* ═══════════════════════════════════════════════════════════════
   LOCAL STORAGE HELPERS
═══════════════════════════════════════════════════════════════ */
function storageKey(section) {
  return `cw_posts_${section}`;
}
function commentsKey(postId) {
  return `cw_comments_${postId}`;
}

function getPosts(section) {
  try {
    return JSON.parse(localStorage.getItem(storageKey(section))) || [];
  } catch { return []; }
}

function savePosts(section, posts) {
  localStorage.setItem(storageKey(section), JSON.stringify(posts));
}

function getComments(postId) {
  try {
    return JSON.parse(localStorage.getItem(commentsKey(postId))) || [];
  } catch { return []; }
}

function saveComments(postId, comments) {
  localStorage.setItem(commentsKey(postId), JSON.stringify(comments));
}

function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/* ─ Stats ─ */
function updateStats() {
  let posts = 0, comments = 0;
  Object.keys(SECTIONS).forEach(s => {
    const ps = getPosts(s);
    posts += ps.length;
    ps.forEach(p => { comments += getComments(p.id).length; });
  });
  const pe = document.getElementById('statPosts');
  const ce = document.getElementById('statComments');
  if (pe) pe.textContent = posts;
  if (ce) ce.textContent = comments;
}

/* ═══════════════════════════════════════════════════════════════
   NAVIGATION
═══════════════════════════════════════════════════════════════ */
function showHome() {
  document.getElementById('homePage').classList.remove('hidden');
  document.getElementById('sectionPage').classList.add('hidden');
  document.getElementById('fab').classList.remove('visible');
  currentSection = null;
  updateStats();
}

function openSection(key) {
  if (!SECTIONS[key]) return;
  currentSection = key;
  const s = SECTIONS[key];

  // Update section hero
  const hero = document.getElementById('sectionHero');
  hero.className = `section-hero ${s.cls}`;
  document.getElementById('sectionIcon').textContent = s.icon;
  document.getElementById('sectionTitle').textContent = s.title;
  document.getElementById('sectionDesc').textContent = s.desc;

  // Show section page
  document.getElementById('homePage').classList.add('hidden');
  document.getElementById('sectionPage').classList.remove('hidden');

  // FAB
  setTimeout(() => document.getElementById('fab').classList.add('visible'), 200);

  renderPosts();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleMobileMenu() {
  const menu = document.getElementById('mobileMenu');
  menu.classList.toggle('open');
}

/* ═══════════════════════════════════════════════════════════════
   POST RENDERING
═══════════════════════════════════════════════════════════════ */
function renderPosts() {
  if (!currentSection) return;
  const posts = getPosts(currentSection);
  const container = document.getElementById('postsContainer');
  const empty = document.getElementById('emptyState');

  container.innerHTML = '';
  container.setAttribute('data-section', currentSection);

  if (posts.length === 0) {
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  // newest first
  [...posts].reverse().forEach(post => {
    container.appendChild(buildPostCard(post));
  });
}

function buildPostCard(post) {
  const comments = getComments(post.id);
  const card = document.createElement('div');
  card.className = 'post-card';
  card.setAttribute('data-id', post.id);

  const avatarColor = AVATAR_COLORS[hashStr(post.id) % AVATAR_COLORS.length];
  const authorLabel = post.author || 'Anonymous';
  const avatarChar = authorLabel[0].toUpperCase();

  // LnF special fields
  let lnfMeta = '';
  if (currentSection === 'lostandfound') {
    lnfMeta = `
      <div class="lnf-meta">
        ${post.itemName ? `<span class="lnf-badge">${escHtml(post.itemName)}</span>` : ''}
        ${post.location ? `<span class="lnf-badge loc">📍 ${escHtml(post.location)}</span>` : ''}
        ${post.contact ? `<span class="lnf-badge contact">📞 ${escHtml(post.contact)}</span>` : ''}
      </div>`;
  }

  // Image
  const imgHtml = post.image
    ? `<img class="post-img" src="${post.image}" alt="Post image" onclick="openLightbox('${post.image}')" loading="lazy"/>`
    : '';

  card.innerHTML = `
    <div class="post-header">
      <div class="post-author">
        <div class="avatar" style="background:${avatarColor}">${avatarChar}</div>
        <div class="post-author-info">
          <div class="author-name">${escHtml(authorLabel)}</div>
          <div class="post-time">${formatTime(post.ts)}</div>
        </div>
      </div>
    </div>
    ${lnfMeta}
    ${imgHtml}
    <div class="post-body">${escHtml(post.body)}</div>
    <div class="post-actions">
      <button class="action-btn ${post.liked ? 'liked' : ''}" onclick="toggleLike('${post.id}')">
        ${post.liked ? '❤️' : '🤍'} <span class="like-count">${post.likes || 0}</span>
      </button>
      <button class="action-btn" onclick="openCommentModal('${post.id}')">
        💬 <span>${comments.length} ${comments.length === 1 ? 'reply' : 'replies'}</span>
      </button>
      <button class="delete-btn" onclick="deletePost('${post.id}')" title="Delete post">🗑 Delete</button>
    </div>`;

  return card;
}

/* ═══════════════════════════════════════════════════════════════
   POST MODAL
═══════════════════════════════════════════════════════════════ */
let postImageData = null; // base64 for pending post image

function openPostModal() {
  if (!currentSection) return;
  postImageData = null;
  const s = SECTIONS[currentSection];
  document.getElementById('modalTitle').textContent = `${s.icon} New ${s.title} Post`;
  document.getElementById('modalBody').innerHTML = buildPostForm();
  document.getElementById('postModal').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closePostModal() {
  document.getElementById('postModal').classList.add('hidden');
  document.body.style.overflow = '';
  postImageData = null;
}

function buildPostForm() {
  const s = currentSection;
  let extra = '';

  if (s === 'lostandfound') {
    extra = `
      <div class="form-row">
        <div class="form-group">
          <label>Item Name *</label>
          <input type="text" id="pItemName" placeholder="e.g. Black Hoodie" maxlength="60"/>
        </div>
        <div class="form-group">
          <label>Location Found/Lost</label>
          <input type="text" id="pLocation" placeholder="e.g. Library 2nd floor" maxlength="80"/>
        </div>
      </div>
      <div class="form-group">
        <label>Contact (optional)</label>
        <input type="text" id="pContact" placeholder="Phone / insta / email" maxlength="80"/>
      </div>`;
  }

  return `
    ${extra}
    <div class="form-group">
      <label>${s === 'lostandfound' ? 'Description' : 'What\'s on your mind?'} *</label>
      <textarea id="pBody" rows="5" placeholder="${getPlaceholder(s)}" maxlength="1200"></textarea>
    </div>
    <div class="form-group">
      <label>Your Name (optional)</label>
      <input type="text" id="pAuthor" placeholder="Leave blank to stay anonymous" maxlength="40"/>
    </div>
    <div class="form-group">
      <label>Attach Image (optional)</label>
      <label for="pImage" class="img-upload-btn">📎 Choose Image</label>
      <input type="file" id="pImage" accept="image/*" onchange="previewPostImage(event)" style="display:none"/>
      <div id="postImagePreview" class="img-preview-wrap"></div>
    </div>
    <div class="modal-footer">
      <button class="btn-ghost" onclick="closePostModal()">Cancel</button>
      <button class="btn-primary" onclick="submitPost()">Post Anonymously ✦</button>
    </div>`;
}

function getPlaceholder(s) {
  const map = {
    academics:    'What subject? Describe your doubt clearly…',
    confessions:  'Start typing… it\'s just between you and campus.',
    lostandfound: 'Describe the item, when/where it was lost…',
    buzz:         'What\'s the buzz? Drop a meme, opinion, or update…',
  };
  return map[s] || 'Say something…';
}

function previewPostImage(e) {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 4 * 1024 * 1024) { showToast('Image must be under 4 MB', 'error'); return; }
  const reader = new FileReader();
  reader.onload = ev => {
    postImageData = ev.target.result;
    document.getElementById('postImagePreview').innerHTML =
      `<img src="${postImageData}" alt="Preview"/>
       <button class="remove-preview" onclick="clearPostImage()">✕</button>`;
  };
  reader.readAsDataURL(file);
}

function clearPostImage() {
  postImageData = null;
  document.getElementById('postImagePreview').innerHTML = '';
  document.getElementById('pImage').value = '';
}

function submitPost() {
  const body = (document.getElementById('pBody')?.value || '').trim();
  if (!body) { showToast('Please write something first!', 'error'); return; }

  const post = {
    id: genId(),
    section: currentSection,
    body,
    author: (document.getElementById('pAuthor')?.value || '').trim(),
    image: postImageData || null,
    ts: Date.now(),
    likes: 0,
    liked: false,
  };

  // LnF extras
  if (currentSection === 'lostandfound') {
    const itemName = (document.getElementById('pItemName')?.value || '').trim();
    if (!itemName) { showToast('Please enter the item name!', 'error'); return; }
    post.itemName = itemName;
    post.location = (document.getElementById('pLocation')?.value || '').trim();
    post.contact  = (document.getElementById('pContact')?.value || '').trim();
  }

  const posts = getPosts(currentSection);
  posts.push(post);
  savePosts(currentSection, posts);

  closePostModal();
  renderPosts();
  showToast('✦ Post shared anonymously!', 'success');
}

/* ═══════════════════════════════════════════════════════════════
   COMMENTS
═══════════════════════════════════════════════════════════════ */
function openCommentModal(postId) {
  currentCommentPostId = postId;
  commentImageData = null;

  // Build post preview
  const posts = getPosts(currentSection);
  const post = posts.find(p => p.id === postId);
  if (!post) return;

  document.getElementById('commentPostPreview').innerHTML =
    `<div class="comment-post-preview">
       <strong>${escHtml(post.author || 'Anonymous')} · ${formatTime(post.ts)}</strong>
       ${escHtml(post.body).slice(0, 220)}${post.body.length > 220 ? '…' : ''}
     </div>`;

  // Clear form
  const ct = document.getElementById('commentText');
  const cn = document.getElementById('commentName');
  const ci = document.getElementById('commentImage');
  if (ct) ct.value = '';
  if (cn) cn.value = '';
  if (ci) ci.value = '';
  document.getElementById('commentImagePreview').innerHTML = '';

  renderComments(postId);
  document.getElementById('commentModal').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeCommentModal() {
  document.getElementById('commentModal').classList.add('hidden');
  document.body.style.overflow = '';
  commentImageData = null;
}

function renderComments(postId) {
  const list = document.getElementById('commentsList');
  const comments = getComments(postId);
  if (comments.length === 0) {
    list.innerHTML = '<div class="no-comments">No replies yet. Be the first! 👇</div>';
    return;
  }
  list.innerHTML = '<div class="comments-list">' +
    comments.map(c => buildCommentHTML(c)).join('') +
    '</div>';
}

function buildCommentHTML(c) {
  const avatarColor = AVATAR_COLORS[hashStr(c.id) % AVATAR_COLORS.length];
  const authorLabel = c.author || 'Anonymous';
  const imgHtml = c.image
    ? `<img class="comment-img" src="${c.image}" alt="" onclick="openLightbox('${c.image}')" loading="lazy"/>`
    : '';
  return `
    <div class="comment-item">
      <div class="comment-avatar" style="background:${avatarColor}">${authorLabel[0].toUpperCase()}</div>
      <div class="comment-content">
        <div class="comment-author">${escHtml(authorLabel)}</div>
        <div class="comment-text">${escHtml(c.body)}</div>
        ${imgHtml}
        <div class="comment-time">${formatTime(c.ts)}</div>
      </div>
    </div>`;
}

function previewCommentImage(e) {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 4 * 1024 * 1024) { showToast('Image must be under 4 MB', 'error'); return; }
  const reader = new FileReader();
  reader.onload = ev => {
    commentImageData = ev.target.result;
    document.getElementById('commentImagePreview').innerHTML =
      `<img src="${commentImageData}" alt="Preview"/>
       <button class="remove-preview" onclick="clearCommentImage()">✕</button>`;
  };
  reader.readAsDataURL(file);
}

function clearCommentImage() {
  commentImageData = null;
  document.getElementById('commentImagePreview').innerHTML = '';
  document.getElementById('commentImage').value = '';
}

function submitComment() {
  const body = (document.getElementById('commentText')?.value || '').trim();
  if (!body) { showToast('Write something to reply!', 'error'); return; }

  const comment = {
    id: genId(),
    postId: currentCommentPostId,
    body,
    author: (document.getElementById('commentName')?.value || '').trim(),
    image: commentImageData || null,
    ts: Date.now(),
  };

  const comments = getComments(currentCommentPostId);
  comments.push(comment);
  saveComments(currentCommentPostId, comments);

  // Reset form
  document.getElementById('commentText').value = '';
  document.getElementById('commentName').value = '';
  document.getElementById('commentImagePreview').innerHTML = '';
  commentImageData = null;

  renderComments(currentCommentPostId);
  renderPosts(); // refresh reply count
  showToast('Reply posted!', 'success');
}

/* ═══════════════════════════════════════════════════════════════
   LIKE / DELETE
═══════════════════════════════════════════════════════════════ */
function toggleLike(postId) {
  const posts = getPosts(currentSection);
  const idx = posts.findIndex(p => p.id === postId);
  if (idx === -1) return;
  posts[idx].liked = !posts[idx].liked;
  posts[idx].likes = Math.max(0, (posts[idx].likes || 0) + (posts[idx].liked ? 1 : -1));
  savePosts(currentSection, posts);
  // Update just the card UI (no full re-render to avoid flicker)
  const card = document.querySelector(`.post-card[data-id="${postId}"]`);
  if (card) {
    const btn = card.querySelector('.action-btn');
    if (btn) {
      btn.className = `action-btn ${posts[idx].liked ? 'liked' : ''}`;
      btn.innerHTML = `${posts[idx].liked ? '❤️' : '🤍'} <span class="like-count">${posts[idx].likes}</span>`;
    }
  }
}

function deletePost(postId) {
  if (!confirm('Delete this post? This cannot be undone.')) return;
  let posts = getPosts(currentSection);
  posts = posts.filter(p => p.id !== postId);
  savePosts(currentSection, posts);
  localStorage.removeItem(commentsKey(postId));
  renderPosts();
  showToast('Post deleted.', 'success');
}

/* ═══════════════════════════════════════════════════════════════
   LIGHTBOX
═══════════════════════════════════════════════════════════════ */
function openLightbox(src) {
  document.getElementById('lightboxImg').src = src;
  document.getElementById('lightbox').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}
function closeLightbox() {
  document.getElementById('lightbox').classList.add('hidden');
  document.body.style.overflow = '';
}

/* ═══════════════════════════════════════════════════════════════
   MODAL OVERLAY CLICK
═══════════════════════════════════════════════════════════════ */
function handleOverlayClick(e, modalId) {
  if (e.target.id === modalId) {
    if (modalId === 'postModal') closePostModal();
    else if (modalId === 'commentModal') closeCommentModal();
  }
}

/* ═══════════════════════════════════════════════════════════════
   TOAST
═══════════════════════════════════════════════════════════════ */
let toastTimer = null;
function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.classList.remove('show'); }, 3000);
}

/* ═══════════════════════════════════════════════════════════════
   UTILITIES
═══════════════════════════════════════════════════════════════ */
function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatTime(ts) {
  const diff = Date.now() - ts;
  const s = Math.floor(diff / 1000);
  if (s < 5)  return 'just now';
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7)  return `${d}d ago`;
  return new Date(ts).toLocaleDateString('en-IN', { day:'numeric', month:'short' });
}

function hashStr(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

/* ═══════════════════════════════════════════════════════════════
   NAVBAR SCROLL EFFECT
═══════════════════════════════════════════════════════════════ */
window.addEventListener('scroll', () => {
  const nav = document.getElementById('navbar');
  if (window.scrollY > 20) nav.classList.add('scrolled');
  else nav.classList.remove('scrolled');
}, { passive: true });

/* ═══════════════════════════════════════════════════════════════
   SCROLL REVEAL (home page cards)
═══════════════════════════════════════════════════════════════ */
function initReveal() {
  const els = document.querySelectorAll('.reveal');
  const obs = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('revealed'); obs.unobserve(e.target); }
    });
  }, { threshold: 0.12 });
  els.forEach(el => obs.observe(el));
}

/* ═══════════════════════════════════════════════════════════════
   KEYBOARD SHORTCUTS
═══════════════════════════════════════════════════════════════ */
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closePostModal();
    closeCommentModal();
    closeLightbox();
  }
  // Ctrl/Cmd + Enter to submit
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    if (!document.getElementById('postModal').classList.contains('hidden')) submitPost();
    else if (!document.getElementById('commentModal').classList.contains('hidden')) submitComment();
  }
});

/* ═══════════════════════════════════════════════════════════════
   DEMO SEED DATA
   Populates the app with sample posts on first load
═══════════════════════════════════════════════════════════════ */
function seedDemoData() {
  const seeded = localStorage.getItem('cw_seeded_v3');
  if (seeded) return;

  const seed = [
    {
      section: 'academics',
      posts: [
        { body: "Can someone share notes for Thermodynamics Unit 3? Prof rushed through it and I'm completely lost before the exam 😭", author: 'Priya R.', ts: Date.now() - 7200000 },
        { body: "What's the best way to prepare for DSA interviews while keeping up with college coursework? Any tips from seniors?", author: '', ts: Date.now() - 3600000 },
        { body: "Study group for DBMS exam this Friday? Library reading room at 6 PM. Drop a reply if you're in!", author: 'Arjun', ts: Date.now() - 1800000 },
      ]
    },
    {
      section: 'confessions',
      posts: [
        { body: "I've been sitting next to the same person in Signals & Systems for two months. Every time they smile at me I forget everything. I don't even know their name.", author: '', ts: Date.now() - 86400000 },
        { body: "I failed my mid-sems and told my parents I passed. The guilt is eating me alive. I don't know how to fix this.", author: '', ts: Date.now() - 43200000 },
        { body: "I genuinely think I chose the wrong branch. Every day I wonder what life would look like if I'd picked CS instead of Mech. Three years in. Too late?", author: '', ts: Date.now() - 21600000 },
      ]
    },
    {
      section: 'lostandfound',
      posts: [
        { body: "Lost my student ID card somewhere between the canteen and Block C. It has my photo on it. Please ping me if you find it!", author: 'Shreya', itemName: 'Student ID Card', location: 'Canteen / Block C', contact: '@shreya_campus', ts: Date.now() - 5400000 },
        { body: "Found a black wallet near the football ground. Has some cash and cards inside. DM me to identify and claim!", author: '', itemName: 'Black Wallet', location: 'Football Ground', contact: '', ts: Date.now() - 10800000 },
        { body: "Lost my grey JBL earbuds case (no earbuds, just the case 😅) near the 2nd floor washroom in the main building.", author: 'Karan', itemName: 'JBL Earbuds Case', location: 'Main Building 2F', contact: '', ts: Date.now() - 900000 },
      ]
    },
    {
      section: 'buzz',
      posts: [
        { body: "The canteen chai has been on a different level this week. Someone needs to give that uncle a raise 🫡☕", author: '', ts: Date.now() - 3000000, likes: 42 },
        { body: "Hot take: 8 AM classes should be illegal. No functional human being should be expected to process Laplace transforms before the sun fully rises.", author: '', ts: Date.now() - 7200000, likes: 127 },
        { body: "PSA: The Wi-Fi password in the new seminar hall is 'campus@2025'. You're welcome. 🙏", author: 'A Friend', ts: Date.now() - 14400000, likes: 89 },
      ]
    },
  ];

  seed.forEach(({ section, posts }) => {
    const stored = [];
    posts.forEach(p => {
      stored.push({ id: genId(), section, likes: Math.floor(Math.random() * 30), liked: false, image: null, ...p });
    });
    savePosts(section, stored);
  });

  localStorage.setItem('cw_seeded_v3', '1');
}

/* ═══════════════════════════════════════════════════════════════
   INIT
═══════════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  seedDemoData();
  updateStats();
  initReveal();
});
