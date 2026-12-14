import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/authContext";
import { EyeIcon, EyeSlashIcon, CheckCircleIcon, ExclamationCircleIcon } from "@heroicons/react/24/outline";
import Swal from "../utils/swal";
import { authAPI } from "../services/api";
import {
  calculateRutVerificationDigit, soloLetras, soloPasaporte, PASAPORTE_MIN, MENSAJE_PASAPORTE, sinEspacios, REQUISITOS_PASSWORD,
  formatearCuerpoRut, dvTecleado, separarRut, isValidEmail,
} from "../utils/formHelpers";
import { Obligatorio, LeyendaObligatorios } from "../components/forms/Obligatorio";
import Selector from "../components/forms/SelectorOpciones";

// Characters each field accepts while typing
const FILTROS = {
  primerNombre: soloLetras,
  segundoNombre: soloLetras,
  primerApellido: soloLetras,
  segundoApellido: soloLetras,
  passport: soloPasaporte,
  email: sinEspacios,
  emailConfirmacion: sinEspacios,
};

// Backend field -> form field, to show each server message under its field
const CAMPO_DEL_SERVIDOR = {
  rut: "rut", rut_verificador: "rut", rut_completo: "rut", passport: "passport", email: "email",
  primer_nombre: "primerNombre", segundo_nombre: "segundoNombre", primer_apellido: "primerApellido",
  segundo_apellido: "segundoApellido", razon_social: "razonSocial", contraseña: "contraseña",
  repetir_contraseña: "repetirContraseña",
};

// The applicant types the RUT's number ("12.345.678") and its verification digit ("5"):
// what is wrong with them, or "" when the digit corresponds to the number
const problemaRut = (rut, dv) => {
  const digitos = rut.replace(/\D/g, "");
  if (!digitos) return "Ingresa tu RUT.";
  if (digitos.length < 7) return "El RUT debe tener 7 u 8 dígitos antes del guion.";
  if (!dv) return "Escribe el dígito verificador (el número o la K después del guion).";
  return calculateRutVerificationDigit(digitos) === dv ? "" : "El dígito verificador no corresponde a este RUT: revísalo.";
};

const colorInput = (error, ok) =>
  error ? "border-red-400 bg-red-50/40 focus:ring-red-300" : ok ? "border-green-400 focus:ring-green-300" : "border-gray-300 focus:ring-blue-400";
const claseInput = (error, ok) =>
  `w-full rounded-lg border px-3.5 py-2.5 text-gray-900 placeholder-gray-400 transition focus:outline-none focus:ring-2 ${colorInput(error, ok)}`;
// The RUT's verification-digit box, beside its number
const claseDv = (error, ok) =>
  `w-14 shrink-0 rounded-lg border px-2 py-2.5 text-center font-semibold uppercase text-gray-900 placeholder-gray-400 transition focus:outline-none focus:ring-2 ${colorInput(error, ok)}`;

// Label + input + message (error in red, or a confirmation in green)
const Campo = ({ id, etiqueta, obligatorio, error, ok, ayuda, pie, children }) => (
  <div>
    <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-gray-700">
      {etiqueta}{obligatorio && <Obligatorio />}
    </label>
    {children}
    {error ? (
      <p className="mt-1.5 flex items-start gap-1 text-xs text-red-600" role="alert">
        <ExclamationCircleIcon className="mt-px h-4 w-4 shrink-0" />{error}
      </p>
    ) : ok ? (
      <p className="mt-1.5 flex items-center gap-1 text-xs text-green-700">
        <CheckCircleIcon className="h-4 w-4 shrink-0" />{ok}
      </p>
    ) : ayuda ? (
      <p className="mt-1.5 text-xs text-gray-500">{ayuda}</p>
    ) : null}
    {pie}
  </div>
);

// When the RUT or email already has an account: where to go instead
const YaTieneCuenta = () => (
  <span className="mt-1 block pl-5 text-xs">
    <Link to="/" className="font-medium text-blue-700 hover:underline">Iniciar sesión</Link>
    <span className="text-gray-400"> · </span>
    <Link to="/recuperar" className="font-medium text-blue-700 hover:underline">Recuperar contraseña</Link>
  </span>
);

const Registro = () => {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [form, setForm] = useState({
    identificationType: "rut",
    rut: "",
    rutDv: "",
    passport: "",
    personType: "natural",
    primerNombre: "",
    segundoNombre: "",
    primerApellido: "",
    segundoApellido: "",
    razonSocial: "",
    email: "",
    emailConfirmacion: "",
    contraseña: "",
    repetirContraseña: "",
  });
  const [errores, setErrores] = useState({});
  const [tocados, setTocados] = useState({});
  // Server answer to "is this RUT / email free?": { rut: {valor, disponible, mensaje}, email: {...} }
  const [disponibilidad, setDisponibilidad] = useState({});
  const [enviando, setEnviando] = useState(false);
  const [verClave, setVerClave] = useState(false);
  const [verClave2, setVerClave2] = useState(false);
  const formRef = useRef(null);

  // Field-by-field rules (the backend checks the same again)
  const validarCampo = (campo, f = form) => {
    switch (campo) {
      case "rut":
        return f.identificationType === "rut" ? problemaRut(f.rut, f.rutDv) : "";
      case "passport":
        if (f.identificationType !== "passport") return "";
        if (!f.passport) return "Ingresa tu número de pasaporte.";
        return f.passport.length < PASAPORTE_MIN ? MENSAJE_PASAPORTE : "";
      case "primerNombre":
        return f.personType === "natural" && !f.primerNombre.trim() ? "Ingresa tu primer nombre." : "";
      case "primerApellido":
        return f.personType === "natural" && !f.primerApellido.trim() ? "Ingresa tu primer apellido." : "";
      case "segundoApellido":
        return f.personType === "natural" && !f.segundoApellido.trim() ? "Ingresa tu segundo apellido." : "";
      case "razonSocial":
        return f.personType === "juridica" && !f.razonSocial.trim() ? "Ingresa la razón social de la organización." : "";
      case "email":
        if (!f.email) return "Ingresa tu correo electrónico.";
        return isValidEmail(f.email) ? "" : "Ingresa un correo electrónico válido (ej: nombre@correo.cl).";
      case "emailConfirmacion":
        if (!f.emailConfirmacion) return "Repite tu correo electrónico.";
        return f.emailConfirmacion.toLowerCase() === f.email.toLowerCase() ? "" : "Los correos no coinciden.";
      case "contraseña":
        return REQUISITOS_PASSWORD.every((r) => r.cumple(f.contraseña)) ? "" : "La contraseña no cumple todos los requisitos.";
      case "repetirContraseña":
        if (!f.repetirContraseña) return "Repite la contraseña.";
        return f.repetirContraseña === f.contraseña ? "" : "Las contraseñas no coinciden.";
      default:
        return "";
    }
  };
  const CAMPOS = ["rut", "passport", "primerNombre", "primerApellido", "segundoApellido", "razonSocial",
    "email", "emailConfirmacion", "contraseña", "repetirContraseña"];

  const cambiar = (campo, valor) => {
    const siguiente = { ...form, [campo]: FILTROS[campo] ? FILTROS[campo](valor) : valor };
    setForm(siguiente);
    // Once a field was left, its message updates while typing
    if (tocados[campo] || errores[campo]) setErrores((e) => ({ ...e, [campo]: validarCampo(campo, siguiente) }));
    if (campo === "contraseña" && tocados.repetirContraseña) {
      setErrores((e) => ({ ...e, repetirContraseña: validarCampo("repetirContraseña", siguiente) }));
    }
  };
  const salir = (campo) => {
    setTocados((t) => ({ ...t, [campo]: true }));
    setErrores((e) => ({ ...e, [campo]: validarCampo(campo) }));
  };

  // The RUT's two boxes are one field. Once the digit is there, its message is checked
  // at every change, so a wrong digit shows at once (the server checks it again).
  const cambiarRut = (rut, rutDv) => {
    const siguiente = { ...form, rut, rutDv };
    setForm(siguiente);
    if (rutDv || tocados.rut || errores.rut) setErrores((e) => ({ ...e, rut: validarCampo("rut", siguiente) }));
  };
  // A whole RUT pasted ("12.345.678-5") fills both boxes; a plain number is pasted as usual
  const pegarRut = (e) => {
    const partes = separarRut(e.clipboardData.getData("text"));
    if (!partes.cuerpo || !partes.dv) return;
    e.preventDefault();
    cambiarRut(partes.cuerpo, partes.dv);
  };

  // Is the RUT / passport / email free? Asked once it is valid, so the warning comes before submitting
  useEffect(() => {
    const consultas = {};
    if (form.identificationType === "rut" && !problemaRut(form.rut, form.rutDv)) {
      Object.assign(consultas, { rut: form.rut.replace(/\D/g, ""), dv: form.rutDv });
    }
    if (form.identificationType === "passport" && form.passport.length >= PASAPORTE_MIN) consultas.passport = form.passport;
    if (isValidEmail(form.email)) consultas.email = form.email;
    if (Object.keys(consultas).length === 0) return undefined;
    const t = setTimeout(() => {
      authAPI.disponibilidadRegistro(consultas)
        .then(({ data }) => setDisponibilidad({
          rut: data.rut && { ...data.rut, valor: `${form.rut}-${form.rutDv}` },
          passport: data.passport && { ...data.passport, valor: form.passport },
          email: data.email && { ...data.email, valor: form.email },
        }))
        .catch(() => {});  // only a hint: the registration checks again
    }, 450);
    return () => clearTimeout(t);
  }, [form.identificationType, form.rut, form.rutDv, form.passport, form.email]);

  // The server's answer applies only to the value it was asked about (the RUT: number and digit)
  const valorActual = (campo) => (campo === "rut" ? `${form.rut}-${form.rutDv}` : form[campo]);
  const ocupado = (campo) => {
    const d = disponibilidad[campo];
    return d && d.valor === valorActual(campo) && !d.disponible ? d.mensaje : "";
  };
  const libre = (campo) => {
    const d = disponibilidad[campo];
    return Boolean(d && d.valor === valorActual(campo) && d.disponible);
  };

  const errorDe = (campo) => errores[campo] || ocupado(campo);

  const enfocarPrimerError = () => {
    requestAnimationFrame(() => {
      const el = formRef.current?.querySelector("[aria-invalid='true']");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus({ preventScroll: true });
      }
    });
  };

  const enviar = async (e) => {
    e.preventDefault();
    const nuevos = Object.fromEntries(CAMPOS.map((c) => [c, validarCampo(c)]).filter(([, m]) => m));
    for (const campo of ["rut", "passport", "email"]) {
      if (ocupado(campo)) nuevos[campo] = ocupado(campo);
    }
    setTocados(Object.fromEntries(CAMPOS.map((c) => [c, true])));
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) {
      enfocarPrimerError();
      return;
    }

    setEnviando(true);
    const esRut = form.identificationType === "rut";
    const natural = form.personType === "natural";
    const resultado = await register({
      email: form.email.trim().toLowerCase(),
      contraseña: form.contraseña,
      repetir_contraseña: form.repetirContraseña,
      identification_type: form.identificationType,
      rut: esRut ? form.rut.replace(/\D/g, "") : "",
      rut_verificador: esRut ? form.rutDv : "",
      passport: esRut ? "" : form.passport,
      person_type: form.personType,
      primer_nombre: natural ? form.primerNombre.trim() : "",
      segundo_nombre: natural ? form.segundoNombre.trim() : "",
      primer_apellido: natural ? form.primerApellido.trim() : "",
      segundo_apellido: natural ? form.segundoApellido.trim() : "",
      razon_social: natural ? "" : form.razonSocial.trim(),
    });
    setEnviando(false);

    if (resultado.success) {
      await Swal.fire({
        title: "¡Cuenta creada!",
        text: "Ya puedes postular a los fondos concursables de la Municipalidad de Arica.",
        icon: "success",
        confirmButtonText: "Continuar",
      });
      navigate("/");
      return;
    }
    // Each server message under its field; anything else in an alert
    const delServidor = {};
    Object.entries(resultado.errors || {}).forEach(([campo, mensaje]) => {
      delServidor[CAMPO_DEL_SERVIDOR[campo] || campo] = mensaje;
    });
    const enCampos = Object.keys(delServidor).filter((c) => CAMPOS.includes(c) || c === "segundoNombre");
    if (enCampos.length > 0) {
      setErrores(delServidor);
      enfocarPrimerError();
    } else {
      Swal.fire({ title: "No se pudo crear la cuenta", text: resultado.error || "Inténtalo nuevamente.", icon: "error" });
    }
  };

  const natural = form.personType === "natural";
  const esRut = form.identificationType === "rut";
  const props = (campo) => ({
    id: campo,
    name: campo,
    value: form[campo],
    onChange: (e) => cambiar(campo, e.target.value),
    onBlur: () => salir(campo),
    disabled: enviando,
    "aria-invalid": Boolean(errorDe(campo)),
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 px-4 py-8 sm:py-12">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl bg-white shadow-xl ring-1 ring-gray-100 lg:grid-cols-[2fr_3fr]">
        {/* Side panel */}
        <aside className="flex flex-col justify-between gap-8 bg-gradient-to-br from-blue-700 to-blue-900 p-8 text-white">
          <div>
            <img src="/images/1-logo-muniarica-horizontal-blanco.png" alt="Municipalidad de Arica" className="h-14 w-auto" />
            <h1 className="mt-8 text-3xl font-bold leading-tight">Crea tu cuenta</h1>
            <p className="mt-3 text-blue-100">
              Con tu cuenta postulas a los fondos concursables de la Municipalidad de Arica y sigues el estado de tus postulaciones.
            </p>
          </div>
          <ol className="space-y-4 text-sm">
            {["Identifícate con tu RUT o pasaporte.", "Ingresa tus datos y tu correo.", "Crea una contraseña segura."].map((paso, i) => (
              <li key={paso} className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15 font-semibold">{i + 1}</span>
                <span className="text-blue-50">{paso}</span>
              </li>
            ))}
          </ol>
          <p className="text-sm text-blue-100">
            ¿Ya tienes cuenta? <Link to="/" className="font-semibold text-white underline-offset-2 hover:underline">Inicia sesión</Link>
          </p>
        </aside>

        {/* Form */}
        <form ref={formRef} onSubmit={enviar} noValidate className="space-y-8 p-6 sm:p-10">
          <LeyendaObligatorios />

          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-gray-900">Identificación</h2>
            <Selector
              nombre="Tipo de identificación"
              valor={form.identificationType}
              onChange={(v) => { setForm((f) => ({ ...f, identificationType: v })); setErrores((e) => ({ ...e, rut: "", passport: "" })); }}
              opciones={[{ valor: "rut", texto: "RUT" }, { valor: "passport", texto: "Pasaporte" }]}
            />
            {esRut ? (
              <Campo id="rut" etiqueta="RUT" obligatorio error={errorDe("rut")}
                ok={!errorDe("rut") && libre("rut") ? "RUT válido y disponible" : ""} pie={ocupado("rut") && <YaTieneCuenta />}
                ayuda="Escribe el número y, a la derecha, su dígito verificador (0 a 9 o K).">
                <div className="flex items-center gap-2">
                  <input {...props("rut")} onChange={(e) => cambiarRut(formatearCuerpoRut(e.target.value), form.rutDv)}
                    onPaste={pegarRut} inputMode="numeric" autoComplete="off" placeholder="12.345.678" maxLength={10}
                    className={claseInput(errorDe("rut"), libre("rut"))} />
                  <span className="text-gray-400" aria-hidden="true">-</span>
                  <input name="rutDv" value={form.rutDv} aria-label="Dígito verificador"
                    onChange={(e) => cambiarRut(form.rut, dvTecleado(e.target.value, e.target.selectionStart, form.rutDv))}
                    onPaste={pegarRut} onBlur={() => salir("rut")} disabled={enviando}
                    aria-invalid={Boolean(errorDe("rut"))} maxLength={2} autoComplete="off" placeholder="DV"
                    className={claseDv(errorDe("rut"), libre("rut"))} />
                </div>
              </Campo>
            ) : (
              <Campo id="passport" etiqueta="N° de pasaporte" obligatorio error={errorDe("passport")}
                ok={!errorDe("passport") && libre("passport") ? "Pasaporte disponible" : ""} pie={ocupado("passport") && <YaTieneCuenta />}
                ayuda="8 o 9 letras o números, sin espacios.">
                <input {...props("passport")} autoComplete="off" placeholder="Ej: AA0025125"
                  className={claseInput(errorDe("passport"), libre("passport"))} />
              </Campo>
            )}
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-gray-900">{natural ? "Tus datos" : "Datos de la organización"}</h2>
            <Selector
              nombre="Tipo de persona"
              valor={form.personType}
              onChange={(v) => setForm((f) => ({ ...f, personType: v }))}
              opciones={[{ valor: "natural", texto: "Persona natural" }, { valor: "juridica", texto: "Persona jurídica" }]}
            />
            <p className="text-xs text-gray-500">
              {natural ? "Si postulas en representación de una organización, usa los datos de su representante legal."
                : "Para empresas, fundaciones u organizaciones con RUT propio."}
            </p>
            {natural ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo id="primerNombre" etiqueta="Primer nombre" obligatorio error={errorDe("primerNombre")}>
                  <input {...props("primerNombre")} autoComplete="given-name" className={claseInput(errorDe("primerNombre"))} />
                </Campo>
                <Campo id="segundoNombre" etiqueta="Segundo nombre" error={errorDe("segundoNombre")}>
                  <input {...props("segundoNombre")} autoComplete="additional-name" className={claseInput(errorDe("segundoNombre"))} />
                </Campo>
                <Campo id="primerApellido" etiqueta="Primer apellido" obligatorio error={errorDe("primerApellido")}>
                  <input {...props("primerApellido")} autoComplete="family-name" className={claseInput(errorDe("primerApellido"))} />
                </Campo>
                <Campo id="segundoApellido" etiqueta="Segundo apellido" obligatorio error={errorDe("segundoApellido")}>
                  <input {...props("segundoApellido")} autoComplete="off" className={claseInput(errorDe("segundoApellido"))} />
                </Campo>
              </div>
            ) : (
              <Campo id="razonSocial" etiqueta="Razón social" obligatorio error={errorDe("razonSocial")}>
                <input {...props("razonSocial")} autoComplete="organization" placeholder="Ej: Fundación Mar de Arica"
                  className={claseInput(errorDe("razonSocial"))} />
              </Campo>
            )}
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-gray-900">Correo electrónico</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo id="email" etiqueta="Correo electrónico" obligatorio error={errorDe("email")}
                ok={!errorDe("email") && libre("email") ? "Correo disponible" : ""} pie={ocupado("email") && <YaTieneCuenta />}>
                <input {...props("email")} type="email" autoComplete="email" placeholder="nombre@correo.cl"
                  className={claseInput(errorDe("email"), libre("email"))} />
              </Campo>
              <Campo id="emailConfirmacion" etiqueta="Confirma tu correo" obligatorio error={errorDe("emailConfirmacion")}>
                <input {...props("emailConfirmacion")} type="email" autoComplete="off" placeholder="Repite tu correo"
                  onPaste={(e) => e.preventDefault()} className={claseInput(errorDe("emailConfirmacion"))} />
              </Campo>
            </div>
            <p className="text-xs text-gray-500">Aquí te llegarán los comprobantes y avisos de tus postulaciones.</p>
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-gray-900">Contraseña</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo id="contraseña" etiqueta="Contraseña" obligatorio error={errorDe("contraseña")}>
                <div className="relative">
                  <input {...props("contraseña")} type={verClave ? "text" : "password"} autoComplete="new-password"
                    className={`${claseInput(errorDe("contraseña"))} pr-11`} />
                  <button type="button" onClick={() => setVerClave((v) => !v)} aria-label={verClave ? "Ocultar contraseña" : "Mostrar contraseña"}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-400 hover:text-gray-600">
                    {verClave ? <EyeSlashIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
                  </button>
                </div>
              </Campo>
              <Campo id="repetirContraseña" etiqueta="Repite la contraseña" obligatorio error={errorDe("repetirContraseña")}
                ok={form.repetirContraseña && form.repetirContraseña === form.contraseña && !errorDe("repetirContraseña") ? "Las contraseñas coinciden" : ""}>
                <div className="relative">
                  <input {...props("repetirContraseña")} type={verClave2 ? "text" : "password"} autoComplete="new-password"
                    className={`${claseInput(errorDe("repetirContraseña"))} pr-11`} />
                  <button type="button" onClick={() => setVerClave2((v) => !v)} aria-label={verClave2 ? "Ocultar contraseña" : "Mostrar contraseña"}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-400 hover:text-gray-600">
                    {verClave2 ? <EyeSlashIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
                  </button>
                </div>
              </Campo>
            </div>
            <ul className="grid gap-1.5 rounded-xl bg-gray-50 p-4 text-sm sm:grid-cols-2" aria-label="Requisitos de la contraseña">
              {REQUISITOS_PASSWORD.map((r) => {
                const cumple = r.cumple(form.contraseña);
                return (
                  <li key={r.texto} className={`flex items-center gap-2 ${cumple ? "text-green-700" : "text-gray-500"}`}>
                    {cumple
                      ? <CheckCircleIcon className="h-4 w-4 shrink-0" />
                      : <span className="h-4 w-4 shrink-0 rounded-full border-2 border-gray-300" aria-hidden="true" />}
                    {r.texto}
                  </li>
                );
              })}
            </ul>
          </section>

          <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-6 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => navigate("/")} disabled={enviando} className="btn btn-secundario btn-grande">
              Cancelar
            </button>
            <button type="submit" disabled={enviando} className="btn btn-primario btn-grande flex items-center justify-center gap-2">
              {enviando && (
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              )}
              {enviando ? "Creando cuenta..." : "Crear cuenta"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Registro;
