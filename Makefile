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
	@umask 077; cp .env.example .env
	@sed -i 's/^BOOTSTRAP_ADMIN_EMAIL=$$/BOOTSTRAP_ADMIN_EMAIL=admin@bookit.test/' .env
	@for variable in BOOTSTRAP_ADMIN_PASSWORD GRAFANA_ADMIN_PASSWORD POSTGRES_EXPORTER_PASSWORD; do \
		password=$$(od -An -N24 -tx1 /dev/urandom | tr -d ' \n'); \
		sed -i "s/^$$variable=$$/$$variable=$$password/" .env; \
	done
	@printf 'Created .env. Administrator and monitoring credentials are stored in that local file.\n'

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
