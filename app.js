// ============================================
// FIREBASE CONFIGURATION
// ============================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js";
import { 
  getFirestore, 
  collection, 
  getDocs, 
  addDoc, 
  deleteDoc,
  doc,
  updateDoc,
  query, 
  orderBy,
  onSnapshot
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
// EXPORT FUNCTIONS TO GLOBAL SCOPE
// ============================================
window.startApp = startApp;
window.openModal = openModal;
window.closeModal = closeModal;
window.showAddMethod = showAddMethod;
window.switchAddMethod = switchAddMethod;
window.fillExample = fillExample;
window.parseRecipeLink = parseRecipeLink;
window.pasteFromClipboard = pasteFromClipboard;
window.clearTextInput = clearTextInput;
window.parseRecipeText = parseRecipeText;
window.saveParsedRecipe = saveParsedRecipe;
window.addIngredient = addIngredient;
window.removeIngredient = removeIngredient;
window.saveManualRecipe = saveManualRecipe;
window.openRecipe = openRecipe;
window.toggleFavoriteDetail = toggleFavoriteDetail;
window.toggleBookmarkDetail = toggleBookmarkDetail;
window.editCurrentRecipe = editCurrentRecipe;
window.deleteCurrentRecipe = deleteCurrentRecipe;
window.toggleFavorite = toggleFavorite;
window.toggleBookmark = toggleBookmark;
window.switchShelfTab = switchShelfTab;
window.goToCatalog = goToCatalog;
window.renderWeeklyMenu = renderWeeklyMenu;
window.selectMeal = selectMeal;
window.autoFillMenu = autoFillMenu;
window.clearMenu = clearMenu;
window.collectFromMenu = collectFromMenu;
window.renderCart = renderCart;
window.removeFromCart = removeFromCart;
window.clearCart = clearCart;
window.confirmClearCart = confirmClearCart;
window.switchCartView = switchCartView;
window.expandAllCart = expandAllCart;
window.hidePurchased = hidePurchased;
window.addToCartFromRecipe = addToCartFromRecipe;
window.switchBookTab = switchBookTab;
window.openFamilyMarks = openFamilyMarks;
window.toggleMark = toggleMark;
window.switchSection = switchSection;
window.searchRecipes = searchRecipes;
window.filterCategory = filterCategory;
window.toggleSmartSearch = toggleSmartSearch;
window.renderHomeProducts = renderHomeProducts;
window.toggleHomeProduct = toggleHomeProduct;
window.markAllProducts = markAllProducts;
window.clearAllProducts = clearAllProducts;
window.updateTimeFilter = updateTimeFilter;
window.updateMissingFilter = updateMissingFilter;
window.applySmartSearch = applySmartSearch;
window.resetSmartSearch = resetSmartSearch;
window.surpriseMe = surpriseMe;
window.showMoreRecipes = showMoreRecipes;
window.showAllRecipes = showAllRecipes;
window.openEditor = openEditor;
window.addEditIngredient = addEditIngredient;
window.saveEditedRecipe = saveEditedRecipe;
window.openVideo = openVideo;
window.confirmAction = confirmAction;
window.uploadPhoto = function() { showToast('Функция в разработке'); };
window.photoFromLink = function() { showToast('Функция в разработке'); };
window.removePhoto = function() { showToast('Функция в разработке'); };
// ============================================
// GLOBAL STATE
// ============================================
let recipes = [];
let currentRecipe = null;
let currentFilter = 'all';
let searchQuery = '';
let cart = [];
let weeklyMenu = {};
let familyMarks = {};
let favorites = [];
let bookmarks = [];
let homeProducts = [];
let smartSearchEnabled = false;
let displayCount = 12;
let currentSection = 'home';
let currentShelfTab = 'favorites';
let currentBookTab = 'own';
let editingRecipe = null;
let parsedRecipe = null;

// ============================================
// INITIALIZATION
// ============================================
document.addEventListener('DOMContentLoaded', () => {
  loadRecipesFromFirebase();
  loadLocalData();
  updateStats();
});

// ============================================
// FIREBASE FUNCTIONS
// ============================================
async function loadRecipesFromFirebase() {
  try {
    const q = query(collection(db, 'recipes'), orderBy('createdAt', 'desc'));
    onSnapshot(q, (snapshot) => {
      recipes = [];
      snapshot.forEach(docSnap => {
        recipes.push({ id: docSnap.id, ...docSnap.data() });
      });
      renderRecipes();
      updateStats();
    });
  } catch (err) {
    console.error('Ошибка загрузки рецептов:', err);
    showToast('Ошибка загрузки данных');
  }
}

async function saveRecipeToFirebase(recipe) {
  try {
    const docRef = await addDoc(collection(db, 'recipes'), {
      ...recipe,
      createdAt: Date.now()
    });
    showToast('Рецепт сохранён!');
    return docRef.id;
  } catch (err) {
    console.error('Ошибка сохранения:', err);
    showToast('Ошибка сохранения');
    return null;
  }
}

async function updateRecipeInFirebase(id, data) {
  try {
    await updateDoc(doc(db, 'recipes', id), data);
    showToast('Рецепт обновлён!');
  } catch (err) {
    console.error('Ошибка обновления:', err);
    showToast('Ошибка обновления');
  }
}

async function deleteRecipeFromFirebase(id) {
  try {
    await deleteDoc(doc(db, 'recipes', id));
    showToast('Рецепт удалён');
  } catch (err) {
    console.error('Ошибка удаления:', err);
    showToast('Ошибка удаления');
  }
}

// ============================================
// LOCAL STORAGE
// ============================================
function saveLocalData() {
  localStorage.setItem('cart', JSON.stringify(cart));
  localStorage.setItem('weeklyMenu', JSON.stringify(weeklyMenu));
  localStorage.setItem('familyMarks', JSON.stringify(familyMarks));
  localStorage.setItem('favorites', JSON.stringify(favorites));
  localStorage.setItem('bookmarks', JSON.stringify(bookmarks));
  localStorage.setItem('homeProducts', JSON.stringify(homeProducts));
}

function loadLocalData() {
  cart = JSON.parse(localStorage.getItem('cart') || '[]');
  weeklyMenu = JSON.parse(localStorage.getItem('weeklyMenu') || '{}');
  familyMarks = JSON.parse(localStorage.getItem('familyMarks') || '{}');
  favorites = JSON.parse(localStorage.getItem('favorites') || '[]');
  bookmarks = JSON.parse(localStorage.getItem('bookmarks') || '[]');
  homeProducts = JSON.parse(localStorage.getItem('homeProducts') || '[]');
}

// ============================================
// WELCOME SCREEN
// ============================================
function startApp() {
  document.getElementById('welcome-screen').style.display = 'none';
  document.getElementById('main-app').style.display = 'block';
}

// ============================================
// STATS
// ============================================
function updateStats() {
  const totalRecipes = recipes.length;
  const totalFavorites = favorites.length;
  const totalMarks = Object.keys(familyMarks).length;
  const totalVideo = recipes.filter(r => r.video).length;
  const totalCart = cart.length;

  // Welcome screen stats
  document.getElementById('stat-recipes').textContent = totalRecipes;
  document.getElementById('stat-favorites').textContent = totalFavorites;
  document.getElementById('stat-marks').textContent = totalMarks;
  document.getElementById('stat-video').textContent = totalVideo;
  document.getElementById('stat-cart').textContent = totalCart;

  // Main app stats
  document.getElementById('main-stat-recipes').textContent = totalRecipes;
  document.getElementById('main-stat-favorites').textContent = totalFavorites;
  document.getElementById('main-stat-marks').textContent = totalMarks;
  document.getElementById('main-stat-video').textContent = totalVideo;
  document.getElementById('main-stat-cart').textContent = totalCart;
}

// ============================================
// SECTIONS NAVIGATION
// ============================================
function switchSection(section, btn) {
  currentSection = section;
  
  // Update nav buttons
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.remove('active');
  });
  btn.classList.add('active');
  
  // Hide all sections
  document.getElementById('home').style.display = 'none';
  document.getElementById('shelf-section').style.display = 'none';
  document.getElementById('menu-section').style.display = 'none';
  document.getElementById('cart-section').style.display = 'none';
  document.getElementById('book-section').style.display = 'none';
  document.getElementById('family-section').style.display = 'none';
  
  // Show selected section
  if (section === 'home') {
    document.querySelector('.app-header').style.display = 'block';
    document.querySelector('.stats-grid').style.display = 'grid';
    document.querySelector('.quick-actions').style.display = 'grid';
    document.querySelector('.section-toggle').style.display = 'flex';
    document.querySelector('.search-container').style.display = 'block';
    document.querySelector('.categories-scroll').style.display = 'flex';
    document.querySelector('.recipe-container').style.display = 'block';
  } else {
    document.querySelector('.app-header').style.display = 'none';
    document.querySelector('.stats-grid').style.display = 'none';
    document.querySelector('.quick-actions').style.display = 'none';
    document.querySelector('.section-toggle').style.display = 'none';
    document.querySelector('.search-container').style.display = 'none';
    document.querySelector('.categories-scroll').style.display = 'none';
    document.querySelector('.recipe-container').style.display = 'none';
    
    document.getElementById(`${section}-section`).style.display = 'block';
    
    if (section === 'shelf') renderShelf();
    if (section === 'menu') renderWeeklyMenu();
    if (section === 'cart') renderCart();
    if (section === 'book') renderBook();
  }
}

// ============================================
// RECIPE RENDERING
// ============================================
function renderRecipes() {
  let filtered = recipes;
  
  // Apply category filter
  if (currentFilter !== 'all') {
    filtered = filtered.filter(r => r.category === currentFilter);
  }
  
  // Apply search
  if (searchQuery) {
    filtered = filtered.filter(r => 
      r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.description && r.description.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  }
  
  // Apply smart search
  if (smartSearchEnabled) {
    filtered = applySmartSearchFilters(filtered);
  }
  
  const recipeList = document.getElementById('recipe-list');
  const emptyState = document.getElementById('empty-state');
  
  if (filtered.length === 0) {
    recipeList.innerHTML = '';
    emptyState.style.display = 'block';
    return;
  }
  
  emptyState.style.display = 'none';
  
  const displayRecipes = filtered.slice(0, displayCount);
  
  recipeList.innerHTML = displayRecipes.map(r => `
    <div class="recipe-card" onclick="openRecipe('${r.id}')">
      <img src="${r.img || 'https://via.placeholder.com/400x300?text=Нет+фото'}" alt="${r.title}" class="recipe-card-image">
      <div class="recipe-card-content">
        <div class="recipe-card-title">${r.title}</div>
        <div class="recipe-card-meta">
          ${r.time ? `<span>⏱ ${r.time} мин</span>` : ''}
          ${r.category ? `<span>🏷 ${r.category}</span>` : ''}
        </div>
        <div class="recipe-card-actions">
          <button class="recipe-card-btn" onclick="event.stopPropagation(); toggleFavorite('${r.id}')">
            ${favorites.includes(r.id) ? '❤️' : '🤍'}
          </button>
          <button class="recipe-card-btn" onclick="event.stopPropagation(); toggleBookmark('${r.id}')">
            ${bookmarks.includes(r.id) ? '🔖' : '📑'}
          </button>
          <button class="recipe-card-btn" onclick="event.stopPropagation(); openFamilyMarks('${r.id}')">
            🙂
          </button>
        </div>
      </div>
    </div>
  `).join('');
  
  // Show/hide pagination buttons
  document.getElementById('show-more-btn').style.display = filtered.length > displayCount ? 'inline-block' : 'none';
  document.getElementById('show-all-btn').style.display = filtered.length > displayCount ? 'inline-block' : 'none';
}

function showMoreRecipes() {
  displayCount += 12;
  renderRecipes();
}

function showAllRecipes() {
  displayCount = recipes.length;
  renderRecipes();
}

// ============================================
// SEARCH & FILTERS
// ============================================
function searchRecipes() {
  searchQuery = document.getElementById('search').value;
  renderRecipes();
}

function filterCategory(category, btn) {
  currentFilter = category;
  document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
  btn.classList.add('active');
  renderRecipes();
}

// ============================================
// SMART SEARCH
// ============================================
function toggleSmartSearch() {
  smartSearchEnabled = !smartSearchEnabled;
  const panel = document.getElementById('smart-search-panel');
  const status = document.getElementById('smart-search-status');
  const arrow = document.getElementById('smart-search-arrow');
  
  if (smartSearchEnabled) {
    panel.style.display = 'block';
    status.textContent = 'подбор включён';
    arrow.textContent = '▲';
    renderHomeProducts();
    applySmartSearch();
  } else {
    panel.style.display = 'none';
    status.textContent = 'подбор выключен';
    arrow.textContent = '▼';
    renderRecipes();
  }
}

function renderHomeProducts() {
  const container = document.getElementById('home-products');
  const allProducts = [...new Set(recipes.flatMap(r => (r.ingredients || []).map(i => i.name)))];
  
  container.innerHTML = allProducts.map(p => `
    <button class="chip ${homeProducts.includes(p) ? 'active' : ''}" onclick="toggleHomeProduct('${p}')">
      ${p}
    </button>
  `).join('');
  
  document.getElementById('marked-count').textContent = homeProducts.length;
}

function toggleHomeProduct(product) {
  if (homeProducts.includes(product)) {
    homeProducts = homeProducts.filter(p => p !== product);
  } else {
    homeProducts.push(product);
  }
  saveLocalData();
  renderHomeProducts();
  applySmartSearch();
}

function markAllProducts() {
  const allProducts = [...new Set(recipes.flatMap(r => (r.ingredients || []).map(i => i.name)))];
  homeProducts = allProducts;
  saveLocalData();
  renderHomeProducts();
  applySmartSearch();
}

function clearAllProducts() {
  homeProducts = [];
  saveLocalData();
  renderHomeProducts();
  applySmartSearch();
}

function updateTimeFilter() {
  const value = document.getElementById('filter-time').value;
  document.getElementById('time-value').textContent = value == 180 ? 'без ограничений' : `до ${value} мин`;
  applySmartSearch();
}

function updateMissingFilter() {
  const value = document.getElementById('filter-missing').value;
  document.getElementById('missing-value').textContent = `${value} ингредиентов`;
  applySmartSearch();
}

function applySmartSearch() {
  renderRecipes();
}

function applySmartSearchFilters(filtered) {
  const maxTime = parseInt(document.getElementById('filter-time').value);
  const maxMissing = parseInt(document.getElementById('filter-missing').value);
  const difficulty = document.getElementById('filter-difficulty').value;
  const category = document.getElementById('filter-category').value;
  const onlyFavorites = document.getElementById('filter-favorites').checked;
  const onlyVideo = document.getElementById('filter-video').checked;
  const sortBy = document.getElementById('filter-sort').value;
  
  // Filter by time
  if (maxTime < 180) {
    filtered = filtered.filter(r => !r.time || r.time <= maxTime);
  }
  
  // Filter by difficulty
  if (difficulty) {
    filtered = filtered.filter(r => r.difficulty === difficulty);
  }
  
  // Filter by category
  if (category) {
    filtered = filtered.filter(r => r.category === category);
  }
  
  // Filter by favorites
  if (onlyFavorites) {
    filtered = filtered.filter(r => favorites.includes(r.id));
  }
  
  // Filter by video
  if (onlyVideo) {
    filtered = filtered.filter(r => r.video);
  }
  
  // Filter by missing ingredients
  if (homeProducts.length > 0) {
    filtered = filtered.map(r => {
      const recipeProducts = (r.ingredients || []).map(i => i.name);
      const missing = recipeProducts.filter(p => !homeProducts.includes(p));
      return { ...r, missingCount: missing.length };
    }).filter(r => r.missingCount <= maxMissing);
  }
  
  // Sort
  switch (sortBy) {
    case 'time':
      filtered.sort((a, b) => (a.time || 999) - (b.time || 999));
      break;
    case 'new':
      filtered.sort((a, b) => b.createdAt - a.createdAt);
      break;
    case 'alpha':
      filtered.sort((a, b) => a.title.localeCompare(b.title));
      break;
    case 'match':
      if (homeProducts.length > 0) {
        filtered.sort((a, b) => a.missingCount - b.missingCount);
      }
      break;
  }
  
  document.getElementById('match-count').textContent = filtered.length;
  
  return filtered;
}

function resetSmartSearch() {
  document.getElementById('filter-time').value = 180;
  document.getElementById('filter-missing').value = 8;
  document.getElementById('filter-difficulty').value = '';
  document.getElementById('filter-category').value = '';
  document.getElementById('filter-sort').value = 'match';
  document.getElementById('filter-favorites').checked = false;
  document.getElementById('filter-video').checked = false;
  homeProducts = [];
  saveLocalData();
  renderHomeProducts();
  applySmartSearch();
}

function surpriseMe() {
  if (recipes.length === 0) {
    showToast('Нет рецептов');
    return;
  }
  const randomRecipe = recipes[Math.floor(Math.random() * recipes.length)];
  openRecipe(randomRecipe.id);
}

// ============================================
// RECIPE DETAIL
// ============================================
function openRecipe(id) {
  currentRecipe = recipes.find(r => r.id === id);
  if (!currentRecipe) return;
  
  const content = document.getElementById('detail-content');
  const isFav = favorites.includes(id);
  const isBookmark = bookmarks.includes(id);
  
  document.getElementById('detail-fav').textContent = isFav ? '❤️' : '🤍';
  document.getElementById('detail-bookmark').textContent = isBookmark ? '🔖' : '📑';
  
  content.innerHTML = `
    <img src="${currentRecipe.img || 'https://via.placeholder.com/600x400'}" alt="${currentRecipe.title}" style="width:100%;border-radius:var(--radius);margin-bottom:20px;">
    <h2 style="margin-bottom:10px;">${currentRecipe.title}</h2>
    ${currentRecipe.description ? `<p style="color:var(--gray);margin-bottom:15px;">${currentRecipe.description}</p>` : ''}
    <div style="display:flex;gap:15px;margin-bottom:20px;flex-wrap:wrap;">
      ${currentRecipe.time ? `<span>⏱ ${currentRecipe.time} мин</span>` : ''}
      ${currentRecipe.servings ? `<span>👥 ${currentRecipe.servings} порций</span>` : ''}
      ${currentRecipe.difficulty ? `<span>📊 ${currentRecipe.difficulty}</span>` : ''}
      ${currentRecipe.category ? `<span>🏷 ${currentRecipe.category}</span>` : ''}
    </div>
    
    ${currentRecipe.ingredients && currentRecipe.ingredients.length > 0 ? `
      <h3 style="margin-bottom:10px;">Ингредиенты</h3>
      <ul style="margin-bottom:20px;padding-left:20px;">
        ${currentRecipe.ingredients.map(i => `<li>${i.name} — ${i.amount || ''} ${i.unit || ''}</li>`).join('')}
      </ul>
    ` : ''}
    
    ${currentRecipe.steps ? `
      <h3 style="margin-bottom:10px;">Приготовление</h3>
      <ol style="padding-left:20px;">
        ${currentRecipe.steps.split('\n').filter(s => s.trim()).map(s => `<li style="margin-bottom:10px;">${s}</li>`).join('')}
      </ol>
    ` : ''}
    
    ${currentRecipe.video ? `
      <div style="margin-top:20px;">
        <button class="btn-secondary" onclick="openVideo('${currentRecipe.video}')">▶️ Смотреть видео</button>
      </div>
    ` : ''}
  `;
  
  openModal('modal-detail');
}

function toggleFavoriteDetail() {
  if (!currentRecipe) return;
  toggleFavorite(currentRecipe.id);
  document.getElementById('detail-fav').textContent = favorites.includes(currentRecipe.id) ? '❤️' : '🤍';
}

function toggleBookmarkDetail() {
  if (!currentRecipe) return;
  toggleBookmark(currentRecipe.id);
  document.getElementById('detail-bookmark').textContent = bookmarks.includes(currentRecipe.id) ? '🔖' : '📑';
}

function editCurrentRecipe() {
  if (!currentRecipe) return;
  closeModal('modal-detail');
  openEditor(currentRecipe);
}

async function deleteCurrentRecipe() {
  if (!currentRecipe) return;
  if (!confirm('Удалить рецепт?')) return;
  await deleteRecipeFromFirebase(currentRecipe.id);
  closeModal('modal-detail');
  currentRecipe = null;
}

// ============================================
// FAVORITES & BOOKMARKS
// ============================================
function toggleFavorite(id) {
  if (favorites.includes(id)) {
    favorites = favorites.filter(f => f !== id);
  } else {
    favorites.push(id);
  }
  saveLocalData();
  updateStats();
  renderRecipes();
}

function toggleBookmark(id) {
  if (bookmarks.includes(id)) {
    bookmarks = bookmarks.filter(b => b !== id);
  } else {
    bookmarks.push(id);
  }
  saveLocalData();
  updateStats();
  renderRecipes();
}

// ============================================
// SHELF (Favorites & Bookmarks)
// ============================================
function switchShelfTab(tab, btn) {
  currentShelfTab = tab;
  document.querySelectorAll('#shelf-section .tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  renderShelf();
}

function renderShelf() {
  const list = document.getElementById('shelf-list');
  const empty = document.getElementById('shelf-empty');
  const count = document.getElementById('shelf-count');
  
  const items = currentShelfTab === 'favorites' ? favorites : bookmarks;
  count.textContent = items.length;
  
  if (items.length === 0) {
    list.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  
  empty.style.display = 'none';
  
  const shelfRecipes = recipes.filter(r => items.includes(r.id));
  
  list.innerHTML = shelfRecipes.map(r => `
    <div class="recipe-card" onclick="openRecipe('${r.id}')">
      <img src="${r.img || 'https://via.placeholder.com/400x300'}" alt="${r.title}" class="recipe-card-image">
      <div class="recipe-card-content">
        <div class="recipe-card-title">${r.title}</div>
        <div class="recipe-card-meta">
          ${r.time ? `<span>⏱ ${r.time} мин</span>` : ''}
        </div>
      </div>
    </div>
  `).join('');
}

function goToCatalog() {
  document.querySelector('.nav-item[data-section="home"]').click();
}

// ============================================
// WEEKLY MENU
// ============================================
function renderWeeklyMenu() {
  const container = document.getElementById('weekly-menu');
  const days = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
  const meals = ['Завтрак', 'Обед', 'Ужин'];
  
  container.innerHTML = days.map(day => `
    <div class="day-card">
      <div class="day-header">${day}</div>
      <div class="day-meals">
        ${meals.map(meal => {
          const recipeId = weeklyMenu[`${day}-${meal}`];
          const recipe = recipeId ? recipes.find(r => r.id === recipeId) : null;
          return `
            <div class="meal-slot">
              <div>
                <div class="meal-type">${meal}</div>
                <div class="meal-recipe">${recipe ? recipe.title : 'Не выбрано'}</div>
              </div>
              <button class="btn-small" onclick="selectMeal('${day}', '${meal}')">Выбрать</button>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `).join('');
}

function selectMeal(day, meal) {
  const recipeNames = recipes.map(r => r.title).join('\n');
  const selected = prompt(`Выберите рецепт для ${day} - ${meal}:\n\n${recipeNames}`);
  if (!selected) return;
  
  const recipe = recipes.find(r => r.title.toLowerCase() === selected.toLowerCase());
  if (recipe) {
    weeklyMenu[`${day}-${meal}`] = recipe.id;
    saveLocalData();
    renderWeeklyMenu();
    showToast('Блюдо добавлено в меню');
  } else {
    showToast('Рецепт не найден');
  }
}

function autoFillMenu() {
  const days = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
  const meals = ['Завтрак', 'Обед', 'Ужин'];
  
  days.forEach(day => {
    meals.forEach(meal => {
      if (recipes.length > 0) {
        const randomRecipe = recipes[Math.floor(Math.random() * recipes.length)];
        weeklyMenu[`${day}-${meal}`] = randomRecipe.id;
      }
    });
  });
  
  saveLocalData();
  renderWeeklyMenu();
  showToast('Меню заполнено автоматически');
}

function clearMenu() {
  weeklyMenu = {};
  saveLocalData();
  renderWeeklyMenu();
  showToast('Меню очищено');
}

function collectFromMenu() {
  const ingredients = [];
  
  Object.values(weeklyMenu).forEach(recipeId => {
    const recipe = recipes.find(r => r.id === recipeId);
    if (recipe && recipe.ingredients) {
      recipe.ingredients.forEach(ing => {
        ingredients.push({
          name: ing.name,
          amount: ing.amount || 0,
          unit: ing.unit || 'г'
        });
      });
    }
  });
  
  // Sum ingredients
  const summed = {};
  ingredients.forEach(ing => {
    const key = `${ing.name}-${ing.unit}`;
    if (summed[key]) {
      summed[key].amount += ing.amount;
    } else {
      summed[key] = { ...ing };
    }
  });
  
  cart = Object.values(summed);
  saveLocalData();
  updateStats();
  showToast(`Добавлено ${cart.length} позиций в корзину`);
  
  // Switch to cart
  document.querySelector('.nav-item[data-section="cart"]').click();
}

// ============================================
// CART
// ============================================
function renderCart() {
  const container = document.getElementById('cart-items');
  const empty = document.getElementById('cart-empty');
  const count = document.getElementById('cart-count');
  
  count.textContent = cart.length;
  
  if (cart.length === 0) {
    container.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  
  empty.style.display = 'none';
  
  container.innerHTML = cart.map((item, idx) => `
    <div class="cart-item">
      <div class="cart-item-info">
        <div class="cart-item-name">${item.name}</div>
        <div class="cart-item-amount">${item.amount} ${item.unit}</div>
      </div>
      <div class="cart-item-actions">
        <button class="btn-small btn-danger" onclick="removeFromCart(${idx})">✕</button>
      </div>
    </div>
  `).join('');
}

function removeFromCart(index) {
  cart.splice(index, 1);
  saveLocalData();
  updateStats();
  renderCart();
}

function clearCart() {
  cart = [];
  saveLocalData();
  updateStats();
  renderCart();
  showToast('Корзина очищена');
}

function confirmClearCart() {
  if (confirm('Очистить весь список?')) {
    clearCart();
  }
}

function switchCartView(view, btn) {
  document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  // TODO: Implement department view
}

function expandAllCart() {
  // TODO: Implement
}

function hidePurchased() {
  // TODO: Implement
}

function addToCartFromRecipe() {
  if (!currentRecipe || !currentRecipe.ingredients) return;
  
  currentRecipe.ingredients.forEach(ing => {
    cart.push({
      name: ing.name,
      amount: ing.amount || 0,
      unit: ing.unit || 'г'
    });
  });
  
  saveLocalData();
  updateStats();
  showToast('Ингредиенты добавлены в корзину');
}

// ============================================
// BOOK (My Recipes)
// ============================================
function switchBookTab(tab, btn) {
  currentBookTab = tab;
  document.querySelectorAll('#book-section .tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  renderBook();
}

function renderBook() {
  const list = document.getElementById('book-list');
  const empty = document.getElementById('book-empty');
  const count = document.getElementById('book-count');
  
  let bookRecipes = [];
  
  if (currentBookTab === 'own') {
    bookRecipes = recipes.filter(r => r.isOwn);
  } else if (currentBookTab === 'modified') {
    bookRecipes = recipes.filter(r => r.isModified);
  } else if (currentBookTab === 'marked') {
    bookRecipes = recipes.filter(r => familyMarks[r.id]);
  }
  
  count.textContent = bookRecipes.length;
  
  if (bookRecipes.length === 0) {
    list.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  
  empty.style.display = 'none';
  
  list.innerHTML = bookRecipes.map(r => `
    <div class="recipe-card" onclick="openRecipe('${r.id}')">
      <img src="${r.img || 'https://via.placeholder.com/400x300'}" alt="${r.title}" class="recipe-card-image">
      <div class="recipe-card-content">
        <div class="recipe-card-title">${r.title}</div>
      </div>
    </div>
  `).join('');
}

// ============================================
// FAMILY MARKS
// ============================================
function openFamilyMarks(recipeId) {
  currentRecipe = recipes.find(r => r.id === recipeId);
  if (!currentRecipe) return;
  
  const container = document.getElementById('marks-container');
  const marks = ['👍', '👎', '👦👍', '👨👍', '👦👎', '🔁'];
  const currentMarks = familyMarks[recipeId] || [];
  
  container.innerHTML = marks.map(mark => `
    <button class="mark-btn ${currentMarks.includes(mark) ? 'active' : ''}" onclick="toggleMark('${recipeId}', '${mark}')">
      ${mark}
    </button>
  `).join('');
  
  openModal('modal-marks');
}

function toggleMark(recipeId, mark) {
  if (!familyMarks[recipeId]) {
    familyMarks[recipeId] = [];
  }
  
  const marks = familyMarks[recipeId];
  
  // Handle opposite marks
  const opposites = {
    '👍': '👎',
    '👎': '👍',
    '👦👍': '👦👎',
    '👦👎': '👦👍',
    '👨👍': '👨👎',
    '👨👎': '👨👍'
  };
  
  if (marks.includes(mark)) {
    familyMarks[recipeId] = marks.filter(m => m !== mark);
  } else {
    marks.push(mark);
    if (opposites[mark]) {
      familyMarks[recipeId] = marks.filter(m => m !== opposites[mark]);
    }
  }
  
  saveLocalData();
  updateStats();
  openFamilyMarks(recipeId); // Re-render
}

// ============================================
// MODALS
// ============================================
function openModal(modalId) {
  document.getElementById(modalId).style.display = 'flex';
}

function closeModal(modalId) {
  document.getElementById(modalId).style.display = 'none';
}

// ============================================
// ADD RECIPE
// ============================================
function showAddMethod(method) {
  closeModal('modal-add');
  openModal('modal-add');
  switchAddMethod(method, document.querySelector(`[data-method="${method}"]`));
}

function switchAddMethod(method, btn) {
  document.querySelectorAll('.method-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  
  document.querySelectorAll('.add-method').forEach(m => m.style.display = 'none');
  document.getElementById(`method-${method}`).style.display = 'block';
}

function fillExample(url) {
  document.getElementById('recipe-link').value = url;
}

async function parseRecipeLink() {
  const url = document.getElementById('recipe-link').value.trim();
  if (!url) {
    showToast('Введите ссылку');
    return;
  }
  
  document.getElementById('link-loading').style.display = 'block';
  
  try {
    // Try to fetch via CORS proxy
    const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`;
    const response = await fetch(proxyUrl);
    const data = await response.json();
    
    // Parse HTML
    const parser = new DOMParser();
    const doc = parser.parseFromString(data.contents, 'text/html');
    
    // Extract recipe data (basic implementation)
    const title = doc.querySelector('h1')?.textContent || 'Без названия';
    const ingredients = [];
    const steps = [];
    
    // TODO: Implement better parsing logic
    
    parsedRecipe = {
      title,
      ingredients,
      steps: steps.join('\n'),
      source: url
    };
    
    document.getElementById('link-loading').style.display = 'none';
    showParsedPreview();
  } catch (err) {
    document.getElementById('link-loading').style.display = 'none';
    showToast('Не удалось загрузить рецепт. Попробуйте вставить текст.');
    console.error(err);
  }
}

function pasteFromClipboard() {
  navigator.clipboard.readText().then(text => {
    document.getElementById('recipe-text').value = text;
  }).catch(err => {
    showToast('Не удалось вставить из буфера');
  });
}

function clearTextInput() {
  document.getElementById('recipe-text').value = '';
}

function parseRecipeText() {
  const text = document.getElementById('recipe-text').value.trim();
  if (!text) {
    showToast('Вставьте текст рецепта');
    return;
  }
  
  // Simple parser
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  
  let title = lines[0] || 'Без названия';
  let ingredients = [];
  let steps = [];
  let inIngredients = false;
  let inSteps = false;
  
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    
    if (line.toLowerCase().includes('ингредиенты') || line.toLowerCase().includes('состав')) {
      inIngredients = true;
      inSteps = false;
      continue;
    }
    
    if (line.toLowerCase().includes('приготовление') || line.toLowerCase().includes('шаги')) {
      inIngredients = false;
      inSteps = true;
      continue;
    }
    
    if (inIngredients) {
      const match = line.match(/^(.+?)\s*[-–—]\s*(\d+)?\s*(г|мл|шт|ст\.?\s*л\.?|ч\.?\s*л\.?)?/i);
      if (match) {
        ingredients.push({
          name: match[1].trim(),
          amount: match[2] || '',
          unit: match[3] || ''
        });
      }
    } else if (inSteps) {
      steps.push(line.replace(/^\d+[\.\)]\s*/, ''));
    }
  }
  
  parsedRecipe = {
    title,
    ingredients,
    steps: steps.join('\n')
  };
  
  showParsedPreview();
}

function showParsedPreview() {
  if (!parsedRecipe) return;
  
  const content = document.getElementById('preview-content');
  content.innerHTML = `
    <h2>${parsedRecipe.title}</h2>
    
    ${parsedRecipe.ingredients && parsedRecipe.ingredients.length > 0 ? `
      <h3 style="margin-top:20px;">Ингредиенты</h3>
      <ul style="padding-left:20px;">
        ${parsedRecipe.ingredients.map(i => `<li>${i.name} — ${i.amount || ''} ${i.unit || ''}</li>`).join('')}
      </ul>
    ` : ''}
    
    ${parsedRecipe.steps ? `
      <h3 style="margin-top:20px;">Приготовление</h3>
      <ol style="padding-left:20px;">
        ${parsedRecipe.steps.split('\n').filter(s => s.trim()).map(s => `<li>${s}</li>`).join('')}
      </ol>
    ` : ''}
  `;
  
  closeModal('modal-add');
  openModal('modal-preview');
}

async function saveParsedRecipe() {
  if (!parsedRecipe) return;
  
  const id = await saveRecipeToFirebase({
    ...parsedRecipe,
    isOwn: true
  });
  
  if (id) {
    closeModal('modal-preview');
    parsedRecipe = null;
    document.getElementById('recipe-text').value = '';
    document.getElementById('recipe-link').value = '';
  }
}

function addIngredient() {
  const container = document.getElementById('manual-ingredients-list');
  const row = document.createElement('div');
  row.className = 'ingredient-row';
  row.innerHTML = `
    <input type="text" placeholder="Продукт" class="ing-name">
    <input type="number" placeholder="Кол-во" class="ing-amount">
    <input type="text" placeholder="Ед." class="ing-unit" value="г">
    <button class="remove-btn" onclick="removeIngredient(this)">✕</button>
  `;
  container.appendChild(row);
}

function removeIngredient(btn) {
  btn.parentElement.remove();
}

async function saveManualRecipe() {
  const title = document.getElementById('manual-title').value.trim();
  if (!title) {
    showToast('Введите название');
    return;
  }
  
  const ingredients = [];
  document.querySelectorAll('#manual-ingredients-list .ingredient-row').forEach(row => {
    const name = row.querySelector('.ing-name').value.trim();
    const amount = row.querySelector('.ing-amount').value;
    const unit = row.querySelector('.ing-unit').value;
    if (name) {
      ingredients.push({ name, amount, unit });
    }
  });
  
  const recipe = {
    title,
    description: document.getElementById('manual-desc').value.trim(),
    category: document.getElementById('manual-category').value,
    time: document.getElementById('manual-time').value,
    servings: document.getElementById('manual-servings').value,
    difficulty: document.getElementById('manual-difficulty').value,
    ingredients,
    steps: document.getElementById('manual-steps').value,
    isOwn: true
  };
  
  const id = await saveRecipeToFirebase(recipe);
  if (id) {
    closeModal('modal-add');
  }
}

// ============================================
// EDITOR
// ============================================
function openEditor(recipe) {
  editingRecipe = recipe;
  
  document.getElementById('edit-title').value = recipe.title || '';
  document.getElementById('edit-desc').value = recipe.description || '';
  document.getElementById('edit-category').value = recipe.category || 'Завтраки';
  document.getElementById('edit-time').value = recipe.time || '';
  document.getElementById('edit-servings').value = recipe.servings || '';
  document.getElementById('edit-calories').value = recipe.calories || '';
  document.getElementById('edit-difficulty').value = recipe.difficulty || 'Легко';
  document.getElementById('edit-video').value = recipe.video || '';
  document.getElementById('edit-steps').value = recipe.steps || '';
  document.getElementById('edit-source').value = recipe.source || '';
  
  // Render ingredients
  const container = document.getElementById('edit-ingredients-list');
  container.innerHTML = '';
  (recipe.ingredients || []).forEach(ing => {
    addEditIngredient(ing);
  });
  
  openModal('modal-editor');
}

function addEditIngredient(ing = null) {
  const container = document.getElementById('edit-ingredients-list');
  const row = document.createElement('div');
  row.className = 'ingredient-row';
  row.innerHTML = `
    <input type="text" placeholder="Продукт" class="ing-name" value="${ing?.name || ''}">
    <input type="number" placeholder="Кол-во" class="ing-amount" value="${ing?.amount || ''}">
    <input type="text" placeholder="Ед." class="ing-unit" value="${ing?.unit || 'г'}">
    <button class="remove-btn" onclick="removeIngredient(this)">✕</button>
  `;
  container.appendChild(row);
}

async function saveEditedRecipe() {
  if (!editingRecipe) return;
  
  const ingredients = [];
  document.querySelectorAll('#edit-ingredients-list .ingredient-row').forEach(row => {
    const name = row.querySelector('.ing-name').value.trim();
    const amount = row.querySelector('.ing-amount').value;
    const unit = row.querySelector('.ing-unit').value;
    if (name) {
      ingredients.push({ name, amount, unit });
    }
  });
  
  const data = {
    title: document.getElementById('edit-title').value.trim(),
    description: document.getElementById('edit-desc').value.trim(),
    category: document.getElementById('edit-category').value,
    time: document.getElementById('edit-time').value,
    servings: document.getElementById('edit-servings').value,
    calories: document.getElementById('edit-calories').value,
    difficulty: document.getElementById('edit-difficulty').value,
    video: document.getElementById('edit-video').value,
    steps: document.getElementById('edit-steps').value,
    source: document.getElementById('edit-source').value,
    ingredients,
    isModified: true
  };
  
  await updateRecipeInFirebase(editingRecipe.id, data);
  closeModal('modal-editor');
  editingRecipe = null;
}

// ============================================
// VIDEO
// ============================================
function openVideo(url) {
  const container = document.getElementById('video-container');
  
  // Convert YouTube URL to embed
  let embedUrl = url;
  if (url.includes('youtube.com') || url.includes('youtu.be')) {
    const videoId = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&]+)/)?.[1];
    if (videoId) {
      embedUrl = `https://www.youtube.com/embed/${videoId}`;
    }
  }
  
  container.innerHTML = `<iframe src="${embedUrl}" width="100%" height="400" frameborder="0" allowfullscreen></iframe>`;
  openModal('modal-video');
}

// ============================================
// TOAST
// ============================================
function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.style.display = 'block';
  
  setTimeout(() => {
    toast.style.display = 'none';
  }, 3000);
}

// ============================================
// CONFIRM DIALOG
// ============================================
let confirmCallback = null;

function showConfirm(message, callback) {
  document.getElementById('confirm-message').textContent = message;
  confirmCallback = callback;
  openModal('modal-confirm');
}

function confirmAction() {
  if (confirmCallback) {
    confirmCallback();
  }
  closeModal('modal-confirm');
  confirmCallback = null;
}
