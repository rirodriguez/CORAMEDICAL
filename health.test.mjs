import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createHealth } from "./health.mjs";

describe("recuperación del puente", () => {
  function fixture() {
    let time = 1000000;
    const health = createHealth({ now: () => time });
    health.opened();
    return { health, advance: ms => { time += ms; } };
  }
  it("renueva una conexión sin eventos después de cinco minutos", () => {
    const { health, advance } = fixture();
    advance(299999);
    assert.equal(health.shouldRestart("CONECTADO"), false);
    advance(1);
    assert.equal(health.shouldRestart("CONECTADO"), true);
    assert.equal(health.snapshot("CONECTADO").recepcion, "SIN_EVENTOS_RECIENTES");
  });
  it("un evento reciente aplaza la recuperación", () => {
    const { health, advance } = fixture();
    advance(290000); health.event(); advance(20000);
    assert.equal(health.shouldRestart("CONECTADO"), false);
  });
  it("no reinicia esperando QR ni desconectado", () => {
    const { health, advance } = fixture(); advance(600000);
    assert.equal(health.shouldRestart("ESPERANDO_QR"), false);
    assert.equal(health.shouldRestart("DESCONECTADO"), false);
  });
  it("limita reinicios y concede tiempo a la nueva conexión", () => {
    const { health, advance } = fixture(); advance(300000);
    health.restarting();
    assert.equal(health.shouldRestart("CONECTADO"), false);
    health.opened(); advance(300000);
    assert.equal(health.shouldRestart("CONECTADO"), true);
    assert.equal(health.snapshot("CONECTADO").reconexionesAutomaticas, 1);
  });
  it("no presenta rechazo o timeout como entrega exitosa", () => {
    const { health } = fixture(); health.delivery(401); health.delivery(0);
    assert.equal(health.snapshot("CONECTADO").ultimaEntrega, null);
    assert.equal(health.snapshot("CONECTADO").entregasFallidas, 2);
    health.delivery(200);
    assert.notEqual(health.snapshot("CONECTADO").ultimaEntrega, null);
  });
  it("distingue mensajes antiguos y mensajes sin número sin guardar su contenido", () => {
    const { health } = fixture(); health.event(); health.stale(); health.unknown();
    const status = health.snapshot("CONECTADO");
    assert.equal(status.descartadosAntiguos, 1);
    assert.equal(status.descartadosSinNumero, 1);
    assert.equal(status.ultimoMensaje, null);
    health.message(); assert.notEqual(health.snapshot("CONECTADO").ultimoMensaje, null);
  });
});