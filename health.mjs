// Health contains timestamps and counters only: never message contents or credentials.
export function createHealth({ now = Date.now, idleMs = 300000, cooldownMs = 300000 } = {}) {
  let openedAt = 0;
  let lastRestartAt = -Infinity;
  const data = {
    ultimoEvento: null, ultimoMensaje: null, ultimaEntrega: null,
    ultimoIntentoEntrega: null, ultimoEstadoEntrega: null,
    descartadosAntiguos: 0, descartadosSinNumero: 0,
    entregasFallidas: 0, reconexionesAutomaticas: 0,
  };
  const stamp = () => new Date(now()).toISOString();
  return {
    opened() { openedAt = now(); },
    event() { data.ultimoEvento = stamp(); },
    message() { data.ultimoMensaje = stamp(); },
    stale() { data.descartadosAntiguos++; },
    unknown() { data.descartadosSinNumero++; },
    delivery(status) {
      data.ultimoIntentoEntrega = stamp();
      data.ultimoEstadoEntrega = status;
      if (status >= 200 && status < 300) data.ultimaEntrega = stamp();
      else data.entregasFallidas++;
    },
    snapshot(state) {
      const last = Math.max(openedAt, data.ultimoEvento ? Date.parse(data.ultimoEvento) : 0);
      return { ...data, recepcion: state !== "CONECTADO" ? "SIN_CONEXION"
        : now() - last >= idleMs ? "SIN_EVENTOS_RECIENTES" : "ESPERANDO_MENSAJES" };
    },
    shouldRestart(state) {
      const last = Math.max(openedAt, data.ultimoEvento ? Date.parse(data.ultimoEvento) : 0);
      return state === "CONECTADO" && now() - last >= idleMs && now() - lastRestartAt >= cooldownMs;
    },
    restarting() { lastRestartAt = now(); data.reconexionesAutomaticas++; },
  };
}