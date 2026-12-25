import { AxiosInstance } from "axios";
import { store } from "../store/store";
import { setPaymentRequired } from "../store/UserSlice";

// La suscripción puede vencer con la aplicación abierta: el backend responde 402 al querer facturar
export function watchPaymentRequired(api: AxiosInstance) {
    api.interceptors.response.use(undefined, (error) => {
        if (error?.response?.status === 402) store.dispatch(setPaymentRequired())
        return Promise.reject(error)
    })
}
