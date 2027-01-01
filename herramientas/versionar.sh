#!/bin/sh
# Pone la versión en cada archivo del mapa para que el navegador no mezcle archivos viejos y nuevos.
# Uso: herramientas/versionar.sh <carpeta del mapa> <versión>
set -eu
sed -i "s#from '\./\([a-z]*\)\.js'#from './\1.js?v=$2'#" "$1"/js/*.js
sed -i "s#\(js/app\.js\|css/style\.css\)\"#\1?v=$2\"#" "$1/index.html"
printf '{"version":"%s"}' "$2" > "$1/version.json"
