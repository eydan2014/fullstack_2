import { fireEvent, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { iniciar } from "../test/renderizarApp";

it("muestra la ubicación de prueba y permite abrir indicaciones", async () => {
  iniciar("/clinica");

  const mapa = screen.getByRole("region", {
    name: "Mapa de Plaza de Armas de Temuco · datos de prueba",
  });
  expect(await within(mapa).findByTitle("Plaza de Armas de Temuco · datos de prueba")).toBeVisible();

  const enlace = new URL(screen.getByRole("link", { name: "Cómo llegar" }).href);
  expect(enlace.origin).toBe("https://www.google.com");
  expect(enlace.pathname).toBe("/maps/dir/");
  expect(enlace.searchParams.get("destination")).toBe("-38.740012,-72.590169");
});

it("integra el video del Ministerio de Salud y su enlace original", () => {
  iniciar("/clinica");
  const seccion = screen.getByRole("region", { name: "Guías alimentarias para Chile" });
  expect(within(seccion).getByTitle("Guías Alimentarias para Chile - Video 1"))
    .toHaveAttribute("src", "https://www.youtube-nocookie.com/embed/tJ2z6PP0Ijc");
  expect(within(seccion).getByRole("link", { name: "Ver en YouTube" }))
    .toHaveAttribute("href", "https://www.youtube.com/watch?v=tJ2z6PP0Ijc");
});

it("conserva las indicaciones cuando no se carga ninguna imagen del mapa", async () => {
  iniciar("/clinica");
  const mapa = screen.getByRole("region", { name: /Mapa de/ });
  await within(mapa).findByTitle(/Plaza de Armas/);
  const imagenes = mapa.querySelectorAll("img.leaflet-tile");
  expect(imagenes.length).toBeGreaterThan(0);
  imagenes.forEach(imagen => fireEvent.error(imagen));
  expect(await screen.findByText(/El mapa no pudo cargarse/)).toBeVisible();
  expect(screen.getByRole("link", { name: "Cómo llegar" })).toBeVisible();
});
