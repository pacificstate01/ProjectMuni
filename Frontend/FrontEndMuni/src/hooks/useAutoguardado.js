import { useRef, useState } from "react";

/**
 * Saves the draft when the applicant moves between steps. `guardar` does the
 * request; a failure never blocks the navigation, it is only shown through
 * `aviso` ({ error, texto }).
 */
const useAutoguardado = (guardar) => {
  const enCurso = useRef(false);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState(null);

  const autoguardar = async () => {
    if (enCurso.current) return;
    enCurso.current = true;
    setGuardando(true);
    try {
      await guardar();
      const hora = new Date().toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
      setAviso({ error: false, texto: `✓ Borrador guardado a las ${hora}` });
    } catch (error) {
      console.error("Error al guardar el borrador automáticamente:", error);
      const detalle = error.response?.data?.detail;
      setAviso({ error: true, texto: `No se pudo guardar el borrador${detalle ? `: ${detalle}` : "."}` });
    } finally {
      enCurso.current = false;
      setGuardando(false);
    }
  };

  return { autoguardar, guardando, aviso };
};

export default useAutoguardado;
