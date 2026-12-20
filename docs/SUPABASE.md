# Supabase — настройка и администрирование

## 1. Проект
Открой https://supabase.com/dashboard, создай проект mnlo, выбери подходящий регион, сохрани пароль БД в менеджере паролей. Бесплатный тариф подходит для пилота при соблюдении текущих лимитов; проверь условия паузы неактивных проектов и резервного копирования. Названия пунктов Dashboard могут меняться.

## 2. Auth
В Authentication включи Email/password, отключи публичную регистрацию (Allow new users to sign up), не включай anonymous sign-ins. В Users → Add user создай два аккаунта с уникальными паролями и подтверждёнными email. Не используй INSERT в auth.users. Не передавай пароли через репозиторий. Magic Link не нужен; для email recovery позже потребуется проверить SMTP и разрешённые redirect URL. В URL Configuration укажи production Site URL и только необходимые разрешённые redirect URL (локальный dev и GitHub Pages).

## 3. База
В SQL Editor выполни supabase/migrations/001_initial.sql один раз в новом проекте. Схема: exercise_preferences (favorite/excluded; neutral = отсутствие строки), saved_workouts (JSONB snapshot), workout_sessions (JSONB snapshot + progress). RLS изолирует пользователей, anon не имеет доступа. История завершённых сессий защищена от обычных обновлений; удаление истории пользователем не входит в v1. source_workout_id — необязательный исторический идентификатор, не FK: удаление шаблона не влияет на историю и нет ссылочной зависимости от чужих строк. Профили не нужны. Схему проверять на тестовом проекте до production.

## 4. React
В настройках проекта скопируй Project URL и publishable key (legacy anon key допустим при корректной настройке). Создай .env.local из .env.example. Никогда не используй secret/service_role в клиенте.
```ts
import { createClient } from '@supabase/supabase-js';
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
// Вход:
await supabase.auth.signInWithPassword({email,password});
// Выход:
await supabase.auth.signOut();
```
Проверять error у каждого вызова. Подписаться на auth state, не показывать приватные экраны до инициализации. detectSessionInUrl=false подходит для текущего password-only flow; пересмотреть при добавлении recovery/magic links. Использовать типы Database из Supabase CLI или поддерживать их в репозитории.

## 5. Операции
Предпочтения: upsert по (user_id,exercise_id); neutral — delete. Для предпочтений v1 допустим last-write-wins; не переотправлять старые операции после новых, схлопывать очередь по ключу.
Программы: insert с клиентским UUID, update с фильтром id и revision, delete явно. Сессии: insert active с клиентским UUID, затем update по id и revision. При повторном insert после сетевого сбоя прочитать строку с тем же UUID и сверить содержимое. Не использовать безусловный upsert для сессий. Пример CAS:
```ts
const {data,error}=await supabase.from('workout_sessions').update({progress,status,finished_at}).eq('id',id).eq('revision',knownRevision).select('id,revision').maybeSingle();
```
Если error — обработать; если data=null — прочитать актуальную запись и разрешить конфликт, не перезаписывать автоматически. Триггер увеличивает revision. При потерянном ответе сверить уже записанное состояние. При конфликте уникального индекса активной сессии показать существующую. Очередь должна сохранять создание active перед terminal update даже при offline-завершении. После completed/cancelled изменения запрещены RLS. JSONB валидировать на клиенте; БД проверяет только базовую форму. Для масштабирования добавить серверную валидацию и более строгие ограничения переходов.

## 6. GitHub Pages
Settings → Pages → Source → GitHub Actions. Добавь переменные `VITE_SUPABASE_URL` и `VITE_SUPABASE_PUBLISHABLE_KEY` в Settings → Secrets and variables → Actions. [Workflow](../.github/workflows/pages.yml) выполняет проверку типов, тесты и сборку. Публикация запускается вручную из `main`. Сборка, хеш-маршруты и область действия PWA рассчитаны на `/mnlo/`. Публичный ключ виден в собранном JavaScript.

## 7. Администрирование
Добавить пользователя: Auth → Users. Сбросить пароль: штатный административный механизм; не менять хеши вручную. Блокировка: Auth, учитывать срок действия ранее выданных JWT. Данные: Table Editor, фильтр user_id; Dashboard имеет административный доступ, не выдавать его обычным пользователям. Удаление Auth-пользователя каскадно удаляет его данные — предварительно экспортировать и подтвердить. Экспортировать три таблицы периодически, хранить приватно; CSV не заменяет полную резервную копию Auth и БД. Миграции хранить в Git, новые изменения отдельными файлами.

## 8. Проверки перед релизом
Проверить реальными клиентскими сессиями A/B, не SQL Editor (он может обходить RLS): anon не читает и не пишет; A не читает/изменяет/удаляет данные B, не создаёт строки от B; повторная синхронизация не дублирует; конфликт revision не затирает прогресс; terminal session нельзя изменить; вторая активная сессия блокируется; публичная регистрация выключена; секретные ключи отсутствуют в dist; logout и смена аккаунта не раскрывают локальные данные. Проверить восстановление после потери сети и перезагрузки, запуск с GitHub Pages и PWA на телефоне.
