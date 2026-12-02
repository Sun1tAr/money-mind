# Handoff: ИН-006 / review / банковский справочник (G6)

DECISION: approve  FINDINGS: 4 (F-01..F-04, не блокируют)  BLOCKERS: 0
REPORT: docs/reviews/ИН-006/ЗД-020-022-028-031.md

## Выполнено
- Независимое ревью diff `95c1705..1f7c6a8` по ЗД-020/021/022/028/031 против КП-019/022/023, contracts/architecture/runtime/UI/threat-model, ADR-008.
- Оценено отклонение `src/ui/app.js` (принято как необходимое и минимальное).

## Решения
- Вердикт: **approve** — потоки КП-019/022/023 реализованы по ADR-008 (`choose` из справочника; явный intent по пакету; fallback).
- Отклонение `app.js:366-367` принято (расширенный контракт порта; покрыто `navigation.e2e`).

## Замечания (не блокируют)
- F-01 Minor: состояние «Загрузка» CHOOSE из UI-спец не реализовано.
- F-02 Minor: нет теста соответствия `<queries>` ↔ `bank-directory.json`.
- F-03 Info: тост при `denied` для bank (унаследовано N-03).
- F-04 Info: ИК-040 (ЗД-029) → `1ff38e3`.

## Проверки
- unit 265/265; e2e 93/93; coverage 98.76%/94.06%/96.52%; lint/typecheck чисто; безопасность TM-N7/N8/N13 OK.

## Осталось
- ДФ-002/004 — ждут данных об APK.
- Переподтверждение TM-N7 Security Champion (H4b).
- F-01/F-02/F-04 — рекомендации.

## Ограничения
- Android SDK нет: Java/манифест — чтением; intent/`<package>`/assets — ручная проверка на устройстве; копирование через WebView clipboard — непроверено; deep-link-ветка не исполняется (deepLink null).
