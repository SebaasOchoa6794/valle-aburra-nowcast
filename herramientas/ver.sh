#!/bin/sh
# Abre el mapa en tu computador con lluvia de ejemplo: http://127.0.0.1:8123/
cd "$(dirname "$0")/.." && rm -rf site/ejemplo && python3 herramientas/ejemplo.py site/ejemplo && python3 -m http.server 8123 --bind 127.0.0.1 --directory site
