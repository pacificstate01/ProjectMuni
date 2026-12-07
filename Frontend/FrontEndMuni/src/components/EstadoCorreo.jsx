import { formatFechaHora } from "../utils/formHelpers";

/**
 * Whether the email about the current state really went out to the applicant
 * (`correo_postulante` of the API: the outbox row of the account address).
 * Renders nothing when this state sends no email. Emails wait in a queue and
 * are retried while the mail server fails, so "pendiente" is normal for a
 * minute in Docker.
 */
const TEXTOS = {
  enviado: (fecha) => `Se envió el correo al postulante${fecha ? ` el ${fecha}` : ""}.`,
  pendiente: () => "El correo al postulante está en cola: el sistema lo envía apenas el servidor de correo responda.",
  enviando: () => "El correo al postulante se está enviando.",
  fallido: () => "No se pudo enviar el correo al postulante. Avise al administrador del sistema.",
  descartado: () => "El correo al postulante no se pudo enviar a tiempo y se descartó. Avise al administrador del sistema.",
};

const EstadoCorreo = ({ correo, className = "" }) => {
  if (!correo) return null;
  const texto = (TEXTOS[correo.estado_envio] || TEXTOS.pendiente)(formatFechaHora(correo.enviado_en));
  const problema = ["fallido", "descartado"].includes(correo.estado_envio);
  return (
    <p className={`mt-2 text-xs ${problema ? "font-semibold text-red-700" : "text-gray-600"} ${className}`}>
      ✉ {texto}
    </p>
  );
};

export default EstadoCorreo;
