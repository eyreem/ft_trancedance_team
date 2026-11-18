COMPOSE = docker compose -f compose.yaml

all: .env
	$(COMPOSE) up -d --build

walkin: all

backend: .env
	$(COMPOSE) up -d --build backend

db: .env
	$(COMPOSE) up -d db

clean:
	$(COMPOSE) down

fclean:
	$(COMPOSE) down --volumes --rmi all --remove-orphans
	rm -rf frontend/node_modules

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
