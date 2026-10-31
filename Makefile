COMPOSE = docker compose -f compose.yaml

all:
	$(COMPOSE) up -d --build
	rm -rf frontend/node_modules
	$(COMPOSE) cp frontend:/app/node_modules ./frontend/

clean:
	$(COMPOSE) down

fclean:
	$(COMPOSE) down --volumes --rmi all --remove-orphans
	rm -rf frontend/node_modules

re: fclean
	$(MAKE) all

.PHONY: all clean fclean re
