import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { adminAPI } from "../../services/api";
import Swal from 'sweetalert2';
import { concursoCerrado, etiquetaConcurso } from "../../constants/concursos";

const EditConcurso = () => {
    const navigate = useNavigate();
    const { id } = useParams();
    
    const [formData, setFormData] = useState({
        nombre: "",
        descripcion: "",
        tipo: "ordinario",
        fecha_apertura: "",
        fecha_cierre: "",
        estado: "activo",
        hasPostulations: false
    });
    
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    // Estado guardado (formData.estado cambia con el selector)
    const [estadoGuardado, setEstadoGuardado] = useState("");
    const borradorBloqueado = formData.hasPostulations && estadoGuardado !== "borrador";

    useEffect(() => {
        loadConcurso();
    }, [id]);

    const loadConcurso = async () => {
        try {
            const response = await adminAPI.getConcurso(id);
            const data = response.data || response;
            if (concursoCerrado(data.estado)) {
                await Swal.fire({
                    title: "Concurso cerrado",
                    text: `Este concurso está ${etiquetaConcurso(data.estado).toLowerCase()} y ya no se puede editar.`,
                    icon: "info",
                    confirmButtonColor: "#3085d6",
                });
                navigate("/admin/dashboard", { replace: true });
                return;
            }
            setEstadoGuardado(data.estado);
            setFormData({
                nombre: data.nombre || "",
                descripcion: data.descripcion || "",
                tipo: data.tipo || "ordinario",
                fecha_apertura: data.fecha_apertura ? data.fecha_apertura.split('T')[0] : "",
                fecha_cierre: data.fecha_cierre ? data.fecha_cierre.split('T')[0] : "",
                estado: data.estado || "activo",
                hasPostulations: data.total_postulaciones > 0
            });
        } catch (err) {
            console.error("Error loading concurso:", err);
            Swal.fire({
                title: "Error",
                text: "No se pudo cargar el concurso.",
                icon: "error",
                confirmButtonColor: "#d33",
            });
            navigate("/admin/dashboard");
        } finally {
            setLoading(false);
        }
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData({
            ...formData,
            [name]: value
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (concursoCerrado(formData.estado)) {
            const { isConfirmed } = await Swal.fire({
                title: `¿Dejar el concurso como ${etiquetaConcurso(formData.estado).toLowerCase()}?`,
                text: "Después de guardar ya no se podrá editar ni reabrir.",
                icon: "warning",
                showCancelButton: true,
                confirmButtonColor: "#d97706",
                confirmButtonText: "Sí, guardar",
                cancelButtonText: "Volver",
            });
            if (!isConfirmed) return;
        }
        setSaving(true);

        try {
            const dataToSend = {
                ...formData,
                fecha_apertura: new Date(formData.fecha_apertura).toISOString(),
                fecha_cierre: new Date(formData.fecha_cierre).toISOString()
            };

            await adminAPI.updateConcurso(id, dataToSend);
            
            await Swal.fire({
                title: "¡Actualizado!",
                text: "El concurso ha sido actualizado exitosamente.",
                icon: "success",
                confirmButtonColor: "#3085d6",
            });
            
            navigate("/admin/dashboard");
            
        } catch (err) {
            console.error("Error updating concurso:", err);
            Swal.fire({
                title: "Error",
                text: err.response?.data?.message || "Error al actualizar el concurso",
                icon: "error",
                confirmButtonColor: "#d33",
            });
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="animate-spin rounded-full h-10 w-10 border-2 border-gray-300 border-t-blue-600"></div>
            </div>
        );
    }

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
                                    Editar Concurso
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Concurso Form */}
                <form onSubmit={handleSubmit}>
                    <div className="grid grid-cols-1 gap-6">
                        {/* Nombre */}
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
                                disabled={saving}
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
                                disabled={saving}
                            />
                        </div>

                        {/* Tipo */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Tipo de Concurso *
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
                                        disabled={saving || formData.estado !== 'borrador'}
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
                                        disabled={saving || formData.estado !== 'borrador'}
                                    />
                                    <span className="text-sm text-gray-700">Extraordinario</span>
                                </label>
                            </div>
                            {formData.estado !== 'borrador' && (
                                <p className="text-xs text-amber-600 mt-1">
                                    El tipo de concurso solo se puede modificar cuando está en estado "Borrador".
                                </p>
                            )}
                        </div>

                        {/* Estado */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                Estado
                            </label>
                            <select
                                name="estado"
                                value={formData.estado}
                                onChange={handleInputChange}
                                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                disabled={saving}
                            >
                                <option value="borrador" disabled={borradorBloqueado}>
                                    Borrador (Invisible al público){borradorBloqueado ? " - no disponible" : ""}
                                </option>
                                <option value="activo">Activo (Abierto a postulaciones)</option>
                                <option value="cancelado">Cancelado</option>
                                <option value="finalizado">Finalizado</option>
                            </select>
                            {borradorBloqueado && (
                                <p className="text-xs text-amber-600 mt-1">
                                    No se puede volver a "Borrador" porque este concurso ya tiene postulaciones.
                                </p>
                            )}
                        </div>

                        {/* Fecha Apertura */}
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
                                disabled={saving}
                            />
                        </div>

                        {/* Fecha Cierre */}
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
                                disabled={saving}
                                min={formData.fecha_apertura}
                            />
                        </div>

                        {/* Actions */}
                        <div className="flex justify-end gap-3 pt-6 border-t border-gray-100 mt-6">
                            <button
                                type="button"
                                onClick={() => navigate("/admin/dashboard")}
                                className="bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 focus:ring-4 focus:outline-none focus:ring-gray-200 font-semibold rounded-lg text-sm px-6 py-2.5 transition-colors duration-200 shadow-sm"
                                disabled={saving}
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                className="text-white bg-blue-600 hover:bg-blue-700 focus:ring-4 focus:outline-none focus:ring-blue-300 font-semibold rounded-lg text-sm px-6 py-2.5 transition-colors duration-200 shadow-sm disabled:opacity-50 flex items-center"
                                disabled={saving}
                            >
                                {saving ? (
                                    <span className="flex items-center justify-center">
                                        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        Guardando...
                                    </span>
                                ) : "Guardar Cambios"}
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default EditConcurso;
