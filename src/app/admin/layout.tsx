import { getAuthorization } from "@/lib/auth/authorization";
import { redirect } from "next/navigation";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
    const authorization = await getAuthorization();

    if (!authorization.ok) {
        redirect(authorization.status === 401 ? "/auth/login" : "/");
    }
    if (authorization.user.role !== "ADMIN") {
        redirect("/");
    }

    return children;
}