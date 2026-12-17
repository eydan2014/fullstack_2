import { useState } from "react";
import {
  registrarUsuario,
  alternarUsuario,
  guardarServicio,
  eliminarServicio,
} from "../data/operaciones";
import { api, datosUsuario, erroresUsuarioApi } from "../data/apiNutriVida";
import Titulo from "../components/Titulo";
import Campo from "../components/Campo";
import Seleccion from "../components/Seleccion";
import Mensaje from "../components/Mensaje";
import ReportesAtenciones from "./ReportesAtenciones";
import { duracionEnMinutos, precioTexto, validarUsuario } from "../utils/validaciones";
export default function Administracion({ objDatos, ejecutar, ejecutarApi }) {
  const [strPestana, setPestana] = useState("usuarios");
  const intAtendidas = objDatos.arrCitas.filter(
    (objFila) => objFila.strEstado === "Atendida",
  ).length;
  const intAusentes = objDatos.arrCitas.filter(
    (objFila) => objFila.strEstado === "Inasistencia",
  ).length;
  const intCerradas = intAtendidas + intAusentes;
  return (
    <>
      <Titulo
        strEtiqueta="PANEL ADMINISTRATIVO"
        strTitulo="Gestion de NutriVida"
        strDescripcion="Usuarios, catalogo y resumen de atenciones."
      />
      {strPestana !== "reportes" && <div className="row g-3 mb-4">
        {[
          [
            "Usuarios activos",
            objDatos.arrUsuarios.filter((objFila) => objFila.boolActivo).length,
          ],
          ["Atenciones realizadas", intAtendidas],
          [
            "Tasa de inasistencia",
            intCerradas
              ? `${((intAusentes / intCerradas) * 100).toFixed(1)} %`
              : "Sin atenciones cerradas",
          ],
        ].map(([strTitulo, strValor]) => (
          <div className="col-md-4" key={strTitulo}>
            <div className="panel">
              <p className="etiqueta">{strTitulo}</p>
              <strong className="h4">{strValor}</strong>
            </div>
          </div>
        ))}
      </div>}
      <div
        className="nav nav-pills gap-2 mb-4"
        role="tablist"
        aria-label="Administracion"
      >
        {[
          ["usuarios", "Usuarios"],
          ["servicios", "Servicios"],
          ["reportes", "Reportes"],
        ].map(([strId, strTexto]) => (
          <button
            role="tab"
            aria-selected={strPestana === strId}
            className={`nav-link ${strPestana === strId ? "active" : ""}`}
            key={strId}
            onClick={() => setPestana(strId)}
          >
            {strTexto}
          </button>
        ))}
      </div>
      {strPestana === "usuarios" ? (
        <Usuarios objDatos={objDatos} ejecutar={ejecutar} ejecutarApi={ejecutarApi} />
      ) : strPestana === "servicios" ? (
        <ServiciosAdmin objDatos={objDatos} ejecutar={ejecutar} ejecutarApi={ejecutarApi} />
      ) : (
        <ReportesAtenciones objDatos={objDatos} />
      )}
    </>
  );
}
function Usuarios({ objDatos, ejecutar, ejecutarApi }) {
  const objVacio = {
    strNombre: "",
    strCorreo: "",
    strClave: "",
    strRut: "",
    strTelefono: "",
    strRol: "Paciente",
  };
  const [objFormulario, setFormulario] = useState(objVacio);
  const [strId, setId] = useState("");
  const [objErrores, setErrores] = useState({});
  const [strMensaje, setMensaje] = useState("");
  const [boolError, setError] = useState(false);
  const [strBusqueda, setBusqueda] = useState("");
  const editandoProfesional = Boolean(strId) && objFormulario.strRol === "Nutricionista";
  const roles = editandoProfesional ? ["Nutricionista"] : ["Paciente", "Secretaria", "Administrador"];
  if (!strId && objDatos.remoto) roles.push("Nutricionista");
  function cambiar(strCampo, strValor) {
    setFormulario({ ...objFormulario, [strCampo]: strValor });
    setErrores(strCampo === "strRol" ? {} : { ...objErrores, [strCampo]: "" });
    setMensaje("");
  }
  async function enviar(objEvento) {
    objEvento.preventDefault();
    setMensaje("");
    try {
      const objResultado = objDatos.remoto
        ? validarUsuario(objFormulario, objFormulario.strRol, Boolean(strId))
        : ejecutar((objCopia, objActor) =>
            registrarUsuario(objCopia, objFormulario, objActor, strId));
      setErrores(objResultado);
      if (Object.keys(objResultado).length) return;
      if (objDatos.remoto) {
        const recurso = objFormulario.strRol === "Nutricionista" ? "/profesionales" : "/usuarios";
        await ejecutarApi(() => api(strId ? `/usuarios/${strId}` : recurso,
          strId ? "PUT" : "POST", datosUsuario(objFormulario)));
      }
      setFormulario(objVacio);
      setId("");
      setError(false);
      setMensaje("Usuario guardado.");
    } catch (objError) {
      const errores = erroresUsuarioApi(objError);
      if (Object.keys(errores).length) {
        setErrores(errores);
        return;
      }
      setError(true);
      setMensaje(objError.message);
    }
  }
  async function alternar(strUsuarioId) {
    try {
      if (objDatos.remoto) {
        const usuario = objDatos.arrUsuarios.find(item => item.strId === strUsuarioId);
        await ejecutarApi(() => api(`/usuarios/${strUsuarioId}/estado`, "PATCH", { activo: !usuario.boolActivo }));
      } else ejecutar((objCopia, objActor) =>
        alternarUsuario(objCopia, objActor, strUsuarioId),
      );
      setError(false);
      setMensaje("Estado del usuario actualizado.");
    } catch (objError) {
      setError(true);
      setMensaje(objError.message);
    }
  }
  return (
    <>
      <Mensaje
        strTexto={strMensaje}
        strTipo={boolError ? "danger" : "success"}
      />
      <div className="row g-4">
        <section className="col-xl-4">
          <form noValidate className="panel" onSubmit={enviar}>
            <h2 className="h5">{strId ? "Editar usuario" : "Crear usuario"}</h2>
            {[
              ["strNombre", "Nombre"],
              ["strCorreo", "Correo"],
              ["strClave", strId ? "Nueva clave (opcional)" : "Clave"],
              ["strRut", "RUT"],
              ["strTelefono", "Telefono"],
            ].map(([strCampo, strEtiqueta]) => (
              <Campo
                key={strCampo}
                strId={`admin-${strCampo}`}
                strEtiqueta={strEtiqueta}
                strTipo={strCampo === "strClave" ? "password" : "text"}
                value={objFormulario[strCampo]}
                onChange={(objEvento) =>
                  cambiar(strCampo, objEvento.target.value)
                }
                strError={objErrores[strCampo]}
              />
            ))}
            <Seleccion
              strId="rol"
              strEtiqueta="Rol"
              value={objFormulario.strRol}
              disabled={editandoProfesional}
              onChange={(objEvento) =>
                cambiar("strRol", objEvento.target.value)
              }
              strError={objErrores.strRol}
            >
              {roles.map(rol => <option key={rol}>{rol}</option>)}
            </Seleccion>
            {strId && objDatos.remoto && !editandoProfesional && (
              <p className="small text-secondary">
                Para añadir un nutricionista, cancela la edición y elige Nutricionista en Crear usuario.
              </p>
            )}
            <button className="btn btn-primary" type="submit">
              Guardar usuario
            </button>
            {strId && (
              <button
                className="btn btn-link"
                type="button"
                onClick={() => {
                  setId("");
                  setFormulario(objVacio);
                  setErrores({});
                  setMensaje("");
                }}
              >
                Cancelar
              </button>
            )}
          </form>
        </section>
        <section className="col-xl-8">
          <div className="panel">
            <Campo
              strId="buscar-usuario"
              strEtiqueta="Buscar usuario"
              value={strBusqueda}
              onChange={(objEvento) => setBusqueda(objEvento.target.value)}
            />
            <div className="table-responsive">
              <table className="table align-middle">
                <thead>
                  <tr>
                    <th>Usuario</th>
                    <th>Rol</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {objDatos.arrUsuarios
                    .filter((objFila) =>
                      `${objFila.strNombre} ${objFila.strCorreo}`
                        .toLowerCase()
                        .includes(strBusqueda.toLowerCase()),
                    )
                    .map((objFila) => (
                      <tr key={objFila.strId}>
                        <td>
                          {objFila.strNombre}
                          <small className="d-block text-secondary">
                            {objFila.strCorreo}
                          </small>
                        </td>
                        <td>{objFila.strRol}</td>
                        <td>{objFila.boolActivo ? "Activo" : "Inactivo"}</td>
                        <td>
                          <div className="d-flex gap-1 flex-wrap">
                            <button
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => {
                                setId(objFila.strId);
                                setFormulario({
                                  ...objFila,
                                  strClave: "",
                                  strRut: objFila.strRut || "",
                                  strTelefono: objFila.strTelefono || "",
                                });
                                setErrores({});
                                setMensaje("");
                              }}
                            >
                              Editar
                            </button>
                            <button
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => alternar(objFila.strId)}
                            >
                              {objFila.boolActivo ? "Desactivar" : "Activar"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
function validarServicio(datos, servicios, id) {
  const errores = {};
  if (!/^[A-Z]{2}\d{3}$/.test(datos.strId)) {
    errores.strId = "Usa dos letras y tres números, por ejemplo AA001.";
  } else if (!id) {
    const anterior = servicios.find(servicio => servicio.strId === datos.strId);
    if (anterior) errores.strId = anterior.boolActivo === false
      ? "El código pertenece a un servicio inactivo. Puedes reactivarlo en la tabla."
      : "El código ya existe.";
  }
  if (datos.strNombre.length < 4 || datos.strNombre.length > 255) {
    errores.strNombre = "El nombre debe tener entre 4 y 255 caracteres.";
  }
  if (duracionEnMinutos(datos.strDuracion) === null) {
    errores.strDuracion = "Ingresa una duración de 1 a 1440 minutos enteros.";
  }
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(datos.numPrecio) || Number(datos.numPrecio) <= 0) {
    errores.numPrecio = "Ingresa un precio positivo con hasta 10 enteros y 2 decimales.";
  }
  if (!datos.strDescripcion || datos.strDescripcion.length > 255) {
    errores.strDescripcion = "Ingresa una descripción de hasta 255 caracteres.";
  }
  if (!datos.strModalidad || datos.strModalidad.length > 255) {
    errores.strModalidad = "Ingresa una modalidad de hasta 255 caracteres.";
  }
  if (!datos.strTipo || datos.strTipo.length > 255) errores.strTipo = "Selecciona un tipo de servicio.";
  return errores;
}
function ServiciosAdmin({ objDatos, ejecutar, ejecutarApi }) {
  const objVacio = {
    strId: "",
    strNombre: "",
    strTipo: "Consulta",
    strDuracion: "30",
    strModalidad: "Presencial",
    numPrecio: "",
    strDescripcion: "",
  };
  const [objFormulario, setFormulario] = useState(objVacio);
  const [strId, setId] = useState("");
  const [objErrores, setErrores] = useState({});
  const [strMensaje, setMensaje] = useState("");
  const [boolError, setError] = useState(false);
  const servicios = objDatos.arrServiciosAdmin ?? objDatos.arrServicios;
  function cambiar(campo, valor) {
    setFormulario({ ...objFormulario, [campo]: valor });
    setErrores({ ...objErrores, [campo]: "" });
    setMensaje("");
  }
  function limpiar() {
    setId("");
    setFormulario(objVacio);
    setErrores({});
    setMensaje("");
  }
  async function enviar(objEvento) {
    objEvento.preventDefault();
    setMensaje("");
    const datos = {
      ...objFormulario,
      strId: objFormulario.strId.trim().toUpperCase(),
      strNombre: objFormulario.strNombre.trim(),
      strModalidad: objFormulario.strModalidad.trim(),
      strDescripcion: objFormulario.strDescripcion.trim(),
    };
    const errores = validarServicio(datos, servicios, strId);
    setErrores(errores);
    if (Object.keys(errores).length) return;
    const duracionMinutos = duracionEnMinutos(datos.strDuracion);
    try {
      if (objDatos.remoto) {
        await ejecutarApi(() => api(strId ? `/servicios/${strId}` : "/servicios", strId ? "PUT" : "POST", {
          id: datos.strId, nombre: datos.strNombre,
          descripcion: datos.strDescripcion, tipo: datos.strTipo,
          modalidad: datos.strModalidad, precio: Number(datos.numPrecio), duracionMinutos,
        }));
      } else ejecutar((objCopia, objActor) =>
        guardarServicio(objCopia, objActor, { ...datos, strDuracion: `${duracionMinutos} min` }, strId),
      );
      limpiar();
      setError(false);
      setMensaje("Servicio guardado.");
    } catch (objError) {
      if (!strId && objError.estado === 409) {
        setErrores({ strId: objError.message });
        return;
      }
      setError(true);
      setMensaje(objError.message);
    }
  }
  async function alternar(servicio) {
    const reactivar = servicio.boolActivo === false;
    const accion = objDatos.remoto ? "Desactivar" : "Eliminar";
    if (!reactivar && !window.confirm(`¿${accion} este servicio del catálogo?`)) return;
    try {
      if (objDatos.remoto) {
        await ejecutarApi(() => reactivar
          ? api(`/servicios/${servicio.strId}/estado`, "PATCH", { activo: true })
          : api(`/servicios/${servicio.strId}`, "DELETE"));
      } else ejecutar((objCopia, objActor) =>
        eliminarServicio(objCopia, objActor, servicio.strId),
      );
      if (strId === servicio.strId) limpiar();
      setError(false);
      setMensaje(reactivar ? "Servicio reactivado." : objDatos.remoto ? "Servicio desactivado." : "Servicio eliminado del catalogo.");
    } catch (objError) {
      setError(true);
      setMensaje(objError.message);
    }
  }
  return (
    <>
      <Mensaje
        strTexto={strMensaje}
        strTipo={boolError ? "danger" : "success"}
      />
      <div className="row g-4">
        <section className="col-xl-4">
          <form className="panel" noValidate onSubmit={enviar}>
            <h2 className="h5">
              {strId ? "Editar servicio" : "Crear servicio"}
            </h2>
            {[
              ["strId", "Codigo (AA000)"],
              ["strNombre", "Nombre del servicio"],
              ["strDuracion", "Duración (minutos)", { strTipo: "number", min: 1, max: 1440, step: 1 }],
              ["strModalidad", "Modalidad"],
              ["numPrecio", "Precio CLP", { strTipo: "number", min: 0.01, step: 0.01 }],
              ["strDescripcion", "Descripcion"],
            ].map(([strCampo, strEtiqueta, atributos]) => (
              <Campo
                key={strCampo}
                strId={`servicio-${strCampo}`}
                strEtiqueta={strEtiqueta}
                {...atributos}
                disabled={strCampo === "strId" && !!strId}
                value={objFormulario[strCampo]}
                strError={objErrores[strCampo]}
                onChange={evento => cambiar(strCampo, evento.target.value)}
              />
            ))}
            <Seleccion
              strId="servicio-tipo"
              strEtiqueta="Tipo de servicio"
              value={objFormulario.strTipo}
              strError={objErrores.strTipo}
              onChange={evento => cambiar("strTipo", evento.target.value)}
            >
              {[
                "Consulta",
                "Plan especializado",
                "Evaluacion",
                "Taller grupal",
              ].map((strFila) => (
                <option key={strFila}>{strFila}</option>
              ))}
            </Seleccion>
            <button className="btn btn-primary" type="submit">
              Guardar servicio
            </button>
            {strId && (
              <button
                className="btn btn-link"
                type="button"
                onClick={limpiar}
              >
                Cancelar
              </button>
            )}
          </form>
        </section>
        <section className="col-xl-8">
          <div className="panel table-responsive">
            <table className="table align-middle">
              <thead>
                <tr>
                  <th>Codigo</th>
                  <th>Servicio</th>
                  <th>Precio</th>
                  {objDatos.remoto && <th>Estado</th>}
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {servicios.map((objFila) => (
                  <tr key={objFila.strId}>
                    <td>{objFila.strId}</td>
                    <td>{objFila.strNombre}</td>
                    <td className="text-nowrap">
                      {precioTexto(objFila.numPrecio)}
                    </td>
                    {objDatos.remoto && <td>{objFila.boolActivo === false ? "Inactivo" : "Activo"}</td>}
                    <td>
                      <div className="d-flex gap-1">
                        <button
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => {
                            setId(objFila.strId);
                            setFormulario({
                              ...objFila,
                              strDuracion: duracionEnMinutos(objFila.strDuracion) ?? "",
                            });
                            setErrores({});
                            setMensaje("");
                          }}
                        >
                          Editar
                        </button>
                        <button
                          className={`btn btn-sm ${objFila.boolActivo === false ? "btn-outline-primary" : "btn-outline-danger"}`}
                          onClick={() => alternar(objFila)}
                        >
                          {objFila.boolActivo === false ? "Reactivar" : objDatos.remoto ? "Desactivar" : "Eliminar"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
