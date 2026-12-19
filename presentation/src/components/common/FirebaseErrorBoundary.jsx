import { Component } from 'react';

export default class FirebaseErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    let message = (error && error.message) || 'Something went wrong while syncing data.';
    try {
      const parsed = JSON.parse(message);
      if (parsed && parsed.error && parsed.operationType) {
        message = `Database ${parsed.operationType} error on "${parsed.path || 'unknown'}": ${parsed.error}`;
      }
    } catch (_) {
      // Keep original error message
    }
    return { hasError: true, message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="page-shell" style={{ padding: '4rem 1.5rem', maxWidth: '42rem', margin: '0 auto' }}>
          <div className="auth-card">
            <h1 style={{ fontSize: '1.375rem', fontWeight: 600, marginBottom: '0.5rem' }}>
              Unable to complete request
            </h1>
            <p className="text-muted" style={{ fontSize: '0.9375rem', marginBottom: '1.25rem' }}>
              {this.state.message}
            </p>
            <button
              type="button"
              className="btn btn-gold"
              onClick={() => window.location.reload()}
            >
              Reload Page
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
