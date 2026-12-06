#!/bin/bash
# Ajusta el servidor X del kiosco para que la pantalla no se apague.
# Lo lanza followcount-kiosk.service como ExecStartPre.
#
# Espera a que el display acepte conexiones (graphical.target se alcanza antes
# de que X este listo) y aplica xset s off / s noblank / -dpms. Lo que hace
# queda en stdout (journal). Sale SIEMPRE con 0: un fallo aqui no debe impedir
# que arranque Chromium.
#
# Variables (para pruebas): KIOSK_PANTALLA_XSET (orden, por defecto xset),
# KIOSK_PANTALLA_ESPERA (segundos maximos, 30), KIOSK_PANTALLA_INTERVALO (1).

XSET="${KIOSK_PANTALLA_XSET:-xset}"
ESPERA="${KIOSK_PANTALLA_ESPERA:-30}"
INTERVALO="${KIOSK_PANTALLA_INTERVALO:-1}"
DISPLAY="${DISPLAY:-:0}"
export DISPLAY

log() { echo "kiosk-pantalla: $*"; }

espera=0
until "$XSET" q >/dev/null 2>&1; do
    espera=$((espera + 1))
    if [ "$espera" -gt "$ESPERA" ]; then
        log "el display $DISPLAY no responde tras ${ESPERA} s; me rindo sin tocar la pantalla"
        exit 0
    fi
    sleep "$INTERVALO"
done
log "display $DISPLAY listo (intentos fallidos: $((espera)))"

for args in "s off" "s noblank" "-dpms"; do
    # shellcheck disable=SC2086
    if "$XSET" $args; then
        log "xset $args: ok"
    else
        log "xset $args: FALLO (codigo $?)"
    fi
done
exit 0
