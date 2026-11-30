# infra

Заготовка. Заполняет агент `cicd` по skill `infra-kit`; деплой выполняет заказчик по `customer/guides/deploy.md`.

| Файл | Назначение |
|---|---|
| `compose.local.yaml` | Локальная среда; `--profile prototype` — прототипы `docs/ui/<ИН>/prototype/` на :8080 |
| `compose.prod.yaml` | Stage/prod, `--env-file env/<stage|prod>.env` |
| `scripts/bootstrap-server.sh` | Подготовка Ubuntu 24.04+ |
| `scripts/deploy.sh` | Деплой с бэкапом и откатом |
| `scripts/backup.sh`, `restore.sh` | Бэкап и восстановление |
