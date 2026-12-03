```diff
diff --git a/scripts/gate-verify.py b/scripts/gate-verify.py
--- a/scripts/gate-verify.py
+++ b/scripts/gate-verify.py
@@ -24,7 +24,8 @@ import yaml
 
 ROOT = Path(__file__).resolve().parent.parent
 PROJECTS = ROOT / "projects"
-BUDGETS_FILE = ROOT / ".opencode" / "skills" / "lean-context" / "gate-budgets.yaml"
+BUDGETS_FILE = ROOT / "configs" / "gate-budgets.yaml"
+BUDGETED_GATES = ("G1", "G3", "G4a", "G4b", "G5", "G6", "G7")
 COVERAGE_MIN = 70.0
 
 POSITIVE = ("approve", "одобрен", "согласован", "принято", "«да»")
@@ -54,6 +55,35 @@ def load_yaml(path: Path):
         raise ValueError(f"неверный YAML: {path}: {exc}") from exc
 
 
+def load_budgets(path: Path) -> dict:
+    """Загрузить обязательный канонический конфиг без значений по умолчанию."""
+    if not path.is_file():
+        raise ValueError(f"нет конфигурации бюджетов: {path}")
+    try:
+        data = yaml.safe_load(path.read_text(encoding="utf-8"))
+    except yaml.YAMLError as exc:
+        raise ValueError(f"неверный YAML бюджетов: {path}: {exc}") from exc
+    except OSError as exc:
+        raise ValueError(f"не удалось прочитать бюджеты: {path}: {exc}") from exc
+
+    if not isinstance(data, dict) or data.get("schema") != "b4e/gate-budgets@1":
+        raise ValueError(f"неверная структура бюджетов (schema): {path}")
+    gates = data.get("gates")
+    if not isinstance(gates, dict):
+        raise ValueError(f"неверная структура бюджетов (gates): {path}")
+    for gate in BUDGETED_GATES:
+        limit = gates.get(gate)
+        if type(limit) is not int or limit < 0:
+            raise ValueError(f"нет корректного лимита {gate} в {path}")
+    revisions = data.get("hitl_revisions")
+    if not isinstance(revisions, dict) or any(
+        not isinstance(gate, str)
+        or not isinstance(hitls, list)
+        or any(not isinstance(hitl, str) or not hitl for hitl in hitls)
+        for gate, hitls in revisions.items()
+    ):
+        raise ValueError(f"неверная структура бюджетов (hitl_revisions): {path}")
+    if data.get("on_exceed") != "blocked":
+        raise ValueError(f"неверная структура бюджетов (on_exceed): {path}")
+    return data
+
+
 def load_json(path: Path):
     try:
         return json.loads(read_text(path)) or {}
@@ -157,6 +187,10 @@ def budget_check(v: Verdict, project: Path, initiative: str,
     gate = v.gate
     limit = (budgets.get("gates") or {}).get(gate)
     if limit is None:
+        if gate in BUDGETED_GATES:
+            v.check("budget", False, f"{gate}: отсутствует обязательный лимит")
+            v.blocked.append(f"{gate}: нет лимита циклов — BLOCKED, вопрос пользователю")
         return
     loops = int(((run.get("gates") or {}).get(gate) or {}).get("loops") or 0)
     revisions = 0
@@ -311,7 +345,11 @@ def main() -> int:
     if not project.is_dir():
         print(f"Нет проекта: {project}", file=sys.stderr)
         return 2
-    budgets = load_yaml(BUDGETS_FILE)
+    try:
+        budgets = load_budgets(BUDGETS_FILE)
+    except ValueError as exc:
+        print(exc, file=sys.stderr)
+        return 2
     run = load_json(project / "state" / "run.json")
     if run.get("initiative") and run["initiative"] != args.initiative:
         print(f"run.json: активная ИН {run['initiative']}, запрошена {args.initiative}", file=sys.stderr)
diff --git a/tests/test_gate_verify_budgets.py b/tests/test_gate_verify_budgets.py
new file mode 100644
--- /dev/null
+++ b/tests/test_gate_verify_budgets.py
@@ -0,0 +1,123 @@
+"""Изолированные проверки бюджетов verifier; проекты Studio не используются."""
+import copy
+import importlib.util
+import io
+import json
+import sys
+import tempfile
+import unittest
+from contextlib import redirect_stderr, redirect_stdout
+from pathlib import Path
+from unittest.mock import patch
+
+import yaml
+
+
+SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "gate-verify.py"
+SPEC = importlib.util.spec_from_file_location("gate_verify_budgets_test", SCRIPT)
+verifier = importlib.util.module_from_spec(SPEC)
+SPEC.loader.exec_module(verifier)
+
+
+class GateBudgetTests(unittest.TestCase):
+    def setUp(self):
+        self.tmp = tempfile.TemporaryDirectory()
+        self.addCleanup(self.tmp.cleanup)
+        self.root = Path(self.tmp.name)
+        self.project = self.root / "projects" / "synthetic"
+        self.config = self.root / "gate-budgets.yaml"
+        self.put("docs/tree.yaml",
+                 "nodes:\n  - id: ИН-002\n    status: active\n")
+        self.put("docs/initiatives/ИН-002/ТЗ.md", "Проблема: тест.\n")
+        self.put("state/run.json", json.dumps({
+            "initiative": "ИН-002", "gates": {"G1": {"loops": 6}}
+        }))
+
+    def put(self, rel, text):
+        path = self.project / rel
+        path.parent.mkdir(parents=True, exist_ok=True)
+        path.write_text(text, encoding="utf-8")
+        return path
+
+    @staticmethod
+    def valid_config():
+        return {
+            "schema": "b4e/gate-budgets@1",
+            "gates": {
+                "G1": 5, "G3": 3, "G4a": 3, "G4b": 3,
+                "G5": 6, "G6": 3, "G7": 2,
+            },
+            "hitl_revisions": {
+                "G2": ["H2"], "G3": ["H3"], "G4a": ["H4a"],
+                "G4b": ["H4b"], "H6": ["H6"], "H7": ["H7"],
+            },
+            "on_exceed": "blocked",
+        }
+
+    def save_config(self, data):
+        self.config.write_text(
+            yaml.safe_dump(data, allow_unicode=True), encoding="utf-8"
+        )
+        return verifier.load_budgets(self.config)
+
+    def test_g1_boundary_and_exceeded(self):
+        budgets = self.save_config(self.valid_config())
+        for loops, expected in ((5, True), (6, False)):
+            with self.subTest(loops=loops):
+                verdict = verifier.Verdict("G1", "ИН-002", "synthetic")
+                run = {"gates": {"G1": {"loops": loops}}}
+                verifier.check_gate(
+                    verdict, self.project, "ИН-002", run, budgets, False
+                )
+                self.assertEqual(verdict.ok, expected)
+                budget = next(c for c in verdict.machine if c["id"] == "budget")
+                self.assertEqual(budget["ok"], expected)
+                self.assertEqual(bool(verdict.blocked), not expected)
+
+    def test_missing_and_invalid_configuration(self):
+        with self.assertRaises(ValueError):
+            verifier.load_budgets(self.config)
+        self.config.write_text("gates: [\n", encoding="utf-8")
+        with self.assertRaises(ValueError):
+            verifier.load_budgets(self.config)
+
+        invalid = []
+        data = self.valid_config()
+        data["gates"].pop("G1")
+        invalid.append(data)
+        data = self.valid_config()
+        data["gates"]["G1"] = True
+        invalid.append(data)
+        data = self.valid_config()
+        data["hitl_revisions"] = []
+        invalid.append(data)
+        data = self.valid_config()
+        data["on_exceed"] = "pass"
+        invalid.append(data)
+        invalid.append(["not", "a", "mapping"])
+        for data in invalid:
+            with self.subTest(data=data):
+                self.config.write_text(
+                    yaml.safe_dump(copy.deepcopy(data)), encoding="utf-8"
+                )
+                with self.assertRaises(ValueError):
+                    verifier.load_budgets(self.config)
+
+    def invoke(self, check_only=False):
+        argv = ["gate-verify.py", "synthetic", "G1", "ИН-002"]
+        if check_only:
+            argv.append("--check-only")
+        stdout, stderr = io.StringIO(), io.StringIO()
+        with patch.object(verifier, "PROJECTS", self.root / "projects"), \
+             patch.object(verifier, "BUDGETS_FILE", self.config), \
+             patch.object(verifier, "commit_of", return_value="synthetic"), \
+             patch.object(sys, "argv", argv), \
+             redirect_stdout(stdout), redirect_stderr(stderr):
+            code = verifier.main()
+        return code, stdout.getvalue(), stderr.getvalue()
+
+    def test_bad_config_cannot_return_cached_pass(self):
+        cached = self.put(
+            "state/gates/ИН-002/G1-synthetic.json", '{"verdict":"pass"}\n'
+        )
+        for contents in (None, "gates: [\n", "schema: b4e/gate-budgets@1\n"):
+            with self.subTest(contents=contents):
+                if contents is None:
+                    self.config.unlink(missing_ok=True)
+                else:
+                    self.config.write_text(contents, encoding="utf-8")
+                code, _, error = self.invoke()
+                self.assertEqual(code, 2)
+                self.assertTrue(error.strip())
+                self.assertEqual(
+                    json.loads(cached.read_text(encoding="utf-8"))["verdict"],
+                    "pass",
+                )
+
+    def test_check_only_rechecks_instead_of_returning_cached_pass(self):
+        self.save_config(self.valid_config())
+        cached = self.put(
+            "state/gates/ИН-002/G1-synthetic.json", '{"verdict":"pass"}\n'
+        )
+        self.assertEqual(self.invoke()[0], 0)  # обычный запуск читает кэш
+        code, output, _ = self.invoke(check_only=True)
+        self.assertEqual(code, 1)
+        result = json.loads(output)
+        self.assertEqual(result["verdict"], "fail")
+        self.assertTrue(result["blocked"])
+        self.assertEqual(
+            json.loads(cached.read_text(encoding="utf-8"))["verdict"], "pass"
+        )
+
+
+if __name__ == "__main__":
+    unittest.main()
```

**Команды после ручного применения**, из корня Studio:

```bash
python3 -m unittest discover -s tests -p 'test_gate_verify_budgets.py' -v
python3 scripts/gate-verify.py money-mind G1 ИН-002 --check-only
```

Первая команда должна показать четыре успешных теста: `loops=5` проходит бюджет, `loops=6` даёт `fail` и `BLOCKED`; отсутствующая, повреждённая или структурно неверная конфигурация не позволяет вернуть даже сохранённый `pass`. Вторая команда пересчитывает текущую проверку **без записи вердикта**; ожидаемый код зависит от фактического состояния проекта. Обычный запуск на том же commit может повторно вернуть сохранённый вердикт, поэтому он не доказывает действие патча. **Не трактовать шестой цикл как разрешённый.**

## Handoff

- **Выполнено:** подготовлен unified diff для `scripts/gate-verify.py` и нового `tests/test_gate_verify_budgets.py`.
- **Решения:** единственный источник — `configs/gate-budgets.yaml`; ошибка конфигурации останавливает запуск до чтения сохранённого вердикта. `G1: 5` не меняется.
- **Проверки:** предложены изолированные тесты и команда `--check-only`; фактически не запускались.
- **Осталось:** заказчику применить патч и выполнить команды проверки.
- **Ограничения:** живой проект, git и verifier не запускались; файлы не записывались.
- **Для следующего шага:** перед оценкой G1 использовать новый результат `--check-only`, а не ранее сохранённый `pass`. Фактически изменённые пути: **нет**.
