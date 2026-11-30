# Подготовка сервера

Заготовка, дополняет агент CI/CD.

## Что нужно
- VPS: Ubuntu 24.04 или новее, 2 vCPU, 4 ГБ RAM, 40 ГБ диска.
- Домен с A-записью на IP сервера.
- Доступ по SSH под root или sudo.

## Шаги

```mermaid
flowchart LR
  A[Купить VPS и домен] --> B[Скопировать проект на сервер]
  B --> C[Запустить bootstrap-server.sh]
  C --> D[Проверить docker --version]
```

1. Скопируйте папку проекта в `/srv/app`.
2. `sudo bash /srv/app/infra/scripts/bootstrap-server.sh 22`
3. Проверка: `docker --version` выводит версию; `sudo ufw status` — открыты 22, 80, 443.
