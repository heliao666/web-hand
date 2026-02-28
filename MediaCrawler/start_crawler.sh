#!/bin/bash
# Ensure we are in the script's directory so relative paths work
cd "$(dirname "$0")"

# Activate virtual environment
source venv/bin/activate

# Run the crawler with arguments passed to this script
python main.py "$@"
