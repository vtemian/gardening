PYTHON ?= .venv/bin/python

.PHONY: lint test check

lint:
	$(PYTHON) -m seedbed

test:
	$(PYTHON) -m pytest -q

check: lint test
