/**
 * Button to choose files, in Spanish. The browser's own <input type="file">
 * shows "Choose files / No file chosen" on an English browser, so the input
 * is hidden and this label opens it.
 *
 * `onSeleccion` receives the FileList; `cantidad` is how many files the field
 * already has (the input is emptied after each choice).
 */
const SelectorArchivos = ({
  onSeleccion,
  accept,
  multiple = true,
  disabled = false,
  cantidad = 0,
  textoBoton = "Seleccionar archivos",
}) => {
  const estado = disabled
    ? "Se alcanzó el máximo de archivos."
    : cantidad === 0
      ? "Ningún archivo seleccionado"
      : cantidad === 1
        ? "1 archivo cargado"
        : `${cantidad} archivos cargados`;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <label
        className={`inline-flex items-center gap-2 py-2 px-4 rounded-md text-sm font-semibold focus-within:ring-2 focus-within:ring-blue-500 ${
          disabled ? "bg-gray-100 text-gray-400 cursor-not-allowed" : "bg-blue-50 text-blue-700 hover:bg-blue-100 cursor-pointer"
        }`}
      >
        {textoBoton}
        <input
          type="file"
          className="sr-only"
          multiple={multiple}
          accept={accept}
          disabled={disabled}
          onChange={(e) => {
            if (e.target.files.length > 0) onSeleccion(e.target.files);
            e.target.value = "";
          }}
        />
      </label>
      <span className="text-sm text-gray-500">{estado}</span>
    </div>
  );
};

export default SelectorArchivos;
