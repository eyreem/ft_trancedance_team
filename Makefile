COMPOSE = docker compose -f compose.yaml
export COMPOSE_BAKE = false
export BACKUP

.PHONY: all clean fclean re logs  backup backups restore

all: .env
	$(COMPOSE) up -d --build --wait --wait-timeout 300

clean:
	$(COMPOSE) down

fclean:
	$(COMPOSE) down --volumes --rmi all --remove-orphans

logs:
	$(COMPOSE) logs -f backend

re: fclean
	$(MAKE) all

backup:
	$(COMPOSE) exec -T backup /opt/backup/backup.sh once

backups:
	$(COMPOSE) run --rm --no-deps -T backup list

restore:
	$(COMPOSE) run --rm --no-deps -T recovery "$$BACKUP"
