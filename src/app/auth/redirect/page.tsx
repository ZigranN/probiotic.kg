import { redirect } from "next/navigation";
import { getAuthorization } from "@/lib/auth/authorization";

export default async function LoginRedirectPage() {
    const authorization = await getAuthorization();
    if (!authorization.ok) redirect("/auth/login");
    redirect(authorization.user.role === "ADMIN" ? "/admin" : "/dashboard");
}