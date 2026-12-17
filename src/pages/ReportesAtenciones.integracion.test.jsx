import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { api } from "../data/apiNutriVida";
import ReportesAtenciones from "./ReportesAtenciones";

vi.mock("../data/apiNutriVida", () => ({ api: vi.fn() }));

it("consulta el periodo seleccionado y muestra los datos de la API", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-06-12T15:00:00Z"));
  api.mockImplementation(async ruta => {
    const fechas = new URL(ruta, "https://nutrivida.example").searchParams;
    const filtrado = fechas.get("desde") === "2026-05-01";
    return {
      desde: fechas.get("desde"), hasta: fechas.get("hasta"), total: filtrado ? 4 : 0,
      atendidas: filtrado ? 3 : 0, inasistencias: filtrado ? 1 : 0, tasaInasistencia: filtrado ? 25 : 0,
      porProfesional: filtrado ? [{ id: "NUT001", nombre: "Nutricionista de prueba", total: 4 }] : [],
    };
  });
  render(<ReportesAtenciones objDatos={{ remoto: true }} />);
  await screen.findByText("No hay citas en este período.");
  expect(api).toHaveBeenCalledWith("/reportes/atenciones?desde=2026-06-01&hasta=2026-06-12");
  fireEvent.change(screen.getByLabelText("Desde"), { target: { value: "2026-05-01" } });
  fireEvent.change(screen.getByLabelText("Hasta"), { target: { value: "2026-05-31" } });
  fireEvent.click(screen.getByRole("button", { name: "Consultar" }));
  await waitFor(() => expect(api).toHaveBeenLastCalledWith("/reportes/atenciones?desde=2026-05-01&hasta=2026-05-31"));
  expect(await screen.findByText("Nutricionista de prueba")).toBeVisible();
  expect(screen.getByText("25 %")).toBeVisible();

  fireEvent.change(screen.getByLabelText("Hasta"), { target: { value: "2026-04-30" } });
  fireEvent.click(screen.getByRole("button", { name: "Consultar" }));
  expect(screen.getByText("La fecha Desde debe ser anterior o igual a Hasta.")).toBeVisible();
  expect(api).toHaveBeenCalledTimes(2);
});
