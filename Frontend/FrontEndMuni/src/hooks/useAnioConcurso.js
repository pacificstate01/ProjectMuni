import { useEffect, useState } from "react";
import api from "../services/api";

/**
 * The year a concurso belongs to (Concurso.anio: the year it opens, the same
 * one the Archivo and the Historial use), for the forms' "SUBVENCIONES
 * MUNICIPALES AÑO ..." heading. Until it loads, or if the concurso can't be
 * read, the current year.
 */
const useAnioConcurso = (concursoId) => {
  const [anio, setAnio] = useState(new Date().getFullYear());
  useEffect(() => {
    if (!concursoId) return undefined;
    let vigente = true;
    api.get(`/concursos/${concursoId}/`)
      .then(({ data }) => { if (vigente && data?.anio) setAnio(data.anio); })
      .catch(() => {});
    return () => { vigente = false; };
  }, [concursoId]);
  return anio;
};

export default useAnioConcurso;
