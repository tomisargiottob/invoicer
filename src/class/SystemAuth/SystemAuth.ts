
import toast from '../../components/Toast';
import { User } from '../../store/UserSlice';
import { Dispatch } from 'redux';
import { ActionCreatorWithPayload } from '@reduxjs/toolkit';
import { CuitAccount, setCuitConnectionError, setCuitCredentials } from '../../store/CuitSlice';
import { activateUserAccount } from '../../requests/cuitRequests';
import { isActiveCuit } from '../../store/store';

class SystemAuth {
  private static closeConnecting = () => {}

  // Si falla la conexión, el CUIT sigue elegido y el inicio explica qué hacer.
  // Devuelve undefined si, mientras AFIP respondía, se eligió otro CUIT o se cerró la sesión
  static async authenticate(user: User ,profile: CuitAccount, dispatch: Dispatch, setActiveCuitAccount: ActionCreatorWithPayload<{cuit:CuitAccount}>) {

    try {
      // Si se cambia de CUIT antes de que responda AFIP, queda solo el aviso del último
      SystemAuth.closeConnecting()
      const closeConnecting = toast.loading('Iniciando sesión…');
      SystemAuth.closeConnecting = closeConnecting
      dispatch(setActiveCuitAccount({cuit: profile}))
      dispatch(setCuitCredentials({sign: '', token: '', tokenExpires: ''}))
      const loginObject = await activateUserAccount({user, id: profile.id!}).finally(closeConnecting)
      if(!isActiveCuit(profile.id)) return
      if(!loginObject) {
        throw new Error('No se pudo iniciar sesión. Volvé a intentarlo más tarde')
      }
      // Los que se conectan por delegación no reciben token: solo hasta cuándo vale la conexión
      dispatch(setCuitCredentials({sign: loginObject.sign || '', token: loginObject.token || '', tokenExpires: loginObject.expirationTime}))
 
      toast.success('Sesión iniciada');
      return profile;
    } catch (err: any) {
      if(!isActiveCuit(profile.id)) return
      dispatch(setCuitConnectionError({error: err.message}))
      return profile
    }
  }
}

export default SystemAuth;
