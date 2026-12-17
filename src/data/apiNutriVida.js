import { validarUsuario } from "../utils/validaciones";

export const apiActiva = Boolean(import.meta.env.VITE_NUTRIVIDA_API);
const base = (import.meta.env.VITE_NUTRIVIDA_API || "").replace(/\/$/, "");
const claveSesion = "nutrivida_api_sesion";
let renovacion;

const roles = {
  PACIENTE: "Paciente",
  SECRETARIA: "Secretaria",
  NUTRICIONISTA: "Nutricionista",
  ADMINISTRADOR: "Administrador",
};

export function leerSesionApi() {
  try {
    return JSON.parse(sessionStorage.getItem(claveSesion));
  } catch {
    return null;
  }
}

function guardarSesion(sesion) {
  sessionStorage.setItem(claveSesion, JSON.stringify(sesion));
}

function finalizarSesion(token) {
  if (!token || leerSesionApi()?.token !== token) return;
  sessionStorage.removeItem(claveSesion);
  window.dispatchEvent(new Event("nutrivida:sesion-finalizada"));
}

class ErrorApi extends Error {
  constructor(mensaje, estado, errores, ruta) {
    super(mensaje);
    this.estado = estado;
    this.errores = errores;
    this.ruta = ruta;
  }
}

export async function api(ruta, metodo = "GET", cuerpo, autenticar = true, reintentar = true) {
  const sesion = autenticar ? leerSesionApi() : null;
  const respuesta = await fetch(base + ruta, {
    method: metodo,
    cache: "no-store",
    headers: {
      ...(sesion?.token && { Authorization: `Bearer ${sesion.token}` }),
      ...(cuerpo && { "Content-Type": "application/json" }),
    },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  if (respuesta.status === 401 && sesion?.refreshToken && reintentar) {
    if (leerSesionApi()?.token === sesion.token) {
      renovacion ??= api("/auth/refresh", "POST", { refreshToken: sesion.refreshToken }, false)
        .then(nueva => {
          if (leerSesionApi()?.token === sesion.token) guardarSesion(nueva);
        })
        .catch(error => {
          if (error.estado === 401) finalizarSesion(sesion.token);
          throw error;
        })
        .finally(() => { renovacion = null; });
      await renovacion;
    }
    if (leerSesionApi()?.usuario.id === sesion.usuario.id) {
      return api(ruta, metodo, cuerpo, autenticar, false);
    }
    throw new ErrorApi("Vuelve a iniciar sesión.", 401);
  }
  if (respuesta.status === 401) finalizarSesion(sesion?.token);
  if (respuesta.status === 204) return;
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    throw new ErrorApi(
      datos?.detail || datos?.message || `Solicitud rechazada (${respuesta.status}).`,
      respuesta.status,
      datos?.errores,
      ruta,
    );
  }
  return datos;
}

export async function iniciarSesionApi(correo, clave) {
  guardarSesion(await api("/auth/login", "POST", { correo, clave }, false));
}

export function cerrarSesionApi() {
  const sesion = leerSesionApi();
  sessionStorage.removeItem(claveSesion);
  if (sesion) return api("/auth/logout", "POST", { refreshToken: sesion.refreshToken }, false);
}

export function datosUsuario(formulario) {
  return {
    nombre: formulario.strNombre,
    correo: formulario.strCorreo,
    rut: formulario.strRut,
    telefono: formulario.strTelefono,
    clave: formulario.strClave,
    rol: formulario.strRol?.toUpperCase(),
  };
}

export function erroresUsuarioApi(error) {
  const errores = {};
  if (![400, 409].includes(error.estado) || !error.errores) return errores;
  const campos = {
    nombre: "strNombre", correo: "strCorreo", rut: "strRut",
    telefono: "strTelefono", clave: "strClave", rol: "strRol",
  };
  for (const [campo, clave] of Object.entries(campos)) {
    const mensaje = error.errores[campo];
    if (typeof mensaje === "string" && mensaje.trim()) errores[clave] = mensaje;
  }
  return errores;
}

export async function registrarPacienteApi(formulario) {
  const errores = validarUsuario(formulario);
  if (Object.keys(errores).length) return errores;
  try {
    await api("/auth/registro", "POST", datosUsuario(formulario), false);
  } catch (error) {
    const campos = erroresUsuarioApi(error);
    if (!Object.keys(campos).length) throw error;
    return campos;
  }
  return {};
}

function usuario(datos) {
  return {
    strId: datos.id, strNombre: datos.nombre, strCorreo: datos.correo,
    strRut: datos.rut, strTelefono: datos.telefono, strRol: roles[datos.rol],
    boolActivo: datos.activo ?? true,
  };
}

function servicio(datos) {
  return {
    strId: datos.id, strNombre: datos.nombre, strDescripcion: datos.descripcion,
    strTipo: datos.tipo, strModalidad: datos.modalidad, numPrecio: datos.precio,
    strDuracion: `${datos.duracionMinutos} min`, boolActivo: datos.activo,
  };
}

const estados = {
  PENDIENTE: "Pendiente",
  REPROGRAMACION: "Reprogramacion",
  CONFIRMADA: "Confirmada",
  CANCELADA: "Cancelada",
  ATENDIDA: "Atendida",
  INASISTENCIA: "Inasistencia",
};

export const diasAgenda = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export async function cargarDatosApi() {
  const cuenta = await api("/usuarios/me");
  const administrador = cuenta.rol === "ADMINISTRADOR";
  const [servicios, usuarios, profesionales, pacientes, citas, historial] = await Promise.all([
    api(administrador ? "/admin/servicios" : "/servicios"),
    administrador ? api("/usuarios") : [],
    api("/profesionales"),
    administrador || cuenta.rol === "PACIENTE" ? [] : api("/agenda/pacientes"),
    api("/citas"),
    cuenta.rol === "SECRETARIA" ? { mediciones: [], planes: [] } : api("/historial"),
  ]);
  const catalogo = servicios.map(servicio);
  return {
    remoto: true,
    arrServicios: catalogo.filter(item => item.boolActivo),
    arrServiciosAdmin: administrador ? catalogo : undefined,
    arrUsuarios: [...new Map([
      ...profesionales.map(item => usuario({ ...item, rol: "NUTRICIONISTA" })),
      ...pacientes.map(item => usuario({ ...item, rol: "PACIENTE" })),
      ...usuarios.map(usuario),
      usuario(cuenta),
    ].map(item => [item.strId, item])).values()],
    arrProfesionales: profesionales.map(item => ({
      strId: item.id,
      strNombre: item.nombre,
      strEspecialidad: item.ficha.especialidad,
      strDescripcion: item.ficha.descripcion,
      horarios: item.horarios.map(({ dia, inicio, fin }) => ({
        dia, inicio: inicio.slice(0, 5), fin: fin.slice(0, 5),
      })),
    })),
    arrCitas: citas.map(citaDesdeApi),
    arrMediciones: historial.mediciones.map(item => ({
      strId: item.id, strPacienteId: item.pacienteId, strNutricionistaId: item.profesionalId,
      strFecha: item.fecha, numPeso: item.peso, numAltura: item.altura,
      numCintura: item.cintura, numImc: item.imc,
    })),
    arrPlanes: historial.planes.map(item => ({
      strId: item.id, strPacienteId: item.pacienteId, strNutricionistaId: item.profesionalId,
      strFecha: item.fecha, strContenido: item.contenido, strNutricionistaNombre: item.profesionalNombre,
    })),
  };
}

export function citaDesdeApi(item) {
  return {
    strId: item.id, strPacienteId: item.pacienteId, strNutricionistaId: item.profesionalId,
    strPacienteNombre: item.pacienteNombre, strNutricionistaNombre: item.profesionalNombre,
    version: item.version,
    strServicioId: item.servicioId, strFecha: item.fecha, strHora: item.hora.slice(0, 5),
    strMotivo: item.motivo, strEstado: estados[item.estado] ?? item.estado,
    intDuracion: item.duracionMinutos, strServicioNombre: item.servicioNombre, numPrecio: item.precio,
  };
}

export function guardarCitaApi(formulario, id) {
  return api(id ? `/citas/${id}` : "/citas", id ? "PUT" : "POST", {
    ...(id && { version: formulario.version }),
    pacienteId: formulario.strPacienteId,
    profesionalId: formulario.strNutricionistaId,
    servicioId: formulario.strServicioId,
    fecha: formulario.strFecha,
    hora: formulario.strHora,
    motivo: formulario.strMotivo.trim(),
  });
}

export function guardarMedicionApi(formulario, pacienteId, id) {
  return api(id ? `/historial/mediciones/${id}` : "/historial/mediciones", id ? "PUT" : "POST", {
    pacienteId,
    fecha: formulario.strFecha,
    peso: formulario.numPeso,
    altura: formulario.numAltura,
    cintura: formulario.numCintura,
  });
}
