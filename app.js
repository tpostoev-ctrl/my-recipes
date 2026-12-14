// ============================================================
// MYKITCHEN — Firebase Auth (имя+пароль) + Firestore per-user
// ============================================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js";
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
         signInWithEmailAndPassword, signOut, updateProfile }
  from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js";
import { getFirestore, collection, doc, addDoc, setDoc, getDoc, getDocs,
         updateDoc, deleteDoc, query, orderBy, onSnapshot }
  from "https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCyQEXNxggVEo4B1M3CPiYxlXFgrZPZLZ4",
  authDomain: "mykitchen-30154.firebaseapp.com",
  projectId: "mykitchen-30154",
  storageBucket: "mykitchen-30154.firebasestorage.app",
  messagingSenderId: "163873373345",
  appId: "1:163873373345:web:011e6c03abfb34a821c4e0"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ---------------- constants ----------------
const CATEGORIES = ['Завтраки','Супы','Салаты','Горячее','Выпечка','Десерты','Закуски','Напитки'];
const CAT_EMOJI = {Завтраки:'🍳',Супы:'🍲',Салаты:'🥗',Горячее:'🍖',Выпечка:'🥐',Десерты:'🍰',Закуски:'🥪',Напитки:'🥤'};
const CAT_GRAD = {
  Завтраки:'linear-gradient(135deg,#FFE29A,#FFA751)', Супы:'linear-gradient(135deg,#F6D365,#FDA085)',
  Салаты:'linear-gradient(135deg,#D4FC79,#96E6A1)', Горячее:'linear-gradient(135deg,#FFB199,#FF6B6B)',
  Выпечка:'linear-gradient(135deg,#FDEB71,#F8D800)', Десерты:'linear-gradient(135deg,#FBC2EB,#F77062)',
  Закуски:'linear-gradient(135deg,#A1C4FD,#C2E9FB)', Напитки:'linear-gradient(135deg,#84FAB0,#8FD3F4)'
};
const MARKS = [
  {m:'👍',t:'Нравится'},{m:'👎',t:'Не нравится'},{m:'👦👍',t:'Дети любят'},
  {m:'👦👎',t:'Дети не едят'},{m:'👨👍',t:'Папа одобряет'},{m:'👨👎',t:'Папа против'},{m:'🔁',t:'Готовим часто'}
];
const OPPOSITE = {'👍':'👎','👎':'👍','👦👍':'👦👎','👦👎':'👦👍','👨👍':'👨👎','👨👎':'👨👍'};
const DAYS = ['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'];
const MEALS = ['Завтрак','Обед','Ужин'];

// ---------------- state ----------------
const defaults = () => ({favorites:[],bookmarks:[],cart:[],weeklyMenu:{},familyMarks:{},homeProducts:[]});
let S = defaults();
let recipes = [];
let currentUser = null;          // {uid, name} | null (гость)
let guestMode = false;
let unsubRecipes = null;
let currentRecipe = null, marksRecipeId = null, editingRecipe = null, parsedRecipe = null;
let currentFilter = 'all', searchQuery = '', displayCount = 12, smartOn = false;
let currentShelfTab = 'favorites', currentBookTab = 'own', cartView = 'list';
let detailPortions = 2, detailBase = 2, detailChecked = new Set();
let editMarks = [], editImg = '';
let pickerTarget = null, confirmCallback = null, toastTimer = null;
let saveTimer = null, pendingState = null;

// ---------------- helpers ----------------
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? '' : n; };
const fmt = v => Number.isInteger(v) ? String(v) : String(Math.round(v * 10) / 10).replace('.', ',');
const catEmoji = c => CAT_EMOJI[c] || '🍽';
const catGrad = c => CAT_GRAD[c] || 'linear-gradient(135deg,#E0E5EC,#F3F4F6)';

function showToast(msg) {
  const t = $('toast'); t.textContent = msg; t.style.display = 'block';
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.style.display = 'none', 2600);
}
function openModal(id) { $(id).style.display = 'flex'; document.body.classList.add('modal-open'); }
function closeModal(id) {
  $(id).style.display = 'none';
  if (id === 'modal-video') $('video-container').innerHTML = '';
  if (![...document.querySelectorAll('.modal')].some(m => m.style.display !== 'none'))
    document.body.classList.remove('modal-open');
}
function showConfirm(message, okLabel, cb) {
  $('confirm-message').textContent = message;
  $('confirm-ok').textContent = okLabel || 'Удалить';
  confirmCallback = cb; openModal('modal-confirm');
}
function confirmAction() { const cb = confirmCallback; confirmCallback = null; closeModal('modal-confirm'); cb && cb(); }

// ---------------- auth ----------------
const TR = {а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'c',ч:'ch',ш:'sh',щ:'sch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};
const loginToEmail = s => s.toLowerCase().trim().split('').map(c => TR[c] ?? c).join('').replace(/[^a-z0-9._-]/g, '') + '@mykitchen.app';

function authError(code) {
  return ({
    'auth/email-already-in-use': 'Это имя уже занято — придумайте другое или войдите.',
    'auth/invalid-credential': 'Неверное имя или пароль.',
    'auth/wrong-password': 'Неверное имя или пароль.',
    'auth/user-not-found': 'Пользователь не найден — зарегистрируйтесь.',
    'auth/weak-password': 'Пароль слишком простой (минимум 6 символов).',
    'auth/too-many-requests': 'Слишком много попыток. Подождите пару минут.',
    'auth/network-request-failed': 'Нет связи с Firebase. Проверьте интернет.',
    'auth/invalid-email': 'Имя содержит недопустимые символы.'
  })[code] || 'Ошибка: ' + code;
}
function setAuthError(msg) { $('auth-error').textContent = msg || ''; }
function switchAuthTab(tab, btn) {
  document.querySelectorAll('.auth-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  $('auth-login').style.display = tab === 'login' ? 'flex' : 'none';
  $('auth-register').style.display = tab === 'register' ? 'flex' : 'none';
  setAuthError('');
}
function togglePass(id, btn) {
  const i = $(id); const show = i.type === 'password';
  i.type = show ? 'text' : 'password'; btn.textContent = show ? '🙈' : '👁';
}
async function doRegister() {
  const name = $('reg-name').value.trim(), p1 = $('reg-pass').value, p2 = $('reg-pass2').value;
  if (name.length < 2) return setAuthError('Имя — минимум 2 символа.');
  if (p1.length < 6) return setAuthError('Пароль — минимум 6 символов.');
  if (p1 !== p2) return setAuthError('Пароли не совпадают.');
  $('reg-btn').disabled = true; setAuthError('');
  try {
    const cred = await createUserWithEmailAndPassword(auth, loginToEmail(name), p1);
    await updateProfile(cred.user, { displayName: name });
    await setDoc(doc(db, 'users', cred.user.uid), { login: name, createdAt: Date.now() });
    showToast('Аккаунт создан. Добро пожаловать! 🎉');
  } catch (e) { setAuthError(authError(e.code)); }
  $('reg-btn').disabled = false;
}
async function doLogin() {
  const name = $('login-name').value.trim(), pass = $('login-pass').value;
  if (!name || !pass) return setAuthError('Введите имя и пароль.');
  $('login-btn').disabled = true; setAuthError('');
  try { await signInWithEmailAndPassword(auth, loginToEmail(name), pass); }
  catch (e) { setAuthError(authError(e.code)); }
  $('login-btn').disabled = false;
}
function continueAsGuest() { localStorage.setItem('mk_guest', '1'); bootGuest(); }
async function logout() {
  flushState();
  unsubRecipes && unsubRecipes(); unsubRecipes = null;
  recipes = []; S = defaults(); currentUser = null; guestMode = false;
  localStorage.removeItem('mk_guest');
  document.querySelectorAll('.modal').forEach(m => m.style.display = 'none');
  document.body.classList.remove('modal-open');
  if (auth.currentUser) await signOut(auth); else showAuthScreen();
}
function showAuthScreen() {
  $('main-app').style.display = 'none'; $('screen-auth').style.display = 'flex';
  $('login-pass').value = ''; $('reg-pass').value = ''; $('reg-pass2').value = ''; setAuthError('');
}
function showApp() {
  $('screen-auth').style.display = 'none'; $('main-app').style.display = 'block';
  const name = currentUser ? currentUser.name : 'Гость';
  $('user-name').textContent = name;
  $('account-name').textContent = name;
  $('account-mode').textContent = currentUser ? '☁️ облако Firebase (все устройства)' : '📱 только это устройство';
  $('import-btn').style.display = currentUser ? 'inline-flex' : 'none';
  $('logout-label').textContent = currentUser ? 'Выйти из аккаунта' : 'Войти в аккаунт';
  const h = new Date().getHours();
  const g = h < 6 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер';
  $('greeting').textContent = `${g}, ${name}! 👨‍🍳`;
  renderAll();
}
async function bootUser(u) {
  guestMode = false;
  currentUser = { uid: u.uid, name: u.displayName || u.email.split('@')[0] };
  try { const p = await getDoc(doc(db, 'users', u.uid)); if (p.exists() && p.data().login) currentUser.name = p.data().login; } catch {}
  await loadState(); showApp(); subscribeRecipes();
}
function bootGuest() {
  guestMode = true; currentUser = null;
  try { recipes = JSON.parse(localStorage.getItem('mk_guest_recipes') || '[]'); } catch { recipes = []; }
  recipes.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  try { S = { ...defaults(), ...JSON.parse(localStorage.getItem('mk_guest_state') || '{}') }; } catch { S = defaults(); }
  $('catalog-loading').style.display = 'none';
  showApp();
}

// ---------------- storage: state ----------------
async function loadState() {
  S = defaults();
  if (!currentUser) return;
  try {
    const snap = await getDoc(doc(db, 'users', currentUser.uid, 'state', 'app'));
    if (snap.exists()) S = { ...defaults(), ...snap.data() };
  } catch (e) { console.warn('state load', e); }
}
function saveState() {
  if (!currentUser) { localStorage.setItem('mk_guest_state', JSON.stringify(S)); return; }
  pendingState = { ...S, updatedAt: Date.now() };
  clearTimeout(saveTimer); saveTimer = setTimeout(flushState, 500);
}
async function flushState() {
  clearTimeout(saveTimer);
  if (!currentUser || !pendingState) return;
  const data = pendingState; pendingState = null;
  try { await setDoc(doc(db, 'users', currentUser.uid, 'state', 'app'), data, { merge: true }); }
  catch (e) { console.warn('state save', e); }
}
function commit() { saveState(); renderAll(); }

// ---------------- storage: recipes ----------------
function subscribeRecipes() {
  unsubRecipes && unsubRecipes();
  $('catalog-loading').style.display = 'grid';
  const q = query(collection(db, 'users', currentUser.uid, 'recipes'), orderBy('createdAt', 'desc'));
  unsubRecipes = onSnapshot(q, snap => {
    recipes = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    $('catalog-loading').style.display = 'none';
    renderAll();
  }, err => {
    console.error(err); $('catalog-loading').style.display = 'none';
    showToast('Нет доступа к базе — проверьте правила Firestore'); renderAll();
  });
}
function saveGuestRecipes() { localStorage.setItem('mk_guest_recipes', JSON.stringify(recipes)); }
async function addRecipe(data) {
  data.createdAt = Date.now();
  try {
    if (currentUser) { const ref = await addDoc(collection(db, 'users', currentUser.uid, 'recipes'), data); return ref.id; }
    const id = 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    recipes.unshift({ id, ...data }); saveGuestRecipes(); renderAll(); return id;
  } catch (e) { console.error(e); showToast('Ошибка сохранения'); return null; }
}
async function updateRecipe(id, data) {
  try {
    data.updatedAt = Date.now();
    if (currentUser) await updateDoc(doc(db, 'users', currentUser.uid, 'recipes', id), data);
    else { const i = recipes.findIndex(r => r.id === id); if (i > -1) recipes[i] = { ...recipes[i], ...data }; saveGuestRecipes(); renderAll(); }
    return true;
  } catch (e) { console.error(e); showToast('Ошибка обновления'); return false; }
}
async function deleteRecipe(id) {
  try {
    if (currentUser) await deleteDoc(doc(db, 'users', currentUser.uid, 'recipes', id));
    else { recipes = recipes.filter(r => r.id !== id); saveGuestRecipes(); }
    S.favorites = S.favorites.filter(x => x !== id);
    S.bookmarks = S.bookmarks.filter(x => x !== id);
    delete S.familyMarks[id];
    Object.keys(S.weeklyMenu).forEach(k => { if (S.weeklyMenu[k] === id) delete S.weeklyMenu[k]; });
    commit(); showToast('Рецепт удалён');
  } catch (e) { console.error(e); showToast('Ошибка удаления'); }
}
async function importLegacyRecipes() {
  if (!currentUser) return;
  try {
    showToast('Читаем старую базу…');
    const snap = await getDocs(collection(db, 'recipes'));
    if (snap.empty) return showToast('В старой базе пусто');
    let n = 0;
    for (const d of snap.docs) {
      const data = d.data();
      await addDoc(collection(db, 'users', currentUser.uid, 'recipes'),
        { ...data, isOwn: true, imported: true, createdAt: data.createdAt || Date.now() });
      n++;
    }
    showToast(`Импортировано рецептов: ${n} ✅`);
  } catch (e) { console.error(e); showToast('Старая база закрыта правилами — добавьте чтение /recipes'); }
}

// ---------------- navigation & stats ----------------
function switchSection(section, btn) {
  document.querySelectorAll('.page').forEach(p => p.style.display = 'none');
  $('page-' + section).style.display = 'block';
  document.querySelectorAll('.nav-item[data-section]').forEach(n => n.classList.remove('active'));
  (btn || document.querySelector(`.nav-item[data-section="${section}"]`))?.classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function goToCatalog() { switchSection('home'); }
function updateStats() {
  const marks = Object.values(S.familyMarks).filter(a => a && a.length).length;
  const vals = { 'st-recipes': recipes.length, 'st-favorites': S.favorites.length, 'st-marks': marks,
    'st-video': recipes.filter(r => r.video).length, 'st-cart': S.cart.length };
  Object.entries(vals).forEach(([id, v]) => { const el = $(id); if (el) el.textContent = v; });
  const badge = $('nav-cart-badge');
  badge.style.display = S.cart.length ? 'flex' : 'none'; badge.textContent = S.cart.length;
}

// ---------------- catalog ----------------
function familyScore(r) {
  const m = S.familyMarks[r.id] || []; let s = 0;
  if (m.includes('👍')) s += 2; if (m.includes('👦👍')) s += 2;
  if (m.includes('👨👍')) s += 1; if (m.includes('🔁')) s += 1;
  if (m.includes('👎')) s -= 3; if (m.includes('👦👎')) s -= 2; if (m.includes('👨👎')) s -= 1;
  return s;
}
function isStaple(name) {
  const n = name.toLowerCase();
  if (/^(соль|сахар|вода)\b/.test(n)) return true;
  if (/перец/.test(n) && !/болгар|сладк|чили|кайен/.test(n) && /чёрн|черн|молот|душист|^перец$/.test(n)) return true;
  if (/масло/.test(n) && /растит|подсолн|олив|сливочн|^масло$/.test(n)) return true;
  return false;
}
function getFilteredRecipes() {
  let list = recipes;
  if (currentFilter !== 'all') list = list.filter(r => r.category === currentFilter);
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    list = list.filter(r => (r.title || '').toLowerCase().includes(q) || (r.description || '').toLowerCase().includes(q));
  }
  if (smartOn) {
    const maxTime = +$('f-time').value, maxMissing = +$('f-missing').value;
    const diff = $('f-difficulty').value, cat = $('f-category').value;
    const onlyFav = $('f-favorites').checked, onlyVideo = $('f-video').checked, sort = $('f-sort').value;
    list = list.map(r => {
      const ings = r.ingredients || [];
      const missing = ings.filter(i => !isStaple(i.name) && !S.homeProducts.includes(i.name)).length;
      return { ...r, missingCount: missing };
    });
    if (maxTime < 180) list = list.filter(r => !r.time || +r.time <= maxTime);
    if (diff) list = list.filter(r => r.difficulty === diff);
    if (cat) list = list.filter(r => r.category === cat);
    if (onlyFav) list = list.filter(r => S.favorites.includes(r.id));
    if (onlyVideo) list = list.filter(r => r.video);
    if (S.homeProducts.length) list = list.filter(r => r.missingCount <= maxMissing);
    list = [...list];
    if (sort === 'time') list.sort((a, b) => (+a.time || 999) - (+b.time || 999));
    else if (sort === 'new') list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    else if (sort === 'alpha') list.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'ru'));
    else if (sort === 'family') list.sort((a, b) => familyScore(b) - familyScore(a));
    else list.sort((a, b) => a.missingCount - b.missingCount || familyScore(b) - familyScore(a));
    $('match-count').textContent = list.length;
  }
  return list;
}
function recipeCardHTML(r) {
  const marks = (S.familyMarks[r.id] || []).join(' ');
  return `<div class="recipe-card" onclick="openRecipe('${r.id}')">
    <div class="card-img-wrap">
      <div class="card-ph" style="background:${catGrad(r.category)}"><span>${catEmoji(r.category)}</span></div>
      ${r.img ? `<img class="card-img" src="${esc(r.img)}" alt="${esc(r.title)}" loading="lazy" onerror="this.remove()">` : ''}
      ${r.video ? '<span class="badge-video">▶ ВИДЕО</span>' : ''}
      ${r.time ? `<span class="badge-time">⏱ ${esc(r.time)} мин</span>` : ''}
    </div>
    <div class="card-body">
      <div class="card-title">${esc(r.title)}</div>
      <div class="card-meta">${r.category ? `<span>🏷 ${esc(r.category)}</span>` : ''}${r.difficulty ? `<span>📊 ${esc(r.difficulty)}</span>` : ''}</div>
      ${marks ? `<div class="card-marks">${marks}</div>` : ''}
      <div class="card-actions">
        <button class="card-btn" title="Избранное" onclick="event.stopPropagation(); toggleFavorite('${r.id}')">${S.favorites.includes(r.id) ? '❤️' : '🤍'}</button>
        <button class="card-btn" title="Закладка" onclick="event.stopPropagation(); toggleBookmark('${r.id}')">${S.bookmarks.includes(r.id) ? '🔖' : '📑'}</button>
        <button class="card-btn" title="Отметки семьи" onclick="event.stopPropagation(); openFamilyMarks('${r.id}')">🙂</button>
        <button class="card-btn" title="Все продукты в корзину" onclick="event.stopPropagation(); quickAddToCart('${r.id}')">🧺</button>
      </div>
    </div>
  </div>`;
}
function renderRecipes() {
  const list = getFilteredRecipes();
  $('results-count').textContent = list.length;
  const empty = $('catalog-empty');
  if (!list.length) {
    $('recipe-list').innerHTML = '';
    empty.style.display = 'block';
    empty.innerHTML = recipes.length === 0
      ? `<div class="empty-ico">📖</div><h3>Книга пока пуста</h3><p>Добавьте первый рецепт — вставьте текст, ссылку или запишите вручную.</p>
         <div class="empty-actions"><button class="btn btn-primary" onclick="showAddMethod('text')">📋 Вставить текст</button>
         <button class="btn btn-outline" onclick="showAddMethod('link')">🔗 По ссылке</button></div>`
      : `<div class="empty-ico">🔎</div><h3>Под такие условия ничего нет</h3><p>Ослабьте фильтры, снимите часть отметок «что есть дома» или добавьте новый рецепт.</p>
         <div class="empty-actions"><button class="btn btn-outline" onclick="resetFilters()">Сбросить условия</button>
         <button class="btn btn-primary" onclick="showAddMethod('text')">Добавить текстом</button></div>`;
  } else {
    empty.style.display = 'none';
    $('recipe-list').innerHTML = list.slice(0, displayCount).map(recipeCardHTML).join('');
  }
  const more = list.length > displayCount;
  $('show-more').style.display = more ? 'inline-flex' : 'none';
  $('show-all').style.display = more ? 'inline-flex' : 'none';
}
function showMoreRecipes() { displayCount += 12; renderRecipes(); }
function showAllRecipes() { displayCount = 100000; renderRecipes(); }
function searchRecipes() { searchQuery = $('search').value.trim(); displayCount = 12; renderRecipes(); }
function filterCategory(cat, btn) {
  currentFilter = cat; displayCount = 12;
  document.querySelectorAll('#category-chips .chip').forEach(c => c.classList.remove('active'));
  btn.classList.add('active'); renderRecipes();
}
function resetFilters() {
  searchQuery = ''; $('search').value = ''; currentFilter = 'all'; displayCount = 12;
  document.querySelectorAll('#category-chips .chip').forEach((c, i) => c.classList.toggle('active', i === 0));
  resetSmartSearch();
}
function surpriseMe() {
  const list = getFilteredRecipes();
  if (!list.length) return showToast('Нет рецептов под эти условия');
  openRecipe(list[Math.floor(Math.random() * list.length)].id);
}

// ---------------- smart search ----------------
function toggleSmartSearch() {
  smartOn = !smartOn;
  $('smart-panel').style.display = smartOn ? 'block' : 'none';
  $('smart-status').textContent = smartOn ? 'подбор включён' : 'подбор выключен';
  $('smart-arrow').textContent = smartOn ? '▲' : '▼';
  if (smartOn) { renderHomeProducts(); $('smart-panel').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  renderRecipes();
}
function renderHomeProducts() {
  const all = [...new Set(recipes.flatMap(r => (r.ingredients || []).map(i => i.name)))].sort((a, b) => a.localeCompare(b, 'ru'));
  $('home-products').innerHTML = all.map(p =>
    `<button class="chip ${S.homeProducts.includes(p) ? 'active' : ''}" data-product="${esc(p)}">${esc(p)}</button>`).join('')
    || '<span class="muted">Продукты появятся, когда добавите рецепты</span>';
  $('marked-count').textContent = S.homeProducts.length;
}
function toggleHomeProduct(p) {
  S.homeProducts = S.homeProducts.includes(p) ? S.homeProducts.filter(x => x !== p) : [...S.homeProducts, p];
  saveState(); renderHomeProducts(); renderRecipes();
}
function markAllProducts() {
  S.homeProducts = [...new Set(recipes.flatMap(r => (r.ingredients || []).map(i => i.name)))];
  saveState(); renderHomeProducts(); renderRecipes();
}
function clearAllProducts() { S.homeProducts = []; saveState(); renderHomeProducts(); renderRecipes(); }
function updateTimeFilter() {
  const v = +$('f-time').value;
  $('f-time-val').textContent = v >= 180 ? 'без ограничений' : `до ${v} мин`;
  applySmartSearch();
}
function updateMissingFilter() {
  $('f-missing-val').textContent = `${$('f-missing').value} ингредиентов`; applySmartSearch();
}
function applySmartSearch() { displayCount = 12; renderRecipes(); }
function resetSmartSearch() {
  $('f-time').value = 180; $('f-missing').value = 8;
  $('f-difficulty').value = ''; $('f-category').value = ''; $('f-sort').value = 'match';
  $('f-favorites').checked = false; $('f-video').checked = false;
  $('f-time-val').textContent = 'без ограничений'; $('f-missing-val').textContent = '8 ингредиентов';
  S.homeProducts = []; saveState(); renderHomeProducts(); renderRecipes();
}

// ---------------- favorites / bookmarks / marks ----------------
function toggleFavorite(id) {
  S.favorites = S.favorites.includes(id) ? S.favorites.filter(x => x !== id) : [...S.favorites, id];
  commit();
}
function toggleBookmark(id) {
  S.bookmarks = S.bookmarks.includes(id) ? S.bookmarks.filter(x => x !== id) : [...S.bookmarks, id];
  commit();
}
function toggleFavoriteDetail() {
  if (!currentRecipe) return; toggleFavorite(currentRecipe.id);
  const b = $('d-fav'); b.textContent = S.favorites.includes(currentRecipe.id) ? '❤️' : '🤍';
  b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
}
function toggleBookmarkDetail() {
  if (!currentRecipe) return; toggleBookmark(currentRecipe.id);
  $('d-bookmark').textContent = S.bookmarks.includes(currentRecipe.id) ? '🔖' : '📑';
}
function marksButtonsHTML(id, active) {
  return MARKS.map(x => `<button class="mark-btn ${active.includes(x.m) ? 'active' : ''}" title="${x.t}"
    onclick="toggleMark('${id}','${x.m}')">${x.m}</button>`).join('');
}
function openFamilyMarks(id) {
  const r = recipes.find(x => x.id === id); if (!r) return;
  marksRecipeId = id;
  $('marks-title').textContent = r.title;
  $('marks-container').innerHTML = marksButtonsHTML(id, S.familyMarks[id] || []);
  openModal('modal-marks');
}
function toggleMark(id, mark) {
  let m = S.familyMarks[id] || [];
  if (m.includes(mark)) m = m.filter(x => x !== mark);
  else { m = m.filter(x => x !== OPPOSITE[mark]); m.push(mark); }
  if (m.length) S.familyMarks[id] = m; else delete S.familyMarks[id];
  commit();
  if (marksRecipeId === id && $('modal-marks').style.display !== 'none')
    $('marks-container').innerHTML = marksButtonsHTML(id, S.familyMarks[id] || []);
  if (currentRecipe && currentRecipe.id === id && $('modal-detail').style.display !== 'none') {
    const dm = $('detail-marks'); if (dm) dm.innerHTML = marksButtonsHTML(id, S.familyMarks[id] || []);
  }
}

// ---------------- recipe detail + portions ----------------
function scaleAmount(ing, k) {
  const a = num(ing.amount);
  if (a === '' || a <= 0) return null;
  let v = a * k;
  v = ing.unit === 'шт' ? Math.round(v * 2) / 2 : (v >= 100 ? Math.round(v) : Math.round(v * 10) / 10);
  return { v, base: a };
}
function detailIngredientsHTML() {
  const r = currentRecipe, k = detailPortions / detailBase;
  const ings = r.ingredients || [];
  let html = '', lastGroup = null;
  ings.forEach((ing, i) => {
    if (ing.group && ing.group !== lastGroup) { html += `<div class="ing-group">${esc(ing.group)}</div>`; lastGroup = ing.group; }
    const sc = scaleAmount(ing, k);
    const right = ing.note ? `<span class="ing-note">${esc(ing.note)}</span>`
      : sc ? `<b>${fmt(sc.v)} ${esc(ing.unit || '')}</b>${k !== 1 ? `<small class="ing-base">было ${fmt(sc.base)} ${esc(ing.unit || '')}</small>` : ''}`
      : `<span class="ing-note">по вкусу</span>`;
    html += `<div class="ing-row">
      <label class="ing-left"><input type="checkbox" ${detailChecked.has(i) ? 'checked' : ''} onchange="toggleDetailIng(${i}, this.checked)"><span>${esc(ing.name)}</span></label>
      <span class="ing-right">${right}</span></div>`;
  });
  return html || '<p class="muted">Ингредиенты не указаны — откройте редактор ✏️</p>';
}
function refreshDetailIngredients() {
  $('d-ing-list').innerHTML = detailIngredientsHTML();
  const all = $('d-ing-all');
  if (all) all.checked = detailChecked.size === (currentRecipe.ingredients || []).length && detailChecked.size > 0;
}
function toggleDetailIng(i, on) { on ? detailChecked.add(i) : detailChecked.delete(i); refreshDetailIngredients(); }
function toggleAllDetail(on) {
  detailChecked = on ? new Set((currentRecipe.ingredients || []).map((_, i) => i)) : new Set();
  refreshDetailIngredients();
}
function changePortions(d) {
  detailPortions = Math.min(24, Math.max(1, detailPortions + d));
  $('portion-val').textContent = detailPortions;
  refreshDetailIngredients();
}
function openRecipe(id) {
  currentRecipe = recipes.find(r => r.id === id); if (!currentRecipe) return;
  const r = currentRecipe;
  detailBase = Math.max(1, parseInt(r.servings) || 2);
  detailPortions = detailBase;
  detailChecked = new Set((r.ingredients || []).map((_, i) => i));
  $('d-fav').textContent = S.favorites.includes(id) ? '❤️' : '🤍';
  $('d-bookmark').textContent = S.bookmarks.includes(id) ? '🔖' : '📑';
  const steps = (r.steps || '').split('\n').map(s => s.trim()).filter(Boolean);
  $('detail-content').innerHTML = `
    ${r.img ? `<img class="detail-hero" src="${esc(r.img)}" alt="${esc(r.title)}" onerror="this.remove()">`
            : `<div class="detail-ph" style="background:${catGrad(r.category)}">${catEmoji(r.category)}</div>`}
    <h2 class="detail-title">${esc(r.title)}</h2>
    ${r.description ? `<p class="detail-desc">${esc(r.description)}</p>` : ''}
    <div class="meta-chips">
      ${r.time ? `<span class="meta-chip">⏱ ${esc(r.time)} мин</span>` : ''}
      ${r.difficulty ? `<span class="meta-chip">📊 ${esc(r.difficulty)}</span>` : ''}
      ${r.category ? `<span class="meta-chip">🏷 ${esc(r.category)}</span>` : ''}
      ${r.calories ? `<span class="meta-chip">🔥 ${esc(r.calories)} ккал</span>` : ''}
    </div>
    <div class="portion-row"><span>Порции</span>
      <div class="stepper">
        <button class="step-btn minus" onclick="changePortions(-1)">−</button>
        <span class="portion-val" id="portion-val">${detailPortions}</span>
        <button class="step-btn plus" onclick="changePortions(1)">+</button>
      </div>
    </div>
    <div class="ing-head"><h3>🥕 Ингредиенты</h3>
      <label class="ing-all"><input type="checkbox" id="d-ing-all" checked onchange="toggleAllDetail(this.checked)"> выбрать все</label>
    </div>
    <div id="d-ing-list">${detailIngredientsHTML()}</div>
    <div class="detail-add-row"><button class="btn btn-green btn-block" onclick="addDetailToCart()">🧺 В корзину выбранные продукты</button></div>
    ${steps.length ? `<h3>👩‍🍳 Приготовление</h3><ol class="steps-list">${steps.map((s, i) =>
      `<li><span class="step-num">${i + 1}</span><span>${esc(s.replace(/^\d+[.)]\s*/, ''))}</span></li>`).join('')}</ol>` : ''}
    <h3>👨‍👩‍👦 Отметки семьи</h3>
    <div class="marks-row" id="detail-marks">${marksButtonsHTML(id, S.familyMarks[id] || [])}</div>
    ${r.video ? `<button class="btn btn-outline" onclick="openVideo()">▶️ Смотреть видео</button>` : ''}
    ${r.source ? `<a class="source-link" href="${esc(r.source)}" target="_blank" rel="noopener">🔗 Источник рецепта</a>` : ''}`;
  openModal('modal-detail');
}
function addDetailToCart() {
  if (!currentRecipe) return;
  const ings = currentRecipe.ingredients || [];
  if (!detailChecked.size) return showToast('Отметьте продукты галочками');
  const k = detailPortions / detailBase;
  const items = [...detailChecked].sort((a, b) => a - b).map(i => {
    const ing = ings[i]; const sc = scaleAmount(ing, k);
    return { name: ing.name, amount: sc ? sc.v : '', unit: sc ? (ing.unit || '') : '', note: ing.note || (sc ? '' : 'по вкусу') };
  });
  mergeCart(items);
  showToast(`Добавлено позиций: ${items.length} 🧺`);
  const b = $('nav-cart-badge'); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
}
function quickAddToCart(id) {
  const r = recipes.find(x => x.id === id);
  if (!r || !(r.ingredients || []).length) return showToast('У рецепта нет ингредиентов');
  mergeCart(r.ingredients.map(i => ({ name: i.name, amount: num(i.amount), unit: i.unit || '', note: i.note || '' })));
  showToast('Продукты добавлены в корзину 🧺');
}
function confirmDeleteCurrent() {
  if (!currentRecipe) return;
  const r = currentRecipe;
  showConfirm(`Удалить «${r.title}»? Действие нельзя отменить.`, 'Удалить', async () => {
    await deleteRecipe(r.id); closeModal('modal-detail'); currentRecipe = null;
  });
}

// ---------------- video ----------------
function videoEmbed(url) {
  let m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/);
  if (m) return 'https://www.youtube.com/embed/' + m[1];
  m = url.match(/rutube\.ru\/video\/([a-z0-9]+)/i);
  if (m) return 'https://rutube.ru/play/embed/' + m[1];
  m = url.match(/vimeo\.com\/(\d+)/);
  if (m) return 'https://player.vimeo.com/video/' + m[1];
  return null;
}
function openVideo() {
  const url = currentRecipe?.video; if (!url) return;
  const embed = videoEmbed(url);
  $('video-container').innerHTML = embed
    ? `<div class="video-wrap"><iframe src="${esc(embed)}" allowfullscreen allow="autoplay; encrypted-media" loading="lazy"></iframe></div>`
    : `<p class="muted">Этот сайт нельзя встроить.</p><a class="btn btn-primary" href="${esc(url)}" target="_blank" rel="noopener">Открыть видео ↗</a>`;
  openModal('modal-video');
}

// ---------------- shelf / book / family ----------------
function switchShelfTab(tab, btn) {
  currentShelfTab = tab;
  document.querySelectorAll('#page-shelf .tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active'); renderShelf();
}
function renderShelf() {
  const ids = currentShelfTab === 'favorites' ? S.favorites : S.bookmarks;
  const list = recipes.filter(r => ids.includes(r.id));
  $('shelf-count').textContent = list.length;
  $('shelf-list').innerHTML = list.map(recipeCardHTML).join('');
  $('shelf-empty').style.display = list.length ? 'none' : 'block';
}
function switchBookTab(tab, btn) {
  currentBookTab = tab;
  document.querySelectorAll('#page-book .tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active'); renderBook();
}
function renderBook() {
  let list = currentBookTab === 'own' ? recipes.filter(r => r.isOwn)
    : currentBookTab === 'modified' ? recipes.filter(r => r.isModified)
    : recipes.filter(r => (S.familyMarks[r.id] || []).length);
  const src = $('book-source').value;
  if (src !== 'all') list = list.filter(r => r.addMethod === src);
  $('book-count').textContent = list.length;
  $('book-list').innerHTML = list.map(recipeCardHTML).join('');
  $('book-empty').style.display = list.length ? 'none' : 'block';
}
function renderFamily() {
  const marked = recipes.filter(r => (S.familyMarks[r.id] || []).length);
  $('family-list').innerHTML = marked.length
    ? marked.map(r => `<div class="fam-row" onclick="openRecipe('${r.id}')">
        <span class="fam-title">${esc(r.title)}</span><span class="fam-marks">${S.familyMarks[r.id].join(' ')}</span></div>`).join('')
    : '<p class="muted">Пока нет оценённых блюд. Нажмите 🙂 на карточке рецепта.</p>';
}

// ---------------- weekly menu ----------------
function renderWeeklyMenu() {
  $('weekly-menu').innerHTML = DAYS.map(day => `<div class="day-card">
    <div class="day-title">${day}</div>
    ${MEALS.map(meal => {
      const r = recipes.find(x => x.id === S.weeklyMenu[`${day}-${meal}`]);
      return `<div class="meal-slot">
        <div><div class="meal-type">${meal}</div><div class="meal-name ${r ? '' : 'empty'}">${r ? esc(r.title) : 'Не выбрано'}</div></div>
        <div class="meal-actions">
          <button class="btn btn-outline btn-sm" onclick="selectMeal('${day}','${meal}')">Выбрать</button>
          ${r ? `<button class="cart-del" onclick="clearMeal('${day}','${meal}')" title="Убрать">✕</button>` : ''}
        </div></div>`;
    }).join('')}</div>`).join('');
}
function selectMeal(day, meal) {
  if (!recipes.length) return showToast('Сначала добавьте рецепты');
  pickerTarget = { day, meal };
  $('picker-title').textContent = `${day} · ${meal}`;
  $('picker-search').value = ''; renderPickerList(); openModal('modal-picker');
}
function renderPickerList() {
  const q = $('picker-search').value.trim().toLowerCase();
  const list = recipes.filter(r => !q || r.title.toLowerCase().includes(q));
  $('picker-list').innerHTML = list.map(r =>
    `<button class="picker-item" onclick="pickRecipe('${r.id}')"><span>${esc(r.title)}</span>
     <span class="picker-meta">${r.time ? '⏱ ' + esc(r.time) + ' мин · ' : ''}${esc(r.category || '')}</span></button>`).join('')
    || '<p class="muted">Ничего не найдено</p>';
}
function pickRecipe(id) {
  if (!pickerTarget) return;
  S.weeklyMenu[`${pickerTarget.day}-${pickerTarget.meal}`] = id;
  commit(); closeModal('modal-picker'); showToast('Блюдо добавлено в меню 📅');
}
function clearMeal(day, meal) { delete S.weeklyMenu[`${day}-${meal}`]; commit(); }
function autoFillMenu() {
  if (!recipes.length) return showToast('Сначала добавьте рецепты');
  const pool = cats => { const p = recipes.filter(r => cats.includes(r.category)); return p.length ? p : recipes; };
  const pick = (arr, used) => {
    for (let i = 0; i < 6; i++) { const r = arr[Math.floor(Math.random() * arr.length)]; if (!used.has(r.id)) { used.add(r.id); return r; } }
    return arr[Math.floor(Math.random() * arr.length)];
  };
  DAYS.forEach(day => {
    const used = new Set();
    MEALS.forEach(meal => {
      const cats = meal === 'Завтрак' ? ['Завтраки'] : meal === 'Обед' ? ['Супы','Салаты','Горячее'] : ['Горячее','Салаты','Закуски'];
      S.weeklyMenu[`${day}-${meal}`] = pick(pool(cats), used).id;
    });
  });
  commit(); showToast('Меню собрано автоматически ✨');
}
function confirmClearMenu() { showConfirm('Очистить всё меню недели?', 'Очистить', () => { S.weeklyMenu = {}; commit(); showToast('Меню очищено'); }); }
function collectFromMenu() {
  const entries = Object.values(S.weeklyMenu);
  if (!entries.length) return showToast('Меню пустое');
  const items = [];
  entries.forEach(id => {
    const r = recipes.find(x => x.id === id);
    (r?.ingredients || []).forEach(i => items.push({ name: i.name, amount: num(i.amount), unit: i.unit || '', note: i.note || '' }));
  });
  mergeCart(items); showToast(`Покупки из меню собраны 🧺`); switchSection('cart');
}

// ---------------- cart ----------------
function normalizeItem(it) {
  let amount = num(it.amount), unit = (it.unit || '').trim(), note = it.note || '';
  if (unit === 'кг' && amount !== '') { amount *= 1000; unit = 'г'; }
  if (unit === 'л' && amount !== '') { amount *= 1000; unit = 'мл'; }
  if (/по вкусу|по желанию/i.test(unit)) { note = unit; unit = ''; amount = ''; }
  if (amount === '' && !unit && !note) note = 'по вкусу';
  return { name: (it.name || '').trim(), amount, unit, note, purchased: false };
}
function mergeCart(items) {
  items.map(normalizeItem).forEach(it => {
    if (!it.name) return;
    const key = it.name.toLowerCase() + '|' + it.unit;
    const ex = S.cart.find(c => c.name.toLowerCase() + '|' + c.unit === key);
    if (ex) { if (num(ex.amount) !== '' && it.amount !== '') ex.amount = num(ex.amount) + it.amount; }
    else S.cart.push(it);
  });
  commit();
}
function cartItemHTML(item, idx) {
  const qty = item.amount !== '' && item.amount != null
    ? `<span class="cart-qty"><input type="number" class="cart-amount" step="any" min="0" value="${item.amount}" onchange="updateCartAmount(${idx}, this.value)"> ${esc(item.unit || '')}</span>`
    : `<span class="cart-qty cart-note">${esc(item.note || item.unit || 'по вкусу')}</span>`;
  return `<div class="cart-item ${item.purchased ? 'purchased' : ''}">
    <input type="checkbox" ${item.purchased ? 'checked' : ''} onchange="togglePurchased(${idx})" title="Куплено">
    <div class="cart-info"><div class="cart-name">${esc(item.name)}</div>${qty}</div>
    <button class="cart-del" onclick="removeFromCart(${idx})" title="Убрать">✕</button></div>`;
}
const DEPTS = [
  ['🧂 Специи и приправы', ['соль','перец ч','перец мол','паприк','куркум','кориц','ванил','мускат','лавров','гвоздик','приправ','специ','хмели']],
  ['🥛 Молочное и яйца', ['молок','сливк','сметан','творог','сыр','пармезан','моцарелл','йогурт','кефир','яйц','желток','масло сливочн','маргарин']],
  ['🥩 Мясо и рыба', ['курин','куриц','говядин','свинин','фарш','бекон','ветчин','колбас','сосис','индейк','рыб','лосос','сельд','селёд','селед','креветк','кальмар','филе','мяс','тунец']],
  ['🥬 Овощи, фрукты и зелень', ['картоф','лук','морков','чеснок','помидор','томат','огурец','капуст','кабачок','баклажан','яблок','банан','лимон','апельсин','зелен','укроп','петрушк','базилик','салат','авокадо','гриб','свекл','тыкв','ягод','перец болг']],
  ['🌾 Бакалея', ['мука','крупа','рис','гречк','овсян','макарон','спагетти','лапш','сахар','крахмал','разрыхлит','дрожж','какао','шоколад','орех','мед','мёд','варень','масло','уксус','соус','паста','консерв','фасол','горох','чечевиц','хлеб','батон','лаваш','сухар']]
];
function deptOf(name) {
  const n = name.toLowerCase();
  for (const [title, keys] of DEPTS) if (keys.some(k => n.includes(k))) return title;
  return '🧺 Прочее';
}
function renderCart() {
  $('cart-count').textContent = S.cart.length;
  const box = $('cart-items');
  $('cart-empty').style.display = S.cart.length ? 'none' : 'block';
  if (!S.cart.length) { box.innerHTML = ''; return; }
  if (cartView === 'list') box.innerHTML = S.cart.map((it, i) => cartItemHTML(it, i)).join('');
  else {
    const groups = {};
    S.cart.forEach((it, i) => { const d = deptOf(it.name); (groups[d] = groups[d] || []).push([it, i]); });
    box.innerHTML = Object.entries(groups).map(([d, items]) =>
      `<div class="dept-title">${d}</div>` + items.map(([it, i]) => cartItemHTML(it, i)).join('')).join('');
  }
}
function switchCartView(view, btn) {
  cartView = view;
  document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active'); renderCart();
}
function updateCartAmount(idx, val) {
  const v = parseFloat(val);
  if (!isNaN(v) && v >= 0) { S.cart[idx].amount = v; commit(); } else renderCart();
}
function togglePurchased(idx) { S.cart[idx].purchased = !S.cart[idx].purchased; commit(); }
function removeFromCart(idx) { S.cart.splice(idx, 1); commit(); }
function removePurchased() {
  const n = S.cart.filter(i => i.purchased).length;
  if (!n) return showToast('Нет отмеченных как купленные');
  S.cart = S.cart.filter(i => !i.purchased); commit(); showToast(`Убрано позиций: ${n}`);
}
function confirmClearCart() { showConfirm('Очистить весь список покупок?', 'Очистить', () => { S.cart = []; commit(); showToast('Корзина очищена'); }); }
function copyCartList() {
  if (!S.cart.length) return showToast('Список пуст');
  const text = '🧺 Список покупок MYKITCHEN\n' + S.cart.map(i =>
    `• ${i.name} — ${i.amount !== '' && i.amount != null ? fmt(num(i.amount)) + ' ' + i.unit : (i.note || 'по вкусу')}`).join('\n');
  navigator.clipboard.writeText(text).then(() => showToast('Список скопирован 📋')).catch(() => showToast('Не удалось скопировать'));
}

// ---------------- add: tabs / text parser ----------------
function showAddMethod(method) {
  openModal('modal-add');
  switchAddMethod(method, document.querySelector(`.method-btn[data-method="${method}"]`));
}
function switchAddMethod(method, btn) {
  document.querySelectorAll('.method-btn').forEach(b => b.classList.remove('active'));
  btn?.classList.add('active');
  document.querySelectorAll('.method-panel').forEach(p => p.style.display = 'none');
  $('method-' + method).style.display = 'block';
}
function pasteFromClipboard() {
  navigator.clipboard.readText().then(t => { $('recipe-text').value = t; }).catch(() => showToast('Разрешите доступ к буферу обмена'));
}
function clearTextInput() { $('recipe-text').value = ''; }
function fillExampleText() {
  $('recipe-text').value = `Оладьи на кефире
Порции: 4
Время: 25 минут
Ингредиенты:
Кефир — 500 мл
Мука — 250 г
Яйцо — 1 шт
Сахар — 2 ст. л.
Сода — 0,5 ч. л.
Соль по вкусу
Масло растительное — 3 ст. л.
Для подачи:
Сметана — по вкусу
Мёд — по желанию
Приготовление:
1. Смешайте кефир с яйцом, сахаром и солью.
2. Всыпьте соду, перемешайте и оставьте на 5 минут.
3. Постепенно введите муку — тесто как густая сметана.
4. Жарьте на разогретом масле по 2–3 минуты с каждой стороны.
5. Подавайте со сметаной и мёдом.`;
}
function canonUnit(rest, amount) {
  const u = rest.toLowerCase().trim();
  if (!u) return { unit: 'шт', amount };
  if (/^ст\.?\s*л|стол/.test(u)) return { unit: 'ст. л.', amount };
  if (/^ч\.?\s*л|чайн/.test(u)) return { unit: 'ч. л.', amount };
  if (/^кг|килограмм/.test(u)) return { unit: 'г', amount: amount === '' ? '' : amount * 1000 };
  if (/^мл|миллилитр/.test(u)) return { unit: 'мл', amount };
  if (/^л$|^литр/.test(u)) return { unit: 'мл', amount: amount === '' ? '' : amount * 1000 };
  if (/^гр|^г$|грамм/.test(u)) return { unit: 'г', amount };
  if (/^шт|штук/.test(u)) return { unit: 'шт', amount };
  if (u.length <= 14) return { unit: rest.trim(), amount };
  return { unit: '', amount, note: rest.trim() };
}
function parseAmountPart(part) {
  const p = part.trim();
  if (/по вкусу|по желанию|на глаз/i.test(p)) return { amount: '', unit: '', note: p };
  const m = p.match(/^(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?\s*(.*)$/);
  if (!m) return { amount: '', unit: '', note: p };
  return canonUnit(m[2], num(m[1]));
}
function parseIngredientLine(line, group) {
  let s = line.replace(/^[\s•·*\-–—]+/, '').replace(/^\d+[.)]\s+/, '').trim();
  if (!s) return null;
  let m = s.match(/^(.+?)\s*[—–\-:]\s*(.+)$/);
  let name, part;
  if (m && /\d|по вкусу|по желанию/i.test(m[2])) { name = m[1]; part = m[2]; }
  else if ((m = s.match(/^(\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+)?)\s*(кг|г|гр|мл|л|шт\.?|штук\w*|ст\.?\s*л\.?|ч\.?\s*л\.?|стакан\w*|щепотк\w*|зубчик\w*|пучок\w*|ломтик\w*|пакетик\w*)?\s+(.+)$/i))) {
    name = m[3]; part = m[1] + ' ' + (m[2] || '');
  }
  else if ((m = s.match(/^(.+?)\s+(\d+(?:[.,]\d+)?)\s*(кг|г|гр|мл|л|шт\.?|ст\.?\s*л\.?|ч\.?\s*л\.?)?$/i))) { name = m[1]; part = m[2] + ' ' + (m[3] || ''); }
  else if (/по вкусу|по желанию/i.test(s)) { name = s.replace(/\s*[-–—]?\s*по (вкусу|желанию).*$/i, ''); return { name: cap(name), amount: '', unit: '', note: 'по вкусу', group }; }
  else { name = s; part = ''; }
  const a = parseAmountPart(part);
  return { name: cap(name.trim()), amount: a.amount, unit: a.unit, note: a.note || '', group: group || '' };
}
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
function guessCategory(text) {
  const t = text.toLowerCase();
  if (/суп|борщ|бульон|уха|солянк/.test(t)) return 'Супы';
  if (/салат/.test(t)) return 'Салаты';
  if (/торт|пирожн|десерт|мусс|чизкейк|морожен/.test(t)) return 'Десерты';
  if (/оладь|блин|пирог|кекс|печень|хлеб|булоч|выпеч|сырник/.test(t)) return 'Выпечка';
  if (/каша|омлет|яичниц|завтрак|гранол/.test(t)) return 'Завтраки';
  if (/компот|смузи|коктейл|лимонад|напиток|кисель/.test(t)) return 'Напитки';
  if (/закуск|бутерброд|канапе|тарталетк/.test(t)) return 'Закуски';
  return 'Горячее';
}
function parseRecipeText() {
  const text = $('recipe-text').value.trim();
  if (!text) return showToast('Вставьте текст рецепта');
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  let title = lines[0], ingredients = [], steps = [], mode = '', group = '';
  let time = '', servings = '', calories = '', difficulty = '';
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i], low = line.toLowerCase();
    if (/^(ингредиенты|состав|продукты|вам понадобится|для блюда|для подачи|для соуса|для теста|для крема|для начинки)/i.test(low)) {
      mode = 'ing'; group = /^для /i.test(low) ? cap(line.replace(/:$/, '')) : ''; continue;
    }
    if (/^(приготовление|пошагов|шаги|как готовить|инструкция|способ приготовления)/i.test(low)) { mode = 'steps'; continue; }
    let m;
    if ((m = low.match(/порци\w*\D{0,10}(\d+)/)) || (m = low.match(/(\d+)\s*порци/))) { servings = m[1]; continue; }
    if ((m = low.match(/(\d+)\s*(?:мин|минут)/))) { time = m[1]; continue; }
    if ((m = low.match(/(\d+)\s*ккал|калорий\w*\D{0,6}(\d+)/))) { calories = m[1] || m[2]; continue; }
    if (/^сложность/.test(low)) { difficulty = /легко|лёгк/i.test(low) ? 'Легко' : /сложн/i.test(low) ? 'Сложно' : 'Средне'; continue; }
    if (mode === 'ing') { const ing = parseIngredientLine(line, group); if (ing) ingredients.push(ing); }
    else if (mode === 'steps') steps.push(line.replace(/^\d+[.)]\s*/, ''));
    else if (/\d/.test(line) && /(—|–|-)\s*\d|по вкусу|\d+\s*(г|гр|мл|шт|ст|ч)\b/i.test(line)) { const ing = parseIngredientLine(line, ''); if (ing) ingredients.push(ing); }
    else if (/^\d+[.)]/.test(line) || line.length > 60) steps.push(line.replace(/^\d+[.)]\s*/, ''));
  }
  parsedRecipe = {
    title, description: '', category: guessCategory(text), time, servings, calories, difficulty,
    ingredients, steps: steps.join('\n'), addMethod: 'text', isOwn: true
  };
  showParsedPreview();
}

// ---------------- add: link parser ----------------
function findRecipeLD(node) {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) { for (const x of node) { const r = findRecipeLD(x); if (r) return r; } return null; }
  const t = node['@type'];
  if (t === 'Recipe' || (Array.isArray(t) && t.includes('Recipe'))) return node;
  if (node['@graph']) return findRecipeLD(node['@graph']);
  return null;
}
function ldInstructions(inst) {
  if (!inst) return [];
  if (typeof inst === 'string') return inst.split(/\n+/).map(s => s.trim()).filter(Boolean);
  if (Array.isArray(inst)) return inst.flatMap(x => {
    if (typeof x === 'string') return [x];
    if (x['@type'] === 'HowToSection') return ldInstructions(x.itemListElement);
    return [x.text || x.name || ''].filter(Boolean);
  });
  return [];
}
function isoDurationMin(d) {
  const m = String(d || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?/);
  return m ? (+m[1] || 0) * 60 + (+m[2] || 0) || '' : '';
}
async function parseRecipeLink() {
  const url = $('recipe-link').value.trim();
  if (!url) return showToast('Введите ссылку');
  $('link-loading').style.display = 'block';
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    const resp = await fetch('https://api.allorigins.win/get?url=' + encodeURIComponent(url), { signal: ctrl.signal });
    clearTimeout(timer);
    const data = await resp.json();
    const docu = new DOMParser().parseFromString(data.contents || '', 'text/html');
    let ld = null;
    docu.querySelectorAll('script[type="application/ld+json"]').forEach(s => {
      if (ld) return; try { ld = findRecipeLD(JSON.parse(s.textContent)); } catch {}
    });
    let title, ings = [], steps = [], img = '', time = '', servings = '', desc = '';
    if (ld) {
      title = ld.name; desc = ld.description || '';
      ings = (ld.recipeIngredient || []).map(x => parseIngredientLine(String(x), '')).filter(Boolean);
      steps = ldInstructions(ld.recipeInstructions);
      time = isoDurationMin(ld.totalTime || ld.cookTime);
      servings = String(ld.recipeYield || '').match(/\d+/)?.[0] || '';
      img = Array.isArray(ld.image) ? (typeof ld.image[0] === 'string' ? ld.image[0] : ld.image[0]?.url) : (ld.image?.url || ld.image || '');
    } else {
      title = docu.querySelector('h1')?.textContent?.trim();
      docu.querySelectorAll('[itemprop="recipeIngredient"], .recipe-ingredients li, li.ingredient').forEach(el => {
        const ing = parseIngredientLine(el.textContent.trim(), ''); if (ing) ings.push(ing);
      });
      docu.querySelectorAll('[itemprop="recipeInstructions"] li, .recipe-steps li, ol.instructions li').forEach(el => steps.push(el.textContent.trim()));
      img = docu.querySelector('meta[property="og:image"]')?.content || '';
    }
    if (!title || (!ings.length && !steps.length)) throw new Error('no-data');
    parsedRecipe = {
      title, description: String(desc).slice(0, 300), category: guessCategory(title + ' ' + steps.join(' ')),
      time, servings, difficulty: '', calories: '', img: typeof img === 'string' ? img : '',
      ingredients: ings, steps: steps.join('\n'), source: url, addMethod: 'link', isOwn: true
    };
    $('link-loading').style.display = 'none';
    showParsedPreview();
  } catch (e) {
    console.error(e); $('link-loading').style.display = 'none';
    showToast('Сайт не отдал рецепт. Скопируйте текст и вкладка «Вставить текст» поможет.');
  }
}
function showParsedPreview() {
  if (!parsedRecipe) return;
  const p = parsedRecipe;
  $('preview-content').innerHTML = `
    <h2 class="detail-title">${esc(p.title)}</h2>
    <div class="meta-chips">
      ${p.category ? `<span class="meta-chip">🏷 ${esc(p.category)}</span>` : ''}
      ${p.time ? `<span class="meta-chip">⏱ ${esc(p.time)} мин</span>` : ''}
      ${p.servings ? `<span class="meta-chip">👥 ${esc(p.servings)} порций</span>` : ''}
    </div>
    ${p.ingredients.length ? `<h3>🥕 Ингредиенты (${p.ingredients.length})</h3>
      ${p.ingredients.map(i => `<div class="ing-row"><span class="ing-left">${esc(i.name)}</span>
        <span class="ing-right">${i.amount !== '' ? `<b>${fmt(num(i.amount))} ${esc(i.unit)}</b>` : `<span class="ing-note">${esc(i.note || 'по вкусу')}</span>`}</span></div>`).join('')}`
      : '<p class="muted">⚠️ Ингредиенты не распознаны — после сохранения добавьте их в редакторе.</p>'}
    ${p.steps ? `<h3 style="margin-top:16px;">👩‍🍳 Приготовление</h3>
      <ol class="steps-list">${p.steps.split('\n').filter(Boolean).map((s, i) =>
        `<li><span class="step-num">${i + 1}</span><span>${esc(s)}</span></li>`).join('')}</ol>` : ''}
    <p class="muted">После сохранения рецепт можно отредактировать ✏️</p>`;
  closeModal('modal-add'); openModal('modal-preview');
}
function backFromPreview() { closeModal('modal-preview'); openModal('modal-add'); }
async function saveParsedRecipe() {
  if (!parsedRecipe) return;
  const id = await addRecipe(parsedRecipe);
  if (id) {
    closeModal('modal-preview'); parsedRecipe = null;
    $('recipe-text').value = ''; $('recipe-link').value = '';
    showToast('Рецепт сохранён в книгу 📖');
  }
}

// ---------------- add: manual / editor ----------------
function addIngredientRow(cid, ing) {
  const row = document.createElement('div');
  row.className = 'ing-edit-row';
  row.innerHTML = `<input class="ing-name" placeholder="Продукт" value="${esc(ing?.name || '')}">
    <input class="ing-amount" type="number" step="any" min="0" placeholder="Кол-во" value="${ing?.amount ?? ''}">
    <input class="ing-unit" placeholder="г / шт / по вкусу" value="${esc(ing?.unit || ing?.note || '')}">
    <button class="remove-btn" onclick="removeIngredient(this)" title="Удалить">✕</button>`;
  $(cid).appendChild(row);
}
function removeIngredient(btn) { btn.parentElement.remove(); }
function collectRows(cid) {
  const out = [];
  document.querySelectorAll(`#${cid} .ing-edit-row`).forEach(row => {
    const name = row.querySelector('.ing-name').value.trim();
    if (!name) return;
    const unitRaw = row.querySelector('.ing-unit').value.trim();
    const it = normalizeItem({ name, amount: row.querySelector('.ing-amount').value, unit: unitRaw });
    out.push({ name: it.name, amount: it.amount, unit: it.unit, note: it.note, group: '' });
  });
  return out;
}
async function saveManualRecipe() {
  const title = $('m-title').value.trim();
  if (!title) return showToast('Введите название');
  const ingredients = collectRows('m-ingredients');
  if (!ingredients.length) return showToast('Добавьте хотя бы один ингредиент');
  const id = await addRecipe({
    title, description: $('m-desc').value.trim(), category: $('m-category').value,
    time: $('m-time').value, servings: $('m-servings').value, difficulty: $('m-difficulty').value,
    ingredients, steps: $('m-steps').value, isOwn: true, addMethod: 'manual'
  });
  if (id) {
    closeModal('modal-add'); showToast('Рецепт сохранён 📖');
    ['m-title','m-desc','m-time','m-servings','m-steps'].forEach(x => $(x).value = '');
    $('m-ingredients').innerHTML = '';
  }
}
function openEditor(recipe) {
  editingRecipe = recipe;
  $('e-title').value = recipe.title || ''; $('e-desc').value = recipe.description || '';
  $('e-category').value = recipe.category || 'Горячее'; $('e-time').value = recipe.time || '';
  $('e-servings').value = recipe.servings || ''; $('e-calories').value = recipe.calories || '';
  $('e-difficulty').value = recipe.difficulty || 'Легко'; $('e-video').value = recipe.video || '';
  $('e-steps').value = recipe.steps || ''; $('e-source').value = recipe.source || '';
  $('e-ingredients').innerHTML = '';
  (recipe.ingredients || []).forEach(i => addIngredientRow('e-ingredients', i));
  if (!(recipe.ingredients || []).length) addIngredientRow('e-ingredients');
  editMarks = [...(S.familyMarks[recipe.id] || [])];
  renderEditMarks();
  editImg = recipe.img || ''; renderCover();
  $('e-photo-url-row').style.display = 'none';
  openModal('modal-editor');
}
function renderEditMarks() {
  $('e-marks').innerHTML = MARKS.map(x =>
    `<button class="mark-btn ${editMarks.includes(x.m) ? 'active' : ''}" title="${x.t}" onclick="toggleEditMark('${x.m}')">${x.m}</button>`).join('');
}
function toggleEditMark(m) {
  if (editMarks.includes(m)) editMarks = editMarks.filter(x => x !== m);
  else { editMarks = editMarks.filter(x => x !== OPPOSITE[m]); editMarks.push(m); }
  renderEditMarks();
}
function editCurrentRecipe() {
  if (!currentRecipe) return;
  closeModal('modal-detail'); openEditor(currentRecipe);
}
async function saveEditedRecipe() {
  if (!editingRecipe) return;
  const title = $('e-title').value.trim();
  if (!title) return showToast('Введите название');
  const ok = await updateRecipe(editingRecipe.id, {
    title, description: $('e-desc').value.trim(), category: $('e-category').value,
    time: $('e-time').value, servings: $('e-servings').value, calories: $('e-calories').value,
    difficulty: $('e-difficulty').value, video: $('e-video').value.trim(),
    steps: $('e-steps').value, source: $('e-source').value.trim(),
    ingredients: collectRows('e-ingredients'), img: editImg, isModified: true
  });
  if (ok) {
    if (editMarks.length) S.familyMarks[editingRecipe.id] = editMarks;
    else delete S.familyMarks[editingRecipe.id];
    commit(); closeModal('modal-editor'); editingRecipe = null;
    showToast('Рецепт обновлён ✅');
  }
}
// photo
function renderCover() {
  $('e-cover-preview').innerHTML = editImg
    ? `<img src="${esc(editImg)}" alt="Обложка" onerror="this.parentElement.innerHTML='⚠️ Фото не загрузилось'">`
    : 'Иллюстрация без фото 🍽';
}
function uploadPhoto() { $('e-photo-file').click(); }
function handlePhotoFile(input) {
  const file = input.files[0]; if (!file) return;
  if (file.size > 8 * 1024 * 1024) return showToast('Файл больше 8 МБ');
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const max = 900, k = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      editImg = cv.toDataURL('image/jpeg', 0.82); renderCover(); showToast('Фото загружено 📸');
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file); input.value = '';
}
function photoFromLink() { $('e-photo-url-row').style.display = 'flex'; $('e-photo-url').focus(); }
function applyPhotoUrl() {
  const u = $('e-photo-url').value.trim();
  if (u) { editImg = u; renderCover(); $('e-photo-url-row').style.display = 'none'; }
}
function removePhoto() { editImg = ''; renderCover(); }

// ---------------- render all / init ----------------
function renderAll() {
  renderRecipes(); renderShelf(); renderWeeklyMenu(); renderCart(); renderBook(); renderFamily(); updateStats();
  if (smartOn) renderHomeProducts();
}
function buildCategoryChips() {
  $('category-chips').innerHTML = ['Все', ...CATEGORIES].map((c, i) =>
    `<button class="chip ${i === 0 ? 'active' : ''}" onclick="filterCategory('${i === 0 ? 'all' : c}', this)">${i === 0 ? '🍽 ' : catEmoji(c) + ' '}${c}</button>`).join('');
}
document.addEventListener('DOMContentLoaded', () => {
  buildCategoryChips();
  addIngredientRow('m-ingredients');
  // делегирование: чипы продуктов (безопасно для любых названий)
  $('home-products').addEventListener('click', e => {
    const b = e.target.closest('[data-product]'); if (b) toggleHomeProduct(b.dataset.product);
  });
  // закрытие модалок по фону и Esc
  document.addEventListener('click', e => {
    if (e.target.classList.contains('modal-backdrop')) closeModal(e.target.parentElement.id);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      const open = [...document.querySelectorAll('.modal')].filter(m => m.style.display !== 'none');
      if (open.length) closeModal(open[open.length - 1].id);
    }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushState(); });
  onAuthStateChanged(auth, async u => {
    if (u) await bootUser(u);
    else if (localStorage.getItem('mk_guest') === '1') bootGuest();
    else showAuthScreen();
  });
});

// ---------------- exports for inline handlers ----------------
Object.assign(window, {
  switchAuthTab, doLogin, doRegister, continueAsGuest, logout, togglePass,
  switchSection, goToCatalog, showAddMethod, switchAddMethod,
  fillExampleText, pasteFromClipboard, clearTextInput, parseRecipeText, parseRecipeLink,
  backFromPreview, saveParsedRecipe, addIngredientRow, removeIngredient, saveManualRecipe,
  openRecipe, toggleFavorite, toggleBookmark, toggleFavoriteDetail, toggleBookmarkDetail,
  editCurrentRecipe, confirmDeleteCurrent, openFamilyMarks, toggleMark, toggleEditMark,
  changePortions, toggleDetailIng, toggleAllDetail, addDetailToCart, quickAddToCart, openVideo,
  switchShelfTab, selectMeal, renderPickerList, pickRecipe, clearMeal,
  autoFillMenu, confirmClearMenu, collectFromMenu,
  switchCartView, updateCartAmount, togglePurchased, removeFromCart, removePurchased,
  copyCartList, confirmClearCart, switchBookTab, renderBook,
  searchRecipes, filterCategory, resetFilters, toggleSmartSearch,
  markAllProducts, clearAllProducts, updateTimeFilter, updateMissingFilter,
  applySmartSearch, resetSmartSearch, surpriseMe, showMoreRecipes, showAllRecipes,
  openEditor, saveEditedRecipe, uploadPhoto, handlePhotoFile, photoFromLink, applyPhotoUrl, removePhoto,
  closeModal, confirmAction, importLegacyRecipes
});
