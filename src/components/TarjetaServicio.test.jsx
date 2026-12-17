import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import TarjetaServicio from "./TarjetaServicio";

describe("TarjetaServicio", () => {
  it("P01 muestra el servicio recibido mediante props RF04", () => {
    const objServicio = {
      strTipo: "Consulta",
      strDescripcion: "Datos de prueba",
      strDuracion: "30 minutos",
      strModalidad: "Presencial",
      strId: "CN099",
      strNombre: "Consulta de prueba",
      numPrecio: 24000,
    };
    render(
      <MemoryRouter>
        <TarjetaServicio objServicio={objServicio} />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("heading", { name: "Consulta de prueba" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/24\.000/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver detalle de Consulta de prueba" })).toHaveAttribute(
      "href",
      "/servicios/CN099",
    );
  });

  it("explica la duración de los planes que no tienen minutos definidos", () => {
    const plan = { strId: "PE001", strNombre: "Plan", strModalidad: "Presencial", numPrecio: 40000 };
    render(<MemoryRouter><TarjetaServicio objServicio={plan} /></MemoryRouter>);
    expect(screen.getByText(/seg[uú]n plan · presencial/i)).toBeVisible();
  });
});
