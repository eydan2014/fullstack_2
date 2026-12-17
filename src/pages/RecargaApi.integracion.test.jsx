import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import App from "../App";
import { api, cargarDatosApi } from "../data/apiNutriVida";
import { datosPrueba } from "../test/fixtures";

vi.mock("../data/apiNutriVida", async importar => ({
  ...await importar(),
  apiActiva: true,
  api: vi.fn(),
  cargarDatosApi: vi.fn(),
  leerSesionApi: () => ({ usuario: { id: "PAC001" } }),
}));

it("conserva la confirmación del guardado y solo repite la lectura al actualizar", async () => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  const datos = { ...datosPrueba(), remoto: true };
  datos.arrCitas[0].version = 3;
  cargarDatosApi
    .mockResolvedValueOnce(datos)
    .mockRejectedValueOnce(new Error("Sin conexión temporal"))
    .mockResolvedValueOnce({
      ...datos,
      arrCitas: datos.arrCitas.map(cita => ({ ...cita, strEstado: "Cancelada" })),
    });
  api.mockResolvedValue(undefined);
  const usuario = userEvent.setup();
  render(<MemoryRouter initialEntries={["/las-citas"]}><App /></MemoryRouter>);

  await usuario.click(await screen.findByRole("button", { name: "Cancelar", exact: true }));
  expect(await screen.findByText("Estado de la cita actualizado.")).toBeVisible();
  expect(screen.getByText("El cambio se guardó, pero la vista quedó desactualizada.")).toBeVisible();
  await usuario.click(screen.getByRole("button", { name: "Actualizar datos" }));

  await waitFor(() => expect(screen.queryByRole("button", { name: "Actualizar datos" })).not.toBeInTheDocument());
  expect(screen.getByText("Cita cerrada")).toBeVisible();
  expect(api).toHaveBeenCalledTimes(1);
  expect(api).toHaveBeenCalledWith("/citas/CITA-PRUEBA/estado", "PATCH", { estado: "CANCELADA", version: 3 });
  expect(cargarDatosApi).toHaveBeenCalledTimes(3);
});
