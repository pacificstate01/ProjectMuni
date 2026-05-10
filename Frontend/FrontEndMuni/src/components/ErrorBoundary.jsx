import React from 'react';

/**
 * React Error Boundary — catches rendering errors in child components
 * and shows a friendly fallback UI instead of a white screen.
 */
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  handleReload = () => {
    this.setState({ hasError: false, error: null });
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full text-center">
            <div className="text-6xl mb-4">⚠️</div>
            <h1 className="text-2xl font-bold text-gray-800 mb-2">
              Ha ocurrido un error
            </h1>
            <p className="text-gray-600 mb-6">
              Lo sentimos, algo salió mal. Por favor intente recargar la página.
            </p>
            {/* Only show error details in development to avoid leaking internals */}
            {this.state.error && import.meta.env.DEV && (
              <details className="text-left bg-gray-50 rounded-lg p-3 mb-6 text-sm">
                <summary className="text-gray-500 cursor-pointer font-medium">
                  Detalles del error
                </summary>
                <pre className="mt-2 text-red-600 whitespace-pre-wrap break-words">
                  {this.state.error.toString()}
                </pre>
              </details>
            )}
            <button
              onClick={this.handleReload}
              className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
            >
              Volver al inicio
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
