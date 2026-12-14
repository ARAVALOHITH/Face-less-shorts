import { AuthProvider } from './app/AuthContext';
import { Router } from './app/Router';

export default function App() {
  return (
    <AuthProvider>
      <Router />
    </AuthProvider>
  );
}
