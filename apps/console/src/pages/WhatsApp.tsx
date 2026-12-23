import { Navigate } from "react-router";

import { useMe } from "../lib/auth";
import { TenantWhatsApp } from "./admin/TenantWhatsApp";

/** The company's own owner, once the main owner allows it (HLD §28). The API refuses anyone else (403). */
export function WhatsApp() {
  const me = useMe();
  if (me.isPending) return null;
  if (!me.data?.whatsapp_self) return <Navigate to="/trips" replace />;
  return (
    <div className="stagger space-y-4">
      <h1 className="text-xl font-bold">WhatsApp</h1>
      <TenantWhatsApp />
    </div>
  );
}
