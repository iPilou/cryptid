import { createFileRoute } from "@tanstack/react-router";
import { Expedicion } from "@/components/cryptid/expedicion";

export const Route = createFileRoute("/")({ component: Expedicion });
