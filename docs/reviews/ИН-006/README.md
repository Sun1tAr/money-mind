---
type: review
initiative: ИН-006
title: 'Сводное ревью ИН-006 (G6): открытие способа оплаты, выбор приложения/банка, категории, e2e в CI'
author: reviewer
stage: G6
verdict: request_changes
commit: a702532
range: 559291b..a702532
risk: high
---

# Сводное ревью ИН-006 (G6)

Ревью независимое, по diff `559291b..HEAD` (`a702532`), КП-016…028, `docs/ui/ИН-006/UI-спецификация.md`,
`docs/arch/ИН-006/**` и Handoff'ам реализации. Код не изменялся.

**Итоговый вердикт: `request_changes`** — найдены 2 дефекта уровня Blocker в режиме «Банк»
(ЗД-021, ЗД-022, ЗД-028). Остальные ЗД — `approve`.

## Вердикты по ЗД

| ЗД | Тема | Вердикт | Отчёт |
|---|---|---|---|
| ЗД-019 | Схема v3 `name_key`, миграция v2→v3 | approve | `ЗД-019-020.md` |
| ЗД-020 | Доменные типы и валидация | approve | `ЗД-019-020.md` |
| ЗД-021 | Нативный мост, `<queries>`, package visibility | **request_changes** | `ЗД-021-022.md` |
| ЗД-022 | `PaymentOpener`, формат deep link банка (F-03) | **request_changes** | `ЗД-021-022.md` |
| ЗД-023 | Репозитории `rename`/`remove`, счётчики | approve | `ЗД-023-025.md` |
| ЗД-024 | `CategoryService` rename/remove/listWithCounts | approve | `ЗД-023-025.md` |
| ЗД-025 | `AccountService` `payment_value` режима app | approve | `ЗД-023-025.md` |
| ЗД-026 | UI S5, D4, D5 | approve | `ЗД-026-029.md` |
| ЗД-027 | UI S2/S3 поле «Приложение», лист PICK | approve | `ЗД-026-029.md` |
| ЗД-028 | UI S1, кнопка-стрелка, лист CHOOSE | **request_changes** | `ЗД-026-029.md` |
| ЗД-029 | Интеграция UI (app.js, роутер S5) | approve | `ЗД-026-029.md` |
| ЗД-030 | CI: шаг Playwright e2e | approve | `ЗД-030.md` |

## Дефекты

| id | Severity | Суть | Привязка | Файл |
|---|---|---|---|---|
| **DEF-01** | Blocker (high) | Режим «Банк»: нажатие стрелки вызывает `PaymentOpener.open('bank', …)` (это **выполняет** внешний переход через `openBank`), после чего открывается HTML-лист CHOOSE с `onSelect: () => {}`. Переход не связан с выбором; лист «мёртвый». | ТР-018, ТР-021, ТР-022; КП-016, КП-019, КП-022, КП-023; UI §3 CHOOSE; ADR-001/002 | `src/ui/screens/home.js:480-495` |
| **DEF-02** | Blocker (high) | Формат deep link банка `bank://pay?requisite=…`: (а) `openBank` перед запуском делает `queryIntentActivities(...).isEmpty()` — на Android 11+ результат фильтруется видимостью пакетов, а `<queries>` объявляет только scheme `https`, не `bank` → ложный `no-handler`; (б) схема `bank://` не зарегистрирована реальными банковскими приложениями, поэтому КП-022 на устройстве недостижим. Требует проверки на устройстве. | ТР-021, КП-019/022/023; F-03, F-04; TM-N7, TM-N8; contracts §7 | `src/services/payment-opener.ts:76-78`, `android/.../ExternalNavigationPlugin.java:133-154`, `android/app/src/main/AndroidManifest.xml:8-19` |
| **DEF-03** | Major (medium) | Soft-контроль `FLAG_SECURE` не оформлен: запись в `customer/decisions/` с подписями Security Champion и PO (или явный отказ) отсутствует. Остаточный риск I3/TM-N1 (средний) остаётся открытым. Условие H4b F-05, срок G6. | H4b F-05; threat-model §5/§6; ADR-004 | `customer/decisions/` |
| **DEF-04** | Minor (low) | `CategoryService.create` не проверяет уникальность имени (в отличие от `rename`): дубликат ловится только уникальным индексом БД → исключение → D3/S5 показывают общую ошибку «Не удалось создать категорию» вместо ошибки поля. Целостность держится, UX хуже. | ТР-023; data-model инвариант 1; contracts §4 | `src/services/category-service.ts:84-91` |
| **DEF-05** | Info | `listBankApps` листа CHOOSE = `listInstalledApps()` (все launcher-приложения), а не банки; заголовок/пустое состояние — про банки. Семантическое расхождение; устраняется вместе с DEF-01. | ТР-018/ТР-022; КП-019/КП-023; UI §3 CHOOSE | `src/ui/screens/home.js:459-464` |

Blocker: 2. Major: 1. Minor: 1. Info: 1.

## Проверки (независимо, на `a702532`)

- Unit: `npm test` — **250 passed / 0 fail**.
- E2E: `npm run test:e2e` (Playwright/Chromium) — **91 passed**.
- Покрытие: `npm run test:coverage` — **строк 98.82 %** (≥ 70 %), ветвей 94.08 %.
- `npm run lint` — чисто. `npm run typecheck` (`tsc --noEmit`) — чисто.
- Java-плагин не компилировался, Android SDK/эмулятор недоступны: внешние intent'ы и системный
  chooser **в автоматических тестах не воспроизводятся** (F-02) — только инструктированная ручная
  проверка на устройстве. DEF-02 из этого ограничения и выведен.

## Безопасность (threat-model ИН-006)

- F-04/TM-N8: `<queries>` узкий, `QUERY_ALL_PACKAGES` не запрашивается; `allowBackup="false"`;
  логирования реквизитов нет (`console.*`, `Log.*`, `System.out/err`, `printStackTrace`, `Toast`
  отсутствуют — проверено тестами и `infra/scripts/check-security-controls.sh`). **OK.**
- F-08: id приложения = имя пакета; запуск — явный intent (`getLaunchIntentForPackage`). **OK.**
- TM-N3: реквизиты не логируются. **OK.**
- TM-N7 (перехват реквизита, средний) — подписан Security Champion на H4b. Однако выбранный
  формат `bank://` (DEF-02) меняет фактическую картину перехода: требует переподтверждения
  Security Champion.
- DEF-03: soft-запись по `FLAG_SECURE` отсутствует.

## Трассировка КП-016…028 → ЗД → тесты

| КП | ЗД | Ключевой тест | Статус |
|---|---|---|---|
| КП-016 | 022, 028 | `payment-opener.test.ts` (диспетчер), `navigation.e2e` КП-016 | pass |
| КП-017 | 021, 022, 028 | `payment-opener.test.ts` link, `home.e2e` КП-017 | pass |
| КП-018 | 021, 022, 028 | `payment-opener.test.ts` app, `home.e2e` КП-018 | pass |
| КП-019 | 021, 022, 028 | `home.e2e` КП-019 | pass (с оговоркой DEF-01/02) |
| КП-020 | 021, 022, 027 | `account-form.e2e` КП-020, `external-navigation.test.ts` | pass |
| КП-021 | 020, 025, 027 | `account-service.test.ts` КП-021, `account-form.e2e` КП-021 | pass |
| КП-022 | 021, 022 | `payment-opener.test.ts` F-03 | pass в web-моке; на устройстве — DEF-02 |
| КП-023 | 021, 022, 028 | `home.e2e` КП-023 | pass (с оговоркой DEF-01/02) |
| КП-024 | 019, 020, 023, 024, 026, 029 | `migration-v3.test.ts`, `category-service.test.ts`, `categories.e2e` КП-024 | pass |
| КП-025 | 023, 024, 026 | `category-service.test.ts`, `repositories.test.ts`, `categories.e2e` КП-025 | pass |
| КП-026 | 023, 024, 026 | `category-service.test.ts`, `categories.e2e` КП-026 | pass |
| КП-027 | 030 | `ci.yml` job quality (шаг e2e) | pass |
| КП-028 | 029, 030 | `navigation.e2e` КП-028 | pass |

## Условия H4b (F-01…F-08)

| id | Статус в реализации |
|---|---|
| F-01 уникальность кириллицей | **закрыто**: `CATEGORY.name_key` + `ux_category_key`, дедупликация в миграции, тесты «Дом»/«дом»/«ДОМ» |
| F-02 мок моста | **закрыто**: порт `ExternalNavigation` + моки в тестах; внешние intent — ручная проверка |
| F-03 формат deep link банка | **не закрыто по существу** (DEF-02): формат зафиксирован, но неработоспособен |
| F-04 контроли безопасности | **закрыто**: `<queries>`, `allowBackup=false`, без логов; evidence — `check-security-controls.sh` + тесты |
| F-06 единый владелец транзакции | **закрыто**: `CategoryRepository.remove`; тест F-06 |
| F-07 миграция с дублями | **закрыто**: `migration-v3.test.ts` F-07 + атомарность |
| F-08 id = имя пакета | **закрыто**: контракты ЗД-020/021/022/025, явный intent |
| F-05 soft `FLAG_SECURE` | **не закрыто** (DEF-03) |

## Примечания по диапазону ревью

- ЗД-030 (CI e2e) реализован коммитом `1d8cc68`, который **является предком базы `559291b`**
  (работа выполнена на G5). В diff `559291b..HEAD` файл `.github/workflows/ci.yml` не попадает;
  проверен чтением на HEAD и прогоном e2e. Не дефект.
- Evidence-бандл G6 `state/evidence/ИН-006/<commit>/g6.yaml` отсутствует (machine lane, пишет
  CI/сессия). Вне роли reviewer — отметить сессии.

## Осталось (для сессии)

1. Исправить DEF-01 и DEF-02 (ЗД-021/022/028) → повторный G6-цикл.
2. Оформить DEF-03 (soft `FLAG_SECURE`) либо явный отказ с подписями Security Champion и PO.
3. Переподтвердить остаточный риск TM-N7 после фиксации формата перехода (DEF-02).
4. Сформировать evidence-бандл G6 и machine-вердикт `gate-verify.py G6`.
