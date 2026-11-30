import React, { useRef } from 'react';
import { avisar } from '../../utils/swal';
import Campo from './Campo';
import { TextoEtiqueta } from './Obligatorio';
import { FORMATOS_ARCHIVO, errorFormatoArchivo } from '../../utils/formHelpers';

const SmartFileInput = ({ 
  label, 
  name, 
  currentFileUrl, // URL string from Database (e.g. from 'dbData')
  newFile,        // File Object from User (e.g. from 'contextFiles')
  onChange,       // Function to update parent state
  accept = FORMATOS_ARCHIVO,
  maxSize,
  onError
}) => {
  const fileInputRef = useRef(null);

  // Helper to extract filename from URL for display
  const getFileName = (url) => {
    if (!url) return "Archivo guardado";
    try {
        return url.split('/').pop().split('?')[0];
    } catch {
        return "Archivo adjunto";
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const formatError = errorFormatoArchivo(file);
      if (formatError) {
        e.target.value = '';
        if (onError) onError({ type: 'format', message: formatError, field: name });
        else avisar(formatError);
        return;
      }
      if (file.size > maxSize){
        const error = {
          type: 'fileSize',
          message: `El archivo excede el tamaño máximo de ${formatFileSize(maxSize)}. Tamaño actual: ${formatFileSize(file.size)}`,
          field: name
        };
        e.target.value = '';

        if (onError){
          onError(error);
        }else{
          avisar(error.message);
        }
        return;
      }
      // Pass the name and the file object back to parent
      onChange(name, file);
    }
  };

  const handleTriggerClick = () => {
    fileInputRef.current.click();
  };

  const handleRemoveNew = () => {
    // If user cancels new upload, revert to null (which might reveal the old file if it exists)
    onChange(name, null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <Campo name={name} className="mb-4">
      <label className="block text-sm font-bold text-gray-700 mb-2">
        <TextoEtiqueta texto={label} />
      </label>

      {/* STATE 1: NEW FILE SELECTED (Highest Priority) */}
      {newFile ? (
        <div className="flex items-center justify-between p-3 bg-green-50 border border-green-200 rounded-md">
          <div className="flex items-center space-x-3">
            <div className="bg-green-100 p-2 rounded-full text-green-600">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-900">Nuevo archivo seleccionado</p>
              <p className="text-xs text-gray-500">{newFile.name} ({formatFileSize(newFile.size)})</p>
            </div>
          </div>
          <button 
            type="button"
            onClick={handleRemoveNew}
            className="text-red-500 hover:text-red-700 text-sm font-medium"
          >
            Cancelar
          </button>
        </div>
      ) : 
      
      /* STATE 2: OLD FILE EXISTS (From Database) */
      (currentFileUrl && typeof currentFileUrl === 'string') ? (
        <div className="flex items-center justify-between p-3 bg-blue-50 border border-blue-200 rounded-md">
          <div className="flex items-center space-x-3 overflow-hidden">
            <div className="bg-blue-100 p-2 rounded-full text-blue-600 flex-shrink-0">
               <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" /></svg>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">Archivo Actual (Guardado)</p>
              <a 
                href={currentFileUrl} 
                target="_blank" 
                rel="noopener noreferrer" 
                className="text-xs text-blue-600 hover:underline truncate block"
              >
                {getFileName(currentFileUrl)}
              </a>
            </div>
          </div>
          <button 
            type="button"
            onClick={handleTriggerClick}
            className="ml-4 px-3 py-1 bg-white border border-gray-300 rounded text-sm text-gray-700 hover:bg-gray-50 shadow-sm"
          >
            Cambiar
          </button>
        </div>
      ) : 

      /* STATE 3: EMPTY (Standard Input) */
      (
        <div 
          onClick={handleTriggerClick}
          className="border-2 border-dashed border-gray-300 rounded-md p-6 flex flex-col items-center justify-center cursor-pointer hover:border-blue-400 hover:bg-gray-50 transition-colors"
        >
          <svg className="w-8 h-8 text-gray-400 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
          <span className="text-lg text-gray-500">Haz clic para subir documento</span>
          <span className="text-lg text-gray-400 mt-1">Formatos: PDF, JPG, PNG (Max: {formatFileSize(maxSize)})</span>
        </div>
      )}

      {/* The Hidden Real Input */}
      <input 
        ref={fileInputRef}
        type="file" 
        name={name}
        accept={accept}
        onChange={handleFileChange} 
        className="hidden" 
      />
    </Campo>
  );
};

export default SmartFileInput;