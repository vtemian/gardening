.PHONY: lint test check

PYTHON ?= .venv/bin/python

lint:
	$(PYTHON) -m seedbed

test:
	$(PYTHON) -m pytest -q

check: lint test
