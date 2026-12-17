import { Routes, Route, Link, Navigate } from "react-router-dom";
import { useCallback, useEffect, useRef, useState } from "react";
import { leerDatos, guardarDatos, restablecerDatos } from "./data/persistencia";
import { autenticar, registrarUsuario } from "./data/operaciones";
import { apiActiva, cargarDatosApi, cerrarSesionApi, iniciarSesionApi, leerSesionApi, registrarPacienteApi } from "./data/apiNutriVida";
import Protegida from "./components/Protegida";
import Mensaje from "./components/Mensaje";
import Layout from "./components/Layout";
import Sesion from "./pages/Sesion";
import Inicio from "./pages/Inicio";
import Servicios, { DetalleServicio } from "./pages/Servicios";
import Agendar, { Resultado } from "./pages/Agendar";
import Citas from "./pages/Citas";
import Historial from "./pages/Historial";
import Administracion from "./pages/Administracion";
import Clinica from "./pages/Clinica";
import Perfil from "./pages/Perfil";
export default function App() {
  // Guia 10: App es el padre que mantiene el estado compartido.
  const [objCarga] = useState(() => {
    if (apiActiva) return { objDatos: null, strError: "" };
    try {
      return { objDatos: leerDatos(), strError: "" };
    } catch (objError) {
      return { objDatos: null, strError: objError.message };
    }
  });
  const [objDatos, setDatos] = useState(objCarga.objDatos);
  const [strError, setError] = useState(objCarga.strError);
  const [strUsuarioId, setUsuarioId] = useState(
    () => apiActiva ? leerSesionApi()?.usuario.id || "" : sessionStorage.getItem("nutrivida_sesion") || "",
  );
  const [cargandoApi, setCargandoApi] = useState(apiActiva && Boolean(strUsuarioId));
  const [recargaPendiente, setRecargaPendiente] = useState(false);
  const versionRecarga = useRef(0);
  const objUsuario = objDatos
    ? objDatos.arrUsuarios.find(
        (objFila) => objFila.strId === strUsuarioId && objFila.boolActivo,
      ) || null
    : null;

  // El efecto sincroniza la sesion cuando cambia el identificador.
  // useState actualiza la interfaz; useEffect sincroniza con algo externo.
  useEffect(() => {
    if (apiActiva) return;
    if (strUsuarioId) {
      sessionStorage.setItem("nutrivida_sesion", strUsuarioId);
    } else {
      sessionStorage.removeItem("nutrivida_sesion");
    }
  }, [strUsuarioId]);

  useEffect(() => {
    if (!apiActiva) return;
    function finalizar() {
      versionRecarga.current++;
      setRecargaPendiente(false);
      setDatos(null);
      setUsuarioId("");
      setError("");
    }
    window.addEventListener("nutrivida:sesion-finalizada", finalizar);
    return () => window.removeEventListener("nutrivida:sesion-finalizada", finalizar);
  }, []);

  useEffect(() => {
    if (!apiActiva || !leerSesionApi()) return;
    let vigente = true;
    cargarDatosApi()
      .then(datos => { if (vigente) setDatos(datos); })
      .catch(async error => {
        if (!vigente) return;
        if (!leerSesionApi() || error.estado === 401) {
          await cerrarSesionApi()?.catch(() => {});
          if (vigente) setUsuarioId("");
        } else {
          setError(error.message);
        }
      })
      .finally(() => { if (vigente) setCargandoApi(false); });
    return () => { vigente = false; };
  }, []);

  const actualizarCitas = useCallback(arrCitas => {
    setDatos(datos => datos?.remoto ? { ...datos, arrCitas } : datos);
  }, []);

  async function actualizarDatosApi(guardado = true) {
    const version = ++versionRecarga.current;
    try {
      const datos = await cargarDatosApi();
      if (version === versionRecarga.current && leerSesionApi()) {
        setDatos(datos);
        setRecargaPendiente(false);
      }
    } catch {
      if (version === versionRecarga.current && leerSesionApi())
        setRecargaPendiente(guardado ? "guardado" : "conflicto");
    }
  }

  async function ejecutarApi(operacion, aplicarResultado) {
    const sesion = leerSesionApi()?.usuario.id;
    let resultado;
    try {
      resultado = await operacion();
    } catch (error) {
      if (error.estado === 409 && error.ruta?.startsWith("/citas") && sesion === leerSesionApi()?.usuario.id)
        await actualizarDatosApi(false);
      throw error;
    }
    if (!sesion || leerSesionApi()?.usuario.id !== sesion) return resultado;
    if (aplicarResultado) {
      setDatos(datos => datos ? aplicarResultado(datos, resultado) : datos);
    }
    await actualizarDatosApi();
    return resultado;
  }

  function ejecutar(fnOperacion) {
    if (objDatos.remoto) throw new Error("Esta operación todavía requiere la integración con el servidor.");
    // Copia de datos JSON para no modificar directamente el estado actual.
    const objCopia = JSON.parse(JSON.stringify(objDatos));
    const objResultado = fnOperacion(objCopia, objUsuario);
    if (objResultado && Object.keys(objResultado).length) return objResultado;
    // Se guarda antes de actualizar React para poder informar un fallo al formulario.
    guardarDatos(objCopia);
    setDatos(objCopia);
    return {};
  }

  async function iniciarSesion(strCorreo, strClave) {
    if (apiActiva) {
      await iniciarSesionApi(strCorreo, strClave);
      try {
        setDatos(await cargarDatosApi());
        setUsuarioId(leerSesionApi().usuario.id);
      } catch (error) {
        await cerrarSesionApi()?.catch(() => {});
        throw error;
      }
      return;
    }
    const strId = autenticar(objDatos, strCorreo, strClave);
    setUsuarioId(strId);
  }

  function cerrarSesion() {
    if (apiActiva) {
      versionRecarga.current++;
      cerrarSesionApi()?.catch(() => {});
      setRecargaPendiente(false);
      setDatos(null);
    }
    setUsuarioId("");
  }

  async function registrar(objFormulario) {
    if (apiActiva) return registrarPacienteApi(objFormulario);
    let id;
    const errores = ejecutar(copia => {
      const resultado = registrarUsuario(copia, objFormulario);
      if (!Object.keys(resultado).length) id = copia.arrUsuarios.at(-1).strId;
      return resultado;
    });
    if (id) setUsuarioId(id);
    return errores;
  }

  function restablecer() {
    setDatos(restablecerDatos());
    setUsuarioId("");
    setError("");
  }

  if (cargandoApi) return <p className="container py-5" role="status">Cargando NutriVida…</p>;
  if (apiActiva && strError)
    return (
      <section className="container py-5">
        <Mensaje strTexto={strError} strTipo="danger" />
        <button className="btn btn-primary" onClick={() => window.location.reload()}>Reintentar</button>
      </section>
    );
  if (strError)
    return (
      <section className="container py-5">
        <h1>Recuperacion de datos locales</h1>
        <Mensaje strTexto={strError} strTipo="danger" />
        <p>
          Puedes restablecer los datos de prueba. Esto reemplaza los registros
          locales de esta version.
        </p>
        <button
          className="btn btn-primary"
          onClick={() => {
            if (
              window.confirm(
                "Reemplazar los datos locales por los datos de prueba iniciales?",
              )
            )
              restablecer();
          }}
        >
          Restablecer datos de prueba
        </button>
      </section>
    );
  return (
    <Routes>
      <Route
        path="/sesion"
        element={
          <Sesion
            objUsuario={objUsuario}
            iniciarSesion={iniciarSesion}
            registrar={registrar}
            boolRemoto={apiActiva}
            key="sesion"
          />
        }
      />
      <Route
        path="/registro"
        element={
          <Sesion
            objUsuario={objUsuario}
            iniciarSesion={iniciarSesion}
            registrar={registrar}
            boolRegistro
            boolRemoto={apiActiva}
            key="registro"
          />
        }
      />
      <Route element={<Protegida objUsuario={objUsuario} />}>
        <Route
          element={
            <Layout objUsuario={objUsuario} objDatos={objDatos} cerrarSesion={cerrarSesion}
              onActualizarCitas={actualizarCitas} recargaPendiente={recargaPendiente}
              actualizarDatosApi={() => actualizarDatosApi(recargaPendiente === "guardado")} />
          }
        >
          <Route
            index
            element={<Inicio objDatos={objDatos} objUsuario={objUsuario} />}
          />
          <Route
            path="servicios"
            element={<Servicios objDatos={objDatos} key="todos" />}
          />
          <Route
            path="servicios/:strId"
            element={
              <DetalleServicio objDatos={objDatos} objUsuario={objUsuario} />
            }
          />
          <Route
            path="talleres"
            element={
              <Servicios
                objDatos={objDatos}
                strTipoInicial="Taller grupal"
                key="talleres"
              />
            }
          />
          <Route
            path="planes"
            element={
              <Servicios
                objDatos={objDatos}
                strTipoInicial="Plan especializado"
                key="planes"
              />
            }
          />
          <Route
            path="las-citas"
            element={
              <Citas
                objDatos={objDatos}
                objUsuario={objUsuario}
                ejecutar={ejecutar}
                ejecutarApi={ejecutarApi}
              />
            }
          />
          <Route
            path="usuario"
            element={<Perfil objDatos={objDatos} objUsuario={objUsuario} />}
          />
          <Route
            path="clinica"
            element={<Clinica objDatos={objDatos} objUsuario={objUsuario} ejecutarApi={ejecutarApi} />}
          />
          <Route
            path="solicitud/:strId"
            element={<Resultado objDatos={objDatos} objUsuario={objUsuario} />}
          />
          <Route
            element={
              <Protegida
                objUsuario={objUsuario}
                arrRoles={["Paciente", "Administrador", "Secretaria"]}
              />
            }
          >
            <Route
              path="agendar"
              element={
                <Agendar
                  objDatos={objDatos}
                  objUsuario={objUsuario}
                  ejecutar={ejecutar}
                  ejecutarApi={ejecutarApi}
                />
              }
            />
            <Route
              path="agendar/:strId"
              element={
                <Agendar
                  objDatos={objDatos}
                  objUsuario={objUsuario}
                  ejecutar={ejecutar}
                  ejecutarApi={ejecutarApi}
                />
              }
            />
          </Route>
          <Route
            element={
              <Protegida
                objUsuario={objUsuario}
                arrRoles={["Paciente", "Administrador", "Nutricionista"]}
              />
            }
          >
            <Route
              path="historial"
              element={
                <Historial
                  objDatos={objDatos}
                  objUsuario={objUsuario}
                  ejecutar={ejecutar}
                  ejecutarApi={ejecutarApi}
                />
              }
            />
          </Route>
          <Route
            element={
              <Protegida
                objUsuario={objUsuario}
                arrRoles={["Administrador", "Nutricionista"]}
              />
            }
          >
            <Route
              path="fichas"
              element={
                <Historial
                  objDatos={objDatos}
                  objUsuario={objUsuario}
                  ejecutar={ejecutar}
                  ejecutarApi={ejecutarApi}
                />
              }
            />
            <Route
              path="nutricionista"
              element={
                <Citas
                  objDatos={objDatos}
                  objUsuario={objUsuario}
                  ejecutar={ejecutar}
                  ejecutarApi={ejecutarApi}
                />
              }
            />
          </Route>
          <Route
            element={
              <Protegida
                objUsuario={objUsuario}
                arrRoles={["Administrador", "Secretaria"]}
              />
            }
          >
            <Route
              path="secretaria"
              element={
                <Citas
                  objDatos={objDatos}
                  objUsuario={objUsuario}
                  ejecutar={ejecutar}
                  ejecutarApi={ejecutarApi}
                />
              }
            />
          </Route>
          <Route
            element={
              <Protegida objUsuario={objUsuario} arrRoles={["Administrador"]} />
            }
          >
            <Route
              path="admin"
              element={
                <Administracion objDatos={objDatos} ejecutar={ejecutar} ejecutarApi={ejecutarApi} />
              }
            />
          </Route>
          <Route path="index.html" element={<Navigate to="/" replace />} />
          <Route
            path="*"
            element={
              <section className="panel">
                <h1>Pagina no encontrada</h1>
                <p>La ruta solicitada no existe.</p>
                <Link to="/">Volver al inicio</Link>
              </section>
            }
          />
        </Route>
      </Route>
    </Routes>
  );
}
