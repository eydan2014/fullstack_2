import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, citaDesdeApi } from "../data/apiNutriVida";
import { fechaTexto } from "../utils/validaciones";
import Estado from "./Estado";

const formatoSantiago = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Santiago",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function citasProximas(citas, pacienteId, ahora) {
  const inicio = formatoSantiago.format(ahora);
  const limite = formatoSantiago.format(new Date(ahora.getTime() + 24 * 60 * 60 * 1000));
  return citas
    .filter(cita => {
      const horario = `${cita.strFecha} ${cita.strHora}:00`;
      return cita.strPacienteId === pacienteId
        && ["Pendiente", "Confirmada", "Reprogramacion"].includes(cita.strEstado)
        && horario > inicio && horario <= limite;
    })
    .sort((a, b) => (a.strFecha + a.strHora).localeCompare(b.strFecha + b.strHora));
}

export default function RecordatoriosCitas({ citas, pacienteId, remoto }) {
  const [citasActuales, setCitasActuales] = useState(citas);
  const [ahora, setAhora] = useState(() => new Date());

  useEffect(() => {
    let vigente = true;
    let consultando = false;
    setCitasActuales(citas);
    setAhora(new Date());

    async function actualizar() {
      setAhora(new Date());
      if (!remoto || consultando) return;
      consultando = true;
      try {
        const nuevas = await api("/citas");
        if (vigente) setCitasActuales(nuevas.map(citaDesdeApi));
      } catch {
        if (vigente) setCitasActuales([]);
      } finally {
        consultando = false;
      }
    }

    const intervalo = window.setInterval(actualizar, 60000);
    window.addEventListener("focus", actualizar);
    return () => {
      vigente = false;
      window.clearInterval(intervalo);
      window.removeEventListener("focus", actualizar);
    };
  }, [citas, pacienteId, remoto]);

  const recordatorios = citasProximas(citasActuales, pacienteId, ahora);
  if (!recordatorios.length) return null;

  return (
    <aside className="container pt-3" aria-label="Recordatorios de citas">
      <div className="alert alert-info mb-0" role="status">
        <h2 className="h6">Recordatorio de citas</h2>
        <p className="mb-2">Tienes citas en las próximas 24 horas (hora de Chile).</p>
        <ul className="mb-2">
          {recordatorios.map(cita => (
            <li key={cita.strId}>
              {cita.strServicioNombre || "Consulta nutricional"} · {fechaTexto(cita.strFecha)}
              {" · "}{cita.strHora} hrs · <Estado strEstado={cita.strEstado} />
            </li>
          ))}
        </ul>
        <Link to="/las-citas" className="alert-link">Ver mis citas</Link>
      </div>
    </aside>
  );
}
