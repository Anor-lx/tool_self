// ===== DATA =====
const CAT_COLORS = [
  '#7c6af7','#4ade9a','#f87171','#fbbf24',
  '#38bdf8','#fb7185','#a3e635','#fb923c'
];

const DEFAULT_CATEGORIES = [
  { id: 'cat_1', name: '写作助手', color: '#7c6af7' },
  { id: 'cat_2', name: '代码开发', color: '#4ade9a' },
  { id: 'cat_3', name: '角色扮演', color: '#f87171' },
  { id: 'cat_4', name: '分析总结', color: '#fbbf24' },
];

const DEFAULT_PROMPTS = [
  {
    id: 'p1', title: '润色文章',
    content: '请帮我润色以下文章，保持原意的同时让语言更加流畅自然，适当调整句子结构，使文章更具感染力：\n\n[在此粘贴文章]',
    categoryId: 'cat_1'
  },
  {
    id: 'p2', title: '代码审查',
    content: '请对以下代码进行详细审查，找出潜在的 bug、性能问题、安全隐患，并给出改进建议：\n\n```\n[在此粘贴代码]\n```',
    categoryId: 'cat_2'
  },
  {
    id: 'p3', title: '专业顾问',
    content: '你是一位经验丰富的专业顾问，拥有多年行业经验。请用专业、务实的角度回答我的问题，如有必要请提供具体的建议和可操作的步骤。',
    categoryId: 'cat_3'
  },
];

let state = {
  prompts: [],
  categories: [],
  activeTab: 'all',
  searchQuery: '',
  editingId: null,
};

// ===== STORAGE =====
function load(cb) {
  chrome.storage.local.get(['prompts', 'categories'], (data) => {
    state.categories = data.categories?.length ? data.categories : [...DEFAULT_CATEGORIES];
    state.prompts = data.prompts?.length ? data.prompts : [...DEFAULT_PROMPTS];
    cb();
  });
}

function save() {
  chrome.storage.local.set({ prompts: state.prompts, categories: state.categories });
}

// ===== HELPERS =====
function genId() {
  return 'id_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
}

function getCat(id) {
  return state.categories.find(c => c.id === id);
}

function showToast(msg, color = '#4ade9a') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.style.color = color;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2000);
}

// ===== RENDER =====
function getFilteredPrompts() {
  let list = state.prompts;
  if (state.activeTab !== 'all') {
    list = list.filter(p => p.categoryId === state.activeTab);
  }
  if (state.searchQuery) {
    const q = state.searchQuery.toLowerCase();
    list = list.filter(p =>
      p.title.toLowerCase().includes(q) ||
      p.content.toLowerCase().includes(q)
    );
  }
  return list;
}

function renderTabs() {
  const container = document.getElementById('tabs');
  const all = state.prompts.length;

  let html = `<div class="tab ${state.activeTab === 'all' ? 'active' : ''}" data-tab="all">
    全部 <span class="count">${all}</span>
  </div>`;

  for (const cat of state.categories) {
    const cnt = state.prompts.filter(p => p.categoryId === cat.id).length;
    html += `<div class="tab ${state.activeTab === cat.id ? 'active' : ''}" data-tab="${cat.id}">
      ${cat.name} <span class="count">${cnt}</span>
    </div>`;
  }

  container.innerHTML = html;

  container.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      state.activeTab = tab.dataset.tab;
      renderTabs();
      renderPrompts();
    });
  });
}

function renderPrompts() {
  const container = document.getElementById('promptList');
  const list = getFilteredPrompts();

  if (!list.length) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📭</div>
        <div class="empty-title">${state.searchQuery ? '没有匹配的提示词' : '还没有提示词'}</div>
        <div class="empty-sub">${state.searchQuery ? '换个关键词试试' : '点击右上角 ＋ 按钮\n添加你的第一个提示词'}</div>
      </div>`;
    return;
  }

  container.innerHTML = list.map(p => {
    const cat = getCat(p.categoryId);
    const color = cat?.color || '#7c6af7';
    const catName = cat?.name || '未分类';
    const preview = p.content.replace(/\n/g, ' ').trim();
    return `
      <div class="prompt-card" data-id="${p.id}" style="--card-color: ${color}">
        <div class="card-top">
          <div class="card-title">${escHtml(p.title)}</div>
          <div class="card-actions">
            <button class="card-action-btn edit-btn" data-id="${p.id}" title="编辑">✏️</button>
            <button class="card-action-btn delete card-action-btn" data-id="${p.id}" title="删除">🗑</button>
          </div>
        </div>
        <div class="card-preview">${escHtml(preview)}</div>
        <div class="card-footer">
          <span class="card-tag" style="color:${color}; border-color:${color}33; background:${color}18">${escHtml(catName)}</span>
          <span class="copy-hint">点击复制并插入</span>
        </div>
      </div>`;
  }).join('');

  // events
  container.querySelectorAll('.prompt-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('.card-action-btn')) return;
      const id = card.dataset.id;
      const p = state.prompts.find(x => x.id === id);
      if (p) copyAndInsert(p.content);
    });
  });

  container.querySelectorAll('.edit-btn').forEach(btn => {
    btn.addEventListener('click', () => openEdit(btn.dataset.id));
  });

  container.querySelectorAll('.card-action-btn.delete').forEach(btn => {
    btn.addEventListener('click', () => deletePrompt(btn.dataset.id));
  });
}

function escHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ===== CATEGORY SELECT =====
function renderCategorySelect() {
  const sel = document.getElementById('promptCategory');
  sel.innerHTML = state.categories.map(c =>
    `<option value="${c.id}">${c.name}</option>`
  ).join('');
}

// ===== COPY & INSERT =====
function copyAndInsert(content) {
  navigator.clipboard.writeText(content).then(() => {
    showToast('✓ 已复制到剪贴板！');
    // Try to insert into active tab's focused input
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.scripting.executeScript({
          target: { tabId: tabs[0].id },
          func: insertTextIntoFocused,
          args: [content]
        }).catch(() => {});
      }
    });
  }).catch(() => {
    showToast('复制失败', '#f87171');
  });
}

function insertTextIntoFocused(text) {
  const el = document.activeElement;
  if (!el) return;

  const tag = el.tagName.toLowerCase();
  const isEditable = tag === 'input' || tag === 'textarea' || el.isContentEditable;

  if (tag === 'input' || tag === 'textarea') {
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const val = el.value;
    el.value = val.slice(0, start) + text + val.slice(end);
    el.selectionStart = el.selectionEnd = start + text.length;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  } else if (el.isContentEditable) {
    document.execCommand('insertText', false, text);
  }
}

// ===== ADD / EDIT =====
function openAddForm(reset = true) {
  const form = document.getElementById('addForm');
  if (reset) {
    state.editingId = null;
    document.getElementById('promptTitle').value = '';
    document.getElementById('promptContent').value = '';
    renderCategorySelect();
  }
  form.classList.add('open');
  document.getElementById('promptTitle').focus();
}

function closeAddForm() {
  document.getElementById('addForm').classList.remove('open');
  state.editingId = null;
}

function openEdit(id) {
  const p = state.prompts.find(x => x.id === id);
  if (!p) return;
  state.editingId = id;
  renderCategorySelect();
  document.getElementById('promptTitle').value = p.title;
  document.getElementById('promptContent').value = p.content;
  document.getElementById('promptCategory').value = p.categoryId;
  openAddForm(false);
}

function savePrompt() {
  const title = document.getElementById('promptTitle').value.trim();
  const content = document.getElementById('promptContent').value.trim();
  const categoryId = document.getElementById('promptCategory').value;

  if (!title) { showToast('请填写标题', '#f87171'); return; }
  if (!content) { showToast('请填写内容', '#f87171'); return; }

  if (state.editingId) {
    const idx = state.prompts.findIndex(p => p.id === state.editingId);
    if (idx >= 0) {
      state.prompts[idx] = { ...state.prompts[idx], title, content, categoryId };
      showToast('✓ 已更新！');
    }
  } else {
    state.prompts.push({ id: genId(), title, content, categoryId });
    showToast('✓ 已保存！');
  }

  save();
  closeAddForm();
  renderTabs();
  renderPrompts();
}

function deletePrompt(id) {
  state.prompts = state.prompts.filter(p => p.id !== id);
  save();
  renderTabs();
  renderPrompts();
  showToast('已删除', '#f87171');
}

// ===== MANAGE CATEGORIES =====
function renderManagePanel() {
  const list = document.getElementById('catList');
  list.innerHTML = state.categories.map((cat, i) => {
    const cnt = state.prompts.filter(p => p.categoryId === cat.id).length;
    return `
      <div class="cat-item" data-id="${cat.id}">
        <div class="cat-dot" style="background:${cat.color}"></div>
        <span class="cat-name">${escHtml(cat.name)}</span>
        <span class="cat-count">${cnt} 个</span>
        <button class="card-action-btn delete" data-id="${cat.id}" title="删除分类" style="opacity:1">🗑</button>
      </div>`;
  }).join('');

  list.querySelectorAll('.delete').forEach(btn => {
    btn.addEventListener('click', () => deleteCategory(btn.dataset.id));
  });
}

function deleteCategory(id) {
  const cnt = state.prompts.filter(p => p.categoryId === id).length;
  if (cnt > 0) {
    showToast(`该分类下有 ${cnt} 个提示词，无法删除`, '#fbbf24');
    return;
  }
  state.categories = state.categories.filter(c => c.id !== id);
  save();
  renderManagePanel();
  renderTabs();
  showToast('分类已删除', '#f87171');
}

function addCategory() {
  const input = document.getElementById('newCatName');
  const name = input.value.trim();
  if (!name) { showToast('请输入分类名称', '#f87171'); return; }

  const color = CAT_COLORS[state.categories.length % CAT_COLORS.length];
  state.categories.push({ id: genId(), name, color });
  input.value = '';
  save();
  renderManagePanel();
  renderTabs();
  showToast('✓ 分类已添加！');
}

// ===== PANEL TOGGLE =====
function showManagePanel() {
  document.getElementById('listArea').style.display = 'none';
  document.getElementById('managePanel').classList.add('open');
  document.getElementById('addForm').classList.remove('open');
  renderManagePanel();
}

function showListPanel() {
  document.getElementById('listArea').style.display = '';
  document.getElementById('managePanel').classList.remove('open');
}

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  load(() => {
    renderTabs();
    renderPrompts();
    renderCategorySelect();
  });

  document.getElementById('searchInput').addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderPrompts();
  });

  document.getElementById('addBtn').addEventListener('click', () => {
    const form = document.getElementById('addForm');
    if (form.classList.contains('open') && !state.editingId) {
      closeAddForm();
    } else {
      closeAddForm();
      renderCategorySelect();
      openAddForm();
    }
  });

  document.getElementById('cancelBtn').addEventListener('click', closeAddForm);
  document.getElementById('saveBtn').addEventListener('click', savePrompt);

  document.getElementById('manageCatBtn').addEventListener('click', showManagePanel);
  document.getElementById('backBtn').addEventListener('click', showListPanel);
  document.getElementById('addCatBtn').addEventListener('click', addCategory);
  document.getElementById('newCatName').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') addCategory();
  });
});
