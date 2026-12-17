import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";
import { iniciar } from "../test/renderizarApp";

describe("Sesion - integracion", () => {
  it("I01 permite iniciar y cerrar la sesion de una cuenta activa RF02", async () => {
    const { objPersona } = iniciar("/sesion", "");
    await objPersona.click(
      screen.getByRole("button", { name: "Paciente", exact: true }),
    );
    await objPersona.click(screen.getByRole("button", { name: "Ingresar" }));
    expect(
      screen.getByRole("heading", { name: /Hola, Alex/ }),
    ).toBeInTheDocument();
    expect(sessionStorage.getItem("nutrivida_sesion")).toBe("PAC001");
    await objPersona.click(screen.getByRole("button", { name: "Salir" }));
    expect(
      screen.getByRole("heading", { name: "Inicia sesion" }),
    ).toBeInTheDocument();
    expect(sessionStorage.getItem("nutrivida_sesion")).toBeNull();
  });

  it("inicia la sesión local del nuevo paciente en el primer registro", async () => {
    const { objPersona } = iniciar("/registro", "");
    await objPersona.type(screen.getByLabelText("Nombre completo"), "Ana Pérez");
    await objPersona.type(screen.getByLabelText("RUT"), "12.345.679-3");
    await objPersona.type(screen.getByLabelText("Telefono"), "912345678");
    await objPersona.type(screen.getByLabelText("Correo electronico"), "ana@nutrivida.example");
    await objPersona.type(screen.getByLabelText("Clave"), "abcd1234");
    await objPersona.click(screen.getByRole("button", { name: "Crear cuenta" }));
    expect(await screen.findByRole("heading", { name: /Hola, Ana/ })).toBeVisible();
    expect(sessionStorage.getItem("nutrivida_sesion")).toBeTruthy();
  });
});
