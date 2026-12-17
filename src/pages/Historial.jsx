import { api, guardarMedicionApi } from "../data/apiNutriVida";
import { useState } from "react";
import {
  pacientesVisibles,
  guardarMedicion,
  guardarPlan,
  validarMedicion,
  validarPlan,
} from "../data/operaciones";
import Titulo from "../components/Titulo";
import Campo from "../components/Campo";
import Seleccion from "../components/Seleccion";
import Mensaje from "../components/Mensaje";
import Vacio from "../components/Vacio";
import { fechaHoy, fechaTexto } from "../utils/validaciones";
export default function Historial({ objDatos, objUsuario, ejecutar, ejecutarApi }) {
  const boolProfesional = objUsuario.strRol !== "Paciente";
  const arrPacientes = boolProfesional
    ? pacientesVisibles(objDatos, objUsuario)
    : [objUsuario];
  const [strPacienteId, setPaciente] = useState(arrPacientes[0]?.strId || "");
  const paciente = arrPacientes.find(item => item.strId === strPacienteId);
  const puedeEditar = boolProfesional && paciente && paciente.boolActivo !== false;
  const [objFormulario, setFormulario] = useState({
    strFecha: fechaHoy(),
    numPeso: "",
    numAltura: "",
    numCintura: "",
  });
  const [strMedicionId, setMedicionId] = useState("");
  const [objErrores, setErrores] = useState({});
  const [strPlan, setPlan] = useState("");
  const [errorPlan, setErrorPlan] = useState("");
  const [strMensaje, setMensaje] = useState("");
  const [boolError, setError] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const arrMediciones = objDatos.arrMediciones
    .filter(
      (objFila) =>
        objFila.strPacienteId === strPacienteId &&
        (objUsuario.strRol !== "Nutricionista" ||
          objFila.strNutricionistaId === objUsuario.strId),
    )
    .sort((objA, objB) => objA.strFecha.localeCompare(objB.strFecha));
  const arrPlanes = objDatos.arrPlanes
    .filter(
      (objFila) =>
        objFila.strPacienteId === strPacienteId &&
        (objUsuario.strRol !== "Nutricionista" ||
          objFila.strNutricionistaId === objUsuario.strId),
    )
    .slice()
    .reverse();
  const objUltima = arrMediciones.at(-1);
  function cambiar(strCampo, strValor) {
    setFormulario({ ...objFormulario, [strCampo]: strValor });
    setErrores({ ...objErrores, [strCampo]: "" });
  }
  function limpiar() {
    setFormulario({
      strFecha: fechaHoy(),
      numPeso: "",
      numAltura: "",
      numCintura: "",
    });
    setMedicionId("");
    setErrores({});
  }
  async function guardar(objEvento) {
    objEvento.preventDefault();
    if (guardando || !puedeEditar) return;
    setMensaje("");
    const errores = validarMedicion(objFormulario);
    setErrores(errores);
    if (Object.keys(errores).length) return;
    setGuardando(true);
    try {
      if (objDatos.remoto) {
        await ejecutarApi(() => guardarMedicionApi(objFormulario, strPacienteId, strMedicionId));
      } else {
        const objResultado = ejecutar((objCopia, objActor) =>
          guardarMedicion(objCopia, objActor, { ...objFormulario, strPacienteId }, strMedicionId),
        );
        setErrores(objResultado);
        if (Object.keys(objResultado).length) return;
      }
      limpiar();
      setError(false);
      setMensaje("Medicion guardada correctamente.");
    } catch (objError) {
      const campos = { fecha: "strFecha", peso: "numPeso", altura: "numAltura", cintura: "numCintura" };
      const erroresApi = Object.entries(objError.errores || {})
        .filter(([campo]) => campos[campo])
        .map(([campo, detalle]) => [campos[campo], detalle]);
      if (erroresApi.length) {
        setErrores(Object.fromEntries(erroresApi));
        return;
      }
      setError(true);
      setMensaje(objError.message);
    } finally {
      setGuardando(false);
    }
  }
  async function publicar(objEvento) {
    objEvento.preventDefault();
    if (guardando || !puedeEditar) return;
    setMensaje("");
    const error = validarPlan(strPlan);
    setErrorPlan(error);
    if (error) return;
    setGuardando(true);
    try {
      if (objDatos.remoto) {
        await ejecutarApi(() => api("/historial/planes", "POST", {
          pacienteId: strPacienteId, contenido: strPlan.trim(),
        }));
      } else ejecutar((objCopia, objActor) =>
        guardarPlan(objCopia, objActor, strPacienteId, strPlan),
      );
      setPlan("");
      setError(false);
      setMensaje("Plan alimenticio guardado.");
    } catch (objError) {
      if (objError.errores?.contenido) {
        setErrorPlan(objError.errores.contenido);
        return;
      }
      setError(true);
      setMensaje(objError.message);
    } finally {
      setGuardando(false);
    }
  }
  return (
    <>
      <Titulo
        strEtiqueta="SEGUIMIENTO NUTRICIONAL"
        strTitulo={boolProfesional ? "Fichas de pacientes" : "Mi progreso"}
        strDescripcion="Mediciones y planes registrados durante las atenciones."
      />
      <Mensaje
        strTexto={strMensaje}
        strTipo={boolError ? "danger" : "success"}
      />
      {boolProfesional && (
        <section className="panel mb-4">
          <Seleccion
            strId="paciente-ficha"
            strEtiqueta="Paciente asignado"
            value={strPacienteId}
            disabled={guardando}
            onChange={(objEvento) => {
              setPaciente(objEvento.target.value);
              limpiar();
              setPlan("");
              setErrorPlan("");
              setMensaje("");
            }}
          >
            <option value="">Selecciona un paciente</option>
            {arrPacientes.map((objFila) => (
              <option key={objFila.strId} value={objFila.strId}>
                {objFila.strNombre}{objFila.boolActivo === false ? " (inactivo)" : ""}
              </option>
            ))}
          </Seleccion>
        </section>
      )}
      {!paciente ? (
        <Vacio strTexto="No hay pacientes asignados con una cita activa." />
      ) : (
        <>
          {boolProfesional && !puedeEditar && (
            <p className="alert alert-info">Paciente inactivo. La ficha es de solo lectura.</p>
          )}
          <div className="row g-3 mb-4">
            {[
              ["Peso", objUltima ? `${objUltima.numPeso} kg` : "Sin registro"],
              [
                "Estatura",
                objUltima ? `${objUltima.numAltura} cm` : "Sin registro",
              ],
              ["IMC", objUltima ? objUltima.numImc : "Sin registro"],
            ].map(([strEtiqueta, strValor]) => (
              <div className="col-sm-4" key={strEtiqueta}>
                <div className="panel">
                  <p className="etiqueta">{strEtiqueta}</p>
                  <strong className="h3">{strValor}</strong>
                </div>
              </div>
            ))}
          </div>
          <div className="row g-4">
            {puedeEditar && (
              <div className="col-lg-4">
                <form className="panel" onSubmit={guardar} noValidate>
                  <h2 className="h5">
                    {strMedicionId ? "Editar medicion" : "Registrar medicion"}
                  </h2>
                  <Campo
                    strId="fecha-medicion"
                    strEtiqueta="Fecha de medicion"
                    strTipo="date"
                    disabled={guardando}
                    max={fechaHoy()}
                    value={objFormulario.strFecha}
                    onChange={(objEvento) =>
                      cambiar("strFecha", objEvento.target.value)
                    }
                    strError={objErrores.strFecha}
                  />
                  {[
                    ["numPeso", "Peso (kg)"],
                    ["numAltura", "Estatura (cm)"],
                    ["numCintura", "Cintura (cm)"],
                  ].map(([strCampo, strEtiqueta]) => (
                    <Campo
                      key={strCampo}
                      strId={strCampo}
                      strEtiqueta={strEtiqueta}
                      strTipo="number"
                      step="0.01"
                      disabled={guardando}
                      value={objFormulario[strCampo]}
                      onChange={(objEvento) =>
                        cambiar(strCampo, objEvento.target.value)
                      }
                      strError={objErrores[strCampo]}
                    />
                  ))}
                  <button className="btn btn-primary" type="submit" disabled={guardando}>
                    Guardar medicion
                  </button>
                  {strMedicionId && (
                    <button
                      className="btn btn-link"
                      type="button"
                      disabled={guardando}
                      onClick={limpiar}
                    >
                      Cancelar edicion
                    </button>
                  )}
                </form>
              </div>
            )}
            <section className={puedeEditar ? "col-lg-8" : "col-12"}>
              <div className="panel h-100">
                <h2 className="h5">Historial de mediciones</h2>
                {!arrMediciones.length ? (
                  <Vacio strTexto="Todavia no hay mediciones registradas." />
                ) : (
                  <div className="table-responsive">
                    <table className="table align-middle">
                      <caption className="small">
                        IMC = peso / estatura en metros al cuadrado. Valor de
                        seguimiento, sin diagnostico automatico.
                      </caption>
                      <thead>
                        <tr>
                          <th>Fecha</th>
                          <th>Peso kg</th>
                          <th>Estatura cm</th>
                          <th>Cintura cm</th>
                          <th>IMC</th>
                          {puedeEditar && <th>Acciones</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {arrMediciones.map((objFila) => (
                          <tr key={objFila.strId}>
                            <td>{fechaTexto(objFila.strFecha)}</td>
                            <td>{objFila.numPeso}</td>
                            <td>{objFila.numAltura}</td>
                            <td>{objFila.numCintura}</td>
                            <td>{objFila.numImc}</td>
                            {puedeEditar && (
                              <td>
                                <button
                                  className="btn btn-sm btn-outline-secondary"
                                  disabled={guardando}
                                  onClick={() => {
                                    setFormulario(objFila);
                                    setMedicionId(objFila.strId);
                                    setErrores({});
                                  }}
                                >
                                  Editar
                                </button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          </div>
          <div className="row g-4 mt-1">
            {puedeEditar && (
              <section className="col-lg-4">
                <form className="panel" onSubmit={publicar}>
                  <h2 className="h5">Registrar plan alimenticio</h2>
                  <label className="form-label" htmlFor="plan">
                    Contenido del plan
                  </label>
                  <textarea
                    className={`form-control ${errorPlan ? "is-invalid" : "mb-3"}`}
                    id="plan"
                    disabled={guardando}
                    aria-invalid={!!errorPlan}
                    aria-describedby={errorPlan ? "plan-error" : undefined}
                    rows="7"
                    maxLength="3000"
                    value={strPlan}
                    onChange={(objEvento) => {
                      setPlan(objEvento.target.value);
                      setErrorPlan("");
                    }}
                  />
                  {errorPlan && <div id="plan-error" className="invalid-feedback mb-3">{errorPlan}</div>}
                  <button className="btn btn-primary" type="submit" disabled={guardando}>
                    Guardar plan
                  </button>
                </form>
              </section>
            )}
            <section className={puedeEditar ? "col-lg-8" : "col-12"}>
              <div className="panel">
                <h2 className="h5">Planes alimenticios</h2>
                {!arrPlanes.length ? (
                  <Vacio strTexto="Tu profesional aun no ha registrado un plan." />
                ) : (
                  arrPlanes.map((objFila) => (
                    <article key={objFila.strId} className="plan">
                      <small className="text-secondary">
                        {fechaTexto(objFila.strFecha)} ·{" "}
                        {objFila.strNutricionistaNombre ||
                          objDatos.arrUsuarios.find(item => item.strId === objFila.strNutricionistaId)?.strNombre ||
                          "Autor no disponible"}
                      </small>
                      <p className="mb-0 texto-plan">{objFila.strContenido}</p>
                    </article>
                  ))
                )}
              </div>
            </section>
          </div>
        </>
      )}
    </>
  );
}
