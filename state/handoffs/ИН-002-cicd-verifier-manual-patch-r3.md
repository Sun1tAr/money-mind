STATUS: NEEDS_CYCLE  
CI: issues  LOCAL_COMPOSE: failed  STAGE_EMULATION: n/a  
INFRA: ok  GUIDES: ok  ENV_CHANGES: 0

Поправка к **неприменённому** r2 — только одна строка в `C:\0_DATA\B4e\Studio\projects\money-mind\state\handoffs\ИН-002-cicd-verifier-manual-patch-r2.md`, строка 84:

```diff
-@@ -0,0 +1,160 @@
+@@ -0,0 +1,181 @@
```

Строки 85–265 содержат **181** добавляемую строку теста. Код скрипта и остальной diff менять не требуется. Чтобы извлечь исправленный патч и **без записи рабочих файлов** проверить его применимость, число строк и синтаксис, выполните из корня Studio в PowerShell:

```powershell
@'
from pathlib import Path
import ast
import subprocess
import sys

source = Path("projects/money-mind/state/handoffs/ИН-002-cicd-verifier-manual-patch-r2.md")
text = source.read_text(encoding="utf-8")
patch = text.split("```diff\n", 1)[1].split("\n```", 1)[0]
old, new = "@@ -0,0 +1,160 @@", "@@ -0,0 +1,181 @@"
assert patch.count(old) == 1
patch = patch.replace(old, new, 1).rstrip("\n") + "\n"

for option in ("--check", "--numstat"):
    result = subprocess.run(
        ["git", "apply", option, "-"],
        input=patch, text=True, capture_output=True
    )
    if result.returncode:
        sys.exit(f"git apply {option}: {result.stderr}")
    if option == "--numstat":
        assert "181\t0\ttests/test_gate_verify_budgets.py" in result.stdout.splitlines()
    print(f"git apply {option}: OK", file=sys.stderr)

test_diff = patch.split(
    "diff --git a/tests/test_gate_verify_budgets.py b/tests/test_gate_verify_budgets.py\n", 1
)[1]
lines = test_diff.splitlines()
header = lines.index(new)
added = lines[header + 1:]
assert len(added) == 181 and all(line.startswith("+") for line in added)
test = "\n".join(line[1:] for line in added) + "\n"
ast.parse(test, filename="tests/test_gate_verify_budgets.py")
assert test.rstrip().endswith("unittest.main()")
print("181 строк; синтаксис теста: OK", file=sys.stderr)
sys.stdout.write(patch)
'@ | python -B -
```

Исправленный патч выводится в **stdout**; сообщения проверок — в **stderr**. Для сохранения заказчик может перенаправить stdout в файл патча. До положительного результата проверки применять его нельзя.

**HANDOFF**
- **Выполнено:** указана точная однострочная поправка и способ извлечения полного исправленного diff. Фактически изменённых путей нет.
- **Решения:** оставить r2 без иных изменений; лимит G1 — 5, отдельная блокировка ИН-002 сохраняются.
- **Проверки:** по прочитанному r2 подсчитаны 181 строка (85–265); приведён воспроизводимый запуск `git apply --check`, `--numstat` и `ast.parse`. Команды здесь **не запускались**.
- **Осталось:** заказчику выполнить проверки; reviewer — независимо подтвердить применимость полного патча и целостность теста перед ручным внесением.
- **Ограничения:** рабочие файлы не изменялись, коммит и живой verifier не запускались; прежние показатели CI/compose повторно не проверялись.
- **Для следующего шага:** reviewer проверить вывод `--numstat` (`181`), синтаксис всех 181 строк и результат `git apply --check`.
