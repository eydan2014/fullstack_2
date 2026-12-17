import { describe, it, expect, vi } from "vitest";
import { screen, fireEvent, render } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { iniciar } from "../test/renderizarApp";
import { datosPrueba, lunesFuturo } from "../test/fixtures";
import { strClaveDatos } from "../data/persistencia";
import Agendar from "./Agendar";

describe("Agendar - integracion", () => {
  it("I03 impide continuar con una solicitud incompleta RF06", async () => {
    const { objPersona } = iniciar("/agendar");
    await objPersona.click(
      screen.getByRole("button", { name: /Revisar solicitud/ }),
    );
    expect(
      screen.getByText("Selecciona un servicio disponible."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Confirmar solicitud" }),
    ).toBeNull();
    expect(
      JSON.parse(localStorage.getItem(strClaveDatos)).arrCitas,
    ).toHaveLength(1);
  });

  // ---------- Prueba I04: solicitud valida ----------

  it("I04 registra una solicitud valida y muestra su comprobante RF05", async () => {
    const { objPersona } = iniciar("/agendar");
    await objPersona.selectOptions(
      screen.getByLabelText("Servicio o plan"),
      "CN002",
    );
    await objPersona.selectOptions(
      screen.getByLabelText("Nutricionista"),
      "NUT001",
    );
    fireEvent.change(screen.getByLabelText("Fecha"), {
      target: { value: lunesFuturo() },
    });
    fireEvent.change(screen.getByLabelText("Hora"), {
      target: { value: "14:00" },
    });
    await objPersona.type(
      screen.getByLabelText("Motivo de consulta"),
      "Control de seguimiento",
    );
    await objPersona.click(
      screen.getByRole("button", { name: /Revisar solicitud/ }),
    );
    expect(
      screen.getByRole("heading", { name: "Revisa tu solicitud" }),
    ).toBeInTheDocument();
    await objPersona.click(
      screen.getByRole("button", { name: "Confirmar solicitud" }),
    );
    expect(
      screen.getByRole("heading", {
        name: "Tu proxima atencion comienza aqui.",
      }),
    ).toBeInTheDocument();
    const arrCitas = JSON.parse(localStorage.getItem(strClaveDatos)).arrCitas;
    expect(arrCitas).toHaveLength(2);
    expect(arrCitas.at(-1).strEstado).toBe("Pendiente");
  });

  it("al reprogramar en recepción conserva al paciente y lo identifica en el resumen", async () => {
    const { objPersona } = iniciar("/agendar/CITA-PRUEBA", "SEC001");
    expect(screen.getByLabelText("Paciente")).toBeDisabled();
    expect(screen.getByLabelText("Paciente")).toHaveValue("PAC001");
    await objPersona.click(screen.getByRole("button", { name: /Revisar solicitud/ }));
    expect(screen.getByText("Alex (datos de prueba)")).toBeVisible();
  });

  it("consulta los horarios del paciente y evita confirmar una hora ya retirada", async () => {
    const datos = { ...datosPrueba(), remoto: true };
    const actor = datos.arrUsuarios.find(usuario => usuario.strId === "ADM001");
    const consulta = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json([]));
    render(
      <MemoryRouter initialEntries={["/agendar/CITA-PRUEBA"]}>
        <Routes>
          <Route path="/agendar/:strId" element={<Agendar objDatos={datos} objUsuario={actor} />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText("Sin horas disponibles")).toBeInTheDocument();
    expect(consulta.mock.calls[0][0]).toContain("pacienteId=PAC001");
    expect(screen.getByLabelText("Hora")).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: /Revisar solicitud/ }));
    expect(screen.queryByRole("button", { name: "Confirmar solicitud" })).not.toBeInTheDocument();
  });
});
