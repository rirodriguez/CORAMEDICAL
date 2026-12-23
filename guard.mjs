// Protección de envíos del puente: solo se responde a un mensaje individual reciente del mismo
// cliente, una vez por mensaje, y se detiene todo si se intenta escribir a 10 clientes en 10 s.
export function createGuard({ now = Date.now, maxAgeS = 180, skewS = 30, windowMs = 10000, maxRecipients = 10, load, save } = {}) {
  const inbound = new Map(); // id del mensaje del cliente -> { from, ts, used }
  let sends = []; // { to, at }
  let blocked = (load && load()) || null; // { desde, motivo }
  let rejected = 0;
  const timeProblem = (ts) => {
    if (typeof ts !== "number" || !Number.isFinite(ts) || ts <= 0) return "SIN_HORA";
    const age = now() / 1000 - ts;
    return age > maxAgeS ? "ANTIGUO" : age < -skewS ? "FUTURO" : null;
  };
  const deny = (motivo) => { rejected++; return { ok: false, motivo }; };
  return {
    timeProblem,
    /** Registra un mensaje entrante válido; solo estos autorizan una respuesta. */
    inbound(id, from, ts) {
      for (const [k, v] of inbound) if (timeProblem(v.ts)) inbound.delete(k);
      if (id && from && !timeProblem(ts)) inbound.set(id, { from, ts, used: false });
    },
    authorize(to, replyTo) {
      if (blocked) return deny("BLOQUEO");
      const m = inbound.get(replyTo);
      if (!m || !to || m.from !== to) return deny("SIN_MENSAJE");
      if (m.used) return deny("REPETIDO");
      const t = timeProblem(m.ts);
      if (t) return deny(t);
      sends = sends.filter((s) => now() - s.at < windowMs);
      const others = new Set(sends.filter((s) => s.to !== to).map((s) => s.to));
      if (others.size >= maxRecipients - 1) {
        blocked = { desde: new Date(now()).toISOString(), motivo: `Se intentó responder a ${maxRecipients} clientes distintos en ${windowMs / 1000} segundos` };
        if (save) save(blocked);
        return deny("RAFAGA");
      }
      m.used = true;
      sends.push({ to, at: now() });
      return { ok: true };
    },
    /** Última comprobación justo antes de salir. */
    stillFresh(replyTo) { const m = inbound.get(replyTo); return !blocked && !!m && !timeProblem(m.ts); },
    unblock() { blocked = null; sends = []; if (save) save(null); },
    status() { return { bloqueado: !!blocked, ...(blocked || {}), rechazados: rejected }; },
  };
}
