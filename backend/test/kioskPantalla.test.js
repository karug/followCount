const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const SCRIPT = path.join(__dirname, "..", "..", "deploy", "kiosk-pantalla.sh");

const hasBash = spawnSync("bash", ["-c", "true"]).status === 0;
const skipReason = hasBash ? false : "bash no disponible en esta maquina";

// xset falso: registra cada llamada. "xset q" falla hasta la llamada numero
// FAKE_Q_OK_AT (0 = nunca responde). FAKE_RC_SET fuerza el codigo de las demas.
const FAKE = `#!/bin/bash
echo "xset $*" >> "$FAKE_CALLS"
if [ "$1" = "q" ]; then
  n=$(( $(cat "$FAKE_COUNT" 2>/dev/null || echo 0) + 1 ))
  echo "$n" > "$FAKE_COUNT"
  [ "$FAKE_Q_OK_AT" != 0 ] && [ "$n" -ge "$FAKE_Q_OK_AT" ] && exit 0
  exit 1
fi
exit "\${FAKE_RC_SET:-0}"
`;

function setup(t) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pantalla-"));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const xset = path.join(dir, "xset");
    fs.writeFileSync(xset, FAKE, { mode: 0o755 });
    const calls = path.join(dir, "calls.log");
    fs.writeFileSync(calls, "");
    function run(env = {}) {
        const r = spawnSync("bash", [SCRIPT], {
            encoding: "utf8",
            env: {
                ...process.env,
                KIOSK_PANTALLA_XSET: xset,
                KIOSK_PANTALLA_ESPERA: "3",
                KIOSK_PANTALLA_INTERVALO: "0",
                FAKE_CALLS: calls,
                FAKE_COUNT: path.join(dir, "count"),
                FAKE_Q_OK_AT: "1",
                ...env,
            },
        });
        return { status: r.status, out: r.stdout + r.stderr, calls: fs.readFileSync(calls, "utf8") };
    }
    return { run };
}

test("display listo: aplica los tres xset y sale 0", { skip: skipReason }, (t) => {
    const { run } = setup(t);
    const r = run();
    assert.strictEqual(r.status, 0);
    assert.match(r.calls, /^xset s off$/m);
    assert.match(r.calls, /^xset s noblank$/m);
    assert.match(r.calls, /^xset -dpms$/m);
    assert.match(r.out, /xset -dpms: ok/);
});

test("el display tarda: espera y aplica cuando aparece", { skip: skipReason }, (t) => {
    const { run } = setup(t);
    const r = run({ FAKE_Q_OK_AT: "3" });
    assert.strictEqual(r.status, 0);
    assert.strictEqual(r.calls.match(/^xset q$/gm).length, 3);
    assert.match(r.calls, /^xset -dpms$/m);
});

test("el display nunca aparece: se rinde, lo dice y sale 0 sin tocar nada", { skip: skipReason }, (t) => {
    const { run } = setup(t);
    const r = run({ FAKE_Q_OK_AT: "0" });
    assert.strictEqual(r.status, 0);
    assert.match(r.out, /me rindo/);
    assert.doesNotMatch(r.calls, /s off|noblank|-dpms/);
});

test("un xset que falla se registra pero sale 0", { skip: skipReason }, (t) => {
    const { run } = setup(t);
    const r = run({ FAKE_RC_SET: "1" });
    assert.strictEqual(r.status, 0);
    assert.match(r.out, /FALLO/);
});

test("xset inexistente: sale 0", { skip: skipReason }, (t) => {
    const { run } = setup(t);
    const r = run({ KIOSK_PANTALLA_XSET: "/no/existe/xset" });
    assert.strictEqual(r.status, 0);
});

test("la config de X pone a 0 los cuatro tiempos de DPMS", () => {
    const conf = fs.readFileSync(path.join(__dirname, "..", "..", "deploy", "xorg", "10-followcount-sin-dpms.conf"), "utf8");
    for (const o of ["BlankTime", "StandbyTime", "SuspendTime", "OffTime"]) {
        const lineas = conf.split("\n").map((l) => l.trim().split(/\s+/).join(" "));
        assert.ok(lineas.includes(`Option "${o}" "0"`), o);
    }
});
