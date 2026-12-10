import type { Plugin } from "vite";
export const AVISO: string;
export function assinatura(id: number): string;
export function lerAssinatura(texto: string): string | null;
export default function marcaAutoral(o: { app: string; id: number }): Plugin;
