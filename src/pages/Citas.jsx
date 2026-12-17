import { api } from "../data/apiNutriVida";
import { useState } from "react";
import { Link } from "react-router-dom";
import { citasVisibles, cambiarEstado } from "../data/operaciones";
import { citaFutura, fechaTexto } from "../utils/validaciones";
import useAhora from "../utils/useAhora";
import Titulo from "../components/Titulo";
import Estado from "../components/Estado";
import Vacio from "../components/Vacio";
import Mensaje from "../components/Mensaje";
import Campo from "../components/Campo";
import Seleccion from "../components/Seleccion";
export default function Citas({ objDatos, objUsuario, ejecutar, ejecutarApi }) {
  const [strBusqueda, setBusqueda] = useState("");
  const [strEstado, setEstado] = useState("");
  const [strMensaje, setMensaje] = useState("");
  const [boolError, setError] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const ahora = useAhora();
  const boolGestion = objUsuario.strRol !== "Paciente";
  const nombres = new Map(objDatos.arrUsuarios.map(usuario => [usuario.strId, usuario.strNombre]));
  const paciente = cita => cita.strPacienteNombre || nombres.get(cita.strPacienteId) || "Paciente no disponible";
  const arrResultados = citasVisibles(objDatos, objUsuario)
    .filter(
      (objCita) =>
        (!strEstado || objCita.strEstado === strEstado) &&
        `${objCita.strServicioNombre} ${paciente(objCita)}`
          .toLowerCase()
          .includes(strBusqueda.toLowerCase()),
    )
    .sort((objA, objB) =>
      (objA.strFecha + objA.strHora).localeCompare(
        objB.strFecha + objB.strHora,
      ),
    );
  async function actualizar(objCita, strNuevo) {
    if (guardando) return;
    if (
      strNuevo === "Cancelada" &&
      !window.confirm("Quieres cancelar esta cita?")
    )
      return;
    setGuardando(true);
    try {
      if (objDatos.remoto) {
        await ejecutarApi(() => api(`/citas/${objCita.strId}/estado`, "PATCH", {
          estado: strNuevo.toUpperCase(),
          version: objCita.version,
        }));
      } else ejecutar((objCopia, objActor) =>
        cambiarEstado(objCopia, objActor, objCita.strId, strNuevo),
      );
      setError(false);
      setMensaje("Estado de la cita actualizado.");
    } catch (objError) {
      setError(true);
      setMensaje(objError.message);
    } finally {
      setGuardando(false);
    }
  }
  return (
    <>
      <Titulo
        strEtiqueta={boolGestion ? "GESTION DE ATENCIONES" : "TU AGENDA"}
        strTitulo={boolGestion ? "Agenda de citas" : "Mis citas"}
        strDescripcion="Consulta el estado de tus atenciones y organiza tus proximas visitas."
      >
        {objUsuario.strRol !== "Nutricionista" && (
          <Link className="btn btn-primary" to="/agendar">
            Nueva cita +
          </Link>
        )}
      </Titulo>
      <Mensaje
        strTexto={strMensaje}
        strTipo={boolError ? "danger" : "success"}
      />
      <section className="panel">
        <div className="row">
          <div className="col-md-8">
            <Campo
              strId="buscar-citas"
              strEtiqueta="Buscar cita"
              value={strBusqueda}
              onChange={(objEvento) => setBusqueda(objEvento.target.value)}
              placeholder="Servicio o paciente"
            />
          </div>
          <div className="col-md-4">
            <Seleccion
              strId="estado"
              strEtiqueta="Estado"
              value={strEstado}
              onChange={(objEvento) => setEstado(objEvento.target.value)}
            >
              <option value="">Todos los estados</option>
              {[
                "Pendiente",
                "Confirmada",
                "Reprogramacion",
                "Atendida",
                "Cancelada",
                "Inasistencia",
              ].map((strFila) => (
                <option key={strFila}>{strFila}</option>
              ))}
            </Seleccion>
          </div>
        </div>
        {!arrResultados.length ? (
          <Vacio strTexto="No hay citas para mostrar con estos filtros." />
        ) : (
          <div className="table-responsive">
            <table className="table align-middle">
              <caption className="visually-hidden">
                Listado de citas y acciones disponibles
              </caption>
              <thead>
                <tr>
                  <th>Atencion</th>
                  <th>Fecha y hora</th>
                  <th>Profesional</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {arrResultados.map((objCita) => {
                  const boolCerrada = [
                    "Cancelada",
                    "Atendida",
                    "Inasistencia",
                  ].includes(objCita.strEstado);
                  return (
                    <tr key={objCita.strId}>
                      <td>
                        <strong>{objCita.strServicioNombre}</strong>
                        {boolGestion && (
                          <small className="d-block text-secondary">
                            {paciente(objCita)}
                          </small>
                        )}
                      </td>
                      <td className="text-nowrap">
                        {fechaTexto(objCita.strFecha)}
                        <small className="d-block text-secondary">
                          {objCita.strHora} hrs
                        </small>
                      </td>
                      <td>
                        {objCita.strNutricionistaNombre || nombres.get(objCita.strNutricionistaId) || "Profesional no disponible"}
                      </td>
                      <td>
                        <Estado strEstado={objCita.strEstado} />
                      </td>
                      <td>
                        {!boolCerrada ? (
                          <div className="d-flex flex-wrap gap-1">
                            {objUsuario.strRol !== "Nutricionista" && (
                              <Link
                                className="btn btn-sm btn-outline-secondary"
                                to={`/agendar/${objCita.strId}`}
                              >
                                Reprogramar
                              </Link>
                            )}
                            {boolGestion && (
                              <select
                                className="form-select form-select-sm selector-estado"
                                aria-label={`Cambiar estado ${objCita.strId}`}
                                value=""
                                disabled={guardando}
                                onChange={(objEvento) =>
                                  actualizar(
                                    objCita,
                                    objEvento.target.value,
                                  )
                                }
                              >
                                <option value="" disabled>
                                  Gestionar
                                </option>
                                {[
                                  "Confirmada",
                                  "Cancelada",
                                  ...(!citaFutura(objCita, ahora) ? ["Atendida", "Inasistencia"] : []),
                                ].map((strFila) => (
                                  <option key={strFila}>{strFila}</option>
                                ))}
                              </select>
                            )}
                            {!boolGestion && (
                              <button
                                className="btn btn-sm btn-outline-danger"
                                disabled={guardando}
                                onClick={() =>
                                  actualizar(objCita, "Cancelada")
                                }
                              >
                                Cancelar
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="small text-secondary">
                            Cita cerrada
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
