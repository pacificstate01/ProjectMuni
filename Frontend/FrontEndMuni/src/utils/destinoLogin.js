// The page to return to after logging in, e.g. the link of an email.
// ProtectedRoute passes it in the router state when there is no session. When a
// saved session turns out to be expired, services/api.js reloads the login page
// and that state is lost, so ProtectedRoute also keeps it here while the session
// is being checked.
const CLAVE = "destino_tras_login";

export const recordarDestino = (ruta) => {
  try {
    sessionStorage.setItem(CLAVE, ruta);
  } catch {
    // Storage blocked: after logging in the user just goes to the menu
  }
};

export const olvidarDestino = () => {
  try {
    sessionStorage.removeItem(CLAVE);
  } catch {
    // Storage blocked: nothing was saved
  }
};

export const destinoRecordado = () => {
  try {
    return sessionStorage.getItem(CLAVE);
  } catch {
    return null;
  }
};

// Only a page of this site, as the browser itself resolves it: "/x" yes; "//host",
// "/\host" or "https://..." no (they would leave the site)
export const destinoSeguro = (ruta) => {
  if (typeof ruta !== "string" || !ruta.startsWith("/")) return null;
  try {
    const url = new URL(ruta, window.location.origin);
    return url.origin === window.location.origin ? `${url.pathname}${url.search}${url.hash}` : null;
  } catch {
    return null;
  }
};
