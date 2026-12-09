import App from "./App.jsx";
import { PortalProvider } from "./context/PortalContext.jsx";
import { useAuth } from "./hooks/useAuth.js";

export default function AuthenticatedPortalRoot() {
  const { user } = useAuth();

  const sessionKey = user
    ? `${user.role}:${user.id}`
    : "guest";

  return (
    <PortalProvider key={sessionKey}>
      <App />
    </PortalProvider>
  );
}
