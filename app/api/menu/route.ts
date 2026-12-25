import { respond } from "@/lib/api";
import { getMenu } from "@/lib/menu";
export const dynamic = "force-dynamic";
export const GET = () => respond(getMenu);
