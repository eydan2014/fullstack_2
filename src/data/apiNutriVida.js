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

class ErrorApi extends Error {
  constructor(mensaje, estado) {
    super(mensaje);
    this.estado = estado;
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
          if (error.estado === 401 && leerSesionApi()?.token === sesion.token) {
            sessionStorage.removeItem(claveSesion);
          }
          throw error;
        })
        .finally(() => { renovacion = null; });
      await renovacion;
    }
    return api(ruta, metodo, cuerpo, autenticar, false);
  }
  if (respuesta.status === 204) return;
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    throw new ErrorApi(datos?.detail || datos?.message || `Solicitud rechazada (${respuesta.status}).`, respuesta.status);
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

export async function cargarDatosApi() {
  const cuenta = await api("/usuarios/me");
  const administrador = cuenta.rol === "ADMINISTRADOR";
  const [servicios, usuarios] = await Promise.all([
    api(administrador ? "/admin/servicios" : "/servicios"),
    administrador ? api("/usuarios") : [],
  ]);
  return {
    remoto: true,
    arrServicios: servicios.filter(item => item.activo).map(servicio),
    arrUsuarios: [...new Map([
      ...usuarios.map(usuario),
      usuario(cuenta),
    ].map(item => [item.strId, item])).values()],
    arrCitas: [],
    arrMediciones: [],
    arrPlanes: [],
  };
}
