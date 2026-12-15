COMPOSE = docker compose
export COMPOSE_BAKE = false

all: .env
	$(COMPOSE) up -d --build --wait --wait-timeout 600
	@echo "BookIt is ready: https://localhost:$$(grep '^HTTPS_PORT=' .env | cut -d= -f2)"

.env:
	cp .env.example .env
	chmod 600 .env
	@echo "Fill in the empty values in .env, then run make again."
	@exit 1

clean:
	$(COMPOSE) down

fclean:
	$(COMPOSE) --profile recovery down --volumes --rmi local --remove-orphans

re: fclean all

ps:
	$(COMPOSE) ps -a

logs:
	$(COMPOSE) logs -f backend

backup:
	$(COMPOSE) exec backup sh /opt/backup/backup.sh once

backups:
	$(COMPOSE) run --rm --no-deps backup list

restore:
	$(COMPOSE) run --rm --no-deps recovery $(BACKUP)

.PHONY: all clean fclean re ps logs backup backups restore
