import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DayPicker } from "react-day-picker";
import { es } from "react-day-picker/locale";
import { CalendarDaysIcon } from "@heroicons/react/24/outline";
import "react-day-picker/style.css";

/**
 * Date field in Spanish. The browser's <input type="date"> follows the
 * browser's language (mm/dd/yyyy and an English calendar on an English
 * Chrome), so this field is used instead.
 *
 * `value`, `min` and `max` use "AAAA-MM-DD", the format the backend stores;
 * the applicant sees and types "dd-mm-aaaa". `onChange` receives the new
 * "AAAA-MM-DD" value, or "" when the field is empty or the date is invalid.
 */

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

const isoADate = (iso) => {
  const m = ISO.exec(iso || "");
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : undefined;
};

const dateAIso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const isoATexto = (iso) => {
  const m = ISO.exec(iso || "");
  return m ? `${m[3]}-${m[2]}-${m[1]}` : "";
};

// Only digits are typed; the dashes are added automatically
const enmascarar = (texto) => {
  const d = texto.replace(/\D/g, "").slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join("-");
};

// "dd-mm-aaaa" -> "AAAA-MM-DD", or null if it isn't a real date (31-02-2025)
const textoAIso = (texto) => {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(texto);
  if (!m) return null;
  const [, d, mes, a] = m;
  const fecha = new Date(Number(a), Number(mes) - 1, Number(d));
  if (fecha.getFullYear() !== Number(a) || fecha.getMonth() !== Number(mes) - 1 || fecha.getDate() !== Number(d)) {
    return null;
  }
  return `${a}-${mes}-${d}`;
};

const errorDeRango = (iso, min, max) => {
  if (min && iso < min) return `La fecha no puede ser anterior al ${isoATexto(min)}.`;
  if (max && iso > max) return `La fecha no puede ser posterior al ${isoATexto(max)}.`;
  return null;
};

const CampoFecha = ({
  value,
  onChange,
  onBlur,
  name,
  id,
  min,
  max,
  disabled = false,
  required = false,
  error = false,
  placeholder = "dd-mm-aaaa",
  ariaLabel,
  className = "",
  inputClassName = "",
}) => {
  // Text typed but not yet a complete, valid date; null shows `value`
  const [borrador, setBorrador] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [abierto, setAbierto] = useState(false);
  const [posicion, setPosicion] = useState(null);
  const contenedor = useRef(null);
  const calendario = useRef(null);
  const campo = useRef(null);

  // The calendar floats over the page (fixed, in a portal), so a table with
  // horizontal scroll or a modal doesn't cut it. Opens above when it doesn't fit below.
  const ALTO_CALENDARIO = 360;
  const calcularPosicion = () => {
    const r = contenedor.current?.getBoundingClientRect();
    if (!r) return null;
    const arriba = r.bottom + ALTO_CALENDARIO > window.innerHeight && r.top > ALTO_CALENDARIO;
    return {
      top: arriba ? r.top - ALTO_CALENDARIO - 4 : r.bottom + 4,
      left: Math.max(8, Math.min(r.left, window.innerWidth - 340)),
    };
  };
  const alternarCalendario = () => {
    if (abierto) {
      setAbierto(false);
      return;
    }
    setPosicion(calcularPosicion());
    setAbierto(true);
  };

  // The message also blocks the form's submit, like any invalid field
  const fijarAviso = (texto) => {
    setAviso(texto);
    campo.current?.setCustomValidity(texto || "");
  };

  useEffect(() => {
    if (!abierto) return undefined;
    const cerrarSiAfuera = (e) => {
      if (contenedor.current?.contains(e.target) || calendario.current?.contains(e.target)) return;
      setAbierto(false);
    };
    const reubicar = () => setPosicion(calcularPosicion());
    const cerrarConEscape = (e) => {
      if (e.key === "Escape") setAbierto(false);
    };
    document.addEventListener("mousedown", cerrarSiAfuera);
    document.addEventListener("keydown", cerrarConEscape);
    window.addEventListener("scroll", reubicar, true);
    window.addEventListener("resize", reubicar);
    return () => {
      document.removeEventListener("mousedown", cerrarSiAfuera);
      document.removeEventListener("keydown", cerrarConEscape);
      window.removeEventListener("scroll", reubicar, true);
      window.removeEventListener("resize", reubicar);
    };
  }, [abierto]);

  const mostrado = borrador ?? isoATexto(value);

  const escribir = (e) => {
    const texto = enmascarar(e.target.value);
    fijarAviso(null);
    if (texto === "") {
      setBorrador(null);
      onChange?.("", name);
      return;
    }
    const iso = textoAIso(texto);
    if (iso && !errorDeRango(iso, min, max)) {
      setBorrador(null);
      onChange?.(iso, name);
    } else {
      setBorrador(texto);
    }
  };

  const salir = () => {
    if (borrador !== null) {
      const iso = textoAIso(borrador);
      fijarAviso(
        borrador.length < 10 ? "Fecha incompleta: use el formato dd-mm-aaaa."
          : !iso ? "La fecha no existe."
          : errorDeRango(iso, min, max)
      );
      // The parent keeps no invalid date, so its own validation sees it empty
      if (value) onChange?.("", name);
    }
    onBlur?.();
  };

  const elegir = (fecha) => {
    setBorrador(null);
    fijarAviso(null);
    setAbierto(false);
    onChange?.(fecha ? dateAIso(fecha) : "", name);
  };

  const minDate = isoADate(min);
  const maxDate = isoADate(max);
  const seleccionada = isoADate(value);
  const hoy = new Date();
  const deshabilitados = [minDate && { before: minDate }, maxDate && { after: maxDate }].filter(Boolean);

  return (
    <div ref={contenedor} className={`relative ${className}`}>
      <div className="relative">
        <input
          ref={campo}
          data-validacion-propia=""
          required={required}
          pattern="\d{2}-\d{2}-\d{4}"
          title="Use el formato dd-mm-aaaa."
          type="text"
          inputMode="numeric"
          autoComplete="off"
          id={id}
          name={name}
          value={mostrado}
          onChange={escribir}
          onBlur={salir}
          placeholder={placeholder}
          maxLength={10}
          disabled={disabled}
          aria-label={ariaLabel}
          aria-invalid={Boolean(error || aviso)}
          className={`w-full pr-10 ${inputClassName || "px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"} ${
            error || aviso ? "border-red-500" : "border-gray-300"
          } ${disabled ? "bg-gray-100 cursor-not-allowed" : ""}`}
        />
        <button
          type="button"
          onClick={alternarCalendario}
          disabled={disabled}
          aria-label="Abrir calendario"
          title="Abrir calendario"
          className="absolute inset-y-0 right-0 flex items-center px-2 text-gray-500 hover:text-blue-600 disabled:cursor-not-allowed disabled:hover:text-gray-500"
        >
          <CalendarDaysIcon className="w-5 h-5" />
        </button>
      </div>
      {aviso && <p className="text-xs text-red-500 mt-1">{aviso}</p>}
      {abierto && !disabled && posicion && createPortal(
        <div
          ref={calendario}
          className="fixed z-[1000] bg-white border border-gray-200 rounded-lg shadow-lg p-2 text-gray-900"
          style={{
            top: posicion.top,
            left: posicion.left,
            "--rdp-accent-color": "#2563eb",
            "--rdp-accent-background-color": "#dbeafe",
            "--rdp-day-height": "36px",
            "--rdp-day-width": "36px",
            "--rdp-day_button-height": "34px",
            "--rdp-day_button-width": "34px",
          }}
        >
          <DayPicker
            mode="single"
            locale={es}
            selected={seleccionada}
            onSelect={elegir}
            defaultMonth={seleccionada || maxDate || minDate}
            captionLayout="dropdown"
            startMonth={minDate || new Date(hoy.getFullYear() - 80, 0)}
            endMonth={maxDate || new Date(hoy.getFullYear() + 10, 11)}
            disabled={deshabilitados}
          />
        </div>,
        document.body,
      )}
    </div>
  );
};

export default CampoFecha;
