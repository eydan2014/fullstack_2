import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { iniciar } from "../test/renderizarApp";
import Administracion from "./Administracion";

vi.mock("../data/apiNutriVida", async importar => ({
  ...await importar(),
  apiActiva: true,
}));

function completarRegistro(clave) {
  iniciar("/registro", "");
  cambiar("Nombre completo", "Ana Pérez");
  cambiar("RUT", "12.345.678-5");
  cambiar("Telefono", "912345678");
  cambiar("Correo electronico", "ana@nutrivida.example");
  cambiar("Clave", clave);
  fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
}

function cambiar(campo, valor) {
  fireEvent.change(screen.getByLabelText(campo), { target: { value: valor } });
}

it("muestra el error bajo la clave corta y evita enviar el registro", async () => {
  const solicitud = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 400 }));
  completarRegistro("abcd");

  expect(await screen.findByText(/al menos 8 caracteres/)).toBeVisible();
  expect(screen.getByLabelText("Clave")).toHaveAccessibleDescription(/al menos 8 caracteres/);
  expect(solicitud).not.toHaveBeenCalled();
  cambiar("Clave", "abcd1234");
  expect(screen.getByLabelText("Clave")).toBeValid();
  expect(screen.queryByText(/al menos 8 caracteres/)).not.toBeInTheDocument();
});

it("asocia los errores de la API a sus campos y conserva los fallos generales", async () => {
  const solicitud = vi.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(Response.json({
      detail: "Revisa los datos del registro.",
      errores: { correo: "Revisa el correo.", clave: "Revisa la clave." },
    }, { status: 400 }))
    .mockResolvedValueOnce(Response.json({ detail: "El correo o el RUT ya esta registrado." }, { status: 409 }));
  completarRegistro("abcd1234");

  expect(await screen.findByText("Revisa el correo.")).toBeVisible();
  expect(screen.getByLabelText("Correo electronico")).toHaveAccessibleDescription("Revisa el correo.");
  expect(screen.getByLabelText("Clave")).toHaveAccessibleDescription("Revisa la clave.");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  cambiar("Clave", "abcd12345");
  expect(screen.getByLabelText("Correo electronico")).toBeInvalid();
  cambiar("Correo electronico", "ana2@nutrivida.example");
  fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("El correo o el RUT ya esta registrado.");
  expect(solicitud).toHaveBeenCalledTimes(2);
});

it("señala el RUT incorrecto de un nutricionista y permite omitirlo", async () => {
  const ejecutarApi = vi.fn();
  render(<Administracion objDatos={{ remoto: true, arrUsuarios: [], arrCitas: [] }} ejecutarApi={ejecutarApi} />);
  cambiar("Rol", "Nutricionista");
  cambiar("Nombre", "Ana Pérez");
  cambiar("Correo", "ana@nutrivida.example");
  cambiar("Clave", "abcd1234");
  cambiar("RUT", "12.345.679-1");
  const guardar = screen.getByRole("button", { name: "Guardar usuario" });
  fireEvent.click(guardar);

  expect(screen.getByLabelText("RUT")).toHaveAccessibleDescription(/dígito verificador/);
  expect(ejecutarApi).not.toHaveBeenCalled();
  cambiar("RUT", "");
  fireEvent.click(guardar);
  expect(await screen.findByText("Usuario guardado.")).toBeVisible();
  expect(ejecutarApi).toHaveBeenCalledTimes(1);
});
