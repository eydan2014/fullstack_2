// Prefijos: str=texto, int=entero, num=decimal, bool=booleano,
// arr=arreglo, obj=objeto, elm=elemento HTML, reg=expresion regular.
import { arrNutricionistas } from "../data/catalogo";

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

export function fechaHoraSantiago(fecha = new Date()) {
  return formatoSantiago.format(fecha);
}
export function fechaHoy() {
  return fechaHoraSantiago().slice(0, 10);
}
function horarioCita(cita) {
  return `${cita.strFecha} ${cita.strHora}:00`;
}
export function citaFutura(cita, ahora = new Date()) {
  return horarioCita(cita) > fechaHoraSantiago(ahora);
}
export function citasProximas(citas, ahora = new Date(), limite = null) {
  const inicio = fechaHoraSantiago(ahora);
  const fin = limite && fechaHoraSantiago(limite);
  return citas
    .filter(cita => {
      const horario = horarioCita(cita);
      return ["Pendiente", "Confirmada", "Reprogramacion"].includes(cita.strEstado)
        && horario > inicio && (!fin || horario <= fin);
    })
    .sort((a, b) => horarioCita(a).localeCompare(horarioCita(b)));
}
export function profesionalesActivos(objDatos) {
  if (objDatos.arrProfesionales) return objDatos.arrProfesionales;
  const activos = new Map(objDatos.arrUsuarios
    .filter(usuario => usuario.boolActivo && usuario.strRol === "Nutricionista")
    .map(usuario => [usuario.strId, usuario.strNombre]));
  return arrNutricionistas
    .filter(profesional => activos.has(profesional.strId))
    .map(profesional => ({ ...profesional, strNombre: activos.get(profesional.strId) }));
}
export function fechaValida(strFecha) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(strFecha || "")) return false;
  const objFecha = new Date(`${strFecha}T12:00:00`);
  return (
    !Number.isNaN(objFecha.getTime()) &&
    objFecha.getFullYear() === Number(strFecha.slice(0, 4)) &&
    objFecha.getMonth() + 1 === Number(strFecha.slice(5, 7)) &&
    objFecha.getDate() === Number(strFecha.slice(8, 10))
  );
}
export function fechaTexto(strFecha) {
  if (!strFecha) return "Sin fecha";
  return strFecha.split("-").reverse().join("-");
}
export function precioTexto(numPrecio) {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(numPrecio);
}
export function rutValido(strRut) {
  const strLimpio = strRut.replace(/[.\-\s]/g, "").toUpperCase();
  if (!/^\d{7,8}[0-9K]$/.test(strLimpio)) return false;
  if (strLimpio.slice(0, -1).replace(/^0+/, "").length < 7) return false;
  let intSuma = 0,
    intFactor = 2;
  for (const strDigito of strLimpio.slice(0, -1).split("").reverse()) {
    intSuma += Number(strDigito) * intFactor;
    intFactor = intFactor === 7 ? 2 : intFactor + 1;
  }
  const intResto = 11 - (intSuma % 11);
  const strVerificador =
    intResto === 11 ? "0" : intResto === 10 ? "K" : String(intResto);
  return strLimpio.slice(-1) === strVerificador;
}
export function correoValido(strCorreo) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(strCorreo);
}
export function validarUsuario(objFormulario, strRol = "Paciente", boolEdicion = false) {
  const objErrores = {};
  const strNombre = objFormulario.strNombre.trim();
  const strCorreo = objFormulario.strCorreo.trim();
  const strRut = objFormulario.strRut?.trim() || "";
  const strTelefono = objFormulario.strTelefono?.trim() || "";
  const strClave = objFormulario.strClave || "";
  if (strNombre.length < 3 || strNombre.length > 100)
    objErrores.strNombre = "El nombre debe tener entre 3 y 100 caracteres.";
  if (!correoValido(strCorreo))
    objErrores.strCorreo = "Ingresa un correo válido.";
  else if (strCorreo.length > 254)
    objErrores.strCorreo = "El correo debe tener como máximo 254 caracteres.";
  if (!boolEdicion || strClave) {
    if (!strClave.trim() || strClave.length < 8)
      objErrores.strClave = "La clave debe tener al menos 8 caracteres.";
    else if (new TextEncoder().encode(strClave).length > 72)
      objErrores.strClave = "La clave supera el límite de 72 bytes.";
  }
  if ((strRol === "Paciente" || strRut) && (strRut.length > 20 || !rutValido(strRut)))
    objErrores.strRut = "Ingresa un RUT válido con dígito verificador.";
  if ((strRol === "Paciente" || strTelefono) && !/^\+?\d{9,12}$/.test(strTelefono))
    objErrores.strTelefono = "Ingresa de 9 a 12 dígitos, con + opcional.";
  return objErrores;
}
export function calcularImc(numPeso, numAltura) {
  return Number((numPeso / (numAltura / 100) ** 2).toFixed(2));
}
export function minutos(strHora) {
  const arrPartes = strHora.split(":").map(Number);
  return arrPartes[0] * 60 + arrPartes[1];
}
export function duracionEnMinutos(texto) {
  if (typeof texto !== "string" && typeof texto !== "number") return null;
  const resultado = /^(\d+)(?:\s*min(?:utos)?)?$/i.exec(String(texto).trim());
  const valor = resultado && Number(resultado[1]);
  return valor >= 1 && valor <= 1440 ? valor : null;
}
export function duracionServicio(objServicio) {
  return duracionEnMinutos(objServicio.strDuracion) ?? 50;
}
export function validarCita(
  objCita,
  arrCitas,
  arrNutricionistas,
  objServicio,
  strExcluir = "",
) {
  const objErrores = {};
  const objNut = arrNutricionistas.find(
    (objFila) => objFila.strId === objCita.strNutricionistaId,
  );
  const objFecha = new Date(`${objCita.strFecha}T12:00:00`);
  if (!objServicio)
    objErrores.strServicioId = "Selecciona un servicio disponible.";
  if (!objNut) objErrores.strNutricionistaId = "Selecciona un nutricionista.";
  if (!fechaValida(objCita.strFecha) || objCita.strFecha < fechaHoy())
    objErrores.strFecha = "Selecciona una fecha de hoy o posterior.";
  if (
    objNut &&
    !objErrores.strFecha &&
    !objNut.horarios && !objNut.arrDias.includes(objFecha.getDay())
  )
    objErrores.strFecha = "El profesional no atiende ese dia.";
  const intDuracion = objServicio ? duracionServicio(objServicio) : 30;
  const intMin = minutos(objCita.strHora || "");
  if (
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(objCita.strHora || "") ||
    !Number.isFinite(intMin) ||
    (objNut && !objNut.horarios &&
      (intMin < objNut.intInicio * 60 ||
        intMin + intDuracion > objNut.intFin * 60)) ||
    intMin % 15 !== 0
  )
    objErrores.strHora =
      "Usa intervalos de 15 min dentro del horario del profesional.";
  if (
    !objErrores.strFecha &&
    !objErrores.strHora &&
    !citaFutura(objCita)
  )
    objErrores.strHora = "La hora debe estar en el futuro.";
  if (
    (objCita.strMotivo || "").trim().length < 5 ||
    objCita.strMotivo.length > 300
  )
    objErrores.strMotivo = "Escribe un motivo de 5 a 300 caracteres.";
  const boolChoque = arrCitas.some(
    (objFila) =>
      objFila.strId !== strExcluir &&
      objFila.strEstado !== "Cancelada" &&
      objFila.strEstado !== "Inasistencia" &&
      objFila.strFecha === objCita.strFecha &&
      (objFila.strNutricionistaId === objCita.strNutricionistaId ||
        objFila.strPacienteId === objCita.strPacienteId) &&
      intMin < minutos(objFila.strHora) + objFila.intDuracion &&
      intMin + intDuracion > minutos(objFila.strHora),
  );
  if (boolChoque)
    objErrores.strHora =
      "El paciente o profesional ya tiene una cita en ese horario.";
  return objErrores;
}
