COMPOSE = docker compose -f compose.yaml

export COMPOSE_BAKE = false
export BACKUP

all: .env
	$(COMPOSE) up -d --build --wait --wait-timeout 600
	@$(COMPOSE) exec -T frontend sh -c 'printf "BookIt: https://localhost:%s\n" "$$HTTPS_PORT"'

backend: .env
	$(COMPOSE) up -d --build --wait --wait-timeout 600 backend

db: .env
	$(COMPOSE) up -d db

.env:
	@umask 077; cp .env.example .env
	@echo "Created .env: fill the empty passwords and DATABASE_URL, then run make again."
	@exit 1

clean:
	$(COMPOSE) down

fclean:
	$(COMPOSE) --profile recovery down --volumes --rmi local --remove-orphans

re: fclean
	$(MAKE) all

logs:
	$(COMPOSE) logs -f backend

ps:
	$(COMPOSE) ps

status:
	$(COMPOSE) ps -a

seed:
	$(COMPOSE) exec backend npm run db:seed

backup:
	$(COMPOSE) exec -T backup sh /opt/backup/backup.sh once

backups:
	$(COMPOSE) run --rm --no-deps -T backup list

restore:
	$(COMPOSE) run --rm --no-deps -T recovery "$$BACKUP"

.PHONY: all backend db clean fclean re logs ps status seed backup backups restore
