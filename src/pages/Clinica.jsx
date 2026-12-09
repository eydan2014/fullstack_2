import { useState } from "react";
import { api, diasAgenda } from "../data/apiNutriVida";
import { arrNutricionistas } from "../data/catalogo";
import Mensaje from "../components/Mensaje";
import Titulo from "../components/Titulo";
import MapaClinica from "../components/MapaClinica";

function EditarProfesional({ profesional, ejecutarApi }) {
  const [ficha, setFicha] = useState({
    especialidad: profesional.strEspecialidad,
    descripcion: profesional.strDescripcion,
  });
  const [horarios, setHorarios] = useState(() => diasAgenda.map((_, indice) =>
    profesional.horarios.find(item => item.dia === indice + 1) ||
    { dia: indice + 1, inicio: "", fin: "" },
  ));
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  async function guardar(evento, recurso, datos) {
    evento.preventDefault();
    setGuardando(true);
    try {
      await ejecutarApi(() => api(`/profesionales/${profesional.strId}/${recurso}`, "PUT", datos));
      setMensaje({ strTipo: "success", strTexto: "Cambios guardados." });
    } catch (error) {
      setMensaje({ strTipo: "danger", strTexto: error.message });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <details className="mt-3">
      <summary>Editar ficha y horarios</summary>
      <form className="mt-3" onSubmit={evento => guardar(evento, "ficha", ficha)}>
        {Object.entries({ especialidad: 100, descripcion: 500 }).map(([campo, limite]) => (
          <label key={campo} className="d-block mb-2">
            {campo === "especialidad" ? "Especialidad" : "Descripción"}
            <input className="form-control" value={ficha[campo]} maxLength={limite}
              onChange={evento => setFicha({ ...ficha, [campo]: evento.target.value })} />
          </label>
        ))}
        <button className="btn btn-primary btn-sm" disabled={guardando}>Guardar ficha</button>
      </form>
      <form className="mt-3" onSubmit={evento => guardar(evento, "horarios", {
        horarios: horarios.filter(item => item.inicio || item.fin),
      })}>
        {horarios.map((horario, indice) => (
          <fieldset key={horario.dia} className="mb-2">
            <legend className="small">{diasAgenda[indice]}</legend>
            <div className="d-flex gap-2">
              {["inicio", "fin"].map(campo => (
                <input key={campo} type="time" step="900" className="form-control"
                  aria-label={`${diasAgenda[indice]}: ${campo}`} value={horario[campo]}
                  required={Boolean(horario.inicio || horario.fin)}
                  onChange={evento => setHorarios(horarios.map(item => item.dia === horario.dia
                    ? { ...item, [campo]: evento.target.value } : item))} />
              ))}
            </div>
          </fieldset>
        ))}
        <button className="btn btn-primary btn-sm" disabled={guardando}>Guardar horarios</button>
      </form>
      {mensaje && <Mensaje {...mensaje} />}
    </details>
  );
}

export default function Clinica({ objDatos, objUsuario, ejecutarApi }) {
  const profesionales = objDatos?.arrProfesionales || arrNutricionistas;
  return (
    <>
      <Titulo strEtiqueta="NUESTRO EQUIPO" strTitulo="Atención cercana, en Temuco"
        strDescripcion="Directorio de nutricionistas y horarios de atención." />
      {!profesionales.length && <p>No hay profesionales disponibles.</p>}
      <div className="row g-4">
        {profesionales.map((profesional, indice) => (
          <div key={profesional.strId} className="col-md-6">
            <article className="panel h-100">
              <div className="d-flex gap-3">
                <span className="avatar" aria-hidden="true">{String(indice + 1).padStart(2, "0")}</span>
                <div>
                  <h2 className="h5">{profesional.strNombre}</h2>
                  <p className="text-secondary">{profesional.strEspecialidad || "Nutricionista"}</p>
                  {profesional.strDescripcion && <p>{profesional.strDescripcion}</p>}
                  {profesional.horarios ? (
                    <ul className="list-unstyled mb-0">
                      {profesional.horarios.map(({ dia, inicio, fin }) =>
                        <li key={dia}>{diasAgenda[dia - 1]} · {inicio}–{fin}</li>)}
                      {!profesional.horarios.length && <li>Sin horarios publicados.</li>}
                    </ul>
                  ) : <p>{profesional.strDias} · {profesional.strHorario}</p>}
                </div>
              </div>
              {profesional.horarios && objUsuario?.strRol === "Administrador" &&
                <EditarProfesional profesional={profesional} ejecutarApi={ejecutarApi} />}
            </article>
          </div>
        ))}
      </div>
      <section className="panel mt-4" aria-labelledby="video-alimentacion">
        <h2 id="video-alimentacion" className="h5">Guías alimentarias para Chile</h2>
        <div className="ratio ratio-16x9">
          <iframe
            src="https://www.youtube-nocookie.com/embed/tJ2z6PP0Ijc"
            title="Guías Alimentarias para Chile - Video 1"
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        </div>
        <p className="small text-secondary mt-3 mb-0">
          Ministerio de Salud de Chile ·{" "}
          <a href="https://www.youtube.com/watch?v=tJ2z6PP0Ijc" target="_blank" rel="noopener noreferrer">
            Ver en YouTube
          </a>
        </p>
      </section>
      <MapaClinica />
    </>
  );
}
