import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/styles.css';
import App from './App.jsx';
import FirebaseErrorBoundary from './components/common/FirebaseErrorBoundary.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <FirebaseErrorBoundary>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </FirebaseErrorBoundary>
  </StrictMode>
);

