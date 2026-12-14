COMPOSE = docker compose -f compose.yaml

export COMPOSE_BAKE = false
export BACKUP

all: .env
	$(COMPOSE) up -d --build --wait --wait-timeout 600
	@$(COMPOSE) exec -T frontend sh -c 'printf "BookIt: https://localhost:%s\n" "$$HTTPS_PORT"'

.env:
	@umask 077; cp .env.example .env
	@echo "Created .env: fill the empty passwords and DATABASE_URL, then run make again."
	@exit 1

clean:
	$(COMPOSE) down

status:
	$(COMPOSE) ps -a

backup:
	$(COMPOSE) exec -T backup sh /opt/backup/backup.sh once

backups:
	$(COMPOSE) run --rm --no-deps -T backup list

restore:
	$(COMPOSE) run --rm --no-deps -T recovery "$$BACKUP"

.PHONY: all clean status backup backups restore
