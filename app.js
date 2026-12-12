// Моковые данные (потом заменим на базу данных)
const recipes = [
  {
    id: 1,
    title: "Паста Карбонара",
    time: "20 мин",
    img: "https://images.unsplash.com/photo-1612874742237-6526221588e3?w=400",
    category: "Ужин",
    ingredients: ["Спагетти - 200г", "Бекон - 100г", "Яйца - 2 шт", "Пармезан - 50г", "Черный перец"],
    steps: ["Сварите пасту аль денте.", "Обжарьте бекон до хруста.", "Смешайте яйца с тертым сыром.", "Слейте воду с пасты, добавьте к бекону, снимите с огня.", "Влейте яичную смесь, быстро перемешайте."]
  },
  {
    id: 2,
    title: "Сырники со сметаной",
    time: "15 мин",
    img: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400",
    category: "Завтрак",
    ingredients: ["Творог 5% - 400г", "Сахар - 2 ст.л.", "Яйцо - 1 шт", "Мука - 3 ст.л."],
    steps: ["Смешайте творог, яйцо и сахар.", "Добавьте муку и вымесите тесто.", "Сформируйте сырники и обваляйте в муке.", "Жарьте на среднем огне по 3 минуты с каждой стороны."]
  },
  {
    id: 3,
    title: "Цезарь с курицей",
    time: "25 мин",
    img: "https://images.unsplash.com/photo-1550304943-4f24f54ddde9?w=400",
    category: "Обед",
    ingredients: ["Куриное филе - 200г", "Салат Романо", "Сухарики", "Соус Цезарь", "Помидоры черри"],
    steps: ["Обжарьте куриное филе до готовности.", "Порвите салат руками.", "Смешайте салат, курицу, черри и сухарики.", "Заправьте соусом."]
  },
  {
    id: 4,
    title: "Шоколадный кекс",
    time: "40 мин",
    img: "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=400",
    category: "Выпечка",
    ingredients: ["Мука - 150г", "Какао - 3 ст.л.", "Сахар - 100г", "Масло - 50г", "Молоко - 150мл"],
    steps: ["Смешайте сухие ингредиенты.", "Добавьте растопленное масло и молоко.", "Вылейте в форму.", "Выпекайте при 180 градусах 25 минут."]
  }
];

const appContainer = document.getElementById('app');
const mainView = document.getElementById('main-view');
const detailView = document.getElementById('detail-view');

// Рендер списка рецептов
function renderRecipes(filter = 'Все') {
  const filtered = filter === 'Все' ? recipes : recipes.filter(r => r.category === filter);
  
  appContainer.innerHTML = filtered.map(r => `
    <div class="recipe-card" onclick="openRecipe(${r.id})">
      <img src="${r.img}" alt="${r.title}" loading="lazy">
      <div class="recipe-info">
        <h3>${r.title}</h3>
        <div class="recipe-meta">
          <span>⏱ ${r.time}</span>
        </div>
      </div>
    </div>
  `).join('');
}

// Открытие детального просмотра
function openRecipe(id) {
  const recipe = recipes.find(r => r.id === id);
  if (!recipe) return;

  detailView.innerHTML = `
    <button class="back-btn" onclick="closeRecipe()">← Назад</button>
    <img src="${recipe.img}" alt="${recipe.title}">
    <h2>${recipe.title}</h2>
    <p style="color:#666; margin-bottom:10px;">⏱ ${recipe.time} | 🏷 ${recipe.category}</p>
    
    <div class="ingredients">
      <h3>Ингредиенты</h3>
      <ul>${recipe.ingredients.map(i => `<li>${i}</li>`).join('')}</ul>
    </div>
    
    <div class="steps">
      <h3>Приготовление</h3>
      <ol>${recipe.steps.map(s => `<li>${s}</li>`).join('')}</ol>
    </div>
  `;

  mainView.style.display = 'none';
  detailView.classList.add('active');
}

function closeRecipe() {
  detailView.classList.remove('active');
  mainView.style.display = 'block';
}

// Обработка категорий
document.querySelectorAll('.chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    renderRecipes(chip.textContent);
  });
});

// Инициализация
renderRecipes();

// Регистрация Service Worker (для PWA)
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js')
    .then(reg => console.log('SW зарегистрирован'))
    .catch(err => console.error('Ошибка SW', err));
}