COMPOSE = docker compose -f compose.yaml

export COMPOSE_BAKE = false
export BACKUP

DOCKER_ENDPOINT := $(shell docker context inspect --format '{{.Endpoints.docker.Host}}')
export BOOKIT_DETECTED_DOCKER_SOCKET := $(if $(filter unix://%,$(DOCKER_ENDPOINT)),$(patsubst unix://%,%,$(DOCKER_ENDPOINT)),/dev/null)

all: .env
	$(COMPOSE) up -d --build --wait --wait-timeout 600
	@$(COMPOSE) exec -T frontend sh -c 'printf "BookIt: https://localhost:%s\n" "$$HTTPS_PORT"'

.env:
	umask 077 && cat .env.example > .env

clean:
	$(COMPOSE) down

fclean:
	$(COMPOSE) --profile recovery down --volumes --rmi local --remove-orphans

re: fclean
	$(MAKE) all

logs:
	$(COMPOSE) logs -f backend

backup:
	$(COMPOSE) exec -T backup /opt/backup/backup.sh once

backups:
	$(COMPOSE) run --rm --no-deps -T backup list

restore:
	$(COMPOSE) run --rm --no-deps -T recovery "$$BACKUP"

.PHONY: all clean fclean re logs backup backups restore
