import { describe, it, expect, vi } from "vitest";
import { screen, fireEvent, render } from "@testing-library/react";
import { iniciar } from "../test/renderizarApp";
import { datosPrueba } from "../test/fixtures";
import { strClaveDatos } from "../data/persistencia";
import Historial from "./Historial";

describe("Historial - integracion", () => {
  it("I06 guarda una medicion del paciente asignado y calcula su IMC RF10", async () => {
    const { objPersona } = iniciar("/fichas", "NUT001");
    await objPersona.type(screen.getByLabelText("Peso (kg)"), "72");
    await objPersona.type(screen.getByLabelText("Estatura (cm)"), "180");
    await objPersona.type(screen.getByLabelText("Cintura (cm)"), "80");
    await objPersona.click(
      screen.getByRole("button", { name: "Guardar medicion" }),
    );
    expect(screen.getByRole("status")).toHaveTextContent("Medicion guardada");
    const arrMediciones = JSON.parse(
      localStorage.getItem(strClaveDatos),
    ).arrMediciones;
    expect(arrMediciones).toHaveLength(2);
    expect(arrMediciones.at(-1).numImc).toBe(22.22);
    expect(arrMediciones.at(-1).strPacienteId).toBe("PAC001");
  });

  it("valida antes del envío y bloquea el cambio de paciente mientras guarda", async () => {
    const datos = { ...datosPrueba(), remoto: true };
    const admin = datos.arrUsuarios.find(usuario => usuario.strId === "ADM001");
    let responder;
    const solicitud = vi.spyOn(globalThis, "fetch").mockReturnValue(new Promise(resolve => { responder = resolve; }));
    render(<Historial objDatos={datos} objUsuario={admin} ejecutarApi={operacion => operacion()} />);
    const peso = screen.getByLabelText("Peso (kg)");
    const paciente = screen.getByLabelText("Paciente asignado");
    const guardar = screen.getByRole("button", { name: "Guardar medicion" });
    fireEvent.change(peso, { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("Estatura (cm)"), { target: { value: "170" } });
    fireEvent.change(screen.getByLabelText("Cintura (cm)"), { target: { value: "85" } });
    fireEvent.click(guardar);
    expect(peso).toBeInvalid();
    expect(peso).toHaveAccessibleDescription();
    expect(solicitud).not.toHaveBeenCalled();
    fireEvent.change(peso, { target: { value: "70" } });
    fireEvent.click(guardar);
    expect(paciente).toBeDisabled();
    expect(peso).toBeDisabled();
    expect(JSON.parse(solicitud.mock.calls[0][1].body).pacienteId).toBe("PAC001");
    responder(new Response(null, { status: 204 }));
    expect(await screen.findByText(/Medicion guardada/)).toBeVisible();
    expect(paciente).toBeEnabled();
  });

  it("mantiene la ficha inactiva en solo lectura y el nombre histórico del autor", () => {
    const datos = datosPrueba();
    datos.arrUsuarios.find(usuario => usuario.strId === "PAC001").boolActivo = false;
    datos.arrPlanes[0].strNutricionistaNombre = "Autora de prueba";
    iniciar("/fichas", "ADM001", datos);
    fireEvent.change(screen.getByLabelText("Paciente asignado"), { target: { value: "PAC001" } });
    expect(screen.getByText(/Autora de prueba/)).toBeVisible();
    expect(screen.getByText(/solo lectura/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Guardar medicion" })).not.toBeInTheDocument();
  });
});
