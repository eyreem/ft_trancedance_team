COMPOSE = docker compose -f compose.yaml
export COMPOSE_BAKE = false

all: .env
	$(COMPOSE) up -d --build --wait --wait-timeout 300
	@$(COMPOSE) exec -T frontend sh -c 'printf "BookIt: https://localhost:%s\n" "$$HTTPS_PORT"'

walkin: all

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

.PHONY: all walkin backend db clean fclean logs ps re seed

.env:
	cp .env.example .env

seed:
	$(COMPOSE) exec backend npm run db:seed
