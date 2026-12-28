import axios from "axios";
import { demoProfile } from "../demo/session";

export function createApi() {
    const api = axios.create({
        baseURL: import.meta.env.VITE_SERVER_URL || "http://localhost:5000/api",
    });
    if (demoProfile) {
        // En la cuenta de ejemplo ningún pedido sale del navegador, ni siquiera los que la demo no conoce
        api.interceptors.request.use(async (config) => {
            const { demoAdapter } = await import("../demo/server");
            config.adapter = demoAdapter;
            return config;
        });
    }
    return api;
}
