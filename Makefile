COMPOSE = docker compose -f compose.yaml

export COMPOSE_BAKE = false
export BACKUP

DOCKER_ENDPOINT := $(shell docker context inspect --format '{{.Endpoints.docker.Host}}')
export BOOKIT_DETECTED_DOCKER_SOCKET := $(if $(filter unix://%,$(DOCKER_ENDPOINT)),$(patsubst unix://%,%,$(DOCKER_ENDPOINT)),/dev/null)

all: .env
	$(COMPOSE) up -d --build --wait --wait-timeout 600
	@$(COMPOSE) exec -T frontend sh -c 'printf "BookIt: https://localhost:%s\n" "$$HTTPS_PORT"'

backend: .env
	$(COMPOSE) up -d --build --wait --wait-timeout 600 backend

db: .env
	$(COMPOSE) up -d db

.env:
	@umask 077; cp .env.example .env
	@sed -i 's/^BOOTSTRAP_ADMIN_EMAIL=$$/BOOTSTRAP_ADMIN_EMAIL=admin@bookit.test/' .env
	@for variable in BOOTSTRAP_ADMIN_PASSWORD GRAFANA_ADMIN_PASSWORD POSTGRES_EXPORTER_PASSWORD; do \
		password=$$(od -An -N24 -tx1 /dev/urandom | tr -d ' \n'); \
		sed -i "s/^$$variable=$$/$$variable=$$password/" .env; \
	done
	@printf 'Created .env. Administrator and monitoring credentials are stored in that local file.\n'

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
	$(COMPOSE) exec -T backup /opt/backup/backup.sh once

backups:
	$(COMPOSE) run --rm --no-deps -T backup list

restore:
	$(COMPOSE) run --rm --no-deps -T recovery "$$BACKUP"

.PHONY: all backend db clean fclean re logs ps status seed backup backups restore
