#!/usr/bin/env bash
# Подготовка чистого Ubuntu 24.04+ под проект. Запуск: sudo bash bootstrap-server.sh <ssh-port>
set -euo pipefail
SSH_PORT="${1:-22}"
export DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a

. /etc/os-release
[ "$ID" = ubuntu ] || { echo "Нужна Ubuntu"; exit 1; }
dpkg --compare-versions "$VERSION_ID" ge 24.04 || { echo "Нужна Ubuntu 24.04+"; exit 1; }

apt-get update -y
apt-get upgrade -y
apt-get install -y ca-certificates curl ufw unattended-upgrades

# Docker из официального репозитория (не docker.io, не snap)
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
cat > /etc/apt/sources.list.d/docker.sources <<SRC
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: ${VERSION_CODENAME}
Components: stable
Signed-By: /etc/apt/keyrings/docker.asc
SRC
apt-get update -y
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker

# Пользователь для деплоя
id deploy >/dev/null 2>&1 || useradd -m -s /bin/bash deploy
usermod -aG docker deploy
install -d -o deploy -g deploy /srv/app /srv/backups

# SSH (socket-activated в 24.04+)
if [ "$SSH_PORT" != 22 ]; then
  mkdir -p /etc/ssh/sshd_config.d
  echo "Port $SSH_PORT" > /etc/ssh/sshd_config.d/10-port.conf
  systemctl daemon-reload
  systemctl restart ssh.socket
fi

# Firewall: Docker обходит UFW — порты сервисов публикуем только на 127.0.0.1
ufw default deny incoming
ufw default allow outgoing
ufw allow "$SSH_PORT"/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

# Swap для малых VPS
if ! swapon --show | grep -q .; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

timedatectl set-timezone UTC
dpkg-reconfigure -f noninteractive unattended-upgrades
echo "Готово. Docker: $(docker --version)"
