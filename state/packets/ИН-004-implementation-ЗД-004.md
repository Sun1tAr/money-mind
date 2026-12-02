# Task Packet: ИН-004 / implementation — ЗД-004

## Роль и режим

`implementer`, TDD, строго в рамках одной ЗД. Контракт узла `ЗД-004` из `docs/tree.yaml`.

## ЗД-004 (контракт)

- parent: РШ-009
- title: CategoryService: список и создание категорий
- input_contract: `CategoryRepository` (`create`/`list`); `Validation` имени категории
- output_contract: `CategoryService.list(): Category[]`; `CategoryService.create(name)` →
  `{ok:true, value}` | `{ok:false, errors}`; создание категории и её появление в списке
- test_refs: КП-006
- write_files: `src/services/category-service.ts`, `tests/services/category-service.test.ts`
- parallel_group: pg-3
- depends_on: [ЗД-002, ЗД-003]

## Входы (читать только это)

- `docs/tree.yaml` — узлы `ЗД-004`, `РШ-009`, КП-006.
- `docs/arch/ИН-004/api/contracts.md`, `architecture.md`.
- `docs/initiatives/ИН-004/ТЗ.md`.
- код `src/services/`, `src/data/category-repository.ts`, `src/domain/validation.ts` (ЗД-002/003).

## Бюджет

- Реализация: 1 основной проход; файлов и строк — по `lean-context`.

## Выход

- Изменения по `write_files`; тесты зелёные; узел ИК в `docs/tree.yaml` для ЗД-004.
- Handoff по форме раздела 3 стандарта LAA.

## Запись

- Файлы из `write_files` ЗД-004; `docs/tree.yaml` — узел ИК ЗД-004.

## Ограничения

- Другие ЗД не реализовывать; архитектуру/ТЗ/UI не менять; `run.json` и Handoff других шагов
  не читать. Секреты не читать.
