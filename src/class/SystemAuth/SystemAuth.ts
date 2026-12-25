
import toast from '../../components/Toast';
import { User } from '../../store/UserSlice';
import { Dispatch } from 'redux';
import { ActionCreatorWithPayload } from '@reduxjs/toolkit';
import { CuitAccount, setCuitConnectionError, setCuitCredentials, unsetCuitAccount } from '../../store/CuitSlice';
import { activateUserAccount } from '../../requests/cuitRequests';
import { isActiveCuit } from '../../store/store';

class SystemAuth {
  private static closeConnecting = () => {}

  // Si falla un CUIT que se conecta por delegación, sigue elegido y el inicio explica qué falta.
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
      if(profile.delegated) {
        dispatch(setCuitConnectionError({error: err.message}))
        return profile
      }

      toast.error(err.message);
      dispatch(unsetCuitAccount())
      throw new Error(err.message);
    }
  }
}

export default SystemAuth;
