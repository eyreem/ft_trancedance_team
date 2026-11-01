COMPOSE = docker compose -f compose.yaml

all:
	$(COMPOSE) up -d --build

walkin: all

backend:
	$(COMPOSE) up -d --build backend

db:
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

.PHONY: all walkin backend db clean fclean logs ps re
