import { act, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { datosPrueba } from "../test/fixtures";
import { iniciar } from "../test/renderizarApp";

it("cuenta solo profesionales activos y actualiza las próximas citas con la hora de Chile", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-07T15:00:00Z"));
  const datos = datosPrueba();
  datos.arrUsuarios.find(item => item.strId === "NUT004").boolActivo = false;
  datos.arrCitas = ["09:00", "12:15"].map(hora => ({
    ...datos.arrCitas[0], strId: hora, strFecha: "2026-12-07", strHora: hora,
  }));
  iniciar("/", "PAC001", datos);
  const resumen = within(screen.getByRole("region", { name: "Resumen" }));
  expect(resumen.getByText("3")).toBeVisible();
  expect(screen.getByRole("heading", { name: /3 profesionales/ })).toBeVisible();
  expect(resumen.getByText("1")).toBeVisible();
  expect(within(screen.getByRole("main")).getByText(/12:15 hrs/)).toBeVisible();
  act(() => vi.advanceTimersByTime(15 * 60000));
  expect(resumen.getByText("0")).toBeVisible();
  expect(screen.queryByText(/12:15 hrs/)).not.toBeInTheDocument();
});

it("cierra el menú al entrar en el perfil y ofrece las rutas de administración", () => {
  iniciar("/servicios", "ADM001");
  expect(screen.getByRole("link", { name: "Agenda" })).toHaveAttribute("href", "/las-citas");
  expect(screen.getByRole("link", { name: "Fichas" })).toHaveAttribute("href", "/fichas");
  const boton = screen.getByRole("button", { name: "Abrir menú" });
  act(() => boton.click());
  expect(boton).toHaveAccessibleName("Cerrar menú");
  act(() => screen.getByRole("link", { name: /Administrador/ }).click());
  expect(boton).toHaveAttribute("aria-expanded", "false");
});
