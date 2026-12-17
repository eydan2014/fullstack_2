import { useEffect, useState } from "react";

export default function useAhora() {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    let temporizador;
    function programar() {
      temporizador = window.setTimeout(actualizar, 60000 - Date.now() % 60000);
    }
    function actualizar() {
      window.clearTimeout(temporizador);
      setAhora(new Date());
      programar();
    }
    programar();
    window.addEventListener("focus", actualizar);
    return () => {
      window.clearTimeout(temporizador);
      window.removeEventListener("focus", actualizar);
    };
  }, []);
  return ahora;
}
