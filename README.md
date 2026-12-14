# MYKITCHEN 👨‍🍳
Семейная книга рецептов: разбор текста и ссылок, отметки семьи эмодзи,
меню на неделю, корзина с пересчётом порций. Backend — Firebase.

## Запуск
1. Firebase Console → проект mykitchen-30154:
   - Authentication → Sign-in method → включить **Email/Password**
   - Authentication → Settings → Authorized domains → добавить `ВАШ_ЛОГИН.github.io`
   - Firestore → Rules → вставить содержимое `firestore.rules`
2. Запушить файлы в GitHub → Settings → Pages → Deploy from branch (main / root).
3. Локально открывать только через HTTP (ES-модули не работают с file://):
   VS Code Live Server или `npx serve .`

## Как устроены аккаунты
- Вход по имени+пароль. Технически Firebase Auth хранит `имя@mykitchen.app`
  (кириллица транслитерируется), пароль — только в Firebase Auth, не в базе.
- Данные пользователя: `users/{uid}/recipes/*` и `users/{uid}/state/app`
  (избранное, корзина, меню, отметки). Правила пускают только владельца.
- Гость: всё в localStorage этого устройства.
- Кнопка «Импорт из старой общей базы» (раздел Семья) переносит рецепты
  из старой коллекции `recipes` в аккаунт.

## Файлы
index.html · style.css · app.js · manifest.json · firestore.rules · icon-192.png · icon-512.png

## Идеи на будущее
PWA service-worker (офлайн), тёмная тема, экспорт книги в JSON,
общий семейный доступ к одной книге, Telegram-бот для добавления рецептов.
