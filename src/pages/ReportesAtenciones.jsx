import { useEffect, useState } from "react";
import Campo from "../components/Campo";
import Mensaje from "../components/Mensaje";
import { api } from "../data/apiNutriVida";
import { fechaHoy, fechaTexto } from "../utils/validaciones";

function reporteLocal(objDatos, { desde, hasta }) {
  const citas = objDatos.arrCitas.filter(cita => cita.strFecha >= desde && cita.strFecha <= hasta);
  const atendidas = citas.filter(cita => cita.strEstado === "Atendida").length;
  const inasistencias = citas.filter(cita => cita.strEstado === "Inasistencia").length;
  const porProfesional = new Map();
  for (const cita of citas) {
    const id = cita.strNutricionistaId;
    porProfesional.set(id, (porProfesional.get(id) || 0) + 1);
  }
  return {
    desde, hasta, atendidas, inasistencias, total: citas.length,
    tasaInasistencia: atendidas + inasistencias ? inasistencias * 100 / (atendidas + inasistencias) : 0,
    porProfesional: [...porProfesional].map(([id, total]) => ({
      id, total, nombre: objDatos.arrUsuarios.find(usuario => usuario.strId === id)?.strNombre || id,
    })),
  };
}

export default function ReportesAtenciones({ objDatos }) {
  const [periodo, setPeriodo] = useState(() => {
    const hasta = fechaHoy();
    return { desde: hasta.slice(0, 8) + "01", hasta };
  });
  const [filtro, setFiltro] = useState(periodo);
  const [respuesta, setRespuesta] = useState(null);
  const [errorFechas, setErrorFechas] = useState("");
  const remoto = objDatos.remoto;
  const resultado = remoto ? respuesta?.filtro === filtro && respuesta.reporte : reporteLocal(objDatos, filtro);
  const errorApi = remoto && respuesta?.filtro === filtro ? respuesta.error : "";
  const cargando = remoto && respuesta?.filtro !== filtro;

  useEffect(() => {
    if (!remoto) return;
    let vigente = true;
    api(`/reportes/atenciones?${new URLSearchParams(filtro)}`)
      .then(reporte => { if (vigente) setRespuesta({ filtro, reporte }); })
      .catch(error => { if (vigente) setRespuesta({ filtro, error: error.message }); });
    return () => { vigente = false; };
  }, [filtro, remoto]);

  function consultar(evento) {
    evento.preventDefault();
    if (periodo.desde > periodo.hasta) {
      setErrorFechas("La fecha Desde debe ser anterior o igual a Hasta.");
      return;
    }
    setErrorFechas("");
    setFiltro({ ...periodo });
  }

  return (
    <section className="panel" aria-labelledby="titulo-reporte">
      <h2 className="h5" id="titulo-reporte">Reporte de atenciones</h2>
      <form className="row g-3 align-items-start" onSubmit={consultar}>
        {["desde", "hasta"].map(campo => (
          <div key={campo} className="col-sm-4">
            <Campo strId={`reporte-${campo}`} strEtiqueta={campo === "desde" ? "Desde" : "Hasta"}
              strTipo="date" value={periodo[campo]} required strError={campo === "hasta" ? errorFechas : ""}
              onChange={evento => {
                setPeriodo({ ...periodo, [campo]: evento.target.value });
                setErrorFechas("");
              }} />
          </div>
        ))}
        <div className="col-sm-4">
          <button className="btn btn-primary mt-sm-4" type="submit">Consultar</button>
        </div>
      </form>
      {cargando && <p role="status">Cargando reporte…</p>}
      <Mensaje strTexto={errorApi} strTipo="danger" />
      {resultado && (
        <>
          <p className="text-secondary">{fechaTexto(resultado.desde)} al {fechaTexto(resultado.hasta)}</p>
          <dl className="row g-3">
            {[
              ["Total de citas", resultado.total],
              ["Atenciones realizadas", resultado.atendidas],
              ["Tasa de inasistencia", resultado.atendidas + resultado.inasistencias
                ? `${Number(resultado.tasaInasistencia).toLocaleString("es-CL", { maximumFractionDigits: 2 })} %`
                : "Sin atenciones cerradas"],
            ].map(([titulo, valor]) => (
              <div className="col-sm-4" key={titulo}>
                <dt>{titulo}</dt>
                <dd>{valor}</dd>
              </div>
            ))}
          </dl>
          <h3 className="h6">Distribución de citas por profesional</h3>
          {resultado.porProfesional.length ? (
            <ul className="list-unstyled mb-0">
              {resultado.porProfesional.map(({ id, nombre, total }) => (
                <li className="d-flex justify-content-between gap-2 border-bottom py-2" key={id || nombre}>
                  <span>{nombre}</span><strong>{total}</strong>
                </li>
              ))}
            </ul>
          ) : <p className="mb-0">No hay citas en este período.</p>}
        </>
      )}
    </section>
  );
}
