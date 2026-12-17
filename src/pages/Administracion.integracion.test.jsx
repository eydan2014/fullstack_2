import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { datosPrueba } from "../test/fixtures";
import Administracion from "./Administracion";

function mostrar() {
  const datos = { ...datosPrueba(), remoto: true };
  datos.arrServiciosAdmin = [{ ...datos.arrServicios.shift(), boolActivo: false }];
  render(<Administracion objDatos={datos} ejecutarApi={operacion => operacion()} />);
}

it("permite crear profesionales pero impide convertir un paciente en nutricionista", () => {
  mostrar();
  const rol = within(screen.getByLabelText("Rol"));
  expect(rol.getByRole("option", { name: "Nutricionista" })).toBeInTheDocument();
  const paciente = screen.getByRole("row", { name: /Alex/ });
  fireEvent.click(within(paciente).getByRole("button", { name: "Editar" }));
  expect(rol.queryByRole("option", { name: "Nutricionista" })).not.toBeInTheDocument();
});

it("exige minutos enteros y envía el valor corregido sin recortarlo", async () => {
  const solicitud = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json({ id: "AA001" }));
  mostrar();
  fireEvent.click(screen.getByRole("tab", { name: "Servicios" }));
  for (const [campo, valor] of [
    ["Codigo (AA000)", "AA001"], ["Nombre del servicio", "Consulta de prueba"],
    ["Precio CLP", "12000"], ["Descripcion", "Descripción de prueba"],
  ]) fireEvent.change(screen.getByLabelText(campo), { target: { value: valor } });
  const duracion = screen.getByLabelText("Duración (minutos)");
  const guardar = screen.getByRole("button", { name: "Guardar servicio" });
  fireEvent.change(duracion, { target: { value: "1.5" } });
  fireEvent.click(guardar);
  expect(duracion).toHaveAccessibleDescription(/minutos enteros/);
  expect(solicitud).not.toHaveBeenCalled();
  fireEvent.change(duracion, { target: { value: "60" } });
  fireEvent.click(guardar);
  expect(await screen.findByText("Servicio guardado.")).toBeVisible();
  expect(JSON.parse(solicitud.mock.calls[0][1].body).duracionMinutos).toBe(60);
});

it("reactiva un servicio inactivo sin volver a crearlo", async () => {
  const solicitud = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json({ activo: true }));
  mostrar();
  fireEvent.click(screen.getByRole("tab", { name: "Servicios" }));
  fireEvent.click(screen.getByRole("button", { name: "Reactivar" }));
  expect(await screen.findByText("Servicio reactivado.")).toBeVisible();
  expect(solicitud).toHaveBeenCalledWith("/servicios/CN001/estado", expect.objectContaining({
    method: "PATCH", body: JSON.stringify({ activo: true }),
  }));
});
