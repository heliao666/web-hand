#!/bin/bash
cd "$(dirname "$0")"

source venv/bin/activate

pip install portalocker pytest pytest-asyncio > /dev/null 2>&1

export PYTHONPATH=$PYTHONPATH:.
pytest tests/ -v
