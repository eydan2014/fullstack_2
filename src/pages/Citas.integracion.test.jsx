import { describe, it, expect, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { iniciar } from "../test/renderizarApp";
import { strClaveDatos } from "../data/persistencia";

describe("Citas - integracion", () => {
  it("I05 cancela una cita propia conservando su registro RF07", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const { objPersona } = iniciar("/las-citas");
    await objPersona.click(
      screen.getByRole("button", { name: "Cancelar", exact: true }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Estado de la cita actualizado.",
    );
    const arrCitas = JSON.parse(localStorage.getItem(strClaveDatos)).arrCitas;
    expect(arrCitas).toHaveLength(1);
    expect(arrCitas[0].strEstado).toBe("Cancelada");
    expect(screen.getByText("Cita cerrada")).toBeInTheDocument();
  });

  it("recepción no puede cerrar como atendida o ausente una cita futura", () => {
    iniciar("/secretaria", "SEC001");
    const opciones = within(screen.getByRole("combobox", { name: /Cambiar estado/ }));
    expect(opciones.getByRole("option", { name: "Cancelada" })).toBeInTheDocument();
    expect(opciones.queryByRole("option", { name: /Atendida|Inasistencia/ })).not.toBeInTheDocument();
  });
});
