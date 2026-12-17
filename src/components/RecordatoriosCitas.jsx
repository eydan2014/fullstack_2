import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, citaDesdeApi } from "../data/apiNutriVida";
import useAhora from "../utils/useAhora";
import { citasProximas, fechaTexto } from "../utils/validaciones";
import Estado from "./Estado";

export default function RecordatoriosCitas({ citas, pacienteId, remoto, onActualizarCitas }) {
  const ahora = useAhora();
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!remoto) return;
    let vigente = true;
    let consultando = false;

    async function actualizar() {
      if (consultando) return;
      consultando = true;
      try {
        const nuevas = await api("/citas");
        if (vigente) {
          onActualizarCitas(nuevas.map(citaDesdeApi));
          setError(false);
        }
      } catch {
        if (vigente) setError(true);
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
  }, [citas, pacienteId, remoto, onActualizarCitas]);

  const recordatorios = citasProximas(
    citas.filter(cita => cita.strPacienteId === pacienteId),
    ahora,
    new Date(ahora.getTime() + 86400000),
  );
  if (!recordatorios.length && !error) return null;

  return (
    <aside className="container pt-3" aria-label="Recordatorios de citas">
      {error && <p className="alert alert-warning mb-0" role="status">No se pudieron actualizar los recordatorios.</p>}
      {recordatorios.length > 0 && (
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
      )}
    </aside>
  );
}
