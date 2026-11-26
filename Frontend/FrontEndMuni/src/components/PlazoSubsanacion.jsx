import { formatFechaHora } from "../utils/formHelpers";

/** Deadline to send the corrections. Shows nothing if the postulación isn't under subsanación. */
const PlazoSubsanacion = ({ fechaLimite, diasRestantes, className = "" }) => {
  if (!fechaLimite) return null;
  const limite = new Date(fechaLimite);
  const vencido = limite < new Date();
  const fecha = formatFechaHora(fechaLimite);
  const restante =
    diasRestantes > 1 ? `quedan ${diasRestantes} días` : diasRestantes === 1 ? "queda 1 día" : "queda menos de 1 día";
  return (
    <p className={`text-sm ${vencido ? "text-red-700" : "text-orange-800"} ${className}`}>
      {vencido ? (
        <>El plazo para corregir venció el <strong>{fecha}</strong>.</>
      ) : (
        <>Plazo para corregir: hasta el <strong>{fecha}</strong> ({restante}).</>
      )}
    </p>
  );
};

export default PlazoSubsanacion;
