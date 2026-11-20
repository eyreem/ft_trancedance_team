COMPOSE = docker compose -f compose.yaml

all:
	$(COMPOSE) up -d --build

clean:
	$(COMPOSE) down

fclean:
	$(COMPOSE) down --volumes --rmi all --remove-orphans

re: fclean
	$(MAKE) all

.PHONY: all clean fclean re
