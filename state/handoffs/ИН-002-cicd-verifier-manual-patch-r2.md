STATUS: NEEDS_CYCLE
CI: issues  LOCAL_COMPOSE: failed  STAGE_EMULATION: n/a
INFRA: ok  GUIDES: ok  ENV_CHANGES: 0

Исправленный diff от корня Studio:

```diff
diff --git a/scripts/gate-verify.py b/scripts/gate-verify.py
--- a/scripts/gate-verify.py
+++ b/scripts/gate-verify.py
@@ -25,5 +25,7 @@
 ROOT = Path(__file__).resolve().parent.parent
 PROJECTS = ROOT / "projects"
-BUDGETS_FILE = ROOT / ".opencode" / "skills" / "lean-context" / "gate-budgets.yaml"
+BUDGETS_FILE = ROOT / "configs" / "gate-budgets.yaml"
+BUDGETED_GATES = ("G1", "G3", "G4a", "G4b", "G5", "G6", "G7")
+REQUIRED_HITL_REVISIONS = {"G2": ["H2"], "G3": ["H3"], "G4a": ["H4a"], "G4b": ["H4b"], "H6": ["H6"], "H7": ["H7"]}
 COVERAGE_MIN = 70.0
 
@@ -55,3 +57,30 @@
 
 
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
+    if data.get("hitl_revisions") != REQUIRED_HITL_REVISIONS:
+        raise ValueError(f"неверная структура бюджетов (hitl_revisions): {path}")
+    if data.get("on_exceed") != "blocked":
+        raise ValueError(f"неверная структура бюджетов (on_exceed): {path}")
+    return data
+
+
 def load_json(path: Path):
@@ -310,8 +339,12 @@
     project = PROJECTS / args.project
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
@@ -320,9 +353,14 @@
     commit = commit_of(project)
     verdict_path = project / "state" / "gates" / args.initiative / f"{args.gate}-{commit}.json"
     if verdict_path.is_file() and not args.check_only:
+        budget_verdict = Verdict(args.gate, args.initiative, commit)
+        budget_check(budget_verdict, project, args.initiative, budgets, run)
+        if not budget_verdict.ok:
+            print(json.dumps(budget_verdict.as_dict(), ensure_ascii=False, indent=2))
+            return 1
         existing = load_json(verdict_path)
         print(json.dumps(existing, ensure_ascii=False, indent=2))
         return 0 if existing.get("verdict") == "pass" else 1
 
     v = Verdict(args.gate, args.initiative, commit)
     check_gate(v, project, args.initiative, run, budgets, args.run_commands)
diff --git a/tests/test_gate_verify_budgets.py b/tests/test_gate_verify_budgets.py
new file mode 100644
--- /dev/null
+++ b/tests/test_gate_verify_budgets.py
@@ -0,0 +1,160 @@
+"""Изолированные проверки бюджетов verifier; проекты Studio не используются."""
+import importlib.util
+import io
+import json
+import sys
+import tempfile
+import unittest
+from contextlib import redirect_stderr, redirect_stdout
+from pathlib import Path
+from unittest.mock import patch
+import yaml
+
+SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "gate-verify.py"
+SPEC = importlib.util.spec_from_file_location("gate_verify_budgets_test", SCRIPT)
+verifier = importlib.util.module_from_spec(SPEC)
+with patch.object(sys, "dont_write_bytecode", True):
+    SPEC.loader.exec_module(verifier)
+
+
+class GateBudgetTests(unittest.TestCase):
+    def setUp(self):
+        self.tmp = tempfile.TemporaryDirectory()
+        self.addCleanup(self.tmp.cleanup)
+        self.root = Path(self.tmp.name)
+        self.project = self.root / "projects" / "synthetic"
+        self.config = self.root / "gate-budgets.yaml"
+        self.put("docs/tree.yaml", "nodes:\n  - id: ИН-002\n    status: active\n")
+        self.put("docs/initiatives/ИН-002/ТЗ.md", "Проблема: тест.\n")
+        self.set_loops(6)
+
+    def put(self, rel, text):
+        path = self.project / rel
+        path.parent.mkdir(parents=True, exist_ok=True)
+        path.write_text(text, encoding="utf-8")
+        return path
+
+    def set_loops(self, loops):
+        self.put("state/run.json", json.dumps({
+            "initiative": "ИН-002", "gates": {"G1": {"loops": loops}}
+        }))
+
+    @staticmethod
+    def valid_config():
+        return {
+            "schema": "b4e/gate-budgets@1",
+            "gates": {"G1": 5, "G3": 3, "G4a": 3, "G4b": 3,
+                      "G5": 6, "G6": 3, "G7": 2},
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
+    def test_g1_boundary_and_exceeded(self):
+        budgets = self.save_config(self.valid_config())
+        for loops, expected in ((5, True), (6, False)):
+            with self.subTest(loops=loops):
+                verdict = verifier.Verdict("G1", "ИН-002", "synthetic")
+                verifier.check_gate(
+                    verdict, self.project, "ИН-002",
+                    {"gates": {"G1": {"loops": loops}}}, budgets, False
+                )
+                budget = next(c for c in verdict.machine if c["id"] == "budget")
+                self.assertEqual(budget["ok"], expected)
+                self.assertEqual(verdict.ok, expected)
+                self.assertEqual(bool(verdict.blocked), not expected)
+
+    def test_missing_and_invalid_configuration(self):
+        with self.assertRaisesRegex(ValueError, "нет конфигурации"):
+            verifier.load_budgets(self.config)
+        self.config.write_text("gates: [\n", encoding="utf-8")
+        with self.assertRaises(ValueError):
+            verifier.load_budgets(self.config)
+        base = self.valid_config()
+        invalid = [
+            {"gates": {}},
+            {**base, "schema": "wrong"},
+            {**base, "gates": {**base["gates"], "G1": True}},
+            {**base, "gates": {k: v for k, v in base["gates"].items() if k != "G1"}},
+            {**base, "hitl_revisions": {}},
+            {**base, "hitl_revisions": []},
+            {**base, "hitl_revisions": {k: v for k, v in base["hitl_revisions"].items() if k != "G4a"}},
+            {**base, "hitl_revisions": {**base["hitl_revisions"], "G4a": []}},
+            {**base, "hitl_revisions": {**base["hitl_revisions"], "G4a": ["H3"]}},
+            {**base, "on_exceed": "pass"},
+        ]
+        for data in invalid:
+            with self.subTest(data=data):
+                self.config.write_text(
+                    yaml.safe_dump(data, allow_unicode=True), encoding="utf-8"
+                )
+                with self.assertRaises(ValueError):
+                    verifier.load_budgets(self.config)
+
+    def test_hitl_revisions_count_toward_limit(self):
+        budgets = self.save_config(self.valid_config())
+        self.put("customer/approvals/ИН-002-H4a.md", "согласован")
+        self.put("customer/approvals/ИН-002-H4a-r2.md", "согласован")
+        verdict = verifier.Verdict("G4a", "ИН-002", "synthetic")
+        verifier.budget_check(
+            verdict, self.project, "ИН-002",
+            budgets, {"gates": {"G4a": {"loops": 3}}}
+        )
+        self.assertFalse(verdict.ok)
+        self.assertIn("4/3", verdict.machine[0]["detail"])
+        self.assertTrue(verdict.blocked)
+
+    def test_bad_config_cannot_return_cached_pass(self):
+        cached = self.put(
+            "state/gates/ИН-002/G1-synthetic.json", '{"verdict":"pass"}\n'
+        )
+        for check_only in (False, True):
+            for contents in (None, "gates: [\n", "schema: b4e/gate-budgets@1\n"):
+                with self.subTest(check_only=check_only, contents=contents):
+                    if contents is None:
+                        self.config.unlink(missing_ok=True)
+                    else:
+                        self.config.write_text(contents, encoding="utf-8")
+                    code, _, error = self.invoke(check_only)
+                    self.assertEqual(code, 2)
+                    self.assertTrue(error.strip())
+                    self.assertEqual(
+                        json.loads(cached.read_text(encoding="utf-8"))["verdict"], "pass"
+                    )
+
+    def test_cached_pass_blocked_above_limit_in_both_modes(self):
+        self.save_config(self.valid_config())
+        cached = self.put(
+            "state/gates/ИН-002/G1-synthetic.json", '{"verdict":"pass"}\n'
+        )
+        for check_only in (False, True):
+            with self.subTest(check_only=check_only):
+                code, output, _ = self.invoke(check_only)
+                self.assertEqual(code, 1)
+                result = json.loads(output)
+                self.assertEqual(result["verdict"], "fail")
+                self.assertTrue(result["blocked"])
+                self.assertIn("6/5", result["blocked"][0])
+                self.assertEqual(
+                    json.loads(cached.read_text(encoding="utf-8"))["verdict"], "pass"
+                )
+
+    def test_cached_pass_at_limit_in_both_modes(self):
+        self.set_loops(5)
+        self.save_config(self.valid_config())
+        cached = self.put(
+            "state/gates/ИН-002/G1-synthetic.json",
+            '{"verdict":"pass","marker":"cache"}\n'
+        )
+        code, output, _ = self.invoke()
+        self.assertEqual(code, 0)
+        self.assertEqual(json.loads(output)["marker"], "cache")
+        code, output, _ = self.invoke(check_only=True)
+        self.assertEqual(code, 0)
+        self.assertEqual(json.loads(output)["verdict"], "pass")
+        self.assertNotIn("marker", json.loads(output))
+        self.assertEqual(json.loads(cached.read_text(encoding="utf-8"))["marker"], "cache")
+
+
+if __name__ == "__main__":
+    unittest.main()
```

**Команды после ручного применения**, из корня Studio:

```bash
git apply --check verifier.patch
git apply verifier.patch
python3 -B -m unittest discover -s tests -p 'test_gate_verify_budgets.py' -v
git diff --check
```

Ожидается: `git apply --check` и `git diff --check` без ошибок; шесть успешных изолированных тестов. При `loops=6` оба режима возвращают код `1`, `verdict=fail` и `blocked`; при `loops=5` — код `0`. Отсутствующий или некорректный конфиг возвращает код `2` даже при сохранённом `pass`. **Живой verifier этими командами не вызывается.**

## Handoff

- **Выполнено:** подготовлен исправленный diff для `scripts/gate-verify.py` и `tests/test_gate_verify_budgets.py`; фактически изменённых путей нет.
- **Решения:** обязательное сопоставление HITL проверяется целиком; перед возвратом кэша проверяется текущий бюджет. Сохранённый вердикт не перезаписывается. Лимит G1 остаётся **5**; шестой цикл не разрешён.
- **Проверки:** приведены команды и ожидаемые результаты; команды не запускались.
- **Осталось:** вручную применить diff, выполнить тесты и передать результат повторному независимому reviewer.
- **Ограничения:** файлы, конфигурация и живой verifier не изменялись и не запускались; прохождение G1/G6 этим ответом не подтверждается.
- **Для следующего шага:** reviewer проверить применимость diff и оба пути возврата при сохранённом `pass`. Изменённых путей нет.
