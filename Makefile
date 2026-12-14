SHELL := /bin/bash

.PHONY: help setup configure evolution-setup verify up down reset logs demo demo-setup demo-live validate

help:
	@echo "Atlas Lead AI"
	@echo "  make setup            Generate .env, start Docker, print next steps"
	@echo "  make configure        Write import-ready workflows to workflows/local/"
	@echo "  make evolution-setup  Create Evolution instance + webhook, write QR"
	@echo "  make verify           Run safety and setup checks"
	@echo "  make up               Start the Docker stack"
	@echo "  make down             Stop the Docker stack"
	@echo "  make reset            Stop and delete local volumes (destructive)"
	@echo "  make logs             Follow n8n logs"
	@echo "  make demo             Serve the credential-free static demo"
	@echo "  make demo-setup       Set up the local n8n workflow demo"
	@echo "  make demo-live        Serve the live n8n workflow demo"
	@echo "  make validate         Validate the public workflow exports"

setup:
	npm run setup

configure:
	npm run configure

evolution-setup:
	npm run evolution:setup

verify:
	npm run verify

up:
	docker compose up -d

down:
	docker compose down

reset:
	docker compose down -v

logs:
	docker compose logs -f n8n

demo:
	npm run demo

demo-setup:
	npm run demo:setup

demo-live:
	npm run demo:live

validate:
	npm run validate
