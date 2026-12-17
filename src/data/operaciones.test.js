import { describe, expect, it } from "vitest";
import { datosPrueba, lunesFuturo } from "../test/fixtures";
import {
  alternarUsuario, eliminarServicio, guardarCita, guardarMedicion, guardarPlan,
  guardarServicio, registrarUsuario,
} from "./operaciones";

function escenario() {
  const datos = datosPrueba();
  const admin = datos.arrUsuarios.find(usuario => usuario.strRol === "Administrador");
  const cita = datos.arrCitas[0];
  return { datos, admin, cita };
}

describe("Operaciones con datos de prueba", () => {
  it("no transfiere reservas ni permite desactivar al paciente con una cita abierta", () => {
    const { datos, admin, cita } = escenario();
    const cambio = { ...cita, strPacienteId: "PAC002" };
    expect(() => guardarCita(datos, admin, cambio, cita.strId)).toThrow(/paciente/);
    expect(() => alternarUsuario(datos, admin, cita.strPacienteId)).toThrow(/citas activas/);
    expect(datos.arrCitas[0].strPacienteId).toBe("PAC001");
  });

  it("identifica el mismo RUT con ceros al inicio", () => {
    const { datos } = escenario();
    datos.arrUsuarios[0].strRut = "1234567-4";
    const errores = registrarUsuario(datos, {
      strNombre: "Paciente nuevo", strCorreo: "nuevo@nutrivida.example",
      strRut: "01.234.567-4", strTelefono: "912345678", strClave: "datos1234",
    });
    expect(errores.strRut).toMatch(/registrado/);
  });

  it("mantiene el valor y la duración reservados al reprogramar", () => {
    const { datos, admin, cita } = escenario();
    const servicio = datos.arrServicios.find(item => item.strId === cita.strServicioId);
    guardarServicio(datos, admin, { ...servicio, numPrecio: 12000, strDuracion: "20 min" }, servicio.strId);
    expect(guardarCita(datos, admin, { ...cita, strHora: "11:00" }, cita.strId)).toEqual({});
    expect(datos.arrCitas[0]).toMatchObject({ numPrecio: 35000, intDuracion: 50 });
  });

  it("exige consulta presencial para CN004 y conserva el antecedente al retirar el servicio", () => {
    const { datos, admin, cita } = escenario();
    cita.strEstado = "Atendida";
    cita.strServicioTipo = "Taller grupal";
    const solicitud = { ...cita, strServicioId: "CN004", strFecha: lunesFuturo(), strHora: "12:00" };
    expect(() => guardarCita(datos, admin, solicitud)).toThrow(/consulta presencial/);
    cita.strServicioTipo = "Consulta";
    eliminarServicio(datos, admin, cita.strServicioId);
    expect(guardarCita(datos, admin, solicitud)).toEqual({});
  });

  it("rechaza la duración negativa y las unidades ambiguas", () => {
    const { datos, admin } = escenario();
    for (const strDuracion of ["-30 min", "1 hora", "30abc", "1441"]) {
      const invalido = { ...datos.arrServicios[0], strId: "AA001", strDuracion };
      expect(() => guardarServicio(datos, admin, invalido)).toThrow(/duración/);
    }
  });

  it("mantiene las fichas inactivas en lectura", () => {
    const { datos, admin } = escenario();
    alternarUsuario(datos, admin, "PAC002");
    expect(() => guardarMedicion(datos, admin, { strPacienteId: "PAC002" })).toThrow(/paciente/);
    expect(() => guardarPlan(datos, admin, "PAC002", "Nuevo plan de prueba")).toThrow(/paciente/);
  });
});
