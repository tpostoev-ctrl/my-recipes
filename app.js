// ============================================
// FIREBASE
// ============================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js";
import { 
  getFirestore, 
  collection, 
  getDocs, 
  addDoc, 
  deleteDoc,
  doc,
  query, 
  orderBy 
} from "https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js";

// ⚠️⚠️⚠️ ВСТАВЬТЕ СЮДА ВАШУ КОНФИГУРАЦИЮ ИЗ FIREBASE ⚠️⚠️⚠️
const firebaseConfig = {
  apiKey: "AIzaSyCyQEXNxggVEo4B1M3CPiYxlXFgrZPZLZ4",
  authDomain: "mykitchen-30154.firebaseapp.com",
  projectId: "mykitchen-30154",
  storageBucket: "mykitchen-30154.firebasestorage.app",
  messagingSenderId: "163873373345",
  appId: "1:163873373345:web:011e6c03abfb34a821c4e0"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// ============================================
// ПЕРЕМЕННЫЕ
// ============================================
let recipes = [];
let currentFilter = 'Все';
let searchQuery = '';

const appContainer = document.getElementById('app');
const mainView = document.getElementById('main-view');
const detailView = document.getElementById('detail-view');
const formView = document.getElementById('form-view');
const searchInput = document.getElementById('search');

// ============================================
// ЗАГРУЗКА ИЗ FIREBASE
// ============================================
async function loadRecipes() {
  appContainer.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:#999;padding:40px;">Загрузка...</p>';
  
  try {
    const q = query(collection(db, 'recipes'), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    recipes = [];
    snapshot.forEach(docSnap => {
      recipes.push({ id: docSnap.id, ...docSnap.data() });
    });
    renderRecipes();
  } catch (err) {
    console.error('Ошибка загрузки:', err);
    appContainer.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:#f00;padding:40px;">Ошибка загрузки. Проверьте конфиг Firebase.</p>';
  }
}

// ============================================
// РЕНДЕР СПИСКА
// ============================================
function renderRecipes() {
  let filtered = recipes;
  
  if (currentFilter !== 'Все') {
    filtered = filtered.filter(r => r.category === currentFilter);
  }
  
  if (searchQuery) {
    filtered = filtered.filter(r => 
      r.title.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }

  if (filtered.length === 0) {
    appContainer.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:#999;padding:40px;">Рецептов нет. Нажмите + чтобы добавить!</p>';
    return;
  }

  appContainer.innerHTML = filtered.map(r => `
    <div class="recipe-card" data-id="${r.id}">
      <img src="${r.img || 'https://via.placeholder.com/400x300?text=Нет+фото'}" alt="${r.title}" loading="lazy">
      <div class="recipe-info">
        <h3>${r.title}</h3>
        <div class="recipe-meta">
          <span>⏱ ${r.time || '—'}</span>
          <span>🏷 ${r.category || '—'}</span>
        </div>
      </div>
    </div>
  `).join('');

  // Вешаем клики на карточки
  document.querySelectorAll('.recipe-card').forEach(card => {
    card.addEventListener('click', () => openRecipe(card.dataset.id));
  });
}

// ============================================
// ПРОСМОТР РЕЦЕПТА
// ============================================
function openRecipe(id) {
  const r = recipes.find(x => x.id === id);
  if (!r) return;

  const ingredients = Array.isArray(r.ingredients) ? r.ingredients : [r.ingredients || ''];
  const steps = Array.isArray(r.steps) ? r.steps : [r.steps || ''];

  detailView.innerHTML = `
    <button class="back-btn">← Назад</button>
    <img src="${r.img || 'https://via.placeholder.com/600x400'}">
    <h2>${r.title}</h2>
    <p style="color:#666;margin-bottom:15px;">⏱ ${r.time || '—'} | 🏷 ${r.category || '—'}</p>
    
    <div class="ingredients">
      <h3>Ингредиенты</h3>
      <ul>${ingredients.map(i => `<li>${i}</li>`).join('')}</ul>
    </div>
    
    <div class="steps">
      <h3>Приготовление</h3>
      <ol>${steps.map(s => `<li>${s}</li>`).join('')}</ol>
    </div>
    
    <button class="back-btn" style="color:#d00;margin-top:30px;" id="delete-btn">🗑 Удалить рецепт</button>
  `;

  mainView.style.display = 'none';
  detailView.classList.add('active');

  detailView.querySelector('.back-btn').addEventListener('click', closeDetail);
  detailView.querySelector('#delete-btn').addEventListener('click', () => deleteRecipe(r.id));
}

async function deleteRecipe(id) {
  if (!confirm('Удалить рецепт безвозвратно?')) return;
  await deleteDoc(doc(db, 'recipes', id));
  await loadRecipes();
  closeDetail();
}

function closeDetail() {
  detailView.classList.remove('active');
  formView.classList.remove('active');
  mainView.style.display = 'block';
}

// ============================================
// ФОРМА ДОБАВЛЕНИЯ
// ============================================
function openForm() {
  formView.innerHTML = `
    <button class="back-btn">← Отмена</button>
    <h2>Новый рецепт</h2>
    <div class="form-group"><input id="f-title" placeholder="Название *" required></div>
    <div class="form-group"><input id="f-time" placeholder="Время (напр. 20 мин)"></div>
    <div class="form-group">
      <select id="f-category" style="width:100%;padding:12px;border:1px solid #ddd;border-radius:10px;font-size:15px;">
        <option value="Завтрак">Завтрак</option>
        <option value="Обед">Обед</option>
        <option value="Ужин">Ужин</option>
        <option value="Выпечка">Выпечка</option>
      </select>
    </div>
    <div class="form-group"><input id="f-img" placeholder="Ссылка на фото (необязательно)"></div>
    <div class="form-group"><textarea id="f-ingredients" rows="5" placeholder="Ингредиенты — каждый с новой строки"></textarea></div>
    <div class="form-group"><textarea id="f-steps" rows="7" placeholder="Шаги приготовления — каждый с новой строки"></textarea></div>
    <button class="save-btn" id="save-btn">Сохранить рецепт</button>
  `;
  
  mainView.style.display = 'none';
  formView.classList.add('active');
  
  formView.querySelector('.back-btn').addEventListener('click', closeDetail);
  formView.querySelector('#save-btn').addEventListener('click', saveRecipe);
}

async function saveRecipe() {
  const btn = formView.querySelector('#save-btn');
  const title = formView.querySelector('#f-title').value.trim();
  
  if (!title) {
    alert('Введите название рецепта!');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Сохранение...';

  const recipe = {
    title: title,
    time: formView.querySelector('#f-time').value.trim(),
    category: formView.querySelector('#f-category').value,
    img: formView.querySelector('#f-img').value.trim(),
    ingredients: formView.querySelector('#f-ingredients').value.split('\n').map(s => s.trim()).filter(Boolean),
    steps: formView.querySelector('#f-steps').value.split('\n').map(s => s.trim()).filter(Boolean),
    createdAt: Date.now()
  };

  try {
    await addDoc(collection(db, 'recipes'), recipe);
    await loadRecipes();
    closeDetail();
  } catch (err) {
    console.error('Ошибка сохранения:', err);
    alert('Ошибка сохранения. Проверьте подключение к интернету.');
    btn.disabled = false;
    btn.textContent = 'Сохранить рецепт';
  }
}

// ============================================
// ОБРАБОТЧИКИ
// ============================================
document.querySelectorAll('.chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    currentFilter = chip.textContent;
    renderRecipes();
  });
});

searchInput.addEventListener('input', e => {
  searchQuery = e.target.value;
  renderRecipes();
});

document.getElementById('add-btn').addEventListener('click', openForm);

// ============================================
// SERVICE WORKER (для установки как приложение)
// ============================================
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js')
    .then(reg => console.log('SW зарегистрирован'))
    .catch(err => console.error('Ошибка SW', err));
}

// ============================================
// СТАРТ
// ============================================
loadRecipes();
