COMPOSE = docker compose -f compose.yaml
export COMPOSE_BAKE = false

all: .env
	$(COMPOSE) up -d --build --wait --wait-timeout 300
	@$(COMPOSE) exec -T frontend sh -c 'printf "BookIt: https://localhost:%s\n" "$$HTTPS_PORT"'

backend: .env
	$(COMPOSE) up -d --build --wait --wait-timeout 300 backend

db: .env
	$(COMPOSE) up -d db

clean:
	$(COMPOSE) down

fclean:
	$(COMPOSE) down --volumes --rmi all --remove-orphans

logs:
	$(COMPOSE) logs -f backend

ps:
	$(COMPOSE) ps

re: fclean
	$(MAKE) all

.PHONY: all backend db clean fclean logs ps re seed

.env:
	cp .env.example .env

seed:
	$(COMPOSE) exec backend npm run db:seed

status:
	$(COMPOSE) ps -a

backup:
	$(COMPOSE) exec -T backup /opt/backup/backup.sh once

backups:
	$(COMPOSE) run --rm --no-deps -T backup list

export BACKUP
restore:
	$(COMPOSE) run --rm --no-deps -T recovery "$$BACKUP"

.PHONY: status backup backups restore
