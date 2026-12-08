import { screen, within } from "@testing-library/react";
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
