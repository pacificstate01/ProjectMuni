import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { adminAPI } from "../../services/api";

const CreateConcurso = () => {
    const navigate = useNavigate();
    
    const [formData, setFormData] = useState({
        nombre: "",
        descripcion: "",
        fondo: "",
        fecha_apertura: new Date().toISOString().split('T')[0], // Today
        fecha_cierre: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 days from now
        estado: "activo"  // CHANGED: Default to active for admin-created concursos
    });
    
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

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
        setError("");
        setSuccess("");

        try {
            // Convert dates to ISO format
            const dataToSend = {
                ...formData,
                fecha_apertura: new Date(formData.fecha_apertura).toISOString(),
                fecha_cierre: new Date(formData.fecha_cierre).toISOString()
            };

            await adminAPI.createConcurso(dataToSend);
            
            setSuccess("Concurso creado exitosamente!");
            
            // Redirect to admin dashboard after 2 seconds
            setTimeout(() => {
                navigate("/admin/dashboard");
            }, 2000);
            
        } catch (err) {
            console.error("Error creating concurso:", err);
            setError(err.response?.data?.message || "Error al crear el concurso");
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
                                src="../images/cnca-footer.jpg"
                                alt="Logo"
                                className="h-auto w-auto"
                            />
                            <div className="text-left">
                                <h1 className="text-xl font-bold text-gray-900">
                                    Subsecretaría de las Culturas y las Artes
                                </h1>
                                <p className="text-sm text-gray-600">
                                    Ministerio de las Culturas, las Artes y el Patrimonio
                                </p>
                                <p className="text-sm text-blue-600 font-semibold">
                                    Crear Nuevo Concurso
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Success/Error Messages */}
                {error && (
                    <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-md">
                        {error}
                    </div>
                )}
                {success && (
                    <div className="mb-4 p-3 bg-green-100 text-green-700 rounded-md">
                        {success}
                    </div>
                )}

                {/* Concurso Form */}
                <form onSubmit={handleSubmit}>
                    <div className="grid grid-cols-1 gap-6">
                        {/* Nombre del Concurso */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Nombre del Concurso *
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
                                placeholder="Ej: Concurso de Arte Contemporáneo 2025"
                            />
                        </div>

                        {/* Descripción */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Descripción *
                            </label>
                            <textarea
                                name="descripcion"
                                value={formData.descripcion}
                                onChange={handleInputChange}
                                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                rows="4"
                                required
                                disabled={loading}
                                placeholder="Describe el propósito, objetivos y alcance del concurso..."
                            />
                        </div>

                        {/* Fondo */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Fondo *
                            </label>
                            <select
                                name="fondo"
                                value={formData.fondo}
                                onChange={handleInputChange}
                                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                required
                                disabled={loading}
                            >
                                <option value="">Seleccione un fondo...</option>
                                <option value="Fondo Nacional de Desarrollo Cultural">Fondo Nacional de Desarrollo Cultural</option>
                                <option value="Fondo de Fomento del Arte en la Educación">Fondo de Fomento del Arte en la Educación</option>
                                <option value="Fondo del Libro y la Lectura">Fondo del Libro y la Lectura</option>
                                <option value="Fondo de la Música Nacional">Fondo de la Música Nacional</option>
                                <option value="Fondo Audiovisual">Fondo Audiovisual</option>
                                <option value="Fondo para el Desarrollo Cultural">Fondo para el Desarrollo Cultural</option>
                            </select>
                        </div>

                        {/* Fecha de Apertura */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Fecha de Apertura *
                            </label>
                            <input
                                type="date"
                                name="fecha_apertura"
                                value={formData.fecha_apertura}
                                onChange={handleInputChange}
                                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                required
                                disabled={loading}
                                min={new Date().toISOString().split('T')[0]}
                            />
                            <p className="text-xs text-gray-500 mt-1">
                                Fecha en que el concurso estará disponible para postular
                            </p>
                        </div>

                        {/* Fecha de Cierre */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Fecha de Cierre *
                            </label>
                            <input
                                type="date"
                                name="fecha_cierre"
                                value={formData.fecha_cierre}
                                onChange={handleInputChange}
                                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                required
                                disabled={loading}
                                min={formData.fecha_apertura}
                            />
                            <p className="text-xs text-gray-500 mt-1">
                                Fecha límite para postular
                            </p>
                        </div>


                        {/* Form Actions */}
                        <div className="flex space-x-4 pt-6">
                            <button
                                type="button"
                                onClick={() => navigate("/admin/dashboard")}
                                className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-800 font-medium py-3 px-4 rounded-md transition-colors"
                                disabled={loading}
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-4 rounded-md transition-colors disabled:opacity-50"
                                disabled={loading}
                            >
                                {loading ? (
                                    <span className="flex items-center justify-center">
                                        <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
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

                {/* Form Data Preview (Debug) */}
                <div className="mt-8 p-4 bg-gray-100 rounded-md">
                    <h3 className="font-semibold mb-2">Vista Previa de Datos:</h3>
                    <pre className="text-sm">{JSON.stringify(formData, null, 2)}</pre>
                </div>
            </div>
        </div>
    );
};

export default CreateConcurso;