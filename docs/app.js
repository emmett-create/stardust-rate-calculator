// Stardust Rate Calculator

const API = `${SUPABASE_URL}/rest/v1/stardust_rate_entries`;
const SB  = { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' };

let rows     = [];
let editId   = null;
let deleteId = null;
let fillCol  = null;

const FILL_META = {
  ig_feed_cpm:  { label: 'IG Feed CPM ($)',   pct: false },
  ig_reel_cpm:  { label: 'IG Reel CPM ($)',   pct: false },
  ig_story_cpm: { label: 'IG Story CPM ($)',  pct: false },
  tt_cpm:       { label: 'TikTok CPM ($)',    pct: false },
  org_pct:      { label: 'Organic Usage (%)', pct: true  },
  paid_pct:     { label: 'Paid Usage (%)',    pct: true  },
};

// ── Boot ─────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  bindAll();
  load();
});

// ── Data ─────────────────────────────────────────────────────────────────────
async function load() {
  try {
    const r = await fetch(`${API}?order=created_at.asc`, { headers: SB });
    rows = r.ok ? await r.json() : [];
  } catch { rows = []; }
  render();
}

async function insert(entry) {
  try {
    const r = await fetch(API, {
      method: 'POST',
      headers: { ...SB, 'Prefer': 'return=minimal' },
      body: JSON.stringify(entry),
    });
    return r.ok;
  } catch { return false; }
}

async function update(id, data) {
  try {
    const r = await fetch(`${API}?id=eq.${id}`, {
      method: 'PATCH',
      headers: { ...SB, 'Prefer': 'return=minimal' },
      body: JSON.stringify(data),
    });
    return r.ok;
  } catch { return false; }
}

async function remove(id) {
  try {
    const r = await fetch(`${API}?id=eq.${id}`, { method: 'DELETE', headers: SB });
    return r.ok;
  } catch { return false; }
}

// ── Calculations ──────────────────────────────────────────────────────────────
function calc(r) {
  const igImp   = num(r.ig_impressions);
  const ttImp   = num(r.tt_impressions);
  const feedQty = num(r.ig_feed_qty);
  const reelQty = num(r.ig_reel_qty);
  const storyQty= num(r.ig_story_qty);
  const ttQty   = num(r.tt_qty);

  const feedCPM  = num(r.ig_feed_cpm);
  const reelCPM  = num(r.ig_reel_cpm);
  const storyCPM = num(r.ig_story_cpm);
  const ttCPM    = num(r.tt_cpm);

  const orgPct  = num(r.org_pct)  / 100;
  const paidPct = num(r.paid_pct) / 100;

  const feedCost  = (feedQty  * igImp / 1000) * feedCPM;
  const reelCost  = (reelQty  * igImp / 1000) * reelCPM;
  const storyCost = (storyQty * igImp / 1000) * storyCPM;
  const ttCost    = (ttQty    * ttImp / 1000) * ttCPM;

  const cpmEst    = feedCost + reelCost + storyCost + ttCost;
  const orgAmt    = cpmEst * orgPct;
  const paidAmt   = cpmEst * paidPct;
  const total     = cpmEst + orgAmt + paidAmt;

  const lowEnd    = total * 0.6;
  const scalar    = total > 0 && num(r.accepted_offer) > 0 ? num(r.accepted_offer) / total : null;

  const feedReal  = scalar != null ? scalar * feedCPM  : null;
  const reelReal  = scalar != null ? scalar * reelCPM  : null;
  const storyReal = scalar != null ? scalar * storyCPM : null;
  const ttReal    = scalar != null ? scalar * ttCPM    : null;

  return { feedCost, reelCost, storyCost, ttCost, cpmEst, orgAmt, paidAmt, total,
           lowEnd, scalar, feedReal, reelReal, storyReal, ttReal };
}

function num(v) { return parseFloat(v) || 0; }

// ── Render ────────────────────────────────────────────────────────────────────
function render() {
  const tbody = document.getElementById('entries-tbody');

  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="37" class="empty-cell">No creators yet — click + Add Creator to get started.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map(r => {
    const c = calc(r);
    return `<tr>
      <td class="td-name">${esc(r.name || '')}</td>
      <td class="td-sm">${esc(r.platform || '')}</td>
      <td class="td-url">${r.ig_handle ? `<a href="https://www.instagram.com/${esc(r.ig_handle.replace(/^@/,''))}/" target="_blank" class="link-url">IG</a>` : '—'}</td>
      <td class="td-num">${fmtN(r.ig_impressions)}</td>
      <td class="td-url">${r.tt_handle ? `<a href="https://www.tiktok.com/@${esc(r.tt_handle.replace(/^@/,''))}" target="_blank" class="link-url">TT</a>` : '—'}</td>
      <td class="td-num">${fmtN(r.tt_impressions)}</td>

      <td class="td-num">${r.ig_feed_qty  || '—'}</td>
      <td class="td-num">${r.ig_reel_qty  || '—'}</td>
      <td class="td-num">${r.ig_story_qty || '—'}</td>
      <td class="td-num">${r.tt_qty       || '—'}</td>

      <td class="td-cpm">${fmtD(r.ig_feed_cpm)}</td>
      <td class="td-cpm">${fmtD(r.ig_reel_cpm)}</td>
      <td class="td-cpm">${fmtD(r.ig_story_cpm)}</td>
      <td class="td-cpm">${fmtD(r.tt_cpm)}</td>

      <td class="td-calc">${fmtDollar(c.feedCost)}</td>
      <td class="td-calc">${fmtDollar(c.reelCost)}</td>
      <td class="td-calc">${fmtDollar(c.storyCost)}</td>
      <td class="td-calc">${fmtDollar(c.ttCost)}</td>
      <td class="td-calc">${fmtDollar(c.cpmEst)}</td>
      <td class="td-num">${fmtN(num(r.ig_impressions) + num(r.tt_impressions))}</td>

      <td class="td-cpm">${r.org_pct  != null && r.org_pct  !== '' ? r.org_pct  + '%' : '—'}</td>
      <td class="td-calc">${fmtDollar(c.orgAmt)}</td>
      <td class="td-cpm">${r.paid_pct != null && r.paid_pct !== '' ? r.paid_pct + '%' : '—'}</td>
      <td class="td-calc">${fmtDollar(c.paidAmt)}</td>

      <td class="td-total">${fmtDollar(c.total)}</td>

      <td class="td-neg">${fmtDollar(r.first_offer)}</td>
      <td class="td-calc">${fmtDollar(c.lowEnd)}</td>
      <td class="td-neg">${fmtDollar(r.influencer_offer)}</td>
      <td class="td-neg">${fmtDollar(r.a8_counter)}</td>
      <td class="td-neg td-accepted">${fmtDollar(r.accepted_offer)}</td>

      <td class="td-scalar">${c.scalar != null ? c.scalar.toFixed(2) : '—'}</td>
      <td class="td-real">${c.feedReal  != null ? '$' + c.feedReal.toFixed(2)  : '—'}</td>
      <td class="td-real">${c.reelReal  != null ? '$' + c.reelReal.toFixed(2)  : '—'}</td>
      <td class="td-real">${c.storyReal != null ? '$' + c.storyReal.toFixed(2) : '—'}</td>
      <td class="td-real">${c.ttReal    != null ? '$' + c.ttReal.toFixed(2)    : '—'}</td>

      <td class="td-actions"><button class="btn-edit" data-id="${r.id}" title="Edit">✏</button> <button class="btn-del" data-id="${r.id}">✕</button></td>
    </tr>`;
  }).join('');

  tbody.querySelectorAll('.btn-edit').forEach(b =>
    b.addEventListener('click', () => {
      const entry = rows.find(r => String(r.id) === b.dataset.id);
      if (entry) openEditModal(entry);
    })
  );
  tbody.querySelectorAll('.btn-del').forEach(b =>
    b.addEventListener('click', () => openDelete(b.dataset.id))
  );
}

// ── Bind events ───────────────────────────────────────────────────────────────
function bindAll() {
  document.getElementById('btn-add-creator').addEventListener('click', openModal);
  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('btn-cancel').addEventListener('click', closeModal);
  document.getElementById('modal-overlay').addEventListener('click', e => {
    if (e.target.id === 'modal-overlay') closeModal();
  });

  document.getElementById('entry-form').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = document.getElementById('btn-submit');
    btn.disabled = true; btn.textContent = 'Saving…';
    const payload = buildPayload();
    const ok = editId ? await update(editId, payload) : await insert(payload);
    btn.disabled = false; btn.textContent = editId ? 'Save Changes' : 'Add Creator';
    if (!ok) { alert('Error saving — please try again.'); return; }
    closeModal();
    await load();
  });

  document.getElementById('delete-cancel').addEventListener('click', closeDelete);
  document.getElementById('delete-overlay').addEventListener('click', e => {
    if (e.target.id === 'delete-overlay') closeDelete();
  });
  document.getElementById('delete-confirm').addEventListener('click', async () => {
    if (!deleteId) return;
    await remove(deleteId);
    closeDelete();
    await load();
  });

  document.querySelectorAll('.fill-btn').forEach(btn => {
    btn.addEventListener('click', () => openFill(btn.dataset.col));
  });
  document.getElementById('fill-close').addEventListener('click', closeFill);
  document.getElementById('fill-cancel').addEventListener('click', closeFill);
  document.getElementById('fill-overlay').addEventListener('click', e => {
    if (e.target.id === 'fill-overlay') closeFill();
  });
  document.getElementById('fill-confirm').addEventListener('click', applyFill);
}

function buildPayload() {
  const toNum = id => {
    const v = document.getElementById(id).value.trim();
    return v === '' ? null : parseFloat(v);
  };
  return {
    name:             document.getElementById('f-name').value.trim(),
    platform:         document.getElementById('f-platform').value,
    ig_handle:        document.getElementById('f-ig-handle').value.trim().replace(/^@/, '') || null,
    ig_impressions:   toNum('f-ig-imp'),
    tt_handle:        document.getElementById('f-tt-handle').value.trim().replace(/^@/, '') || null,
    tt_impressions:   toNum('f-tt-imp'),
    ig_feed_qty:      toNum('f-ig-feed-qty'),
    ig_reel_qty:      toNum('f-ig-reel-qty'),
    ig_story_qty:     toNum('f-ig-story-qty'),
    tt_qty:           toNum('f-tt-qty'),
    ig_feed_cpm:      toNum('f-ig-feed-cpm'),
    ig_reel_cpm:      toNum('f-ig-reel-cpm'),
    ig_story_cpm:     toNum('f-ig-story-cpm'),
    tt_cpm:           toNum('f-tt-cpm'),
    org_pct:          toNum('f-org-pct'),
    paid_pct:         toNum('f-paid-pct'),
    first_offer:      toNum('f-first-offer'),
    influencer_offer: toNum('f-inf-offer'),
    a8_counter:       toNum('f-a8-counter'),
    accepted_offer:   toNum('f-accepted'),
    notes:            document.getElementById('f-notes').value.trim() || null,
  };
}

// ── Fill column ───────────────────────────────────────────────────────────────
function openFill(col) {
  fillCol = col;
  const meta = FILL_META[col];
  document.getElementById('fill-title').textContent = `Fill: ${meta.label}`;
  document.getElementById('fill-desc').textContent  =
    `Set this value for all ${rows.length} existing creator rows.`;
  document.getElementById('fill-input-label').textContent = meta.label;
  document.getElementById('fill-value').value = '';
  document.getElementById('fill-value').placeholder = meta.pct ? 'e.g. 10' : 'e.g. 29.50';
  document.getElementById('fill-overlay').classList.remove('hidden');
  document.getElementById('fill-value').focus();
}

function closeFill() {
  fillCol = null;
  document.getElementById('fill-overlay').classList.add('hidden');
}

async function applyFill() {
  if (!fillCol || !rows.length) { closeFill(); return; }
  const raw = document.getElementById('fill-value').value.trim();
  if (raw === '') { closeFill(); return; }
  const val = parseFloat(raw);
  const btn = document.getElementById('fill-confirm');
  btn.disabled = true; btn.textContent = 'Applying…';

  await Promise.all(rows.map(r => update(r.id, { [fillCol]: val })));

  btn.disabled = false; btn.textContent = 'Apply to all rows';
  closeFill();
  await load();
}

// ── Modal helpers ─────────────────────────────────────────────────────────────
function openModal() {
  editId = null;
  document.getElementById('modal-title').textContent   = 'Add Creator';
  document.getElementById('btn-submit').textContent    = 'Add Creator';
  document.getElementById('entry-form').reset();
  setVal('f-ig-feed-cpm',  29);
  setVal('f-ig-reel-cpm',  29.50);
  setVal('f-ig-story-cpm', 10.50);
  setVal('f-tt-cpm',       20);
  setVal('f-org-pct',      10);
  setVal('f-paid-pct',     30);
  document.getElementById('modal-overlay').classList.remove('hidden');
}

function openEditModal(entry) {
  editId = entry.id;
  document.getElementById('modal-title').textContent = 'Edit Creator';
  document.getElementById('btn-submit').textContent  = 'Save Changes';
  document.getElementById('entry-form').reset();
  setVal('f-name',          entry.name);
  setVal('f-platform',      entry.platform);
  setVal('f-ig-handle',     entry.ig_handle);
  setVal('f-ig-imp',        entry.ig_impressions);
  setVal('f-tt-handle',     entry.tt_handle);
  setVal('f-tt-imp',        entry.tt_impressions);
  setVal('f-ig-feed-qty',   entry.ig_feed_qty);
  setVal('f-ig-reel-qty',   entry.ig_reel_qty);
  setVal('f-ig-story-qty',  entry.ig_story_qty);
  setVal('f-tt-qty',        entry.tt_qty);
  setVal('f-ig-feed-cpm',   entry.ig_feed_cpm);
  setVal('f-ig-reel-cpm',   entry.ig_reel_cpm);
  setVal('f-ig-story-cpm',  entry.ig_story_cpm);
  setVal('f-tt-cpm',        entry.tt_cpm);
  setVal('f-org-pct',       entry.org_pct);
  setVal('f-paid-pct',      entry.paid_pct);
  setVal('f-first-offer',   entry.first_offer);
  setVal('f-inf-offer',     entry.influencer_offer);
  setVal('f-a8-counter',    entry.a8_counter);
  setVal('f-accepted',      entry.accepted_offer);
  setVal('f-notes',         entry.notes);
  document.getElementById('modal-overlay').classList.remove('hidden');
}

function closeModal() {
  editId = null;
  document.getElementById('modal-overlay').classList.add('hidden');
}

function openDelete(id) {
  deleteId = id;
  document.getElementById('delete-overlay').classList.remove('hidden');
}

function closeDelete() {
  deleteId = null;
  document.getElementById('delete-overlay').classList.add('hidden');
}

function setVal(id, val) {
  const el = document.getElementById(id);
  if (!el) return;
  el.value = val != null ? val : '';
}

// ── Utilities ─────────────────────────────────────────────────────────────────
function fmtDollar(v) {
  const n = parseFloat(v);
  if (!n) return '—';
  return '$' + Math.round(n).toLocaleString('en-US');
}
function fmtD(v) {
  const n = parseFloat(v);
  if (n == null || isNaN(n)) return '—';
  return '$' + n.toFixed(2);
}
function fmtN(v) {
  const n = parseFloat(v);
  if (!n) return '—';
  return Math.round(n).toLocaleString('en-US');
}
function esc(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
