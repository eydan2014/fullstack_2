import { act, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { api } from "../data/apiNutriVida";
import RecordatoriosCitas from "./RecordatoriosCitas";

vi.mock("../data/apiNutriVida", async importar => ({
  ...await importar(),
  api: vi.fn(),
}));

const cita = {
  strId: "C1",
  strPacienteId: "PAC001",
  strFecha: "2026-12-10",
  strHora: "12:00",
  strServicioNombre: "Consulta inicial",
  strEstado: "Confirmada",
};

function mostrar(iniciales, remoto = false) {
  const actualizar = vi.fn();
  function Agenda() {
    const [citas, setCitas] = useState(iniciales);
    function recibir(nuevas) {
      actualizar(nuevas);
      setCitas(nuevas);
    }
    return <RecordatoriosCitas citas={citas} pacienteId="PAC001" remoto={remoto} onActualizarCitas={recibir} />;
  }
  render(<MemoryRouter><Agenda /></MemoryRouter>);
  return actualizar;
}

it("avisa solo de las citas propias activas dentro de las próximas 24 horas", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-09T15:00:00Z"));
  mostrar([
    cita,
    { ...cita, strId: "C2", strServicioNombre: "Otro paciente", strPacienteId: "PAC002" },
    { ...cita, strId: "C3", strServicioNombre: "Cancelada", strEstado: "Cancelada" },
    { ...cita, strId: "C4", strServicioNombre: "Posterior", strHora: "12:15" },
    { ...cita, strId: "C5", strServicioNombre: "Pasada", strFecha: "2026-12-09", strHora: "11:45" },
  ]);
  const aviso = screen.getByRole("complementary", { name: "Recordatorios de citas" });
  expect(within(aviso).getAllByRole("listitem")).toHaveLength(1);
  expect(within(aviso).getByText(/Consulta inicial/)).toBeVisible();
});

it("actualiza los recordatorios desde la API y retira una cita cancelada", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-09T15:00:00Z"));
  api.mockResolvedValueOnce([{
    id: "C1", pacienteId: "PAC001", fecha: cita.strFecha, hora: "12:00:00",
    servicioNombre: cita.strServicioNombre, estado: "CANCELADA",
  }]);
  const actualizar = mostrar([cita], true);
  expect(screen.getByText("Recordatorio de citas")).toBeVisible();
  await act(async () => { await vi.advanceTimersByTimeAsync(60000); });
  expect(api).toHaveBeenCalledWith("/citas");
  expect(actualizar).toHaveBeenCalledWith([
    expect.objectContaining({ strId: "C1", strEstado: "Cancelada" }),
  ]);
  expect(screen.queryByText("Recordatorio de citas")).not.toBeInTheDocument();
});

it("mantiene el último aviso ante un 503 y lo actualiza al recuperar la conexión", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-09T15:00:00Z"));
  api.mockRejectedValueOnce({ estado: 503 }).mockResolvedValueOnce([]);
  const actualizar = mostrar([cita], true);
  await act(async () => { await vi.advanceTimersByTimeAsync(60000); });
  expect(actualizar).not.toHaveBeenCalled();
  expect(screen.getByText(/Consulta inicial/)).toBeVisible();
  expect(screen.getByText(/No se pudieron actualizar los recordatorios/)).toBeVisible();
  await act(async () => { await vi.advanceTimersByTimeAsync(60000); });
  expect(actualizar).toHaveBeenCalledWith([]);
  expect(screen.queryByText(/No se pudieron actualizar los recordatorios/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Consulta inicial/)).not.toBeInTheDocument();
});

it("muestra automáticamente una cita cuando entra en el plazo de aviso", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-09T14:59:00Z"));
  mostrar([cita]);
  expect(screen.queryByText("Recordatorio de citas")).not.toBeInTheDocument();
  await act(async () => { await vi.advanceTimersByTimeAsync(60000); });
  expect(screen.getByText("Recordatorio de citas")).toBeVisible();
});
