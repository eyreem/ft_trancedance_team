COMPOSE = docker compose -f compose.yaml

all:
	$(COMPOSE) up -d --build
	rm -rf frontend/node_modules
	$(COMPOSE) cp frontend:/app/node_modules ./frontend/

walkin: all

backend:
	$(COMPOSE) up -d --build backend

db:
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

.PHONY: all walkin backend db clean fclean logs ps re
