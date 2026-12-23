import test from "node:test";
import assert from "node:assert/strict";
import { createGuard } from "./guard.mjs";

function setup() {
  let t = 1_800_000_000_000; let saved;
  const g = createGuard({ now: () => t, save: (v) => { saved = v; } });
  return { g, tick: (ms) => { t += ms; }, sec: () => t / 1000, saved: () => saved };
}

test("solo responde una vez al cliente que escribió, con mensaje reciente", () => {
  const { g, sec, tick } = setup();
  assert.equal(g.authorize("58111", "x").motivo, "SIN_MENSAJE");
  g.inbound("a", "58111", sec());
  assert.equal(g.authorize("58222", "a").motivo, "SIN_MENSAJE");
  assert.equal(g.authorize("58111", "a").ok, true);
  assert.equal(g.authorize("58111", "a").motivo, "REPETIDO");
  g.inbound("b", "58111", sec());
  tick(181_000);
  assert.equal(g.authorize("58111", "b").motivo, "ANTIGUO");
  assert.equal(g.stillFresh("b"), false);
});

test("mensajes sin hora, viejos o futuros no autorizan nada", () => {
  const { g, sec } = setup();
  assert.equal(g.timeProblem(undefined), "SIN_HORA");
  assert.equal(g.timeProblem(0), "SIN_HORA");
  assert.equal(g.timeProblem(sec() - 181), "ANTIGUO");
  assert.equal(g.timeProblem(sec() - 180), null);
  assert.equal(g.timeProblem(sec() + 3600), "FUTURO");
  g.inbound("old", "58111", sec() - 181);
  assert.equal(g.authorize("58111", "old").motivo, "SIN_MENSAJE");
});

test("nueve clientes en 10 s pasan; el décimo detiene todo hasta reactivar", () => {
  const { g, sec, tick, saved } = setup();
  for (let i = 1; i <= 11; i++) g.inbound(`m${i}`, `58${i}`, sec());
  for (let i = 1; i <= 9; i++) { assert.equal(g.authorize(`58${i}`, `m${i}`).ok, true); tick(500); }
  assert.equal(g.authorize("5810", "m10").motivo, "RAFAGA");
  assert.equal(g.status().bloqueado, true);
  assert.ok(saved());
  tick(60_000);
  assert.equal(g.authorize("5811", "m11").motivo, "BLOQUEO");
  g.unblock();
  assert.equal(g.status().bloqueado, false);
  assert.equal(g.authorize("5811", "m11").ok, true);
});

test("fuera de la ventana de 10 s o al mismo cliente no cuenta como ráfaga", () => {
  const { g, sec, tick } = setup();
  for (let i = 1; i <= 12; i++) g.inbound(`m${i}`, `58${i}`, sec());
  for (let i = 1; i <= 9; i++) { assert.equal(g.authorize(`58${i}`, `m${i}`).ok, true); tick(1200); }
  assert.equal(g.authorize("5810", "m10").ok, true); // el primero ya salió de la ventana
  g.inbound("again", "5810", sec());
  assert.equal(g.authorize("5810", "again").ok, true);
  assert.equal(g.status().bloqueado, false);
});

test("un bloqueo guardado sigue activo tras reiniciar", () => {
  const g = createGuard({ load: () => ({ desde: "2026-12-20T06:00:00Z", motivo: "x" }) });
  assert.equal(g.authorize("58111", "a").motivo, "BLOQUEO");
});
