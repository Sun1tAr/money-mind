# Бэкап и восстановление

Заготовка, дополняет агент CI/CD.

- Бэкап вручную: `bash /srv/app/infra/scripts/backup.sh prod` (также выполняется перед каждым деплоем).
- Автоматически каждую ночь: `sudo crontab -u deploy -e`, строка `0 3 * * * bash /srv/app/infra/scripts/backup.sh prod`.
- Восстановление: `bash /srv/app/infra/scripts/restore.sh prod /srv/backups/<файл>.sql.gz`.
- Храните копию бэкапов вне сервера.
