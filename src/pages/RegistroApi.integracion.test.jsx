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
  const solicitud = vi.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(Response.json({ errores: { correo: "Correo ya registrado." } }, { status: 409 }))
    .mockResolvedValueOnce(Response.json({ id: "NUT005" }, { status: 201 }));
  const ejecutarApi = vi.fn(operacion => operacion());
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
  expect(await screen.findByText("Correo ya registrado.")).toBeVisible();
  expect(screen.getByLabelText("Correo")).toHaveAccessibleDescription("Correo ya registrado.");
  expect(screen.queryByText("Usuario guardado.")).not.toBeInTheDocument();
  cambiar("Correo", "ana2@nutrivida.example");
  fireEvent.click(guardar);
  expect(await screen.findByText("Usuario guardado.")).toBeVisible();
  expect(solicitud).toHaveBeenCalledTimes(2);
  expect(solicitud).toHaveBeenLastCalledWith("/profesionales", expect.objectContaining({ method: "POST" }));
  expect(JSON.parse(solicitud.mock.lastCall[1].body)).toMatchObject({
    correo: "ana2@nutrivida.example", rol: "NUTRICIONISTA", rut: "",
  });
});

it("permite reintentar el acceso sin repetir un registro ya aceptado", async () => {
  const solicitud = vi.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(Response.json({ id: "PAC003" }, { status: 201 }))
    .mockResolvedValueOnce(Response.json({ detail: "Servicio no disponible" }, { status: 503 }));
  completarRegistro("abcd1234");
  expect(await screen.findByText("Cuenta creada. Inicia sesión para continuar.")).toBeVisible();
  expect(screen.getByLabelText("Correo electronico")).toHaveValue("ana@nutrivida.example");
  expect(screen.getByLabelText("Clave")).toHaveValue("");
  expect(screen.getByRole("button", { name: "Ingresar" })).toBeVisible();
  expect(solicitud.mock.calls.map(([ruta]) => ruta)).toEqual(["/auth/registro", "/auth/login"]);
});

it("muestra errores bajo el correo y la clave sin enviar un inicio de sesión vacío", async () => {
  const solicitud = vi.spyOn(globalThis, "fetch");
  iniciar("/sesion", "");
  fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));
  expect(await screen.findByText("Ingresa tu clave.")).toBeVisible();
  expect(screen.getByLabelText("Correo electronico")).toHaveAccessibleDescription("Ingresa un correo válido.");
  expect(screen.getByLabelText("Clave")).toHaveAccessibleDescription("Ingresa tu clave.");
  expect(solicitud).not.toHaveBeenCalled();
});

it("sale del panel si al guardar la cuenta propia la sesión deja de ser válida", async () => {
  const admin = { id: "ADM001", nombre: "Admin", rol: "ADMINISTRADOR", correo: "admin@nutrivida.example" };
  sessionStorage.setItem("nutrivida_api_sesion", JSON.stringify({ usuario: admin, token: "prueba" }));
  let editada = false;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (ruta, opciones) => {
    if (ruta === "/usuarios/ADM001" && opciones.method === "PUT") editada = true;
    if (ruta === "/usuarios/me") return editada ? new Response(null, { status: 401 }) : Response.json(admin);
    if (ruta === "/historial") return Response.json({ mediciones: [], planes: [] });
    return Response.json([]);
  });
  iniciar("/admin", "");
  fireEvent.click(await screen.findByRole("button", { name: "Editar" }));
  cambiar("Correo", "otro@nutrivida.example");
  fireEvent.click(screen.getByRole("button", { name: "Guardar usuario" }));
  expect(await screen.findByRole("button", { name: "Ingresar" })).toBeVisible();
  expect(sessionStorage.getItem("nutrivida_api_sesion")).toBeNull();
  expect(screen.queryByRole("button", { name: "Actualizar datos" })).not.toBeInTheDocument();
});
