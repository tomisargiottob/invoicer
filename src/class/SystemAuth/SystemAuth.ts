
import Toastify from 'toastify-js';
import 'toastify-js/src/toastify.css';
import { User } from '../../store/UserSlice';
import { Dispatch } from 'redux';
import { ActionCreatorWithPayload } from '@reduxjs/toolkit';
import { CuitAccount, setCuitConnectionError, setCuitCredentials, unsetCuitAccount } from '../../store/CuitSlice';
import { activateUserAccount } from '../../requests/cuitRequests';
import { isActiveCuit } from '../../store/store';

class SystemAuth {

  // Si falla un CUIT que se conecta por delegación, sigue elegido y el inicio explica qué falta.
  // Devuelve undefined si, mientras AFIP respondía, se eligió otro CUIT o se cerró la sesión
  static async authenticate(user: User ,profile: CuitAccount, dispatch: Dispatch, setActiveCuitAccount: ActionCreatorWithPayload<{cuit:CuitAccount}>) {

    try {
      // Abajo, para no tapar el selector de CUIT de la barra
      Toastify({
        text: 'Iniciando Sesion...',
        style: {
          background: 'green',
          color: 'white',
        },
        gravity: 'bottom',
        position: 'center',
        duration: 3000,
      }).showToast();
      dispatch(setActiveCuitAccount({cuit: profile}))
      dispatch(setCuitCredentials({sign: '', token: '', tokenExpires: ''}))
      const loginObject = await activateUserAccount({user, id: profile.id!})
      if(!isActiveCuit(profile.id)) return
      if(!loginObject) {
        throw new Error('No se pudo iniciar sesion, vuelva a intentarlo mas tarde')
      }
      // Los que se conectan por delegación no reciben token: solo hasta cuándo vale la conexión
      dispatch(setCuitCredentials({sign: loginObject.sign || '', token: loginObject.token || '', tokenExpires: loginObject.expirationTime}))
 
      Toastify({
        text: 'Sesion Iniciada',
        style: {
          background: 'green',
          color: 'white',
        },
        gravity: 'bottom',
        position: 'center',
        duration: 3000,
      }).showToast();
      return profile;
    } catch (err: any) {
      if(!isActiveCuit(profile.id)) return
      if(profile.delegated) {
        dispatch(setCuitConnectionError({error: err.message}))
        return profile
      }

      Toastify({
        text: err.message,
        style: {
          background: 'red',
          color: 'white',
        },
        gravity: 'bottom',
        position: 'center',
        duration: 3000,
      }).showToast();
      dispatch(unsetCuitAccount())
      throw new Error(err.message);
    }
  }
}

export default SystemAuth;
