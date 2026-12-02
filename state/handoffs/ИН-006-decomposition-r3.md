# Handoff: ИН-006 / decomposition / ревизия (ЗД-028)

STATUS: READY_FOR_G5

## Выполнено
- `docs/tree.yaml`, узел ЗД-028 приведён к ADR-006: `write_files` — удалён `src/ui/screens/choose-sheet.js` (остались `home.js`, `home.css`, `home.e2e.spec.ts`); `output_contract` — «bank → openBank (системный chooser ОС, без HTML-листа)», нет обработчика → тост на S1 (текст из ADR-006 §5); `title` — «системный chooser банка».
- ЗД-022: формулировка «+ системный chooser ОС» (терминология).

## Решения
- Убрано устаревшее пустое состояние HTML-листа; новых решений не вводилось.
- CHOOSE как шаг (Лист ОС) сохранён (ADR-006); удалён только HTML-лист.
- DAG/зависимости/группы/test_refs/ui_refs не менялись.

## Проверки
- `gen-views --check` → OK: 79 узлов, ИН-006 [active]. grep: `choose-sheet` в tree.yaml отсутствует.

## Осталось
- Регенерация `docs/views/ИН-006/Задачи.md` — сессией.

## Ограничения
- Писал только `docs/tree.yaml`.
