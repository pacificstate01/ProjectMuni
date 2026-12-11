import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { adminAPI } from "../../services/api";
import Swal, { mensajeDelServidor } from '../../utils/swal';
import CampoFecha from '../../components/forms/CampoFecha';
import { isoLocal, inicioDelDia, finDelDia } from '../../utils/formHelpers';
import { Obligatorio, LeyendaObligatorios } from "../../components/forms/Obligatorio";

const CreateConcurso = () => {
    const navigate = useNavigate();
    
    const [formData, setFormData] = useState({
        nombre: "",
        descripcion: "",
        fondo: "",
        tipo: "ordinario",
        fecha_apertura: isoLocal(),
        fecha_cierre: isoLocal(new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)),
        estado: "borrador"
    });
    
    const [loading, setLoading] = useState(false);

    const handleInputChange = (e) => {
        const { name, value } = e.target; 
        setFormData({
            ...formData,
            [name]: value
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            const dataToSend = {
                ...formData,
                fecha_apertura: inicioDelDia(formData.fecha_apertura),
                fecha_cierre: finDelDia(formData.fecha_cierre)
            };

            await adminAPI.createConcurso(dataToSend);
            
            await Swal.fire({
                title: "¡Éxito!",
                text: "Concurso creado exitosamente.",
                icon: "success",
                confirmButtonColor: "#3085d6",
            });
            
            navigate("/admin/dashboard");
            
        } catch (err) {
            console.error("Error creating concurso:", err);
            Swal.fire({
                title: "Error",
                text: mensajeDelServidor(err, "Error al crear el concurso"),
                icon: "error",
                confirmButtonColor: "#d33",
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 py-8">
            <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
                {/* Header */}
                <div className="mb-8">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center space-x-4">
                            <img
                                src="/images/1-logo-muniarica-vertical-azul.png"
                                alt="Logo"
                                className="h-50 w-50"
                            />
                            <div className="text-left">
                                <h1 className="text-xl font-bold text-gray-900">
                                    Secretaría Comunal de Planificación
                                </h1>
                                <p className="text-sm text-gray-600">
                                    Municipalidad de Arica
                                </p>
                                <p className="text-sm text-blue-600 font-semibold">
                                    Crear Nuevo Concurso
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Concurso Form */}
                <form onSubmit={handleSubmit}>
                  <LeyendaObligatorios className="mb-6" />
                    <div className="grid grid-cols-1 gap-6">
                        {/* Nombre del Concurso */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Nombre del Concurso<Obligatorio />
                            </label>
                            <input
                                type="text"
                                name="nombre"
                                value={formData.nombre}
                                onChange={handleInputChange}
                                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                maxLength="200"
                                required
                                disabled={loading}
                                placeholder="Ej: Concurso de Arte Contemporáneo 2027"
                            />
                        </div>

                        {/* Descripción */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Descripción<Obligatorio />
                            </label>
                            <textarea
                                name="descripcion"
                                value={formData.descripcion}
                                onChange={handleInputChange}
                                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                rows="4"
                                required
                                disabled={loading}
                                placeholder="Describa el propósito, los objetivos y el alcance del concurso..."
                            />
                        </div>

                        {/* Fondo: the program the concurso belongs to (optional), shown to the applicants */}
                        <div>
                            <label htmlFor="fondo" className="block text-sm font-medium text-gray-700 mb-2">
                                Fondo <span className="text-xs font-normal text-gray-500">(opcional)</span>
                            </label>
                            <input
                                id="fondo"
                                type="text"
                                name="fondo"
                                value={formData.fondo}
                                onChange={handleInputChange}
                                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
                                maxLength="100"
                                disabled={loading}
                                placeholder="Ej: Fondo de Desarrollo Vecinal"
                            />
                            <p className="text-xs text-gray-500 mt-1">Los postulantes lo ven junto al nombre del concurso.</p>
                        </div>

                        {/* Tipo de Concurso */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Tipo de Concurso<Obligatorio />
                            </label>
                            <div className="flex gap-6">
                                <label className="flex items-center space-x-2 cursor-pointer">
                                    <input
                                        type="radio"
                                        name="tipo"
                                        value="ordinario"
                                        checked={formData.tipo === 'ordinario'}
                                        onChange={handleInputChange}
                                        className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                                        disabled={loading}
                                    />
                                    <span className="text-sm text-gray-700">Ordinario</span>
                                </label>
                                <label className="flex items-center space-x-2 cursor-pointer">
                                    <input
                                        type="radio"
                                        name="tipo"
                                        value="extraordinario"
                                        checked={formData.tipo === 'extraordinario'}
                                        onChange={handleInputChange}
                                        className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                                        disabled={loading}
                                    />
                                    <span className="text-sm text-gray-700">Extraordinario</span>
                                </label>
                            </div>
                        </div>



                        {/* Estado inicial */}
                        <div>
                            <label htmlFor="estado" className="block text-sm font-medium text-gray-700 mb-2">
                                Estado<Obligatorio />
                            </label>
                            <select
                                id="estado"
                                name="estado"
                                value={formData.estado}
                                onChange={handleInputChange}
                                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                disabled={loading}
                            >
                                <option value="borrador">Borrador (Invisible al público)</option>
                                <option value="activo">Activo (Abierto a postulaciones)</option>
                            </select>
                            <p className="text-xs text-gray-500 mt-1">
                                Un borrador se publica después, cambiándolo a "Activo" desde Editar.
                            </p>
                        </div>

                        {/* Fecha de Apertura */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Fecha de Apertura<Obligatorio />
                            </label>
                            <CampoFecha
                                name="fecha_apertura"
                                value={formData.fecha_apertura}
                                onChange={(value, name) => handleInputChange({ target: { name, value } })}
                                required
                                disabled={loading}
                                min={isoLocal()}
                                ariaLabel="Fecha de apertura"
                            />
                            <p className="text-xs text-gray-500 mt-1">
                                Fecha en que el concurso estará disponible para postular
                            </p>
                        </div>

                        {/* Fecha de Cierre */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Fecha de Cierre<Obligatorio />
                            </label>
                            <CampoFecha
                                name="fecha_cierre"
                                value={formData.fecha_cierre}
                                onChange={(value, name) => handleInputChange({ target: { name, value } })}
                                required
                                disabled={loading}
                                min={formData.fecha_apertura}
                                ariaLabel="Fecha de cierre"
                            />
                            <p className="text-xs text-gray-500 mt-1">
                                Fecha límite para postular
                            </p>
                        </div>


                        {/* Form Actions */}
                        <div className="flex justify-end gap-3 pt-6 border-t border-gray-100 mt-6">
                            <button
                                type="button"
                                onClick={() => navigate("/admin/dashboard")}
                                className="btn btn-secundario btn-grande"
                                disabled={loading}
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                className="btn btn-primario btn-grande flex items-center"
                                disabled={loading}
                            >
                                {loading ? (
                                    <span className="flex items-center justify-center">
                                        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        Creando...
                                    </span>
                                ) : "Crear Concurso"}
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default CreateConcurso;