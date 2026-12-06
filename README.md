# followCount

Gadget para Raspberry Pi con pantalla SPI 480x320 que muestra seguidores
y métricas de varios proyectos (YouTube, GitHub, Instagram, TikTok,
Twitch, X, Facebook Pages y descargas de Google Play).

## Requisitos

- Node.js 20+

## Instalación rápida (Raspberry Pi)

```bash
./scripts/install.sh
```

## Desarrollo

```bash
cd backend
cp .env.example .env   # rellena tus credenciales
npm install
npm run dev
```

Abre <http://localhost:3000>.

## Panel de administración

Proyectos, cuentas, tokens y ajustes se gestionan desde el panel web
en `/admin`, sin tocar ficheros ni reiniciar nada:

- En la Pi: `http://<ip-de-la-pi>:3000/admin` (en casa,
  `http://192.168.1.158:3000/admin`).
- En desarrollo: <http://localhost:3000/admin>.

**Úsalo solo en la red local.** El panel tiene contraseña, pero no
está pensado para exponerse a Internet: no abras el puerto 3000 en el
router ni lo publiques detrás de un proxy.

**Primer acceso**: la primera vez, `/admin` pide crear la contraseña
(mínimo 8 caracteres). Las siguientes veces pide esa contraseña.

El panel tiene cuatro secciones:

- **Estado**: estado del kiosco y de la Pi, alertas activas y
  botones para reiniciar la pantalla, el backend o la Pi.
- **Proyectos y cuentas**: proyectos, canales y canal principal de
  cada uno.
- **Tokens y claves**: credenciales de YouTube, GitHub, Twitch, X y
  Meta (Instagram/Facebook). Nunca se muestran enteras; dejar un campo
  vacío significa "no cambiar".
- **Ajustes generales**: `refreshSeconds`, `slideSeconds` y
  `transition`.

Los cambios se aplican en caliente. Todo se guarda en
`backend/state/settings.json` (fuera de `cache/`, que se sirve
públicamente), con permisos restringidos y escritura atómica.

**Aviso en el kiosco**: si aparece un icono de aviso ámbar en la
barra de estado del kiosco, hay alertas activas (por ejemplo, un token
de Meta inválido o a punto de caducar). Se ven en `/admin` → Estado.

### Migración desde `config.json` y `.env`

`backend/config.json` y `backend/.env` solo sirven para la **primera
migración**: la primera vez que arranca el backend sin
`state/settings.json`, lo crea a partir de `config.json`, de las
variables de `.env` y, si existe, de `state/instagram-token.json` (que
tiene prioridad para el token de Instagram). A partir de ahí esos
ficheros se ignoran: edita todo desde `/admin`.

Si `settings.json` existe pero es JSON inválido (p. ej. editado a mano
por SSH), el backend no arranca y lo dice en el log; no lo
sobrescribe. Corrige el fichero y reinicia.

### Contraseña olvidada

```bash
ssh raspiCount
cd ~/followCount/backend
sudo systemctl stop followcount-backend
nano state/settings.json     # pon "passwordHash": null (no borres la línea: el JSON quedaría inválido)
sudo systemctl start followcount-backend
```

Con `admin.passwordHash` en `null`, `/admin` vuelve a pedir la creación
de una contraseña nueva. Para el servicio antes de editar: si no, el
backend podría reescribir el fichero con el valor anterior.

### Acciones del sistema

Las acciones "Reiniciar pantalla" y "Reiniciar Pi" del panel ejecutan
`sudo -n systemctl restart followcount-kiosk` y
`sudo -n systemctl reboot`. El usuario que ejecuta el servicio del
backend necesita `sudo` sin contraseña para esos dos comandos; sin
ello, la acción falla con un error.

### Limpieza tras la migración

Cuando compruebes que el panel funciona, borra `backend/.env` y
`backend/state/instagram-token.json` (o, al menos, `chmod 600` a
ambos): guardan secretos que ya están en `settings.json`.

## Configuración

Estructura de la configuración (la que se edita en `/admin`; en la
primera migración se lee de `backend/config.json` con este mismo
formato):

```json
{
  "refreshSeconds": 60,
  "slideSeconds": 8,
  "transition": "fade",
  "projects": [
    {
      "name": "Expirio",
      "primaryChannel": "youtube",
      "channels": [
        { "type": "youtube", "channelId": "UC..." },
        { "type": "github", "username": "karug", "cacheSeconds": 900 },
        { "type": "instagram", "username": "expirioapp" },
        { "type": "tiktok", "username": "expirioapp" },
        { "type": "twitch", "username": "expirioapp" },
        { "type": "x", "username": "expirioapp" },
        { "type": "facebook", "username": "expirioapp" },
        { "type": "playstore", "packageName": "app.expirio", "cacheSeconds": 21600 }
      ]
    }
  ]
}
```

- `primaryChannel`: canal mostrado en el contador principal.
- `slideSeconds`: segundos que se muestra cada proyecto en el carrusel.
- `transition`: animación al cambiar de proyecto. La siguiente pantalla
  se precarga completa (imágenes incluidas) antes de animar:
  - `"fade"` (por defecto): fundido de 450ms donde solo se anima la
    pantalla entrante. Recomendado para pantallas SPI de pocos FPS.
  - `"slide"`: deslizamiento lateral de 500ms de ambas pantallas.
    Requiere composición por GPU real (HDMI); en paneles SPI se ve a
    trompicones.
- `cacheSeconds` (opcional, por canal): TTL de caché superior al
  refresco del dashboard; útil con límites de API (GitHub sin token:
  60 peticiones/hora).
- Facebook admite `username` o `pageId` (id numérico de la página).
- `playstore` se configura con `packageName` (por ejemplo `app.expirio`),
  no con `username`. Muestra las descargas de la ficha pública de Google
  Play, que no publica una cifra exacta sino un escalón (`10+`); la ficha
  trae además un techo propio para ese escalón, que el canal guarda en
  `metadata.max`. Por eso no puede ser el canal principal
  (`primaryChannel`). Se recomienda `cacheSeconds: 21600` (seis horas,
  cuatro lecturas al día). La App Store no está soportada: su ficha
  pública no publica el número de descargas.

Los cambios guardados en el panel se aplican en caliente, sin
reiniciar.

## Credenciales

Se gestionan en `/admin` → **Tokens y claves** y viven en
`backend/state/settings.json`, nunca en `config.json`. El
[backend/.env.example](backend/.env.example) solo sirve para la
primera migración:

| Variable | Necesaria para | Notas |
|---|---|---|
| `YOUTUBE_API_KEY` | youtube | YouTube Data API v3 |
| `GITHUB_TOKEN` | — | Opcional, sube el rate limit |
| `TWITCH_CLIENT_ID` / `TWITCH_CLIENT_SECRET` | twitch | App en dev.twitch.tv |
| `X_BEARER_TOKEN` | x | X API v2 |
| `INSTAGRAM_ACCESS_TOKEN` | — | Recomendado: cifras exactas vía Graph API en vez de scraping. Ver abajo |
| `FACEBOOK_ACCESS_TOKEN` | — | Opcional: si no se indica, se reutiliza el de Instagram (mismo permiso `pages_read_engagement`); sin ninguno de los dos, se usa el widget público (redondea cifras grandes: "154M") |
| `FACEBOOK_APP_ID` / `FACEBOOK_APP_SECRET` | — | Opcional: permiten al backend comprobar la caducidad real de los tokens de Meta y alargar los de corta duración |

TikTok y Google Play (`playstore`) no requieren credenciales
(endpoint o ficha públicos); igual que Instagram sin token, pueden
fallar puntualmente si la plataforma bloquea la petición — el canal
se omite en ese refresco sin tumbar el dashboard.

### Token de Instagram/Facebook (Graph API)

Sin token de Instagram, se lee haciendo scraping de endpoints
públicos: funciona, pero Meta puede bloquear la IP con peticiones
frecuentes. Con el token, se usa la Graph API oficial: cifras
exactas, sin bloqueos.

**Requisitos previos**:

1. Cada cuenta de Instagram debe ser **profesional** (Business o
   Creator, gratis desde la app) y estar vinculada a una página de
   Facebook que administres. Solo hace falta vincular **una** cuenta
   a una página — el resto se leen sin vincular mediante *business
   discovery*.
2. Crea una app en <https://developers.facebook.com> → **My Apps →
   Create App** (tipo Business).

**Recomendado: token de usuario del sistema** (no caduca). Un token
de usuario normal dura 60 días y hay que regenerarlo; el de usuario
del sistema se genera una vez y no vuelve a tocarse:

1. En el Business Manager → **Configuración del negocio → Usuarios
   → Usuarios del sistema → Añadir** (rol **Administrador**).
2. Asígnale la app y los activos: la página de Facebook y la cuenta
   de Instagram.
3. **Generar token** con caducidad **Nunca** y los permisos
   `instagram_basic`, `pages_show_list`, `pages_read_engagement` e
   `instagram_manage_insights` (este último habilita business
   discovery para cuentas no vinculadas directamente).
4. Pégalo en `/admin` → **Tokens y claves**.

Con el App ID y el App Secret (Meta app → Settings → Basic) también
guardados en el panel, el backend comprueba cada 24 h la caducidad
real de los tokens (`debug_token`). Si un token es inválido o caduca
en menos de 14 días, aparece una alerta en `/admin` → Estado y el
icono de aviso del kiosco. Un token de corta duración pegado en el
panel se alarga automáticamente (`fb_exchange_token`) antes de
guardarlo. Nada protege contra una invalidación explícita (cambio de
contraseña de Facebook, retirada de la app al usuario del sistema):
el token deja de valer y hay que generar otro.

## API

- `GET /api/health` — incluye `metaTokens` (estado de los tokens de
  Meta por plataforma, p. ej. `{ instagram: { valid, expiresAt,
  error, checkedAt }, facebook: {...} }`; vacío si aún no se ha
  comprobado ninguno) y un resumen del latido del kiosco (`kiosk`).
- `POST /api/heartbeat` — latido que envía el frontend en cada cambio
  de diapositiva y tras cada refresco; responde 204.
- `GET /api/kiosk` — `{ lastHeartbeatAt, ageSeconds, thresholdSeconds,
  stale, last, uptimeSeconds }` (`uptimeSeconds`: segundos desde el
  arranque del backend). El umbral es `max(180, 3 × max(slideSeconds,
  refreshSeconds))`; sin latidos aún, la edad cuenta desde el arranque
  del backend.
- `GET /api/dashboard` — modelo listo para pintar (proyectos, métricas,
  alertas, logos cacheados en `/cache/logos/`).

## Vigilante del kiosco (Raspberry Pi)

El watchdog interno de la página (`location.reload()`) no sirve si el
renderer de Chromium se cuelga. Por eso el frontend envía un latido al
backend y un temporizador de systemd (cada 60 s, y 2 min tras el
arranque) ejecuta `deploy/kiosk-watchdog.sh`: si `/api/kiosk` dice
`stale` y `followcount-kiosk` lleva activo más que el umbral, reinicia
el kiosco y deja en el journal la edad del latido, el último payload,
`vcgencmd get_throttled`, la frecuencia ARM y la memoria libre. Si el
backend no responde no hace nada (ya tiene `Restart=always`).

`scripts/install.sh` lo instala automáticamente. A mano:

```
sudo cp deploy/systemd/followcount-kiosk-watchdog.{service,timer} /etc/systemd/system/
sudo chmod +x deploy/kiosk-watchdog.sh
sudo systemctl daemon-reload
sudo systemctl enable --now followcount-kiosk-watchdog.timer
```

(El bit de ejecución de `deploy/kiosk-watchdog.sh` viaja ya en git, así que un `git pull` basta; el `chmod` manual solo hace falta si el checkout llega con los permisos perdidos.)

(El `.service` asume el repo en `/home/info/followCount`; ajusta
`ExecStart` si está en otra ruta.) Logs:

```
journalctl -u followcount-kiosk-watchdog
```

## Vigilante de red (Raspberry Pi)

La Pi sale solo por `wlan0` y, con bajo voltaje (`throttled=0x50005`),
la wifi puede caerse y no volver. El kiosco seguía pintando y el backend
respondiendo en `localhost`, así que la pantalla se quedó congelada
días sin que nada lo notara. `deploy/net-watchdog.sh` (timer de
systemd cada 60 s, y 3 min tras el arranque) comprueba, de lo más
barato a lo más significativo: IPv4 y ruta por defecto en `wlan0`, ping
a la puerta de enlace, ping a `1.1.1.1`/`8.8.8.8` (basta uno) y que el
DNS resuelva `graph.facebook.com`. Está sana si hay internet **y** DNS.
El log distingue la causa: sin IP o sin ruta (wifi caída), LAN bien pero
sin internet (router: la Pi no puede hacer nada y no actúa), o internet
bien pero DNS no.

Escalado, con un contador de fallos consecutivos en
`/var/lib/followcount/net-watchdog.state` (sobrevive al reinicio):

- 1-2 fallos: solo log.
- 3.º fallo (~3 min), y de nuevo cada 3 (6.º, 9.º...): recupera la wifi según lo que gestione la red:
  NetworkManager (`nmcli device reapply wlan0`, y si no
  `systemctl restart NetworkManager`), dhcpcd (`systemctl restart
  dhcpcd`) o, sin ninguno, `wpa_cli -i wlan0 reconfigure`; último
  recurso, bajar y subir `wlan0`. El log dice cuál usó.
- 10.º fallo (~10 min): `systemctl reboot`, como máximo uno cada 6 h y
  solo si el uptime pasa de 15 min.
  Solo escalan los fallos que la Pi puede arreglar: los de router no
  cuentan, y con solo el DNS caído se recupera pero nunca se reinicia.
- Al volver la red: contador a cero y una línea con la duración del corte.

No actúa en los primeros 3 min de arranque. Antes de cada acción deja en
el journal la foto del momento (`vcgencmd get_throttled`, señal wifi (calidad de
enlace y dBm leídos de `/proc/net/wireless`, que no necesita paquetes, y
además `iw`, `iwconfig` o `nmcli` si hay alguno; `nmcli device wifi list` siempre con
`--rescan no` para no lanzar un escaneo con la red mala), `ip -4 addr`, `ip route`, fallos y tiempo sin red). Nunca falla
ruidosamente: cualquier error acaba en `exit 0`.

`scripts/install.sh` lo instala automáticamente. A mano:

```
sudo cp deploy/systemd/followcount-net-watchdog.{service,timer} /etc/systemd/system/
sudo chmod +x deploy/net-watchdog.sh
sudo systemctl daemon-reload
sudo systemctl enable --now followcount-net-watchdog.timer
```

(El bit de ejecución de `deploy/net-watchdog.sh` viaja ya en git, así que un `git pull` basta; el `chmod` manual solo hace falta si el checkout llega con los permisos perdidos.)

(El `.service` asume el repo en `/home/info/followCount`.) Logs:

```
journalctl -u followcount-net-watchdog
```

Para probarlo sin riesgo, en modo simulación (registra lo que haría sin
hacerlo; con `NET_WATCHDOG_RECOVER_AFTER=1` fuerza el escalado ante el
primer fallo, p. ej. con la wifi desconectada):

```
sudo NET_WATCHDOG_DRY_RUN=1 deploy/net-watchdog.sh
```

Variables: `NET_WATCHDOG_IFACE`, `_STATE`, `_PING_TARGETS`, `_DNS_HOST`,
`_RECOVER_AFTER` (3), `_REBOOT_AFTER` (10), `_REBOOT_INTERVAL` (21600 s),
`_BOOT_GRACE` (180 s), `_REBOOT_MIN_UPTIME` (900 s), `_DRY_RUN`.

### Journal persistente

Por defecto el journal es volátil y un reinicio se lleva las pruebas de
lo que pasó. `scripts/install.sh` lo deja persistente (limitado a 50 MB
para no castigar la SD). A mano:

```
sudo mkdir -p /var/log/journal /etc/systemd/journald.conf.d
printf '[Journal]
Storage=persistent
SystemMaxUse=50M
' | sudo tee /etc/systemd/journald.conf.d/followcount.conf
sudo systemd-tmpfiles --create --prefix /var/log/journal
sudo systemctl restart systemd-journald
sudo journalctl --flush
```

El `journalctl --flush` es necesario en una instalación en caliente:
reiniciar journald no basta, y sin el flush sigue escribiendo en
`/run/log/journal` (memoria) hasta el siguiente arranque.

Tras un reinicio, `journalctl -b -1` muestra el arranque anterior.

## Pantalla en negro con la aplicación viva (Raspberry Pi)

Síntoma: el monitor se queda negro, pero el backend y Chromium siguen
funcionando. La causa es DPMS: el servidor X arranca con el apagado de
pantalla activo (Standby/Suspend/Off a 600 s, los valores de fábrica) y nada
lo reactiva ni lo desactiva después.

Cómo reconocerlo:

```
DISPLAY=:0 XAUTHORITY=/home/info/.Xauthority xset q
```

Si dice `Monitor is Off` (y `DPMS is Enabled`), es esto. Remedio inmediato:

```
xset dpms force on; xset -dpms; xset s off; xset s noblank
```

Arreglo permanente (dos capas, las instala `scripts/install.sh`):

- `deploy/xorg/10-followcount-sin-dpms.conf` se copia a
  `/etc/X11/xorg.conf.d/` y pone a `0` `BlankTime`, `StandbyTime`,
  `SuspendTime` y `OffTime`, así X ni siquiera arranca con el apagado
  armado. Solo surte efecto cuando X vuelve a arrancar: hay que reiniciar la
  Pi (o lightdm).
- `deploy/kiosk-pantalla.sh`, lanzado como `ExecStartPre` del servicio del
  kiosco, espera hasta 30 s a que el display responda, aplica los `xset` y
  deja en el journal lo que hizo (`journalctl -u followcount-kiosk | grep
  kiosk-pantalla`). Siempre sale con 0, y en la unidad va como
  `ExecStartPre=-...`: si el script fallara o perdiera el bit de ejecución,
  Chromium arrancaría igualmente (pero sin el ajuste).

Trampa al diagnosticar: `scrot` y `fbgrab` leen el framebuffer y devuelven una
imagen con buena pinta aunque el monitor lleve horas apagado. Se delata
porque el reloj de la captura va atrasado respecto a `date` en la Pi; fíate
de `xset q`, no de la captura.
