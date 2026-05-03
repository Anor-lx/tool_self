// ── DATA ──────────────────────────────────────────────────────
const CAT_COLORS = ['#5b4cf5','#10b981','#f43f5e','#f59e0b','#0ea5e9','#8b5cf6','#ec4899','#14b8a6'];

const DEFAULT_CATS = [
  { id:'c1', name:'写作助手', color:'#5b4cf5' },
  { id:'c2', name:'代码开发', color:'#10b981' },
  { id:'c3', name:'角色扮演', color:'#f59e0b' },
  { id:'c4', name:'分析总结', color:'#f43f5e' },
];

const DEFAULT_PROMPTS = [
  { id:'p1', title:'润色文章', categoryId:'c1',
    content:'请帮我润色以下文章，保持原意的同时让语言更加流畅自然，适当调整句子结构，使文章更具感染力：\n\n[在此粘贴文章]' },
  { id:'p2', title:'代码审查', categoryId:'c2',
    content:'请对以下代码进行详细审查，找出潜在的 bug、性能问题、安全隐患，并给出改进建议：\n\n```\n[在此粘贴代码]\n```' },
  { id:'p3', title:'专业顾问角色', categoryId:'c3',
    content:'你是一位经验丰富的专业顾问，拥有多年行业经验。请用专业、务实的角度回答我的问题，如有必要请提供具体的建议和可操作的步骤。' },
  { id:'p4', title:'要点总结', categoryId:'c4',
    content:'请对以下内容进行要点总结，提取核心观点，用简洁的语言列出 3-5 个关键要点：\n\n[在此粘贴内容]' },
];

let S = { prompts:[], cats:[], tab:'all', q:'', editId:null };

// ── STORAGE ───────────────────────────────────────────────────
function load(cb) {
  chrome.storage.local.get(['prompts','cats'], d => {
    S.cats    = d.cats?.length    ? d.cats    : [...DEFAULT_CATS];
    S.prompts = d.prompts?.length ? d.prompts : [...DEFAULT_PROMPTS];
    cb();
  });
}
function save() {
  chrome.storage.local.set({ prompts: S.prompts, cats: S.cats });
}
function uid() { return 'i' + Date.now() + Math.random().toString(36).slice(2,6); }
function cat(id) { return S.cats.find(c => c.id === id); }
function esc(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── TOAST ─────────────────────────────────────────────────────
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2000);
}

// ── FILTER ────────────────────────────────────────────────────
function filtered() {
  return S.prompts
    .filter(p => S.tab === 'all' || p.categoryId === S.tab)
    .filter(p => !S.q || p.title.toLowerCase().includes(S.q) || p.content.toLowerCase().includes(S.q));
}

// ── PILLS ─────────────────────────────────────────────────────
function renderPills() {
  const wrap = document.getElementById('pillsWrap');
  const all  = S.prompts.length;
  let html = `<div class="pill${S.tab==='all'?' active':''}" data-tab="all">全部<span class="pill-n">${all}</span></div>`;
  for (const c of S.cats) {
    const n = S.prompts.filter(p=>p.categoryId===c.id).length;
    html += `<div class="pill${S.tab===c.id?' active':''}" data-tab="${c.id}">${esc(c.name)}<span class="pill-n">${n}</span></div>`;
  }
  wrap.innerHTML = html;
  wrap.querySelectorAll('.pill').forEach(el => {
    el.addEventListener('click', () => { S.tab = el.dataset.tab; renderPills(); renderCards(); });
  });
}

// ── CARDS ─────────────────────────────────────────────────────
function renderCards() {
  const list = document.getElementById('cardList');
  const items = filtered();
  if (!items.length) {
    list.innerHTML = `<div class="empty">
      <div class="empty-ico">📭</div>
      <div class="empty-title">${S.q ? '没有匹配结果' : '还没有提示词'}</div>
      <div class="empty-sub">${S.q ? '换个关键词试试' : '点击右上角 + 开始添加你的第一个提示词'}</div>
    </div>`;
    return;
  }
  list.innerHTML = items.map(p => {
    const c = cat(p.categoryId);
    const color = c?.color || '#5b4cf5';
    return `<div class="card" data-id="${p.id}" style="--c:${color}">
      <div class="card-head">
        <div class="card-title">${esc(p.title)}</div>
        <div class="card-acts">
          <button class="ca edit-btn" data-id="${p.id}" title="编辑">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="ca del del-btn" data-id="${p.id}" title="删除">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>
          </button>
        </div>
      </div>
      <div class="card-body">${esc(p.content.replace(/\n/g,' '))}</div>
      <div class="card-foot">
        <span class="ctag" style="background:${color}18;color:${color};border-color:${color}22">${esc(c?.name||'未分类')}</span>
        <span class="chint">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
          点击复制
        </span>
      </div>
    </div>`;
  }).join('');

  list.querySelectorAll('.card').forEach(el => {
    el.addEventListener('click', e => {
      if (e.target.closest('.ca')) return;
      const p = S.prompts.find(x=>x.id===el.dataset.id);
      if (p) copyInsert(p.content);
    });
  });
  list.querySelectorAll('.edit-btn').forEach(el => el.addEventListener('click', ()=>openEdit(el.dataset.id)));
  list.querySelectorAll('.del-btn').forEach(el => el.addEventListener('click', ()=>deletePrompt(el.dataset.id)));
}

// ── COPY & INSERT ─────────────────────────────────────────────
function copyInsert(text) {
  navigator.clipboard.writeText(text).then(() => {
    toast('✓ 已复制到剪贴板');
    chrome.tabs.query({ active:true, currentWindow:true }, tabs => {
      if (tabs[0]) {
        chrome.scripting.executeScript({
          target: { tabId: tabs[0].id },
          func: injectText,
          args: [text]
        }).catch(()=>{});
      }
    });
  }).catch(() => toast('复制失败，请重试'));
}

function injectText(text) {
  const el = document.activeElement;
  if (!el) return;
  if (el.tagName==='INPUT'||el.tagName==='TEXTAREA') {
    const s=el.selectionStart, e=el.selectionEnd;
    el.value=el.value.slice(0,s)+text+el.value.slice(e);
    el.selectionStart=el.selectionEnd=s+text.length;
    el.dispatchEvent(new Event('input',{bubbles:true}));
    el.dispatchEvent(new Event('change',{bubbles:true}));
  } else if (el.isContentEditable) {
    document.execCommand('insertText',false,text);
  }
}

// ── FORM ──────────────────────────────────────────────────────
function fillCatSelect() {
  const sel = document.getElementById('promptCat');
  sel.innerHTML = S.cats.map(c=>`<option value="${c.id}">${c.name}</option>`).join('');
}

function openForm(reset=true) {
  const panel = document.getElementById('formPanel');
  if (reset) {
    S.editId = null;
    document.getElementById('promptTitle').value='';
    document.getElementById('promptContent').value='';
    document.getElementById('formLabel').textContent='新建提示词';
    fillCatSelect();
  }
  panel.classList.add('open');
  setTimeout(()=>document.getElementById('promptTitle').focus(), 50);
  document.getElementById('addBtn').classList.add('is-open');
}

function closeForm() {
  document.getElementById('formPanel').classList.remove('open');
  document.getElementById('addBtn').classList.remove('is-open');
  S.editId = null;
}

function openEdit(id) {
  const p = S.prompts.find(x=>x.id===id);
  if (!p) return;
  S.editId = id;
  fillCatSelect();
  document.getElementById('promptTitle').value=p.title;
  document.getElementById('promptContent').value=p.content;
  document.getElementById('promptCat').value=p.categoryId;
  document.getElementById('formLabel').textContent='编辑提示词';
  openForm(false);
}

function savePrompt() {
  const title   = document.getElementById('promptTitle').value.trim();
  const content = document.getElementById('promptContent').value.trim();
  const catId   = document.getElementById('promptCat').value;
  if (!title)   { toast('请填写标题'); return; }
  if (!content) { toast('请填写内容'); return; }

  if (S.editId) {
    const i = S.prompts.findIndex(p=>p.id===S.editId);
    if (i>=0) S.prompts[i]={...S.prompts[i], title, content, categoryId:catId};
    toast('✓ 已更新');
  } else {
    S.prompts.push({ id:uid(), title, content, categoryId:catId });
    toast('✓ 已保存');
  }
  save(); closeForm(); renderPills(); renderCards();
}

function deletePrompt(id) {
  S.prompts = S.prompts.filter(p=>p.id!==id);
  save(); renderPills(); renderCards();
  toast('已删除');
}

// ── MANAGE PANEL ──────────────────────────────────────────────
function renderCatList() {
  const el = document.getElementById('catList');
  el.innerHTML = S.cats.map(c => {
    const n = S.prompts.filter(p=>p.categoryId===c.id).length;
    return `<div class="cat-row">
      <div class="cat-dot" style="background:${c.color}"></div>
      <span class="cat-name">${esc(c.name)}</span>
      <span class="cat-cnt">${n} 个</span>
      <button class="ca del cat-del" data-id="${c.id}" title="删除" style="opacity:1">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg>
      </button>
    </div>`;
  }).join('');
  el.querySelectorAll('.cat-del').forEach(btn => {
    btn.addEventListener('click', () => deleteCat(btn.dataset.id));
  });
}

function deleteCat(id) {
  const n = S.prompts.filter(p=>p.categoryId===id).length;
  if (n>0) { toast(`该分类有 ${n} 个提示词，请先移除`); return; }
  S.cats = S.cats.filter(c=>c.id!==id);
  save(); renderCatList(); renderPills();
  toast('分类已删除');
}

function addCat() {
  const input = document.getElementById('newCatName');
  const name  = input.value.trim();
  if (!name) { toast('请输入分类名称'); return; }
  const color = CAT_COLORS[S.cats.length % CAT_COLORS.length];
  S.cats.push({ id:uid(), name, color });
  input.value='';
  save(); renderCatList(); renderPills();
  toast('✓ 分类已添加');
}

function showManage() {
  document.getElementById('listArea').style.display='none';
  document.getElementById('managePanel').classList.add('open');
  closeForm();
  renderCatList();
}
function showList() {
  document.getElementById('listArea').style.display='';
  document.getElementById('managePanel').classList.remove('open');
}

// ── INIT ──────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  load(() => { renderPills(); renderCards(); });

  document.getElementById('searchInput').addEventListener('input', e => {
    S.q = e.target.value.toLowerCase();
    renderCards();
  });

  document.getElementById('addBtn').addEventListener('click', () => {
    const open = document.getElementById('formPanel').classList.contains('open');
    if (open && !S.editId) closeForm(); else { closeForm(); fillCatSelect(); openForm(); }
  });

  document.getElementById('cancelBtn').addEventListener('click', closeForm);
  document.getElementById('saveBtn').addEventListener('click', savePrompt);
  document.getElementById('manageCatBtn').addEventListener('click', showManage);
  document.getElementById('backBtn').addEventListener('click', showList);
  document.getElementById('addCatBtn').addEventListener('click', addCat);
  document.getElementById('newCatName').addEventListener('keydown', e => { if(e.key==='Enter') addCat(); });
});
